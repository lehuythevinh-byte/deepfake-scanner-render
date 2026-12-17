export interface MediaForensicsOptions {
 detectorResult?:any;rawAuthenticityFindings?:any[];rawIntegrityChecks?:any[];rawVisualRegions?:any[];
 rawVideoFrameAnalyses?:any[];contentCategory?:string;claudeModel?:string|null;claudeAvailable?:boolean;isVideo?:boolean;
}
export function normalizeVisualRegions(raw:any[],options?:{maxRegions?:number}):any[];
export function buildMediaForensicsReport(options?:MediaForensicsOptions):{
 authenticityFindings:any[];integrityChecks:any[];visualRegions:any[];videoFrameAnalyses:any[];evidenceReport:any;
};
