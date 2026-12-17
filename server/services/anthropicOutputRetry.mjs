/**
 * Retry an Anthropic request once when the provider reports that its output
 * was truncated at max_tokens. This is a bounded retry, not a general retry
 * loop: network, quota, authentication and other failures pass through.
 */
export async function requestWithAnthropicTruncationRetry(request, options, maxOutputTokens = 128000) {
  if (typeof request !== 'function') throw new TypeError('ANTHROPIC_REQUEST_FUNCTION_REQUIRED');
  const current = Number(options?.maxOutputTokens);
  const cap = Number.isInteger(maxOutputTokens) && maxOutputTokens > 0
    ? Math.min(128000, maxOutputTokens)
    : 128000;

  try {
    return await request(options);
  } catch (error) {
    const code = String(error?.code || '');
    if (code !== 'max_tokens' && code !== 'ANTHROPIC_OUTPUT_TRUNCATED') throw error;

    const baseline = Number.isInteger(current) && current > 0 ? current : 8500;
    const retryBudget = Math.min(cap, Math.max(16000, baseline * 2));
    if (retryBudget <= baseline) throw error;

    return request({ ...options, maxOutputTokens: retryBudget });
  }
}
