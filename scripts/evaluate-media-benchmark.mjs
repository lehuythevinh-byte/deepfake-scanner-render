import { readFile } from 'node:fs/promises';
import { evaluateMediaBenchmark } from '../server/services/mediaBenchmarkCore.mjs';

function parseArgs(argv) {
  const args = { input: '', split: 'test' };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === '--input' || item === '-i') args.input = argv[++index] || '';
    else if (item === '--split') args.split = argv[++index] || 'test';
    else if (item === '--help' || item === '-h') args.help = true;
    else if (!item.startsWith('-') && !args.input) args.input = item;
    else throw new Error('Tham số không hợp lệ: ' + item);
  }
  return args;
}
const help = [
  'Đánh giá bộ dữ liệu gán nhãn Deepfake Scanner',
  'Cách dùng: npm run benchmark:media -- --input ./media-benchmark.jsonl --split test',
  'JSONL mỗi dòng cần có id, split, expected và predicted.',
  'split: train | validation | test; predicted dùng null khi detector từ chối kết luận.',
].join('\n');

try {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) process.stdout.write(help + '\n');
  else {
    if (!args.input) throw new Error('Thiếu --input. Dùng --help để xem cách chạy.');
    const raw = await readFile(args.input, 'utf8');
    const rows = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, index) => {
      try { return JSON.parse(line); } catch { throw new Error('JSONL không hợp lệ tại dòng ' + (index + 1)); }
    });
    process.stdout.write(JSON.stringify(evaluateMediaBenchmark(rows, { split: args.split }), null, 2) + '\n');
  }
} catch (error) {
  process.stderr.write(String(error?.message || error) + '\n');
  process.exitCode = 1;
}
