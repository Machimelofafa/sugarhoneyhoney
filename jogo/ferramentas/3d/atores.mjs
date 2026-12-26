// Corpos: herói (camiseta amarela, calça verde-azulada, tênis vermelho), vilão (sem camisa, calça oliva), moça (vestido rosa) e o jacaré.
import { Grupo, esfera, elipse, caixa, cone, toro, cor, mixCor, rampa, ruido, clamp, malhar, juntar, grade } from './sdf.mjs';
import { expressao, cabeca, cabeloCurto, chanel, globo, pisca } from './cabeca.mjs';

export const FICHA = {
  hero: { fem: 0, expr: ['neutro', 'esforco', 'sorriso'], base: [0, 1.665, 0.012], pele: '#dba07c', blush: '#c4694c', labio: '#a85a4c', sombra: '#8a5a4c', sombraF: 0.2, barba: 0.12, iris: '#5b3a22', iris2: '#2c1a10', olho: [0.0315, 0.0085, 0.0625], rOlho: 0.0148, abre: 0.0057, orelha: 1, pescoco: 0.053, cabelo: cabeloCurto('#1c0a07', '#5a2f1c', { topo: 0.026, entrada: 0.017, testa: 0.064, cost: 0.014 }), ombro: 0.183, forte: 0 },
  vil: { fem: 0, expr: ['bravo', 'esforco'], base: [0, 1.665, 0.012], pele: '#dc9f7a', blush: '#b8604a', labio: '#a0604f', sombra: '#7c4c40', sombraF: 0.3, barba: 0.2, iris: '#4a5a3a', iris2: '#20281a', olho: [0.0315, 0.0065, 0.0615], rOlho: 0.0142, abre: 0.0049, orelha: 1, pescoco: 0.064, cabelo: cabeloCurto('#38200f', '#8a5e3a', { topo: 0.006, entrada: 0.02, testa: 0.068, cost: 0.002 }), ombro: 0.212, forte: 1 },
  girl: { fem: 1, expr: ['neutro', 'sorriso', 'grito'], base: [0, 1.558, 0.012], pele: '#ecb596', blush: '#dd6f66', labio: '#c20f35', sombra: '#93566a', sombraF: 0.3, barba: 0, iris: '#6d8a55', iris2: '#2f4628', olho: [0.0308, 0.008, 0.0592], rOlho: 0.0172, abre: 0.0058, orelha: 0, pescoco: 0.0375, cabelo: () => [], tons: ['#2e0d09', '#60261a'], ombro: 0.158, forte: 0 },
};
const ANG = 38 * Math.PI / 180, dir = [Math.sin(ANG), -Math.cos(ANG)];
export function esqueleto(h) {
  const F = h.fem, k = F ? 0.922 : 1, o = [], a = (nome, pai, p) => o.push({ nome, pai, p });
  const y = v => v * k, omb = [h.ombro, y(1.435), -0.012], ub = F ? 0.262 : 0.285, ab = F ? 0.232 : 0.255;
  const cot = [omb[0] + dir[0] * ub, omb[1] + dir[1] * ub, -0.016], pul = [cot[0] + dir[0] * ab, cot[1] + dir[1] * ab, -0.006];
  const em = (t, z = 0) => [pul[0] + dir[0] * t, pul[1] + dir[1] * t, pul[2] + z];
  a('quadril', null, [0, y(0.97), 0]); a('barriga', 'quadril', [0, y(1.09), 0]); a('peito', 'barriga', [0, y(1.25), -0.005]);
  a('pescoco', 'peito', [0, y(1.485), -0.02]); a('cabeca', 'pescoco', [0, h.base[1] - 0.085, 0.0]);
  for (const s of [1, -1]) {
    const L = s > 0 ? 'E' : 'D', m = p => [p[0] * s, p[1], p[2]];
    a('olho' + L, 'cabeca', m([h.olho[0], h.olho[1] + h.base[1], h.olho[2] + h.base[2]]));
    a('palp' + L, 'cabeca', m([h.olho[0], h.olho[1] + h.base[1], h.olho[2] + h.base[2]]));
    a('ombro' + L, 'peito', m([0.03, y(1.44), 0])); a('braco' + L, 'ombro' + L, m(omb)); a('anteb' + L, 'braco' + L, m(cot)); a('mao' + L, 'anteb' + L, m(pul));
    a('dedos' + L, 'mao' + L, m(em(0.083))); a('dedob' + L, 'dedos' + L, m(em(0.118))); a('polegar' + L, 'mao' + L, m([em(0.03)[0], em(0.03)[1], 0.022]));
    const cx = F ? 0.088 : 0.092;
    a('coxa' + L, 'quadril', m([cx, y(0.925), 0])); a('canela' + L, 'coxa' + L, m([cx + 0.008, y(0.505), 0.006])); a('pe' + L, 'canela' + L, m([cx + 0.012, y(0.085), -0.018])); a('ponta' + L, 'pe' + L, m([cx + 0.02, 0.028, 0.105]));
  }
  if (F) for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; a('saia' + i, 'quadril', [Math.sin(t) * 0.125, y(0.985), Math.cos(t) * 0.095]); }
  return { ossos: o, nomes: o.map(q => q.nome), omb, cot, pul, em, y, k };
}
// ---------- mãos ----------
function mao(h, E, g, s = 1) {
  const { em } = E, e = h.fem ? 0.86 : h.forte ? 1.12 : 1, perp = [dir[1] * -1, dir[0]];     // perp: no plano da frente, para fora da mão
  // a palma fica virada para o corpo: os quatro dedos lado a lado em z
  const P = (t, z, p = 0) => { const q = em(t); return [q[0] + perp[0] * p, q[1] + perp[1] * p, q[2] + z]; };
  g.par(cone(P(0.0, 0), P(0.03, 0.002), 0.0245 * e, 0.0225 * e, 1.15), 'mao*', 0.015);
  g.par(caixaDir(P(0.052, 0.002), 0.036 * e, 0.0135 * e, 0.0375 * e), 'mao*', 0.016);
  [[-0.029, 0.03, 0.0072], [-0.0105, 0.041, 0.0082], [0.0092, 0.0445, 0.0085], [0.0285, 0.0395, 0.0082]].forEach(([z, c, r]) => {
    z *= e; r *= e; const b = 0.083, m = b + c * 0.95 * e, f = m + c * 0.95 * e;
    g.par(cone(P(b - 0.012, z), P(m, z, -0.003), r * 1.08, r), 'dedos*', 0.006);
    g.par(cone(P(m, z, -0.003), P(f, z, -0.010), r, r * 0.8), 'dedob*', 0.004);
    g.par(elipse(P(f - 0.002, z, -0.0035), [r * 0.62, r * 0.75, r * 0.6]), 'dedob*', 0.001);         // unha
  });
  g.par(cone(P(0.022, 0.026 * e, -0.006), P(0.056, 0.05 * e, -0.014), 0.0135 * e, 0.0105 * e), 'polegar*', 0.014);
  g.par(cone(P(0.056, 0.05 * e, -0.014), P(0.084, 0.0575 * e, -0.02), 0.0102 * e, 0.0078 * e), 'polegar*', 0.005);
}
const caixaDir = (c, a, b, d) => caixa(c, [b, a, d], Math.min(b, d) * 0.9, [0, 0, ANG * 180 / Math.PI]);
const dobra = (x, y, z, c, f, amp, raio, inc = 0) => { const d = Math.hypot(x - c[0], (y - c[1]) * 0.8, z - c[2]); return d > raio ? 0 : amp * Math.sin((y - c[1]) * f + Math.sin(x * 38 + z * 27) * 1.3 + inc * z * f) * rampa(raio - d, 0, raio * 0.7); };

// ---------- corpo ----------
export async function pessoa(id) {
  const h = FICHA[id], E = esqueleto(h), { omb, cot, pul, em, y, k } = E, F = h.fem, G = h.forte, ossos = E.nomes;
  const M = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t), tom = cor(h.pele, 0.52), tom2 = cor(h.blush, 0.55);
  const ES = F ? 0.8 : G ? 1.2 : 1, cx = F ? 0.088 : 0.092, partes = [];
  // pele do tronco e dos braços
  const pele = new Grupo({ nome: 'pele', k: 0.022, mat: 4 });
  pele.par(cone([omb[0] * 0.98, omb[1] - 0.004, omb[2]], M(omb, cot, 0.3), 0.05 * ES, 0.047 * ES), 'braco*', 0.03)
    .par(cone(M(omb, cot, 0.15), M(omb, cot, 0.92), 0.0445 * ES, 0.0355 * ES), 'braco*', 0.02)
    .par(elipse([M(omb, cot, 0.5)[0], M(omb, cot, 0.5)[1], 0.012], [0.032 * ES, 0.075, 0.03 * ES], [0, 0, 38]), 'braco*', 0.02)            // bíceps
    .par(cone(M(omb, cot, 0.94), M(cot, pul, 0.12), 0.036 * ES, 0.0395 * ES), 'anteb*', 0.02)
    .par(cone(M(cot, pul, 0.05), M(cot, pul, 0.4), 0.0385 * ES, 0.037 * ES), 'anteb*', 0.02)
    .par(cone(M(cot, pul, 0.4), pul, 0.0365 * ES, 0.0248 * (F ? 0.86 : G ? 1.12 : 1), 1.05), 'anteb*', 0.02);
  if (F || G) {
    const L = F ? 0.86 : 1.14;
    pele.mais(elipse([0, y(1.30), -0.006], [0.142 * L, 0.165 * k, 0.094 * L]), 'peito', 0.05)
      .mais(elipse([0, y(1.12), 0], [0.116 * L, 0.13 * k, 0.086 * L]), 'barriga', 0.06)
      .mais(elipse([0, y(0.98), -0.002], [F ? 0.118 : 0.147, 0.11 * k, F ? 0.084 : 0.1]), 'quadril', 0.06)
      .par(cone([0.02, y(1.462), -0.02], [omb[0] * 0.92, omb[1] + 0.004, -0.014], 0.04 * L, 0.04 * L), 'ombro*', 0.05)
      .mais(cone([0, y(1.44), -0.024], [0, y(1.53), -0.022], h.pescoco * 1.02, h.pescoco * 0.9), 'pescoco', 0.045);
  }
  if (G) {                                                         // musculatura do vilão
    pele.par(elipse([0.077, 1.318, 0.066], [0.086, 0.06, 0.042], [0, 18, 8]), 'peito', 0.016)
      .par(elipse([0.13, 1.24, -0.035], [0.05, 0.13, 0.06], [0, 0, -10]), 'peito', 0.03)
      .par(cone([0.045, 1.5, -0.034], [0.17, 1.462, -0.02], 0.034, 0.038), 'ombro*', 0.035)
      .par(elipse([omb[0] + 0.018, omb[1] - 0.03, omb[2]], [0.058, 0.075, 0.062], [0, 0, 24]), 'braco*', 0.014)
      .par(elipse([0.068, 1.36, -0.082], [0.07, 0.11, 0.032]), 'peito', 0.025);
    for (let i = 0; i < 4; i++) pele.par(elipse([0.029, 1.212 - i * 0.05, 0.088 - i * 0.004], [0.03, 0.0245, 0.0125]), 'barriga', 0.014);
    pele.menos(elipse([0, 1.07, 0.097], [0.006, 0.009, 0.011]), 0.006).menos(cone([0, 1.36, 0.128], [0, 1.1, 0.107], 0.006, 0.004), 0.016);
  }
  if (F) pele.par(cone([0.02, 1.345, 0.04], [0.115, 1.362, 0.012], 0.007, 0.006), 'peito', 0.03);       // clavícula
  const mamilo = (x, yy, z) => rampa(0.012 - Math.hypot(Math.abs(x) - 0.082, yy - 1.3), 0, 0.004) * (z > 0.05 ? 1 : 0);
  pele.cor = (x, yy, z) => { let c = mixCor(tom, tom2, 0.1 + 0.1 * ruido(x * 14, yy * 14, z * 14)); if (G) c = mixCor(c, cor('#8a4a3c', 0.5), mamilo(x, yy, z) * 0.8);
    c = mixCor(c, tom2, 0.3 * rampa(0.05 - Math.hypot(Math.abs(x) - cot[0], yy - cot[1], z + 0.05), 0, 0.03)); return c; };
  const noPulso = (x, yy) => (Math.abs(x) - pul[0]) * dir[0] + (yy - pul[1]) * dir[1];           // distância ao longo do braço a partir do pulso
  const maoG = new Grupo({ nome: 'mao', k: 0.008, mat: 4 });
  maoG.par(cone(M(cot, pul, 0.4), pul, 0.0365 * ES, 0.0248 * (F ? 0.86 : G ? 1.12 : 1), 1.05), 'anteb*', 0.02); mao(h, E, maoG);
  maoG.cor = (x, yy, z) => { const t = noPulso(x, yy); let c = mixCor(tom, tom2, 0.12 + 0.3 * rampa(t, 0.13, 0.17));
    for (const p of maoG.prims) if (p.k === 0.001 && p.f(Math.abs(x), yy, z) < 0.0006) c = F ? cor('#c4122a', 0.2) : cor('#e8b9a4', 0.25); return c; };
  // roupa
  const roupa = [];
  if (id === 'hero') {
    const cam = new Grupo({ nome: 'camiseta', k: 0.035, mat: 3 });
    cam.mais(elipse([0, 1.30, -0.006], [0.158, 0.172, 0.108]), 'peito', 0.05)
      .par(elipse([0.07, 1.31, 0.055], [0.082, 0.062, 0.052], [0, 14, 0]), 'peito', 0.03)
      .mais(elipse([0, 1.17, 0], [0.148, 0.12, 0.11]), 'barriga', 0.07)
      .mais(cone([0, 1.12, 0], [0, 1.07, 0], 0.146, 0.142, 0.76), 'barriga', 0.05)
      .par(cone([0.03, 1.462, -0.018], [omb[0] * 0.94, omb[1] + 0.006, -0.014], 0.042, 0.05), 'ombro*', 0.05)
      .par(cone([omb[0] * 0.98, omb[1] - 0.004, omb[2]], M(omb, cot, 0.8), 0.062, 0.07), 'braco*', 0.035)
      .mais(cone([0, 1.43, -0.01], [0, 1.492, -0.014], 0.095, 0.074), 'peito', 0.03)
      .menos(cone([0, 1.478, -0.018], [0, 1.65, -0.01], 0.0565, 0.06), 0.003).menos({ f: (x, yy, z) => 1.486 - yy + (z + 0.016) * -0.25, c: [0, 1.4, 0], r: 9 }, 0.004);
    const fim = M(omb, cot, 0.78);
    pele.mais(elipse([0, 1.4, -0.012], [0.1, 0.085, 0.07]), 'peito').mais(cone([0, 1.42, -0.02], [0, 1.52, -0.022], 0.058, 0.05), 'pescoco', 0.03);
    cam.menos({ f: (x, yy) => yy - 1.088, c: [0, 1, 0], r: 9 }, 0.002);
    cam.menosPar({ f: (x, yy) => x < 0.2 ? 1 : -((x - fim[0]) * dir[0] + (yy - fim[1]) * dir[1]), c: [0, 1.2, 0], r: 9 }, 0.004);        // barra da manga
    cam.desl = (x, yy, z) => { const X = Math.abs(x), t = (X - fim[0]) * dir[0] + (yy - fim[1]) * dir[1];
      return dobra(X, yy, z, [0.13, 1.14, 0], 90, 0.0058, 0.17, 0.5) + dobra(X, yy, z, [0.17, 1.36, 0.03], 120, 0.0034, 0.11, 0.9) + dobra(X, yy, z, [0, 1.1, 0.09], 105, 0.0055, 0.16)
        - 0.0016 * rampa(0.0035 - Math.abs(t + 0.018), 0, 0.002) * -1 + 0.0007 * ruido(x * 60, yy * 60, z * 60); };
    cam.cor = (x, yy, z) => mixCor(cor('#f6b414', 0.82), cor('#d98a08', 0.85), 0.5 * rampa(ruido(x * 9, yy * 9, z * 9), 0, 1) + (Math.hypot(x, z + 0.014) < 0.08 && yy > 1.482 ? 0.35 : 0));
    roupa.push(cam);
  }
  if (!F) {
    const c1 = G ? cor('#5b4431', 0.85) : cor('#0a9184', 0.8), c2 = G ? cor('#3a3a1c', 0.9) : cor('#076a72', 0.85), ca = new Grupo({ nome: 'calca', k: 0.03, mat: 3 }), fol = G ? 1.0 : 1.12, cy = G ? 1.045 : 1.095;
    ca.mais(cone([0, cy, 0], [0, 0.99, -0.002], 0.139, 0.152, 0.74), 'quadril', 0.03)
      .mais(elipse([0, 0.955, -0.012], [0.157, 0.085, 0.118]), 'quadril', 0.04)
      .par(cone([cx, 0.925, 0], [cx + 0.006, 0.7, 0.006], 0.088 * fol, 0.076 * fol), 'coxa*', 0.03)
      .par(cone([cx + 0.006, 0.7, 0.006], [cx + 0.008, 0.52, 0.008], 0.076 * fol, 0.062 * fol), 'coxa*', 0.02)
      .par(cone([cx + 0.008, 0.5, 0.004], [cx + 0.01, 0.34, -0.012], 0.0615 * fol, 0.0625 * fol), 'canela*', 0.02)
      .par(cone([cx + 0.01, 0.34, -0.012], [cx + 0.012, G ? 0.13 : 0.06, -0.008], 0.0625 * fol, (G ? 0.05 : 0.06) * fol), 'canela*', 0.02);
    ca.menos({ f: (x, yy) => -(G ? 0.13 : 0.056) + yy, c: [0, 0, 0], r: 9 }, 0.004).menos({ f: (x, yy) => cy + 0.005 - yy, c: [0, 1, 0], r: 9 }, 0.004);
    ca.desl = (x, yy, z) => { const X = Math.abs(x);
      return dobra(X, yy, z, [cx, 0.52, -0.02], 105, 0.0055, 0.15, 0.7) + dobra(X, yy, z, [cx, 0.13, 0], 120, 0.0062, 0.13, 0.3) + dobra(X, yy, z, [0.03, 0.89, 0.06], 90, 0.0045, 0.14, -0.6) + dobra(X, yy, z, [cx, 0.8, -0.09], 80, 0.003, 0.14)
        + 0.002 * rampa(0.0025 - Math.abs(X - cx - 0.075 * 0 - 0.0) * 1, 0, 0.002) * (z > 0.03 ? -0.5 : 0) + 0.0008 * ruido(x * 50, yy * 50, z * 50); };
    ca.cor = (x, yy, z) => mixCor(c1, c2, 0.55 * rampa(ruido(x * 10, yy * 7, z * 10), -0.1, 0.9) + 0.25 * rampa(0.02 - Math.abs(x), 0, 0.01) * rampa(yy, 0.86, 0.9));
    roupa.push(ca);
    const cinto = new Grupo({ nome: 'cinto', k: 0.004, mat: 0 });
    cinto.mais({ f: (x, yy, z) => Math.max(Math.abs(Math.hypot(x, z / 0.74) - 0.1435) - 0.005, Math.abs(yy - cy + 0.012) - (G ? 0.017 : 0.012)), c: [0, cy - 0.012, 0], r: 0.16 }, 'quadril').mais(caixa([0, cy - 0.012, 0.111], [0.021, 0.017, 0.005], 0.003), 'quadril', 0.001);
    cinto.cor = (x, yy, z) => Math.abs(x) < 0.025 && z > 0.105 ? cor('#b9a36a', 0.25) : cor(G ? '#120c0a' : '#4a2413', 0.45); roupa.push(cinto);
  }
  // pernas e pés
  if (F) {
    const pe = new Grupo({ nome: 'pernas', k: 0.02, mat: 4 });
    pe.par(cone([cx, y(0.9), 0], [cx + 0.006, y(0.62), 0.006], 0.079, 0.055), 'coxa*', 0.02).par(cone([cx + 0.006, y(0.62), 0.006], [cx + 0.008, y(0.52), 0.01], 0.055, 0.0445), 'coxa*', 0.02)
      .par(elipse([cx + 0.008, y(0.505), 0.02], [0.036, 0.042, 0.036]), 'canela*', 0.02)
      .par(cone([cx + 0.008, y(0.5), 0.002], [cx + 0.01, y(0.36), -0.014], 0.042, 0.0465), 'canela*', 0.02).par(cone([cx + 0.01, y(0.36), -0.014], [cx + 0.012, y(0.12), -0.014], 0.0465, 0.026), 'canela*', 0.02)
      .par(elipse([cx + 0.012, y(0.085), -0.014], [0.029, 0.026, 0.028]), 'pe*', 0.015).par(cone([cx + 0.012, 0.055, -0.018], [cx + 0.018, 0.03, 0.09], 0.028, 0.02), 'pe*', 0.02);
    pe.cor = (x, yy, z) => mixCor(tom, tom2, 0.1 + 0.25 * rampa(0.05 - Math.hypot(Math.abs(x) - cx, yy - y(0.505), z - 0.05), 0, 0.03));
    const s = new Grupo({ nome: 'sapato', k: 0.012, mat: 8 });
    s.par(cone([cx + 0.012, 0.034, -0.034], [cx + 0.018, 0.026, 0.05], 0.034, 0.033), 'pe*').par(elipse([cx + 0.02, 0.022, 0.1], [0.038, 0.024, 0.052]), 'ponta*')
      .menosPar(cone([cx + 0.012, 0.075, -0.03], [cx + 0.018, 0.063, 0.072], 0.034, 0.028), 0.006).menos({ f: (x, yy) => yy - 0.004, c: [0, 0, 0], r: 9 }, 0.002);
    s.par(toro([cx + 0.012, y(0.1), -0.014], 0.03, 0.0048, [6, 0, 0]), 'pe*', 0.002);
    s.par(caixa([cx + 0.012, 0.006, -0.045], [0.022, 0.012, 0.018], 0.004), 'pe*', 0.004);
    s.cor = cor('#ff3f9a', 0.22); roupa.push(pe, s);
  } else {
    const c = cx + 0.012, lona = new Grupo({ nome: 'tenis', k: 0.014 }), sola = new Grupo({ nome: 'sola', k: 0.004 });
    lona.par(cone([c, 0.085, -0.03], [c, 0.13, -0.02], 0.045, 0.045), 'pe*').par(cone([c, 0.058, -0.045], [c + 0.004, 0.05, 0.07], 0.042, 0.039), 'pe*').par(elipse([c + 0.008, 0.045, 0.118], [0.046, 0.034, 0.058]), 'ponta*', 0.02)
      .menos({ f: (x, yy) => yy - 0.02, c: [0, 0, 0], r: 9 }, 0.002);
    const contorno = (x, z, m) => { const t = clamp((z + 0.055) / 0.17, 0, 1); return Math.hypot(x - c - 0.008 * t, z - clamp(z, -0.055, 0.118)) - (0.043 + 0.007 * Math.sin(t * 2.4)) - m; };
    sola.par({ f: (x, yy, z) => { const d = contorno(x, z, 0.004), e = Math.abs(yy - 0.015) - 0.014; return Math.hypot(Math.max(d + 0.004, 0), Math.max(e + 0.004, 0)) + Math.min(Math.max(d, e) + 0.004, 0) - 0.004; }, c: [c, 0.015, 0.03], r: 0.15 }, 'pe*');
    sola.prims[0].osso = 'pe*';
    const pesoSola = (x, yy, z) => { const L = x >= 0 ? 'E' : 'D', t = rampa(z, 0.07, 0.125); return { ['pe' + L]: 1 - t, ['ponta' + L]: t }; };
    sola.pesos = pesoSola;
    if (G) { lona.cor = cor('#17130f', 0.4); sola.cor = cor('#0b0908', 0.6); } else {
      sola.par(elipse([c + 0.008, 0.036, 0.142], [0.042, 0.03, 0.034]), 'ponta*', 0.008);                          // biqueira de borracha
      const cad = new Grupo({ nome: 'cadarco', k: 0.003 });
      for (let i = 0; i < 6; i++) { const t = i / 5, yy = 0.128 - t * 0.043, z = 0.028 + t * 0.062; cad.par(cone([c - 0.02, yy - 0.002, z], [c + 0.022, yy + 0.002, z + 0.007], 0.0036, 0.0036), 'pe*'); }
      cad.par(cone([c - 0.018, 0.128, 0.033], [c - 0.03, 0.112, 0.05], 0.003, 0.003), 'pe*').par(cone([c + 0.018, 0.13, 0.033], [c + 0.034, 0.11, 0.046], 0.003, 0.003), 'pe*');
      cad.cor = cor('#f2efe6', 0.7); roupa.push(cad);
      sola.cor = (x, yy, z) => Math.abs(yy - 0.021) < 0.0028 && z < 0.12 ? cor('#b01018', 0.5) : cor('#efece2', 0.5);
      lona.cor = (x, yy, z) => mixCor(cor('#bd1420', 0.75), cor('#f2efe6', 0.7), rampa(yy, 0.137, 0.14) + rampa(z, 0.03, 0.036) * rampa(0.017 - Math.abs(Math.abs(x) - c), 0, 0.003) * rampa(yy, 0.075, 0.08));
      lona.desl = (x, yy, z) => 0.0004 * Math.sin(x * 900) * Math.sin(yy * 900);
    }
    roupa.push(lona, sola);
  }
  if (F) {                                                       // vestido: corpete com decote e alças
    const v = new Grupo({ nome: 'vestido', k: 0.03, mat: 3 });
    v.mais(elipse([0, y(1.28), -0.004], [0.129, 0.15, 0.09]), 'peito', 0.05).par(elipse([0.052, y(1.275), 0.05], [0.058, 0.054, 0.053]), 'peito', 0.022)
      .mais(elipse([0, y(1.11), 0], [0.106, 0.12, 0.0815]), 'barriga', 0.05).mais(cone([0, y(1.04), 0], [0, y(1.0), 0], 0.111, 0.118, 0.78), 'quadril', 0.04);
    v.par(cone([0.077, 1.25, 0.072], [0.094, 1.352, 0.026], 0.029, 0.026, 0.5), 'peito', 0.02).par(cone([0.094, 1.352, 0.026], [0.094, 1.352, -0.045], 0.026, 0.026, 1.2), 'peito', 0.012).par(cone([0.094, 1.352, -0.045], [0.075, 1.25, -0.08], 0.026, 0.032, 0.55), 'peito', 0.02);
    v.menos({ f: (x, yy, z) => { const X = Math.abs(x); return -Math.max(-9, Math.min(yy - (z > 0 ? 1.235 : 1.26) - X * X * 9, 0.069 + (yy - 1.25) * 0.06 - X)); }, c: [0, 1.3, 0], r: 9 }, 0.004);
    v.menosPar(elipse([0.163, 1.32, -0.005], [0.048, 0.098, 0.12]), 0.006);
    v.desl = (x, yy, z) => dobra(Math.abs(x), yy, z, [0.07, y(1.12), 0.05], 110, 0.0022, 0.12, 0.8) + 0.0005 * ruido(x * 70, yy * 70, z * 70);
    v.cor = (x, yy, z) => mixCor(cor('#f0127f', 0.5), cor('#a8004f', 0.55), 0.4 * rampa(ruido(x * 12, yy * 9, z * 12), 0, 1) + rampa(0.012 - Math.abs(yy - y(1.045)), 0, 0.003) * 0.7);
    roupa.push(v);
  }
  console.log(id);
  if (id === 'hero') partes.push(grade(72, 12, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, R = 0.0665 + Math.cos(b) * 0.0105, z = Math.cos(a) * R; return [Math.sin(a) * R, 1.487 + Math.sin(b) * 0.0085 - z * 0.25, z - 0.016]; }, (u, v) => cor(v > 0.5 && v < 0.95 ? '#d98a08' : '#f0a810', 0.85), () => ({ peito: 1 }), ossos, false, 3));
  if (F) {
    partes.push(...chanel(h, h.base, ossos, ...h.tons));
    const raio = (a, yy) => { let q = 0.02, r = 0.2; for (let i = 0; i < 22; i++) { const m = (q + r) / 2; pele.d(Math.sin(a) * m, yy, -0.02 + Math.cos(a) * m) < 0.0012 ? q = m : r = m; } return q; };
    const fioY = a => 1.402 - 0.036 * rampa(Math.cos(a), -0.4, 1) - 0.007 * rampa(Math.cos(a), 0.93, 1), pesoC = () => ({ peito: 1 }), ouro = cor('#e8bd55', 0.35);
    partes.push(grade(120, 8, (u, v) => { const a = u * Math.PI * 2, yy = fioY(a), R = raio(a, yy), b = v * Math.PI * 2, t = 0.0017; return [Math.sin(a) * (R + Math.cos(b) * t), yy + Math.sin(b) * t, -0.02 + Math.cos(a) * (R + Math.cos(b) * t)]; }, () => ouro, pesoC, ossos, false, 6));
    const R0 = raio(0, 1.352) - 0.02; partes.push(grade(20, 14, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI; return [Math.sin(b) * Math.cos(a) * 0.0045, 1.352 + Math.cos(b) * 0.0062, R0 + 0.002 + Math.sin(b) * Math.sin(a) * 0.0045]; }, () => ouro, pesoC, ossos, false, 6));
  }
  const T = F ? 1.45 : 1.56, fora = (x, yy) => Math.abs(x) > 0.34 && noPulso(x, yy) > 0.012;
  partes.push(await malhar([pele, ...roupa], { min: [-0.62, -0.01, -0.2], max: [0.62, T, 0.22], vox: 0.0072, alvo: 0.4, erro: 0.0008, fora, sigma: 0.017, cav: 0.009 }, ossos));
  for (const s of [1, -1]) {
    const a = em(-0.02), b = em(0.2), x0 = Math.min(a[0], b[0]) - 0.05, x1 = Math.max(a[0], b[0]) + 0.05;
    partes.push(await malhar([maoG], { min: [s > 0 ? x0 : -x1, b[1] - 0.05, -0.08], max: [s > 0 ? x1 : -x0, a[1] + 0.05, 0.1], vox: 0.0032, alvo: 0.4, erro: 0.0004, fora: (x, yy) => noPulso(x, yy) < 0.006, sigma: 0.006, cav: 0.004 }, ossos));
    partes.push(globo(h, h.base, s, ossos), pisca(h, h.base, s, ossos));
  }
  if (F) {                                                       // saia rodada, pregueada, presa a dez ossos com mola
    const cint = y(1.035), barra = y(0.665), f = r0 => (u, v) => { const a = u * Math.PI * 2, R = 0.112 + 0.036 * Math.sin(Math.min(1, v * 4) * Math.PI / 2) + 0.135 * v ** 1.25 + 0.013 * v * Math.cos(a * 11 + Math.sin(a * 3) * 0.9) + r0; return [Math.sin(a) * R, cint + (barra - cint) * v - 0.006 * v * Math.cos(a * 11 + 1), Math.cos(a) * R * (0.8 + 0.12 * v)]; };
    const cf = esc => (u, v) => mixCor(cor(esc ? '#8c0045' : '#f5148a', 0.5), cor(esc ? '#5c002c' : '#b30058', 0.55), clamp(0.5 - 0.5 * Math.cos(u * Math.PI * 22 + Math.sin(u * Math.PI * 6) * 0.9), 0, 1) * 0.6 * v + (v > 0.955 && !esc ? 0.4 : 0));
    const pf = (u, v) => { const t = ((u % 1) + 1) % 1 * 10, i = Math.floor(t) % 10, q = t - Math.floor(t), s = rampa(v, 0.02, 0.35); return { quadril: 1 - s + 1e-4, ['saia' + i]: s * (1 - q), ['saia' + (i + 1) % 10]: s * q }; };
    partes.push(grade(216, 30, f(0), cf(0), pf, ossos, true, 3, (u, v) => { const q = Math.cos(u * Math.PI * 22 + Math.sin(u * Math.PI * 6) * 0.9); return [v > 0.97 ? 0.5 : rampa(-q, 0.8, 1) * rampa(v, 0.1, 0.5) * 0.45, rampa(q, 0.6, 1) * v * 0.5]; }), grade(144, 18, f(-0.004), cf(1), pf, ossos, false, 3));
  }
  const cabecas = {}, bb = h.base;
  for (const e of h.expr) {
    const gs = cabeca(h, e, bb), gola = bb[1] - 0.215;
    cabecas[e] = await malhar(gs, { min: [-0.115, gola - 0.02, -0.14 + bb[2]], max: [0.115, bb[1] + 0.165, 0.14 + bb[2]], vox: 0.0026, alvo: 0.3, erro: 0.00035, junta: 0.0012, fora: (x, yy) => yy < gola, sigma: 0.02, eps: 0.0008, cav: 0.0032 }, ossos);
  }
  return { ossos: E.ossos, corpo: juntar(partes), cabecas, rosto: { fem: F, base: h.base, olho: h.olho, r: h.rOlho, abre: h.abre, expr: Object.fromEntries(h.expr.map(e => [e, expressao(h, e)])), labio: h.labio, pele: h.pele } };
}

// ---------- jacaré (1 unidade = 1 unidade do cenário; focinho para -x, dobradiça da boca na origem) ----------
export async function jacare() {
  const O = [{ nome: 'corpo', pai: null, p: [0, 0, 0] }, { nome: 'mandibula', pai: 'corpo', p: [0.55, 0.12, 0] }, { nome: 'focinho', pai: 'corpo', p: [0.55, 0.3, 0] }];
  for (let i = 0; i < 5; i++) O.push({ nome: 'cauda' + i, pai: i ? 'cauda' + (i - 1) : 'corpo', p: [2.3 + i * 0.75, 0.1, 0] });
  const ossos = O.map(o => o.nome), v1 = cor('#2fae33', 0.42), v2 = cor('#0d4a17', 0.5), v3 = cor('#63d14a', 0.4), barr = cor('#c9cf8a', 0.5), rosa = cor('#a83a48', 0.35);
  const esc = (x, y, z, f) => { const a = x * f, b = z * f * 0.9 + (Math.floor(a) % 2) * 0.5, u = a - Math.floor(a) - 0.5, w = b - Math.floor(b) - 0.5; return rampa(0.5 - Math.max(Math.abs(u), Math.abs(w)), 0, 0.22); };
  const pele = (x, y, z, n, dors) => { const s = esc(x, y, z, 5.5); let c = mixCor(v2, v1, s); c = mixCor(c, v3, 0.45 * rampa(ruido(x * 1.6, y * 2, z * 2), 0, 0.8) * s); return mixCor(c, barr, rampa(-(n ? n[1] : 0), 0.35, 0.8)); };
  const crista = (g, osso, x0, x1, n, yy, zs, t) => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * i / (n - 1), y = typeof yy === 'function' ? yy(x) : yy; for (const z of zs) { const e = t * (1 - 0.35 * i / n); const s = cone([x - e * 0.6, y, z], [x + e * 0.75, y + e * 1.05, z * 1.04], e * 0.72, e * 0.12, 0.42); z ? g.par2(s, osso(x)) : g.mais(s, osso(x), 0.04); } } };
  Grupo.prototype.par2 = function (s, osso) { const f = s.f; return this.mais({ ...s, f: (x, y, z) => f(x, y, Math.abs(z)), c: [s.c[0], s.c[1], 0], r: s.r + Math.abs(s.c[2]) }, osso, 0.04); };
  const cp = new Grupo({ nome: 'corpo', k: 0.25 }), ca = i => 'cauda' + i;
  cp.mais(elipse([1.75, 0.02, 0], [1.55, 0.52, 0.86]), 'corpo').mais(elipse([0.75, 0.05, 0], [0.75, 0.42, 0.72]), 'corpo');
  for (let i = 0; i < 5; i++) { const x = 2.3 + i * 0.75, r = 0.5 * (1 - i * 0.17); cp.mais(cone([x, 0.02, 0], [x + 0.8, 0.0, 0], r, 0.5 * (1 - (i + 1) * 0.17), 1), ca(i), 0.2); }
  for (const [x, q] of [[0.95, -1], [2.55, 1]]) { cp.par2(cone([x, -0.1, 0.65], [x + 0.25 * q, -0.32, 1.1], 0.24, 0.17), 'corpo'); cp.par2(cone([x + 0.25 * q, -0.32, 1.1], [x + 0.05, -0.5, 1.32], 0.17, 0.12), 'corpo'); for (let d = -1; d <= 1; d++) cp.par2(cone([x + 0.05, -0.5, 1.32], [x - 0.2, -0.52, 1.42 + d * 0.13], 0.075, 0.03), 'corpo'); }
  const altura = x => x < 2.3 ? 0.02 + 0.52 * Math.sqrt(Math.max(0, 1 - ((x - 1.75) / 1.6) ** 2)) : Math.max(0.04, 0.5 * (1 - (x - 2.3) / 0.75 * 0.17));
  const oss = x => x < 2.4 ? 'corpo' : ca(clamp(Math.floor((x - 2.3) / 0.75), 0, 4));
  crista(cp, oss, 0.75, 5.7, 24, x => altura(x) - 0.03, [0.13], 0.16); crista(cp, oss, 0.9, 3.6, 13, x => altura(x) - 0.09, [0.38], 0.13);
  cp.desl = (x, y, z) => -0.018 * esc(x, y, z, 5.5) * rampa(y, -0.2, 0.05); cp.cor = (x, y, z, n) => pele(x, y, z, n);
  // maxilar de cima: focinho largo com narinas, olhos em calombos
  const perfil = x => rampa(x, -3.3, -2.6), fo = new Grupo({ nome: 'focinho', k: 0.16 });
  fo.mais(cone([0.35, 0.42, 0], [-1.3, 0.34, 0], 0.4, 0.27, 1.5), 'focinho').mais(cone([-1.3, 0.34, 0], [-2.95, 0.3, 0], 0.27, 0.22, 1.75), 'focinho')
    .mais(elipse([-3.02, 0.33, 0], [0.36, 0.22, 0.42]), 'focinho').par2(elipse([-3.12, 0.52, 0.14], [0.13, 0.09, 0.09]), 'focinho')
    .par2(esfera([-0.18, 0.72, 0.3], 0.2), 'focinho').par2(cone([-0.35, 0.68, 0.3], [-1.1, 0.5, 0.2], 0.1, 0.06), 'focinho');
  fo.menos({ f: (x, y, z) => { const g = 0.24 + 0.035 * Math.sin(x * 4.2); return y - g; }, c: [0, 0, 0], r: 99 }, 0.05);
  fo.menos({ f: (x, y, z) => Math.hypot((x + 3.18) / 1, y - 0.6, Math.abs(z) - 0.14) - 0.045, c: [-3.18, 0.6, 0], r: 0.4 }, 0.03);
  fo.desl = (x, y, z) => -0.013 * esc(x, y, z, 6.5) * rampa(y, 0.3, 0.45);
  fo.cor = (x, y, z, n) => n && n[1] < -0.55 && y < 0.36 && Math.abs(z) < 0.45 ? rosa : pele(x, y, z, n && [0, Math.max(n[1], -0.3), 0]);
  const olho = new Grupo({ nome: 'olho', k: 0.01 }); olho.par2(esfera([-0.24, 0.78, 0.4], 0.125), 'focinho');
  olho.cor = (x, y, z) => { const dx = x + 0.24, dy = y - 0.79, r = Math.hypot(dx, dy * 0.42); return r < 0.026 ? cor('#050505', 0.05) : Math.hypot(dx, dy) < 0.1 ? cor('#f0c419', 0.08) : cor('#efe7b0', 0.1); };
  const man = new Grupo({ nome: 'mandibula', k: 0.14 });
  man.mais(cone([0.45, 0.02, 0], [-1.4, -0.02, 0], 0.33, 0.21, 1.75), 'mandibula').mais(cone([-1.4, -0.02, 0], [-3.05, 0.0, 0], 0.21, 0.16, 2.1), 'mandibula');
  man.menos({ f: (x, y, z) => 0.13 + 0.02 * Math.sin(x * 4.2 + 1) - y, c: [0, 0, 0], r: 99 }, 0.05).menos(elipse([-1.6, 0.2, 0], [1.6, 0.13, 0.28]), 0.06);
  man.cor = (x, y, z, n) => n && n[1] > 0.5 && Math.abs(z) < 0.42 ? rosa : pele(x, y, z, [0, -0.45, 0]);
  const den = new Grupo({ nome: 'dentes', k: 0.01 }), larg = (x, a) => a * (0.33 + 0.12 * rampa(x, -1.6, 0) + 0.06 * Math.exp(-((x + 2.95) ** 2) * 6)) * rampa(x, -3.52, -3.1);
  for (let i = 0; i < 17; i++) {
    const x = -3.2 + i * 0.185, z = larg(x, 1.0), t = 0.13 + 0.075 * Math.abs(Math.sin(i * 1.9)) + (i === 3 ? 0.07 : 0), g = 0.25 + 0.035 * Math.sin(x * 4.2);
    den.par2(cone([x, g + 0.05, z], [x, g - t, z + 0.015], 0.052, 0.008), 'focinho'); if (i < 16) den.par2(cone([x + 0.09, 0.07, z * 0.97], [x + 0.09, 0.13 + t * 0.95, z * 0.99], 0.05, 0.008), 'mandibula');
  }
  den.cor = (x, y, z) => cor('#f3efdc', 0.22);
  const lin = new Grupo({ nome: 'lingua', k: 0.05 }); lin.mais(cone([0.2, 0.08, 0], [-2.2, 0.07, 0], 0.17, 0.12, 1.3), 'mandibula'); lin.cor = cor('#c9606a', 0.3);
  console.log('jacaré');
  const caixaG = [cp, fo, man, olho, den, lin];
  const a = await malhar([cp], { min: [-0.3, -0.75, -1.75], max: [6.6, 0.95, 1.75], vox: 0.032, alvo: 0.45, erro: 0.0025, sigma: 0.09, eps: 0.012, cav: 0.03 }, ossos);
  const b = await malhar([fo, olho], { min: [-3.6, 0.05, -0.85], max: [0.95, 1.1, 0.85], vox: 0.02, alvo: 0.45, erro: 0.0018, sigma: 0.05, junta: 0.02, eps: 0.007, cav: 0.022 }, ossos);
  const c = await malhar([man, lin], { min: [-3.6, -0.5, -0.85], max: [1.1, 0.5, 0.85], vox: 0.024, alvo: 0.45, erro: 0.0018, sigma: 0.05, eps: 0.01, cav: 0.024 }, ossos);
  const d = await malhar([den], { min: [-3.6, -0.2, -0.8], max: [0.3, 0.7, 0.8], vox: 0.014, alvo: 0.35, erro: 0.0015, sigma: 0.05 }, ossos);
  return { ossos: O, corpo: juntar([a, b, c, d]), cabecas: {} };
}
