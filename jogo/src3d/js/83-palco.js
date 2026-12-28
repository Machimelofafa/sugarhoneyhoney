// ===================================================================
// O palco da abertura, modelado: cada peça do quadro geral (referencia/fase_visao_geral.png) no lugar, no tamanho e na cor dela.
// Alturas dos pisos: o píer é o zero. As coordenadas X, Y são px do quadro geral; x, y, z, unidades do palco.
// ===================================================================
const PIER = 0, FOSSO3 = -0.416, MEIO = 2.86, TETO = 5.6, RIO_ALTO = 2.42, RIO_BAIXO = -0.95;
const ZPAREDE = -2.5, ZCORTINA = -5.9, ZTETO = -8.5, ZMEIO = -3.9;                 // parede de pedra; cortina; por onde se anda no alto e no meio
const colX = (c, z) => xDe(c * OVX, z);                                                 // coluna da fase → x do palco
const COR3 = { piso: '#2c2b3c', pisoEsc: '#1b1a28', tapete: '#55576e', aba: '#b9b6c2', teto: '#3a2a40', cortina: '#2c0d45', pedra: '#093236', limo: '#0d3f3d', indigo: '#25254f', pier: '#3d3e5c', degrau: '#a3a0ab', preto: '#0b0a10', vermelho: '#c8000e', seta: '#efe98a', cano: '#c3c0cc', roxo: '#35124a' };
const palco = { fixo: null, setas: [], movel: {} };
let seta3 = null;

// ---------- placar de setas: caixa preta, tubo vermelho em volta, setas acesas que correm pelo trilho ----------
// O placar vive num plano: base = origem, es (sentido do trilho), et (para cima no placar), en (para quem olha); `linha` é o trilho nesse plano
function placar(m, { o, es, et, linha, larg, passo, vel, prof = 0.16, nome }) {
  const en = V.cruz(es, et), leva = (s, t, h) => V.soma(o, V.soma(V.soma(V.vezes(es, s), V.vezes(et, t)), V.vezes(en, h))), n = linha.length;
  const lado = d => linha.map((p, i) => {
    const a = i ? V.norma([p[0] - linha[i - 1][0], p[1] - linha[i - 1][1], 0]) : null, b = i + 1 < n ? V.norma([linha[i + 1][0] - p[0], linha[i + 1][1] - p[1], 0]) : null, u = a || b, v = b || a, mm = [-u[1] - v[1], u[0] + v[0]], k = 2 / (mm[0] ** 2 + mm[1] ** 2);
    const e = i === 0 ? -1 : i === n - 1 ? 1 : 0; return [p[0] + mm[0] * k * d + u[0] * e * 0.08, p[1] + mm[1] * k * d + u[1] * e * 0.08];
  });
  const h = larg / 2, fora = lado(-h - 0.05).concat(lado(h + 0.05).reverse()), dentro = lado(-h + 0.03).concat(lado(h - 0.03).reverse());
  m.pinta(MAT.laca, COR3.preto).placa(fora, -prof, 0, leva, [[0, -0.03], [0.03, 0]]);
  m.pinta(MAT.laca, '#1b190a').placa(dentro, 0, 0.012, leva, [[0, 0.01], [0.01, 0.012]]);
  // a trama do fundo: ripas finas, como as listras amareladas dos placares do vídeo
  let total = 0; const trechos = []; for (let i = 0; i + 1 < n; i++) { const d = [linha[i + 1][0] - linha[i][0], linha[i + 1][1] - linha[i][1]], l = Math.hypot(...d); trechos.push({ p: linha[i], d: [d[0] / l, d[1] / l], l, de: total }); total += l; }
  m.pinta(MAT.laca, '#4b4616'); for (const t of trechos) for (let s = 0.06; s < t.l - 0.04; s += 0.085) {
    const c = [t.p[0] + t.d[0] * s, t.p[1] + t.d[1] * s], nn = [-t.d[1], t.d[0]], w = 0.014, k = h - 0.06, q = (a, b) => [c[0] + t.d[0] * a + nn[0] * b, c[1] + t.d[1] * a + nn[1] * b];
    m.quad(leva(...q(-w, -k), 0.026), leva(...q(w, -k), 0.026), leva(...q(w, k), 0.026), leva(...q(-w, k), 0.026), en);
  }
  const anel = r => { const f = lado(-h - r).concat(lado(h + r).reverse()); const c = f.map(p => leva(p[0], p[1], 0.02)); return [V.mix(c[0], c[c.length - 1], 0.5), ...c, V.mix(c[0], c[c.length - 1], 0.5)]; };
  m.pinta(MAT.luz, '#ff1408', 34).cano(anel(0.015), 0.03, 10, 0.08); m.pinta(MAT.luz, '#2a18ff', 9).cano(anel(-0.055), 0.014, 6, 0.06);
  palco.setas.push({ nome, leva, trechos, total, passo, vel, es, et, en, larg });
}
function moveSetas(t, passada) {
  for (const p of palco.setas) {
    const n = Math.ceil(p.total / p.passo) + 1, anda = ((t * p.vel) % 1 + 1) % 1;
    for (let k = -1; k < n; k++) {
      const s = (k + anda) * p.passo; if (s < 0.02 || s > p.total - 0.02) continue; const q = p.trechos.find(q => s <= q.de + q.l) || p.trechos[p.trechos.length - 1], a = s - q.de;
      let d = q.d; for (const o of p.trechos) if (o !== q) { const perto = o.de > q.de ? q.l - a : a; if (perto < 0.3) { const w = (0.3 - perto) / 0.6; d = [mix(q.d[0], o.d[0], w), mix(q.d[1], o.d[1], w)]; const l = Math.hypot(...d); d = [d[0] / l, d[1] / l]; } }
      const c = p.leva(q.p[0] + q.d[0] * a, q.p[1] + q.d[1] * a, 0.03), e = clamp(Math.min(s, p.total - s) / 0.3, 0.05, 1), x = V.soma(V.vezes(p.es, d[0]), V.vezes(p.et, d[1])), y = V.soma(V.vezes(p.es, -d[1]), V.vezes(p.et, d[0])), g = p.larg / 0.62;
      desenhaMalha(seta3, new Float32Array([x[0] * g * e, x[1] * g * e, x[2] * g * e, 0, y[0] * g * e, y[1] * g * e, y[2] * g * e, 0, p.en[0], p.en[1], p.en[2], 0, c[0], c[1], c[2], 1]), passada, null, 0.75 + 0.35 * e);
    }
  }
}

// ---------- pedras: um polígono de Voronoi em volta de cada centro, com os cantos gastos ----------
function voronoi(centros, caixa, folga) {
  return centros.map(([x, y], i) => {
    let p = [[caixa[0], caixa[1]], [caixa[2], caixa[1]], [caixa[2], caixa[3]], [caixa[0], caixa[3]]];
    centros.forEach(([a, b], j) => {
      if (i === j || !p.length) return; const nx = a - x, ny = b - y, l = Math.hypot(nx, ny), d = (nx * (a + x) + ny * (b + y)) / 2 - folga * l, r = [];
      for (let k = 0; k < p.length; k++) { const u = p[k], v = p[(k + 1) % p.length], du = u[0] * nx + u[1] * ny - d, dv = v[0] * nx + v[1] * ny - d; if (du <= 0) r.push(u); if (du * dv < 0) { const t = du / (du - dv); r.push([mix(u[0], v[0], t), mix(u[1], v[1], t)]); } } p = r;
    }); return p;
  });
}
const gasta = (p, n) => { for (let k = 0; k < n; k++) { const r = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; r.push([mix(a[0], b[0], 0.16), mix(a[1], b[1], 0.16)], [mix(a[0], b[0], 0.84), mix(a[1], b[1], 0.84)]); }); p = r; } return p; };
function muro(m, centros, caixa, leva, rnd, alto = 0.17) {
  for (const p of voronoi(centros, caixa, 0.022)) { if (p.length < 3 || Math.abs(area2(p)) < 0.03) continue; const h = alto * (0.7 + rnd() * 0.6); m.pinta(MAT.pedra, V.mix(rgb(COR3.pedra), rgb(rnd() < 0.3 ? COR3.limo : '#082a2a'), rnd() * 0.7), 40 + rnd() * 215); m.placa(gasta(gasta(p, 1), 1), -0.03, h, leva, [[0, h * 0.45], [0.02, h * 0.78], [0.055, h * 0.95], [0.12, h]]); }
}

// ---------- a cortina: um pano pendurado na beira do teto, com pregas que abrem para baixo ----------
// planta = linha de pontos [x, z, quanto a barra abre para fora]
function cortina(m, planta, y0, y1, rnd, pregas = 3.1, vira) {
  const seg = []; let tot = 0; for (let i = 0; i + 1 < planta.length; i++) { const l = Math.hypot(planta[i + 1][0] - planta[i][0], planta[i + 1][1] - planta[i][1]); seg.push([tot, l, i]); tot += l; } const f1 = rnd() * 9, f2 = rnd() * 9;
  m.pinta(MAT.pano, COR3.cortina).folha(Math.round(tot * 26), 22, (u, v) => {
    const s = u * tot, q = seg.find(q => s <= q[0] + q[1] + 1e-6) || seg[seg.length - 1], a = planta[q[2]], b = planta[q[2] + 1], t = (s - q[0]) / q[1], d = V.norma([b[0] - a[0], 0, b[1] - a[1]]), n = [-d[2], 0, d[0]], k = v * v * (3 - 2 * v);
    const p = Math.sin(s * pregas * 2 + f1 + Math.sin(s * 1.3 + f2) * 1.6), p2 = Math.sin(s * pregas * 5.1 + f2), fora = (0.05 + 0.15 * k) * p + (0.015 + 0.03 * v) * p2 + mix(a[2], b[2], t) * k + 0.02 * Math.sin(v * 9 + s * 2), barra = v > 0.97 ? 0.05 * Math.sin(s * 11 + f1) * Math.sin(s * 3.7) : 0;
    return [mix(a[0], b[0], t) + n[0] * fora, mix(y1, y0, v) + 0.05 + barra, mix(a[1], b[1], t) + n[2] * fora];
  }, vira);
}
// beira do teto: a barra irregular de tecido que cai por cima da cortina
function sanefa(m, planta, y, rnd) {
  m.pinta(MAT.pano, '#2a1034'); let tot = 0; const pts = [planta[0]]; for (let i = 0; i + 1 < planta.length; i++) { const a = planta[i], b = planta[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l * 9)); for (let k = 1; k <= n; k++) pts.push([mix(a[0], b[0], k / n), mix(a[1], b[1], k / n)]); tot += l; }
  const cai = pts.map(() => 0.1 + rnd() * 0.17); m.folha(pts.length - 1, 5, (u, v) => { const i = Math.round(u * (pts.length - 1)), a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = V.norma([b[0] - a[0], 0, b[1] - a[1]]), f = 0.09 + 0.05 * Math.sin(v * 3.1) + 0.02 * Math.sin(i * 1.3); return [pts[i][0] - d[2] * f, y - v * cai[i], pts[i][1] + d[0] * f]; });
}

// ---------- montagem ----------
const VAO_X = [colX(35, ZTETO), colX(51, ZTETO)], ALC_X = [colX(106, ZTETO), colX(119, ZTETO)], ALC_Z = [-9.5, -7.5];
const ZPATAMAR = -2.9, PATAMAR = 1.985, LIFT_X = [colX(0.4, ZPATAMAR), colX(18.6, ZPATAMAR)];
const jagged = (x, z0, z1, rnd, amp = 0.16) => { const r = [], n = 14; for (let i = 0; i <= n; i++) r.push([x + (i % 2 ? 1 : -1) * amp * (0.4 + rnd() * 0.6), mix(z0, z1, i / n)]); return r; };
let BEIRA_E = null, BEIRA_D = null;
function montarPalco() {
  const m = new Malha(), rnd = sorteio(1992), k3 = Math.max;
  { const a = new Malha().pinta(MAT.luz, COR3.seta, 26); a.placa([[-0.3, 0], [0.26, -0.165], [0.3, -0.12], [0.3, 0.12], [0.26, 0.165]].map(p => [-p[0], p[1]]), 0, 0.075, (u, v, h) => [u, v, h], [[0, 0.05], [0.03, 0.075]]); seta3 = a.pronta(); }

  // ----- parede de pedra atrás do fosso -----
  const PX0 = -4.5, PX1 = xDe(1060, ZPAREDE), face = (x, y, h) => [x, y, ZPAREDE + h];
  const centros = [[250, 605], [345, 605], [450, 608], [560, 604], [668, 607], [775, 600], [860, 655], [955, 606], [270, 662], [360, 665], [470, 668], [590, 662], [700, 670], [790, 655], [490, 745], [620, 745], [725, 765], [812, 725], [905, 758], [385, 745], [385, 812], [465, 828], [600, 835], [730, 828], [815, 826], [892, 832], [950, 825], [985, 700], [965, 760], [420, 890], [540, 893], [650, 896], [760, 885], [860, 890], [960, 890], [300, 740], [310, 810], [330, 880]]
    .map(([x, y]) => { const p = noPalco(x * 1.0353, y * 1.1113, ZPAREDE); return [p[0], p[1]]; });
  m.pinta(MAT.terra, '#04100f').caixa(PX0, -1.4, ZPAREDE - 0.6, PX1, MEIO - 0.06, ZPAREDE, 0.01);
  muro(m, centros, [PX0 + 0.02, FOSSO3 - 0.1, PX1 - 0.32, MEIO - 0.34], face, rnd);
  for (let x = PX0; x < PX1 - 0.1;) { const l = 0.7 + rnd() * 0.5, f = Math.min(x + l, PX1); m.pinta(MAT.pedra, rnd() < 0.5 ? '#17564f' : '#154c52', rnd() * 255); m.caixa(x + 0.02, MEIO - 0.32, ZPAREDE - 0.5, f - 0.02, MEIO - 0.02, ZPAREDE + 0.2 + rnd() * 0.05, 0.05); x = f; }      // cimalha
  for (let y = -0.5; y < MEIO - 0.4;) { const l = 0.5 + rnd() * 0.45, f = Math.min(y + l, MEIO - 0.34); m.pinta(MAT.pedra, '#124f48', rnd() * 255).caixa(PX1 - 0.3, y + 0.02, ZPAREDE - 1.2, PX1 + 0.04, f - 0.02, ZPAREDE + 0.2 + rnd() * 0.05, 0.06); y = f; }      // quina da direita
  { const c = []; for (let i = 0; i < 22; i++) c.push([ZPAREDE - 1.7 + rnd() * 1.75, -1.3 + rnd() * 4]); m.pinta(MAT.terra, '#04100f'); }

  // ----- piso do meio: placas de concreto, tapete de luta, beiradas -----
  const bx = xDe(752, ZPAREDE), bx2 = xDe(806, ZCORTINA) + 0.35, P0 = LIFT_X[0] - 0.04, L1 = LIFT_X[1] + 0.04;
  m.pinta(MAT.piso, COR3.piso);
  m.piso([[PX0, ZPAREDE - 0.02], [bx, ZPAREDE - 0.02], [bx + 0.12, -3.2], [bx + 0.02, -3.7], [bx + 0.34, -4.3], [bx + 0.26, -5], [bx2, -5.8], [bx2 + 0.1, -8], [L1, -8], [L1, -3.35], [PX0, -3.35]], MEIO - 0.5, MEIO);
  m.piso([[-16, 0.1], [P0, 0.1], [P0, -4.45], [L1 - 0.01, -4.45], [L1 - 0.01, -14], [-16, -14]], MEIO - 0.5, MEIO);
  m.pinta(MAT.piso, COR3.pisoEsc); for (const x of [-10.4, -8.6]) m.caixa(x - 0.02, MEIO - 0.02, -14, x + 0.02, MEIO + 0.004, 0.06, 0.002);
  m.caixa(-16, MEIO - 0.02, -1.95, P0, MEIO + 0.004, -1.91, 0.002);
  const tp = [[xDe(255, 0), 630], [0, 0]], T = (X, Y) => { const z = zNoPiso(Y, MEIO); return [xDe(X, z), z]; };
  m.pinta(MAT.preto, COR3.preto); m.pinta(MAT.borracha, COR3.preto).piso([T(238, 636), T(655, 636), T(712, 570), T(286, 570)], MEIO - 0.02, MEIO + 0.035, 0.02);
  m.pinta(MAT.borracha, COR3.tapete).piso([T(262, 630), T(644, 630), T(690, 577), T(296, 577)], MEIO, MEIO + 0.075, 0.03);
  m.pinta(MAT.borracha, '#44465a'); { const a = T(262, 630), b = T(644, 630), c = T(690, 577), d = T(296, 577); for (const t of [0.25, 0.5, 0.75]) { const p = [mix(a[0], b[0], t), mix(a[1], b[1], t)], q = [mix(d[0], c[0], t), mix(d[1], c[1], t)]; m.piso([[p[0] - 0.012, p[1] - 0.05], [p[0] + 0.012, p[1] - 0.05], [q[0] + 0.012, q[1] + 0.05], [q[0] - 0.012, q[1] + 0.05]], MEIO, MEIO + 0.078, 0.004); } }
  m.pinta(MAT.metal, COR3.aba).caixa(PX0, MEIO - 0.05, ZPAREDE - 0.05, bx + 0.02, MEIO + 0.015, ZPAREDE + 0.03, 0.02);
  // a barragem: por cima da parede de pedra, entre o piso e a queda-d'água
  m.pinta(MAT.pedra, '#154c52', 90).caixa(bx - 0.1, MEIO - 0.3, ZPAREDE - 0.34, PX1, MEIO - 0.02, ZPAREDE - 0.01, 0.05);

  // ----- bloco da esquerda: paredão índigo, poço da esteira que sobe, escada -----
  m.pinta(MAT.liso, COR3.indigo).caixa(-16, -3, -4.8, P0 - 0.06, MEIO - 0.45, 0.02, 0.02);
  m.pinta(MAT.liso, COR3.indigo).caixa(P0 - 0.3, -3, -5, PX0 + 0.02, MEIO - 0.4, -4.5, 0.01); m.pinta(MAT.liso, '#20204a').caixa(PX0, -3, -4.6, PX0 + 0.05, MEIO - 0.45, ZPAREDE - 0.1, 0.01); m.pinta(MAT.laca, '#1b1b42'); for (let y = -0.6; y < 2.3; y += 0.72) m.caixa(P0, y, -4.52, PX0, y + 0.04, -4.47, 0.01);
  for (const x of [-15, -13.2, -11.4, -9.6, -7.8]) m.pinta(MAT.laca, '#17173a').caixa(x, -3, 0, x + 0.05, MEIO - 0.5, 0.05, 0.01); m.pinta(MAT.metal, COR3.aba).caixa(-16, MEIO - 0.06, 0.06, P0, MEIO + 0.012, 0.14, 0.02);
  // degraus: do fosso ao patamar, andando para a esquerda e para o fundo
  const E0 = { x: colX(58, -1.1), z: -1.1, y: FOSSO3 }, E1 = { x: colX(21.5, ZPATAMAR), z: ZPATAMAR, y: PATAMAR }, nd = 9;
  for (let i = 0; i < nd; i++) { const a = i / nd, b = (i + 1) / nd, xa = mix(E0.x, E1.x, a), xb = mix(E0.x, E1.x, b), z = mix(E0.z, E1.z, (a + b) / 2), y = mix(E0.y, E1.y, b); m.pinta(MAT.laca, COR3.preto).caixa(xb - 0.02, -1.4, z - 0.68, xa + 0.02, y - 0.05, z + 0.72, 0.01); m.pinta(MAT.metal, COR3.degrau).caixa(xb - 0.05, y - 0.07, z - 0.7, xa + 0.05, y, z + 0.77, 0.025); m.pinta(MAT.borracha, '#5a5862').caixa(xb + 0.05, y - 0.02, z - 0.6, xa - 0.05, y + 0.012, z + 0.66, 0.008); }
  m.pinta(MAT.metal, COR3.degrau).caixa(LIFT_X[1] + 0.02, PATAMAR - 0.08, -3.6, E1.x + 0.03, PATAMAR, -2.13, 0.025); m.pinta(MAT.laca, COR3.preto).caixa(LIFT_X[1] + 0.05, -1.4, -3.58, E1.x, PATAMAR - 0.08, -2.2, 0.01);
  m.pinta(MAT.metal, '#77747f'); for (const x of [LIFT_X[0] + 0.02, LIFT_X[1] - 0.02]) m.cano([[x, -1, -4.36], [x, MEIO + 0.75, -4.36], [x, MEIO + 0.75, -4.6]], 0.035, 10, 0.12);        // guias da plataforma

  // ----- fosso: grelha em brasa, meio-fio -----
  const F0 = E0.x - 0.3, F1 = 3.32;
  m.pinta(MAT.terra, '#0b0a0c').caixa(-4.6, -3, ZPAREDE - 0.2, F1 + 0.1, FOSSO3 - 0.16, 0.2, 0.01); m.pinta(MAT.luz, '#ff5a10', 10).caixa(F0 + 0.1, FOSSO3 - 0.2, ZPAREDE + 0.35, F1 - 0.1, FOSSO3 - 0.13, -0.12, 0.01);
  m.pinta(MAT.metal, '#3b3536'); for (let x = -4.55; x < F1; x += 0.16) m.caixa(x, FOSSO3 - 0.09, ZPAREDE + 0.1, x + 0.085, FOSSO3 - 0.01, 0.02, 0.012); for (let z = ZPAREDE + 0.35; z < 0; z += 0.52) m.caixa(-4.6, FOSSO3 - 0.13, z, F1, FOSSO3 - 0.05, z + 0.07, 0.01);
  m.pinta(MAT.metal, COR3.aba).caixa(-4.7, FOSSO3 - 0.12, 0.02, F1 + 0.06, FOSSO3 + 0.02, 0.2, 0.03); m.pinta(MAT.piso, '#56545e').caixa(-4.7, -3, 0.02, F1 + 0.06, FOSSO3 - 0.12, 0.17, 0.02); m.pinta(MAT.laca, COR3.preto).caixa(-4.7, FOSSO3 - 0.34, 0.1, F1 + 0.06, FOSSO3 - 0.29, 0.182, 0.005);

  // ----- píer e canos -----
  m.pinta(MAT.piso, COR3.pier); for (let x = F1 + 0.06, i = 0; x < 15; x += 1.36, i++) m.caixa(x + 0.012, PIER - 0.22, -2.06, x + 1.348, PIER, 0.12, 0.035);
  m.pinta(MAT.metal, COR3.aba).caixa(F1 + 0.05, PIER - 0.3, 0.09, 15, PIER - 0.06, 0.16, 0.02); m.pinta(MAT.laca, COR3.preto).caixa(F1 + 0.05, PIER - 0.5, -2, 15, PIER - 0.2, 0.06, 0.02);
  m.pinta(MAT.metal, '#5b5966'); for (const x of [4.1, 7, 9.9, 12.8]) for (const z of [-1.7, -0.2]) m.cano([[x, -4, z], [x, PIER - 0.3, z]], 0.16, 14);
  m.pinta(MAT.metal, COR3.cano); for (const [x, z, h] of [[5.66, -1.93, 0.86], [4.86, -0.02, 0.98]]) { m.cano([[x, PIER - 0.02, z], [x, h, z], [15, h, z]], 0.085, 16, 0.2); for (let q = x + 2.6; q < 15; q += 2.6) m.cano([[q, PIER, z], [q, h, z]], 0.07, 12); for (let q = x; q < 15; q += 2.6) m.cano([[q, PIER, z], [q, PIER + 0.05, z]], 0.15, 14); }

  // ----- piso da direita: a doca de beirada quebrada -----
  const D = [[4.34, -4.28], [15, -4.28], [15, -24], [4.9, -24], [4.5, -17], [4.9, -15], [4.05, -13.8], [4.35, -12], [3.8, -10.8], [4.25, -9.7], [3.5, -9.1], [3.95, -8.2], [3.32, -7.6], [3.4, -6.85], [4.7, -6.55], [4.3, -5.7], [4.62, -5.1]];
  m.pinta(MAT.piso, COR3.piso).piso(D, MEIO - 0.42, MEIO, 0.05); m.pinta(MAT.terra, '#0a0a12').piso(recua(area2(D) < 0 ? D.slice().reverse() : D, 0.16), -1, MEIO - 0.42, 0.01);
  m.pinta(MAT.metal, COR3.aba); m.caixa(4.36, MEIO - 0.12, -4.31, 15, MEIO + 0.014, -4.2, 0.03); m.caixa(3.36, MEIO - 0.12, -6.9, 4.68, MEIO + 0.014, -6.8, 0.03); m.caixa(3.5, MEIO - 0.1, -9.15, 4.2, MEIO + 0.012, -9.06, 0.03);
  m.pinta(MAT.piso, COR3.pisoEsc); for (const x of [6.8, 9.3, 11.8]) m.caixa(x - 0.018, MEIO - 0.02, -24, x + 0.018, MEIO + 0.004, -4.32, 0.002); for (const z of [-7.4, -10.6, -14]) m.caixa(5, MEIO - 0.02, z - 0.018, 15, MEIO + 0.004, z + 0.018, 0.002);
  // comporta no fundo do rio
  m.pinta(MAT.metal, COR3.aba).caixa(0.4, RIO_ALTO - 0.4, -15.3, 4.9, RIO_ALTO + 0.32, -15.05, 0.05); m.pinta(MAT.laca, COR3.preto).caixa(0.4, RIO_ALTO - 1, -15.5, 4.9, RIO_ALTO + 0.1, -15.28, 0.02);

  // ----- cortina e teto -----
  const CX = xDe(815, ZCORTINA) + 0.1;
  BEIRA_E = jagged(VAO_X[0], -5.78, -12.4, rnd); BEIRA_D = jagged(VAO_X[1], -5.78, -12.4, rnd);
  cortina(m, [[-9.2, -13, 0.9], [-8.6, -8.2, 0.9], [-8.1, -6.7, 0.8], [-7, ZCORTINA, 0.45], [VAO_X[0] + 0.02, ZCORTINA, 0.1]], MEIO, TETO - 0.2, rnd); cortina(m, [[VAO_X[1] - 0.02, ZCORTINA, 0.1], [CX - 0.25, ZCORTINA, 0.1], [CX, ZCORTINA - 0.25, 0.15], [CX, -13, 0.1]], MEIO, TETO - 0.2, rnd);
  sanefa(m, [[-9.1, -12.6], [-8.6, -8], [-8.05, -6.6], [-7, -5.8], [VAO_X[0], -5.8]], TETO - 0.08, rnd); sanefa(m, [[VAO_X[1], -5.8], [CX, -5.8], [CX + 0.1, -6]], TETO - 0.08, rnd);
  m.pinta(MAT.piso, COR3.teto);
  m.piso([[-7, -5.72], ...BEIRA_E, [-9.2, -12.4], [-8.7, -8], [-8.1, -6.5]], TETO - 0.3, TETO, 0.07);
  m.piso([...BEIRA_D.slice().reverse(), [ALC_X[0], -5.72], [ALC_X[0], -12.4]], TETO - 0.3, TETO, 0.05);
  m.piso([[ALC_X[0], -5.72], [ALC_X[0], ALC_Z[1]], [ALC_X[1], ALC_Z[1]], [ALC_X[1], -5.72]], TETO - 0.3, TETO, 0.012); m.piso([[ALC_X[0], ALC_Z[0]], [ALC_X[0], -12.4], [ALC_X[1], -12.4], [ALC_X[1], ALC_Z[0]]], TETO - 0.3, TETO, 0.012);
  m.piso([[ALC_X[1], -5.72], [ALC_X[1], -12.4], [6.4, -12.4], [6.4, -9.6], [4.42, -9.4], [4.42, -7.5], [4.75, -7.4], [4.75, -5.72]], TETO - 0.3, TETO, 0.05);
  // barrado de metal do teto, vigas e moldura do alçapão
  m.pinta(MAT.metal, COR3.aba).caixa(CX + 0.02, TETO - 0.13, -5.76, 4.76, TETO - 0.02, -5.68, 0.025); m.pinta(MAT.laca, COR3.preto).caixa(CX + 0.02, TETO - 0.42, -5.95, 4.75, TETO - 0.13, -5.74, 0.02);
  m.pinta(MAT.laca, '#1a1420'); for (const x of [1.95, ALC_X[0] - 0.12, ALC_X[1] + 0.02, 4.6]) m.caixa(x, TETO - 0.55, -12.3, x + 0.1, TETO - 0.28, -5.8, 0.02); for (const z of [ALC_Z[1], ALC_Z[0] - 0.1]) m.caixa(CX, TETO - 0.55, z, 4.7, TETO - 0.28, z + 0.1, 0.02);
  m.pinta(MAT.metal, '#8a8794'); for (const [x0, x1, z0, z1] of [[ALC_X[0] - 0.07, ALC_X[0], ALC_Z[0] - 0.07, ALC_Z[1] + 0.07], [ALC_X[1], ALC_X[1] + 0.07, ALC_Z[0] - 0.07, ALC_Z[1] + 0.07], [ALC_X[0], ALC_X[1], ALC_Z[0] - 0.07, ALC_Z[0]], [ALC_X[0], ALC_X[1], ALC_Z[1], ALC_Z[1] + 0.07]]) m.caixa(x0, TETO - 0.1, z0, x1, TETO + 0.02, z1, 0.012);
  m.pinta(MAT.piso, COR3.pisoEsc); for (const x of [-6.4, -1.7]) m.caixa(x - 0.015, TETO - 0.02, -12.3, x + 0.015, TETO + 0.003, -5.8, 0.002); m.caixa(VAO_X[1] + 0.3, TETO - 0.02, -10.3, ALC_X[0] - 0.1, TETO + 0.003, -10.27, 0.002);
  m.pinta(MAT.piso, '#3a3744'); for (const z of [-11.8]) m.caixa(5.2, MEIO, z - 0.3, 5.8, TETO - 0.3, z + 0.3, 0.05); m.pinta(MAT.terra, '#1a0c26').caixa(-8.4, MEIO - 0.4, -12.2, VAO_X[0] - 0.22, TETO - 0.3, -6.4, 0.05); m.caixa(VAO_X[1] + 0.22, MEIO - 0.4, -12.2, CX - 0.35, TETO - 0.3, -6.4, 0.05);

  // ----- torre e escada rolante -----
  const t1 = [xDe(722, -6.15), -6.15], t2 = [xDe(845, -10.9), -10.9]; palco.torre = { a: t1, b: t2 };
  const poste = (m, [x, z]) => { m.pinta(MAT.metal, '#a9a6b3'); m.caixa(x - 0.17, TETO, z - 0.17, x + 0.17, 14.6, z + 0.17, 0.05); m.caixa(x - 0.3, TETO, z - 0.3, x + 0.3, TETO + 0.12, z + 0.3, 0.03); for (let y = TETO + 0.7; y < 14; y += 1.15) m.caixa(x - 0.2, y, z - 0.2, x + 0.2, y + 0.07, z + 0.2, 0.02); }; poste(m, t2); { const f = new Malha(); poste(f, t1); palco.poste = f.pronta(); }      // o da frente é uma peça à parte
  m.pinta(MAT.metal, '#a9a6b3');
  m.cano([[t1[0], 14.4, t1[1]], [t2[0], 14.4, t2[1]]], 0.12, 12); m.cano([[t1[0], 11.8, t1[1]], [t2[0], 11.8, t2[1]]], 0.08, 12);
  const a = [colX(165, -6.6), MEIO, -6.6], b = [colX(127.5, ZTETO), TETO, ZTETO], dx = b[0] - a[0], dz = b[2] - a[2], comp = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), lg = 0.86, sobe = TETO - MEIO, nn = 14; palco.rolante = { a, b };
  m.em(M4.poe(a, ry));                                       // daqui em diante: x ao longo da subida, z para o lado
  const perfil = (d0, d1) => [[-0.5, 0 + d0], [0.35, 0 + d0], [comp - 0.3, sobe + d0], [comp + 0.25, sobe + d0], [comp + 0.25, sobe + d1], [comp - 0.2, sobe + d1], [0.45, d1], [-0.5, d1]];
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? lg : -lg - 0.16; m.pinta(MAT.laca, COR3.roxo).placa(perfil(0.36, -0.62), 0, 0.16, (u, v, h) => [u, v, z0 + h], [[0, 0.13], [0.03, 0.16]]); m.em(M4.vezes(M4.poe(a, ry), M4.poe([0, 0, z0 * 2 + 0.16], 0, [1, 1, 1]))); m.em(M4.poe(a, ry));
    m.pinta(MAT.borracha, '#0f0d14').cano([[-0.62, 0.1, z0 + 0.08], [-0.62, 0.5, z0 + 0.08], [0.3, 0.5, z0 + 0.08], [comp - 0.3, sobe + 0.5, z0 + 0.08], [comp + 0.36, sobe + 0.5, z0 + 0.08], [comp + 0.36, sobe + 0.1, z0 + 0.08]], 0.075, 12, 0.18);
    m.pinta(MAT.metal, COR3.aba).cano([[-0.45, 0.38, z0 + 0.08], [0.32, 0.38, z0 + 0.08], [comp - 0.3, sobe + 0.38, z0 + 0.08], [comp + 0.2, sobe + 0.38, z0 + 0.08]], 0.03, 8);
  }
  for (let i = 0; i < nn; i++) { const x0 = comp * i / nn, x1 = comp * (i + 1) / nn, y = sobe * (i + 1) / nn; m.pinta(MAT.laca, '#1c0a29').caixa(x0, y - 0.75, -lg, x1 + 0.02, y - 0.05, lg, 0.005); m.pinta(MAT.metal, COR3.degrau).caixa(x0 - 0.03, y - 0.06, -lg, x1, y, lg, 0.015); m.pinta(MAT.borracha, '#4a4752'); for (let z = -lg + 0.08; z < lg - 0.08; z += 0.115) m.caixa(x0 + 0.01, y - 0.01, z, x1 - 0.02, y + 0.014, z + 0.05, 0.004); m.pinta(MAT.luz, COR3.seta, 5).caixa(x0 - 0.034, y - 0.03, -lg + 0.05, x0 - 0.028, y - 0.012, lg - 0.05, 0.001); }
  m.em(null);

  // ----- placares de setas -----
  const pl = (X0, X1, Y, alt, z) => { const s = escZ(z); return { o: [xDe(X0, z), yDe(Y, z), z], comp: (X1 - X0) / 100 * s, larg: alt / 100 * s }; };
  { const q = pl(885, 350, 730, 56, ZPAREDE + 0.42); placar(m, { nome: 'baixo', o: [xDe(885, ZPAREDE + 0.42), q.o[1], q.o[2]], es: [-1, 0, 0], et: [0, -1, 0], linha: [[0, 0], [-q.comp, 0]], larg: q.larg, passo: 1.14, vel: 1.38 }); for (const x of [-3.2, -0.6, 1.4]) m.pinta(MAT.metal, '#55535f').caixa(x, q.o[1] - 0.08, ZPAREDE, x + 0.12, q.o[1] + 0.08, ZPAREDE + 0.3, 0.01); }
  { const q = pl(362, 660, 381, 50, ZCORTINA + 0.36); placar(m, { nome: 'meio', o: q.o, es: [1, 0, 0], et: [0, 1, 0], linha: [[0, 0], [q.comp, 0]], larg: q.larg, passo: 1.16, vel: 1.38 }); m.pinta(MAT.metal, '#55535f'); for (const t of [0.12, 0.88]) m.cano([[q.o[0] + q.comp * t, q.o[1] + 0.3, q.o[2] - 0.08], [q.o[0] + q.comp * t, TETO - 0.2, q.o[2] - 0.08]], 0.022, 8); }
  { const z = -4.3, s = escZ(z); placar(m, { nome: 'esquerda', o: [xDe(112, z), -0.9, z], es: [0, 1, 0], et: [-1, 0, 0], linha: [[0, 0], [yDe(578, z) + 0.9 + 0.55, 0]], larg: 0.66 * s, passo: 1.1, vel: 1.6 }); }
  { // o de cima acompanha a escada rolante: reto por cima do teto e depois descendo com ela
    const p0 = [2.3, 6.62, -10.15], ang = Math.atan2(1.55, 5.2), es = [Math.cos(ang), 0, Math.sin(ang)], q = 3.3, d = [2.35, -2.6]; placar(m, { nome: 'cima', o: p0, es, et: [0, 1, 0], linha: [[0, 0], [q, 0], [q + d[0], d[1]]].reverse().map(p => p), larg: 0.66, passo: 1.2, vel: 1.7 });
    m.pinta(MAT.metal, '#77747f'); for (const x of [0.4, 2.9]) m.cano([[p0[0] + es[0] * x, TETO - 0.02, p0[2] + es[2] * x - 0.1], [p0[0] + es[0] * x, 6.4, p0[2] + es[2] * x - 0.1]], 0.05, 10); const f = V.soma(p0, V.vezes(es, q + d[0] - 0.2)); m.cano([[f[0], MEIO, f[2] - 0.12], [f[0], p0[1] + d[1] + 0.2, f[2] - 0.12]], 0.06, 10); }

  // ----- caixas dos corações, penduradas do céu -----
  palco.caixas = [[343, 680], [890, 1226]].map(([X0, X1]) => {
    const z = -12.9, s = escZ(z), x0 = xDe(X0, z), x1 = xDe(X1, z), y0 = yDe(116, z), y1 = yDe(26, z), c = (x1 - x0) / 4; m.pinta(MAT.laca, COR3.preto).caixa(x0 - 0.09, y0 - 0.09, z - 0.3, x1 + 0.09, y1 + 0.09, z - 0.12, 0.04);
    for (const [a0, b0, a1, b1] of [[x0 - 0.09, y0 - 0.09, x1 + 0.09, y0], [x0 - 0.09, y1, x1 + 0.09, y1 + 0.09], ...[0, 1, 2, 3, 4].map(i => [x0 + c * i - 0.045, y0, x0 + c * i + 0.045, y1])]) m.pinta(MAT.laca, '#15141c').caixa(a0, b0, z - 0.2, a1, b1, z + 0.05, 0.02);
    for (let i = 0; i < 4; i++) m.pinta(MAT.borracha, '#3a3942').caixa(x0 + c * i + 0.05, y0 + 0.01, z - 0.15, x0 + c * (i + 1) - 0.05, y1 - 0.01, z - 0.1, 0.01);
    m.pinta(MAT.metal, '#77747f'); for (const x of [x0 + 0.3, x1 - 0.3]) m.cano([[x, y1 + 0.05, z - 0.2], [x, 15.5, z - 0.2]], 0.025, 6); return { x0, c, y: (y0 + y1) / 2, z: z + 0.08, h: y1 - y0 };
  });
  palco.fixo = m.pronta();

  // ----- o que se mexe -----
  const mv = palco.movel, nova = f => { const q = new Malha(); f(q); return q.pronta(); };
  mv.laje = nova(q => { const w = 1.72; q.pinta(MAT.laca, COR3.preto).piso([[-w - 0.1, 0.02], [w - 0.32, 0.02], [w + 0.1, -2.2], [-w + 0.32, -2.2]], -0.09, -0.005, 0.02); q.pinta(MAT.metal, '#50527a').piso([[-w, -0.06], [w - 0.4, -0.06], [w, -2.12], [-w + 0.4, -2.12]], -0.04, 0.03, 0.03); q.pinta(MAT.borracha, '#3c3d58').piso([[-w + 0.18, -0.22], [w - 0.55, -0.22], [w - 0.2, -1.96], [-w + 0.55, -1.96]], 0, 0.042, 0.01); });
  mv.plataforma = nova(q => { const a = LIFT_X[0] + 0.07, b = LIFT_X[1] - 0.05; q.pinta(MAT.metal, '#8e8b98').caixa(a, -0.09, -4.3, b, 0, -2.13, 0.025); q.pinta(MAT.borracha, '#4a4955'); for (let z = -4.2; z < -2.25; z += 0.14) q.caixa(a + 0.08, -0.01, z, b - 0.08, 0.016, z + 0.07, 0.006); q.pinta(MAT.luz, COR3.seta, 22).caixa(a + 0.02, -0.075, -2.135, b - 0.02, -0.03, -2.115, 0.004); });
  const lar = (ALC_X[1] - ALC_X[0]) / 2, com = ALC_Z[1] - ALC_Z[0]; mv.folha = nova(q => { q.pinta(MAT.laca, COR3.preto).caixa(0.005, -0.09, 0.01, lar - 0.012, -0.02, com - 0.01, 0.01); q.pinta(MAT.laca, '#a80010', 235).caixa(0.05, -0.05, 0.06, lar - 0.05, 0, com - 0.06, 0.02); q.pinta(MAT.metal, '#8a8794').caixa(lar - 0.2, -0.02, com / 2 - 0.12, lar - 0.12, 0.03, com / 2 + 0.12, 0.012); });
  mv.grade = nova(q => {                                      // no plano entre os dois postes: x = ao longo, y = altura a partir do pé
    const L = Math.hypot(t2[0] - t1[0], t2[1] - t1[1]) - 0.5, r2 = sorteio(77), H = 6.2; q.pinta(MAT.metal, '#a7a4b0'); for (let i = 0; i <= 5; i++) q.cano([[L * i / 5, 0.02, 0], [L * i / 5, H, 0]], i % 5 ? 0.045 : 0.075, 10);
    for (let y = 0.05; y < H; y += 0.78) q.cano([[0, y, 0], [L, y, 0]], 0.05, 8); q.pinta(MAT.metal, '#7d7a87'); for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) if (r2() < 0.5) { const s = r2() < 0.75, x = L * i / 5, y = 0.05 + j * 0.78; q.cano([[x, s ? y : y + 0.78, 0.03], [x + L / 5 * (0.6 + r2() * 0.4), s ? y + 0.78 : y, 0.03]], 0.028, 6); }
    q.pinta(MAT.laca, '#8e0410', 252).caixa(-0.06, -0.06, -0.09, L + 0.06, 0.1, 0.09, 0.03); });
  // tampa do vão: inteira antes do raio; depois dele, em pedaços que caem
  const cel = [], r3 = sorteio(31), pol = [...BEIRA_E.map(p => p.slice()), ...BEIRA_D.slice().reverse()], nz = 6; mv.tampa = nova(q => { q.pinta(MAT.piso, COR3.teto).piso(pol, TETO - 0.3, TETO, 0.012); cortina(q, [[VAO_X[0], ZCORTINA, 0.1], [VAO_X[1], ZCORTINA, 0.1]], MEIO, TETO - 0.2, r3); sanefa(q, [[VAO_X[0], -5.8], [VAO_X[1], -5.8]], TETO - 0.08, r3); q.pinta(MAT.terra, '#1a0c26').caixa(VAO_X[0] - 0.22, MEIO - 0.3, -12.1, VAO_X[1] + 0.22, TETO - 0.3, -6.4, 0.02); });
  for (let i = 0; i < 26; i++) cel.push([VAO_X[0] + r3() * (VAO_X[1] - VAO_X[0]), -12.2 + r3() * 6.3]); palco.cacosTeto = voronoi(cel, [VAO_X[0] - 0.15, -12.4, VAO_X[1] + 0.15, -5.75], 0.004).map((p, i) => { if (p.length < 3) return null; const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); return { c, r: [r3() - 0.5, r3() - 0.5, r3() - 0.5], v: r3(), malha: nova(q => { q.pinta(MAT.piso, COR3.teto).piso(p.map(k => [k[0] - c[0], k[1] - c[1]]), -0.3, 0, 0.03); q.pinta(MAT.terra, '#2a1238').piso(p.map(k => [(k[0] - c[0]) * 0.8, (k[1] - c[1]) * 0.8]), -0.3 - 0.5 * r3(), -0.29, 0.05); }) }; }).filter(Boolean);
  mv.paredesVao = nova(q => { q.pinta(MAT.terra, '#4a1d63'); for (const [b, s] of [[BEIRA_E, 1], [BEIRA_D, -1]]) q.folha(26, 14, (u, v) => { const i = u * (b.length - 1), k = Math.min(Math.floor(i), b.length - 2), t = i - k; return [mix(b[k][0], b[k + 1][0], t) + s * (0.16 * Math.sin(v * 7 + u * 9) * Math.sin(u * 21 + v * 3) + v * 0.18), mix(TETO - 0.28, MEIO - 0.3, v), mix(b[k][1], b[k + 1][1], t)]; }, s > 0); });
}

// ---------- o que muda a cada quadro ----------
// quando o poste da frente fica entre a câmera e o herói (ou o casal), ele se desfaz em parte: a grade, a passagem e o herói continuam à vista
palco.ralo = 1;
function passoPoste(dt) {
  const e = state === 'win' && ator3.duo || ator3.hero, larg = e === ator3.duo ? 1.9 : 0.55; let alvo = 1; if (e && palco.torre && e.p[1] > TETO - 0.6 && !(montagem.item && !elenco3)) { const [x, z] = palco.torre.a, dx = CAM.olho[0] - e.p[0], dz = CAM.olho[2] - e.p[2], k = (z - e.p[2]) / (dz || 1e-3), longe = Math.abs(e.p[0] + dx * k - x) * Math.abs(dz) / Math.hypot(dx, dz); if (k > 0 && k < 1) alvo = clamp((longe - larg) / 0.6, larg > 1 ? 0.1 : 0.22, 1); }
  palco.ralo = dt ? mix(palco.ralo, alvo, 1 - Math.exp(-dt * 9)) : palco.ralo;
}
const plat3 = { y: PATAMAR };
function desenhaPalco(passada, t) {
  const mv = palco.movel; desenhaMalha(palco.fixo, null, passada); moveSetas(t, passada);
  const cl = elenco3 && elenco3.laje ? elenco3.laje : fogoDoJogo() ? lajeMeio(playFrames) : lajeVideo(elenco3 && elenco3.fogo !== undefined ? elenco3.fogo / 6 : t); desenhaMalha(mv.laje, M4.poe([colX(cl, -1.05), FOSSO3 - 0.03, 0.02]), passada);
  desenhaMalha(mv.plataforma, M4.poe([0, plat3.y, 0]), passada);
  const f = alcapaoFase(), G = ALC, c = G.fechado + G.abrindo + G.aberto + G.fechando, p = ((playFrames + G.atraso) % c + c) % c, abre = f === 'fechado' ? 0 : f === 'aberto' ? 1 : f === 'abrindo' ? suave(p - G.fechado, 0, G.abrindo) : 1 - suave(p - (c - G.fechando), 0, G.fechando), an = abre * 1.5;
  desenhaMalha(mv.folha, M4.poe([ALC_X[0], TETO, ALC_Z[0]], 0, 1, 0, -an), passada); desenhaMalha(mv.folha, M4.poe([ALC_X[1], TETO, ALC_Z[1]], Math.PI, 1, 0, -an), passada);
  const T = palco.torre, d = V.norma([T.b[0] - T.a[0], 0, T.b[1] - T.a[1]]); desenhaMalha(mv.grade, M4.poe([T.a[0] + d[0] * 0.25, TETO + 0.02 - gradeDy() * 0.052, T.a[1] + d[2] * 0.25], Math.atan2(-d[2], d[0])), passada);
  desenhaMalha(palco.poste, null, passada, [1, 1, 1, palco.ralo]);
  if (vao.abre <= 0) desenhaMalha(mv.tampa, null, passada);
  else { desenhaMalha(mv.paredesVao, null, passada); const q = vao.abre * 1.5; for (const k of palco.cacosTeto) { const a = Math.max(0, q - k.v * 0.45); if (a >= 1) continue; desenhaMalha(k.malha, M4.poe([k.c[0], TETO - a * a * 7, k.c[1]], k.r[0] * a * 3, 1, k.r[1] * a * 4, k.r[2] * a * 4), passada); } }
}
// fora da fase (abertura e fim) a laje segue os 12 passos do vídeo, sem degrau entre eles
function lajeVideo(t) { const s = t * 6, i = Math.floor(s), f = s - i, a = LAJE_VIDEO[i % 12], b = LAJE_VIDEO[(i + 1) % 12]; return (Math.abs(a - b) > 30 ? (f < 0.5 ? a : b) : mix(a, b, f)) + 23.5 - 20 + 0; }
