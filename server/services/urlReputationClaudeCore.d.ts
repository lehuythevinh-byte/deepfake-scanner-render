export interface ClaudeUrlAssessmentContext {
 hostname:string; protocol:'http:'|'https:'; pathPattern:string[]; queryParameterNames:string[]; dnsStatus:string; resolvedAddressCount:number;
 localSignals:Array<{code:string;severity:string;message:string}>;
 providerResults:Array<{provider:string;status:string;verdict:string|null;malicious:number|null;suspicious:number|null;totalScans:number|null;message:string|null}>;
 explicitLimitations:string[];
}
export interface ClaudeUrlAssessment {
 summary:string;
 findings:Array<{basis:'provider_result'|'local_signal'|'model_inference';title:string;detail:string}>;
 recommendations:string[];
 limitations:string[];
}
export function buildClaudeUrlAssessmentContext(input:{url:string;inspection:any;providers?:any[]}):ClaudeUrlAssessmentContext;
export function normalizeClaudeUrlAssessment(value:unknown):ClaudeUrlAssessment;
