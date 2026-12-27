// ===================================================================
// Cenário em volume: a placa da visão geral projetada sobre os planos de profundidade (ferramentas/relevo/cenario.py)
// e as peças que se mexem (fogo, laje, jacaré, grade, corações, raio, estouro) em relevo
// ===================================================================
const R3 = A.relevo;                              // atlas_z, closes_z, olhos_z, pecas_z, mapa3d, fundo3d, planos3d
const BORDA = { x0: 1.7, x1: 167.2, y0: 1, y1: 235.4 };       // dentro disto a placa já está livre da moldura escura da tela
const espelha = (v, a, b) => { v = v < a ? 2 * a - v : v; v = v > b ? 2 * b - v : v; return clamp(v, a, b); };
const colDe = x => espelha(x, BORDA.x0, BORDA.x1), linDe = y => y < BORDA.y0 ? Math.min(2 * BORDA.y0 - y, BORDA.y1) : Math.min(y, BORDA.y1);   // fora do quadro a cena continua espelhada

let mapa = null, geo = null, tBuf = null, tFundo = null, tPecas = null, tPecasZ = null, tFogo = null, tFogoZ = null, tRaio = null, tImpacto = null, pecasZ = null, PCEN = null, PPEC = null, malhas = null;
const PLANO = {}; R3.planos.forEach((p, i) => { PLANO[p.n] = p; p.i = i; });
const PROF = { cortina: 0.8, pedra: 0.6, nuvem: 1 };          // quanto o relevo (0 a 1 no mapa) avança em cada plano

// profundidade de um plano na célula (x, y)
function zPlano(p, x, y) {
  if (p.sobre) return Math.max(clamp(p.a + p.b * x + p.c * y, p.lo, p.hi), zPlano(PLANO[p.sobre], x, y) + 0.35);
  if (!p.p) return clamp(p.a + p.b * x + p.c * y, p.lo, p.hi);
  const l = p.p; if (y <= l[0][0]) return l[0][1];
  for (let i = 1; i < l.length; i++) if (y <= l[i][0]) return mix(l[i - 1][1], l[i][1], (y - l[i - 1][0]) / (l[i][0] - l[i - 1][0]));
  return l[l.length - 1][1];
}
const zDe = (nome, x, y) => zPlano(PLANO[nome], x, y);

function montarCenario() {
  const X0 = -46, X1 = W + 46, Y0 = -26, Y1 = H + 26, nx = X1 - X0, ny = Y1 - Y0, P = R3.planos;
  const fora = P.map(p => /^(nuvem|poste|cano)/.test(p.n));          // só estas peças soltas se repetem fora do quadro
  const fr = new Uint8Array(nx * ny), sem = new Uint8Array(nx * ny), tr = new Uint8Array(nx * ny), re = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const cx = Math.floor(colDe(X0 + i + 0.5)), cy = Math.floor(linDe(Y0 + j + 0.5)), o = (cy * W + cx) * 4, k = j * nx + i;
    fr[k] = mapa[o]; tr[k] = mapa[o + 1]; sem[k] = fr[k] !== tr[k] ? 1 : 0;          // sem: aqui a frente cobre o fundo refeito
    if (sem[k] && !fora[fr[k]] && (X0 + i < 0 || X0 + i >= W || Y0 + j < 0 || Y0 + j >= H)) fr[k] = tr[k]; re[k] = mapa[o + 2] / 252;
  }
  const solta = P.map(p => p.esp !== undefined), prof = P.map(p => PROF[p.n] || 0);
  // z num canto da grade, visto do plano `id`: o relevo é a média das células do mesmo plano em volta do canto
  const canto = (qual, id, i, j) => {
    const p = P[id]; let z = zPlano(p, colDe(X0 + i), linDe(Y0 + j)); if (!prof[id]) return z;
    let s = 0, n = 0; for (let b = j - 1; b <= j; b++) for (let a = i - 1; a <= i; a++) if (a >= 0 && b >= 0 && a < nx && b < ny && qual[b * nx + a] === id) { s += re[b * nx + a]; n++; }
    return z + (n ? s / n : 0) * prof[id];
  };
  let v = new Float32Array(1 << 21), n = 0;
  const poe = (x, y, z, dx, dy, s, t) => { if (n + 7 > v.length) { const m = new Float32Array(v.length * 2); m.set(v); v = m; } const w = mundo(x, y, z); v[n++] = w[0]; v[n++] = w[1]; v[n++] = z; v[n++] = dx; v[n++] = dy; v[n++] = s; v[n++] = t; };
  const lado = (xa, ya, xb, yb, za0, za1, zb0, zb1, dx, dy, s, t) => { poe(xa, ya, za0, dx, dy, s, t); poe(xb, yb, za1, dx, dy, s, t); poe(xb, yb, zb1, dx, dy, s, t); poe(xa, ya, zb0, dx, dy, s, t); };
  const DEITA = 0.72, CIMA = 0.88, BAIXO = 0.5;                  // sombra das laterais, que a câmera de referência não vê
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = X0 + i, y = Y0 + j, id = tr[k], t = sem[k];
    const a = canto(tr, id, i, j), b = canto(tr, id, i + 1, j), c = canto(tr, id, i + 1, j + 1), d = canto(tr, id, i, j + 1);
    poe(x, y, a, 0, 0, 1, t); poe(x + 1, y, b, 0, 0, 1, t); poe(x + 1, y + 1, c, 0, 0, 1, t); poe(x, y + 1, d, 0, 0, 1, t);
    if (i + 1 < nx && tr[k + 1] !== id) {                       // degrau entre planos vizinhos: a parede é do que está mais perto
      const q = tr[k + 1], e = canto(tr, q, i + 1, j), f = canto(tr, q, i + 1, j + 1), dif = (b + c - e - f) / 2;
      if (Math.abs(b - e) + Math.abs(c - f) > 0.04) lado(x + 1, y, x + 1, y + 1, b, c, e, f, dif > 0 ? -0.5 : 0.5, 0, DEITA, dif > 0 ? t : sem[k + 1]);
    }
    if (j + 1 < ny && tr[k + nx] !== id) {
      const q = tr[k + nx], e = canto(tr, q, i, j + 1), f = canto(tr, q, i + 1, j + 1), dif = (d + c - e - f) / 2;
      if (Math.abs(d - e) + Math.abs(c - f) > 0.04) lado(x, y + 1, x + 1, y + 1, d, c, e, f, 0, dif > 0 ? -0.5 : 0.5, dif > 0 ? BAIXO : CIMA, dif > 0 ? t : sem[k + nx]);
    }
    if (!solta[fr[k]]) continue;                                       // peça solta: a frente e a espessura
    const s = fr[k], esp = P[s].esp, A0 = canto(fr, s, i, j), B0 = canto(fr, s, i + 1, j), C0 = canto(fr, s, i + 1, j + 1), D0 = canto(fr, s, i, j + 1);
    poe(x, y, A0, 0, 0, 1, 0); poe(x + 1, y, B0, 0, 0, 1, 0); poe(x + 1, y + 1, C0, 0, 0, 1, 0); poe(x, y + 1, D0, 0, 0, 1, 0);
    if (i && fr[k - 1] !== s) lado(x, y, x, y + 1, A0, D0, A0 - esp, D0 - esp, 0.5, 0, DEITA, 0);
    if (i + 1 < nx && fr[k + 1] !== s) lado(x + 1, y, x + 1, y + 1, B0, C0, B0 - esp, C0 - esp, -0.5, 0, DEITA, 0);
    if (j && fr[k - nx] !== s) lado(x, y, x + 1, y, A0, B0, A0 - esp, B0 - esp, 0, 0.5, CIMA, 0);
    if (j + 1 < ny && fr[k + nx] !== s) lado(x, y + 1, x + 1, y + 1, D0, C0, D0 - esp, C0 - esp, 0, -0.5, BAIXO, 0);
  }
  const quads = n / 28, idx = new Uint32Array(quads * 6);
  for (let q = 0; q < quads; q++) idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
  const vao3 = gl.createVertexArray(); gl.bindVertexArray(vao3);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, n), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  [[0, 3, 0], [1, 4, 12]].forEach(([i, m, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, m, gl.FLOAT, false, 28, o); });
  gl.bindVertexArray(null);
  geo = { vao: vao3, n: idx.length };
}

// o véu cobre o cenário e as peças, não os atores: clarão do raio e o escuro da pausa e do fim de jogo
const VEU = `
uniform vec4 uClarao; uniform vec4 uEscuro;
vec3 veu(vec3 c) { return mix(mix(c, uClarao.rgb, uClarao.a), uEscuro.rgb, uEscuro.a); }
`;
function programasCenario() {
  PCEN = programa(`
layout(location=0) in vec3 aP; layout(location=1) in vec4 aD;
out vec3 vP; out vec3 vD; flat out int vT;
void main() { vP = aP; vD = aD.xyz; vT = int(aD.w); gl_Position = projeta(aP); }`, VEU + `
in vec3 vP; in vec3 vD; flat in int vT; out vec4 cor;
uniform sampler2D tBuf, tFundo; uniform float uPasso;
const vec4 B = vec4(${BORDA.x0}, ${BORDA.x1}, ${BORDA.y0.toFixed(1)}, ${BORDA.y1});
const vec3 ESC = vec3(${hexToRgb(HD.agua.escuro).join('.,')}.) / 255., CLA = vec3(${hexToRgb(HD.agua.claro).join('.,')}.) / 255.;
void main() {
  vec2 c = celula(vP) + vD.xy;
  if (c.x < B.x) c.x = 2. * B.x - c.x; if (c.x > B.y) c.x = 2. * B.y - c.x;
  if (c.y < B.z) c.y = 2. * B.z - c.y; c.y = min(c.y, B.w);
  vec2 uv = c / vec2(${W}., ${H}.);
  vec3 k = texture(tBuf, uv, -.6).rgb;
  if (vT == 1) {                                               // atrás das peças soltas; no vazado passa o rio
    vec4 f = texture(tFundo, uv, -.6); vec2 p = c * vec2(${HX}., ${HY}.);
    bool perto = c.x > ${AGUA[1].x}. && c.y > ${AGUA[1].y}.; float fx = perto ? ${AGUA[1].faixa}. : ${AGUA[0].faixa}., y0 = perto ? ${AGUA[1].y * HY}. : ${AGUA[0].y * HY}.;
    vec3 agua = mod(p.y - y0 + floor(uPasso * fx / 6. + .5), 2. * fx) < fx ? CLA : ESC;
    k = mix(agua, f.rgb, f.a);
  }
  cor = vec4(veu(k * vD.z), 1.);
}`);
  // peça: uma malha de grade erguida pelo relevo da própria figura
  PPEC = programa(`
layout(location=0) in vec2 aG;
uniform vec4 uRet, uFonteZ; uniform vec3 uZ; uniform float uAmp, uRecuo, uAlem; uniform sampler2D tRelevo;
out vec3 vP;
void main() {
  vec2 c = uRet.xy + (aG * (1. + 2. * uAlem) - uAlem) * uRet.zw; float z = uZ.x + uZ.y * c.x + uZ.z * c.y + uRecuo;
  if (uAmp != 0.) z += uAmp * textureLod(tRelevo, uFonteZ.xy + aG * uFonteZ.zw, 0.).r;
  vP = mundo(c, z); gl_Position = projeta(vP);
}`, VEU + `
in vec3 vP; out vec4 cor;
uniform vec4 uRet, uFonte; uniform float uSombra, uCorte, uAlfa; uniform bool uSolta; uniform sampler2D tCor;
void main() {
  vec2 q = (celula(vP) - uRet.xy) / uRet.zw; vec2 px = vec2(textureSize(tCor, 0)), m = .5 / (uFonte.zw * px);
  vec4 k = texture(tCor, uFonte.xy + clamp(q, m, 1. - m) * uFonte.zw, -.6);
  if (uSolta) k *= smoothstep(uCorte, uCorte * 2., max(k.r, max(k.g, k.b)));                // letreiro sobre preto: só a parte clara tem corpo
  if (k.a < max(uCorte, .02)) discard;
  cor = vec4(veu(k.rgb / k.a * uSombra) * k.a, k.a) * uAlfa;
}`);
  malhas = [[88, 68], [20, 24]].map(([a, b]) => {
    const p = [], ix = []; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) p.push(i / a, j / b);
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const o = j * (a + 1) + i; ix.push(o, o + 1, o + a + 2, o, o + a + 2, o + a + 1); }
    const o = gl.createVertexArray(); gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao: o, n: ix.length };
  });
}

async function carregarCenario3d() {
  const [m, f, z] = await Promise.all([imagem(R3.mapa), imagem(R3.fundo), imagem(R3.pecas_z)]);
  mapa = bytes(m); pecasZ = z;
  programasCenario(); montarCenario();
  tBuf = textura(buf, { mip: true }); tFundo = textura(f, { mip: true }); tPecas = textura(pecasImg, { pre: true, mip: true }); tPecasZ = textura(z);
  tFogo = textura(cFogo, { pre: true, mip: true }); tFogoZ = textura(cFogoZ); tRaio = textura(RAIO_IMG, { pre: true, filtro: gl.NEAREST }); tImpacto = textura(IMPACTO_IMG, { pre: true, filtro: gl.NEAREST });
}

// ---------- o que muda na placa: rio, esteiras, alçapão, vão. Só repinta e reenvia quando algo mudou. ----------
let chaveBuf = '';
function pintaCena() {
  const step = Math.floor(frame / STEP_FRAMES), k = [step, alcapaoQuadro(), vao.abre].join();
  if (k === chaveBuf) return; chaveBuf = k;
  drawAgua(step); g.drawImage(placaImg, 0, 0, W, H); drawAlcapao(alcapaoQuadro());
  for (const nome in HD.esteiras) drawEsteira(HD.esteiras[nome], nome, step);
  drawTrilho(step); if (vao.abre > 0) drawVao(vao.abre);
  pinta(tBuf, buf);
}
// o fogo, na folha dele: as mesmas colunas do original, com o relevo ao lado
const FOGO_L = A.layers.fire.x, FOGO_T = A.layers.fire.y;
const cFogo = document.createElement('canvas'), cFogoZ = document.createElement('canvas'); cFogo.width = 86 * HX; cFogo.height = 68 * HY; cFogoZ.width = 172; cFogoZ.height = 68;
let chaveFogo = '';
function pintaFogo() {
  const jogo = state === 'play' || state === 'over', pe = FOGO.y - FOGO_T, l = jogo ? fatiasDoFogo(playFrames) : [{ k: Math.floor(frame / STEP_FRAMES) % 12, c0: 0, n: 86, f: 1, tudo: true }];
  const k = l.map(q => [q.k, q.c0, q.f]).join(';') + jogo; if (k === chaveFogo) return; chaveFogo = k;
  for (const [c, img, ex, ey, e] of [[cFogo, pecasImg, HX, HY, 1], [cFogoZ, pecasZ, 2, 1, 4]]) {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = false;
    for (const q of l) { const p = PC['fogo.' + q.k], h = q.tudo ? 68 : pe; x.drawImage(img, (p.sx + q.c0 * HX) / e, p.sy / e, q.n * HX / e, h * HY / e, q.c0 * ex, (h - h * q.f) * ey, q.n * ex, h * q.f * ey); }
  }
  pinta(tFogo, cFogo); pinta(tFogoZ, cFogoZ);
}

const veus = { clarao: [1, 0.98, 0.843, 0], escuro: [4 / 255, 3 / 255, 10 / 255, 0] };
function poeVeus(u) { gl.uniform4fv(u.uClarao, veus.clarao); gl.uniform4fv(u.uEscuro, veus.escuro); }
function desenhaCenario() {
  const u = PCEN.usa(); poeCamera(u, 0); poeVeus(u); liga(u.tBuf, 0, tBuf); liga(u.tFundo, 1, tFundo); gl.uniform1f(u.uPasso, Math.floor(frame / STEP_FRAMES) % 12);
  gl.disable(gl.BLEND); gl.bindVertexArray(geo.vao); gl.drawElements(gl.TRIANGLES, geo.n, gl.UNSIGNED_INT, 0);
}
// desenha uma peça. o: ret [coluna, linha, largura, altura]; tex e fonte [x, y, w, h] (0 a 1); z [a, b, c]: a + b·coluna + c·linha;
// alem: quanto a figura passa do ret, esticando a beirada; alt/fonteZ/amp: relevo; copias: [recuo, sombra, amp, corte] de trás para a frente; frente: ver uFrente
function peca3(o) {
  const u = PPEC.usa(); poeCamera(u, o.frente || 0); poeVeus(u);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  liga(u.tCor, 0, o.tex); liga(u.tRelevo, 1, o.alt || tPecasZ);
  gl.uniform4fv(u.uRet, o.ret); gl.uniform4fv(u.uFonte, o.fonte || [0, 0, 1, 1]); gl.uniform4fv(u.uFonteZ, o.fonteZ || o.fonte || [0, 0, 1, 1]); gl.uniform3fv(u.uZ, o.z);
  gl.uniform1f(u.uAlem, o.alem || 0); gl.uniform1f(u.uCorte, o.corte || 0); gl.uniform1i(u.uSolta, o.solta ? 1 : 0); gl.uniform1f(u.uAlfa, o.alfa === undefined ? 1 : o.alfa);
  const m = malhas[o.fina ? 0 : 1]; gl.bindVertexArray(m.vao);
  for (const [recuo, sombra, amp, corte] of o.copias) { gl.uniform1f(u.uCorte, corte || o.corte || 0); gl.uniform1f(u.uRecuo, recuo); gl.uniform1f(u.uSombra, sombra); gl.uniform1f(u.uAmp, amp || 0); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
}
// camadas empilhadas que dão espessura a uma figura chata
const pilha = (n, passo, sombra, frente) => { const l = []; for (let i = n; i >= 1; i--) l.push([-i * passo, sombra, 0]); l.push(frente || [0, 1, 0]); return l; };
const naFolha = p => [p.sx / pecasImg.width, p.sy / pecasImg.height, p.sw / pecasImg.width, p.sh / pecasImg.height];
const daFolha = (nome, dx, dy, o) => { const p = PC[nome]; peca3(Object.assign({ tex: tPecas, fonte: naFolha(p), ret: [p.x + (dx || 0), p.y + (dy || 0), p.w, p.h] }, o)); };
const Z_GRADE = [28.7, -0.3625, 0], Z_LAJE = [-40.5, 0, 0.211];
const COPIAS_GRADE = [[-1.7, 0.3], [-1.55, 0.36], ...pilha(4, 0.13, 0.62)];
function desenhaPecas() {
  const jogo = state === 'play' || state === 'over', step = Math.floor(frame / STEP_FRAMES);
  daFolha('laje', (jogo ? Math.round(lajeMeio(playFrames)) : LAJE_VIDEO[step % 12]) - 43, 0, { z: Z_LAJE, frente: 4.2, copias: pilha(3, 0.16, 0.6) });
  pintaFogo();
  peca3({ tex: tFogo, alt: tFogoZ, ret: [FOGO_L, FOGO_T, 86, 68], z: [5.4, 0, 0], frente: 6.5, fina: true, copias: [[-2.2, 0.92, 0.5, 0.92], [-1, 0.96, 0.5, 0.92], [0, 1, 0.6]] });       // três fileiras de chamas no fundo do fosso
  daFolha('jacare.' + JACARE[crocFrame()], 0, 0, { z: [-0.4, 0, 0], frente: 4.5, fina: true, copias: [[-0.1, 0.6, -1], ...pilha(3, 0.12, 0.7), [0, 1, 1.3]] });
  daFolha('grade', 0, Math.round(gradeDy()), { z: Z_GRADE, frente: 3, copias: COPIAS_GRADE });
  const vidas = [state === 'intro' ? 4 : hero.hp, state === 'intro' ? 4 : villain.hp];
  for (let s = 0; s < 2; s++) for (let k = 0; k < vidas[s]; k++) daFolha('coracao.' + (s ? 'd' : 'e') + k, 0, 0, { z: [-10.55, 0, 0], frente: 0.2, copias: [[0, 1, 1.5]] });
}
// golpe e raio: figuras da abertura com espessura, por cima do cenário e atrás dos atores, como no original
function desenhaGraficos() {
  for (const e of estouros) if (e.t < 5 || (e.t >> 1) % 2 === 0) {
    const esc = e.t < 3 ? 0.35 + e.t * 0.08 : 0.55, w = Math.round(IMPACTO_IMG.width * esc), h = Math.round(IMPACTO_IMG.height * esc);
    peca3({ tex: tImpacto, ret: [Math.round(e.x - w / 2), Math.round(e.y - h / 2), w, h], z: [1.4, 0, 0], frente: 5.2, corte: 0.5, copias: pilha(5, 0.12, 0.6) });
  }
  if (raio && raio.t < 30 && (raio.t >> 1) % 3 !== 2) {
    const x = (VAO.x0 + VAO.x1) / 2, w = RAIO_IMG.width, h = RAIO_IMG.height;
    peca3({ tex: tRaio, ret: [Math.round(x - w / 2), Math.round(62 - h), w, h], z: [-7.6, 0, 0], frente: 5, corte: 0.5, copias: pilha(6, 0.12, 0.7) });
  }
}
