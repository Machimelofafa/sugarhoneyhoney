// ===================================================================
// O que não é a fase: planos fechados da montagem, a faixa dos olhos, o coração do fim de jogo, o letreiro 3D e o placar da tela
// ===================================================================
// ---------- planos fechados: o vídeo em alta resolução, com a pessoa em volume na frente do fundo ----------
// Alguns quadros de cada plano vêm refeitos como foto (ferramentas/filmados). Os outros usam a foto mais parecida, levada para onde a pessoa
// está naquele instante do vídeo (mapa de movimento) e com a cor larga do quadro: uma foto só por vez, para o rosto nunca aparecer dobrado.
// Fora do pedaço que a foto cobre, entra o quadro alisado. O fundo e os corações são os do jogo, ponto por ponto.
const FORA = 18, FORA_Y = 10, NIT = 12;                        // pontos espelhados em volta do quadro; pixels por ponto na composição
const CHAVES = A.chaves;                                       // { cor, rec: [folha, folha]; mov, z: folhas; k: { quadro: [x, y, l, a, pedaço do quadro: x, y, l, a, folha] }; f: { quadro: [[foto, x, y]] }; c: { quadro: [corpo, virado, x, y, escala] } dos planos abertos; o: [foto, ...] dos olhos }
// No plano da beira o raio pisca, um quadro sim, um não, e a faixa dos créditos o partiu em dois. O fundo desses quadros é o do quadro limpo
// ao lado, na mesma pose; o raio é uma peça à parte, com o contorno (em blocos do plano) dos dois pedaços emendados.
const RAIO_BEIRA = [[66, -3], [87, -3], [72, 13], [77, 14], [51, 43], [61, 26], [55, 24]], SEM_RAIO = { 429: 428, 430: 428, 431: 433, 432: 433, 434: 435, 436: 437, 438: 439 }; let raioBeira3 = null;
let closesPx = null, closesZ = null, olhosZ = null, chaveClose = '', fios3 = null, movPx = null, PCOMPOE = null;
const plano3 = { pessoa: {}, fundo: {}, tex: null, fb: null, L: 0, A: 0, folhas: [], t: {} }, E3 = 0.16;
async function carregarPlanos() {
  const [cz, oz, mv, ...fo] = await Promise.all([CHAVES.z, A.relevo.olhos_z, CHAVES.mov, ...CHAVES.cor, ...CHAVES.rec].map(imagem)), nf = CHAVES.cor.length; for (let i = 0; i < 200 && !closesImg; i++) await new Promise(r => setTimeout(r, 25)); closesPx = bytes(closesImg); closesZ = bytes(cz); olhosZ = bytes(oz); movPx = bytes(mv); movPx.L = mv.width;
  for (let i = 0; i < nf; i++) plano3.folhas.push({ cor: textura({ img: fo[i], mip: true }), rec: textura({ img: fo[nf + i], mip: true }), larg: fo[i].width, alt: fo[i].height }); CHAVES.cor = CHAVES.rec = CHAVES.mov = CHAVES.z = null;
  const m = new Malha().pinta(MAT.laca, '#d4000f', 236); m.caixa(-16, -0.175, -0.7, 16, 0.175, 0.55, 0.09); fios3 = m.pronta();
  const w = CL.beira.P[0] / 100, h = CL.beira.P[1] / 100, pol = d => RAIO_BEIRA.map(([x, y]) => [(x + d) * w, (y + d * 0.6) * h]), r = new Malha();      // o raio do plano da beira, inteiro, com a sua sombra preta
  r.pinta(MAT.laca, '#08060f').piso(pol(3.2), -0.75, -0.55, 0.01).pinta(MAT.laca, '#f2dc3c').piso(pol(0), -0.5, 0, 0.03); raioBeira3 = r.pronta();
  PCOMPOE = programa(TELA_CHEIA, `
uniform sampler2D tChaves, tRec, tMov, tTom, tBase, tFundo, tCena; uniform vec4 uFoto[2], uCampo, uMold; uniform vec2 uN, uFolhaK; uniform float uTem; out vec4 cor;      // uFoto: lugar da foto na folha e no quadro; uCampo: tamanho da folha e margens; uMold: moldura
vec4 foto(vec2 p, out float d) { vec4 k = uFoto[0], r = uFoto[1]; vec2 q = (p - r.xy) / r.zw, m = min(q, 1. - q) * r.zw; d = smoothstep(-1.2, -.2, min(m.x, m.y)); vec2 t = (k.xy + clamp(q, vec2(.004), vec2(.996)) * k.zw) / uFolhaK; return vec4(pow(texture(tChaves, t).rgb, vec3(2.2)), texture(tRec, t).r); }
void main() {
  vec2 f = gl_FragCoord.xy / uCampo.xy; f.y = 1. - f.y; f.x *= 2.; bool atras = f.x >= 1.; if (atras) f.x -= 1.; vec2 p = f * (uN + 2. * uCampo.zw) - uCampo.zw;
  vec2 lo = uMold.xy, hi = uN - uMold.zw; vec2 beira = clamp(p, lo + .5, hi - .5); float fora = step(.51, max(abs(p.x - beira.x), abs(p.y - beira.y))); p = lo + abs(p - lo); p = hi - abs(hi - p); p = clamp(p, lo, hi); vec2 u = p / uN;      // fora do quadro, ele continua espelhado
  ivec2 no = ivec2(clamp(p, lo, hi - .01)); vec3 tras = texelFetch(tFundo, no, 0).rgb; vec4 peca = texelFetch(tCena, no, 0); if (atras) { cor = vec4(pow(tras, vec3(1. / 2.2)), 1.); return; }
  vec4 c = texture(tBase, u); c.a = smoothstep(.3, .7, c.a); if (uTem > .5) { float d; vec4 x = foto(p + (texture(tMov, u).xy * 255. - 128.) / 8., d); c = mix(c, vec4(x.rgb * texture(tTom, u).rgb, x.a), d); }
  if (fora > .5) c.a *= smoothstep(.3, .7, texture(tBase, beira / uN).a);                     // só continua para fora quem encosta na beirada
  if (peca.a > 1.5) { peca.a = 1.; c.a = 0.; }                                                // o coração que passa na frente dela
  cor = vec4(pow(clamp(mix(mix(tras, peca.rgb, peca.a), c.rgb, c.a), 0., 1.), vec3(1. / 2.2)), max(c.a, peca.a));
}`);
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
// Pessoa e fundo são duas cascas com a mesma folha: a pessoa à esquerda, o fundo à direita. E3: a unidade da casca no palco (a posição vai até 127 unidades)
const LIN8 = new Float32Array(256).map((_, i) => Math.pow(i / 255, 2.2));
function alisa(v, w, h, c, r) {                                // média em janela triangular (duas passadas de caixa), c canais por ponto
  let a = v; for (let q = 0; q < 2; q++) for (const [n, m, sn, sm] of [[w, h, 1, w], [h, w, w, 1]]) { const o = new Float32Array(a.length); for (let j = 0; j < m; j++) for (let k = 0; k < c; k++) for (let i = 0; i < n; i++) { let t = 0; for (let d = -r; d <= r; d++) t += a[(clamp(i + d, 0, n - 1) * sn + j * sm) * c + k]; o[(i * sn + j * sm) * c + k] = t / (2 * r + 1); } a = o; }
  return a;
}
function mapa(nome, w, h, dados) {                             // textura pequena, trocada a cada quadro
  const o = plano3.t[nome] || (plano3.t[nome] = { t: null, w: 0, h: 0 }), f = dados instanceof Float32Array; if (!o.t || o.w !== w || o.h !== h) { if (o.t) gl.deleteTexture(o.t); o.t = f ? textura({ w, h, inf: gl.RGBA16F, tipo: gl.FLOAT, dados }) : textura({ w, h, dados }); o.w = w; o.h = h; } else { gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, f ? gl.FLOAT : gl.UNSIGNED_BYTE, dados); } return o.t;
}
function folhaPlano(L, A) {
  const p = plano3; if (p.tex && p.L === L && p.A === A) return; if (p.tex) { gl.deleteTexture(p.tex); gl.deleteFramebuffer(p.fb); } p.tex = textura({ w: L, h: A, mip: true }); p.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.tex, 0); p.L = L; p.A = A;
}
function relevoFilmado(alvo, nx, ny, alt, base, sobra, w, h, ox, oy, u0, uu) {      // alt(i, j): altura na frente do pé, ou −1 (vazio); u0, uu: pedaço da folha
  const n = nx * ny, em = new Float32Array(n), al = new Float32Array(n), c = novaCasca(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const z = alt(i, j), k = j * nx + i; if (z >= 0) { em[k] = 1; al[k] = z; } }
  const cheio = em.every(v => v), se = cheio ? em : alisa(em, nx, ny, 1, 2), cob = cheio ? em : se.map(v => Math.min(1, v * 6)), sa = alisa(al, nx, ny, 1, 2)      /* a casca passa um pouco da pessoa: quem recorta é a foto */, f = new Float32Array(n), t = new Float32Array(n); for (let k = 0; k < n; k++) { const z = sa[k] / Math.max(se[k], 0.05); f[k] = (base + z) / w; t[k] = (base + z - sobra(z)) / w; }
  casca(c, nx, ny, cob, f, t, (x, y, z) => [(x + ox) * w / E3, (oy - y) * h / E3, z * w / E3], x => u0 + (x + 0.5) / nx * uu, y => 1 - (y + 0.5) / ny, null, false); enviaCasca(c, alvo);
}
// junta tudo na folha: q é o quadro do vídeo; px(i, j) → lugar do ponto em dados; tem(i, j): 2 se é a pessoa, 3 se é sobra em volta dela (some), 4 se é coisa que passa por cima dela, 1 se é coisa do cenário à frente do fundo
function compoe(q, nx, ny, px, dados, tem, mold, fx, fy) {
  const f = CHAVES.f[q] || [], base = new Float32Array(nx * ny * 4), g = new Float32Array(nx * ny * 4); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = px(i, j), k = (j * nx + i) * 4; for (let c = 0; c < 3; c++) base[k + c] = LIN8[dados[o + c]]; base[k + 3] = tem(i, j) ? 1 : 0; }
  // atrás da pessoa, cada linha do fundo continua de um lado ao outro
  for (let j = 0; j < ny; j++) { let i = 0, e = null; const p = (a, c) => base[(j * nx + a) * 4 + c]; while (i < nx) { if (!p(i, 3)) { for (let c = 0; c < 3; c++) g[(j * nx + i) * 4 + c] = p(i, c); e = i++; continue; } let m = i; while (m < nx && p(m, 3)) m++; for (let a = i; a < m; a++) for (let c = 0; c < 3; c++) { const l = e === null ? (m < nx ? p(m, c) : 0.01) : p(e, c), r = m < nx ? p(m, c) : l; g[(j * nx + a) * 4 + c] = mix(l, r, (a - i + 1) / (m - i + 1)); } i = m; } }
  // sem chave, o quadro inteiro é o do jogo; com chave, a pessoa sai do mosaico
  const cena = base.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4 + 3, t = f.length ? tem(i, j) : 0; if (t > 1) cena[k] = t === 4 ? 2 : 0; base[k] = t === 2 ? 1 : 0; }
  // médias só da pessoa: a lisa (reserva) e a larga (o tom do quadro)
  const media = (v, n) => { const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = i % 4 === 3 ? v[i] : v[i] * v[i - i % 4 + 3]; const t = alisa(o, nx, ny, 4, n); for (let i = 0; i < t.length; i += 4) for (let c = 0; c < 3; c++) t[i + c] = t[i + 3] > 0.02 ? t[i + c] / t[i + 3] : v[i + c]; return t; };
  const larga = media(base, 2), mw = Math.ceil(nx / 2), mh = Math.ceil(ny / 2); folhaPlano((nx + 2 * fx) * NIT * 2, (ny + 2 * fy) * NIT); mapa('base', nx, ny, media(base, 1)); for (let i = 3; i < g.length; i += 4) g[i] = 1; mapa('fundo', nx, ny, g); mapa('cena', nx, ny, cena);
  let foto = null; if (f.length) {
    const [k, mx, my] = f[0], m = new Uint8Array(mw * mh * 4), tom = new Float32Array(nx * ny * 4), le = (x, y, c) => movPx[((my + y) * movPx.L + mx + x) * 4 + c]; for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) for (let c = 0; c < 4; c++) m[(y * mw + x) * 4 + c] = c < 2 ? le(x, y, c) : 255;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.min(mw - 1, i >> 1), y = Math.min(mh - 1, j >> 1), a = clamp(Math.round(i + (le(x, y, 0) - 128) / 8), 0, nx - 1), b = clamp(Math.round(j + (le(x, y, 1) - 128) / 8), 0, ny - 1), o = px(a, b, k), d = (j * nx + i) * 4; for (let c = 0; c < 3; c++) tom[d + c] = LIN8[dados[o + c]]; tom[d + 3] = tem(a, b, k) === 2 ? 1 : 0; }
    const t = media(tom, 2); for (let i = 0; i < t.length; i += 4) { const v = larga[i + 3] > 0.05 && t[i + 3] > 0.05; for (let c = 0; c < 3; c++) t[i + c] = v ? clamp((larga[i + c] + 0.006) / (t[i + c] + 0.006), 0.3, 3) : 1; t[i + 3] = 1; } mapa('mov', mw, mh, m); mapa('tom', nx, ny, t); foto = CHAVES.k[k];
  }
  desenhaFolha(foto, nx, ny, fx, fy, mold);
}
function desenhaFolha(foto, nx, ny, fx, fy, mold) {
  const p = plano3, u = PCOMPOE.usa(), z = p.t, f = p.folhas[foto ? foto[8] : 0]; for (const [n, t] of [['tChaves', f.cor], ['tRec', f.rec], ['tBase', z.base.t], ['tFundo', z.fundo.t], ['tCena', z.cena.t], ['tMov', (z.mov || z.base).t], ['tTom', (z.tom || z.base).t]]) PCOMPOE.tex(n, t);
  gl.uniform4fv(u.uFoto, foto ? foto.slice(0, 8) : [0, 0, 1, 1, 0, 0, 1, 1]); gl.uniform4f(u.uCampo, p.L, p.A, fx, fy); gl.uniform4fv(u.uMold, mold); gl.uniform2f(u.uN, nx, ny); gl.uniform2f(u.uFolhaK, f.larg, f.alt); gl.uniform1f(u.uTem, foto ? 1 : 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, p.fb); gl.viewport(0, 0, p.L, p.A); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); triangulao(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, p.tex); gl.generateMipmap(gl.TEXTURE_2D);
}
const RASO = { rosto: 0.42, rosto2: 0.42, surpresa: 0.75, casal: 0.8 };             // de perfil o relevo cheio entorta o rosto
function montaClose() {
  const it = montagem.item, p = CL[it.nome], v = clamp(quadroVideo(), p.a, p.b), q = SEM_RAIO[p.q[v - p.a]] || p.q[v - p.a], k = it.nome + q; if (k === chaveClose) return p; chaveClose = k;
  const { nx, ny } = p, L = closesImg.width, w = p.P[0] / 100, h = p.P[1] / 100, alto = 0.25 / 255 * nx * w * (RASO[it.nome] || 0.95), cor = (i, j, f = q) => ((CLPOS[f][1] + j) * L + CLPOS[f][0] + i) * 4, m = molduraDe(it.nome), fx = nx - m.d, fy = ny - m.b, vira = (i, a, f) => i < a ? 2 * a - 1 - i : i >= f ? 2 * f - 1 - i : i;
  compoe(q, nx, ny, cor, closesPx, (i, j, f) => { const o = cor(i, j, f), g = closesZ[o + 1]; return g > 127 ? 2 : g > 55 ? 3 : g > 15 ? 4 : closesZ[o] >= 6 ? 1 : 0; }, [m.e, 0, m.d, m.b], FORA, FORA_Y);
  const X = nx + 2 * FORA, Y = ny + 2 * FORA_Y; relevoFilmado(plano3.pessoa, X, Y, (i, j) => { const z = closesZ[cor(vira(i - FORA, m.e, fx), vira(j - FORA_Y, 0, fy))]; return z >= 6 ? z * alto : -1; }, 0, z => 0.35 + z * 0.7, w, h, -FORA, FORA_Y, 0, 0.5); relevoFilmado(plano3.fundo, X, Y, () => 0, -3.4, () => 0.1, w, h, -FORA, FORA_Y, 0.5, 0.5); return p;
}
function desenhaPlano(m, passada, fundo) { const p = plano3; if (fundo) desenhaCasca(p.fundo, p.tex, p.L, p.A, m, passada, [1, 1, 1, 0], null, 0.25); desenhaCasca(p.pessoa, p.tex, p.L, p.A, m, passada, [1, 1, 1, 0], null, 0, 0.06); }
function desenhaClose3d(passada) {
  if (!closesPx || passada === 'sombra' && montagem.item.nome === 'tenis') return;      // atrás dos tênis o vídeo é uma cor lisa: sem a sombra das pernas nela
  const p = CL[montagem.item.nome], x0 = (p.F[0] + p.P[0] / 2 - 704) / 100, y0 = (529 - p.F[1] - p.P[1] / 2) / 100, w = p.P[0] / 100, h = p.P[1] / 100; desenhaPlano(M4.poe([x0, y0, -0.4], 0, E3), passada, true);
  // nos planos abertos, quem está em cena são os mesmos corpos da fase, no lugar em que o vídeo os mostra
  const q0 = p.q[clamp(quadroVideo(), p.a, p.b) - p.a], c = CHAVES.c[SEM_RAIO[q0] || q0]; if (SEM_RAIO[q0] > 430) desenhaMalha(raioBeira3, M4.poe([x0, y0, 0.05], 0, 1, Math.PI / 2), passada, null, 1.3); if (!c) return; const [id, vira, x, y, e] = c, ids = FILME.q[id] ? [id] : [id + '.h', id + '.g'], k = e * h, q = FILME.q[ids[0]].q, s = vira ? -k : k; if (montagem.item.nome === 'agua') filme.tona = y0 - 31.5 * h;
  for (const id of ids) desenhaFilmado(id, M4.poe([x0 + (x - 0.5) * w - q[0] * s, y0 - (y - 0.5) * h - q[1] * k, 0.2], 0, [s, k, k]), passada, [1, 1, 1, 0]); filme.tona = -1e4;
}

// ---------- a faixa dos olhos entre os dois fios vermelhos ----------
let chaveOlhos = -1; const olhos3 = { y0: 0, y1: 0, f0: 0, f1: 0, sy: 1 };
// para onde ele olha, no quadro do vídeo em que troca: em frente, para a direita, em frente, para a esquerda, em frente
const OLHAR = [[0, 4], [30, 1], [51, 2], [64, 3], [87, 4]];
function montaOlhos(T, video) {
  const o = OLHOS, meio = (o.fio[0][0] + o.fio[1][1] + 1) / 2, abre = suave(T, 0, 26), topo = meio + (o.fio[0][0] - meio) * abre, base = meio + (o.fio[1][1] + 1 - meio) * abre, fio = o.fio[0][1] - o.fio[0][0] + 1; olhos3.f0 = (529 - topo - fio / 2) / 100; olhos3.f1 = (529 - base + fio / 2) / 100; olhos3.sy = Math.max(0.02, (base - topo - 2 * fio) / (o.y1 - o.y0)); olhos3.y0 = topo + fio;
  const k = noTempo(OLHAR, video ? quadroVideo() : T * 0.3 % 106); if (k === chaveOlhos) return; chaveOlhos = k; chaveClose = '';      // no título, a mesma sequência, mais devagar
  // cada quadro dos olhos tem a sua imagem inteira em alta resolução
  const nx = o.nx, ny = o.ny, X = nx + 12, cheio = new Float32Array(nx * ny * 4).fill(1), par = new Uint8Array(4).fill(128); mapa('base', nx, ny, cheio); mapa('fundo', nx, ny, cheio); mapa('cena', nx, ny, new Float32Array(nx * ny * 4)); mapa('mov', 1, 1, par); mapa('tom', nx, ny, cheio); folhaPlano(X * NIT * 2 * 2, ny * NIT * 3); desenhaFolha(CHAVES.o[k], nx, ny, 6, 0, [0, 0, 0, 0]);
  relevoFilmado(plano3.pessoa, X, ny, (i, j) => olhosZ[((k * ny + j) * nx + (i < 6 ? 5 - i : i - 6 >= nx ? 2 * nx - 1 - (i - 6) : i - 6)) * 4] / 255 * 1.15, 0, () => 1.2, o.px / 100, o.py / 100, -6, 0, 0, 0.5);
}
function desenhaOlhos3d(passada) {
  if (!olhosZ) return; const o = OLHOS, e = olhos3; desenhaPlano(M4.poe([(o.ox + o.px / 2 - 704) / 100, (529 - e.y0 - (o.oy + o.py / 2) * e.sy) / 100, -1.7], 0, [E3, E3 * e.sy, E3]), passada, false);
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
// Medidas no vídeo, com as letras deitadas: a escala e o lugar de cada linha (x, y), a inclinação das letras e do bloco, o pingo e o
// recuo da câmera por quadro [quadro, alvo x, alvo y, distância, altura, rumo, tombo].
const letreiro3 = { m: null, escala: 12, tan: 0.304, pingo: [1.531, 1.053, 0.158, 0.834], alto: 0.248, linhas: [[0.853, -0.423, 0.795, 0.396], [1.0, 0.0, 1.022, 0.0], [0.888, 0.667, 1.037, -0.191]], fundo: 0.360, torce: [0.278, -0.276, 1.353],
  rota: [[2177, 1.86, 0.955, 0.055, 1.05, 1.42, -0.84], [2184, 1.95, 0.92, 0.118, 0.62, 1.42, -0.84], [2191, 2.05, 0.882, 0.197, 0.481, 1.422, -0.84], [2195, 2.032, 0.855, 0.343, 0.618, 1.397, -0.94], [2199, 2.026, 0.815, 0.574, 0.818, 1.362, -1.012], [2203, 2.029, 0.761, 0.903, 1.084, 1.32, -1.089], [2207, 2.042, 0.67, 1.426, 1.309, 1.287, -1.184], [2211, 2.143, 0.611, 2.132, 1.377, 1.345, -1.172], [2215, 2.28, 0.587, 2.725, 1.291, 1.349, -1.121], [2219, 2.441, 0.547, 3.331, 1.132, 1.308, -1.025], [2226, 2.697, 0.484, 4.398, 0.855, 1.136, -0.803], [2236, 2.795, 0.455, 5.26, 0.79, 1.118, -0.772]] };
function fura(fora, furos) {                                  // costura cada furo no contorno: vira um polígono só
  let p = fora.slice(); for (const f0 of furos.slice().sort((a, b) => Math.max(...b.map(q => q[0])) - Math.max(...a.map(q => q[0])))) {
    const f = area2(f0) > 0 ? f0.slice().reverse() : f0.slice(); let m = 1e9, a = 0, b = 0; p.forEach((u, i) => f.forEach((v, j) => { const d = (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2; if (d < m) { m = d; a = i; b = j; } })); p = [...p.slice(0, a + 1), ...f.slice(b), ...f.slice(0, b + 1), ...p.slice(a)];
  } return p;
}
function montarLetreiro() {
  const m = new Malha(), T = letreiro3.torce; let pingo = true; const deita = (u, v, h) => { const z = 0.5 - (0.5 - h) * letreiro3.fundo - 0.5; return [u + T[0] * v + T[1] * z, v + T[2] * z, z + 0.5]; }; const pol = c => { const r = []; for (let i = 0; i < c.length; i += 2) { const q = [c[i], c[i + 1]], a = r[r.length - 1]; if (!a || Math.hypot(a[0] - q[0], a[1] - q[1]) > 1e-2) r.push(q); } if (Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 1e-2) r.pop(); return r; };
  A.logo3d.linhas.forEach((l, li) => { const E = letreiro3.linhas[li], z0 = li === 2 ? 0.42 : 0, z1 = li === 2 ? 0.5 : 0.5; for (const { ch, c } of l) {
    const cs = c.map(pol).map(p => p.map(q => [q[0] * E[0] + E[1], q[1] * E[2] + E[3]])), maior = cs.reduce((a, b) => Math.abs(area2(b)) > Math.abs(area2(a)) ? b : a), sinal = Math.sign(area2(maior)), solidos = cs.filter(q => Math.sign(area2(q)) === sinal), furos = cs.filter(q => Math.sign(area2(q)) !== sinal);
    for (const s of solidos) {
      if (ch === 'i' && s !== maior && li === 1 && pingo) { pingo = false; const [x, y, r, o] = letreiro3.pingo, n = 64; m.pinta(MAT.liso, '#c80a34').placa(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.28319) * r, y + Math.sin(i / n * 6.28319) * r * o]), -0.5, letreiro3.alto, deita, [[0, letreiro3.alto - 0.012], [0.008, letreiro3.alto]]); continue; }
      const f = area2(s) < 0 ? s.slice().reverse() : s, meus = s === maior ? furos : [], b = 0.008; m.pinta(MAT.metal, '#c9c9cf'); m.placa(f, z0, z1, deita, [[0, z1 - b], [b, z1]], false); for (const q of meus) m.placa(q, z0, z1, deita, [[0, z1]], false);
      m.pinta(MAT.liso, '#f2f0f3'); const topo = fura(recua(f, b), meus), ix = topo.map(q => m.vert(deita(q[0], q[1], z1), [0, 0, 1])); for (const [i, j, k] of orelhas(topo)) m.tri(ix[i], ix[j], ix[k]);
    }
  } }); letreiro3.m = m.pronta();
}

// ---------- placar na tela, quando as caixas dos corações do cenário estão fora do quadro ----------
const COR8 = ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...'], placar2 = { hp: [4, 4], t: [9, 9], a: [0, 0] };
// a caixa desse lado está inteira no quadro e grande o bastante para se ler? (folga: quanto falta para a beirada)
function caixaNaTela(s, folga) {
  const c = palco.caixas[s], m = cena.vp; if (!m) return false; let x0 = 1e9, x1 = -1e9; for (const x of [c.x0, c.x0 + c.c * 4]) for (const y of [c.y - c.h / 2, c.y + c.h / 2]) { const w = m[3] * x + m[7] * y + m[11] * c.z + m[15]; if (w < 0.1) return false; const X = (m[0] * x + m[4] * y + m[8] * c.z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * c.z + m[13]) / w; if (Math.abs(X) > folga || Math.abs(Y) > folga) return false; x0 = Math.min(x0, X); x1 = Math.max(x1, X); } return x1 - x0 > 0.2;
}
function desenhaPlacar2d(dt, ligado) {
  const e = CW, k = K; [hero.hp, villain.hp].forEach((n, s) => {
    if (n < placar2.hp[s]) placar2.t[s] = 0; placar2.hp[s] = n; placar2.t[s] += paused ? 0 : dt;
    // cada lado aparece uma vez só: na tela enquanto a caixa do cenário está fora do quadro, e o do vilão some depois do nocaute
    const mostra = ligado && !(s && n <= 0 && placar2.t[1] > 1.2) && !caixaNaTela(s, placar2.a[s] > 0.5 ? 0.93 : 0.99); placar2.a[s] = ligado ? clamp(placar2.a[s] + (mostra ? dt : -dt) * 5, 0, 1) : 0; if (placar2.a[s] <= 0) return; sc.globalAlpha = placar2.a[s];
    const cw = 6.2, x0 = s ? W - 4 - cw * 4 : 4, y0 = 6, h = 11.5; sc.fillStyle = 'rgba(6,5,14,.78)'; sc.fillRect((x0 - 0.8) * e, (y0 - 1.5) * k, (cw * 4 + 1.6) * e, (h + 3) * k); sc.strokeStyle = 'rgba(180,176,200,.35)'; sc.lineWidth = Math.max(1, k * 0.4); sc.strokeRect((x0 - 0.8) * e, (y0 - 1.5) * k, (cw * 4 + 1.6) * e, (h + 3) * k);
    for (let i = 0; i < 4; i++) { const on = i < n, perde = i === n && placar2.t[s] < 0.7; if (perde && Math.floor(placar2.t[s] * 12) % 2) continue; COR8.forEach((l, y) => { for (let x = 0; x < 8; x++) if (l[x] === '#') { sc.fillStyle = on || perde ? (perde ? '#ffd0c8' : x === 1 && y === 1 || x === 2 && y === 1 ? '#ff7a70' : y > 3 || x > 5 ? '#b00010' : '#e3101c') : '#2c2935'; const px = (x0 + i * cw + 0.45 + x * 0.66) * e, py = (y0 + 1.2 + y * 1.32) * k; sc.fillRect(Math.floor(px), Math.floor(py), Math.ceil(0.66 * e), Math.ceil(1.32 * k)); } }); }
    sc.globalAlpha = 1;
  });
}
