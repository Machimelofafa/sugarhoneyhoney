// ===================================================================
// Os três atores, esculpidos: medidas de gente, roupa, cabelo e rosto da abertura, com as cores tiradas dos quadros do vídeo.
// Medidas em pontos do herói no vídeo (ele tem 84 de altura). O corpo olha para +z; o lado direito dele é -x.
// ===================================================================
const CORPO3 = {
  // hq: quadril ao chão; q: meia distância das coxas; col: cintura, peito, base do pescoço, cabeça (acima do quadril); omb: ombro; br, an: braço e antebraço; cx, cn, pe: coxa, canela, tornozelo
  hero: { hq: 44, q: 4.5, col: [8, 14, 25.5, 29.1], omb: [9.0, 23.0, -0.3], br: 12.8, an: 11.6, cx: 20.5, cn: 20, pe: 3.5, ponta: 9.4, calc: 3 },
  vil: { hq: 43, q: 4.4, col: [8, 14, 25.2, 29.6], omb: [10.8, 22.4, -0.4], br: 12.8, an: 11.6, cx: 20, cn: 19.5, pe: 3.5, ponta: 9.2, calc: 3 },
  girl: { hq: 38.8, q: 3.3, col: [7.4, 12.6, 22.4, 26.4], omb: [6.5, 20.3, -0.3], br: 11, an: 9.8, cx: 18.2, cn: 17.8, pe: 2.8, ponta: 7.6, calc: 2.4 },
};
const DEDO1 = 4.7, DEDO2 = 6.8;                               // das juntas dos dedos até o punho
const TONS = {
  camisa: degrade('#6e3f08', '#9c5f08', '#c2820c', '#d69612', '#e3a71f', '#efbd3c'), calca: degrade('#05302b', '#0a4a42', '#046b5f', '#0a8371', '#14997f', '#2aac90'), pele: degrade('#6b4236', '#8e5a45', '#ad7355', '#c48a68', '#d69e7a', '#e2b08c'),
  cabelo: degrade('#120302', '#1e0805', '#2e120b', '#3f1d12', '#57301f'), verm: degrade('#590a07', '#8c1511', '#b3221c', '#cb3a30'), branco: degrade('#8c7f7a', '#c1b2a3', '#e6dfd3', '#f8f7ef'),
  peleV: degrade('#74402c', '#98593a', '#b97650', '#cf8f66', '#dea680', '#ecbd98'), calcaV: degrade('#1c0f0a', '#33221a', '#4a2f24', '#5f4430', '#7a5f42', '#97794f'), cabeloV: degrade('#0c0408', '#1a0a0e', '#2a1514', '#3c221b', '#54342a'), bota: degrade('#0e0806', '#1c120d', '#33231a', '#5c4636'),
  peleM: degrade('#844a4c', '#a8686a', '#c58483', '#d99d96', '#e8b4a8', '#f3c9ba'), vestido: degrade('#520a28', '#7c0a3a', '#a8064b', '#c80656', '#dc1a68', '#ee4486'), cabeloM: degrade('#0a0103', '#170305', '#25090b', '#381314', '#5a2a26'), sapato: degrade('#5f2031', '#a0304f', '#cf4a72', '#e97a98'),
};
const luzTom = (N, a) => 0.5 + 0.2 * N[1] - 0.05 * N[0] + 0.06 * N[2] + 0.3 * (a - 0.75);        // o vídeo já tem o claro em cima e o escuro nas dobras

// mão: palma e quatro dedos ao longo do osso, polegar para a frente; p = altura do punho, e = tamanho
function maoForma(x, y, z, p, e) {
  const Y = (y - p) / e, X = x / e, Z = z / e; if (Y > 1.5 || Y < -10.5) return 9; const palma = Math.hypot(Math.max(Math.abs(X) - 0.35, 0), Math.max(Math.abs(Y + 2.4) - 2, 0), Math.max(Math.abs(Z - 0.1) - 1.3, 0)) - 0.62; let d = palma;
  for (let i = 0; i < 4; i++) d = Math.min(d, cone(X, Y, Z, [0, -4.4, 1.5 - i], [0.1, -7.4 - [0.9, 1.4, 1.1, 0][i], 1.45 - i * 0.95], 0.62, 0.5)); d = smin(d, cone(X, Y, Z, [0.2, -1.6, 1.4], [0.9, -5, 3], 0.8, 0.58), 0.4); return d * e;
}
const entreDedos = (y, z, p, e) => (y - p) / e < -4.2 && Math.abs(((z / e + 10.5) % 1) - 0.5) < 0.16;
// ---------- cabeça ----------
// rosto pintado bloco a bloco, como nos retratos em pontos da época: metade direita, do nariz para fora; linhas de cima para baixo
const ROSTOS = {
  hero: { y: 6.3, pele: 'pele', p: { b: [46, 20, 13], k: [34, 16, 13], w: [236, 226, 212, OLHO], i: [104, 70, 44, OLHO], p: [16, 9, 8, OLHO], s: [166, 112, 86], l: [164, 90, 74], L: [186, 108, 90], m: [104, 46, 38], n: [150, 96, 74] },
    m: ['....bbbbb.', '..bbbbbbbb', '..bbb.....', '..........', '...kkkkkkk', '...wwiiwk.', '...wipiw..', '....sssss.', '..........', '..........', '..........', '..........', '..........', 'nn........', '..........', '..........', '..........', 'llll......', 'mmmmmm....', 'LLLL......', '..........'] },
  vil: { y: 6.3, pele: 'peleV', p: { b: [26, 11, 11], k: [22, 9, 10], w: [230, 216, 200, OLHO], i: [78, 48, 32, OLHO], p: [12, 6, 6, OLHO], s: [160, 98, 72], l: [160, 86, 68], L: [190, 112, 88], m: [92, 38, 30], n: [150, 88, 62] },
    m: ['......bbbb', '...bbbbbbb', '.bbbbbbb..', '.bbbb.....', '...kkkkkkk', '...wwiiwk.', '...kipik..', '....sssss.', '..........', '..........', '..........', '..........', '..........', 'nn........', '..........', '..........', '..........', 'llll......', 'mmmmmm....', 'LLLL......', '..........'] },
  girl: { y: 6.0, pele: 'peleM', p: { k: [30, 12, 16], w: [246, 240, 232, OLHO], i: [84, 126, 86, OLHO], p: [12, 12, 12, OLHO], s: [196, 118, 116], l: [196, 18, 46], L: [220, 40, 70], m: [112, 8, 26], n: [196, 124, 114], c: [236, 156, 148] },
    m: ['..........', '..........', '....kkkkk.', '...kkkkkkk', '...wiiiwkk', '...wipiw.k', '....iii...', '....sss...', '.......ccc', '......cccc', '......cccc', '.......cc.', 'nn........', '..........', '..........', '.ll.......', 'llll......', 'mmmmm.....', 'LLL.......', '..........', '..........'] },
};
const FACE = { hero: [[-1.3, 1.4, 3.0, 0.6], [-0.4, 2.3, 3.6, 1.6], [1, 2.95, 3.72, 2.8], [2.6, 3.3, 3.62, 3.5], [4.4, 3.45, 3.45, 3.6], [6, 3.5, 3.7, 3.6], [8, 3.3, 3.2, 3.4]], girl: [[-1.1, 1.05, 2.9, 0.6], [-0.3, 1.85, 3.3, 1.5], [1.1, 2.65, 3.45, 2.6], [2.8, 3.15, 3.42, 3.3], [4.4, 3.3, 3.3, 3.4], [6, 3.3, 3.5, 3.4], [8, 3.1, 3, 3.2]] };
FACE.vil = [[-1.4, 1.7, 3.1, 0.6], [-0.5, 2.6, 3.7, 1.6], [1, 3.1, 3.75, 2.8], [2.6, 3.4, 3.65, 3.5], [4.4, 3.5, 3.45, 3.6], [6, 3.55, 3.75, 3.6], [8, 3.35, 3.2, 3.4]];
function cabecaForma(quem) {
  const F = FACE[quem], moca = quem === 'girl', nariz = moca ? 0.42 : 0.56;
  return (x, y, z) => {
    const ax = Math.abs(x); let d = smin(elip(x, y - 5.7, z + 0.6, 3.65, 4.2, 4.5), torno(x, y, z, F, 2.15), 0.9);
    d = smin(d, elip(ax - 2.25, y - 3.0, z - 2.3, 1.15, 1.0, 0.85), 1);                                    // maçãs do rosto
    d = smin(d, elip(x, y - 5.65, z - 3.15, 2.7, 0.55, moca ? 0.45 : 0.75), 0.5); d = smax(d, -elip(ax - 1.6, y - 4.75, z - 4.25, 1.2, 0.75, 0.72), 0.4);      // sobrancelha e órbita
    d = smin(d, cone(x, y, z, [0, 4.8, 3.4], [0, 2.7, moca ? 3.95 : 4.2], 0.34, nariz), 0.45); d = smin(d, elip(ax - 0.55, y - 2.5, z - 3.7, 0.42, 0.38, 0.45), 0.3);     // nariz
    d = smin(d, elip(x, y - 1.3, z - 3.62, moca ? 1.2 : 1.3, 0.3, 0.42), 0.2); d = smin(d, elip(x, y - 0.65, z - 3.6, 1, 0.34, 0.45), 0.2); d = smin(d, elip(x, y + 0.55, z - 3.0, 1.1, 0.75, 0.8), 0.6);    // boca e queixo
    d = Math.min(d, elip(ax - (moca ? 3.5 : 3.75), y - 3.9, z + 0.4, 0.45, 1.25, 0.85)); mtE = 0;
    // cabelo: um volume maior que o crânio, aparado pela linha do rosto
    let c, corte; if (quem === 'hero') {
      c = elip(x, y - 6.35, z + 0.95, 4.15, 4.45, 4.95) + 0.13 * Math.sin(x * 4.4 + Math.sin(z * 1.1) * 1.4) * suave(y, 5, 9); c = smin(c, elip(x - 0.5, y - 9.7, z - 2.1 - 0.12 * x, 2.9, 1.5, 2.5), 1.1);
      corte = z - curva([[0, -3.6], [1.2, -2.7], [2.6, -2.0], [3.1, 0.2], [3.6, 0.95], [5.4, 1.15], [6.6, 1.9], [7.7, 3.3], [8.4, 7], [12, 9]], y); if (y < 0.2) corte = 9;
    } else if (quem === 'vil') {
      const w = Math.sin(y * 1.5 + z * 0.8 + (x > 0 ? 1 : 0)) * 0.22; c = elip(x, y - 6.1, z + 0.9, 4.6 + w, 5.0, 5.35) + 0.2 * Math.sin((x - 0.8) * 2.6 + z * 0.9 + y * 0.5) + 0.35 * Math.exp(-Math.pow((x - 0.8) / 0.4, 2)) * (z > -2 ? 1 : 0); c = smin(c, elip(ax - 3.7, y - 2.7, z + 1.1, 1.25 + w, 3.6, 2.6), 0.9); c = smin(c, elip(x, y - 1.2, z + 4, 3.6, 3.9, 1.7), 1);
      corte = z - curva([[-2.4, -2.4], [-0.6, -0.2], [1.5, 0.9], [4, 1.5], [5.6, 1.7], [6.6, x > 0.8 ? 2.1 : 2.6], [7.5 + (x > 0.8 ? 0.5 : -0.35 * Math.sin(x * 1.1)), 3.1], [8.5 + (x > 0.8 ? 0.3 : 0), 5.4], [9.3, 9]], y); if (y < -2.4) corte = 9;
    } else {
      const g = clamp((4.6 - y) / 5.6, 0, 1), ab = 0.55 * g * g; c = torno(x, y, z + 0.65, [[-1.5, 3.9, 4.1, 4.0], [-0.9, 4.75, 4.5, 4.7], [1.5, 4.75, 4.5, 4.95], [4.5, 4.45, 4.7, 4.95], [7, 4.2, 4.6, 4.75], [9, 3.35, 3.7, 3.8], [10.3, 1.7, 2, 2], [10.7, 0.5, 0.6, 0.6]], 2.15) - ab * 0.4 + 0.07 * Math.sin(Math.atan2(x, z) * 30);
      const fr = 5.75 + 0.18 * Math.sin(x * 4.6); corte = y < fr && z > 0.7 ? 2.95 + 0.25 * clamp(2 - y, 0, 3) - ax : -1;      // a franja reta e as pontas que abraçam o rosto
      if (y < fr && z > 0.7 && z < 1.6) corte = Math.min(corte, z - 1.6);
    }
    c = Math.max(c, corte); if (c < d) { mtE = 1; d = c; } return d;
  };
}
function cabecaCor(quem) {
  const R = ROSTOS[quem], T = TONS[R.pele], C = TONS[quem === 'girl' ? 'cabeloM' : quem === 'vil' ? 'cabeloV' : 'cabelo'], j0 = Math.round(R.y / VC);
  return (m, x, y, z, N, a, i, j, k) => {
    if (m) { const l = quem === 'girl' ? Math.atan2(x, z + 0.6) * 7 : x * 2.2 + Math.sin(z) * 0.6, f = acaso3(Math.floor(l * 1.3), 3, quem === 'girl' ? 0 : Math.floor(z * 0.6)), br = quem === 'girl' ? Math.exp(-Math.pow((y - 7.6 - 0.5 * f) / 0.9, 2)) * 0.45 : 0.18 * N[1]; const c = tom(C, 0.2 + 0.34 * f + br + 0.3 * (a - 0.8), i, j, k); return [...c, FIO]; }
    if (z > 1.6 && N[2] > -0.2) { const l = R.m[j0 - j], c = l && l[Math.abs(i)]; if (c && c !== '.') { const q = R.p[c]; return q.length > 3 ? q : [...q, c === 'l' || c === 'L' ? BRILHO : PELE]; } }
    let t = luzTom(N, a) + 0.12 + 0.05 * (mancha(x * 1.5, y * 1.5, z * 1.5) - 0.5); if (quem !== 'girl' && y < 1.9 && z > -1) t -= 0.09;        // barba feita
    return [...tom(T, t, i, j, k), PELE];
  };
}
const fazCabeca = quem => esculpir({ v: VC, cx: [-5.8, -2.6, -6.8, 5.8, 12.2, 6], forma: cabecaForma(quem), cor: cabecaCor(quem) });

// ---------- herói: camiseta amarela, calça verde larga, tênis vermelho de bico branco ----------
function fazHeroi() {
  const D = CORPO3.hero, S = TONS, dobras = (x, y, z) => 0.42 * Math.sin(y * 1.25 + 1.6 * Math.sin(x * 0.42 + z * 0.2)) * suave(-y, -14, -8) + 0.3 * Math.sin((Math.abs(x) * 0.9 - y * 0.6) * 1.05 + z * 0.25) * suave(y, 9, 14) * suave(-y, -24, -20);
  const CAM3 = [[6.9, 7.3, 4.5, 4.3], [8.2, 8.1, 5.2, 4.8], [11, 8.3, 5.2, 4.7], [14, 8.5, 5.1, 4.8], [18, 9.2, 5.35, 5.2], [21, 10.2, 4.9, 5.3], [23, 10.0, 4.2, 4.9], [24.6, 8.0, 3.4, 4.2], [25.8, 5.2, 2.9, 3.6], [26.9, 3.3, 2.5, 3.1]], CAL = [[-6.4, 2.4, 2.2, 2.6], [-4, 7.4, 4.0, 5.0], [0, 8.8, 4.7, 5.8], [4, 8.3, 4.6, 5.2], [8.4, 7.5, 4.5, 4.5]];
  const tronco = esculpir({ v: VA, cx: [-10.5, -6.6, -7, 10.5, 32, 7], forma(x, y, z) {
    const cam = smin(torno(x, y, z, CAM3, 2.4), elip(Math.abs(x) - 4.3, y - 18.6, z - 3.7, 3.7, 2.7, 1.75), 1.6) + dobras(x, y, z), cal = torno(x, y, z, CAL, 2.4) + 0.12 * Math.sin(Math.abs(x) * 1.6 + y * 0.8), r = Math.hypot(x, z + 0.5), gola = Math.hypot(r - 3.25, (y - 25.9 + 0.3 * z) * 0.9) - 0.62, pes = cone(x, y, z, [0, 23, -0.8], [0, 32, -0.1], 2.85, 2.7);
    let d = cal; mtE = 1; if (cam < d && !(y > 24.6 - 0.3 * z && r < 3)) { d = cam; mtE = 0; } if (gola < d) { d = gola; mtE = 3; } if (pes < d) { d = pes; mtE = 2; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) {
    const g = mancha(x * 0.5, y * 0.5, z * 0.5) - 0.5; if (m === 2) return [...tom(S.pele, luzTom(N, a) - 0.02, i, j, k), PELE]; if (m === 1) return [...tom(S.calca, luzTom(N, a) + 0.02 + 0.2 * g - (y > 6.6 ? 0.14 : 0), i, j, k), TECIDO];
    return [...tom(S.camisa, luzTom(N, a) + 0.08 + 0.16 * g - (m === 3 ? 0.16 : 0) - suave(-y, -13, -7) * 0.12, i, j, k), TECIDO];
  } });
  const p = -D.br - D.an, BR = [[p - 0.4, 1.3, 1.75, 1.75], [p + 3, 1.65, 1.95, 1.95], [p + 7.6, 2.3, 2.4, 2.5], [p + 10.6, 2.25, 2.2, 2.5], [-9, 2.2, 2.45, 2.2], [-6, 2.35, 2.7, 2.35], [-1, 2.5, 2.8, 2.7]], MG = [[-8.1, 3.25, 3.7, 3.5], [-6, 3.2, 3.65, 3.5], [-2, 3.2, 3.6, 3.6], [0.4, 2.9, 3.3, 3.4], [1.8, 1.9, 2.4, 2.4], [2.5, 0.8, 1, 1]];
  const braco = esculpir({ v: 0.5, cx: [-5, p - 10, -5, 5, 4, 5], forma(x, y, z) {
    let d = Math.min(torno(x, y, z, BR, 2.1), maoForma(x, y, z, p, 0.92)); mtE = 1; const mg = torno(x + 0.2, y, z, MG, 2.2) + 0.26 * Math.sin(y * 1.2 + z * 0.8 + x * 0.5) - (y < -7.2 ? 0.25 : 0); if (mg < d) { d = mg; mtE = 0; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) {
    if (!m) return [...tom(S.camisa, luzTom(N, a) + 0.08 + 0.16 * (mancha(x * 0.6, y * 0.6, z * 0.6) - 0.5) - (y < -7.4 ? 0.14 : 0), i, j, k), TECIDO]; const e = y < p && entreDedos(y, z, p, 0.92) ? 0.22 : 0; return [...tom(S.pele, luzTom(N, a) + 0.04 - e + 0.08 * (mancha(x, y, z) - 0.5), i, j, k), PELE];
  } });
  const t = -D.cx - D.cn, PR = [[t - 1.3, 3.7, 4.7, 4.2], [t + 1.5, 3.6, 4.3, 4.2], [t + 7, 3.55, 3.9, 4.4], [t + 13, 3.65, 3.9, 4.7], [-D.cx, 3.8, 4.3, 4.1], [-14, 4.3, 4.7, 4.5], [-7, 4.8, 5.1, 5.1], [-2, 4.75, 4.85, 5.3], [1.2, 3.7, 3.6, 4.4], [3.4, 1.8, 1.8, 2.2]], ch = t - D.pe;
  const perna = esculpir({ v: VA, cx: [-6, ch - 0.2, -6.5, 6, 5, 10.2], forma(x, y, z) {
    let d = torno(x, y, z, PR, 2.2) + 0.3 * Math.sin(y * 1.55 + z * 0.55 + Math.sin(x)) * Math.exp(-Math.pow((y + D.cx) / 5, 2)) + 0.34 * Math.sin(y * 2.3 + z * 0.5 + x * 0.35) * suave(-y, D.cx + 11, -t) + 0.14 * Math.sin(Math.atan2(x, z) * 5 + y * 0.12) - (z > 0 ? 0.3 * Math.exp(-x * x * 2) : 0); mtE = 0;
    const tn = tenis(x, y - ch, z, 1); if (tn < d) { d = tn; mtE = 1; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) {
    if (m) { const h = y - ch; if (h < 1.25 || z > 6.1 && h < 3) return [...tom(h > 0.5 && h < 0.95 && z < 6.1 ? S.verm : S.branco, luzTom(N, a) + 0.2, i, j, k), BRILHO]; if (N[1] > 0.3 && Math.abs(x) < 1 && z > 1.6) return [...tom(S.branco, 0.7 - (j + k) % 2 * 0.35, i, j, k), TECIDO]; return [...tom(S.verm, luzTom(N, a) + 0.15, i, j, k), TECIDO]; }
    return [...tom(S.calca, luzTom(N, a) + 0.04 + 0.22 * (mancha(x * 0.5, y * 0.35, z * 0.5) - 0.5) + (z > 0 && Math.abs(x) < 0.5 ? 0.08 : 0), i, j, k), TECIDO];
  } });
  return { tronco, braco, perna, cabeca: fazCabeca('hero') };
}
// tênis e bota: sola, bico e peito do pé; y conta do chão
function tenis(x, y, z, e) {
  const w = curva([[-3.4, 1.5], [-1.5, 2.0], [2, 1.95], [5.5, 2.35], [8, 1.9], [9.4, 0.7]], z), sola = Math.max(Math.abs(x) - w - 0.15, y - 1.25, -y - 0.1, z - 9.3, -z - 3.4), cano = curva([[-3.2, 4.6], [0, 5.2], [2.4, 4.3], [5, 3.1], [7.6, 2.4], [9.2, 1.3]], z); return Math.min(sola, Math.max(elip(x, y - 0.6, z - 2.9, w * 1.1, cano - 0.4, 6.3), -y, z - 9.1, -z - 3.2));
}

// ---------- vilão: sem camisa, forte, faixa preta, calça escura e justa ----------
function fazVilao() {
  const D = CORPO3.vil, S = TONS, TR = [[6.4, 7.5, 4.3, 4.2], [9, 7.7, 4.5, 4.3], [13, 8.9, 5.0, 4.9], [17.5, 10.2, 5.4, 5.6], [21, 10.3, 4.7, 5.6], [23.6, 7.6, 3.7, 4.8], [25.4, 4.6, 3, 3.7], [27, 3.2, 2.6, 3]], CAL = [[-6.4, 2.4, 2.2, 2.6], [-4, 7.1, 3.9, 4.8], [0, 8.4, 4.5, 5.5], [4, 7.9, 4.5, 5], [7, 7.5, 4.4, 4.4]];
  const tronco = esculpir({ v: VA, cx: [-12, -6.6, -7.5, 12, 31.6, 7.5], forma(x, y, z) {
    const ax = Math.abs(x); let c = torno(x, y, z, TR, 2.25); c = smin(c, elip(ax - 4.3, y - 19.4, z - 4.0, 4.1, 2.75, 1.85), 0.9); c = smin(c, elip(ax - 7.9, y - 16.2, z + 1.6, 2.5, 5.6, 3.6), 1.6); c = smin(c, cone(ax, y, z, [2.2, 26.6, -1.4], [9.6, 23.2, -1], 1.9, 2.1), 1.4);
    if (z > 0 && y > 7 && y < 16.5) { const fy = (((y - 7.4) / 2.9) % 1) - 0.5; c -= 0.34 * Math.exp(-Math.pow((ax - 1.75) / 1.25, 2)) * (1 - 4 * fy * fy); c += 0.32 * Math.exp(-x * x * 3); c += 0.25 * Math.exp(-Math.pow((ax - 3.9) / 0.6, 2)); } if (z > 0 && y > 16 && y < 22.4) c += 0.4 * Math.exp(-x * x * 2.2); if (z < 0) c += 0.45 * Math.exp(-x * x * 1.6) * suave(y, 5, 9);
    c = smin(c, cone(ax, y, z, [1, 24.4, 2.4], [8.2, 24.2, 1.2], 0.55, 0.5), 0.6); c = smin(c, cone(x, y, z, [0, 23, -0.8], [0, 31, -0.1], 3.15, 2.95), 0.9);
    let d = c; mtE = 0; const cal = torno(x, y, z, CAL, 2.35), f = torno(x, y, z, [[6.3, 7.8, 4.7, 4.6], [9, 7.95, 4.8, 4.6]], 2.3) + 0.1 * Math.sin(y * 4.5 + x * 0.4); if (cal < d) { d = cal; mtE = 1; } if (f < d) { d = f; mtE = 2; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) {
    if (m === 1) return [...tom(S.calcaV, luzTom(N, a) - 0.05 + 0.25 * (mancha(x * 0.5, y * 0.4, z * 0.5) - 0.5), i, j, k), TECIDO]; if (m === 2) return [...tom(S.bota, luzTom(N, a) - 0.12, i, j, k), COURO];
    const ax = Math.abs(x); let t = luzTom(N, a) + 0.06 + 0.1 * (mancha(x * 0.6, y * 0.6, z * 0.6) - 0.5); if (z > 0) { if (Math.hypot(ax - 5.2, y - 18.4) < 0.72) t -= 0.3; if (Math.hypot(x, y - 10.4) < 0.7) t -= 0.35; if (y > 16.2 && y < 17.2 && ax < 7.4) t -= 0.13; } return [...tom(S.peleV, t, i, j, k), PELE];
  } });
  const p = -D.br - D.an, BR = [[p - 0.4, 1.5, 2.0, 2.0], [p + 3, 1.95, 2.3, 2.2], [p + 7.6, 2.95, 3.0, 2.9], [p + 10.4, 2.7, 2.6, 2.7], [-10, 2.7, 2.8, 2.7], [-6.4, 3.1, 3.5, 3.1], [-2.5, 3.2, 3.4, 3.3], [0, 3.2, 3.3, 3.3]];
  const braco = esculpir({ v: 0.5, cx: [-6, p - 10, -5.5, 5, 4.6, 5.5], forma(x, y, z) { let d = torno(x, y, z, BR, 2.05); d = smin(d, elip(x + 0.6, y + 1.3, z, 3.7, 4.4, 4.0), 1.1); d = smin(d, elip(x, y + 6.6, z - 1.5, 2.3, 3.4, 2.3), 0.7); d = smin(d, elip(x, y + 6.2, z + 1.5, 2.2, 3.8, 2.0), 0.7); return Math.min(d, maoForma(x, y, z, p, 1.0)); },
    cor(m, x, y, z, N, a, i, j, k) { const e = y < p && entreDedos(y, z, p, 1.0) ? 0.22 : 0; return [...tom(S.peleV, luzTom(N, a) + 0.06 - e + 0.1 * (mancha(x * 0.8, y * 0.8, z * 0.8) - 0.5), i, j, k), PELE]; } });
  const t = -D.cx - D.cn, ch = t - D.pe, PR = [[t - 0.5, 2.6, 3.0, 3.0], [t + 3, 2.7, 3.0, 3.1], [t + 8, 3.2, 3.3, 4.0], [t + 13, 3.4, 3.4, 4.5], [-D.cx, 3.4, 4.0, 3.6], [-14, 4.0, 4.6, 4.2], [-7, 4.7, 5.1, 5.0], [-2, 4.6, 4.7, 5.2], [1.2, 3.6, 3.5, 4.3], [3.4, 1.8, 1.8, 2.2]];
  const perna = esculpir({ v: VA, cx: [-6, ch - 0.2, -6.5, 6, 5, 10.2], forma(x, y, z) {
    let d = torno(x, y, z, PR, 2.15) + 0.24 * Math.sin(y * 1.7 + z * 0.6 + Math.sin(x)) * Math.exp(-Math.pow((y + D.cx) / 4, 2)) + 0.12 * Math.sin(Math.atan2(x, z) * 4 + y * 0.16) + 0.2 * Math.sin(y * 2 + z * 0.5) * suave(-y, D.cx + 13, -t); mtE = 0; const b = Math.min(tenis(x * 1.06, y - ch, z, 1), torno(x, y, z, [[t - 2.4, 2.4, 2.9, 2.8], [t + 1.8, 2.75, 3.1, 3.1]], 2.1)); if (b < d) { d = b; mtE = 1; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) {
    if (m) return [...tom(S.bota, luzTom(N, a) + (y - ch < 1 ? -0.2 : 0.05), i, j, k), COURO]; return [...tom(S.calcaV, luzTom(N, a) - 0.02 + 0.3 * (mancha(x * 0.5, y * 0.3, z * 0.5) - 0.5) + (z > 0 ? 0.14 * Math.exp(-x * x) : 0), i, j, k), TECIDO];
  } });
  return { tronco, braco, perna, cabeca: fazCabeca('vil') };
}

// ---------- moça: vestido rosa de alça com saia rodada, sapato rosa, cabelo chanel de franja ----------
function fazMoca() {
  const D = CORPO3.girl, S = TONS, TR = [[-5.4, 2, 2, 2.4], [-3, 6.0, 3.5, 4.3], [0, 7.2, 3.9, 4.9], [4, 6.3, 3.7, 4.0], [7.6, 5.1, 3.3, 3.2], [11, 5.4, 3.5, 3.4], [15, 6.3, 3.6, 3.7], [18.4, 6.7, 3.2, 3.6], [20.6, 5.8, 2.6, 3.1], [22.2, 3.4, 2.1, 2.6], [23.6, 2.3, 1.9, 2.1]];
  const veste = (x, y, z) => { const ax = Math.abs(x); return y < (z > 0 ? 17 + 0.055 * x * x : 16.6 + 0.03 * x * x) || Math.abs(ax - 3.9) < 0.85 && y > 14 && y < 22.6; };
  const tronco = esculpir({ v: 0.54, cx: [-8.4, -5.8, -6, 8.4, 28.4, 6.4], forma(x, y, z) {
    const ax = Math.abs(x); let d = smin(torno(x, y, z, TR, 2.2), elip(ax - 2.7, y - 15, z - 2.7, 2.5, 2.3, 1.75), 1.3); d = smin(d, cone(x, y, z, [0, 20.5, -0.7], [0, 27.8, -0.2], 2.0, 1.85), 0.9); d = smin(d, cone(ax, y, z, [0.8, 21.3, 1.7], [5.8, 20.9, 0.7], 0.36, 0.34), 0.4); mtE = 0; if (veste(x, y, z)) { mtE = 1; d -= 0.4 - 0.1 * Math.sin(ax * 1.7 + y * 0.9) * suave(-y, -13, -8); } return d;
  }, cor(m, x, y, z, N, a, i, j, k) { if (m) return [...tom(S.vestido, luzTom(N, a) + 0.06 + 0.14 * (mancha(x * 0.6, y * 0.6, z * 0.6) - 0.5), i, j, k), TECIDO]; return [...tom(S.peleM, luzTom(N, a) + 0.06, i, j, k), PELE]; } });
  const p = -D.br - D.an, BR = [[p - 0.4, 0.95, 1.25, 1.25], [p + 3, 1.15, 1.35, 1.35], [p + 6.6, 1.55, 1.65, 1.7], [p + 9, 1.5, 1.5, 1.7], [-7, 1.6, 1.8, 1.7], [-2, 1.95, 2.1, 2.05], [0.6, 1.8, 1.9, 1.9], [1.7, 0.9, 1, 1]];
  const braco = esculpir({ v: 0.45, cx: [-3.4, p - 8.4, -3.6, 3.4, 2.6, 3.6], forma: (x, y, z) => Math.min(smin(torno(x, y, z, BR, 2.05), elip(x + 0.1, y + 0.6, z, 2.15, 2.7, 2.25), 0.7), maoForma(x, y, z, p, 0.76)), cor(m, x, y, z, N, a, i, j, k) { const e = y < p && entreDedos(y, z, p, 0.76) ? 0.16 : 0, u = y < p - 5.4 && Math.abs(y - p + 6.2) < 0.5 ? 1 : 0; return [...(u && !e ? S.verm[3] : tom(S.peleM, luzTom(N, a) + 0.1 - e, i, j, k)), PELE]; } });
  const t = -D.cx - D.cn, ch = t - D.pe, PR = [[t - 0.6, 1.25, 1.5, 1.5], [t + 2.4, 1.35, 1.5, 1.6], [t + 8, 1.95, 2.0, 2.5], [t + 12, 2.2, 2.2, 2.9], [t + 16, 2.05, 2.3, 2.2], [-D.cx, 2.15, 2.6, 2.1], [-14, 2.6, 2.9, 2.7], [-7, 3.3, 3.5, 3.5], [-1, 3.6, 3.7, 4.0], [2, 2.8, 2.9, 3.2], [3.4, 1.2, 1.3, 1.4]];
  const perna = esculpir({ v: 0.54, cx: [-4.4, ch - 0.2, -5, 4.4, 3.8, 8], forma(x, y, z) {
    let d = torno(x, y, z, PR, 2.05); mtE = 0; const h = y - ch, w = curva([[-2.6, 1.1], [0, 1.35], [3, 1.6], [5.4, 1.55], [7.4, 0.5]], z), alto = curva([[-2.6, 3.4], [-1, 2.9], [1.4, 1.9], [4, 1.9], [6, 1.5], [7.4, 0.7]], z); const pe = Math.max(elip(x, h - 0.9, z - 2.3, w * 1.12, Math.max(0.6, alto + 0.7), 5.1), -h + 0.1); if (pe < d) { d = pe; mtE = 2; }
    const sap = Math.max(Math.abs(x) - w - 0.2, h - (z > 3.4 ? alto + 0.2 : z < -0.6 ? 3 : 1.3), -h, z - 7.4, -z - 2.7); if (sap < d) { d = sap; mtE = 1; } return d;
  }, cor(m, x, y, z, N, a, i, j, k) { if (m === 1) return [...tom(S.sapato, luzTom(N, a) + 0.1 - (y - ch < 0.6 ? 0.3 : 0), i, j, k), BRILHO]; return [...tom(S.peleM, luzTom(N, a) + 0.08 + 0.05 * (mancha(x, y * 0.7, z) - 0.5), i, j, k), PELE]; } });
  // a saia é uma casca pregueada, presa na cintura
  const SA = [[-8.6, 12.4, 11.4, 11.6], [-5, 11.4, 10.3, 10.6], [0, 9.5, 8.2, 8.8], [4, 7.5, 5.9, 6.4], [6.6, 5.9, 4.2, 4.3], [8.4, 5.4, 3.7, 3.6]], prega = (x, y, z) => Math.sin(Math.atan2(x, z) * 11 + 0.7 * Math.sin(y * 0.4)) * suave(-y, -7, 8);
  const saia = esculpir({ v: 0.54, cx: [-14, -9.8, -14, 14, 9, 14], forma(x, y, z) { const q = prega(x, y, z), b = -8.4 + 0.45 * q; if (y < b - 1.5 || y > 8.6) return 5; return Math.max(Math.abs(torno(x, clamp(y, -8.6, 8.4), z, SA, 2) - 0.75 * q) - 0.8, b - y, y - 8.4); },
    cor(m, x, y, z, N, a, i, j, k) { const fora = N[0] * x + N[2] * z > 0; return [...tom(S.vestido, (fora ? luzTom(N, a) + 0.05 + 0.16 * prega(x, y, z) : 0.12) + 0.1 * (mancha(x * 0.4, y * 0.4, z * 0.4) - 0.5) + (y < -7.4 ? 0.08 : 0), i, j, k), TECIDO]; } });
  return { tronco, braco, perna, saia, cabeca: fazCabeca('girl') };
}
const bonecos3 = {};
async function montarCorpos() {
  montarCorpoProg(); const respira = () => new Promise(r => setTimeout(r));       // sem travar a página
  // cada boneco tem um irmão de blocos com o dobro do lado (`sombra`): faz a sombra e, nas máquinas mais lentas, também o corpo
  for (const [q, f] of [['hero', fazHeroi], ['vil', fazVilao], ['girl', fazMoca]]) { bonecos3[q] = f(); await respira(); GROSSO = 2; bonecos3[q].sombra = f(); GROSSO = 1; await respira(); }
}
