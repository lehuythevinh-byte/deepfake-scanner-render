const VALID_EVIDENCE_TYPES = new Set([
  'reported_pattern',
  'emerging_pattern',
  'proactive_scenario',
]);

function getSafeHttpUrl(value) {
  const url = String(value || '').trim();
  if (!/^https:\/\//i.test(url)) return '';
  try {
    const parsed = new URL(url);
    if (!['https:'].includes(parsed.protocol) || !parsed.hostname) return '';
    return url;
  } catch {
    return '';
  }
}

/**
 * A scenario is "reported" or "emerging" only when it cites an exact URL
 * present in the provider's returned source metadata. Feed-level sources alone
 * do not establish provenance for every scenario in the feed.
 */
export function normalizeScenarioProvenance(requestedEvidenceType, requestedSourceUrls, availableSources) {
  const available = new Set(
    (Array.isArray(availableSources) ? availableSources : [])
      .map((source) => getSafeHttpUrl(source?.url))
      .filter(Boolean),
  );
  const sourceUrls = [...new Set(
    (Array.isArray(requestedSourceUrls) ? requestedSourceUrls : [])
      .map(getSafeHttpUrl)
      .filter((url) => url && available.has(url)),
  )].slice(0, 4);
  const requested = String(requestedEvidenceType || '');
  const evidenceType = sourceUrls.length > 0 && VALID_EVIDENCE_TYPES.has(requested)
    ? requested
    : 'proactive_scenario';

  return { evidenceType, sourceUrls };
}
