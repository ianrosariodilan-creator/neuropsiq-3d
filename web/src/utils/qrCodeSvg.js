// Pure local ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level L, Versions 1..12)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(dataBytes, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(dataBytes.length + ecCount);
  res.set(dataBytes, 0);
  for (let i = 0; i < dataBytes.length; i += 1) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

// Version specs for ECC Level L (01)
const VERSION_SPECS = [
  null,
  { size: 21, align: [], remBits: 0, blocks: [[19, 7, 1]] },
  { size: 25, align: [6, 18], remBits: 7, blocks: [[34, 10, 1]] },
  { size: 29, align: [6, 22], remBits: 7, blocks: [[55, 15, 1]] },
  { size: 33, align: [6, 26], remBits: 7, blocks: [[80, 20, 1]] },
  { size: 37, align: [6, 30], remBits: 7, blocks: [[108, 26, 1]] },
  { size: 41, align: [6, 34], remBits: 7, blocks: [[68, 18, 2]] },
  { size: 45, align: [6, 22, 38], remBits: 0, blocks: [[78, 20, 2]] },
  { size: 49, align: [6, 24, 42], remBits: 0, blocks: [[97, 24, 2]] },
  { size: 53, align: [6, 26, 46], remBits: 0, blocks: [[116, 30, 2]] },
  { size: 57, align: [6, 28, 50], remBits: 0, blocks: [[68, 18, 2], [69, 18, 2]] },
  { size: 61, align: [6, 30, 54], remBits: 0, blocks: [[81, 20, 4]] },
  { size: 65, align: [6, 32, 58], remBits: 0, blocks: [[92, 24, 2], [93, 24, 2]] },
];

function getTotalDataBytes(spec) {
  return spec.blocks.reduce((sum, [dataLen, , count]) => sum + dataLen * count, 0);
}

function chooseVersion(byteLen) {
  for (let v = 1; v < VERSION_SPECS.length; v += 1) {
    const spec = VERSION_SPECS[v];
    const totalDataBits = getTotalDataBytes(spec) * 8;
    const countBits = v >= 10 ? 16 : 8;
    const neededBits = 4 + countBits + byteLen * 8;
    if (neededBits <= totalDataBits) {
      return v;
    }
  }
  return -1;
}

function buildDataCodewords(bytes, version) {
  const spec = VERSION_SPECS[version];
  const totalDataBytes = getTotalDataBytes(spec);
  const countBits = version >= 10 ? 16 : 8;
  const bits = [];

  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, countBits);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const maxBits = totalDataBytes * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) {
      val = (val << 1) | bits[i + j];
    }
    codewords.push(val);
  }

  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < totalDataBytes) {
    codewords.push(pads[padIdx % 2]);
    padIdx += 1;
  }

  // Split into RS blocks and interleave
  const dataBlocks = [];
  const ecBlocks = [];
  let cursor = 0;
  let maxDataLen = 0;
  let ecLen = 0;

  for (const [dataLen, blockEcLen, count] of spec.blocks) {
    ecLen = blockEcLen;
    maxDataLen = Math.max(maxDataLen, dataLen);
    for (let c = 0; c < count; c += 1) {
      const slice = new Uint8Array(codewords.slice(cursor, cursor + dataLen));
      cursor += dataLen;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, blockEcLen));
    }
  }

  const finalBytes = [];
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalBytes.push(blk[i]);
    }
  }
  for (let i = 0; i < ecLen; i += 1) {
    for (const ec of ecBlocks) {
      if (i < ec.length) finalBytes.push(ec[i]);
    }
  }

  const finalBits = [];
  for (const b of finalBytes) {
    for (let i = 7; i >= 0; i -= 1) {
      finalBits.push((b >> i) & 1);
    }
  }
  for (let r = 0; r < spec.remBits; r += 1) {
    finalBits.push(0);
  }
  return finalBits;
}

function getBchFormatBits(maskIdx) {
  const data = (0b01 << 3) | (maskIdx & 7); // ECC L = 01
  let d = data << 10;
  const gen = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((d >> i) & 1) {
      d ^= gen << (i - 10);
    }
  }
  return ((data << 10) | d) ^ 0x5412;
}

function getBchVersionBits(version) {
  let d = version << 12;
  const gen = 0x1f25;
  for (let i = 17; i >= 12; i -= 1) {
    if ((d >> i) & 1) {
      d ^= gen << (i - 12);
    }
  }
  return (version << 12) | d;
}

function createFunctionMatrix(version) {
  const spec = VERSION_SPECS[version];
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setFn = (r, c, val) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = val ? 1 : 0;
    reserved[r][c] = 1;
  };

  const placeFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setFn(r, c, 0);
        } else {
          const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFn(r, c, isBorder || isCenter ? 1 : 0);
        }
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Alignment patterns
  const centers = spec.align;
  for (const cr of centers) {
    for (const cc of centers) {
      const overlapsFinder =
        (cr <= 8 && cc <= 8) || (cr <= 8 && cc >= n - 9) || (cr >= n - 9 && cc <= 8);
      if (overlapsFinder) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const isDark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFn(cr + dr, cc + dc, isDark ? 1 : 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    const dark = i % 2 === 0 ? 1 : 0;
    if (!reserved[6][i]) setFn(6, i, dark);
    if (!reserved[i][6]) setFn(i, 6, dark);
  }

  // Dark module
  setFn(n - 8, 8, 1);

  // Reserve format info areas
  for (let i = 0; i < 9; i += 1) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][n - 1 - i] = 1;
    if (i < 7) reserved[n - 1 - i][8] = 1;
  }

  // Version info for V >= 7
  if (version >= 7) {
    const vBits = getBchVersionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = (vBits >> i) & 1;
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  return { n, grid, reserved };
}

function applyMaskAndFormat(base, dataBits, maskIdx) {
  const n = base.n;
  const mat = base.grid.map((row) => Int8Array.from(row));

  const maskFn = (r, c) => {
    switch (maskIdx) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7:
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        return false;
    }
  };

  let bitIdx = 0;
  let upward = true;
  for (let colRight = n - 1; colRight > 0; colRight -= 2) {
    if (colRight === 6) colRight -= 1;
    for (let step = 0; step < n; step += 1) {
      const r = upward ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc += 1) {
        const c = colRight - dc;
        if (base.reserved[r][c]) continue;
        const bit = bitIdx < dataBits.length ? dataBits[bitIdx] : 0;
        bitIdx += 1;
        mat[r][c] = maskFn(r, c) ? bit ^ 1 : bit;
      }
    }
    upward = !upward;
  }

  const fmt = getBchFormatBits(maskIdx);
  for (let i = 0; i < 15; i += 1) {
    const bit = (fmt >> i) & 1;
    // Top-left around finder
    if (i < 6) mat[8][i] = bit;
    else if (i < 8) mat[8][i + 1] = bit;
    else mat[8][n - 15 + i] = bit;

    if (i < 8) mat[n - 1 - i][8] = bit;
    else if (i === 8) mat[7][8] = bit;
    else mat[14 - i][8] = bit;
  }

  return mat;
}

function scorePenalty(mat) {
  const n = mat.length;
  let penalty = 0;

  // Rule 1: runs of 5+ same color
  for (let r = 0; r < n; r += 1) {
    let runColor = mat[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (mat[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = mat[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < n; c += 1) {
    let runColor = mat[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (mat[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = mat[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }

  // Rule 4: dark ratio balance
  let darkCount = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (mat[r][c] === 1) darkCount += 1;
    }
  }
  const pct = (darkCount * 100) / (n * n);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text || '')));
  let version = chooseVersion(bytes.length);
  if (version === -1) {
    // Fallback if an extraordinarily long string exceeds V12 capacity
    version = 12;
  }
  const maxBytes = getTotalDataBytes(VERSION_SPECS[version]) - 3;
  const safeBytes = bytes.length > maxBytes ? bytes.slice(0, maxBytes) : bytes;

  const dataBits = buildDataCodewords(safeBytes, version);
  const base = createFunctionMatrix(version);

  let bestMat = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = applyMaskAndFormat(base, dataBits, mask);
    const pen = scorePenalty(candidate);
    if (pen < bestScore) {
      bestScore = pen;
      bestMat = candidate;
    }
  }

  return {
    version,
    size: bestMat.length,
    matrix: bestMat,
  };
}

export function renderQrCodeSvg(text, { quietZone = 4 } = {}) {
  const { size, matrix } = encodeQrMatrix(text);
  const total = size + quietZone * 2;
  let path = '';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (matrix[r][c] === 1) {
        path += `M${c + quietZone},${r + quietZone}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="QR Code da cena atual"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${path}" fill="#070b14"/></svg>`;
}
