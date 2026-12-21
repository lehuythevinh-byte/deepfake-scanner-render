import { readFile } from 'node:fs/promises';
import { evaluateMediaRegionBenchmark } from '../server/services/mediaRegionBenchmarkCore.mjs';

function parseArgs(argv) {
  const args = { input: '', split: 'test', iouThreshold: 0.5 };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === '--input' || item === '-i') args.input = argv[++index] || '';
    else if (item === '--split') args.split = argv[++index] || 'test';
    else if (item === '--iou') args.iouThreshold = Number(argv[++index]);
    else if (item === '--help' || item === '-h') args.help = true;
    else if (!item.startsWith('-') && !args.input) args.input = item;
    else throw new Error('Tham số không hợp lệ: ' + item);
  }
  return args;
}
const help = [
  'Benchmark vùng ảnh/video của Claude dựa trên bounding box do người kiểm duyệt gán nhãn.',
  'Cách dùng: npm run benchmark:regions -- --input ./media-region-benchmark.jsonl --split test --iou 0.5',
  'Mỗi dòng JSONL: {id,split,expectedRegions:[{regionType,x,y,width,height}],predictedRegions:[...]}',
  'Tọa độ chuẩn hóa 0..1000; predictedRegions=null nghĩa là model không trả kết quả cho mẫu.',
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
    process.stdout.write(JSON.stringify(evaluateMediaRegionBenchmark(rows, {
      split: args.split, iouThreshold: args.iouThreshold,
    }), null, 2) + '\n');
  }
} catch (error) {
  process.stderr.write(String(error?.message || error) + '\n');
  process.exitCode = 1;
}
