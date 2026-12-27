// ===================================================================
// Atores de corpo inteiro: cada quadro do vídeo virou um volume (ferramentas/relevo/corpos.py) e aqui o volume vira blocos,
// com a cor real do quadro. Dá para ver o ator de qualquer lado; braço, perna e tronco são volumes separados.
// O mesmo desenhador de blocos serve ao jacaré, aos corações, às nuvens, ao estouro do golpe e aos planos fechados.
// ===================================================================
let PVOX = null, PVOX_S = null;
function montarVoxels() {
  const vs = sombra => `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aN;      // canto da grade (e quantos blocos para trás); cor; normal e abrigo
uniform mat4 uM; uniform vec3 uTam; uniform vec4 uOlhoL; ${sombra ? '' : 'out vec3 vP; out vec3 vN; out vec2 vQ; out vec4 vC; flat out vec3 vF; out float vA;'}
const vec2 Q[6] = vec2[6](vec2(-.5), vec2(.5, -.5), vec2(.5), vec2(-.5), vec2(.5), vec2(-.5, .5));
void main() {
  int f = gl_VertexID / 6; vec2 q = Q[gl_VertexID % 6]; vec3 t = uTam * vec3(1., 1., aP.w), c = (aP.xyz - vec3(0., 0., (aP.w - 1.) * .5)) * uTam, d = uOlhoL.xyz - c * uOlhoL.w;
  vec3 o, n = vec3(0.); float s = d[f] > 0. ? 1. : -1.; if (f == 0) { o = vec3(.5 * s, q); n.x = s; } else if (f == 1) { o = vec3(q.x, .5 * s, q.y); n.y = s; } else { o = vec3(q, .5 * s); n.z = s; }
  vec4 p = uM * vec4(c + o * t, 1.); ${sombra ? 'gl_Position = uSomb * p;' : 'vP = p.xyz; vQ = q; vC = aC; mat3 g = mat3(uM); vF = normalize(g * n); vN = g * (aN.xyz / 127.); vA = aN.w / 127.; gl_Position = uVP * p;'}
}`;
  PVOX = programa(vs(false), GL_LUZ + `
in vec3 vP; in vec3 vN; in vec2 vQ; in vec4 vC; flat in vec3 vF; in float vA; out vec4 cor;
uniform vec4 uTinta, uMat;                 // tinta: cor e luz própria; mat: aspereza, quanto a luz atravessa, quanto se vê do bloco, força da cor
void main() {
  vec3 N = normalize(mix(normalize(vN + 1e-4), vF, uMat.z)), a = lin(vC.rgb) * uTinta.rgb * uMat.w; vec2 q = abs(vQ), w = fwidth(vQ);
  float risca = smoothstep(.36, .5, max(q.x, q.y)) * clamp(1.3 - max(w.x, w.y) * 5., 0., 1.); a *= 1. - .22 * risca * step(.01, uMat.z);
  vec3 c = ilumina(vP, N, a, uMat.x, 0., .5, uMat.y); c *= .42 + .58 * vA; c += a * (uTinta.a + (1. - vC.a) * 6.); cor = vec4(nevoa(c, vP), 1.);
}`);
  PVOX_S = programa(vs(true), `void main() {}`);
}
// buffer de blocos: 16 bytes cada (x, y, z, profundidade em blocos; r, g, b, a; nx, ny, nz, abrigo)
function novoVox(n, dinamico) {
  const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * 16, dinamico ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, false, 16, 12);
  for (const i of [0, 1, 2]) gl.vertexAttribDivisor(i, 1); gl.bindVertexArray(null);
  const dados = new ArrayBuffer(n * 16); return { vao, b, n: 0, cap: n, dados, p: new Int16Array(dados), c: new Uint8Array(dados), s: new Int8Array(dados) };
}
function poeVox(v, x, y, z, fundo, r, g, b, a, nx, ny, nz, ab) {
  if (v.n >= v.cap) return; const i = v.n++, p = i * 8, k = i * 16; v.p[p] = x; v.p[p + 1] = y; v.p[p + 2] = z; v.p[p + 3] = fundo; v.c[k + 8] = r; v.c[k + 9] = g; v.c[k + 10] = b; v.c[k + 11] = a; v.s[k + 12] = nx * 127; v.s[k + 13] = ny * 127; v.s[k + 14] = nz * 127; v.s[k + 15] = ab * 127;
}
function enviaVox(v, larga) { gl.bindBuffer(gl.ARRAY_BUFFER, v.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v.c.subarray(0, v.n * 16)); if (larga) v.dados = v.p = v.c = v.s = null; return v; }

// volume cheio → blocos da casca. cheio: Uint8Array (0 vazio); cor(i, x, y, z) → [r, g, b, a]; ox, oy, oz: origem em blocos
const borra = (o, d, nx, ny, nz, r) => {                       // média numa caixa de lado 2r+1, um eixo por vez
  const p = 1 / (2 * r + 1); let a = o, b = d; const L = nx * ny;
  for (const [n, s, m1, s1, m2, s2] of [[nx, 1, ny, nx, nz, L], [ny, nx, nx, 1, nz, L], [nz, L, nx, 1, ny, nx]]) {
    const q = new Float32Array(a.length); for (let j = 0; j < m2; j++) for (let i = 0; i < m1; i++) { const k0 = i * s1 + j * s2; let t = 0; for (let k = 0; k < r; k++) t += a[k0 + k * s] || 0; for (let k = 0; k < n; k++) { if (k + r < n) t += a[k0 + (k + r) * s]; if (k - r - 1 >= 0) t -= a[k0 + (k - r - 1) * s]; q[k0 + k * s] = t * p; } } a = q;
  } b.set(a); return b;
};
function cascaVox(nx, ny, nz, cheio, cor, ox, oy, oz, minimo = 0) {
  const L = nx * ny, T = L * nz, em = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && cheio[z * L + y * nx + x] > 0;
  if (minimo) {                                                // migalhas soltas somem
    const vis = new Uint8Array(T), pilha = new Int32Array(T); for (let i = 0; i < T; i++) { if (!cheio[i] || vis[i]) continue; let n = 0, q = 0; pilha[n++] = i; vis[i] = 1; while (q < n) { const k = pilha[q++], x = k % nx, y = (k % L) / nx | 0, z = k / L | 0; for (const [a, b, c] of [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]]) if (em(x + a, y + b, z + c)) { const j = k + a + b * nx + c * L; if (!vis[j]) { vis[j] = 1; pilha[n++] = j; } } } if (n < minimo) for (let k = 0; k < n; k++) cheio[pilha[k]] = 0; }
  }
  const f = new Float32Array(T); let n = 0; for (let i = 0; i < T; i++) f[i] = cheio[i] ? 1 : 0; const p = borra(borra(borra(f, new Float32Array(T), nx, ny, nz, 1), new Float32Array(T), nx, ny, nz, 2), new Float32Array(T), nx, ny, nz, 1), g = borra(p, new Float32Array(T), nx, ny, nz, 3), at = (m, x, y, z) => x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : m[z * L + y * nx + x], ix = [];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (cheio[z * L + y * nx + x] && !(em(x - 1, y, z) && em(x + 1, y, z) && em(x, y - 1, z) && em(x, y + 1, z) && em(x, y, z - 1) && em(x, y, z + 1))) { ix.push(x, y, z); n++; }
  const v = novoVox(n); for (let i = 0; i < ix.length; i += 3) {
    const [x, y, z] = [ix[i], ix[i + 1], ix[i + 2]], N = V.norma([at(p, x - 1, y, z) - at(p, x + 1, y, z), at(p, x, y + 1, z) - at(p, x, y - 1, z), at(p, x, y, z - 1) - at(p, x, y, z + 1)]), c = cor(cheio[z * L + y * nx + x], x, y, z, N);
    poeVox(v, x - ox, oy - y, z - oz, 1, c[0], c[1], c[2], c[3] === undefined ? 255 : c[3], N[0], N[1], N[2], clamp(1.55 - at(g, x, y, z) * 1.75, 0.15, 1));       // y da folha cresce para baixo
  }
  return enviaVox(v, true);
}
// silhueta → meia espessura de cada ponto, como um balão (a equação de Poisson, resolvida por repetição)
function balao(nx, ny, m, teto = 1e9, voltas = 260) {
  let u = new Float32Array(nx * ny), d = new Float32Array(nx * ny); for (let k = 0; k < voltas; k++) { for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * nx + x; if (m[i]) d[i] = ((x ? u[i - 1] : 0) + (x < nx - 1 ? u[i + 1] : 0) + (y ? u[i - nx] : 0) + (y < ny - 1 ? u[i + nx] : 0) + 4) / 4; } [u, d] = [d, u]; }
  return u.map(v => Math.min(teto, Math.sqrt(Math.max(0, v))));
}

const invMat = m => M4.inversa(m);
// mat: { rug, passa, bloco, cor }, tinta: [r, g, b, luz própria]
function desenhaVox(v, m, tam, passada, mat, tinta, n) {
  if (!v || !(n || v.n)) return; const sombra = passada === 'sombra', P = sombra ? PVOX_S : PVOX, u = P.usa(), inv = invMat(m), o = sombra ? cena.sol : cena.olho, w = sombra ? 0 : 1;
  gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3fv(u.uTam, tam); gl.uniform4f(u.uOlhoL, inv[0] * o[0] + inv[4] * o[1] + inv[8] * o[2] + inv[12] * w, inv[1] * o[0] + inv[5] * o[1] + inv[9] * o[2] + inv[13] * w, inv[2] * o[0] + inv[6] * o[1] + inv[10] * o[2] + inv[14] * w, w);
  if (!sombra) { mat = mat || {}; gl.uniform4f(u.uMat, mat.rug === undefined ? 0.7 : mat.rug, mat.passa === undefined ? 0.25 : mat.passa, mat.bloco === undefined ? 0.35 : mat.bloco, mat.cor || 1); gl.uniform4fv(u.uTinta, tinta || [1, 1, 1, 0]); }
  gl.bindVertexArray(v.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, n || v.n);
}

// ---------- folha dos corpos ----------
const CORPO = A.corpo, CORPO_FUNDO = 9, corpos = {}; let corpoPx = null;
async function carregarCorpos() {
  const [a, b, z] = await Promise.all([CORPO.cor, CORPO.cor2, CORPO.z].map(imagem)); const d1 = bytes(a), d2 = bytes(b);
  corpoPx = { w: a.width, d1, d2, z: bytes(z), h: CORPO.h };
  let n = 0; for (const id in CORPO.sprites) { corpoDe(id); if (++n % 12 === 0) await new Promise(r => setTimeout(r)); }       // sem travar a página
  corpoPx = null;
}
function corpoDe(id) {
  if (corpos[id]) return corpos[id]; const s = CORPO.sprites[id]; if (!s || !corpoPx) return null; const [X, Y, w, h, ax, ay, f] = s, { d1, d2, z, w: L, h: H } = corpoPx, vilao = id.startsWith('vil.');
  const cru = (k, x, y) => { const v = z[((k * H + Y + y) * L + X + x) * 4]; return v ? (v - 128) / CORPO.ze : null; };
  // braço ou perna que a estimativa jogou longe demais volta para perto do corpo (o meio do tronco é a referência)
  const ms = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = cru(0, x, y); if (a !== null) ms.push((a + cru(1, x, y)) / 2); } ms.sort((a, b) => a - b);
  const zc = ms[ms.length >> 1] || 0, perto = CORPO_FUNDO * (id.startsWith('duo') ? 2.2 : 1), ler = (k, x, y) => { const v = cru(k, x, y); if (v === null) return null; const d = v - zc, m = Math.abs(d); return Math.round(m <= perto ? v : zc + Math.sign(d) * (perto + (m - perto) * 0.3)); };
  let z0 = 99, z1 = -99; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const k of [0, 1, 2, 3]) { const v = ler(k, x, y); if (v !== null) { z0 = Math.min(z0, v); z1 = Math.max(z1, v); } }
  const nz = z1 - z0 + 1, cheio = new Uint8Array(w * h * nz), meio = new Int16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ler(0, x, y), b = ler(1, x, y), a2 = ler(2, x, y), b2 = ler(3, x, y); if (a2 !== null) for (let q = b2; q <= a2; q++) cheio[(q - z0) * w * h + y * w + x] = 2; if (a !== null) { meio[y * w + x] = a2 !== null ? -99 : Math.round((a + b) / 2); for (let q = b; q <= a; q++) cheio[(q - z0) * w * h + y * w + x] = 1; } }
  const c = [0, 0, 0]; // de lado o bloco toma a cor de um pouco mais para dentro do quadro: a beirada do recorte tem o contorno escuro do vídeo
  const cor = (k, x, y, q, N) => {
    const d = k === 2 || q + z0 < meio[y * w + x] ? d2 : d1, lado = Math.min(1, Math.max(0, Math.hypot(N[0], N[1]) - 0.35) * 1.8); let s = 0; c[0] = c[1] = c[2] = 0;
    for (const f of lado > 0.1 ? [1.2, 2.4, 3.6] : [0]) { const a = clamp(Math.round(x - N[0] * f * lado), 0, w - 1), b = clamp(Math.round(y + N[1] * f * lado * 0.7), 0, h - 1); if (z[((Y + b) * L + X + a) * 4] === 0) continue; const o = ((Y + b) * L + X + a) * 4; c[0] += d[o]; c[1] += d[o + 1]; c[2] += d[o + 2]; s++; }
    if (!s) { const o = ((Y + y) * L + X + x) * 4; c[0] = d[o]; c[1] = d[o + 1]; c[2] = d[o + 2]; s = 1; } c[0] /= s; c[1] /= s; c[2] /= s; corDaVisaoGeral(c, 0, vilao); return c;
  };
  const v = cascaVox(w, h, nz, cheio, cor, Math.round(ax), Math.round(ay) - 1, -z0, 40); v.f = f; v.w = w; v.h = h; return corpos[id] = v;
}

// ---------- onde cada piso fica no palco: linha de quem anda nele (profundidade e altura) ----------
const LINHA3 = {
  pier: () => [-1.05, PIER], fosso: () => [-1.05, FOSSO3], escadaE: x => { const t = clamp((x - 22) / 36, 0, 1); return [mix(ZPATAMAR, -1.1, t), mix(PATAMAR, FOSSO3 + 0.3, t)]; }, patamar: () => [ZPATAMAR, PATAMAR],
  vfloor: () => [ZMEIO, MEIO], crocLedge: () => [-4.1, 2.68], ledgeR: () => [-5.16, MEIO], rolante: x => { const t = clamp((x - 127) / 38, 0, 1); return [mix(ZTETO, -6.6, t), mix(TETO, MEIO, t)]; }, roof: () => [ZTETO, TETO],
};
const piso3 = {}; for (const p of PLATS) piso3[p.id] = p;
const TAM_ATOR = { hero: 1.06, vil: 1.06, girl: 1.17, duo: 1.264 };
const ator3 = {};                                   // estado de cada ator no palco: { piso, p, desvio, flip, vira, giro }
function lugarNoPalco(id, x, y) { const p = piso3[id], cx = clamp(x, p.x0 - 14, p.x1 + 14), [z, h] = LINHA3[id](cx); return [colX(x, z), h + (surfY(p, clamp(x, p.x0, p.x1)) - y) * OVY / 100 * escZ(z), z]; }
// sem chão (no ar, logo que entra em cena): vale o piso que está embaixo dele
function pisoSob(x, y) { let m = null, d = 1e9; for (const p of PLATS) { if (x < p.x0 - 2 || x > p.x1 + 2) continue; const e = surfY(p, clamp(x, p.x0, p.x1)) - y; if (e > -3 && e < d) { d = e; m = p.id; } } return m; }
function pisoDe(quem) {
  if (quem === 'girl' || quem === 'duo') return 'roof'; if (quem === 'vil') return 'vfloor';
  if (hero.lifting) return 'esteira'; if (hero.ground) return hero.ground.id; return null;
}
// o segundo quadro do pulo tem um pedaço da cortina colado na cabeça: fica o primeiro
// parado, o herói do original é um quadro da caminhada visto por trás; em volume, a guarda de frente se lê melhor
function elenco() { const l = atoresEmCena(); for (const a of l) if (a.id === 'hero.jump.1') a.id = 'hero.jump.0'; else if (a.id === 'hero.idle.0') { a.id = 'hero.guard.0'; a.flip = SP[a.id].f !== hero.dir; } return l; }
function passoAtores(dt, ja) {
  const lista = elenco(); if (state !== 'win' && !lista.some(a => a.quem === 'hero')) lista.push({ quem: 'hero', x: hero.x, y: hero.y, some: true, flip: ator3.hero && ator3.hero.flip });
  for (const a of lista) {
    const e = ator3[a.quem] || (ator3[a.quem] = { piso: a.quem === 'hero' ? 'pier' : pisoDe(a.quem), p: [0, 0, 0], desvio: [0, 0, 0], flip: a.flip, vira: 1, giro: 0, novo: true }), piso = pisoDe(a.quem) || (e.novo || ja) && pisoSob(a.x, a.y) || e.piso;
    const onde = id => id === 'esteira' ? (() => { const t = clamp((LIFT.bottom - a.y) / (LIFT.bottom - LIFT.top), 0, 1), z = mix(ZPATAMAR, ZMEIO, t); return [colX(a.x, z), mix(PATAMAR, MEIO, t), z]; })() : lugarNoPalco(id, a.x, a.quem === 'hero' ? a.y : surfY(piso3[id], clamp(a.x, piso3[id].x0, piso3[id].x1)));
    const novo = onde(piso), corta = ja || e.novo || (a.quem === 'hero' && hero.hidden); if (piso !== e.piso && !corta) e.desvio = V.soma(e.desvio, V.tira(onde(e.piso), novo)); if (corta) e.desvio = [0, 0, 0];
    e.piso = piso; e.novo = false; e.desvio = V.vezes(e.desvio, Math.exp(-dt * 9)); e.p = V.soma(novo, e.desvio);
    if (a.some) continue; if (a.flip !== e.flip) { e.flip = a.flip; e.vira = corta ? 1 : 0; e.sinal = a.flip ? 1 : -1; } e.vira = Math.min(1, e.vira + dt * 6.5);
    const alvo = piso === 'rolante' ? -0.42 : piso === 'escadaE' ? -0.5 : 0; e.giro = mix(e.giro, alvo, corta ? 1 : 1 - Math.exp(-dt * 7));
  }
  // a plataforma da esquerda acompanha quem sobe nela
  const h = hero, alto = h.lifting ? ator3.hero.p[1] : h.y < 145 && h.x < 24 && h.y > 110 ? MEIO : PATAMAR; plat3.y = h.lifting || ja ? alto : plat3.y + clamp(alto - plat3.y, -dt * 1.6, dt * 1.6);
}
function matrizAtor(quem, extra = 1) {
  const e = ator3[quem], t = TAM_ATOR[quem] * PXA / 100 * extra, k = e.vira, fl = k < 0.5 ? !e.flip : e.flip, ry = e.giro + (k < 1 ? (k < 0.5 ? k * Math.PI : (k - 1) * Math.PI) * (e.sinal || 1) : 0); return { m: M4.poe(e.p, ry), tam: [fl ? -t : t, t, t] };
}
function desenhaAtores3d(passada) {
  for (const a of elenco()) {
    const v = corpoDe(a.id), { m, tam } = matrizAtor(a.quem), arde = a.quem === 'hero' && hero.state === 'burn';
    // o tamanho negativo espelha o corpo; as normais precisam do mesmo espelho, então ele vai na matriz
    const mm = tam[0] < 0 ? M4.vezes(m, M4.poe([0, 0, 0], 0, [-1, 1, 1])) : m; desenhaVox(v, mm, [Math.abs(tam[0]), tam[1], tam[2]], passada, { rug: 0.72, passa: 0.28, bloco: 0.22, cor: 1 }, arde ? [1.6, 0.8, 0.45, 0.9] : [1, 1, 1, 0.05]);
  }
}

// ---------- jacaré: esculpido em blocos nas medidas, nas cores e nas três aberturas de boca do vídeo ----------
// O recorte tem 336 × 160 pontos e quase tudo nele é contorno; daí saem as medidas (em metros do palco, a partir da
// ponta esquerda da peça): focinho de 0,25 a 1,72, olho em 2,0, rabo até 3,45.
const croc3 = { corpo: null, queixo: null, a: 0 }, CB = 0.036, CROC_ABRE = [0, 0.36, 0.84, 0.84, 0.36], CROC_EIXO = [1.7, 0.2];
const perfil = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [a, b] = [pts[i], pts[i + 1]]; return mix(a[1], b[1], suave(clamp((x - a[0]) / (b[0] - a[0]), 0, 1), 0, 1)); };
function esculpe(x0, x1, y0, y1, zm, dentro) {                 // dentro(x, y, z) → 0 ou o código da cor
  const nx = Math.round((x1 - x0) / CB), ny = Math.round((y1 - y0) / CB), nz = 2 * Math.round(zm / CB) + 1, L = nx * ny, cheio = new Uint8Array(L * nz), zc = (nz - 1) / 2;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cheio[k * L + j * nx + i] = dentro(x0 + (i + 0.5) * CB, y1 - (j + 0.5) * CB, (k - zc) * CB);
  const acaso = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
  const TOM = [null, [20, 116, 30], [52, 150, 38], [6, 44, 32], [176, 172, 160], [44, 8, 18], [200, 204, 196], [6, 8, 14], [120, 190, 120]];
  return cascaVox(nx, ny, nz, cheio, (c, i, j, k) => {
    const t = TOM[c]; if (c !== 1) return t; const placa = acaso(i / 3 | 0, 7, Math.abs(k - zc) / 3 | 0), gr = acaso(i, j, k), y = y1 - j * CB;     // couro: placas de três blocos, mais claras embaixo
    const f = 0.62 + 0.5 * placa + 0.16 * (gr - 0.5) + (y < 0.2 ? 0.25 : 0); return [Math.min(255, t[0] * f + (placa > 0.8 ? 22 : 0)), Math.min(255, t[1] * f), Math.min(255, t[2] * f + (placa < 0.25 ? 14 : 0))];
  }, (CROC_EIXO[0] - x0) / CB, (y1 - CROC_EIXO[1]) / CB, zc, 0);
}
function montarJacare() {
  const larg = [[0.2, 0.17], [0.42, 0.26], [0.9, 0.24], [1.6, 0.37], [2.1, 0.46], [2.5, 0.42], [3, 0.2], [3.46, 0.03]], dente = (x, a, b, passo, z, w) => { const q = ((x - a) / passo) % 1; return x > a && x < b && Math.abs(Math.abs(z) - w) < 0.034 ? 1 - Math.abs(q - 0.5) * 2.6 : -1; };
  const topo = [[1.5, 0.3], [1.72, 0.48], [2.05, 0.58], [2.5, 0.46], [3, 0.2], [3.46, 0.06]], ponta = (x, w) => x < 0.42 ? w * Math.sqrt(clamp((x - 0.16) / 0.26, 0, 1)) : w;
  croc3.corpo = esculpe(0.1, 3.5, -0.12, 0.9, 0.56, (x, y, z) => {
    const az = Math.abs(z), w = ponta(x, perfil(larg, x));
    for (const s of [-1, 1]) { const dx = x - 2.02, dy = y - 0.6, dz = z - s * 0.25, r = Math.hypot(dx, dy, dz); if (r < 0.145) { const f = Math.hypot(dx + 0.02, dy - 0.015); return s * dz > 0.075 || dx < -0.085 ? (f < 0.034 ? 7 : f < 0.085 ? 6 : 3) : 1; } }                       // olhos saltados, de lado
    if (x > 1.5) { const h = perfil(topo, x), t = clamp((y + 0.12) / (h + 0.12), 0, 1), larga = w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.35) / 0.65, 2.4))); if (y < h && az < larga) return y < 0.12 ? 2 : 1; const cr = ((x - 1.6) / 0.17) % 1; if (x > 1.75 && x < 3.3 && y >= h - 0.06 && y < h + 0.12 * (1 - cr) * (x > 2.9 ? 0.6 : 1) && Math.abs(az - w * 0.34) < 0.05) return 3; }
    if (x < 1.75) { if (y < 0.13 && y > -0.12 && az < w * (y < -0.04 ? 0.8 : 1)) return y > 0.085 && az < w - 0.07 ? 5 : 2; const d = dente(x, 0.28, 1.5, 0.2, z, w - 0.05); if (d > 0 && y >= 0.12 && y < 0.12 + 0.13 * d) return 4; }
    return 0;
  });
  const alto = [[0.24, 0.32], [0.38, 0.44], [0.55, 0.38], [1, 0.36], [1.4, 0.43], [1.8, 0.5]];
  croc3.queixo = esculpe(0.15, 1.86, 0, 0.62, 0.5, (x, y, z) => {
    const az = Math.abs(z), w = ponta(x - 0.05, perfil(larg, x) * 0.97), h = perfil(alto, x), t = clamp((y - 0.16) / (h - 0.16), 0, 1); if (x < 0.21) return 0;
    if (y > 0.16 && y < h && az < w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.3) / 0.7, 2.6)))) return y < 0.2 && az < w - 0.07 ? 5 : y < 0.21 ? 8 : 1;
    if (Math.hypot(x - 0.36, y - 0.43, az - 0.09) < 0.062) return 3; const cr = ((x - 0.6) / 0.15) % 1; if (x > 0.6 && x < 1.75 && y >= h - 0.05 && y < h + 0.075 * (1 - cr) && Math.abs(az - w * 0.4) < 0.036) return 3;
    const d = dente(x, 0.38, 1.55, 0.2, z, w - 0.035); return d > 0 && y <= 0.165 && y > 0.165 - 0.14 * d ? 4 : 0;
  });
}
function desenhaJacare(passada, t) {
  if (!croc3.corpo) return; const p = PC['jacare.deitado'], z = -4.1, e = escZ(z), s = CB * e; if (passada === 'sombra') croc3.a = mix(croc3.a, CROC_ABRE[crocFrame()], 1 - Math.exp(-(cena.dt || 0.016) * 16));
  const rz = 0.012 * Math.sin(t * 1.7), b = M4.poe([colX(p.x, z) + CROC_EIXO[0] * e, RIO_ALTO - 0.02 + 0.03 * Math.sin(t * 2.1) + CROC_EIXO[1] * e, z], 0.1, 1, 0, rz), mat = { rug: 0.4, passa: 0.05, bloco: 0.26, cor: 1 };
  desenhaVox(croc3.corpo, b, [s, s, s], passada, mat); desenhaVox(croc3.queixo, M4.vezes ? M4.vezes(b, M4.poe([0, 0, 0], 0, 1, 0, -croc3.a)) : b, [s, s, s], passada, mat);
}

// ---------- corações: blocos vermelhos laqueados ----------
let coracao3 = null, coracaoG = null;
function voxCoracao(nx, ny, grosso, cor) {
  const m = new Uint8Array(nx * ny); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const X = ((x + 0.5) / nx - 0.5) * 2.42, Y = -((y + 0.5) / ny - 0.5) * 2.36 + 0.14, a = X * X + Y * Y - 1; if (a * a * a - X * X * Y * Y * Y <= 0) m[y * nx + x] = 1; }
  const e = balao(nx, ny, m, 1e9, 400), mx = Math.max(...e), nz = 2 * grosso + 1, cheio = new Uint8Array(nx * ny * nz); for (let i = 0; i < nx * ny; i++) if (m[i]) { const h = Math.round(Math.min(1, e[i] / mx * 1.25) * grosso); for (let k = grosso - h; k <= grosso + h; k++) cheio[k * nx * ny + i] = 1; }
  return { nx, ny, nz, cheio, cor };
}
function montarCoracoes() { const c = voxCoracao(15, 14, 3); coracao3 = cascaVox(c.nx, c.ny, c.nz, c.cheio, (k, x, y, z) => z < 2 ? [120, 0, 8] : [176, 6, 16], 7, 7, 3); coracao3.nx = 15; }
const pulsa = {};                                             // coração que acabou de entrar chega crescendo
function desenhaCoracoes(passada, t) {
  const painel = montagem.item && montagem.item.tipo === 'paineis', n = [painel ? coracoesPainel() : state === 'intro' ? 4 : hero.hp, state === 'intro' && !painel ? 4 : painel ? 0 : villain.hp];
  palco.caixas.forEach((c, s) => { for (let i = 0; i < 4; i++) {
    const id = s * 4 + i, on = i < n[s]; pulsa[id] = clamp((pulsa[id] === undefined ? (on ? 1 : 0) : pulsa[id]) + (on ? cena.dt * 3.2 : -1), 0, 1); if (!on) continue; const k = pulsa[id], e = k < 1 ? 1 + 1.4 * Math.sin(k * Math.PI) * (1 - k) - (1 - k) : 1 + 0.025 * Math.sin(t * 3 + i), q = c.h * 0.86 / 14 * e;
    desenhaVox(coracao3, M4.poe([c.x0 + c.c * (i + 0.5), c.y, c.z + 0.04 + (1 - k) * 1.2], Math.sin(t * 0.9 + i * 0.7) * 0.22), [q * c.c / c.h * 1.02, q, q], passada, { rug: 0.22, passa: 0.1, bloco: 0.4, cor: 1 }, [1, 1, 1, 0.05]);
  } });
}
// pedaços do coração perdido, caindo da caixa
let cubo = null;
function montarCubo() { const v = novoVox(1); poeVox(v, 0, 0, 0, 1, 255, 255, 255, 255, 0, 0, 1, 1); cubo = enviaVox(v); }
function desenhaCacos(passada) { const z = -12.4, e = escZ(z); for (const p of shards) { const s = hexToRgb(p.c), a = p.x * 3.1 + p.y * 0.7; desenhaVox(cubo, M4.poe([colX(p.x, z), yDe(p.y * OVY, z), z + ((p.x * 7.3) % 1) * 0.8], a, 1, a * 0.6), [0.085 * e, 0.06 * e, 0.07 * e], passada, { rug: 0.25, bloco: 1 }, [s[0] / 255 * 1.4, s[1] / 255, s[2] / 255, 0.2]); } }

// ---------- nuvens: as da abertura, degrau por degrau, com barriga ----------
const NUVENS = [
  [1, 7, -19, '......####......................./.....######...###................/....########...###.............../...################............../.##################.##.........../.######################........../.############################..../.#############################.../.##############################../.##############################../.################################/.################################/.################################/.###############################./.###########################...../###########################....../.###############..###...##......./.########..#####..##............./.#######....###................../..#####......#...................'],
  [124, 13, -21, '..........................###....####......./..........................####..######....../.........................############....###/.........................##############.####/.........................###################/.........................###################/........................####################/........................####################/........................####################/........................####################/........................####################/.........................###################/.........................###################/........................####################/############################################/################################.###########/##########################..##.....########./####...#####.#####.#####....#......#######../.........##.........####....................'],
  [31, 31, -17.5, '..........................#......................./..................###....####....###............../..............#...####.#######.######............./..........#.###..#####.#######..######...###....../..........#############################.#####...../........###############################.######..../....##.#######################################..../.##############################################.#./##################################################/.#################################################/....###########################################.../.....#########################################..../......###..######.#############.##########...#..../............####.....###...###...####.####......../............###...................##..............'],
  [152, 37, -18, '...........####./..........######/......###.######/......##########/.....###########/...#############/..##############/.###############/################/.#.#############/....###.########/.....##..####.../.........###....'],
];
const nuvens3 = [];
function montarNuvens() {
  const rnd = sorteio(77); for (const [cx, cy, z, txt] of NUVENS) {
    const l = txt.split('/'), nx = l[0].length, ny = l.length, m = new Uint8Array(nx * ny); l.forEach((s, y) => { for (let x = 0; x < nx; x++) m[y * nx + x] = s[x] === '#' ? 1 : 0; });
    // célula mais larga que alta: estica a silhueta para calcular a barriga
    const e = balao(nx, ny, m, 5), nz = 13, cheio = new Uint8Array(nx * ny * nz); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) if (m[y * nx + x]) { const h = Math.max(1, Math.round(e[y * nx + x] * 1.1 + rnd() * 0.8)); for (let k = Math.max(0, 6 - h); k <= Math.min(12, 6 + h); k++) cheio[k * nx * ny + y * nx + x] = 1; }
    const s = escZ(z); nuvens3.push({ v: cascaVox(nx, ny, nz, cheio, (k, x, y) => { const t = 1 - y / ny; return [80 + 26 * t, 66 + 22 * t, 141 + 34 * t]; }, 0, 0, 6), p: [xDe(cx * OVX, z), yDe(cy * OVY, z), z], tam: [OVX / 100 * s, OVY / 100 * s, OVX / 100 * s * 0.75], f: rnd() * 6 });
  }
  // as mesmas nuvens, mais longe e para os lados, para quando a câmera gira
  for (const [i, x, y, z, e] of [[2, -34, 9, -30, 1.8], [0, 22, 11, -31, 2], [1, -8, 13.5, -34, 1.7], [2, 12, 5, -36, 2.3], [3, -20, 4.5, -28, 1.8], [0, -27, 1.5, -24, 1.1], [1, 17, 2.4, -26, 1.4]]) { const n = nuvens3[i]; nuvens3.push({ v: n.v, p: [x, y, z], tam: V.vezes(n.tam, e), f: rnd() * 6 }); }
}
function desenhaNuvens(t) { for (const n of nuvens3) desenhaVox(n.v, M4.poe([n.p[0] + Math.sin(t * 0.05 + n.f) * 0.5, n.p[1] + Math.sin(t * 0.21 + n.f) * 0.05, n.p[2]]), n.tam, 'cor', { rug: 0.95, passa: 0.7, bloco: 0.45, cor: 1.5 }, [1, 1, 1, 0.3 + cena.clarao * 2]); }

// ---------- estouro do golpe: a estrela amarela sobre a explosão vermelha, em blocos ----------
let estouro3 = null;
function montarEstouro() {
  const { w, h } = EXTRA.impacto, ix = unb64(EXTRA.impacto.px), m = new Uint8Array(w * h), am = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (ix[i] !== 255) { m[i] = 1; const c = PALRGB[ix[i]]; if (c[1] > 110) am[i] = 1; }
  const e = balao(w, h, m, 3), nz = 9, cheio = new Uint8Array(w * h * nz); for (let i = 0; i < w * h; i++) if (m[i]) { const k = am[i] ? 4 : Math.max(1, Math.round(e[i] * 0.7)); for (let q = 4 - k; q <= 4 + k; q++) cheio[q * w * h + i] = 1; }
  estouro3 = cascaVox(w, h, nz, cheio, (k, x, y) => { const c = PALRGB[ix[y * w + x]]; return [c[0], c[1], c[2], am[y * w + x] ? 90 : 170]; }, w >> 1, h >> 1, 4);
}
function desenhaEstouros() {
  for (const e of estouros) { const k = Math.min(1, e.t / 5), s = (0.55 + 0.75 * k) * (e.t > 12 ? Math.max(0, 1 - (e.t - 12) / 6) : 1), q = lugarNoPalco('vfloor', e.x, e.y); if (s > 0) desenhaVox(estouro3, M4.poe([q[0], q[1], q[2] + 0.75], cena.giro, s, 0, (e.x * 7 % 1) * 0.5), [OVX / 100, OVY / 100, 0.06], 'cor', { rug: 0.9, bloco: 0.6 }, [1, 1, 1, 0.3]); }
}
