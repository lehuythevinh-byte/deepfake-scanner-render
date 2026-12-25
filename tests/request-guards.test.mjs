import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoundedRateLimiter, applySecurityHeaders } from '../server/services/requestGuards.mjs';

function makeResponse() {
  return {
    headers: {}, statusCode: 200, body: null,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}
function invoke(limiter, ip='127.0.0.1', path='/api/test') {
  const req={ip,path,socket:{remoteAddress:ip},headers:{}};
  const res=makeResponse();let nextCalls=0;
  limiter(req,res,()=>{nextCalls+=1;});
  return {req,res,nextCalls};
}

test('bounded rate limiter allows configured requests then returns a retryable 429',()=>{
  let now=1000;
  const limiter=createBoundedRateLimiter({name:'unit',limit:2,windowMs:1000,now:()=>now,includeRetryAfter:true});
  assert.equal(invoke(limiter).nextCalls,1);
  assert.equal(invoke(limiter).nextCalls,1);
  const blocked=invoke(limiter);
  assert.equal(blocked.nextCalls,0);
  assert.equal(blocked.res.statusCode,429);
  assert.equal(blocked.res.headers['Retry-After'],'1');
  assert.equal(blocked.res.body.error,'RATE_LIMIT_EXCEEDED');
  now+=1001;
  assert.equal(invoke(limiter).nextCalls,1);
});

test('auth-style limiter keeps path buckets distinct while using one client IP',()=>{
  const limiter=createBoundedRateLimiter({name:'auth',limit:1,windowMs:60000,keySuffix:req=>req.path});
  assert.equal(invoke(limiter,'10.0.0.1','/api/login').nextCalls,1);
  assert.equal(invoke(limiter,'10.0.0.1','/api/register').nextCalls,1);
  assert.equal(invoke(limiter,'10.0.0.1','/api/login').res.statusCode,429);
});

test('rate limiter sweeps expired entries and enforces a hard memory ceiling',()=>{
  let now=0;
  const limiter=createBoundedRateLimiter({name:'cap',limit:1,windowMs:50,maxEntries:100,sweepEvery:1,now:()=>now});
  for(let i=0;i<1000;i+=1) invoke(limiter,'ip-'+i);
  assert.ok(limiter.getBucketCount()<=100);
  now=100;
  invoke(limiter,'fresh-ip');
  assert.equal(limiter.getBucketCount(),1);
});

test('security headers include MIME, framing, referrer and browser capability protections',()=>{
  const res=makeResponse();let nextCalls=0;
  applySecurityHeaders({secure:false,headers:{}},res,()=>{nextCalls+=1;});
  assert.equal(nextCalls,1);
  assert.equal(res.headers['X-Content-Type-Options'],'nosniff');
  assert.equal(res.headers['X-Frame-Options'],'DENY');
  assert.equal(res.headers['Referrer-Policy'],'strict-origin-when-cross-origin');
  assert.equal(res.headers['Permissions-Policy'],'camera=(), microphone=(), geolocation=()');
  assert.equal(res.headers['Strict-Transport-Security'],undefined);
  const secure=makeResponse();
  applySecurityHeaders({secure:false,headers:{'x-forwarded-proto':'https,http'}},secure,()=>{});
  assert.equal(secure.headers['Strict-Transport-Security'],'max-age=15552000');
});
