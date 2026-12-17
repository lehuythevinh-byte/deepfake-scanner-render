import test from 'node:test';
import assert from 'node:assert/strict';
import { requestWithAnthropicTruncationRetry } from '../server/services/anthropicOutputRetry.mjs';

test('retries once with a larger bounded output budget after max_tokens', async () => {
  const budgets = [];
  const result = await requestWithAnthropicTruncationRetry(async (options) => {
    budgets.push(options.maxOutputTokens);
    if (budgets.length === 1) {
      const error = new Error('output truncated');
      error.code = 'max_tokens';
      throw error;
    }
    return { text: 'complete', budget: options.maxOutputTokens };
  }, { maxOutputTokens: 16000 }, 128000);

  assert.deepEqual(budgets, [16000, 32000]);
  assert.deepEqual(result, { text: 'complete', budget: 32000 });
});

test('does not retry non-token failures', async () => {
  let attempts = 0;
  await assert.rejects(() => requestWithAnthropicTruncationRetry(async () => {
    attempts += 1;
    const error = new Error('quota');
    error.code = 'rate_limit';
    throw error;
  }, { maxOutputTokens: 16000 }), /quota/);
  assert.equal(attempts, 1);
});

test('never retries beyond the configured Anthropic output cap', async () => {
  let attempts = 0;
  const error = new Error('output truncated');
  error.code = 'max_tokens';
  await assert.rejects(() => requestWithAnthropicTruncationRetry(async () => {
    attempts += 1;
    throw error;
  }, { maxOutputTokens: 24000 }, 24000), /output truncated/);
  assert.equal(attempts, 1);
});

test('keeps the default text scan retry budget smaller than a full forensic retry', async () => {
  const budgets = [];
  const result = await requestWithAnthropicTruncationRetry(async (options) => {
    budgets.push(options.maxOutputTokens);
    if (budgets.length === 1) {
      const error = new Error('output truncated');
      error.code = 'max_tokens';
      throw error;
    }
    return { text: 'complete', budget: options.maxOutputTokens };
  }, { maxOutputTokens: 4500 }, 128000);
  assert.deepEqual(budgets, [4500, 9000]);
  assert.equal(result.text, 'complete');
});
