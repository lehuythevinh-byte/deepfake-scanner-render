import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPrivacySafeMediaAuditSnapshot,
  buildSafeBotReportContext,
} from '../server/services/mediaPrivacyCore.mjs';

test('SafeBot report context keeps only allowlisted forensic metadata and never exposes raw media/text', () => {
  const report = {
    overallStatus: 'suspicious',
    summary: 'PRIVATE SUMMARY alice@example.com 0912345678',
    fileName: 'passport-alice.png',
    imageAuthenticity: { status: 'suspicious', confidenceLevel: 'high', statusLabel: 'free-form private text' },
    evidenceReport: {
      evidenceCoverage: 'two_engine_review',
      sources: [{ provider: 'Sightengine', status: 'completed', scoreCoverage: 'complete', sampledFrameCount: 4, requestId: 'secret' }],
    },
    providerComparison: {
      sightengine: { status: 'completed', aiGeneratedScore: 0.91, deepfakeScore: 0.74, message: 'do not include this' },
    },
    mediaAuthenticityFindings: [
      { type: 'face_swap_or_deepfake', status: 'visual_cue', evidenceSource: 'claude_visual_review', evidence: 'private face details' },
    ],
    evidenceAgreement: {
      categories: [
        { key: 'deepfake', relation: 'both_signal', detector: { maxScore: 0.74, band: 'review' }, claude: { observationCount: 2 } },
      ],
    },
    videoEvidence: {
      durationSeconds: 28,
      sightengineFrames: Array.from({ length: 20 }, (_, index) => ({
        frameIndex: index, timestampSeconds: index, aiGeneratedScore: 0.2, deepfakeScore: 0.8,
      })),
    },
    scamRisks: { detected: true, riskLevel: 'high', explanation: 'secret conversation text', exactQuotes: ['private quote'] },
    impersonationRisks: { detected: true, riskLevel: 'medium', explanation: 'private identity evidence' },
    youthRisks: { detected: true, riskLevel: 'high', riskTypes: ['blackmail', 'custom private value'] },
    imageContentAnalysis: {
      description: 'OCR: alice@example.com and bank details',
      privacyExposure: { detected: true, categories: ['Email', 'Số điện thoại', 'untrusted category'] },
    },
    sourcesAndEvidence: { extractedOcrText: 'secret OCR', analyzedLinks: [{ url: 'https://private.invalid' }] },
  };
  const snapshot = buildPrivacySafeMediaAuditSnapshot(report, { scanMode: 'video_frame' });
  const context = buildSafeBotReportContext(snapshot);
  const serialized = JSON.stringify(context);
  assert.equal(context.overallStatus, 'suspicious');
  assert.equal(context.scanMode, 'video_frame');
  assert.equal(context.detectorScores.aiGenerated, 0.91);
  assert.equal(context.evidenceAgreement[0].relation, 'both_signal');
  assert.equal(context.videoEvidence.frames.length, 12);
  assert.equal(context.scamRisk.detected, true);
  assert.deepEqual(context.youthRisk.riskTypes, ['blackmail']);
  for (const forbidden of ['alice@example.com', '0912345678', 'passport-alice.png', 'secret OCR', 'private quote', 'private.invalid', 'private face details']) {
    assert.ok(!serialized.includes(forbidden), 'unexpected private field leaked: ' + forbidden);
  }
});

test('SafeBot report projection degrades incomplete and malformed fields to explicit unknown states', () => {
  const context = buildSafeBotReportContext({
    scanMode: 'unknown',
    overallStatus: 'authentic',
    evidenceCoverage: 'unknown',
    detectorScores: { aiGenerated: 8, deepfake: -1 },
    evidenceAgreement: [{ key: 'unknown', relation: 'confirmed_authentic', detectorBand: 'certain' }],
    videoEvidence: { sampledFrameCount: 900, frames: [{ timestampSeconds: 900, aiGeneratedScore: 3 }] },
  });
  assert.equal(context.scanMode, 'unknown');
  assert.equal(context.overallStatus, 'inconclusive');
  assert.equal(context.evidenceCoverage, 'insufficient');
  assert.equal(context.detectorScores.aiGenerated, null);
  assert.equal(context.evidenceAgreement[0].relation, 'insufficient_data');
  assert.equal(context.videoEvidence.sampledFrameCount, 12);
  assert.equal(context.videoEvidence.frames[0].timestampSeconds, 600);
  assert.equal(context.videoEvidence.frames[0].aiGeneratedScore, null);
  assert.equal(context.scamRisk.detected, null);
  assert.equal(context.impersonationRisk.detected, null);
  assert.equal(context.youthRisk.detected, null);
  assert.equal(buildSafeBotReportContext(null), null);
});
