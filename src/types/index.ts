export type ActiveTab =
  | 'home'
  | 'landing'
  | 'features'
  | 'how-it-works'
  | 'safety-guide'
  | 'app'
  | 'scanner'
  | 'link-scanner'
  | 'history'
  | 'evidence-lab'
  | 'academy'
  | 'simulator'
  | 'safebot'
  | 'research'
  | 'emergency'
  | 'account'
  | 'admin'
  | 'login'
  | 'register';

export type TaskState = 'queued' | 'processing' | 'completed' | 'temporarily_unavailable' | 'failed' | 'insufficient_data';

export type ScanMode = 'image' | 'social_post' | 'message_scam' | 'video_frame' | 'link';

export interface LinkFinding {
  type: 'danger' | 'warning' | 'info';
  code: string;
  message: string;
}

export interface LinkScanResult {
  reportId?: string;
  url: string;
  normalizedUrl: string;
  protocol: string;
  hostname: string;
  riskLevel: 'safe' | 'suspicious' | 'dangerous';
  score: number; // 0 to 100 risk score (higher = riskier)
  summary: string;
  findings: LinkFinding[];
  domainChecks: {
    isPunycode: boolean;
    isIpHost: boolean;
    isShortener: boolean;
    hasSuspiciousKeywords: boolean;
    hasSensitiveParams: boolean;
    tld: string;
  };
  recommendations: string[];
  disclaimer: string;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  status: 'active' | 'disabled';
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface ForensicObservation {
  category: string;
  observation: string;
  severity: 'low' | 'medium' | 'high';
}

export interface ImageAuthenticitySection {
  status: 'suspicious' | 'inconclusive' | 'no_obvious_anomalies';
  statusLabel: string;
  confidenceLevel: 'low' | 'medium' | 'high';
  observations: ForensicObservation[];
  technicalNote: string;
}

export interface ScamRiskSection {
  detected: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  title: string;
  deceptiveTactics: string[];
  exactQuotes: string[];
  explanation: string;
}

export interface ImpersonationRiskSection {
  detected: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  suspiciousIndicators: string[];
  accountVerificationNeeds: string[];
  explanation: string;
}

export interface YouthRiskSection {
  detected: boolean;
  riskLevel: 'low' | 'medium' | 'high';
  riskTypes: ('bullying' | 'blackmail' | 'privacy_breach' | 'financial_loss' | 'psychological_pressure' | 'misinformation')[];
  studentGuidance: string;
  emergencyNotice?: string;
}

export interface SourcesAndEvidenceSection {
  extractedOcrText?: string;
  analyzedLinks: Array<{
    url: string;
    warning: string;
    isDeceptiveOrShortened: boolean;
  }>;
  unverifiedGaps: string[];
}

export interface ActionGuidanceSection {
  step1Stop: string;
  step2Verify: string[];
  step3Protect: string[];
  step4GetHelp: string[];
}

export interface ImageContentAnalysisSection {
  contentType: string;
  description: string;
  sceneContext: string;
  objectsAndEntities: string[];
  visibleText: string[];
  additionalDetections: Array<{
    category: string;
    status: 'detected' | 'needs_verification' | 'not_observed';
    evidence: string;
    explanation: string;
    recommendation: string;
  }>;
  privacyExposure: {
    detected: boolean;
    categories: string[];
    note: string;
  };
  unverifiedClaims: string[];
  recommendedChecks: string[];
  visualRegions?: VisualRegionEvidence[];
}

export interface ContextFinancialAmount {
  label: string;
  amount: number;
  kind: string;
  sourceType: 'visible' | 'inferred' | 'unclear';
  evidence: string;
}

export interface ContextCalculation {
  label: string;
  operation: 'add' | 'subtract' | 'multiply' | 'divide' | 'unknown';
  operands: number[];
  claimedResult?: number;
  calculatedResult: number | null;
  matchesClaim: boolean | null;
  evidence: string;
  explanation: string;
  validation: 'verified' | 'mismatch' | 'computed' | 'not_checkable';
}

export interface ContextAnalysisSection {
  contentCategory: string;
  title: string;
  primaryTopic: string;
  executiveSummary: string;
  userQuestionAnswer: string;
  keyFacts: Array<{
    label: string;
    value: string;
    evidence: string;
    sourceType: 'visible' | 'inferred' | 'unclear';
    priority: 'high' | 'medium' | 'low';
  }>;
  participants: Array<{ role: string; action: string; evidence: string }>;
  financialAnalysis: {
    applicable: boolean;
    currency: string;
    amounts: ContextFinancialAmount[];
    calculations: ContextCalculation[];
    inconsistencies: string[];
    note: string;
  };
  timeline: Array<{ time: string; actorRole: string; event: string; evidence: string }>;
  inconsistencies: Array<{ title: string; evidence: string; whyItMatters: string; severity: 'low' | 'medium' | 'high' }>;
  riskAssessment: { level: 'none' | 'low' | 'medium' | 'high' | 'unverified'; rationale: string; flags: string[] };
  recommendedActions: string[];
  openQuestions: string[];
}

export interface ContextFinancialAmount {
  label: string;
  amount: number;
  currency?: string;
  kind: string;
  sourceType: 'visible' | 'inferred' | 'unclear';
  evidence: string;
}

export interface ContextCalculation {
  label: string;
  operation: 'add' | 'subtract' | 'multiply' | 'divide' | 'unknown';
  operands: number[];
  claimedResult?: number;
  calculatedResult: number | null;
  matchesClaim: boolean | null;
  evidence: string;
  explanation: string;
  validation: 'verified' | 'mismatch' | 'computed' | 'not_checkable';
}

export interface ContextAnalysisSection {
  contentCategory: string;
  title: string;
  primaryTopic: string;
  executiveSummary: string;
  userQuestionAnswer: string;
  keyFacts: Array<{
    label: string;
    value: string;
    evidence: string;
    sourceType: 'visible' | 'inferred' | 'unclear';
    priority: 'high' | 'medium' | 'low';
  }>;
  participants: Array<{ role: string; action: string; evidence: string }>;
  financialAnalysis: {
    applicable: boolean;
    currency: string;
    amounts: ContextFinancialAmount[];
    calculations: ContextCalculation[];
    inconsistencies: string[];
    note: string;
  };
  timeline: Array<{ time: string; actorRole: string; event: string; evidence: string }>;
  inconsistencies: Array<{ title: string; evidence: string; whyItMatters: string; severity: 'low' | 'medium' | 'high' }>;
  riskAssessment: { level: 'none' | 'low' | 'medium' | 'high' | 'unverified'; rationale: string; flags: string[] };
  recommendedActions: string[];
  openQuestions: string[];
}

export interface MediaAuthenticityFinding {
  type:string;label:string;status:'suspected'|'visual_cue'|'needs_external_verification'|'not_observed';
  evidence:string;affectedArea:string;confidenceLevel:'low'|'medium'|'high';
  confidenceType:'native_detector_score'|'native_detector_score_with_context'|'qualitative_model_assessment';
  detectorScore:number|null;evidenceSource:string;caveat:string;
}
export interface VisualRegionEvidence {
  id:string;label:string;regionType:'face'|'object'|'text'|'background'|'edit_boundary'|'document_area'|'other';
  x:number;y:number;width:number;height:number;observation:string;confidenceLevel:'low'|'medium'|'high';
  timestampSeconds:number|null;evidenceSource:string;coordinateSpace:'normalized_0_to_1000';
}
export interface DocumentIntegrityCheck {
  checkType:string;title:string;status:'visual_cue'|'needs_external_verification'|'not_observed';
  evidence:string;limitation:string;nextStep:string;evidenceSource:string;
}
export interface VideoFrameContextAnalysis {
  timestampSeconds:number;summary:string;visualChanges:string[];regionIds:string[];
  confidenceLevel:'low'|'medium'|'high';evidenceSource:string;
}
export interface EvidenceReport {
  reportVersion:string;evidenceCoverage:'two_engine_review'|'partial_review'|'insufficient';
  sources:Array<Record<string,any>>;limitations:string[];
}

export interface MediaProvenanceReport {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string | null;
  c2pa: { markerStatus: 'found' | 'not_found' | 'malformed' | 'unsupported'; markers: string[]; verification: 'not_performed' };
}

export interface ThreatScanResult {
  reportId?: string;
  analyzedAt?: string;
  taskState?: TaskState;
  scanMode: ScanMode;
  /** True when results were generated by text heuristics rather than a configured AI provider. */
  isHeuristicNotice?: boolean;
  engineUsed?: 'anthropic' | 'gemini' | 'openrouter' | 'openai' | 'deepseek' | 'heuristic';
  modelUsed?: string;
  processingDurationMs?: number;
  overallStatus: 'suspicious' | 'inconclusive' | 'no_obvious_anomalies' | 'insufficient_data';
  overallStatusLabel: string;
  summary: string;
  matchedScenarioCodes: string[]; // e.g. ['SCENARIO_1_CELEB_SCAM', 'SCENARIO_6_OTP_THEFT']
  imageAuthenticity: ImageAuthenticitySection;
  /** Claude's visual content understanding; it does not classify AI-generated or deepfake media. */
  imageContentAnalysis?: ImageContentAnalysisSection;
  /** Content-first interpretation and deterministic checks, independent of media authenticity scores. */
  contextAnalysis?: ContextAnalysisSection;
  mediaAuthenticityFindings?: MediaAuthenticityFinding[];
  documentIntegrityChecks?: DocumentIntegrityCheck[];
  videoFrameAnalyses?: VideoFrameContextAnalysis[];
  evidenceReport?: EvidenceReport;
  /** Local-only inspection of the original upload; never submitted to the API. */
  mediaProvenance?: MediaProvenanceReport;
  /** Category-only privacy warning for media OCR or submitted text. */
  privacyExposure?: { detected: boolean; categories: string[]; categoryCounts?: Record<string, number>; note: string };
  scamRisks: ScamRiskSection;
  impersonationRisks: ImpersonationRiskSection;
  youthRisks: YouthRiskSection;
  sourcesAndEvidence: SourcesAndEvidenceSection;
  actionGuidance: ActionGuidanceSection;
  scientificDisclaimer: string;
  limitations?: string[];
  verificationGuidance?: string[];
  providerComparison?: {
    status: string;
    label: string;
    note: string;
    referenceThreshold?: number;
    sightengine?: any;
    claude?: { status?: string; model?: string | null; assessment?: string; summary?: string };
  };
  videoEvidence?: {
    durationSeconds: number;
    claudeAnalyzedFrames: Array<{ timestampSeconds: number }>;
    sightengineFrames: Array<{ frameIndex: number; timestampSeconds: number | null; aiGeneratedScore: number | null; deepfakeScore: number | null }>;
    reviewRanges?: Array<{ startSeconds: number | null; endSeconds: number | null; frameCount: number; peakAiGeneratedScore: number | null; peakDeepfakeScore: number | null }>;
    strongRanges?: Array<{ startSeconds: number | null; endSeconds: number | null; frameCount: number; peakScore: number }>;
  };
}

// Backward-compatible alias for existing components
export type ScanResult = ThreatScanResult;

export interface AcademyArticle {
  id: string;
  category: 'foundations' | 'youth_risks' | 'detection_prevention' | 'incident_response';
  categoryLabel: string;
  title: string;
  readTime: string;
  summary: string;
  keyTakeaways: string[];
  actionItems: string[];
  sections: {
    heading: string;
    content: string;
  }[];
  references: string[];
}

export interface SimulatorChoice {
  id: string;
  text: string;
  isSafe: boolean;
  feedback: string;
  actionGuidance: string;
}

export interface SimulatorScenario {
  id: string;
  code: string;
  title: string;
  targetSkill: string;
  context: string;
  simulatedSender: string;
  simulatedMessage: string;
  mediaType?: 'audio' | 'video' | 'image' | 'text';
  mediaDescription?: string;
  question: string;
  choices: SimulatorChoice[];
  keyPrinciple: string;
}

export interface SurveyResponseData {
  id: string;
  timestamp: string;
  grade: 'Lớp 6' | 'Lớp 7' | 'Lớp 8' | 'Lớp 9' | 'Giáo viên / Phụ huynh';
  hasHeardDeepfake: 'Có' | 'Chưa' | 'Nghe thoáng qua';
  encounteredSuspicious: 'Đã từng gặp' | 'Chưa từng' | 'Không chắc chắn';
  mainInformationSources: string[];
  checksSourceBeforeSharing: 'Thường xuyên' | 'Thỉnh thoảng' | 'Hiếm khi' | 'Không bao giờ';
  knowsVerificationSteps: 'Biết rõ quy trình' | 'Biết một vài cách' | 'Chưa biết cách nào';
  understandsAiLimitations: boolean;
  actionWhenUrgentRequest: string;
  wantsToUseScanner: boolean;
  mostValuedFeature: string;
  satisfactionScore: number; // 1-5
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isFallback?: boolean;
}
