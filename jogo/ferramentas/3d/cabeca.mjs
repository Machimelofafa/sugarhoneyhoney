// Cabeças: crânio, rosto, pálpebras, orelhas, boca com expressão e cabelo. Medidas em metros, centro da cabeça na origem.
import { Grupo, esfera, elipse, caixa, cone, toro, cor, mixCor, rampa, ruido, clamp, grade } from './sdf.mjs';

export const EXPR = {
  neutro: { ab: 0.0002, la: 0.0212, sor: 0.0024, sob: 0.001 },
  sorriso: { ab: 0.0105, la: 0.0315, sor: 0.0095, sob: 0.0025, dentes: 1 },
  riso: { ab: 0.0095, la: 0.0275, sor: 0.0088, sob: 0.0025, pintada: 1 },            // sorriso da moça: lábios em relevo, dentes e contorno pintados na textura
  grito: { ab: 0.021, la: 0.0205, sor: -0.002, sob: 0.006, dentes: 1 },
  esforco: { ab: 0.0065, la: 0.028, sor: -0.003, sob: -0.004, dentes: 1, cerra: 1 },
  bravo: { ab: 0.0006, la: 0.0245, sor: -0.004, sob: -0.0055 },
};
export const expressao = (h, e) => EXPR[h.fem && e === 'sorriso' ? 'riso' : e];
export function cabeca(h, expr, base) {
  const { ab, la, sor, sob, dentes, cerra, pintada } = expressao(h, expr), F = h.fem ? 1 : 0, fechada = pintada || ab < 0.003, by = base[1], bz = base[2];
  const T = a => [a[0], a[1] + by, a[2] + bz];
  const el = (c, r, rot) => elipse(T(c), r, rot), es = (c, r) => esfera(T(c), r), co = (a, b, r1, r2, ach) => cone(T(a), T(b), r1, r2, ach);
  const O = 'cabeca', q = ab * (pintada ? 0.3 : 0.85);                              // q: quanto o queixo desce
  const by0 = F ? -0.0625 : -0.0645, bz0 = F ? 0.0855 : 0.0885;   // altura e frente da boca
  const olho = h.olho, r = h.rOlho;
  const pele = new Grupo({ nome: 'pele', k: 0.018, mat: 1 });
  pele.mais(el([0, 0.034, -0.012], [0.0755, 0.088, 0.093]), O)
    .mais(el([0, -0.022, 0.018], [F ? 0.0565 : 0.0635, F ? 0.086 : 0.082, F ? 0.07 : 0.071]), O, 0.03)
    .par(co([F ? 0.043 : 0.0555, F ? -0.038 : -0.05, F ? 0.004 : -0.002], [F ? 0.013 : 0.022, (F ? -0.0905 : -0.104) - q, F ? 0.061 : 0.062], F ? 0.0155 : 0.0185, F ? 0.0165 : 0.018), O, F ? 0.04 : 0.032)     // mandíbula
    .mais(el([0, (F ? -0.0985 : -0.109) - q, F ? 0.072 : 0.0765], [F ? 0.0135 : 0.0215, F ? 0.0115 : 0.0125, 0.0125]), O, F ? 0.03 : 0.028)                                             // queixo
    .par(el([F ? 0.0385 : 0.041, F ? -0.019 : -0.014, 0.053], [0.024, F ? 0.023 : 0.018, 0.0245]), O, 0.022)                                                                        // maçãs do rosto
    .par(co([0.048, 0.031 + sob * 0.3, 0.062], [0.012, 0.0265 + sob * 0.5, 0.082], F ? 0.0065 : 0.0095, F ? 0.0065 : 0.0095), O, 0.016)      // arco das sobrancelhas
    .menosPar(es([olho[0], olho[1] - 0.001, olho[2] + r * 1.75], r * 1.02), 0.014)                                                             // órbitas
    .par(el([0.036, -0.052, 0.036], [F ? 0.0225 : 0.027, 0.034, F ? 0.031 : 0.034]), O, 0.03)                                                               // bochechas
    .mais(co([0, 0.024, 0.083], [0, F ? -0.018 : -0.02, F ? 0.0985 : 0.1035], F ? 0.0045 : 0.0072, F ? 0.0048 : 0.0074), O, F ? 0.02 : 0.016)               // dorso do nariz
    .mais(es([0, F ? -0.0245 : -0.028, F ? 0.0995 : 0.104], F ? 0.0066 : 0.0092), O, 0.01)
    .par(el([F ? 0.0078 : 0.0106, F ? -0.0288 : -0.033, F ? 0.0915 : 0.0925], [F ? 0.0046 : 0.0056, F ? 0.0046 : 0.0054, 0.008]), O, 0.006)
    .menosPar(el([0.0052, F ? -0.0352 : -0.0402, 0.0985], [0.0028, 0.0028, 0.0045], [30, 0, 0]), 0.002)
    .mais(el([0, by0 - 0.004 - q * 0.4, 0.066], [F ? 0.029 : 0.03, 0.025 + q * 0.5, F ? 0.0235 : 0.0225]), O, 0.02);                                                   // em volta da boca
  // lábios
  const L = F ? 0.94 : 0.62, canto = [la, by0 + sor], labio = new Grupo({ nome: 'labio', k: 0.0045, mat: fechada ? 1 : 5 });
  const cima = by0 + ab * 0.42 + (F ? 0.0027 : 0.0021) * L, baixo = by0 - ab * 0.95 - (F ? 0.0033 : 0.0026) * L;
  // a frente do rosto na altura da boca; os lábios são cordões que seguem essa curva, com arco de cupido em cima
  const frente = x => 0.0665 + (bz0 - 0.0615) * Math.sqrt(Math.max(0.06, 1 - (x / (F ? 0.036 : 0.038)) ** 2)), NL = 7;
  const pc = t => { const x = la * t; return [x, cima + 0.0016 * L + (canto[1] - cima) * t ** 2.6 + (F ? 0.0016 : 0.0008) * Math.exp(-(((t - 0.28) / 0.2) ** 2)), frente(x) + 0.0012 * L * (1 - t * t)]; };
  const pb = t => { const x = la * t; return [x, baixo + (canto[1] - baixo) * t ** 3 - 0.0006 * L * (1 - t * t), frente(x) + (0.0006 - ab * 0.12) * (1 - t * t)]; };
  for (let i = 0; i < NL; i++) {
    const a = i / NL, b = (i + 1) / NL, rc = t => (0.0036 * L) * Math.sqrt(1 - t * t * 0.86), rb = t => (0.0047 * L) * Math.sqrt(1 - t * t * 0.9);
    labio.par(co(pc(a), pc(b), rc(a), rc(b)), O, 0.0035).par(co(pb(a), pb(b), rb(a), rb(b)), O, 0.0035);
  }
  const boca = el([0, (cima + baixo) / 2 + sor * 0.35, bz0 - 0.006], [la * 0.95, Math.max(0.0007, (cima - baixo) / 2 - 0.0026 * L), 0.022]);
  if (fechada) { /* fechada: linha pintada */ } else if (sor > 0.004) {                                              // sorriso: a fenda sobe nos cantos
    pele.menos({ ...boca, f: (x, y, z) => boca.f(x, y - (x / la) ** 2 * sor * 0.75, z) }, 0.0015);
    labio.menos({ ...boca, f: (x, y, z) => boca.f(x, y - (x / la) ** 2 * sor * 0.75, z) }, 0.0015);
  } else { pele.menos(boca, 0.0008); labio.menos(boca, 0.0008); }
  // pálpebras: casca em volta do globo com a abertura em amêndoa
  const palp = new Grupo({ nome: 'palp', k: 0.004, mat: 1 });
  const oc = [olho[0], olho[1], olho[2]], incl = F ? 9 : 3, ax = r * 1.02, ay = h.abre;
  palp.par(es(oc, r + 0.0021), O);
  palp.menosPar(elipse(T([oc[0], oc[1] - 0.0006, oc[2] + r]), [ax, ay, r * 0.95], [0, 14, incl]), 0.0012);
  pele.menosPar(es(olho, r + 0.0014), 0.0015);
  // orelhas
  if (h.orelha) {
    pele.par(el([0.0765, -0.004, -0.006], [0.0065, 0.026, 0.0165], [8, -22, -8]), O, 0.008)
      .par(toro(T([0.0815, 0.0005, -0.0055]), 0.0185, 0.0034, [0, 0, 82], [1.15, 0.8]), O, 0.005)
      .par(el([0.0785, -0.0255, -0.0015], [0.0045, 0.008, 0.0065]), O, 0.006)
      .menosPar(el([0.0835, 0.0, -0.0035], [0.0055, 0.0125, 0.0085], [0, -20, 0]), 0.004);
  }
  // pescoço
  pele.mais(cone([0, by - 0.05, bz - 0.022], [0, by - 0.24, bz - 0.04], h.pescoco, h.pescoco * 1.12), O, 0.02);
  if (!F) pele.mais(cone([0, by - 0.115, bz + 0.012], [0, by - 0.13, bz + 0.012], 0.012, 0.01), O, 0.02);
  const tomPele = cor(h.pele, 0.55), escuro = cor('#2a0a0c', 0.8), corLab = cor(h.labio, F ? 0.28 : 0.5), blush = cor(h.blush, 0.5);
  const dLab = (x, y, z) => labio.d(x, y, z);
  const corPele = (x, y, z) => {
    const X = Math.abs(x), Y = y - by, Z = z - bz;
    let c = tomPele;
    c = mixCor(c, blush, 0.42 * rampa(0.034 - Math.hypot(X - 0.042, Y + 0.022, Z - 0.066), 0, 0.03));
    c = mixCor(c, blush, 0.3 * rampa(0.014 - Math.hypot(X, Y + 0.028, Z - 0.106), 0, 0.012));
    if (h.orelha) c = mixCor(c, blush, 0.35 * rampa(X, 0.075, 0.083));
    if (h.barba) c = mixCor(c, cor('#6d5a55', 0.7), h.barba * rampa(-0.036 - Y - Math.max(0, 0.03 - Z) * 0.6, 0, 0.02) * rampa(Z, -0.01, 0.03) * rampa(Y, -0.15, -0.12) * (0.85 + 0.15 * ruido(x * 900, y * 900, z * 900)));
    if (Y > -0.047 && Y < -0.028) c = mixCor(c, escuro, 0.85 * rampa(0.0046 - Math.hypot(X - 0.0052, Y + (F ? 0.0352 : 0.0402), (Z - 0.0985) * 0.6), 0, 0.0022));
    if (Z > 0.045 && Y < -0.035 && Y > -0.11) {
      const dentro = boca.f(x, sor > 0.004 ? y - (x / la) ** 2 * sor * 0.75 : y, z);
      if (Z < bz0 + 0.004 && dentro < 0.0006 && !fechada) c = mixCor(c, cor('#3a0a10', 0.6), 1);
    }
    c = mixCor(c, cor(h.sombra, 0.6), h.sombraF * rampa(0.021 - Math.hypot(X - olho[0], (Y - olho[1] - 0.006) * 1.3, 0), 0, 0.013) * rampa(Z, 0.04, 0.06));
    return c;
  };
  pele.cor = corPele;
  labio.cor = fechada ? (x, y, z) => corPele(x, y, z) : (x, y, z) => { const dd = boca.f(x, sor > 0.004 ? y - (x / la) ** 2 * sor * 0.75 : y, z); return mixCor(mixCor(corLab, tomPele, F ? 0 : 0.25), escuro, 0.75 * rampa(0.0006 - dd, 0, 0.0012)); };
  const abertura = elipse(T([oc[0], oc[1] - 0.0006, oc[2] + r]), [ax, ay, r * 0.95], [0, 14, incl]);
  palp.cor = (x, y, z) => {
    const X = Math.abs(x), Y = y - by, d = abertura.f(X, y, z); let c = mixCor(corPele(x, y, z), cor(h.sombra, 0.5), h.sombraF * rampa(Y - olho[1], 0, 0.004));
    return mixCor(c, cor('#140a0c', 0.5), (Y > olho[1] - 0.001 ? 1 : F ? 0.75 : 0.35) * rampa((Y > olho[1] ? (F ? 0.0024 : 0.0015) : 0.001) - d, 0, 0.0008));
  };
  const grupos = [pele, palp, labio];
  if (dentes) {
    const d = new Grupo({ nome: 'dentes', k: 0.0008, mat: 6 });
    const arco = (y, n, w, hh, zz) => { for (let i = 0; i < n; i++) { const x = (i + 0.5) * w, z = zz - x * x * 16; d.par(caixa(T([x, y + (sor > 0.004 ? (x / la) ** 2 * sor * 0.75 : 0), z]), [w * 0.47, hh * (i < 1 ? 1 : 0.92), 0.0025], 0.0012, [0, Math.atan(32 * x) * 57, 0]), O); } };
    arco(cima - 0.0052 * L - 0.0006, 5, 0.0066, 0.0042, bz0 - 0.004);
    if (cerra || ab > 0.02) arco(baixo + (cerra ? 0.0035 : 0.0052), 5, 0.0055, 0.0034, bz0 - 0.0065);
    d.cor = (x, y, z) => mixCor(cor('#f1ead9', 0.25), cor('#7a5a50', 0.4), rampa(bz + bz0 - 0.017 - z, 0, 0.01));
    grupos.push(d);
    if (ab > 0.015) { const l = new Grupo({ nome: 'lingua' }); l.mais(el([0, baixo + 0.0055, 0.062], [0.0145, 0.005, 0.021], [-8, 0, 0]), O); l.cor = cor('#b5434c', 0.35); grupos.push(l); }
  }
  grupos.push(...h.cabelo({ el, es, co, T, by, bz, sob, F }));
  return grupos;
}
// sobrancelha: risco grosso em fios sobre o arco
function sobrancelha(g, { co }, sob, F, larg) {
  const N = 15;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), x = 0.0125 + t * 0.0365, y = (F ? 0.0315 + 0.002 * (1 - t) : 0.0285) + Math.sin(t * 2.5) * (F ? 0.0062 : 0.0036) + sob * (1 - t) * 1.0 + sob * 0.25, z = 0.0905 - t * t * 0.0225 - t * 0.0035;
    g.par(co([x, y - larg * 0.4, z], [x + 0.0062, y + larg * 0.45 * (1 - t * 0.7), z - 0.0022 - t * 0.0035], larg * (0.62 - t * 0.25), larg * 0.34, 0.75), 'cabeca', 0.003);
  }
}
const fios = (f, amp, n) => (x, y, z) => { const a = f(x, y, z); return amp * (Math.sin(a * n + ruido(x * 40, y * 40, z * 40) * 3) * 0.6 + Math.sin(a * n * 2.7 + 2 + ruido(x * 70, y * 30, z * 70) * 4) * 0.4); };

// homens: linha do cabelo com entradas nas têmporas, topete penteado para trás e costeleta em ponta, como nos closes
export const cabeloCurto = (c1, c2, o2) => o => {
  const { el, co, T, by, bz, sob, F } = o, { topo, entrada, testa, cost } = o2, g = new Grupo({ nome: 'cabelo', k: 0.014, mat: 2 });
  g.mais(el([0, 0.044, -0.021], [0.079, 0.086, 0.093]), 'cabeca').mais(el([0, 0.078, -0.012], [0.066, 0.052 + topo * 0.45, 0.086], [-10, 0, 0]), 'cabeca', 0.022);
  const N = 11;                                                  // mechas grossas: nascem na testa, sobem e caem para trás
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1) - 0.5, x = t * 0.098, a = Math.abs(t) * 2, y0 = testa + entrada * Math.sin(Math.min(1, a * 1.15) * Math.PI * 0.62) - 0.004, z0 = 0.0805 - a * a * 0.034, s = Math.sin(i * 2.4) * 0.003;
    const p1 = [x * 0.97 + 0.002, y0 + 0.018 + topo * 0.85 * (1 - a * a * 0.6), z0 - 0.005 + s], p2 = [x * 0.9 + 0.006, y0 + 0.028 + topo * 1.05 * (1 - a * a * 0.7) + s, z0 - 0.043], p3 = [x * 0.85 + 0.006, 0.118 + topo * 0.45 - a * a * 0.02, -0.03];
    g.mais(co([x, y0, z0], p1, 0.0068, 0.0115), 'cabeca', 0.006).mais(co(p1, p2, 0.0115, 0.014), 'cabeca', 0.008).mais(co(p2, p3, 0.014, 0.012), 'cabeca', 0.008);
  }
  for (let i = 0; i < 5; i++) { const y = 0.072 - i * 0.021; g.par(co([0.066 + i * 0.0025, y + 0.012, 0.032 - i * 0.007], [0.072 + (i > 2 ? -0.004 : 0.001), y - 0.012, -0.05], 0.0095, 0.0095), 'cabeca', 0.018); }   // laterais penteadas para trás
  // o rosto: abaixo da linha do cabelo, com as entradas; a costeleta desce na frente da orelha
  const linha = X => testa + entrada * Math.sin(Math.min(1, X / 0.043) * Math.PI * 0.62) - rampa(X, 0.047, 0.069) * 0.055;
  g.menos({ f: (x, y, z) => { const Y = y - by, Z = z - bz, X = Math.abs(x); return -Math.min(Z - 0.02 - 0.012 * rampa(Y, 0.01, -0.02), linha(X) - Y); }, c: [0, by, bz], r: 9 }, 0.003);
  g.menos({ f: (x, y, z) => { const Y = y - by, Z = z - bz; return -(-0.03 - Y - (Z + 0.06) * 0.35); }, c: [0, by, bz], r: 9 }, 0.01);
  g.menosPar({ f: (x, y, z) => { const Y = y - by, Z = z - bz; return Math.hypot((Y + 0.002) / 1.5, Z + 0.012) - 0.0215; }, c: [0, by, bz], r: 9 }, 0.004);
  const cs = new Grupo({ nome: 'costeleta', k: 0.004, mat: 2 }); cs.par(co([0.0708, 0.052, 0.019], [0.0715, -0.004 - cost, 0.0135], 0.0078, 0.0022, 0.9), 'cabeca');
  const fio = (x, y, z) => { const Y = y - by, Z = z - bz; return Math.sin((Math.abs(x) > 0.06 && Y < 0.075 ? Y * 260 + Z * 60 : x * 250 + Z * 24) + ruido(x * 40, y * 40, z * 40) * 3); };
  g.desl = (x, y, z) => 0.0016 * fio(x, y, z); cs.desl = (x, y, z) => 0.0006 * fio(x, y, z);
  g.cor = cs.cor = (x, y, z) => mixCor(cor(c1, 0.5), cor(c2, 0.4), rampa(fio(x, y, z), 0.1, 0.9) * 0.9);
  const s = new Grupo({ nome: 'sobr', k: 0.002, mat: 2 }); sobrancelha(s, o, sob, F, 0.0064); s.cor = cor(c1, 0.7);
  return [g, cs, s];
};
// moça: chanel volumoso em A, castanho-avermelhado, franja macia e pontas viradas na altura do queixo. São duas cascas
// contínuas (cabelo e franja) com mechas largas; os fios e a faixa de brilho são pintados no material.
const curva = (pts, t) => { const u = clamp(t, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i, P = k => pts[clamp(k, 0, pts.length - 1)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
export function chanel(h, base, ossos, c1, c2) {
  const A = cor(c1, 0.8), B = cor(c2, 0.8), osso = () => ({ cabeca: 1 }), casca = (perfil, a0, a1, nm, fundo, res, rec = 1) => {
    const mecha = (a, s) => { const w = a * nm + 0.7 * Math.sin(a * 2.3 + 1) + 0.45 * Math.sin(a * 5.1) + s * s * 0.55 * Math.sin(a * 1.5 + 0.4), i = Math.floor(w), f = w - i; return { f, i, h: Math.pow(Math.sin(f * Math.PI), 0.55), r: Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1 }; };
    const f = (u, v) => {
      const a = a0 + (a1 - a0) * u, s = v < 0.8 ? v / 0.8 : 1 - (v - 0.8) / 0.2 * 0.55, dentro = v > 0.8 ? rampa(v, 0.8, 0.9) : 0, m = mecha(a, s), p = curva(perfil, s), q = rampa(s, 0.12, 0.6);
      const borda = Math.min(rampa(u, 0, 0.03), rampa(1 - u, 0, 0.03)), R = p[0] + 0.0062 * q * (m.h - 0.6) - dentro * 0.011 - (1 - borda) * 0.007 * q, y = p[1] - rampa(s, 0.7, 1) * (0.007 * (m.r - 0.5) + 0.004 * (1 - m.h)) * rec + fundo(a) * rampa(s, 0.45, 1);
      return [Math.sin(a) * R * (1 + 0.05 * q), y + base[1], Math.cos(a) * R * 0.98 - 0.014 + base[2] + 0.004 * q * rampa(Math.cos(a), 0, 1)];
    };
    return grade(res, 44, f, (u, v) => { const a = a0 + (a1 - a0) * u, s = Math.min(1, v / 0.8), m = mecha(a, s); return mixCor(mixCor(A, B, 0.25 + 0.55 * m.r + 0.2 * m.h), A, v > 0.82 ? 0.9 : 0.35 * rampa(s, 0.7, 1)); }, osso, ossos, true, 2,
      (u, v) => { const s = Math.min(1, v / 0.8), m = mecha(a0 + (a1 - a0) * u, s); return [v > 0.84 ? 0.5 : rampa(0.36 - m.h, 0, 0.3) * rampa(s, 0.3, 0.55) * 0.75, 0]; });
  };
  const lado = casca([[0, 0.15], [0.046, 0.1455], [0.082, 0.122], [0.1015, 0.082], [0.109, 0.034], [0.1135, -0.014], [0.1165, -0.052], [0.112, -0.078], [0.1, -0.091]], 0.7, Math.PI * 2 - 0.7, 3.1, a => -0.004 * Math.cos(a), 260);
  const franja = casca([[0, 0.1525], [0.046, 0.149], [0.084, 0.126], [0.1045, 0.092], [0.112, 0.068], [0.1125, 0.052], [0.1095, 0.044]], -0.98, 0.98, 4.6, a => -0.05 * (Math.abs(a) / 0.98) ** 5, 110, 0.3);
  return [lado, franja];
}
// globo ocular com íris raiada, pupila e brilho; o osso do olho gira com o olhar
export function globo(h, base, lado, ossos) {
  const r = h.rOlho, c = [h.olho[0] * lado, h.olho[1] + base[1], h.olho[2] + base[2]], osso = lado > 0 ? 'olhoE' : 'olhoD', i1 = cor(h.iris, 0.12), i2 = cor(h.iris2, 0.12);
  return grade(64, 44, (u, v) => { const a = u * Math.PI * 2, t = v * v * Math.PI * 0.7, co2 = t < 0.52 ? 1 + 0.035 * Math.cos(t / 0.52 * Math.PI / 2) : 1; return [c[0] + Math.sin(t) * Math.cos(a) * r * co2, c[1] + Math.sin(t) * Math.sin(a) * r * co2, c[2] + Math.cos(t) * r * co2]; },
    (u, v) => { const t = v * v * Math.PI * 0.7, R = t / (h.fem ? 0.66 : 0.6); if (R < 0.4) return cor('#050407', 0.05); if (R < 1) return mixCor(mixCor(i1, i2, 0.5 + 0.5 * Math.sin(u * 200 + Math.sin(u * 63) * 3)), cor('#0c0a10', 0.1), rampa(R, 0.78, 1) * 0.85); return mixCor(cor('#efe9e4', 0.15), cor('#d99a90', 0.2), rampa(R, 2, 3.6)); },
    () => ({ [osso]: 1 }), ossos, true, 7);
}
// pálpebra móvel: calota escondida atrás da de cima; o osso gira para piscar
export function pisca(h, base, lado, ossos) {
  const r = h.rOlho + 0.0013, c = [h.olho[0] * lado, h.olho[1] + base[1], h.olho[2] + base[2]], osso = lado > 0 ? 'palpE' : 'palpD', c1 = mixCor(cor(h.pele, 0.5), cor(h.sombra, 0.5), h.sombraF), c2 = cor('#140a0c', 0.5);
  return grade(24, 20, (u, v) => { const az = (u - 0.5) * 2.6, e = 0.62 + v * 1.35; return [c[0] + Math.sin(az) * Math.cos(e) * r, c[1] + Math.sin(e) * r, c[2] + Math.cos(az) * Math.cos(e) * r]; },
    (u, v) => mixCor(c2, c1, rampa(v, 0.05, 0.12)), () => ({ [osso]: 1 }), ossos, false, 1);
}
