// ===================================================================
// Rosto: uma malha só por ator (esculpida com a boca entreaberta), deformada por canais — mandíbula, cantos da boca, lábios,
// pálpebras, sobrancelhas. Uma expressão é um punhado de valores nesses canais e uma passa para a outra em movimento contínuo.
// A pintura é feita na posição de repouso, então batom, delineador e sobrancelha acompanham a pele.
// ===================================================================
const CANAIS = ['mand', 'sorr', 'bico', 'labS', 'labI', 'estica', 'triste', 'cola', 'sobC', 'sobB', 'sobT', 'fecS', 'fecI'];
const NCAN = CANAIS.length, NBAL = 2, ICAN = {}; CANAIS.forEach((c, i) => { ICAN[c] = i; });       // depois dos canais do rosto vêm os NBAL do cabelo: balanço para trás e para o lado
// cola: 1 = lábios encostados, 0 = entreabertos · fecS/fecI: pálpebra de cima desce / de baixo sobe (juntas somam 1 = olho fechado)
const EXPR = {
  neutro: { fecS: 0.12 }, entre: { cola: 0.1, labS: 0.3, mand: 0.06, fecS: 0.06 },
  sorriso: { cola: 0, sorr: 0.85, labS: 0.8, mand: 0.2, labI: 0.2, fecI: 0.3, sobC: 0.25 },
  riso: { cola: 0, sorr: 1.15, labS: 1, mand: 0.42, labI: 0.3, fecI: 0.95, fecS: 0.95 },
  gargalhada: { cola: 0, sorr: 0.95, labS: 1, mand: 0.72, labI: 0.3, fecI: 0.25, sobC: 0.7, fecS: -0.1 },
  oh: { cola: 0, bico: 0.42, mand: 0.52, labS: 0.55, labI: 0.1, sobC: 0.6, fecS: -0.2 },
  grito: { cola: 0, bico: 0.3, mand: 0.82, labS: 0.6, sobC: 0.75, sobT: 0.35, fecS: -0.2 },
  brado: { cola: 0, bico: 0.85, mand: 1.25, labS: 0.15, sobT: 0.8, sobC: 0.4, fecS: 0.55, fecI: 0.3 },            // cabeça jogada para trás
  aflita: { cola: 0, sorr: 0.35, estica: 0.8, labS: 0.9, labI: 0.7, mand: 0.3, sobT: 1, sobC: 0.3, fecI: 0.45, fecS: 0.3 },
  esforco: { cola: 0, estica: 0.8, labS: 0.6, labI: 0.6, mand: 0.12, sobB: 0.9, fecI: 0.45, fecS: 0.1 },
  dor: { cola: 0, estica: 0.45, labS: 0.35, mand: 0.28, sobB: 0.45, sobT: 0.5, fecI: 0.35, fecS: 0.75 },
  bravo: { triste: 0.45, sobB: 1, fecI: 0.2, fecS: 0.12 },
  cansado: { cola: 0, mand: 0.2, labS: 0.15, sobT: 0.35, fecS: 0.35 },
  espia: { cola: 0, mand: 0.26, labS: 0.3, sobC: 0.55 },                                                             // boca aberta, olhando para cima
};
const valoresDe = e => { const v = new Float32Array(NCAN), o = typeof e === 'string' ? EXPR[e] || EXPR.neutro : e; v[ICAN.cola] = 1; for (const k in o) if (k in ICAN) v[ICAN[k]] = o[k]; return v; };
const misturarRosto = (a, b, t) => { const p = valoresDe(a), q = valoresDe(b), o = {}; CANAIS.forEach((c, i) => { o[c] = p[i] + (q[i] - p[i]) * t; }); return o; };

// ---------- deformações: ponto de repouso (relativo ao centro da cabeça) → deslocamento ----------
const gau = (d, r) => Math.exp(-((d / r) ** 2));
function deformacoes(R) {
  const { by, bz, la, vao, ls, li, sy, qy, larg, abre, incl } = R, F = R.fem, [ox, oy, oz] = R.olho, rr = R.r + 0.0021;
  const frente = x => -x * x * 15, eixoY = -0.012, eixoZ = 0.006, tI = Math.tan(incl * RAD);
  const zona = (y, m, a) => { const d = Math.abs(y - by); return 1 - suave(d, m, a); };                          // 1 nos lábios, some longe
  const arco = X => X < la ? Math.pow(1 - (X / la) ** 2.6, 0.5) : 0, inferior = y => y < by - 0.0021;
  const girar = (y, z, ang, w) => { const c = Math.cos(ang), s = Math.sin(ang), Y = y - eixoY, Z = z - eixoZ; return [0, (Y * c - Z * s - Y) * w, (Y * s + Z * c - Z) * w]; };
  const palpebra = X => { const l = (X - ox) / larg, h = Math.abs(l) < 1 ? abre * Math.sqrt(1 - l * l) : 0, m = oy + tI * (X - ox); return [m + h, m - h, Math.abs(l) < 1 ? 1 : 0]; };
  const naPalpebra = (X, y, z) => Math.hypot(X - ox, y - oy, z - oz) < rr + 0.009 && z > oz - 0.002;
  const naEsfera = (X, y, dy) => { const q = v => Math.sqrt(Math.max(1e-6, rr * rr - (X - ox) ** 2 - (v - oy) ** 2)); return q(y + dy) - q(y); };
  const D = {
    mand(x, y, z, dente) {
      if (dente) return inferior(y) ? girar(y, z, 0.3, 1) : [0, 0, 0];
      const X = Math.abs(x), t = by - y, baixo = suave(Math.abs(t), 0, 0.017 + 0.02 * suave(X, la, la * 2)) / 2, w = t > 0 ? mix(0.5 + baixo, 1, arco(X)) : mix(0.5 - baixo, 0, arco(X));      // o canto da boca desce metade
      const atras = suave(z, -0.035, 0.03), pesc = y < qy - 0.002 ? 1 - suave(qy - 0.002 - y, 0, 0.07) : 1;
      return girar(y, z, 0.3, w * atras * (y < qy ? pesc * suave(z, 0.0, 0.05) : 1));
    },
    sorr(x, y, z, dente) {
      if (dente || z < 0) return [0, 0, 0]; const X = Math.abs(x), s = Math.sign(x), u = X / la;
      const f = u < 1 ? Math.pow(u, 1.15) : gau(X - la, 0.019), wl = zona(y, 0.007, 0.03), dx = 0.0092 * f * wl;
      let dy = 0.0112 * (u < 1 ? u ** 2.3 : gau(X - la, 0.017)) * zona(y, 0.006, 0.026), dz = (frente(X + dx) - frente(X)) * wl * 0.9;
      const ma = gau(X - 0.041, 0.019) * gau(y + 0.021, 0.017); dy += 0.0042 * ma; dz += 0.003 * ma; let ex = 0.0008 * ma;                                       // maçãs sobem e enchem
      // sulco do nariz ao canto da boca
      const p = clamp((R.ny + 0.003 - y) / 0.03, 0, 1), cx = 0.0142 + 0.0165 * Math.pow(p, 1.15), su = gau(X - cx, 0.0042) * suave(y, by - 0.012, by + 0.004) * (1 - suave(y, R.ny + 0.002, R.ny + 0.012)); dz -= 0.0019 * su; ex -= 0.0006 * su;
      const na = gau(X - 0.009, 0.006) * gau(y - R.ny - 0.005, 0.007); ex += 0.0011 * na;                                                                          // abas do nariz abrem
      const f1 = u < 1 ? 1 - u * u : 0, perto = 1 - suave(X, la, la * 1.5), acima = by + vao / 2 + ls * 0.75, abaixo = by - vao / 2 - li * 0.8;                                                                // lábios esticados afinam
      if (y > by) dy -= (y - acima) * 0.42 * (1 - suave(Math.abs(y - acima), ls * 1.1, ls * 2.6)) * (0.4 + 0.6 * f1) * perto; else dy -= (y - abaixo) * 0.25 * perto * (1 - suave(Math.abs(y - abaixo), li * 1.1, li * 2.4));
      return [s * (dx + ex), dy, dz];
    },
    bico(x, y, z, dente) {
      if (dente) return inferior(y) ? [0, -0.017, -0.004] : [0, 0.0125, -0.002];                                    // no "ó" os lábios escondem os dentes
      if (z < 0.02) return [0, 0, 0]; const X = Math.abs(x), u = X / la, wl = zona(y, 0.009, 0.026), f = u < 1 ? u : gau(X - la, 0.02);
      return [-Math.sign(x) * la * 0.4 * f * wl, 0, (0.0052 * gau(X, la * 1.15) + 0.0035 * (u < 1 ? u * u : gau(X - la, 0.016))) * wl];
    },
    labS(x, y, z, dente) { if (dente || z < 0.03 || y < by) return [0, 0, 0]; const X = Math.abs(x), k = X < la ? (1 - (X / la) ** 3) : 0; return [0, 0.0046 * k * (1 - suave(y - by, 0.008, 0.024)), -0.0008 * k * (1 - suave(y - by, 0.004, 0.012))]; },
    labI(x, y, z, dente) { if (dente || z < 0.03 || y >= by) return [0, 0, 0]; const X = Math.abs(x), k = X < la ? (1 - (X / la) ** 3) : 0; return [0, -0.0046 * k * (1 - suave(by - y, 0.009, 0.024)), 0]; },
    estica(x, y, z, dente) {
      if (dente || z < 0) return [0, 0, 0]; const X = Math.abs(x), u = X / la, f = u < 1 ? u : gau(X - la, 0.018), wl = zona(y, 0.008, 0.028), dx = 0.0072 * f * wl;
      return [Math.sign(x) * dx, -0.0022 * f * f * wl, (frente(X + dx) - frente(X)) * wl * 0.9];
    },
    triste(x, y, z, dente) { if (dente || z < 0) return [0, 0, 0]; const X = Math.abs(x), u = X / la, f = u < 1 ? u ** 2.2 : gau(X - la, 0.014), q = gau(X, 0.016) * gau(y - qy - 0.012, 0.012); return [0, -0.0056 * f * zona(y, 0.007, 0.024) + 0.0018 * q, 0.0012 * q]; },
    cola(x, y, z, dente) {
      if (dente || z < 0.02) return [0, 0, 0]; const X = Math.abs(x), k = X < la * 0.97 ? Math.sqrt(1 - (X / la / 0.97) ** 2) : 0;
      return y >= by ? [0, -vao * 0.36 * k * (1 - suave(y - by, 0.009, 0.022)), 0] : [0, vao * 0.62 * k * (1 - suave(by - y, 0.01, 0.026)), 0.0004 * k];
    },
    sobC(x, y, z, dente) { if (dente || z < 0) return [0, 0, 0]; return [0, 0.0062 * gau(y - sy - 0.004, 0.015) * suave(y, oy + abre, sy), 0]; },
    sobB(x, y, z, dente) {
      if (dente || z < 0) return [0, 0, 0]; const X = Math.abs(x), v = gau(y - sy, 0.0125) * suave(y, oy + abre * 0.9, sy - 0.002), wi = gau(X - 0.013, 0.015);
      return [-Math.sign(x) * 0.0028 * wi * v * suave(X, 0, 0.008), (-0.0058 * wi + 0.0014 * gau(X - 0.046, 0.012)) * v, 0.0012 * wi * v];
    },
    sobT(x, y, z, dente) { if (dente || z < 0) return [0, 0, 0]; const X = Math.abs(x), v = gau(y - sy, 0.0135) * suave(y, oy + abre * 0.9, sy - 0.002); return [0, (0.0064 * gau(X - 0.012, 0.0135) - 0.0034 * gau(X - 0.048, 0.014)) * v, 0]; },
    fecS(x, y, z, dente) {
      const X = Math.abs(x); if (dente || !naPalpebra(X, y, z)) return [0, 0, 0]; const [e, b, dentro] = palpebra(X); if (!dentro || y < (e + b) / 2) return [0, 0, 0];
      const k = 1 - suave(y, e + 0.0006, e + 0.0135), dy = -(e - b) * k; return [0, dy, naEsfera(X, y, dy) * (1 - suave(y, e + 0.003, e + 0.011))];
    },
    fecI(x, y, z, dente) {
      const X = Math.abs(x); if (dente || !naPalpebra(X, y, z)) return [0, 0, 0]; const [e, b, dentro] = palpebra(X); if (!dentro || y >= (e + b) / 2) return [0, 0, 0];
      const k = 1 - suave(y, b - 0.0135, b - 0.0006), dy = (e - b) * (1 - k); return [0, dy, naEsfera(X, y, dy) * (1 - k)];
    },
  };
  return CANAIS.map(c => D[c]);
}
// normais de uma malha indexada, pela área das faces
function normaisDe(P, I) {
  const N = new Float32Array(P.length);
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}
// cabelo solto da moça: abaixo da franja ele gira em volta do alto da cabeça (valores em radianos)
const DOBRA = 0.047, balanco = [(x, y, z) => { const q = Math.min(0, y - DOBRA); return [0, -(z + 0.014) * suave(-q, 0, 0.06) * 0.6, q]; }, (x, y, z) => { const q = Math.min(0, y - DOBRA); return [-q, x * suave(-q, 0, 0.06) * 0.5, 0]; }];
function articularRosto(g, R) {
  const P = g.attributes.position.array, K = g.attributes.vinco.array, I = g.index.array, n = P.length / 3, [cx, cy, cz] = R.base, D = [...deformacoes(R), ...balanco], N0 = normaisDe(P, I), pos = [], nor = [];
  D.forEach((f, k) => {
    const d = new Float32Array(n * 3), q = P.slice(), cab = k >= NCAN;
    for (let i = 0; i < n; i++) { const o = i * 3, z = P[o + 2] - cz; if (cab ? !R.fem || K[i * 4 + 2] !== 20 : z < -0.04) continue; const v = f(P[o] - cx, P[o + 1] - cy, z, K[i * 4 + 2] === 60); for (let a = 0; a < 3; a++) { d[o + a] = v[a]; q[o + a] += v[a]; } }
    const N = normaisDe(q, I); for (let i = 0; i < N.length; i++) N[i] -= N0[i];
    pos.push(new T3.BufferAttribute(d, 3)); nor.push(new T3.BufferAttribute(N, 3));
  });
  g.morphAttributes.position = pos; g.morphAttributes.normal = nor; g.morphTargetsRelative = true;
}

// ---------- pintura: vista de frente (x, y) e de lado (z, y), em metros a partir do centro da cabeça ----------
const FOLHA = 0.16, FOLHAY = 0.68;                                 // a folha da frente cobre 16 cm; o centro da cabeça fica a 68% da altura
function pintarRosto(R) {
  const F = R.fem, { by, la, vao, ls, li, sy, qy, larg, abre } = R, [ox, oy] = R.olho, tI = Math.tan(R.incl * RAD), nanq = F ? '#2a0d14' : '#1d0c0a';
  const folha = (N, m, fy, desenho) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: false }), k = N / m; g.setTransform(k, 0, 0, -k, N / 2, N * (1 - fy)); g.lineCap = g.lineJoin = 'round'; desenho(g); return c; };
  const textura = c => { const t = new T3.CanvasTexture(c); t.colorSpace = T3.NoColorSpace; t.anisotropy = 8; t.premultiplyAlpha = true; return t; };
  const risco = (g, pts, l, cor = nanq, alfa = 1, pontas = [0.15, 0.15]) => {                                     // pincelada: nasce fina, engrossa e afina
    const n = 48, P = t => { const u = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
    const A = [], B = []; for (let i = 0; i <= n; i++) { const t = i / n, p = P(t), q = P(Math.min(1, t + 0.01)), o = P(Math.max(0, t - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], h = Math.hypot(dx, dy) || 1, w = l / 2 * Math.min(1, pontas[0] + t * 3.2) * Math.min(1, pontas[1] + (1 - t) * 3.2); A.push([p[0] - dy / h * w, p[1] + dx / h * w]); B.unshift([p[0] + dy / h * w, p[1] - dx / h * w]); }
    g.globalAlpha = alfa; g.fillStyle = cor; g.beginPath(); [...A, ...B].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); g.globalAlpha = 1;
  };
  const mancha = (g, pts, cor, alfa) => { g.globalAlpha = alfa; g.fillStyle = cor; g.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? g.quadraticCurveTo(p[0], p[1], m[0], m[1]) : g.moveTo(m[0], m[1]); }); const p = pts[0], q = pts[1]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); g.fill(); g.globalAlpha = 1; };
  const nevoa = (g, x, y, rx, ry, cor, alfa, miolo = 0) => { g.save(); g.translate(x, y); g.scale(rx, ry); const d = g.createRadialGradient(0, 0, miolo, 0, 0, 1); d.addColorStop(0, cor); d.addColorStop(1, cor + '00'); g.globalAlpha = alfa; g.fillStyle = d; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); g.globalAlpha = 1; };
  const lados = f => { for (const s of [1, -1]) f(pts => pts.map(p => [p[0] * s, p[1]]), s); };
  const luz = F ? '#ffdcc2' : '#f2c6a2', quente = F ? '#e58c7e' : '#c8745c', somb = F ? '#b9786c' : '#9c5f4c', sombra = F ? '#5f4348' : '#6e4038';
  // borda das pálpebras em repouso: a = -1 (canto de dentro) .. 1 (canto de fora)
  const cima = (a, m = 0) => [ox + a * larg, oy + tI * a * larg + abre * Math.sqrt(Math.max(0, 1 - a * a)) + m], baixo = (a, m = 0) => [ox + a * larg, oy + tI * a * larg - abre * Math.sqrt(Math.max(0, 1 - a * a)) - m];
  const seq = (f, a0, a1, m, n = 9) => Array.from({ length: n }, (_, i) => f(a0 + (a1 - a0) * i / (n - 1), typeof m === 'function' ? m(i / (n - 1)) : m));
  const frente = folha(TOQUE ? 1024 : 2048, FOLHA, FOLHAY, g => {
    nevoa(g, 0, 0.044, 0.03, 0.012, luz, 0.4); nevoa(g, 0, -0.004, 0.0045, 0.02, luz, 0.55); nevoa(g, 0, qy + 0.007, 0.011, 0.006, luz, 0.4);
    lados((m, s) => {
      nevoa(g, s * 0.043, -0.024, 0.017, 0.0145, quente, F ? 0.4 : 0.22); nevoa(g, s * 0.037, -0.013, 0.011, 0.0055, luz, F ? 0.6 : 0.4);
      // sombra esfumada em volta do olho, mais escura junto dos cílios, como a maquiagem do vídeo
      nevoa(g, s * (ox + 0.001), oy + 0.0055, larg * (F ? 1.55 : 1.45), F ? 0.0135 : 0.0125, sombra, F ? 0.85 : 0.62, F ? 0.55 : 0.35); nevoa(g, s * (ox + 0.002), oy - 0.005, larg * (F ? 1.45 : 1.25), 0.0095, sombra, F ? 0.62 : 0.35, F ? 0.5 : 0.2); nevoa(g, s * 0.0135, oy + 0.004, 0.006, 0.011, somb, 0.6);
      risco(g, m([[0.0092, 0.014], [0.0074, 0.004], [0.0082, -0.01]]), 0.0016, somb, F ? 0.45 : 0.7);
      if (F) {
        risco(g, m([...seq(cima, -1, 1, 0.0008), [ox + larg * 1.28, oy + tI * larg + 0.0024]]), 0.0034, '#12060a', 1, [0.3, 0.04]);
        for (let i = 0; i < 9; i++) { const a = 0.05 + i / 8 * 0.98, [x, y] = cima(Math.min(1, a), 0.0012); risco(g, m([[x, y], [x + 0.0009 + a * 0.0016, y + 0.0019], [x + 0.0014 + a * 0.0038, y + 0.0041 - a * 0.0012]]), 0.0009, '#12060a', 1, [1, 0.02]); }
        risco(g, m(seq(baixo, -0.75, 1, 0.0006)), 0.0016, '#2a1216', 0.9, [0.1, 0.5]);
      } else { risco(g, m(seq(cima, -1, 1.02, 0.0006)), 0.0024, '#12060a', 1, [0.3, 0.3]); risco(g, m(seq(baixo, -0.8, 1, 0.0004)), 0.0012, nanq, 0.85); }
      risco(g, m(seq(cima, -0.8, 1.02, t => 0.0034 + 0.0012 * Math.sin(t * 3))), F ? 0.001 : 0.0014, sombra, 0.95);
      // sobrancelha: cheia, escura, quase reta, afinando para fora
      const sb = F ? [[0.0142, sy + 0.0002], [0.022, sy + 0.0016], [0.034, sy + 0.0036], [0.0445, sy + 0.0024], [0.0535, sy - 0.0022]] : [[0.0115, sy - 0.0006], [0.021, sy + 0.0012], [0.034, sy + 0.0032], [0.0445, sy + 0.0014], [0.0515, sy - 0.0028]];
      risco(g, m(sb), F ? 0.0045 : 0.0054, F ? '#2a120d' : '#1a0a07', F ? 0.92 : 0.7, [F ? 0.4 : 0.55, 0.03]);
      for (let i = 0; i < 26; i++) { const t = i / 25, k = Math.min(3, Math.floor(t * 4)), f = t * 4 - k, a = sb[k], b = sb[k + 1], x = mix(a[0], b[0], f), y = mix(a[1], b[1], f) + (hash3(i, 3, 1) - 0.5) * (F ? 0.0017 : 0.0026); risco(g, m([[x, y - 0.0012], [x + 0.0024, y + 0.0014 - t * 0.0014]]), 0.0006, F ? '#120605' : '#0c0504', 0.8); }
      // nariz: aba e narina
      const nx = F ? 0.0118 : 0.0152, ny = R.ny + 0.0045;
      risco(g, m([[nx - 0.0016, ny + 0.0056], [nx, ny + 0.0006], [nx - 0.0018, ny - 0.0046]]), F ? 0.0011 : 0.0016, F ? somb : nanq, 0.85); nevoa(g, s * 0.0048, ny - 0.0042, 0.0034, 0.0021, nanq, 0.95, 0.4);
      if (!F) nevoa(g, s * 0.036, -0.047, 0.012, 0.03, somb, 0.34);
      else nevoa(g, s * 0.041, -0.05, 0.009, 0.026, somb, 0.24);
    });
    if (!F) for (let i = 0; i < 90; i++) { const u = (hash3(i, 1, 2) - 0.5) * 0.08, v = by - 0.008 - hash3(i, 5, 3) * 0.04; if (Math.abs(u) < 0.018 && v > by - 0.014) continue; risco(g, [[u, v], [u + 0.0004, v - 0.0015]], 0.0005, nanq, 0.22); }
    if (F) nevoa(g, 0, by + 0.0135, 0.0028, 0.005, somb, 0.35);
    // lábios: contorno de fora, miolo mais escuro para a boca, brilho; o vão é a sombra de dentro
    const bico = F ? 0.0013 : 0.0007, topo = t => by + (vao / 2 + ls * 1.6) * (1 - t ** 2.1) + bico * gau(t - 0.27, 0.2) * 1.5 - 0.0006 * gau(t, 0.08), fundo = t => by - (vao / 2 + li * 1.62) * (1 - t ** 2.5), l = la * 1.035;
    const borda = () => { g.beginPath(); for (let i = -24; i <= 24; i++) { const t = Math.abs(i) / 24; g[i === -24 ? 'moveTo' : 'lineTo'](i / 24 * l, topo(t)); } for (let i = 24; i >= -24; i--) g.lineTo(i / 24 * l, fundo(Math.abs(i) / 24)); g.closePath(); };
    borda(); g.globalAlpha = F ? 1 : 0.72; g.fillStyle = F ? '#c0142f' : '#a04a42'; g.fill(); g.globalAlpha = 1; g.save(); borda(); g.clip();
    nevoa(g, 0, by, la * 1.05, vao / 2 + (F ? 0.0042 : 0.003), F ? '#7a0418' : '#6a2622', 0.95, 0.35); if (F) { nevoa(g, 0.004, by - vao / 2 - li * 0.95, 0.0085, 0.0016, '#ff8b98', 0.85); lados((m, s) => nevoa(g, s * 0.0056, by + vao / 2 + ls * 1.15, 0.0036, 0.0011, '#f5727f', 0.7)); } g.restore();
    if (F) { borda(); g.strokeStyle = '#7a0a1c'; g.lineWidth = 0.0005; g.globalAlpha = 0.7; g.stroke(); g.globalAlpha = 1; }
    g.fillStyle = '#24060a'; g.beginPath(); g.ellipse(0, by, la * 0.985, vao / 2 * 0.86, 0, 0, 7); g.fill();
    lados((m, s) => nevoa(g, s * la * 1.03, by, 0.0024, 0.0022, nanq, 0.7)); nevoa(g, 0, by - vao / 2 - li * 1.9 - 0.0022, 0.013, 0.0022, somb, F ? 0.65 : 0.9);
  });
  const lado = folha(1024, 0.24, 0.62, g => {                       // de lado: sombra da mandíbula, orelha, pescoço
    if (F) nevoa(g, 0.012, -0.1, 0.05, 0.03, somb, 0.4);
    else {
      nevoa(g, -0.012, -0.105, 0.06, 0.036, somb, 0.42);
      nevoa(g, -0.005, 0.002, 0.006, 0.013, '#6b1c1c', 0.7, 0.2); risco(g, [[0.001, 0.014], [-0.0068, 0.0155], [-0.0122, 0.0075], [-0.0106, -0.004], [-0.005, -0.01]], 0.0014, nanq, 0.7);
    }
  });
  // vincos que só aparecem com a expressão, um por canal de cor: sorriso, testa franzida, boca aberta, olho apertado
  const NV = TOQUE ? 512 : 1024, vinco = new Uint8Array(NV * NV * 4), por = (k, desenho) => { const c = folha(NV, FOLHA, FOLHAY, desenho), d = c.getContext('2d').getImageData(0, 0, NV, NV).data; for (let y = 0; y < NV; y++) for (let x = 0; x < NV; x++) vinco[((NV - 1 - y) * NV + x) * 4 + k] = d[(y * NV + x) * 4 + 3]; };
  por(0, g => lados((m, s) => { risco(g, m([[0.0145, R.ny + 0.004], [0.0198, by + 0.016], [0.0262, by + 0.006], [0.03, by - 0.006]]), F ? 0.0014 : 0.0021, '#000000', F ? 0.42 : 0.95, [0.3, 0.04]); nevoa(g, s * 0.03, by + 0.008, 0.006, 0.014, '#000000', F ? 0.34 : 0.4); }));
  por(1, g => { lados(m => { risco(g, m([[0.0046, sy + 0.006], [0.0052, sy - 0.001], [0.0036, sy - 0.0062]]), 0.0015, '#000000', 0.95); risco(g, m([[0.0105, oy + 0.0085], [0.0066, oy + 0.0035]]), 0.001, '#000000', 0.6); risco(g, m([[0.0165, R.ny + 0.003], [0.0235, by + 0.0125], [0.028, by + 0.001]]), 0.0014, '#000000', 0.6); }); for (const y of [0.034, 0.041]) risco(g, [[-0.022, y], [0, y - 0.0022], [0.022, y]], 0.0009, '#000000', 0.4); });
  por(2, g => { nevoa(g, 0, by - 0.0165, 0.017, 0.003, '#000000', 0.55); });
  por(3, g => lados(m => { for (const [a, b] of [[0.0012, 0.004], [-0.0012, 0.0002], [-0.0036, -0.0042]]) risco(g, m([[ox + larg * 1.22, oy + a + 0.002], [ox + larg * 1.62, oy + b + 0.0022]]), 0.0009, '#000000', 0.65, [0.6, 0.05]); risco(g, m(seq(baixo, -0.7, 0.9, t => 0.0042 + 0.001 * Math.sin(t * 3))), 0.0012, '#000000', 0.6); }));
  const tv = new T3.DataTexture(vinco, NV, NV); tv.magFilter = T3.LinearFilter; tv.minFilter = T3.LinearMipmapLinearFilter; tv.generateMipmaps = true; tv.needsUpdate = true;
  return { f: textura(frente), l: textura(lado), v: tv, centro: R.base, corV: new T3.Color(F ? '#6a2a2c' : '#2a100c') };
}
