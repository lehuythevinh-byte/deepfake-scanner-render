export interface ScenarioSource {
  title?: string;
  url: string;
}

export interface ScenarioProvenance {
  evidenceType: 'reported_pattern' | 'emerging_pattern' | 'proactive_scenario';
  sourceUrls: string[];
}

export function normalizeScenarioProvenance(
  requestedEvidenceType: unknown,
  requestedSourceUrls: unknown,
  availableSources: ScenarioSource[] | unknown,
): ScenarioProvenance;
