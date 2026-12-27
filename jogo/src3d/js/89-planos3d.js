// ===================================================================
// O que não é a fase: planos fechados da montagem, a faixa dos olhos, o coração do fim de jogo, o letreiro 3D e o placar da tela
// ===================================================================
// ---------- planos fechados: os quadros reais, ponto por ponto, com a pessoa em volume na frente do fundo ----------
const FORA = 18, FORA_Y = 10;                                  // pontos espelhados em volta do quadro
let closesPx = null, closesZ = null, olhosPx = null, olhosZ = null, chaveClose = '', fios3 = null;
async function carregarPlanos() {
  const [cz, oz] = await Promise.all([A.relevo.closes_z, A.relevo.olhos_z].map(imagem)); for (let i = 0; i < 200 && !(closesImg && olhosImg); i++) await new Promise(r => setTimeout(r, 25)); closesPx = bytes(closesImg); olhosPx = bytes(olhosImg); closesZ = bytes(cz); olhosZ = bytes(oz);
  const m = new Malha().pinta(MAT.laca, '#d4000f', 236); m.caixa(-16, -0.175, -0.7, 16, 0.175, 0.55, 0.09); fios3 = m.pronta();
}
// a borda preta da tela da TV aparece nos blocos da beirada de alguns planos: quantas colunas e linhas são ela
const molduras = {};
function molduraDe(nome) {
  if (molduras[nome]) return molduras[nome];
  const p = CL[nome], { nx, ny } = p, L = closesImg.width, col = new Float64Array(nx), lin = new Float64Array(ny);
  for (const q of new Set(p.q)) { const [sx, sy] = CLPOS[q]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = ((sy + j) * L + sx + i) * 4, l = closesPx[o] + closesPx[o + 1] + closesPx[o + 2]; col[i] += l / ny; lin[j] += l / nx; } }
  const conta = v => { const dentro = (v[4] + v[5] + v[6] + v[7]) / 4; let n = 0; for (let i = 0; i < 4; i++) if (v[i] < dentro * 0.5) n = i + 1; return n; };
  return molduras[nome] = { e: conta(col), d: conta(Array.from(col).reverse()), b: Math.min(2, conta(Array.from(lin).reverse())) };
}
// Pessoa e fundo são duas cascas com a mesma folha: a pessoa à esquerda, o fundo à direita. Medidas em centésimos do palco (E3 = metade)
const plano3 = { pessoa: {}, fundo: {}, tex: null, L: 0, A: 0 }, E3 = 0.02;
function folhaPlano(L, A, dados) {
  const p = plano3; if (!p.tex || p.L !== L || p.A !== A) { if (p.tex) gl.deleteTexture(p.tex); p.tex = textura({ w: L, h: A, dados }); p.L = L; p.A = A; } else { gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L, A, gl.RGBA, gl.UNSIGNED_BYTE, dados); }
}
function relevoFilmado(alvo, nx, ny, alt, base, sobra, w, h, ox, oy, u0) {      // alt(i, j): altura na frente do pé, ou −1 (vazio)
  const W = nx + 2, n = W * (ny + 2), em = new Uint8Array(n), f = new Float32Array(n), t = new Float32Array(n), c = novaCasca();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const z = alt(i, j), k = (j + 1) * W + i + 1; if (z < 0) continue; em[k] = 1; f[k] = (base + z) / w; t[k] = (base + z - sobra(z)) / w; }
  casca(c, nx, ny, em, [f, t], (x, y, z) => [(x + ox - 0.5) * w / E3, (oy + 0.5 - y) * h / E3, z * w / E3], u0, 0, null, false); enviaCasca(c, alvo);
}
const RASO = { rosto: 0.42, rosto2: 0.42, surpresa: 0.75, casal: 0.8 };             // de perfil o relevo cheio entorta o rosto
function montaClose() {
  const it = montagem.item, p = CL[it.nome], v = clamp(quadroVideo(), p.a, p.b), q = p.q[v - p.a], k = it.nome + q; if (k === chaveClose) return p; chaveClose = k;
  const [sx, sy] = CLPOS[q], { nx, ny } = p, L = closesImg.width, w = p.P[0] / 100, h = p.P[1] / 100, alto = 0.25 / 255 * nx * w * (RASO[it.nome] || 0.95), cor = (i, j) => ((sy + j) * L + sx + i) * 4, m = molduraDe(it.nome), fx = nx - m.d, fy = ny - m.b, vira = (i, a, f) => i < a ? 2 * a - 1 - i : i >= f ? 2 * f - 1 - i : i;
  // atrás da pessoa, cada linha do fundo continua de um lado ao outro
  const fundo = new Uint8Array(nx * ny * 3); let ant = [6, 4, 14];
  for (let j = 0; j < ny; j++) { let i = 0, e = null; while (i < nx) { const o = cor(i, j); if (closesZ[o] < 6) { e = [closesPx[o], closesPx[o + 1], closesPx[o + 2]]; fundo.set(e, (j * nx + i) * 3); i++; continue; } let f = i; while (f < nx && closesZ[cor(f, j)] >= 6) f++; const d = f < nx ? [closesPx[cor(f, j)], closesPx[cor(f, j) + 1], closesPx[cor(f, j) + 2]] : null, a0 = e || d || ant, b0 = d || e || ant; for (let a = i; a < f; a++) { const t = (a - i + 1) / (f - i + 1); for (let c = 0; c < 3; c++) fundo[(j * nx + a) * 3 + c] = mix(a0[c], b0[c], t); } i = f; } if (e) ant = e; }
  const X = nx + 2 * FORA, Y = ny + 2 * FORA_Y, folha = new Uint8Array(X * 2 * Y * 4), espelho = (i, j) => [vira(i - FORA, m.e, fx), vira(j - FORA_Y, 0, fy)];
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const [a, b] = espelho(i, j), o = cor(a, b), f = (b * nx + a) * 3, t = (j * X * 2 + i) * 4; for (let c = 0; c < 3; c++) { folha[t + c] = closesPx[o + c]; folha[t + X * 4 + c] = fundo[f + c]; } folha[t + 3] = folha[t + X * 4 + 3] = 255; }
  folhaPlano(X * 2, Y, folha); relevoFilmado(plano3.pessoa, X, Y, (i, j) => { const z = closesZ[cor(...espelho(i, j))]; return z >= 6 ? z * alto : -1; }, 0, z => 0.35 + z * 0.7, w, h, -FORA, FORA_Y, 0); relevoFilmado(plano3.fundo, X, Y, () => 0, -3.4, () => 0.1, w, h, -FORA, FORA_Y, X); return p;
}
function desenhaPlano(m, passada, fundo) { const p = plano3; if (fundo) desenhaCasca(p.fundo, p.tex, p.L, p.A, m, passada, [1, 1, 1, 0], null, 0.25); desenhaCasca(p.pessoa, p.tex, p.L, p.A, m, passada, [1, 1, 1, 0], null, 0); }
function desenhaClose3d(passada) { if (!closesPx) return; const p = CL[montagem.item.nome]; desenhaPlano(M4.poe([(p.F[0] + p.P[0] / 2 - 704) / 100, (529 - p.F[1] - p.P[1] / 2) / 100, -0.4], 0, E3), passada, true); }

// ---------- a faixa dos olhos entre os dois fios vermelhos ----------
let chaveOlhos = -1; const olhos3 = { y0: 0, y1: 0, f0: 0, f1: 0, sy: 1 };
function montaOlhos(T) {
  const o = OLHOS, meio = (o.fio[0][0] + o.fio[1][1] + 1) / 2, abre = suave(T, 0, 26), topo = meio + (o.fio[0][0] - meio) * abre, base = meio + (o.fio[1][1] + 1 - meio) * abre, fio = o.fio[0][1] - o.fio[0][0] + 1; olhos3.f0 = (529 - topo - fio / 2) / 100; olhos3.f1 = (529 - base + fio / 2) / 100; olhos3.sy = Math.max(0.02, (base - topo - 2 * fio) / (o.y1 - o.y0)); olhos3.y0 = topo + fio;
  const k = Math.floor(T / 90) % o.quadros.length; if (k === chaveOlhos) return; chaveOlhos = k; chaveClose = ''; const L = olhosImg.width, X = o.nx + 12, folha = new Uint8Array(X * o.ny * 4), em = (i, j) => ((k * o.ny + j) * L + (i < 0 ? -1 - i : i >= o.nx ? 2 * o.nx - 1 - i : i)) * 4;
  for (let j = 0; j < o.ny; j++) for (let i = 0; i < X; i++) { const q = em(i - 6, j), t = (j * X + i) * 4; for (let c = 0; c < 3; c++) folha[t + c] = olhosPx[q + c]; folha[t + 3] = 255; }
  folhaPlano(X, o.ny, folha); relevoFilmado(plano3.pessoa, X, o.ny, (i, j) => olhosZ[em(i - 6, j)] / 255 * 1.15, 0, () => 1.2, o.px / 100, o.py / 100, -6, 0, 0);
}
function desenhaOlhos3d(passada) {
  if (!olhosPx) return; const o = OLHOS, e = olhos3; desenhaPlano(M4.poe([(o.ox + o.px / 2 - 704) / 100, (529 - e.y0 - (o.oy + o.py / 2) * e.sy) / 100, -1.7], 0, [E3, E3 * e.sy, E3]), passada, false);
  desenhaMalha(fios3, M4.poe([0, e.f0, 0.25]), passada); desenhaMalha(fios3, M4.poe([0, e.f1, 0.25]), passada);
}

// ---------- fim de jogo: o coração grande bate, racha e se quebra em pedaços ----------
let partes3 = null, partiu = false;
function montarCoracaoGrande() {
  const c = voxCoracao(41, 38, 9), { nx, ny, nz, cheio } = c, racha = y => 20 + Math.round(((y >> 2) % 2 ? 1 : -1) * 2.2 + Math.sin(y * 0.7) * 1.4), cor = (k, x, y, z) => Math.abs(x - racha(y)) < 1 ? [70, 0, 6] : [226, 6, 20], rnd = sorteio(909); coracaoG = cascaVox(nx, ny, nz, cheio, (k, x, y, z) => [226, 6, 20], 20, 19, 9);
  const cent = Array.from({ length: 34 }, () => [rnd() * nx, rnd() * ny, rnd() * nz]), dono = new Uint8Array(cheio.length); for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (z * ny + y) * nx + x; if (!cheio[i]) continue; const lado = x < racha(y); let m = 1e9; cent.forEach((q, j) => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 + ((q[0] < 20) !== lado ? 400 : 0); if (d < m) { m = d; dono[i] = j + 1; } }); }
  partes3 = cent.map((q, j) => { const s = new Uint8Array(cheio.length); let n = 0; for (let i = 0; i < s.length; i++) if (dono[i] === j + 1) { s[i] = 1; n++; } return n < 20 ? null : { q, v: cascaVox(nx, ny, nz, s, cor, Math.round(q[0]), Math.round(q[1]), Math.round(q[2])) }; }).filter(Boolean);
}
function passoCoracaoGrande(dt) {
  const T = stateT; if (T < 60) partiu = false; if (T >= 90 && !partiu) { partiu = true; noise(0.3, 0.08); treme3 = 1.2; for (const p of partes3) { p.p = [0, 0, 0]; p.g = [0, 0, 0]; p.vel = [(p.q[0] - 20) * 0.11 + (Math.random() - 0.5), 1 + Math.random() * 3.2, (p.q[2] - 9) * 0.2 + (Math.random() - 0.5) * 2]; p.w = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5].map(v => v * 6); } }
  if (partiu) for (const p of partes3) { p.vel[1] -= 10 * dt; p.p = V.soma(p.p, V.vezes(p.vel, dt)); p.g = V.soma(p.g, V.vezes(p.w, dt)); const chao = -3.6 - (19 - p.q[1]) * 0.13; if (p.p[1] < chao) { p.p[1] = chao; p.vel = [p.vel[0] * 0.7, p.vel[1] * -0.3, p.vel[2] * 0.7]; p.w = V.vezes(p.w, 0.55); } }
}
function desenhaCoracaoGrande(passada) {
  const T = stateT, s = 0.13, mat = { rug: 0.24, passa: 0.1, bloco: 0.4, cor: 1 }, bate = 1 + 0.07 * Math.pow(Math.max(0, Math.sin(T * 0.16)), 6); if (T < 60) { desenhaVox(coracaoG, M4.poe([0, 0.4, 0], 0, bate), [s, s, s], passada, mat, [1, 1, 1, 0.12]); return; }
  const abre = partiu ? 0 : suave(T, 60, 90) * 0.1; for (const p of partes3) desenhaVox(p.v, M4.poe(V.soma([(p.q[0] - 20) * s + (p.q[0] < 20 ? -abre : abre), 0.4 + (19 - p.q[1]) * s, (p.q[2] - 9) * s], partiu ? p.p : [0, 0, 0]), partiu ? p.g[1] : 0, 1, partiu ? p.g[0] : 0, partiu ? p.g[2] : 0), [s, s, s], passada, mat, [1, 1, 1, 0.12]);
}

// ---------- letreiro final: letras maciças ----------
const letreiro3 = { pingo: [0, 0, 0.5], m: null, cam: { alvo: [2.55, 0.72, 0.25], d: 4.9, el: -0.58, az: 0.6, r: 0.5, tan: 0.42 } };
function fura(fora, furos) {                                  // costura cada furo no contorno: vira um polígono só
  let p = fora.slice(); for (const f0 of furos.slice().sort((a, b) => Math.max(...b.map(q => q[0])) - Math.max(...a.map(q => q[0])))) {
    const f = area2(f0) > 0 ? f0.slice().reverse() : f0.slice(); let m = 1e9, a = 0, b = 0; p.forEach((u, i) => f.forEach((v, j) => { const d = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; if (d < m) { m = d; a = i; b = j; } })); p = [...p.slice(0, a + 1), ...f.slice(b), ...f.slice(0, b + 1), ...p.slice(a)];
  } return p;
}
function montarLetreiro() {
  const m = new Malha(); let pingo = true; const pol = c => { const r = []; for (let i = 0; i < c.length; i += 2) { const q = [c[i], c[i + 1]], a = r[r.length - 1]; if (!a || Math.hypot(a[0] - q[0], a[1] - q[1]) > 1e-2) r.push(q); } if (Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1e-2) r.pop(); return r; };
  A.logo3d.linhas.forEach((l, li) => { const z0 = li === 2 ? 0.42 : 0, z1 = li === 2 ? 0.5 : 0.5; for (const { ch, c } of l) {
    const cs = c.map(pol), maior = cs.reduce((a, b) => Math.abs(area2(b)) > Math.abs(area2(a)) ? b : a), sinal = Math.sign(area2(maior)), solidos = cs.filter(q => Math.sign(area2(q)) === sinal), furos = cs.filter(q => Math.sign(area2(q)) !== sinal);
    for (const s of solidos) {
      if (ch === 'i' && s !== maior && li === 1 && pingo) { pingo = false; const x = s.reduce((t, q) => t + q[0], 0) / s.length, y = s.reduce((t, q) => t + q[1], 0) / s.length; letreiro3.pingo = [x, y, 0.5]; const n = 48, r = 0.2; m.pinta(MAT.liso, '#c80a34').placa(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319) * r, y + Math.sin(i / n * 6.28319) * r]), -0.12, 0.51, (u, v, h) => [u, v, h], [[0, 0.495], [0.012, 0.51]]); continue; }
      const f = area2(s) < 0 ? s.slice().reverse() : s, meus = s === maior ? furos : [], b = 0.008; m.pinta(MAT.metal, '#c9c9cf'); m.placa(f, z0, z1, (u, v, h) => [u, v, h], [[0, z1 - b], [b, z1]], false); for (const q of meus) m.placa(q, z0, z1, (u, v, h) => [u, v, h], [[0, z1]], false);
      m.pinta(MAT.liso, '#f2f0f3'); const topo = fura(recua(f, b), meus), ix = topo.map(q => m.vert([q[0], q[1], z1], [0, 0, 1])); for (const [i, j, k] of orelhas(topo)) m.tri(ix[i], ix[j], ix[k]);
    }
  } }); letreiro3.m = m.pronta();
}

// ---------- placar na tela, quando as caixas dos corações do cenário estão fora do quadro ----------
const COR8 = ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...'], placar2 = { hp: [4, 4], t: [9, 9] };
function desenhaPlacar2d(dt) {
  const e = CW, k = K; [hero.hp, villain.hp].forEach((n, s) => {
    if (n < placar2.hp[s]) placar2.t[s] = 0; placar2.hp[s] = n; placar2.t[s] += dt; const cw = 6.2, x0 = s ? W - 4 - cw * 4 : 4, y0 = 6, h = 11.5; sc.fillStyle = 'rgba(6,5,14,.78)'; sc.fillRect((x0 - 0.8) * e, (y0 - 1.5) * k, (cw * 4 + 1.6) * e, (h + 3) * k); sc.strokeStyle = 'rgba(180,176,200,.35)'; sc.lineWidth = Math.max(1, k * 0.4); sc.strokeRect((x0 - 0.8) * e, (y0 - 1.5) * k, (cw * 4 + 1.6) * e, (h + 3) * k);
    for (let i = 0; i < 4; i++) { const on = i < n, perde = i === n && placar2.t[s] < 0.7; if (perde && Math.floor(placar2.t[s] * 12) % 2) continue; COR8.forEach((l, y) => { for (let x = 0; x < 8; x++) if (l[x] === '#') { sc.fillStyle = on || perde ? (perde ? '#ffd0c8' : x === 1 && y === 1 || x === 2 && y === 1 ? '#ff7a70' : y > 3 || x > 5 ? '#b00010' : '#e3101c') : '#2c2935'; const px = (x0 + i * cw + 0.45 + x * 0.66) * e, py = (y0 + 1.2 + y * 1.32) * k; sc.fillRect(Math.floor(px), Math.floor(py), Math.ceil(0.66 * e), Math.ceil(1.32 * k)); } }); }
  });
}
