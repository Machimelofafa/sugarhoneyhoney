// Cabeças: crânio, rosto, pálpebras, orelhas, boca com expressão e cabelo. Medidas em metros, centro da cabeça na origem.
import { Grupo, esfera, elipse, caixa, cone, toro, cor, mixCor, rampa, ruido, clamp, grade } from './sdf.mjs';

// medidas do rosto, tiradas dos planos fechados do vídeo (a distância entre os olhos é a régua): by/bz = altura e frente da
// boca, la = meia largura, vao = abertura de repouso, ls/li = espessura dos lábios, sy = sobrancelha, qy = ponta do queixo
export const FACE = {
  moca: { by: -0.0545, bz: 0.0825, la: 0.0215, vao: 0.0044, ls: 0.0043, li: 0.0052, sy: 0.0155, qy: -0.0885, ny: -0.0335 },
  homem: { by: -0.0608, bz: 0.0855, la: 0.0235, vao: 0.004, ls: 0.003, li: 0.0038, sy: 0.0205, qy: -0.1035, ny: -0.0385 },
};
// A cabeça sai com a boca entreaberta (lábios, cavidade, dentes e língua de verdade); as expressões são deformações desta
// malha, calculadas no jogo (src3d/js/77-rosto.js).
export function cabeca(h, base) {
  const F = h.fem ? 1 : 0, B = FACE[F ? 'moca' : 'homem'], { by: by0, bz: bz0, la, vao, ls, li } = B, by = base[1], bz = base[2];
  const T = a => [a[0], a[1] + by, a[2] + bz];
  const el = (c, r, rot) => elipse(T(c), r, rot), es = (c, r) => esfera(T(c), r), co = (a, b, r1, r2, ach) => cone(T(a), T(b), r1, r2, ach);
  const O = 'cabeca', olho = h.olho, r = h.rOlho, pele = new Grupo({ nome: 'pele', k: 0.018, mat: 1 });
  pele.mais(el([0, 0.036, -0.014], [0.0745, 0.084, 0.092]), O);
  if (F) pele.mais(el([0, -0.012, 0.016], [0.0548, 0.067, 0.07]), O, 0.03)
    .par(co([0.0385, -0.032, 0.004], [0.0122, -0.0734, 0.0535], 0.0142, 0.0134), O, 0.034)                 // mandíbula macia
    .mais(el([0, -0.0778, 0.0668], [0.0128, 0.0112, 0.0125]), O, 0.026)                                      // queixo
    .par(el([0.0362, -0.0165, 0.0535], [0.0202, 0.0185, 0.0232]), O, 0.022)                                  // maçãs do rosto
    .par(co([0.047, 0.0215, 0.0605], [0.012, 0.018, 0.0785], 0.0056, 0.0058), O, 0.016);                      // arco das sobrancelhas
  else pele.mais(el([0, -0.018, 0.015], [0.0608, 0.0745, 0.0715]), O, 0.03)
    .par(co([0.0522, -0.044, -0.003], [0.0185, -0.0885, 0.0575], 0.0165, 0.0155), O, 0.03)
    .mais(el([0, -0.0925, 0.0738], [0.0178, 0.0125, 0.0128]), O, 0.024)
    .par(el([0.043, -0.0125, 0.0515], [0.0222, 0.0165, 0.0225]), O, 0.02)
    .par(co([0.048, 0.0225, 0.0625], [0.012, 0.0195, 0.0835], 0.0088, 0.0092), O, 0.014);
  pele.menosPar(es([olho[0], olho[1] - 0.001, olho[2] + r * 1.78], r * 1.02), 0.013)                         // órbitas
    .par(el([F ? 0.0332 : 0.0355, by0 + 0.012, F ? 0.0395 : 0.0355], [F ? 0.0228 : 0.0215, 0.03, 0.031]), O, 0.03);       // bochechas
  if (F) pele.mais(co([0, 0.0135, 0.0815], [0, -0.0205, 0.0955], 0.0042, 0.0046), O, 0.018)                  // nariz
    .mais(es([0, -0.0255, 0.0965], 0.0064), O, 0.01).par(el([0.0074, -0.0292, 0.0888], [0.0044, 0.0044, 0.0075]), O, 0.006)
    .menosPar(el([0.0047, -0.0338, 0.0948], [0.0027, 0.0026, 0.0042], [30, 0, 0]), 0.002);
  else pele.mais(co([0, 0.0155, 0.084], [0, -0.0235, 0.1025], 0.0062, 0.0064), O, 0.014)
    .mais(es([0, -0.0288, 0.1032], 0.0082), O, 0.01).par(el([0.0098, -0.0325, 0.0925], [0.0052, 0.0052, 0.008]), O, 0.006)
    .menosPar(el([0.0052, -0.0388, 0.0985], [0.0029, 0.0027, 0.0046], [30, 0, 0]), 0.002);
  pele.mais(el([0, by0 - 0.002, 0.0635], [F ? 0.027 : 0.029, 0.0235, 0.0212]), O, 0.02);                      // em volta da boca
  // lábios: cordões que seguem a curva do rosto, com arco de cupido em cima e almofada embaixo
  const NL = 9, labio = new Grupo({ nome: 'labio', k: 0.0045, mat: 1 });
  const frente = x => bz0 + 0.0012 - x * x * 15, bico = F ? 0.0013 : 0.0007, cheio = F ? 1 : 0.55;
  const pc = t => { const q = 1 - t ** 2.2; return [la * t, by0 + (vao / 2 + ls * 0.78) * q + bico * Math.exp(-(((t - 0.27) / 0.2) ** 2)), frente(la * t) + 0.0012 * cheio * q]; };
  const pb = t => { const q = 1 - t ** 2.6; return [la * t, by0 - (vao / 2 + li * 0.8) * q, frente(la * t) + 0.0004 * cheio * q]; };
  for (let i = 0; i < NL; i++) {
    const a = i / NL, b = (i + 1) / NL, rc = t => ls * Math.sqrt(1 - t * t * 0.88), rb = t => li * Math.sqrt(1 - t * t * 0.9);
    labio.par(co(pc(a), pc(b), rc(a), rc(b)), O, 0.0035).par(co(pb(a), pb(b), rb(a), rb(b)), O, 0.0035);
  }
  const fenda = el([0, by0, bz0 - 0.003], [la * 0.97, vao / 2, 0.019]), saco = el([0, by0 - 0.0015, bz0 - 0.0215], [0.0245, 0.0145, 0.0135]);
  for (const g of [pele, labio]) g.menos(fenda, 0.0006).menos(saco, 0.002);
  // pálpebras: casca em volta do globo com a abertura em amêndoa
  const palp = new Grupo({ nome: 'palp', k: 0.004, mat: 1 }), abertura = elipse(T([olho[0], olho[1], olho[2] + r]), [h.larg, h.abre, r * 0.95], [0, 14, h.incl]);
  palp.par(es(olho, r + 0.0021), O).menosPar(abertura, 0.0012); pele.menosPar(es(olho, r + 0.0014), 0.0015);
  if (h.orelha) {
    pele.par(el([0.0765, 0.0, -0.005], [0.006, 0.0198, 0.0124], [8, -22, -8]), O, 0.008)
      .par(toro(T([0.0808, 0.003, -0.0046]), 0.014, 0.0028, [0, 0, 82], [1.15, 0.8]), O, 0.005)
      .par(el([0.0778, -0.0162, -0.001], [0.004, 0.0062, 0.0052]), O, 0.006)
      .menosPar(el([0.0828, 0.0025, -0.0028], [0.005, 0.0095, 0.0064], [0, -20, 0]), 0.004);
  }
  // pescoço: tendões que descem da orelha para a clavícula
  pele.mais(cone([0, by - 0.045, bz - 0.024], [0, by - 0.24, bz - 0.04], h.pescoco, h.pescoco * 1.12), O, 0.02);
  pele.par(co([0.046, -0.05, -0.022], [0.018, -0.165, 0.002], F ? 0.0085 : 0.0125, F ? 0.0075 : 0.011), O, 0.024);
  if (!F) pele.mais(cone([0, by - 0.122, bz + 0.012], [0, by - 0.136, bz + 0.011], 0.0115, 0.0095), O, 0.02);
  // pesos: acima da linha do queixo à nuca é cabeça; dali para baixo passa ao pescoço e ao peito, sem degrau
  pele.pesos = (x, y, z) => { const s = -0.074 - 0.5 * (z - bz) - (y - by), a = rampa(s, 0.0, 0.055), b = rampa(s, 0.05, 0.125); return { cabeca: 1 - a + 1e-4, pescoco: a * (1 - b), peito: a * b }; };
  const tomPele = cor(h.pele, 0.55), escuro = cor('#2a0a0c', 0.8), dentro = cor('#3a0a10', 0.7), corLab = cor(h.labio, F ? 0.28 : 0.5), blush = cor(h.blush, 0.5);
  const corPele = (x, y, z) => {
    const X = Math.abs(x), Y = y - by, Z = z - bz; let c = tomPele;
    c = mixCor(c, blush, 0.3 * rampa(0.034 - Math.hypot(X - 0.042, Y + 0.02, Z - 0.064), 0, 0.03));
    c = mixCor(c, blush, 0.22 * rampa(0.014 - Math.hypot(X, Y - B.ny - 0.006, Z - 0.104), 0, 0.012));
    if (h.orelha) c = mixCor(c, blush, 0.5 * rampa(X, 0.075, 0.082));
    if (h.barba) c = mixCor(c, cor('#6d5a55', 0.7), h.barba * rampa(-0.034 - Y - Math.max(0, 0.03 - Z) * 0.6, 0, 0.02) * rampa(Z, -0.01, 0.03) * rampa(Y, -0.13, -0.105) * (0.85 + 0.15 * ruido(x * 900, y * 900, z * 900)));
    if (Y > B.ny - 0.007 && Y < B.ny + 0.007) c = mixCor(c, escuro, 0.85 * rampa(0.0046 - Math.hypot(X - 0.005, Y - B.ny, (Z - (F ? 0.0948 : 0.0985)) * 0.6), 0, 0.0022));
    if (Z < bz0 + 0.002 && Z > 0.03 && Math.abs(Y - by0) < 0.024) { const d = Math.min(fenda.f(x, y, z), saco.f(x, y, z)); c = mixCor(c, dentro, rampa(0.0012 - d, 0, 0.0008) * rampa(bz0 + 0.001 - Z, 0, 0.003)); }
    c = mixCor(c, blush, (0.1 + 0.1 * ruido(x * 14, y * 14, z * 14)) * rampa(-0.085 - 0.5 * Z - Y, 0, 0.03));                       // mesmo tom do corpo
    return mixCor(c, cor(h.sombra, 0.6), h.sombraF * rampa(0.021 - Math.hypot(X - olho[0], (Y - olho[1] - 0.005) * 1.3, 0), 0, 0.013) * rampa(Z, 0.04, 0.06));
  };
  pele.cor = corPele;
  labio.cor = (x, y, z) => { const d = Math.min(fenda.f(x, y, z), saco.f(x, y, z)); return mixCor(mixCor(corLab, tomPele, F ? 0.75 : 0.85), dentro, rampa(0.0008 - d, 0, 0.001) * rampa(bz + bz0 - 0.0015 - z, 0, 0.004)); };
  palp.cor = (x, y, z) => {
    const Y = y - by, d = abertura.f(Math.abs(x), y, z), c = mixCor(corPele(x, y, z), cor(h.sombra, 0.5), h.sombraF * rampa(Y - olho[1], 0, 0.004));
    return mixCor(c, cor('#140a0c', 0.5), (Y > olho[1] - 0.001 ? 1 : F ? 0.75 : 0.35) * rampa((Y > olho[1] ? (F ? 0.0022 : 0.0014) : 0.001) - d, 0, 0.0008));
  };
  return [pele, palp, labio, ...h.cabelo({ el, es, co, T, by, bz, sy: B.sy, F })];
}
// dentes (arcadas onduladas, um calombo por dente) e língua; o jogo sabe que o que fica abaixo da linha da boca vai com o queixo
export function arcadas(h, base, ossos) {
  const F = h.fem, B = FACE[F ? 'moca' : 'homem'], zt = B.bz - 0.0085, m = F ? 1 : 1.06, osso = () => ({ cabeca: 1 });
  const dente = cor('#f3ecdd', 0.25), gengiva = cor('#a8404a', 0.4), junta = cor('#8d7468', 0.4);
  const fila = (n, larg, y0, y1, zz, cima) => grade(n * 14, 12, (u, v) => {
    const s = (u - 0.5) * n, i = Math.floor(s), f = s - i, k = Math.pow(Math.sin(clamp(f, 0, 1) * Math.PI), 0.45), x = s * larg * m, bojo = Math.sin(clamp(v, 0, 1) * Math.PI) ** 0.5;
    const ponta = v < 0.25 ? (0.25 - v) * 4 * (1 - k) * 0.0009 : 0, y = B.by + (cima ? y0 + (y1 - y0) * v + ponta : y0 - (y0 - y1) * v - ponta);
    return [x, y + base[1], base[2] + zz - x * x * 21 - 0.0028 * (1 - bojo) - 0.0007 * (1 - k)];
  }, (u, v) => { const s = (u - 0.5) * n, f = s - Math.floor(s), k = Math.min(f, 1 - f); return mixCor(mixCor(dente, junta, 0.75 * rampa(0.07 - k, 0, 0.05)), gengiva, rampa(v, 0.8, 0.88)); }, osso, ossos, !cima, 6);
  const lingua = grade(28, 18, (u, v) => { const a = (u - 0.5) * 2, b = v, R = 0.0175 * Math.sqrt(Math.max(0, 1 - (1 - b) ** 2.6)) ; return [a * R, base[1] + B.by - 0.0085 + 0.0038 * (1 - a * a) * Math.sin(Math.min(1, b * 1.3) * Math.PI / 2) - 0.0016 * Math.exp(-((a / 0.16) ** 2)) * b, base[2] + zt - 0.0045 - (b) * 0.026]; }, () => cor('#c8505c', 0.3), osso, ossos, true, 6);
  return [fila(10, 0.0051, -0.0008, 0.0112, zt, true), fila(10, 0.0044, -0.0034, -0.0142, zt - 0.0018, false), lingua];
}
// sobrancelha: risco grosso em fios sobre o arco
function sobrancelha(g, { co, sy, F }, larg) {
  const N = 15;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), x = 0.0118 + t * 0.0365, y = sy + Math.sin(t * 2.5) * 0.0034, z = 0.0912 - t * t * 0.0225 - t * 0.0035;
    g.par(co([x, y - larg * 0.4, z], [x + 0.0062, y + larg * 0.45 * (1 - t * 0.7), z - 0.0022 - t * 0.0035], larg * (0.62 - t * 0.25), larg * 0.34, 0.75), 'cabeca', 0.003);
  }
}
const fios = (f, amp, n) => (x, y, z) => { const a = f(x, y, z); return amp * (Math.sin(a * n + ruido(x * 40, y * 40, z * 40) * 3) * 0.6 + Math.sin(a * n * 2.7 + 2 + ruido(x * 70, y * 30, z * 70) * 4) * 0.4); };

// homens: linha do cabelo com entradas nas têmporas, topete penteado para trás e costeleta em ponta, como nos closes
export const cabeloCurto = (c1, c2, o2) => o => {
  const { el, co, T, by, bz } = o, { topo, entrada, testa, cost } = o2, g = new Grupo({ nome: 'cabelo', k: 0.014, mat: 2 });
  g.mais(el([0, 0.044, -0.021], [0.079, 0.086, 0.093]), 'cabeca').mais(el([0, 0.078, -0.012], [0.066, 0.052 + topo * 0.45, 0.086], [-10, 0, 0]), 'cabeca', 0.022);
  const N = 9;                                                   // mechas largas: nascem na testa, sobem e caem para trás
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1) - 0.5, x = t * 0.1, a = Math.abs(t) * 2, y0 = testa + entrada * rampa(a, 0.25, 0.8) - 0.004, z0 = 0.0745 - a * a * 0.034, s = Math.sin(i * 2.4) * 0.0022;
    const p1 = [x * 0.97 + 0.003, y0 + 0.017 + topo * 0.8 * (1 - a * a * 0.6), z0 - 0.009 + s], p2 = [x * 0.92 + 0.008, y0 + 0.028 + topo * 1.05 * (1 - a * a * 0.7) + s, z0 - 0.043], p3 = [x * 0.85 + 0.006, 0.116 + topo * 0.45 - a * a * 0.02, -0.03];
    g.mais(co([x, y0, z0], p1, 0.0072, 0.0118), 'cabeca', 0.012).mais(co(p1, p2, 0.0118, 0.014), 'cabeca', 0.016).mais(co(p2, p3, 0.014, 0.012), 'cabeca', 0.02);
  }
  // o rosto: abaixo da linha do cabelo, quase reta na testa e com entrada leve; a costeleta desce na frente da orelha
  const linha = X => testa + entrada * rampa(X, 0.01, 0.036) - rampa(X, 0.05, 0.068) * 0.03;
  g.par(co([0.0692, 0.04, 0.026], [0.0705, 0.004, 0.0165], 0.0115, 0.0075), 'cabeca', 0.012).par(co([0.0705, 0.004, 0.0165], [0.0712, -0.016 - cost, 0.0115], 0.0075, 0.0045), 'cabeca', 0.006);
  g.menos({ f: (x, y, z) => { const Y = y - by, Z = z - bz, X = Math.abs(x); return -Math.min(Z - 0.0235 - 0.62 * Math.max(-0.03, Y), linha(X) - Y); }, c: [0, by, bz], r: 9 }, 0.003);
  g.menos({ f: (x, y, z) => { const Y = y - by, Z = z - bz; return -(-0.03 - Y - (Z + 0.06) * 0.35); }, c: [0, by, bz], r: 9 }, 0.01);
  g.menosPar({ f: (x, y, z) => { const Y = y - by, Z = z - bz; return Math.hypot((Y - 0.0) / 1.45, Z + 0.0085) - 0.0162; }, c: [0, by, bz], r: 9 }, 0.004);
  const mecha = (x, y, z) => { const X = x, Y = y - by - 0.02, Z = z - bz, a = Math.atan2(X, Y), w = a * 11 + Math.sin(a * 5 + 1) * 0.8 + Z * 9 + ruido(x * 16, y * 16, z * 16) * 0.9; return Math.pow(Math.abs(Math.sin(w * Math.PI / 2)), 0.5); };
  g.desl = (x, y, z) => -0.0022 * (mecha(x, y, z) - 0.7) * rampa(y - by, 0.02, 0.07);
  g.cor = (x, y, z) => mixCor(cor(c1, 0.5), cor(c2, 0.45), 0.45 * mecha(x, y, z));
  const s = new Grupo({ nome: 'sobr', k: 0.002, mat: 2 }); sobrancelha(s, o, 0.0056); s.cor = cor(c1, 0.7);
  return [g, s];
};
// moça: chanel volumoso em A, castanho-avermelhado, franja macia e pontas viradas na altura do queixo. São duas cascas
// contínuas (cabelo e franja) com mechas largas; os fios e a faixa de brilho são pintados no material.
const curva = (pts, t) => { const u = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i, P = k => pts[clamp(k, 0, pts.length - 1)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
export function chanel(h, base, ossos, c1, c2) {
  const A = cor(c1, 0.8), B = cor(c2, 0.8), osso = () => ({ cabeca: 1 }), casca = (perfil, a0, a1, nm, fundo, res, rec = 1, vira = 0.007) => {
    const mecha = (a, s) => { const w = a * nm + 0.7 * Math.sin(a * 2.3 + 1) + 0.45 * Math.sin(a * 5.1) + s * s * 0.55 * Math.sin(a * 1.5 + 0.4), i = Math.floor(w), f = w - i; return { f, i, h: Math.pow(Math.sin(f * Math.PI), 0.55), r: Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1 }; };
    const f = (u, v) => {
      const a = a0 + (a1 - a0) * u, s = v < 0.8 ? v / 0.8 : 1 - (v - 0.8) / 0.2 * 0.55, dentro = v > 0.8 ? rampa(v, 0.8, 0.9) : 0, m = mecha(a, s), p = curva(perfil, s), q = rampa(s, 0.12, 0.6);
      const borda = Math.min(rampa(u, 0, 0.05), rampa(1 - u, 0, 0.05)), R = p[0] + 0.0062 * q * (m.h - 0.6) - dentro * 0.011 - (1 - borda) * vira * q, y = p[1] - rampa(s, 0.7, 1) * (0.007 * (m.r - 0.5) + 0.004 * (1 - m.h)) * rec + fundo(a) * rampa(s, 0.45, 1);
      return [Math.sin(a) * R * (1 + 0.05 * q), y + base[1], Math.cos(a) * R * 0.98 - 0.014 + base[2] + 0.004 * q * rampa(Math.cos(a), 0, 1)];
    };
    return grade(res, 44, f, (u, v) => { const a = a0 + (a1 - a0) * u, s = Math.min(1, v / 0.8), m = mecha(a, s); return mixCor(mixCor(A, B, 0.25 + 0.55 * m.r + 0.2 * m.h), A, v > 0.82 ? 0.9 : 0.35 * rampa(s, 0.7, 1)); }, osso, ossos, true, 2,
      (u, v) => { const s = Math.min(1, v / 0.8), m = mecha(a0 + (a1 - a0) * u, s); return [v > 0.84 ? 0.5 : rampa(0.36 - m.h, 0, 0.3) * rampa(s, 0.3, 0.55) * 0.75, 0]; });
  };
  const lado = casca([[0, 0.148], [0.046, 0.1435], [0.082, 0.121], [0.102, 0.082], [0.107, 0.034], [0.1095, -0.012], [0.1095, -0.046], [0.1025, -0.07], [0.088, -0.083]], 0.615, Math.PI * 2 - 0.615, 3.1, a => -0.004 * Math.cos(a), 260, 1, 0.009);
  const franja = casca([[0, 0.1525], [0.046, 0.149], [0.084, 0.126], [0.1045, 0.092], [0.1105, 0.068], [0.1105, 0.047], [0.1075, 0.0355]], -0.98, 0.98, 4.6, a => -0.05 * (Math.abs(a) / 0.98) ** 5, 110, 0.3);
  return [lado, franja];
}
// globo ocular com íris raiada, pupila e brilho; o osso do olho gira com o olhar
export function globo(h, base, lado, ossos) {
  const r = h.rOlho, c = [h.olho[0] * lado, h.olho[1] + base[1], h.olho[2] + base[2]], osso = lado > 0 ? 'olhoE' : 'olhoD', i1 = cor(h.iris, 0.12), i2 = cor(h.iris2, 0.12);
  return grade(64, 44, (u, v) => { const a = u * Math.PI * 2, t = v * v * Math.PI * 0.7, co2 = t < 0.52 ? 1 + 0.035 * Math.cos(t / 0.52 * Math.PI / 2) : 1; return [c[0] + Math.sin(t) * Math.cos(a) * r * co2, c[1] + Math.sin(t) * Math.sin(a) * r * co2, c[2] + Math.cos(t) * r * co2]; },
    (u, v) => { const t = v * v * Math.PI * 0.7, R = t / (h.fem ? 0.6 : 0.56); if (R < 0.42) return cor('#050407', 0.05); if (R < 1) return mixCor(mixCor(i1, i2, 0.5 + 0.5 * Math.sin(u * 200 + Math.sin(u * 63) * 3)), cor('#0c0a10', 0.1), rampa(R, 0.78, 1) * 0.85); return mixCor(cor('#efe9e4', 0.15), cor('#d99a90', 0.2), rampa(R, 2, 3.6)); },
    () => ({ [osso]: 1 }), ossos, true, 7);
}
