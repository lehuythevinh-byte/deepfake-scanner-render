import test from 'node:test';
import assert from 'node:assert/strict';
import {buildClaudeUrlAssessmentContext,normalizeClaudeUrlAssessment} from '../server/services/urlReputationClaudeCore.mjs';
const inspection={hostname:'login.example.test',protocol:'https:',dnsStatus:'public',resolvedAddressCount:2,localSignals:[{code:'MANY_SUBDOMAINS',severity:'low',message:'Nhiều cấp tên miền phụ.'}]};
test('Claude context removes raw URL, query values and sensitive path identifiers',()=>{
 const context=buildClaudeUrlAssessmentContext({url:'https://login.example.test/reset-password/secretToken12345678901234567890?email=person%40example.com&next=%2Faccount&token=abcdef',inspection,providers:[{provider:'virustotal',status:'ok',verdict:'no_match',malicious:0,suspicious:0,totalScans:42}]});
 const serialized=JSON.stringify(context);assert.equal(serialized.includes('person@example.com'),false);assert.equal(serialized.includes('abcdef'),false);assert.equal(serialized.includes('secretToken12345678901234567890'),false);
 assert.deepEqual(context.queryParameterNames,['[REDACTED_KEY]','next']);assert.equal(context.pathPattern[1],'[REDACTED]');assert.equal(context.providerResults[0].verdict,'no_match');
 assert.equal(context.explicitLimitations.some(item=>item.includes('No page was opened')),true);
});
test('Claude context allowlists generic path labels and removes encoded identifiers',()=>{
 const context=buildClaudeUrlAssessmentContext({
  url:'https://login.example.test/login/users/john%40example.com/reset-password/7927c1ab90fe4e8a?campaign=spring',
  inspection,
 });
 const serialized=JSON.stringify(context);
 assert.equal(serialized.includes('john@example.com'),false);
 assert.equal(serialized.includes('7927c1ab90fe4e8a'),false);
 assert.deepEqual(context.pathPattern,['login','[REDACTED]','[REDACTED]','reset-password','[REDACTED]']);
});
test('Claude context sends only a bounded, structured provider summary',()=>{
 const context=buildClaudeUrlAssessmentContext({url:'https://example.test/login?campaign=spring',inspection,providers:Array.from({length:10},(_,index)=>({provider:'provider-'+index,status:'error',message:'PROVIDER_UNAVAILABLE'}))});
 assert.equal(context.providerResults.length,4);assert.deepEqual(context.queryParameterNames,['campaign']);
});
test('normalizes Claude explanation without accepting a verdict or score',()=>{
 const normalized=normalizeClaudeUrlAssessment({summary:'Có một tín hiệu cấu trúc cần xem xét.',findings:[{basis:'local_signal',title:'Tên miền nhiều cấp',detail:'Đây chỉ là dấu hiệu yếu.'},{basis:'dangerous_override',title:'Unsafe',detail:'unsupported basis is downgraded'}],recommendations:['Không đăng nhập từ liên kết không rõ nguồn.'],limitations:['Claude không mở trang đích.'],verdict:'safe',score:99});
 assert.equal(normalized.findings[1].basis,'model_inference');assert.equal('verdict'in normalized,false);assert.equal('score'in normalized,false);
});
test('rejects malformed Claude JSON and bounds oversized explanation arrays',()=>{
 assert.throws(()=>normalizeClaudeUrlAssessment(null),/INVALID/);
 const normalized=normalizeClaudeUrlAssessment({summary:'Tóm tắt',findings:Array.from({length:20},(_,index)=>({basis:'model_inference',title:'F'+index,detail:'D'.repeat(500)})),recommendations:Array.from({length:20},()=>'A'.repeat(500)),limitations:[]});
 assert.equal(normalized.findings.length,6);assert.ok(normalized.findings[0].detail.length<=280);assert.equal(normalized.recommendations.length,5);
});


test('Claude context redacts attacker-controlled subdomains before model analysis',()=>{
 const context=buildClaudeUrlAssessmentContext({
  url:'https://customer-id-938475.login.secure.example.com/auth?campaign=spring',
  inspection:{...inspection,hostname:'customer-id-938475.login.secure.example.com'},
 });
 assert.equal(context.hostname,'[SUBDOMAIN].example.com');
 assert.equal(JSON.stringify(context).includes('customer-id-938475'),false);
});

test('Claude context keeps a compound public suffix when minimizing subdomains',()=>{
 const context=buildClaudeUrlAssessmentContext({
  url:'https://tenant.private-login.school.com.vn/path',
  inspection:{...inspection,hostname:'tenant.private-login.school.com.vn'},
 });
 assert.equal(context.hostname,'[SUBDOMAIN].school.com.vn');
});
