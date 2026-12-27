// ===================================================================
// Atores em volume: os quadros do vídeo, os mesmos do original, com cada bloco do mosaico virando um bloco de verdade.
// A cor de cada bloco é a do vídeo; a altura vem do relevo medido no próprio quadro (ferramentas/relevo/relevo.py). Blocos
// vizinhos do mesmo volume se encostam numa superfície contínua; onde o corpo dá um salto (braço na frente do peito, contorno) há lateral.
// Aqui também: planos fechados, olhos da abertura, coração do fim de jogo e cacos.
// ===================================================================
const NI = 17;                                   // por bloco: x, y, largura, altura (células), z dos 4 cantos da frente, z de trás, laterais, r, g, b, a, cor da lateral
let PCAIXA = null, caixa = null, tBlocos = null, inst = new Float32Array(NI * 16384), nInst = 0;
let closesPx = null, closesZ = null, olhosPx = null, olhosZ = null;

function montarCaixas() {
  // modo 0: cor lisa do bloco; 1: frente com a maciez do original (mistura só na passagem para o vizinho); 2: frente pintada pela tela `buf`
  PCAIXA = programa(`
layout(location=0) in vec4 aV; layout(location=1) in vec4 aR; layout(location=2) in vec4 aZ; layout(location=3) in vec4 aC; layout(location=4) in vec2 aT; layout(location=5) in vec3 aL;
out vec3 vP; flat out vec4 vC; flat out vec3 vL; flat out float vS;
const float LUZ[5] = float[5](1., .72, .72, .88, .5);       // frente, esquerda, direita, cima, baixo
void main() {
  float zf = aV.y < .5 ? (aV.x < .5 ? aZ.x : aZ.y) : (aV.x < .5 ? aZ.w : aZ.z);
  int lado = int(aV.w); vP = mundo(aR.xy + aV.xy * aR.zw, aV.z > .5 ? zf : aT.x); vS = LUZ[lado]; vC = aC / 255.; vL = aL / 255.;
  gl_Position = projeta(vP); if (lado > 0 && (int(aT.y) & (1 << (lado - 1))) == 0) gl_Position = vec4(2., 2., 2., 1.);
}`, `
in vec3 vP; flat in vec4 vC; flat in vec3 vL; flat in float vS; out vec4 cor;
uniform int uModo, uPasse; uniform vec4 uGrade; uniform ivec2 uTam; uniform float uMacio, uAlfa, uVira; uniform vec2 uCorteY; uniform sampler2D tCor;
vec4 bloco(ivec2 p) { return any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, uTam)) ? vec4(0.) : texelFetch(tCor, p, 0); }
void main() {
  vec2 c = celula(vP); if (c.y < uCorteY.x || c.y > uCorteY.y) discard;
  vec4 k = vec4(vS > .99 ? vC.rgb : vL * vS, 1.);
  if (vS > .99) {
    if (uModo == 1) {
      vec2 q = (c - uGrade.xy) / uGrade.zw - .5, i = floor(q), t = clamp((q - i - .5) / uMacio + .5, 0., 1.); ivec2 p = ivec2(i);
      k = mix(mix(bloco(p), bloco(p + ivec2(1, 0)), t.x), mix(bloco(p + ivec2(0, 1)), bloco(p + ivec2(1, 1)), t.x), t.y);
    } else if (uModo == 2) k = vec4(texture(tCor, c / vec2(${W}., ${H}.)).rgb, 1.);
    k.rgb = mix(k.rgb, vL * k.a, uVira * step(.5, vC.a));
    if (uPasse == 0 ? k.a < .995 : uPasse == 1 ? (k.a >= .995 || k.a < .01) : k.a < .01) discard;
  } else if (uPasse == 1) discard;
  cor = k * uAlfa;
}`);
  // cinco faces (as costas nunca aparecem): x, y, frente?, face
  const f = [[[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1], 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0], 1], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1], 2], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], 3], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0], 4]];
  const v = [], ix = []; f.forEach((q, i) => { for (let k = 0; k < 4; k++) v.push(...q[k], q[4]); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const o = gl.createVertexArray(); gl.bindVertexArray(o);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 4, 16], [4, 2, 32], [3, 4, 40], [5, 3, 56]].forEach(([i, n, d]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, NI * 4, d); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null); caixa = { vao: o, b, n: ix.length, cap: inst.length };
  tBlocos = textura(null, { filtro: gl.NEAREST, w: 1, h: 1 });
}
function poe(x, y, w, h, za, zb, zc, zd, zt, faces, r, g, b, a, lr, lg, lb) {
  const o = nInst * NI; if (o + NI > inst.length) { const m = new Float32Array(inst.length * 2); m.set(inst); inst = m; }
  inst[o] = x; inst[o + 1] = y; inst[o + 2] = w; inst[o + 3] = h; inst[o + 4] = za; inst[o + 5] = zb; inst[o + 6] = zc; inst[o + 7] = zd; inst[o + 8] = zt; inst[o + 9] = faces;
  inst[o + 10] = r; inst[o + 11] = g; inst[o + 12] = b; inst[o + 13] = a; inst[o + 14] = lr; inst[o + 15] = lg; inst[o + 16] = lb; nInst++;
}
const poeCaixa = (x, y, w, h, zf, zt, r, g, b) => poe(x, y, w, h, zf, zf, zf, zf, zt, zf > zt ? 15 : 0, r, g, b, 255, r, g, b);
// bloco k da última superfície calculada, com a frente a partir de z0
const poeBloco = (x, y, w, h, z0, k, zt, r, g, b, lr, lg, lb) => poe(x, y, w, h, z0 + cantos[k * 4], z0 + cantos[k * 4 + 1], z0 + cantos[k * 4 + 2], z0 + cantos[k * 4 + 3], zt, lados[k], r, g, b, 255, lr === undefined ? r : lr, lg === undefined ? g : lg, lb === undefined ? b : lb);
// Superfície de um relevo de nx × ny blocos (alt(i, j) < 0 = vazio): a altura dos 4 cantos de cada bloco é a média dos blocos em volta
// do canto que são do mesmo volume (diferença até `salto`), e há lateral só onde o vizinho fica mais atrás ou não existe.
let cantos = new Float32Array(4 * 64 * 96), lados = new Uint8Array(64 * 96);
function superficie(nx, ny, alt, salto) {
  if (lados.length < nx * ny) { cantos = new Float32Array(4 * nx * ny); lados = new Uint8Array(nx * ny); }
  const em = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny ? alt(i, j) : -1;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const z = alt(i, j), k = (j * nx + i) * 4; if (z < 0) { cantos[k] = cantos[k + 1] = cantos[k + 2] = cantos[k + 3] = -99; continue; }
    const e = em(i - 1, j), d = em(i + 1, j), c = em(i, j - 1), b = em(i, j + 1);
    for (let q = 0; q < 4; q++) {                               // em cima à esquerda, à direita, embaixo à direita, à esquerda
      const dir = q === 1 || q === 2, baixo = q > 1, v1 = dir ? d : e, v2 = baixo ? b : c, v3 = em(dir ? i + 1 : i - 1, baixo ? j + 1 : j - 1); let s = z, n = 1;
      if (v1 >= 0 && Math.abs(v1 - z) < salto) { s += v1; n++; } if (v2 >= 0 && Math.abs(v2 - z) < salto) { s += v2; n++; } if (v3 >= 0 && Math.abs(v3 - z) < salto) { s += v3; n++; }
      cantos[k + q] = s / n;
    }
  }
  const atras = (k, a, b, o, c, d) => cantos[k + a] - cantos[o + c] > 0.02 || cantos[k + b] - cantos[o + d] > 0.02;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = (j * nx + i) * 4, L = nx * 4; if (cantos[k] === -99) continue;
    lados[k >> 2] = (!i || atras(k, 0, 3, k - 4, 1, 2) ? 1 : 0) | (i === nx - 1 || atras(k, 1, 2, k + 4, 0, 3) ? 2 : 0) | (!j || atras(k, 0, 1, k - L, 3, 2) ? 4 : 0) | (j === ny - 1 || atras(k, 3, 2, k + L, 0, 1) ? 8 : 0);
  }
}
function enviaCaixas(ini = 0, n = nInst) {                     // manda n blocos a partir do ini; são eles que o próximo desenho usa
  gl.bindBuffer(gl.ARRAY_BUFFER, caixa.b);
  if (inst.length > caixa.cap) { gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); caixa.cap = inst.length; }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst.subarray(ini * NI, (ini + n) * NI)); nInst = n;
}
// o: modo, frente, tex, grade [coluna, linha, largura e altura do bloco], tam [nx, ny], alfa, corte [linha de cima, de baixo]
function desenhaCaixas(o) {
  if (!nInst) return;
  const u = PCAIXA.usa(); poeCamera(u, o.frente || 0, o.presa); liga(u.tCor, 0, o.tex || tBlocos);
  gl.uniform1i(u.uModo, o.modo); gl.uniform4fv(u.uGrade, o.grade || [0, 0, 1, 1]); gl.uniform2iv(u.uTam, o.tam || [1, 1]); gl.uniform1f(u.uMacio, o.macio || 1e-3); gl.uniform2fv(u.uCorteY, o.corte || [-1e4, 1e4]);
  const al = o.alfa === undefined ? 1 : o.alfa; gl.uniform1f(u.uAlfa, al); gl.uniform1f(u.uVira, o.vira || 0);
  gl.bindVertexArray(caixa.vao); const vai = p => { gl.uniform1i(u.uPasse, p); gl.drawElementsInstanced(gl.TRIANGLES, caixa.n, gl.UNSIGNED_SHORT, 0, nInst); };
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (al < 1) {                                  // ator meio transparente (pausa): primeiro a profundidade, para não se ver por dentro
    gl.colorMask(false, false, false, false); vai(0); gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND); gl.depthFunc(gl.LEQUAL); vai(2);
  } else { gl.disable(gl.BLEND); vai(0); if (o.modo === 1) { gl.enable(gl.BLEND); gl.depthMask(false); vai(1); gl.depthMask(true); } }
}

// ---------- profundidade de cada ator: a do piso em que ele está ----------
const Z_PISO = {
  pier: (x, y) => zDe('pier', x, y), fosso: () => 6.6, escadaE: () => 5, patamar: () => 5.8, vfloor: () => 0.05, crocLedge: () => 0.1,
  ledgeR: (x, y) => zDe('chaoD', x, y), rolante: (x, y) => zDe('rolante', x, y), roof: (x, y) => zDe('teto', x, y),
};
const zAtor = { hero: 8, vil: 0.05, girl: -7.7, duo: -8 };
function alvoZ(quem) {
  if (quem === 'vil') return 0.05;
  if (quem !== 'hero') return zDe('teto', 30, 60);
  const h = hero; if (h.lifting) return mix(7.2, 1.2, clamp((LIFT.bottom - h.y) / (LIFT.bottom - LIFT.top), 0, 1));
  return h.ground && Z_PISO[h.ground.id] ? Z_PISO[h.ground.id](h.x, h.y) : zAtor.hero;       // no ar fica na profundidade de onde saiu
}
function passoZ(ja) { for (const q in zAtor) zAtor[q] = ja ? alvoZ(q) : mix(zAtor[q], alvoZ(q), 0.2); }

const FRENTE_ATOR = { girl: 6.5, vil: 7, duo: 7.5, hero: 9 };
const RELEVO_ATOR = 20 / 255 * PXA * PX_CEL * UX;             // valor do atlas_z → unidades do mundo
let corAtor = new Uint8Array(4 * 64 * 96), zBloco = new Float32Array(64 * 96), corLado = new Int32Array(64 * 96);
// Na beirada do corpo o vídeo mistura um pouco do roxo do fundo. De frente isso faz parte do quadro; de lado, a beirada vira a lateral
// do corpo, e aí ela toma a cor do bloco limpo mais próximo na mesma linha (corLado: que bloco dá a cor).
function limpaBeirada(nw, nh) {
  const suja = k => corAtor[k * 4 + 2] > corAtor[k * 4 + 1] + 8 && corAtor[k * 4 + 2] > corAtor[k * 4] * 0.6;
  for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) {
    const k = j * nw + i; corLado[k] = k; if (zBloco[k] < 0 || !suja(k)) continue;
    for (let d = 1; d < 9; d++) { const e = i - d >= 0 && zBloco[k - d] >= 0 && !suja(k - d), f = i + d < nw && zBloco[k + d] >= 0 && !suja(k + d); if (e || f) { corLado[k] = e && (!f || zBloco[k - d] > zBloco[k + d]) ? k - d : k + d; break; } }
  }
}
function desenhaAtor3d(a, alfa) {
  const m = mosaico(a.id, a.x * OVX, a.y * OVY, a.flip, a.esc); if (!m) return;
  const { bx0, by0, nw, nh } = m, n = nw * nh, z0 = zAtor[a.quem] + 0.15;
  if (corAtor.length < n * 4) { corAtor = new Uint8Array(n * 4); zBloco = new Float32Array(n); corLado = new Int32Array(n); }
  for (let k = 0; k < n; k++) {
    const o = k * NB, cob = blocos[o + 3]; corAtor[k * 4 + 3] = 0; corAtor[k * 4] = corAtor[k * 4 + 1] = corAtor[k * 4 + 2] = 0; zBloco[k] = -1;
    if (cob < COBRE) continue;
    const inv = 1 / blocos[o + 4]; corAtor[k * 4] = blocos[o] * inv + 0.5; corAtor[k * 4 + 1] = blocos[o + 1] * inv + 0.5; corAtor[k * 4 + 2] = blocos[o + 2] * inv + 0.5; corAtor[k * 4 + 3] = 255;
    zBloco[k] = blocos[o + 5] / cob * RELEVO_ATOR * a.esc;
  }
  nInst = 0; superficie(nw, nh, (i, j) => zBloco[j * nw + i], 0.55); limpaBeirada(nw, nh);
  const w = LX * PX_CEL, h = LY * PY_CEL;
  for (let j = -1; j <= nh; j++) for (let i = -1; i <= nw; i++) {
    const k = j * nw + i, x = (bx0 + i) * w, y = (by0 + j) * h;
    if (i >= 0 && j >= 0 && i < nw && j < nh && zBloco[k] >= 0) { const o = k * 4, l = corLado[k] * 4; poeBloco(x, y, w, h, z0, k, z0 - 0.75 * zBloco[k] - 0.12, corAtor[o], corAtor[o + 1], corAtor[o + 2], corAtor[l], corAtor[l + 1], corAtor[l + 2]); continue; }
    let s = 0, c = 0;                            // em volta do corpo, a passagem macia para o fundo (sem volume)
    for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const x1 = i + e, y1 = j + b; if (x1 >= 0 && y1 >= 0 && x1 < nw && y1 < nh && zBloco[y1 * nw + x1] >= 0) { s += zBloco[y1 * nw + x1]; c++; } }
    if (c) { const z = z0 + s / c; poe(x, y, w, h, z, z, z, z, z, 0, 0, 0, 0, 0, 0, 0, 0); }
  }
  pinta(tBlocos, corAtor.subarray(0, n * 4), nw, nh); enviaCaixas();
  desenhaCaixas({ modo: 1, frente: FRENTE_ATOR[a.quem], grade: [bx0 * w, by0 * h, w, h], tam: [nw, nh], macio: crt ? 0.5 * maciez() : 1e-3, vira: 1 - maciez(), alfa });
}
function desenhaAtores3d() { const al = actorAlpha(); if (al > 0 && atlasData) for (const a of atoresEmCena()) desenhaAtor3d(a, al); }

// ---------- planos fechados: os blocos do plano em relevo, na frente do fundo do próprio plano ----------
const FORA = 7, FORA_Y = 5;                      // blocos espelhados em volta do quadro, para a câmera poder balançar
let chaveClose = '', nClose = 0, nMoldura = 0;
// a borda preta da tela da TV aparece nos blocos da beirada: fica presa ao quadro, e atrás dela a cena continua espelhada.
// Conta, por plano, quantas colunas e linhas da beirada são ela (bem mais escuras que as vizinhas de dentro, na média do plano).
const molduras = {};
function molduraDe(nome) {
  if (molduras[nome]) return molduras[nome];
  const p = CL[nome], { nx, ny } = p, L = closesImg.width, qs = [...new Set(p.q)], col = new Float64Array(nx), lin = new Float64Array(ny);
  for (const q of qs) { const [sx, sy] = CLPOS[q]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = ((sy + j) * L + sx + i) * 4, l = closesPx[o] + closesPx[o + 1] + closesPx[o + 2]; col[i] += l / ny; lin[j] += l / nx; } }
  const conta = v => { const dentro = (v[4] + v[5] + v[6] + v[7]) / 4; let n = 0; for (let i = 0; i < 4; i++) if (v[i] < dentro * 0.5) n = i + 1; return n; };
  return molduras[nome] = { e: conta(col), d: conta(col.slice().reverse()), b: Math.min(2, conta(lin.slice().reverse())) };
}
function montaClose() {
  const it = montagem.item, p = CL[it.nome], v = clamp(quadroVideo(), p.a, p.b), q = p.q[v - p.a], k = it.nome + q;
  if (k === chaveClose) return; chaveClose = k;
  const [sx, sy] = CLPOS[q], { nx, ny } = p, L = closesImg.width, w = p.P[0] * PX_CEL, h = p.P[1] * PY_CEL, x0 = p.F[0] * PX_CEL, y0 = p.F[1] * PY_CEL;
  const alto = 0.25 / 255 * nx * w * UX * 0.8, FUNDO = -3.2; nInst = 0;
  const cor = (i, j) => ((sy + j) * L + sx + i) * 4, m = molduraDe(it.nome), fx = nx - m.d, fy = ny - m.b;
  const vira = (i, a, f) => i < a ? 2 * a - 1 - i : i >= f ? 2 * f - 1 - i : i;
  // o que está atrás da pessoa: cada linha continua de um lado ao outro com as cores do fundo mais próximas
  const fundo = new Uint8Array(nx * ny * 3); let ant = [6, 4, 14];
  for (let j = 0; j < ny; j++) {
    let i = 0, e = null;
    while (i < nx) {
      const o = cor(i, j); if (closesZ[o] < 6) { e = [closesPx[o], closesPx[o + 1], closesPx[o + 2]]; fundo.set(e, (j * nx + i) * 3); i++; continue; }
      let f = i; while (f < nx && closesZ[cor(f, j)] >= 6) f++;
      const d = f < nx ? [closesPx[cor(f, j)], closesPx[cor(f, j) + 1], closesPx[cor(f, j) + 2]] : null, A0 = e || d || ant, B0 = d || e || ant;
      for (let a = i; a < f; a++) { const t = (a - i + 1) / (f - i + 1); for (let c = 0; c < 3; c++) fundo[(j * nx + a) * 3 + c] = mix(A0[c], B0[c], t); }
      i = f;
    }
    if (e) ant = e;
  }
  const nX = nx + 2 * FORA, de = (i, j) => cor(vira(i - FORA, m.e, fx), vira(j - FORA_Y, 0, fy)), B = FUNDO + 1.2;
  superficie(nX, ny + 2 * FORA_Y, (i, j) => { const z = closesZ[de(i, j)]; return z >= 6 ? z * alto : -1; }, 1.1);
  for (let j = -FORA_Y; j < ny + FORA_Y; j++) for (let i = -FORA; i < nx + FORA; i++) {
    const a = vira(i, m.e, fx), b = vira(j, 0, fy), f = (b * nx + a) * 3, o = cor(a, b), z = closesZ[o], x = x0 + i * w, y = y0 + j * h;
    poeCaixa(x, y, w, h, FUNDO, FUNDO, fundo[f], fundo[f + 1], fundo[f + 2]);
    if (z >= 6) poeBloco(x, y, w, h, B, (j + FORA_Y) * nX + i + FORA, B - Math.min(1, 0.5 * z * alto), closesPx[o], closesPx[o + 1], closesPx[o + 2]);
  }
  nClose = nInst;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i < m.e || i >= fx || j >= fy) { const o = cor(i, j); poeCaixa(x0 + i * w, y0 + j * h, w, h, 0, 0, closesPx[o], closesPx[o + 1], closesPx[o + 2]); }
  nMoldura = nInst - nClose;
}
function desenhaClose3d() {
  if (!closesPx) return; montaClose();
  enviaCaixas(0, nClose); desenhaCaixas({ modo: 0 });
  if (nMoldura) { gl.disable(gl.DEPTH_TEST); enviaCaixas(nClose, nMoldura); desenhaCaixas({ modo: 0, presa: true }); gl.enable(gl.DEPTH_TEST); }
}

// ---------- a faixa dos olhos entre os dois fios vermelhos ----------
function desenhaOlhos3d(T) {
  const o = OLHOS, meio = (o.fio[0][0] + o.fio[1][1] + 1) / 2, abre = Math.min(1, T / 24);       // as contas de drawOlhos
  const topo = meio + (o.fio[0][0] - meio) * abre, base = meio + (o.fio[1][1] + 1 - meio) * abre;
  const fio = (o.fio[0][1] - o.fio[0][0] + 1) * Math.min(1, 0.35 + abre), y0 = topo + fio, y1 = Math.max(y0, base - fio), sy = (y1 - y0) / (o.y1 - o.y0);
  const k = Math.floor(T / 90) % o.quadros.length, w = o.px * PX_CEL, h = o.py * sy * PY_CEL, X0 = o.ox * PX_CEL, Y0 = (y0 + o.oy * sy) * PY_CEL;
  nInst = 0;
  const nX = o.nx + 18, de = (i, j) => { i -= 9; return ((k * o.ny + j) * o.nx + (i < 0 ? -1 - i : i >= o.nx ? 2 * o.nx - 1 - i : i)) * 4; };
  if (olhosPx && h > 0.01) {
    superficie(nX, o.ny, (i, j) => olhosZ[de(i, j)] / 255 * 3.1, 9);
    for (let j = 0; j < o.ny; j++) for (let i = 0; i < nX; i++) { const q = de(i, j); poeBloco(X0 + (i - 9) * w, Y0 + j * h, w, h, -1.4, j * nX + i, -2.2, olhosPx[q], olhosPx[q + 1], olhosPx[q + 2]); }
  }
  enviaCaixas(); desenhaCaixas({ modo: 0, corte: [y0 * PY_CEL, y1 * PY_CEL] });
  nInst = 0; for (const y of [topo, base - fio]) poeCaixa(-40, y * PY_CEL, W + 80, fio * PY_CEL, 1.1, -2.2, 0xc1, 0, 0x0c);
  enviaCaixas(); desenhaCaixas({ modo: 0 });
}

// ---------- fim de jogo: o coração grande e os cacos, com a pintura do original na frente ----------
// quanto a célula (i, j) do coração avança: a mesma equação que o desenha, arredondada
function altoCoracao(i, j) { const X = (i + 0.5 - 85) * ASPECT / 36, Y = -(j + 0.5 - 110) / 36, a = X * X + Y * Y - 1, v = X * X * Y * Y * Y - a * a * a; return v > 0 ? 3.6 * Math.pow(Math.min(1, v), 0.28) : 0; }
function desenhaCoracao3d() {
  pinta(tBuf, buf); nInst = 0; const p = overData && overData.pieces;
  if (!p) for (let j = 60; j < 160; j++) for (let i = 55; i < 115; i++) { const z = altoCoracao(i, j); if (z > 0) { const c = HEART_RGB; poeCaixa(i, j, 1, 1, z, -z, c[0], c[1], c[2]); } }
  if (!p) for (let j = 60; j < 160; j++) for (let i = 55; i < 115; i++) if (!altoCoracao(i, j) && (altoCoracao(i - 1, j) || altoCoracao(i + 1, j) || altoCoracao(i, j - 1) || altoCoracao(i, j + 1))) poeCaixa(i, j, 1, 1, 0.3, -0.3, 2, 0, 5);
  if (p) for (const c of p) for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) if (at(c.m, c.ox + x, c.oy + y)) { const z = altoCoracao(c.ox + x, c.oy + y) || 0.3; poeCaixa(Math.round(c.x) + x, Math.round(c.y) + y, 1, 1, z, -z, HEART_RGB[0], HEART_RGB[1], HEART_RGB[2]); }
  enviaCaixas(); desenhaCaixas({ modo: 2, tex: tBuf });
}
const HEART_RGB = hexToRgb(HEART_RED);
// cacos dos corações do painel
function desenhaCacos() {
  if (!shards.length) return; nInst = 0;
  for (const p of shards) { const [r, v, b] = hexToRgb(p.c); poeCaixa(Math.round(p.x), Math.round(p.y), 1, 1, -9.4, -9.7, r, v, b); }
  enviaCaixas(); desenhaCaixas({ modo: 0, frente: 5 });
}

async function carregarAtores3d() {
  const [a, c, o] = await Promise.all([imagem(R3.atlas_z), imagem(R3.closes_z), imagem(R3.olhos_z)]);
  const z = bytes(a); atlasRelevo = new Uint8Array(atlasW * atlasH); for (let k = 0; k < atlasRelevo.length; k++) atlasRelevo[k] = z[k * 4];
  closesZ = bytes(c); olhosZ = bytes(o);
  const [ci, oi] = await Promise.all([imagem(CLOSES.img), imagem(OLHOS.img)]); closesPx = bytes(ci); olhosPx = bytes(oi); closesImg = closesImg || ci;
  montarCaixas();
}
