// Núcleo do escultor: formas por distância (SDF) fundidas em massas lisas, malha por "surface nets" com os vértices
// puxados para a superfície exata, normais pelo gradiente, cor por vértice e pesos de osso tirados da própria forma.
import { MeshoptSimplifier } from 'meshoptimizer';

const hip = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
export const rampa = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mixCor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
export const cor = (hex, rug = 0.7) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, rug]; };
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}

// ---------- formas ----------
const forma = (f, c, r) => ({ f, c, r });
export const esfera = (c, r) => forma((x, y, z) => hip(x - c[0], y - c[1], z - c[2]) - r, c, r);
function rotInv(rot) {                                    // matriz inversa da rotação XYZ (graus)
  const [a, b, c] = rot.map(g => g * Math.PI / 180), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const m = [cb * cc, -cb * sc, sb, ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb, sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb];
  return (x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
}
const local = (c, rot) => { if (!rot) return (x, y, z) => [x - c[0], y - c[1], z - c[2]]; const R = rotInv(rot); return (x, y, z) => R(x - c[0], y - c[1], z - c[2]); };
export const elipse = (c, r, rot) => {
  const L = local(c, rot);
  return forma((x, y, z) => {
    const p = L(x, y, z), a = p[0] / r[0], b = p[1] / r[1], d = p[2] / r[2], k0 = hip(a, b, d), k1 = hip(a / r[0], b / r[1], d / r[2]);
    return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
  }, c, Math.max(...r));
};
export const caixa = (c, h, raio, rot) => {
  const L = local(c, rot);
  return forma((x, y, z) => {
    const p = L(x, y, z), a = Math.abs(p[0]) - h[0] + raio, b = Math.abs(p[1]) - h[1] + raio, d = Math.abs(p[2]) - h[2] + raio;
    return hip(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - raio;
  }, c, hip(h[0], h[1], h[2]));
};
// cone de pontas redondas; ach = achatamento (raio em z dividido pelo raio)
export const cone = (a, b, r1, r2, ach = 1) => {
  const ba = [b[0] - a[0], b[1] - a[1], (b[2] - a[2])], l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2;
  return forma((x, y, z) => {
    const pa = [x - a[0], y - a[1], z - a[2]], h = clamp((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / l2, 0, 1);
    return hip(pa[0] - ba[0] * h, pa[1] - ba[1] * h, (pa[2] - ba[2] * h) / ach) - mix(r1, r2, h);
  }, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], Math.sqrt(l2) / 2 + Math.max(r1, r2) * Math.max(1, ach));
};
export const toro = (c, R, r, rot, esc = [1, 1]) => {      // anel no plano xz local
  const L = local(c, rot);
  return forma((x, y, z) => { const p = L(x, y, z); return hip(hip(p[0] / esc[0], p[2] / esc[1]) - R, p[1]) - r; }, c, (R + r) * Math.max(...esc));
};
export const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- escultura: grupos (um material cada) com formas somadas ou tiradas ----------
export class Grupo {
  constructor(o) { Object.assign(this, { k: 0.02, prims: [] }, o); }
  mais(s, osso, k, op = 1) { this.prims.push({ ...s, osso, k: k === undefined ? this.k : k, op, m: false }); return this; }
  par(s, osso, k, op = 1) { this.mais(s, osso, k, op); this.prims.at(-1).m = true; return this; }                // espelhada em x
  menos(s, k) { return this.mais(s, null, k, -1); }
  menosPar(s, k) { return this.par(s, null, k, -1); }
  d(x, y, z) {
    let d = 1e3; const ax = Math.abs(x);
    for (const p of this.prims) {
      const px = p.m ? ax : x;
      const lim = hip(px - p.c[0], y - p.c[1], z - p.c[2]) - p.r * 1.05;
      if (p.op > 0) { if (lim > d + p.k) continue; d = smin(d, p.f(px, y, z), p.k); }
      else { if (-lim < d - p.k) continue; d = smax(d, -p.f(px, y, z), p.k); }
    }
    if (this.desl && d < 0.06) d += this.desl(x, y, z);
    if (this.corte) d = Math.max(d, this.corte(x, y, z));
    return d;
  }
}
const LADO = (osso, x) => osso.endsWith('*') ? osso.slice(0, -1) + (x >= 0 ? 'E' : 'D') : osso;

// malha um conjunto de grupos numa caixa: { min, max, vox, junta (k entre grupos), fora(x,y,z)=true descarta }
export async function malhar(grupos, o, ossos) {
  const { min, max, vox, junta = 0.003, fora, sigma = 0.02, erro = 0.0004, alvo = 0.5, trava } = o;     // trava(x, y, z): onde a malha não pode ser simplificada
  const D = (x, y, z) => { let d = 1e3; for (const g of grupos) d = smin(d, g.d(x, y, z), junta); return d; };
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / vox) + 1), [nx, ny, nz] = n;
  const V = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const m = B / 2 * vox, dc = D(min[0] + i * vox + m, min[1] + j * vox + m, min[2] + k * vox + m);
    if (Math.abs(dc) > m * 1.75 * 1.6 + 0.02) { if (dc < 0) for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c)] = -1; continue; }
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c)] = D(min[0] + a * vox, min[1] + b * vox, min[2] + c * vox);
  }
  const cel = new Int32Array(nx * ny * nz).fill(-1), P = [];
  const grad = (x, y, z, e) => { const g = [D(x + e, y, z) - D(x - e, y, z), D(x, y + e, z) - D(x, y - e, z), D(x, y, z + e) - D(x, y, z - e)], l = hip(g[0], g[1], g[2]) || 1; return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)]; };
  const AR = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) AR.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let s = 0; for (let a = 0; a < 8; a++) { const q = V[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))]; v.push(q); if (q < 0) s++; }
    if (s === 0 || s === 8) continue;
    let x = 0, y = 0, z = 0, c = 0;
    for (const [a, b] of AR) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); c++; }
    const q = [min[0] + (i + x / c) * vox, min[1] + (j + y / c) * vox, min[2] + (k + z / c) * vox], q0 = q.slice();
    for (let t = 0; t < 3; t++) { const g = grad(...q, vox * 0.3), d = D(...q) / Math.max(g[3], 0.5); for (let a = 0; a < 3; a++) q[a] = clamp(q[a] - g[a] * d, q0[a] - vox * 0.6, q0[a] + vox * 0.6); }
    if (fora && fora(...q)) continue;
    cel[id(i, j, k)] = P.length / 3; P.push(...q);
  }
  const I = [];
  const quad = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = V[id(i, j, k)] < 0;
    if (a !== V[id(i + 1, j, k)] < 0) quad(cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)], !a);
    if (a !== V[id(i, j + 1, k)] < 0) quad(cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)], !a);
    if (a !== V[id(i, j, k + 1)] < 0) quad(cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)], !a);
  }
  // atributos
  const nv = P.length / 3, K = new Float32Array(nv * 3), hc = o.cav || vox * 1.6, N = new Float32Array(nv * 3), C = new Float32Array(nv * 4), J = new Uint8Array(nv * 4), PE = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = grad(x, y, z, o.eps || vox * 0.35);
    N.set(g.slice(0, 3), i * 3);
    // traço: cav = vinco (recebe nanquim), quina = aresta (recebe luz)
    K[i * 3] = clamp(1 - D(x + g[0] * hc, y + g[1] * hc, z + g[2] * hc) / hc, 0, 1); K[i * 3 + 1] = clamp(1 + D(x - g[0] * hc, y - g[1] * hc, z - g[2] * hc) / hc, 0, 1);
    let melhor = null, md = 1e9; for (const gr of grupos) { const d = gr.d(x, y, z); if (d < md) { md = d; melhor = gr; } }
    C.set(typeof melhor.cor === 'function' ? melhor.cor(x, y, z, g) : melhor.cor, i * 4);
    K[i * 3 + 2] = melhor.mat || 0;
    const w = {}; let dm = 1e9; const ds = [];
    for (const p of melhor.prims) if (p.op > 0) { const d = p.f(p.m ? Math.abs(x) : x, y, z); ds.push([d, LADO(p.osso, x)]); if (d < dm) dm = d; }
    if (melhor.pesos) Object.assign(w, melhor.pesos(x, y, z)); else for (const [d, b] of ds) { const e = Math.exp(-Math.max(0, d - dm) / sigma); if (e > (w[b] || 0)) w[b] = e; }
    const l = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((s, e) => s + e[1], 0);
    l.forEach(([b, e], q) => { const ix = ossos.indexOf(b); if (ix < 0) throw new Error('osso ' + b); J[i * 4 + q] = ix; PE[i * 4 + q] = e / t; });
  }
  let idx = new Uint32Array(I); const antes = idx.length / 3;
  if (alvo < 1) {
    await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;
    const at = new Float32Array(nv * 8); for (let i = 0; i < nv; i++) { at.set(N.subarray(i * 3, i * 3 + 3), i * 8); at.set(C.subarray(i * 4, i * 4 + 4), i * 8 + 3); at[i * 8 + 7] = K[i * 3]; }
    [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, new Float32Array(P), 3, at, 8, [0.4, 0.4, 0.4, 1.2, 1.2, 1.2, 0.3, 0.7], trava ? Uint8Array.from({ length: P.length / 3 }, (_, i) => trava(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0) : null, Math.floor(antes * alvo) * 3, erro / 1.0, ['LockBorder', 'ErrorAbsolute']);
  }
  console.log('  malha', nx, ny, nz, 'triângulos', antes, '→', idx.length / 3);
  return compactar({ P: new Float32Array(P), N, C, K, J, W: PE, I: idx });
}
export function compactar(m) {
  const mapa = new Map(), I = new Uint32Array(m.I.length); m.I.forEach((v, i) => { if (!mapa.has(v)) mapa.set(v, mapa.size); I[i] = mapa.get(v); });
  const r = { I }, pega = (a, n) => { const b = new a.constructor(mapa.size * n); for (const [v, k] of mapa) for (let q = 0; q < n; q++) b[k * n + q] = a[v * n + q]; return b; };
  r.P = pega(m.P, 3); r.N = pega(m.N, 3); r.C = pega(m.C, 4); r.K = pega(m.K, 3); r.J = pega(m.J, 4); r.W = pega(m.W, 4); return r;
}
export function juntar(ms) {
  const r = {}; for (const k of ['P', 'N', 'C', 'K', 'J', 'W']) { const t = ms.reduce((s, m) => s + m[k].length, 0), a = new ms[0][k].constructor(t); let o = 0; for (const m of ms) { a.set(m[k], o); o += m[k].length; } r[k] = a; }
  r.I = new Uint32Array(ms.reduce((s, m) => s + m.I.length, 0)); let o = 0, b = 0; for (const m of ms) { for (let i = 0; i < m.I.length; i++) r.I[o + i] = m.I[i] + b; o += m.I.length; b += m.P.length / 3; } return r;
}
// superfície paramétrica (saia, olhos…): f(u,v) → [x,y,z], com normais por diferença
export function grade(nu, nv, f, corF, pesosF, ossos, inv, mat = 0, cavF) {
  const P = [], N = [], C = [], K = [], J = [], W = [], I = [], e = 1e-3;
  const normal = (u, v) => { const a = f(u + e, v), a0 = f(u - e, v), b = f(u, Math.min(1, v + e)), b0 = f(u, Math.max(0, v - e)), d = a.map((q, k) => q - a0[k]), g = b.map((q, k) => q - b0[k]); return [d[1] * g[2] - d[2] * g[1], d[2] * g[0] - d[0] * g[2], d[0] * g[1] - d[1] * g[0]]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v); let n = normal(u, v);
    if (hip(...n) < 1e-11) { n = [0, 0, 0]; for (let k = 0; k < 12; k++) normal((k + 0.5) / 12, v < 0.5 ? 0.012 : 0.988).forEach((q, w) => { n[w] += q; }); }       // polo: média do anel em volta
    const l = (hip(...n) || 1) * (inv ? -1 : 1); n = n.map(q => q / l);
    P.push(...p); N.push(...n); K.push(...(cavF ? cavF(u, v) : [0, 0]), mat); C.push(...corF(u, v, p));
    const w = Object.entries(pesosF(u, v, p)).sort((x, y) => y[1] - x[1]).slice(0, 4), t = w.reduce((s, q) => s + q[1], 0);
    for (let q = 0; q < 4; q++) { J.push(w[q] ? ossos.indexOf(w[q][0]) : 0); W.push(w[q] ? w[q][1] / t : 0); }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; inv ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C), K: new Float32Array(K), J: new Uint8Array(J), W: new Float32Array(W), I: new Uint32Array(I) };
}
