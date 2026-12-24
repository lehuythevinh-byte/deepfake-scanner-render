const MAX_TEXT=360;
function cleanText(value,max=MAX_TEXT){return String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);}
const SAFE_PATH_SEGMENTS = new Set([
 'login','log-in','signin','sign-in','signout','logout','register','signup','sign-up',
 'auth','oauth','sso','account','accounts','profile','profiles','password','reset','reset-password',
 'forgot-password','verify','verification','email-verification','otp','two-factor','2fa',
 'security','secure','payment','payments','pay','checkout','cart','wallet','bank','banking',
 'support','help','contact','home','index','dashboard','admin','api','download','upload',
 'file','files','document','documents','invoice','billing','update','confirm','callback',
 'redirect','consent','privacy','terms','status','public','portal','app','web','www','en','vi','vn'
]);
const MULTI_LABEL_PUBLIC_SUFFIXES = new Set([
 'co.uk','org.uk','ac.uk','gov.uk','com.au','net.au','org.au','edu.au','gov.au',
 'co.nz','org.nz','govt.nz','co.jp','ne.jp','or.jp','go.jp','com.sg','org.sg',
 'com.vn','net.vn','org.vn','gov.vn','edu.vn','com.br','com.mx','com.tr','co.in'
]);
function redactPathSegment(segment,previousSegment=''){
 let value=String(segment||'');
 try { value=decodeURIComponent(value); } catch { return '[REDACTED]'; }
 const normalized=value.normalize('NFKC').toLowerCase();
 if(SAFE_PATH_SEGMENTS.has(normalized))return normalized;
 const sensitiveContext=/(?:token|access[_-]?token|refresh[_-]?token|auth|session|verify|verification|reset(?:[-_]password)?|password|otp|code|secret|key)/i.test(previousSegment);
 const emailOrPhone=/(?:^|[^\\w.+-])[\\w.+-]+@[\\w.-]+\\.[a-z]{2,}|^\\+?[0-9 ()-]{8,}$/i.test(normalized);
 const opaque=normalized.length>=12&&/^[a-f0-9-]+$/i.test(normalized);
 const longId=normalized.length>=8&&/^[a-z0-9._~-]+$/i.test(normalized);
 if(sensitiveContext||emailOrPhone||opaque||longId||normalized.includes('@'))return '[REDACTED]';
 return '[REDACTED]';
}
function redactHostnameForClaude(hostname){
 const labels=String(hostname||'').toLowerCase().split('.').filter(Boolean);
 if(labels.length<=2)return labels.join('.');
 const lastTwo=labels.slice(-2).join('.');
 const suffixLabels=MULTI_LABEL_PUBLIC_SUFFIXES.has(lastTwo)?2:1;
 const registrableLabels=suffixLabels+1;
 const registrable=labels.slice(-registrableLabels).join('.');
 if(labels.length<=registrableLabels)return registrable;
 return '[SUBDOMAIN].'+registrable;
}
/**
 * Privacy-minimized context: raw URL, query values, opaque path identifiers,
 * and custom subdomain labels are never included.
 * @param {{url:string, inspection:any, providers?:any[]}} input
 */
export function buildClaudeUrlAssessmentContext({url,inspection,providers=[]}){
 const parsed=new URL(String(url));const segments=parsed.pathname.split('/').filter(Boolean).slice(0,12);
 const pathPattern=segments.map((segment,index)=>redactPathSegment(segment,index?segments[index-1]:''));
 const sensitiveKey=/token|secret|password|otp|auth|session|email|phone|account|code|key|cookie|signature|nonce|state/i;
 const queryParameterNames=[...new Set([...parsed.searchParams.keys()].slice(0,20).map(key=>sensitiveKey.test(key)?'[REDACTED_KEY]':cleanText(key,48)))];
 return {hostname:redactHostnameForClaude(inspection.hostname),protocol:inspection.protocol,pathPattern,queryParameterNames,
  dnsStatus:inspection.dnsStatus,resolvedAddressCount:Number(inspection.resolvedAddressCount)||0,
  privacyRestricted:Boolean(inspection.privacyRestricted),
  privacyWarningCodes:(Array.isArray(inspection.privacyWarningCodes)?inspection.privacyWarningCodes:[]).slice(0,4),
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
