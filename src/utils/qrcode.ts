/**
 * Pure-TypeScript QR Code Model 2 (Byte mode, ECC Level M, Versions 1-15) SVG generator.
 * Used to render WeChat share QR codes locally without external API calls.
 */

interface VersionSpec {
  totalCodewords: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  alignments: readonly number[];
}

// ISO/IEC 18004 Error Correction Level M parameters for versions 1 through 15.
const VERSION_SPECS: readonly VersionSpec[] = [
  { totalCodewords: 26, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0, alignments: [] },
  { totalCodewords: 44, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0, alignments: [6, 18] },
  { totalCodewords: 70, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0, alignments: [6, 22] },
  { totalCodewords: 100, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0, alignments: [6, 26] },
  { totalCodewords: 134, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0, alignments: [6, 30] },
  { totalCodewords: 172, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0, alignments: [6, 34] },
  { totalCodewords: 196, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0, alignments: [6, 22, 38] },
  { totalCodewords: 242, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39, alignments: [6, 24, 42] },
  { totalCodewords: 292, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37, alignments: [6, 26, 46] },
  { totalCodewords: 346, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44, alignments: [6, 28, 50] },
  { totalCodewords: 404, ecPerBlock: 30, g1Blocks: 1, g1Data: 50, g2Blocks: 4, g2Data: 51, alignments: [6, 30, 54] },
  { totalCodewords: 466, ecPerBlock: 22, g1Blocks: 6, g1Data: 36, g2Blocks: 2, g2Data: 37, alignments: [6, 32, 58] },
  { totalCodewords: 532, ecPerBlock: 22, g1Blocks: 8, g1Data: 37, g2Blocks: 1, g2Data: 38, alignments: [6, 34, 62] },
  {
    totalCodewords: 581,
    ecPerBlock: 24,
    g1Blocks: 4,
    g1Data: 40,
    g2Blocks: 5,
    g2Data: 41,
    alignments: [6, 26, 46, 66],
  },
  {
    totalCodewords: 655,
    ecPerBlock: 24,
    g1Blocks: 5,
    g1Data: 41,
    g2Blocks: 5,
    g2Data: 42,
    alignments: [6, 26, 48, 70],
  },
];

// GF(256) with primitive polynomial 0x11D (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeEcc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildGeneratorPoly(ecCount);
  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        msg[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return msg.slice(data.length);
}

function encodeDataBits(bytes: Uint8Array, version: number, totalDataCodewords: number): Uint8Array {
  const bits: number[] = [];
  const pushBits = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >> i) & 1);
    }
  };

  // Byte mode indicator (0100)
  pushBits(0b0100, 4);
  // Character count indicator: 8 bits for V1-V9, 16 bits for V10+
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const totalDataBits = totalDataCodewords * 8;
  const terminator = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminator; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i * 8 + b];
    }
    codewords[i] = val;
  }

  const padBytes = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < totalDataCodewords; i++, p ^= 1) {
    codewords[i] = padBytes[p];
  }
  return codewords;
}

function interleaveBlocks(dataCodewords: Uint8Array, spec: VersionSpec): Uint8Array {
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.g1Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + spec.g1Data);
    offset += spec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(computeEcc(block, spec.ecPerBlock));
  }
  for (let i = 0; i < spec.g2Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + spec.g2Data);
    offset += spec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(computeEcc(block, spec.ecPerBlock));
  }

  const result = new Uint8Array(spec.totalCodewords);
  let idx = 0;
  const maxDataLen = Math.max(spec.g1Data, spec.g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) result[idx++] = block[i];
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of ecBlocks) {
      result[idx++] = block[i];
    }
  }
  return result;
}

function formatInfoBits(mask: number): number {
  // EC level M = 00
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function versionInfoBits(version: number): number {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function buildMatrix(version: number, spec: VersionSpec, codewords: Uint8Array): { size: number; modules: Uint8Array } {
  const size = version * 4 + 17;
  // 0 = unset, 1 = light, 2 = dark; isFunc marks non-data modules
  const modules = new Uint8Array(size * size);
  const isFunc = new Uint8Array(size * size);

  const setFunc = (r: number, c: number, dark: boolean) => {
    modules[r * size + c] = dark ? 1 : 0;
    isFunc[r * size + c] = 1;
  };

  // Finder patterns + 1px white separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFunc(r, c, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const pos = spec.alignments;
  for (let i = 0; i < pos.length; i++) {
    for (let j = 0; j < pos.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) {
        continue;
      }
      const cr = pos[i];
      const cc = pos[j];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(cr + dr, cc + dc, dist !== 1);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!isFunc[6 * size + i]) setFunc(6, i, i % 2 === 0);
    if (!isFunc[i * size + 6]) setFunc(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setFunc(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8 * size + i]) setFunc(8, i, false);
    if (!isFunc[i * size + 8]) setFunc(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, false);
    if (i < 7) setFunc(size - 1 - i, 8, false);
  }

  // Reserve and write version info for V7+
  if (version >= 7) {
    const vBits = versionInfoBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data + ECC bits in zigzag columns
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const upward = ((right + 1) & 2) === 0;
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r * size + c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        modules[r * size + c] = dark ? 1 : 0;
      }
    }
  }

  const applyMask = (mask: number, target: Uint8Array) => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        let val = modules[idx];
        if (!isFunc[idx]) {
          let invert = false;
          switch (mask) {
            case 0:
              invert = (r + c) % 2 === 0;
              break;
            case 1:
              invert = r % 2 === 0;
              break;
            case 2:
              invert = c % 3 === 0;
              break;
            case 3:
              invert = (r + c) % 3 === 0;
              break;
            case 4:
              invert = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
              break;
            case 5:
              invert = ((r * c) % 2) + ((r * c) % 3) === 0;
              break;
            case 6:
              invert = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
              break;
            case 7:
              invert = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
              break;
          }
          if (invert) val ^= 1;
        }
        target[idx] = val;
      }
    }

    // Write format info
    const fmt = formatInfoBits(mask);
    for (let i = 0; i < 15; i++) {
      const bit = ((fmt >> i) & 1) === 1 ? 1 : 0;
      // Vertical strip
      if (i < 6) target[i * size + 8] = bit;
      else if (i < 8) target[(i + 1) * size + 8] = bit;
      else target[(size - 15 + i) * size + 8] = bit;
      // Horizontal strip
      if (i < 8) target[8 * size + (size - 1 - i)] = bit;
      else if (i < 9) target[8 * size + 7] = bit;
      else target[8 * size + (14 - i)] = bit;
    }
  };

  let bestMask = 0;
  let bestPenalty = Infinity;
  const candidate = new Uint8Array(size * size);
  for (let m = 0; m < 8; m++) {
    applyMask(m, candidate);
    const penalty = scorePenalty(candidate, size);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = m;
    }
  }

  const finalModules = new Uint8Array(size * size);
  applyMask(bestMask, finalModules);
  return { size, modules: finalModules };
}

function scorePenalty(modules: Uint8Array, size: number): number {
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in rows/columns
  for (let r = 0; r < size; r++) {
    let runColor = -1;
    let runLen = 0;
    for (let c = 0; c < size; c++) {
      const color = modules[r * size + c];
      if (color === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = color;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = -1;
    let runLen = 0;
    for (let r = 0; r < size; r++) {
      const color = modules[r * size + c];
      if (color === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = color;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r * size + c];
      if (
        v === modules[r * size + c + 1] &&
        v === modules[(r + 1) * size + c] &&
        v === modules[(r + 1) * size + c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like 1:1:3:1:1 patterns
  const matchPattern = (arr: number[]): number => {
    let count = 0;
    for (let i = 0; i <= arr.length - 11; i++) {
      if (
        (arr[i] === 1 &&
          arr[i + 1] === 0 &&
          arr[i + 2] === 1 &&
          arr[i + 3] === 1 &&
          arr[i + 4] === 1 &&
          arr[i + 5] === 0 &&
          arr[i + 6] === 1 &&
          arr[i + 7] === 0 &&
          arr[i + 8] === 0 &&
          arr[i + 9] === 0 &&
          arr[i + 10] === 0) ||
        (arr[i] === 0 &&
          arr[i + 1] === 0 &&
          arr[i + 2] === 0 &&
          arr[i + 3] === 0 &&
          arr[i + 4] === 1 &&
          arr[i + 5] === 0 &&
          arr[i + 6] === 1 &&
          arr[i + 7] === 1 &&
          arr[i + 8] === 1 &&
          arr[i + 9] === 0 &&
          arr[i + 10] === 1)
      ) {
        count += 40;
      }
    }
    return count;
  };

  const line = new Array<number>(size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) line[c] = modules[r * size + c];
    penalty += matchPattern(line);
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r < size; r++) line[r] = modules[r * size + c];
    penalty += matchPattern(line);
  }

  // Rule 4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let i = 0; i < modules.length; i++) darkCount += modules[i];
  const percent = (darkCount * 100) / modules.length;
  const k = Math.floor(Math.abs(percent - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQrMatrix(text: string): { size: number; modules: Uint8Array } {
  const bytes = new TextEncoder().encode(text);
  let version = -1;
  let spec: VersionSpec | undefined;

  for (let v = 1; v <= VERSION_SPECS.length; v++) {
    const candidate = VERSION_SPECS[v - 1];
    const totalData = candidate.g1Blocks * candidate.g1Data + candidate.g2Blocks * candidate.g2Data;
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    const maxBytes = Math.floor((totalData * 8 - headerBits) / 8);
    if (bytes.length <= maxBytes) {
      version = v;
      spec = candidate;
      break;
    }
  }

  if (version === -1 || !spec) {
    throw new Error(`Input too long for QR code (${bytes.length} bytes)`);
  }

  const totalData = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
  const dataCodewords = encodeDataBits(bytes, version, totalData);
  const finalCodewords = interleaveBlocks(dataCodewords, spec);
  return buildMatrix(version, spec, finalCodewords);
}

/**
 * Generate a crisp SVG QR code string for the given text (quiet zone included).
 */
export function generateQrSvg(text: string, margin = 2): string {
  const { size, modules } = encodeQrMatrix(text);
  const total = size + margin * 2;
  const parts: string[] = [];

  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (modules[r * size + c] === 1) {
        const start = c;
        while (c < size && modules[r * size + c] === 1) c++;
        parts.push(`M${start + margin},${r + margin}h${c - start}v1h${start - c}z`);
      } else {
        c++;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="微信分享二维码" class="w-44 h-44"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${parts.join('')}" fill="#0f172a"/></svg>`;
}
