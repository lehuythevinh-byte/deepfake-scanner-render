const QR_VERSION = 6;
const QR_SIZE = 17 + 4 * QR_VERSION;
const QR_DATA_CODEWORDS = 136;
const QR_EC_CODEWORDS_PER_BLOCK = 18;
const QR_BLOCK_COUNT = 2;
const QR_BYTE_CAPACITY = 134;

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = value;
    LOG[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < EXP.length; i += 1) EXP[i] = EXP[i - 255];
}

function gfMultiply(a, b) {
  if (!a || !b) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function multiplyPolynomials(left, right) {
  const output = new Uint8Array(left.length + right.length - 1);
  for (let i = 0; i < left.length; i += 1) {
    for (let j = 0; j < right.length; j += 1) {
      output[i + j] ^= gfMultiply(left[i], right[j]);
    }
  }
  return output;
}

function reedSolomonDivisor(degree) {
  let result = Uint8Array.of(1);
  for (let i = 0; i < degree; i += 1) {
    result = multiplyPolynomials(result, Uint8Array.of(1, EXP[i]));
  }
  return result;
}

function reedSolomonRemainder(data, divisor) {
  const remainder = new Uint8Array(data.length + divisor.length - 1);
  remainder.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const factor = remainder[i];
    if (factor !== 0) {
      for (let j = 0; j < divisor.length; j += 1) {
        remainder[i + j] ^= gfMultiply(divisor[j], factor);
      }
    }
  }
  return remainder.slice(data.length);
}

function appendBits(bits, value, count) {
  for (let i = count - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
}

function makeDataCodewords(text) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > QR_BYTE_CAPACITY) throw new Error("QR_PAYLOAD_TOO_LONG");
  const bits = [];
  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, 8);
  for (const byte of bytes) appendBits(bits, byte, 8);
  const capacityBits = QR_DATA_CODEWORDS * 8;
  appendBits(bits, 0, Math.min(4, capacityBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let value = 0;
    for (let j = 0; j < 8; j += 1) value = (value << 1) | bits[i + j];
    codewords.push(value);
  }
  let pad = 0;
  while (codewords.length < QR_DATA_CODEWORDS) {
    codewords.push(pad % 2 === 0 ? 0xec : 0x11);
    pad += 1;
  }
  return Uint8Array.from(codewords);
}

function addErrorCorrection(dataCodewords) {
  const blockDataLength = QR_DATA_CODEWORDS / QR_BLOCK_COUNT;
  if (blockDataLength !== 68) throw new Error("QR_BLOCK_CONFIGURATION_INVALID");
  const divisor = reedSolomonDivisor(QR_EC_CODEWORDS_PER_BLOCK);
  const dataBlocks = [];
  const errorBlocks = [];
  for (let block = 0; block < QR_BLOCK_COUNT; block += 1) {
    const part = dataCodewords.slice(block * blockDataLength, (block + 1) * blockDataLength);
    dataBlocks.push(part);
    errorBlocks.push(reedSolomonRemainder(part, divisor));
  }
  const result = [];
  for (let i = 0; i < blockDataLength; i += 1) {
    for (let block = 0; block < QR_BLOCK_COUNT; block += 1) result.push(dataBlocks[block][i]);
  }
  for (let i = 0; i < QR_EC_CODEWORDS_PER_BLOCK; i += 1) {
    for (let block = 0; block < QR_BLOCK_COUNT; block += 1) result.push(errorBlocks[block][i]);
  }
  if (result.length !== 172) throw new Error("QR_CODEWORD_LENGTH_INVALID");
  return result;
}

function bchRemainder(value, polynomial) {
  let remainder = value;
  const degree = 31 - Math.clz32(polynomial);
  while ((31 - Math.clz32(remainder)) >= degree) {
    remainder ^= polynomial << ((31 - Math.clz32(remainder)) - degree);
  }
  return remainder;
}

function buildMatrix(codewords) {
  const matrix = Array.from({ length: QR_SIZE }, () => Array(QR_SIZE).fill(false));
  const reserved = Array.from({ length: QR_SIZE }, () => Array(QR_SIZE).fill(false));
  const setFunction = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= QR_SIZE || y >= QR_SIZE) return;
    matrix[y][x] = Boolean(dark);
    reserved[y][x] = true;
  };

  const drawFinder = (centerX, centerY) => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(centerX + dx, centerY + dy, distance !== 2 && distance !== 4);
      }
    }
  };

  drawFinder(3, 3);
  drawFinder(QR_SIZE - 4, 3);
  drawFinder(3, QR_SIZE - 4);

  for (let i = 8; i <= QR_SIZE - 9; i += 1) {
    setFunction(i, 6, i % 2 === 0);
    setFunction(6, i, i % 2 === 0);
  }

  // Version 6 has three non-overlapping alignment patterns. Two sit on
  // the timing row/column and must overwrite those timing modules.
  const alignmentCenters = [[6, QR_SIZE - 7], [QR_SIZE - 7, 6], [QR_SIZE - 7, QR_SIZE - 7]];
  for (const [centerX, centerY] of alignmentCenters) {
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        setFunction(centerX + dx, centerY + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  // Error-correction level L (01), mask pattern 0. BCH format bits are duplicated.
  const formatData = (0b01 << 3) | 0;
  const formatBits = ((formatData << 10) | bchRemainder(formatData << 10, 0x537)) ^ 0x5412;
  const bit = (index) => ((formatBits >>> index) & 1) !== 0;

  for (let i = 0; i <= 5; i += 1) setFunction(8, i, bit(i));
  setFunction(8, 7, bit(6));
  setFunction(8, 8, bit(7));
  setFunction(7, 8, bit(8));
  for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, bit(i));

  for (let i = 0; i < 8; i += 1) setFunction(QR_SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i += 1) setFunction(8, QR_SIZE - 15 + i, bit(i));
  setFunction(8, QR_SIZE - 8, true);

  const stream = [];
  for (const word of codewords) appendBits(stream, word, 8);
  let streamIndex = 0;
  for (let right = QR_SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vertical = 0; vertical < QR_SIZE; vertical += 1) {
      const y = upward ? QR_SIZE - 1 - vertical : vertical;
      for (let offset = 0; offset < 2; offset += 1) {
        const x = right - offset;
        if (!reserved[y][x]) {
          let dark = streamIndex < stream.length ? stream[streamIndex] === 1 : false;
          if ((x + y) % 2 === 0) dark = !dark;
          matrix[y][x] = dark;
          streamIndex += 1;
        }
      }
    }
  }
  if (streamIndex < stream.length) throw new Error("QR_DATA_PLACEMENT_INCOMPLETE:" + streamIndex + "/" + stream.length);
  return matrix;
}

export function createQrCodeSvg(value) {
  const text = String(value || "").trim();
  if (!text) throw new Error("QR_PAYLOAD_EMPTY");
  const matrix = buildMatrix(addErrorCorrection(makeDataCodewords(text)));
  const quiet = 4;
  const dimension = QR_SIZE + quiet * 2;
  const blocks = [];
  for (let y = 0; y < QR_SIZE; y += 1) {
    for (let x = 0; x < QR_SIZE; x += 1) {
      if (matrix[y][x]) blocks.push("<rect x=\"" + (x + quiet) + "\" y=\"" + (y + quiet) + "\" width=\"1\" height=\"1\"/>");
    }
  }
  return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 " + dimension + " " + dimension
    + "\" role=\"img\" aria-label=\"Mã QR xác minh báo cáo\" shape-rendering=\"crispEdges\">"
    + "<rect width=\"100%\" height=\"100%\" fill=\"#fff\"/>"
    + "<g fill=\"#101828\">" + blocks.join("") + "</g></svg>";
}

export const QR_CODE_INFO = Object.freeze({
  version: QR_VERSION,
  size: QR_SIZE,
  errorCorrection: "L",
  mask: 0,
  byteCapacity: QR_BYTE_CAPACITY,
});
