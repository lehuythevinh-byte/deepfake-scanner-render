import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrlTarget,isPublicIpAddress,collectLocalUrlSignals,inspectUrlTarget,combineUrlReputationSignals } from '../server/services/urlReputationCore.mjs';

test('normalizes HTTP(S) URLs and drops fragments without changing query data',()=>{const r=normalizeUrlTarget('HTTPS://Example.COM/path?q=hello#section');assert.equal(r.hostname,'example.com');assert.equal(r.protocol,'https:');assert.equal(r.normalizedUrl,'https://example.com/path?q=hello');assert.equal(r.hasQuery,true);});
test('rejects credentials, unsupported schemes, local hosts and nonstandard ports',()=>{for(const v of ['javascript:alert(1)','file:///etc/passwd','https://user:pass@example.com/','http://localhost/','http://printer.local/','https://example.com:8443/','https://example.com\n.evil.test/'])assert.throws(()=>normalizeUrlTarget(v));});
test('rejects malformed and oversized inputs',()=>{assert.throws(()=>normalizeUrlTarget(''));assert.throws(()=>normalizeUrlTarget('x'.repeat(2050)));assert.throws(()=>normalizeUrlTarget('not a url'));});
test('blocks private, loopback, link-local and reserved IPv4 ranges',()=>{for(const ip of ['0.0.0.0','10.1.2.3','127.0.0.1','169.254.1.1','172.16.1.1','192.168.1.1','100.64.0.1','198.18.0.1','203.0.113.4','224.0.0.1'])assert.equal(isPublicIpAddress(ip),false,ip);for(const ip of ['1.1.1.1','8.8.8.8','93.184.216.34'])assert.equal(isPublicIpAddress(ip),true,ip);});
test('private IP literals are blocked even when DNS lookup was not requested',async()=>{const r=await inspectUrlTarget('http://127.0.0.1',{allowDnsLookup:false});assert.equal(r.dnsStatus,'private_or_reserved');assert.equal(r.blocked,true);assert.equal(combineUrlReputationSignals(r,[]),'blocked');});
test('blocks private IPv6 and IPv4-mapped private IPv6; allows a global address',()=>{for(const ip of ['::','::1','fc00::1','fe80::1','ff02::1','2001:db8::1','2001:20::1','3fff::1','::ffff:192.168.1.1'])assert.equal(isPublicIpAddress(ip),false,ip);assert.equal(isPublicIpAddress('2606:4700:4700::1111'),true);assert.equal(isPublicIpAddress('::ffff:8.8.8.8'),true);});
test('blocks mixed public/private DNS answers',async()=>{const r=await inspectUrlTarget('https://example.com',{allowDnsLookup:true,lookup:async()=>[{address:'93.184.216.34'},{address:'127.0.0.1'}]});assert.equal(r.dnsStatus,'private_or_reserved');assert.equal(r.blocked,true);assert.equal(combineUrlReputationSignals(r,[]),'blocked');});
test('DNS failure remains inconclusive, never clean',async()=>{const r=await inspectUrlTarget('https://example.com',{allowDnsLookup:true,lookup:async()=>{throw Object.assign(new Error('not found'),{code:'ENOTFOUND'});}});assert.equal(r.dnsStatus,'unresolved');assert.equal(r.blocked,false);assert.equal(combineUrlReputationSignals(r,[]),'inconclusive');});
test('flags shorteners, IDN and HTTP without labeling them malicious',()=>{const target=normalizeUrlTarget('http://xn--e1afmkfd.xn--p1ai/a');const signals=collectLocalUrlSignals(target);assert.ok(signals.some(s=>s.code==='HTTP_NOT_HTTPS'));assert.ok(signals.some(s=>s.code==='IDN_PUNYCODE'));assert.notEqual(combineUrlReputationSignals({...target,localSignals:signals,blocked:false},[]),'malicious');assert.ok(collectLocalUrlSignals(normalizeUrlTarget('https://bit.ly/abc')).some(s=>s.code==='URL_SHORTENER'));});
test('provider matches dominate, but one provider alone cannot establish a negative reputation result',()=>{
  const input={blocked:false,localSignals:[]};
  assert.equal(combineUrlReputationSignals(input,[{provider:'virustotal',status:'ok',verdict:'malicious'}]),'malicious');
  assert.equal(combineUrlReputationSignals(input,[{provider:'virustotal',status:'ok',verdict:'suspicious'}]),'suspicious');
  assert.equal(combineUrlReputationSignals(input,[{provider:'virustotal',status:'ok',verdict:'no_match'}]),'limited_coverage');
  assert.equal(combineUrlReputationSignals(input,[{provider:'virustotal',status:'error',verdict:'malicious'}]),'inconclusive');
  assert.equal(combineUrlReputationSignals(input,[{provider:'unknown',status:'ok',verdict:'malicious'}]),'inconclusive');
});

test('only two distinct successful no-match providers can produce no_known_threats',()=>{
  const input={blocked:false,localSignals:[]};
  const vt={provider:'virustotal',status:'ok',verdict:'no_match'};
  const webRisk={provider:'google_web_risk',status:'ok',verdict:'no_match'};
  assert.equal(combineUrlReputationSignals(input,[vt,{provider:'google_web_risk',status:'not_configured'}]),'limited_coverage');
  assert.equal(combineUrlReputationSignals(input,[vt,{provider:'google_web_risk',status:'error'}]),'limited_coverage');
  assert.equal(combineUrlReputationSignals(input,[vt,{provider:'google_web_risk',status:'not_found'}]),'limited_coverage');
  assert.equal(combineUrlReputationSignals(input,[vt,webRisk]),'no_known_threats');
  assert.equal(combineUrlReputationSignals(input,[vt,webRisk,{provider:'virustotal',status:'ok',verdict:'no_match'}]),'limited_coverage');
  assert.equal(combineUrlReputationSignals(input,[vt,{provider:'google_web_risk',status:'ok',verdict:'unknown'}]),'limited_coverage');
});

test('a provider error cannot override a real match and local medium signals remain reviewable',()=>{
  const input={blocked:false,localSignals:[{severity:'medium'}]};
  assert.equal(combineUrlReputationSignals(input,[
    {provider:'virustotal',status:'error',verdict:'malicious'},
    {provider:'google_web_risk',status:'ok',verdict:'malicious'},
  ]),'malicious');
  assert.equal(combineUrlReputationSignals(input,[]),'needs_review');
});

import { detectSensitiveUrlData, getExternalUrlLookupBlockReason } from '../server/services/urlReputationCore.mjs';

test('detects credentials and personal data in query strings without returning values', () => {
  const target = normalizeUrlTarget('https://example.com/callback?access_token=TOPSECRET123456789012345&email=person%40example.com&state=nonce-value-123456789');
  const reasons = detectSensitiveUrlData(target);
  assert.ok(reasons.includes('SENSITIVE_QUERY_KEY'));
  assert.ok(reasons.includes('SENSITIVE_QUERY_VALUE'));
  assert.equal(JSON.stringify(reasons).includes('TOPSECRET'), false);
  assert.equal(JSON.stringify(reasons).includes('person'), false);
});

test('detects token-like path segments and private dynamic identifiers', () => {
  const reasons = detectSensitiveUrlData(normalizeUrlTarget('https://example.com/reset-password/7f0c9d2a6b1e4a8c91d2b3f4'));
  assert.ok(reasons.includes('SENSITIVE_PATH_SEGMENT'));
});

test('sensitive URL remains local-only even after explicit external lookup consent', async () => {
  const result = await inspectUrlTarget('https://example.com/login?token=verylongsecretvalue1234567890', { allowDnsLookup: true, lookup: async () => [{address:'93.184.216.34'}] });
  assert.equal(result.privacyRestricted, true);
  assert.ok(result.localSignals.some(signal => signal.code === 'POSSIBLE_PRIVATE_URL_DATA'));
  assert.equal(getExternalUrlLookupBlockReason(result, {allowExternalLookup:true,allowDnsLookup:true}), 'SENSITIVE_URL_DATA_BLOCKED');
  assert.equal(combineUrlReputationSignals(result, []), 'needs_review');
});

test('external reputation lookup requires all consent and public DNS gates', () => {
  const publicTarget = {blocked:false,privacyRestricted:false,dnsStatus:'public'};
  assert.equal(getExternalUrlLookupBlockReason(publicTarget, {allowExternalLookup:false,allowDnsLookup:true}), 'EXTERNAL_LOOKUP_NOT_CONSENTED');
  assert.equal(getExternalUrlLookupBlockReason(publicTarget, {allowExternalLookup:true,allowDnsLookup:false}), 'PUBLIC_DNS_CHECK_REQUIRED');
  assert.equal(getExternalUrlLookupBlockReason({...publicTarget,dnsStatus:'unresolved'}, {allowExternalLookup:true,allowDnsLookup:true}), 'PUBLIC_DNS_CHECK_REQUIRED');
  assert.equal(getExternalUrlLookupBlockReason(publicTarget, {allowExternalLookup:true,allowDnsLookup:true}), null);
  assert.equal(getExternalUrlLookupBlockReason({...publicTarget,blocked:true}, {allowExternalLookup:true,allowDnsLookup:true}), 'PRIVATE_TARGET_BLOCKED');
});


test('detects sensitive query keys and values hidden by double percent-encoding', () => {
  const query = detectSensitiveUrlData(normalizeUrlTarget(
    'https://example.com/callback?%2561ccess_token=secretValue123456789012345&data=person%2540example.com',
  ));
  assert.ok(query.includes('SENSITIVE_QUERY_KEY'));
  assert.ok(query.includes('SENSITIVE_QUERY_VALUE'));

  const path = detectSensitiveUrlData(normalizeUrlTarget(
    'https://example.com/reset-password/%25376630633964326136623165346138633931643262336634',
  ));
  assert.ok(path.includes('SENSITIVE_PATH_SEGMENT'));
});
