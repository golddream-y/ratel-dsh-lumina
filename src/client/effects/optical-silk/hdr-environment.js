// Linear-HDR equirectangular studio environment for the feasibility study.
// Values are real half-float radiances (up to ~1e2), not LDR colours scaled by
// a shader gain. Narrow latitude bands + hotspots + diagonal weave give the
// brushed-film highlights when sampled by a reflection direction.
export const HDR_ENV_W = 512;
export const HDR_ENV_H = 256;

const TAU = Math.PI * 2;

const BANDS = [
  // Broad bright softboxes → continuous glossy sheen bands (the reference's soft
  // white 光泽面 flowing over the curve). Soft-edged, NOT hard wires.
  { v: 0.30, w: 0.120, inten: 30, col: [1.00, 0.99, 0.97], freq: 1.3, phase: 0.4 },
  { v: 0.52, w: 0.130, inten: 26, col: [0.96, 0.98, 1.00], freq: 1.1, phase: 1.9 },
  { v: 0.68, w: 0.100, inten: 22, col: [1.00, 0.96, 0.92], freq: 1.7, phase: 2.6 },
  // v53: narrow strips widened ×4 + dimmed so they read as broad soft flowing
  // sheen that GLIDES on the blue silk, NOT fine filaments that flicker as it moves.
  { v: 0.26, w: 0.120, inten: 6, col: [0.30, 0.55, 1.00], freq: 1.2, phase: 1.1 },
  { v: 0.22, w: 0.080, inten: 4, col: [1.00, 0.99, 0.97], freq: 1.4, phase: 0.2 },
  { v: 0.30, w: 0.064, inten: 6, col: [1.00, 1.00, 1.00], freq: 1.1, phase: 1.7 },
  { v: 0.38, w: 0.088, inten: 5, col: [0.95, 0.97, 1.00], freq: 1.5, phase: 0.9 },
  { v: 0.50, w: 0.072, inten: 5, col: [0.94, 0.97, 1.00], freq: 1.3, phase: 2.3 },
  { v: 0.61, w: 0.080, inten: 4, col: [1.00, 0.99, 0.97], freq: 1.5, phase: 0.4 },
  { v: 0.72, w: 0.064, inten: 4, col: [0.90, 0.95, 1.00], freq: 1.1, phase: 1.2 },
];

// Broad soft glows (NOT point sources): discrete hotspots reflected as flickering
// light points; wide low-intensity glows give continuous flowing sheen instead.
const HOTSPOTS = [
  { u: 0.68, v: 0.29, wu: 0.22, wv: 0.16, inten: 5, col: [1.00, 0.99, 0.96] },
  { u: 0.72, v: 0.38, wu: 0.20, wv: 0.15, inten: 4, col: [1.00, 0.98, 0.95] },
  { u: 0.61, v: 0.52, wu: 0.21, wv: 0.16, inten: 4, col: [0.94, 0.97, 1.00] },
  { u: 0.80, v: 0.66, wu: 0.20, wv: 0.15, inten: 3, col: [1.00, 0.99, 0.97] },
];

async function buildHdrEnvironmentData() {
  const W = HDR_ENV_W, H = HDR_ENV_H;
  const out = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    if (y % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    const v = (y + 0.5) / H;
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      let r = 0.055 + 0.030 * (1.0 - v);
      let g = 0.095 + 0.045 * (1.0 - v);
      let b = 0.230 + 0.080 * (1.0 - v);

      for (const band of BANDS) {
        const d = (v - band.v) / band.w;
        const shape = Math.exp(-d * d);
        // Two incommensurate u-waves break the band into stretched filaments.
        const weave = 0.30 + 0.70 * Math.pow(
          0.5 + 0.5 * Math.sin(TAU * band.freq * u + band.phase + Math.sin(TAU * 2.1 * u) * 1.3),
          2,
        );
        const s = shape * band.inten * weave;
        r += s * band.col[0]; g += s * band.col[1]; b += s * band.col[2];
      }

      const fil = Math.pow(
        0.5 + 0.5 * Math.sin(TAU * (11 * u + 3 * v) + Math.sin(TAU * 2 * u) * 1.7),
        6,
      ) * 0.10;
      r += fil; g += fil * 0.92; b += fil * 0.86;

      for (const h of HOTSPOTS) {
        const du = (u - h.u) / h.wu, dv = (v - h.v) / h.wv;
        const s = h.inten * Math.exp(-(du * du + dv * dv) * 2.0);
        r += s * h.col[0]; g += s * h.col[1]; b += s * h.col[2];
      }

      const i = (y * W + x) * 4;
      out[i] = Math.min(r, 60000);
      out[i + 1] = Math.min(g, 60000);
      out[i + 2] = Math.min(b, 60000);
      out[i + 3] = 1;
    }
  }
  // Node 24 / modern browsers expose Float16Array; its buffer is the Uint16
  // half-float payload WebGPU writeTexture expects for rgba16float.
  return typeof Float16Array === 'function'
    ? new Uint16Array(new Float16Array(out).buffer)
    : Uint16Array.from(out, toHalf);
}


const _f32 = new Float32Array(1), _u32 = new Uint32Array(_f32.buffer);
function toHalf(value) {
  _f32[0] = Math.min(Math.max(value, 0), 65504);
  const x = _u32[0];
  let bits = (x >> 16) & 0x8000;
  let m = (x >> 12) & 0x07ff;
  const e = (x >> 23) & 0xff;
  if (e < 103) return bits;
  if (e > 142) { bits |= 0x7c00; if (e !== 255) bits |= (x & 0x007fffff) ? 1 : 0; return bits; }
  if (e < 113) { m |= 0x0800; bits |= (m >> (114 - e)) + ((m >> (113 - e)) & 1); return bits; }
  bits |= ((e - 112) << 10) | (m >> 1);
  bits += m & 1;
  return bits;
}
function fromHalf(h) {
  const s = (h & 0x8000) >> 15, e = (h & 0x7c00) >> 10, f = h & 0x03ff;
  if (e === 0) return (s ? -1 : 1) * Math.pow(2, -14) * (f / 1024);
  if (e === 31) return f ? NaN : (s ? -Infinity : Infinity);
  return (s ? -1 : 1) * Math.pow(2, e - 15) * (1 + f / 1024);
}
// Box-filtered mip chain for roughness-dependent environment lookup.
// Five levels keep every bytesPerRow a multiple of 256 (512*8 .. 32*8).
export const MIP_LEVELS = 5;

export async function buildHdrMips() {
  const base = await buildHdrEnvironmentData();
  const HALF_TO_FLOAT = Float32Array.from({length: 65536}, (_, i) => fromHalf(i));
  const levels = [base];
  let w = HDR_ENV_W, h = HDR_ENV_H;
  for (let m = 1; m < MIP_LEVELS; m++) {
    const pw = w, ph = h;
    w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
    const src = levels[m - 1], dst = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 4; c++) {
          let sum = 0;
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              const sx = Math.min(pw - 1, x * 2 + dx), sy = Math.min(ph - 1, y * 2 + dy);
              // Reinterpret half bits via Float16Array for correct averaging.
              sum += HALF_TO_FLOAT[src[(sy * pw + sx) * 4 + c]];
            }
          }
          dst[(y * w + x) * 4 + c] = toHalf(sum * 0.25);
        }
      }
    }
    levels.push(dst);
  }
  return levels;
}
