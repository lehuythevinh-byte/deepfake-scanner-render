import { readFile } from 'node:fs/promises';
import { normalizeUrlTarget, inspectUrlTarget } from '../server/services/urlReputationCore.mjs';
import { lookupVirusTotalUrl, lookupGoogleWebRiskUrl } from '../server/services/urlReputationProviders.mjs';
import { calculateBinaryMetrics } from '../server/services/urlReputationBenchmarkCore.mjs';

function parseArgs(argv) {
  const args = { input: '', delayMs: 0, maxItems: 100 };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === '--input' || item === '-i') args.input = argv[++index] || '';
    else if (item === '--delay-ms') args.delayMs = Number(argv[++index]);
    else if (item === '--max-items') args.maxItems = Number(argv[++index]);
    else if (item === '--help' || item === '-h') args.help = true;
    else if (!item.startsWith('-') && !args.input) args.input = item;
    else throw new Error('Tham số không hợp lệ: ' + item);
  }
  return args;
}

const help = [
  'Đánh giá URL Reputation trên bộ dữ liệu gán nhãn JSONL.',
  'Cách dùng: URL_REPUTATION_BENCHMARK_CONSENT=true npm run benchmark:url-reputation -- --input ./url-benchmark.jsonl',
  'Mỗi dòng: {"id":"case-001","url":"https://...","expected":"malicious"}; label chỉ nhận malicious hoặc benign.',
  'Yêu cầu GOOGLE_WEB_RISK_API_KEY và/hoặc VIRUSTOTAL_API_KEY + VIRUSTOTAL_API_TIER phù hợp.',
  'Báo cáo không in URL hay API key. Chỉ dùng URL công khai, không nhạy cảm và đã có ground truth độc lập.',
  'Web Risk/VirusTotal đều nhận URL đầy đủ khi được gọi; biến consent bắt buộc không thay cho việc rà soát điều khoản.',
].join('\n');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRiskVerdict(verdict) {
  return verdict === 'malicious' || verdict === 'suspicious';
}

function formatRate(value) {
  return value === null ? null : Number((value * 100).toFixed(2));
}

function presentMetrics(metrics, sampleCount) {
  return {
    ...metrics,
    coveragePercent: sampleCount > 0 ? Number((metrics.evaluated / sampleCount * 100).toFixed(2)) : 0,
    precisionPercent: formatRate(metrics.precision),
    recallPercent: formatRate(metrics.recall),
    falsePositiveRatePercent: formatRate(metrics.falsePositiveRate),
    falseNegativeRatePercent: formatRate(metrics.falseNegativeRate),
    accuracyPercent: formatRate(metrics.accuracy),
  };
}

try {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(help + '\n');
  } else {
    if (process.env.URL_REPUTATION_BENCHMARK_CONSENT !== 'true') {
      throw new Error('Từ chối chạy: cần đặt URL_REPUTATION_BENCHMARK_CONSENT=true sau khi đã đọc và chấp thuận việc gửi URL kiểm thử cho provider.');
    }
    if (!args.input) throw new Error('Thiếu --input. Dùng --help để xem cách chạy.');
    if (!Number.isInteger(args.maxItems) || args.maxItems < 1 || args.maxItems > 1000) {
      throw new Error('--max-items phải nằm trong khoảng 1–1000.');
    }
    if (!Number.isFinite(args.delayMs) || args.delayMs < 0 || args.delayMs > 60000) {
      throw new Error('--delay-ms phải nằm trong khoảng 0–60000.');
    }

    const providers = [];
    const vtKey = String(process.env.VIRUSTOTAL_API_KEY || '').trim();
    const vtTier = String(process.env.VIRUSTOTAL_API_TIER || '').trim().toLowerCase();
    if (vtKey && ['private', 'public_noncommercial'].includes(vtTier)) {
      providers.push({ id: 'virustotal', lookup: (url) => lookupVirusTotalUrl(url, vtKey, fetch, vtTier) });
    } else if (vtKey) {
      process.stderr.write('Bỏ qua VirusTotal: thiếu VIRUSTOTAL_API_TIER hợp lệ; không gửi URL.\n');
    }

    const webRiskKey = String(process.env.GOOGLE_WEB_RISK_API_KEY || '').trim();
    if (webRiskKey) {
      providers.push({ id: 'google_web_risk', lookup: (url) => lookupGoogleWebRiskUrl(url, webRiskKey) });
    }
    if (!providers.length) throw new Error('Không có provider đủ cấu hình. Kiểm tra API key và tier; không có URL nào được gửi.');

    const raw = await readFile(args.input, 'utf8');
    const rows = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, index) => {
      try { return JSON.parse(line); } catch { throw new Error('JSONL không hợp lệ tại dòng ' + (index + 1)); }
    });
    if (!rows.length) throw new Error('Bộ dữ liệu rỗng.');
    if (rows.length > args.maxItems) throw new Error('Bộ dữ liệu có ' + rows.length + ' dòng, vượt --max-items=' + args.maxItems + '.');
    const ids = new Set();
    const samples = rows.map((row, index) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Bản ghi không hợp lệ tại dòng ' + (index + 1));
      const id = String(row.id || '').trim();
      if (!id || id.length > 80 || ids.has(id)) throw new Error('Thiếu ID hoặc ID trùng/không hợp lệ tại dòng ' + (index + 1));
      ids.add(id);
      if (!['malicious', 'benign'].includes(row.expected)) throw new Error('expected phải là malicious hoặc benign tại dòng ' + (index + 1));
      const target = normalizeUrlTarget(row.url);
      const parsed = new URL(target.normalizedUrl);
      const sensitivePath = /(?:reset|verify|session|password|auth|login)/i.test(parsed.pathname);
      const sensitiveQuery = [...parsed.searchParams.keys()].some((key) => /(?:token|secret|password|session|auth|api[_-]?key|signature)/i.test(key));
      if (sensitivePath || sensitiveQuery) {
        throw new Error('URL có thể chứa thông tin đăng nhập/token tại dòng ' + (index + 1) + '; không đưa URL nhạy cảm vào benchmark.');
      }
      return { id, url: target.normalizedUrl, expected: row.expected === 'malicious' };
    });
    const classCounts = {
      malicious: samples.filter((item) => item.expected).length,
      benign: samples.filter((item) => !item.expected).length,
    };
    if (!classCounts.malicious || !classCounts.benign) throw new Error('Cần có cả mẫu malicious và benign để tính FP/FN.');
    if (args.delayMs === 0 && vtTier === 'public_noncommercial') args.delayMs = 15000;

    // Resolve DNS before any external provider request; private, reserved and unresolved
    // targets are excluded, and no page content/redirect is fetched.
    const eligibleSamples = [];
    let dnsExcluded = 0;
    for (const sample of samples) {
      const inspection = await inspectUrlTarget(sample.url, { allowDnsLookup: true, timeoutMs: 2500 });
      if (inspection.blocked || inspection.dnsStatus !== 'public') {
        dnsExcluded += 1;
        continue;
      }
      eligibleSamples.push(sample);
    }
    if (!eligibleSamples.length) throw new Error('Không có URL nào vượt qua kiểm tra DNS công khai; chưa gửi URL cho provider.');
    const eligibleLabelCounts = {
      malicious: eligibleSamples.filter((item) => item.expected).length,
      benign: eligibleSamples.filter((item) => !item.expected).length,
    };
    if (!eligibleLabelCounts.malicious || !eligibleLabelCounts.benign) {
      throw new Error('Sau kiểm tra DNS, tập mẫu không còn đủ cả hai lớp malicious và benign; chưa gửi URL cho provider.');
    }

    const observations = Object.fromEntries(providers.map((provider) => [provider.id, []]));
    const combined = [];
    const providerFailures = Object.fromEntries(providers.map((provider) => [provider.id, 0]));
    const providerExcluded = Object.fromEntries(providers.map((provider) => [provider.id, 0]));

    for (const sample of eligibleSamples) {
      const results = await Promise.all(providers.map(async (provider) => ({
        id: provider.id,
        result: await provider.lookup(sample.url),
      })));
      const byProvider = Object.fromEntries(results.map((item) => [item.id, item.result]));
      for (const provider of providers) {
        const response = byProvider[provider.id];
        if (response.status === 'ok' && response.verdict) {
          observations[provider.id].push({
            expected: sample.expected,
            predicted: isRiskVerdict(response.verdict),
          });
        } else {
          providerExcluded[provider.id] += 1;
          if (response.status === 'error') providerFailures[provider.id] += 1;
        }
      }

      // A combined result is scored only when every configured provider returns
      // a valid verdict; missing, not-found, unlicensed or failed sources reduce coverage.
      const fullyCovered = providers.every((provider) => (
        byProvider[provider.id].status === 'ok' && Boolean(byProvider[provider.id].verdict)
      ));
      if (fullyCovered) {
        combined.push({
          expected: sample.expected,
          predicted: providers.some((provider) => isRiskVerdict(byProvider[provider.id].verdict)),
        });
      }

      if (args.delayMs > 0) await sleep(args.delayMs);
    }

    const providerMetrics = Object.fromEntries(providers.map((provider) => [
      provider.id,
      {
        metrics: presentMetrics(calculateBinaryMetrics(observations[provider.id]), eligibleSamples.length),
        excluded: providerExcluded[provider.id],
        failures: providerFailures[provider.id],
      },
    ]));

    const result = {
      disclaimer: 'Benchmark chỉ phản ánh bộ dữ liệu và thời điểm kiểm tra này; không phải chứng nhận an toàn hay ước lượng đại diện cho toàn bộ Internet.',
      sampleCount: samples.length,
      dnsExcluded,
      providerCheckedCount: eligibleSamples.length,
      labelCounts: classCounts,
      eligibleLabelCounts,
      providers: providerMetrics,
      combined: {
        metrics: presentMetrics(calculateBinaryMetrics(combined), eligibleSamples.length),
        excludedForIncompleteCoverage: eligibleSamples.length - combined.length,
      },
      groundTruthRequirement: 'Nhãn cần có nguồn xác minh độc lập, thời điểm ghi nhận và quy trình rà soát; URL sạch không khớp ở provider không tự động là ground truth benign.',
    };
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (eligibleSamples.length < 100 || eligibleLabelCounts.malicious < 50 || eligibleLabelCounts.benign < 50) {
      process.stderr.write('Cảnh báo: mẫu nhỏ hoặc mất cân bằng; không dùng các tỷ lệ này để tuyên bố chất lượng triển khai. Khuyến nghị tối thiểu 100 mẫu mỗi lớp và theo dõi confidence interval.\n');
    }
  }
} catch (error) {
  process.stderr.write(String(error?.message || error) + '\n');
  process.exitCode = 1;
}
