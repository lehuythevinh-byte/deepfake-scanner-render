const MAX_TEXT=360;
function cleanText(value,max=MAX_TEXT){return String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);}
function redactPathSegment(segment,previousSegment=''){
 const value=String(segment||'');
 const sensitiveContext=/(?:token|access[_-]?token|refresh[_-]?token|auth|session|verify|verification|reset(?:[-_]password)?|password|otp|code|secret|key)/i.test(previousSegment);
 const opaque=value.length>=24&&/^[A-Za-z0-9._~-]+$/.test(value);
 const contactOrNumericId=value.length>=8&&/^(?:\+?\d|[\w.+-]+@)/.test(value);
 if(sensitiveContext||opaque||contactOrNumericId||/@/.test(value))return '[REDACTED]';
 return cleanText(value,64);
}
/**
 * Privacy-minimized context: raw URL and query values are never included.
 * @param {{url:string, inspection:any, providers?:any[]}} input
 */
export function buildClaudeUrlAssessmentContext({url,inspection,providers=[]}){
 const parsed=new URL(String(url));const segments=parsed.pathname.split('/').filter(Boolean).slice(0,12);
 const pathPattern=segments.map((segment,index)=>redactPathSegment(segment,index?segments[index-1]:''));
 const sensitiveKey=/token|secret|password|otp|auth|session|email|phone|account|code|key/i;
 const queryParameterNames=[...new Set([...parsed.searchParams.keys()].slice(0,20).map(key=>sensitiveKey.test(key)?'[REDACTED_KEY]':cleanText(key,48)))];
 return {hostname:cleanText(inspection.hostname,253),protocol:inspection.protocol,pathPattern,queryParameterNames,
  dnsStatus:inspection.dnsStatus,resolvedAddressCount:Number(inspection.resolvedAddressCount)||0,
  localSignals:(Array.isArray(inspection.localSignals)?inspection.localSignals:[]).slice(0,12).map(signal=>({code:cleanText(signal?.code,64),severity:['low','medium','high'].includes(signal?.severity)?signal.severity:'low',message:cleanText(signal?.message,220)})),
  providerResults:(Array.isArray(providers)?providers:[]).slice(0,4).map(provider=>({provider:cleanText(provider?.provider,40),status:cleanText(provider?.status,40),verdict:cleanText(provider?.verdict,40)||null,malicious:Number.isFinite(provider?.malicious)?provider.malicious:null,suspicious:Number.isFinite(provider?.suspicious)?provider.suspicious:null,totalScans:Number.isFinite(provider?.totalScans)?provider.totalScans:null,message:cleanText(provider?.message,64)||null})),
  explicitLimitations:['No page was opened or fetched.','No HTML, JavaScript, screenshot, cookies, credentials, or query values were provided.','Provider no-match or not-found results do not prove safety.']};
}
function boundedStringArray(value,maxItems,maxLength){if(!Array.isArray(value))return[];return value.slice(0,maxItems).map(item=>cleanText(item,maxLength)).filter(Boolean);}
/** Explanatory only; no verdict, probability, score, or authority to override providers. */
export function normalizeClaudeUrlAssessment(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new TypeError('CLAUDE_URL_ASSESSMENT_INVALID');
 const summary=cleanText(value.summary,500);if(!summary)throw new TypeError('CLAUDE_URL_ASSESSMENT_SUMMARY_REQUIRED');
 const allowedBases=new Set(['provider_result','local_signal','model_inference']);
 const findings=(Array.isArray(value.findings)?value.findings:[]).slice(0,6).map(item=>({basis:allowedBases.has(item?.basis)?item.basis:'model_inference',title:cleanText(item?.title,100),detail:cleanText(item?.detail,280)})).filter(item=>item.title&&item.detail);
 return {summary,findings,recommendations:boundedStringArray(value.recommendations,5,220),limitations:boundedStringArray(value.limitations,5,220)};
}
