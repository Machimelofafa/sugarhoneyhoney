// ===================================================================
// Atores filmados: são os do vídeo, ponto por ponto. Cada quadro virou um corpo com volume (ferramentas/filmados): tronco, braços e
// pernas são peças soltas, com frente, costas e a profundidade de cada uma. De frente, a imagem é a do vídeo, na cor do vídeo; quem
// arrasta a câmera vê o corpo de lado. O jogo escolhe o quadro, como no original.
// ===================================================================
const FILME = A.filmados;                              // { cor, prof: folhas; q: { nome: { o: lado, a: âncora, e: pontos do corpo por ponto do quadro, q: quadril, c: cabeça, l: peças } } }
const PT3 = 1.06 * PXA / 100;                                // um ponto do corpo, no palco
const filme = { cor: null, prof: null, L: 0, A: 0, malhas: {}, falta: [] };
let PFILME = null, PFILME_S = null;
async function carregarFilmados() {
  const [c, z] = await Promise.all([imagem(FILME.cor), imagem(FILME.prof)]); filme.L = c.width; filme.A = c.height; filme.cor = textura({ img: c }); filme.prof = bytes(z); FILME.cor = FILME.prof = null; filme.falta = Object.keys(FILME.q);
  const vs = sombra => `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aT; uniform mat4 uM; ${sombra ? '' : 'out vec3 vP; out vec3 vN; out vec3 vT; out vec2 vF;'}
void main() { vec4 p = uM * vec4(aP.xyz / 32., 1.); ${sombra ? 'gl_Position = uSomb * p;' : 'vP = p.xyz; vN = mat3(uM) * aN.xyz; vF = aN.zw / 127.; vT = vec3(aT, aP.w / 16.); gl_Position = uVP * p;'} }`;
  PFILME = programa(vs(false), GL_LUZ + `
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vF; out vec4 cor; uniform sampler2D tFilme; uniform vec2 uFolha; uniform vec4 uTinta; uniform vec3 uCabelo; uniform float uSombreia;
// a cor que, revelada no fim (87-motor.js), dá de volta exatamente a do vídeo
vec3 desrevela(vec3 y) { y = min(y, vec3(.985)); vec3 b = .59 * y - .03, a = 2.51 - 2.43 * y; y = (b + sqrt(b * b + 4. * a * (.14 * y))) / (2. * a) / .72; float l = dot(y, vec3(.3, .55, .15)); return max(vec3(0.), l + (y - l) / 1.05) / uGeral.y; }
vec3 ponto(vec2 t) { vec2 q = t - .5, b = floor(q), f = clamp((q - b - .5) / clamp(fwidth(t), 1e-3, 1.) + .5, 0., 1.); return lin(texture(tFilme, (b + .5 + f) / uFolha).rgb); }      // ponto nítido, sem serrilha
void main() {
  vec3 N = normalize(vN), luz = vec3(0.), c = ponto(vT.xy);
  // de frente, é o ponto do vídeo e mais nada; o flanco, que o vídeo só mostra de raspão, repete os pontos de dentro do corpo, dobrados na quina
  float k = smoothstep(1.15, 1.8, dot(normalize(uOlho.xz - vP.xz), N.xz) / max(vF.x, .06)); vec3 lado = ponto(vec2(vT.z, vT.y)); lado = mix(lado, uCabelo * (.55 + 1.6 * dot(lado, vec3(.3, .55, .15))), clamp(vF.y * smoothstep(.15, -.25, vF.x), 0., 1.));
  c = mix(c, lado, k) * mix(1., .7 + .3 * smoothstep(-.5, .5, vF.x), k) * mix(1. - uSombreia, 1., uSombreia > 0. ? sombra(vP + uSol.xyz * 1.1, uSol.xyz) : 1.);
  for (int i = 0; i < ${NLUZ}; i++) { vec3 d = uLuzP[i].xyz - vP; float r = uLuzP[i].w, q = dot(d, d); if (q > r * r || r <= 0.) continue; float l = sqrt(q), u = 1. - q / (r * r); luz += uLuzC[i].rgb * u * u / (q + .6) * clamp(dot(N, d / l) * .7 + .3, 0., 1.); }
  c = c * uTinta.rgb * (1. + min(luz * .22, vec3(1.5)) + uTinta.a); cor = vec4(desrevela(c), 0.);      // alfa 0: o motor não soma brilho nem oclusão
}`);
  PFILME_S = programa(vs(true), `void main() {}`);
}
// ---------- casca fechada de uma peça: um vértice por canto de ponto, na frente e atrás, e parede em toda a beirada ----------
// w, h: tamanho; em: pontos cheios (com 1 de margem); za: [frente, costas] em pontos; lugar(x, y, z) → posição; u0, v0: canto na folha
const novaCasca = () => ({ P: [], N: [], I: [] });
function casca({ P, N, I }, w, h, em, za, lugar, u0, v0, cab, costas = true) {
  const W = w + 2, viz = (i, f) => { for (const [d, k] of [[0, 4], [-1, 2], [1, 2], [-W, 2], [W, 2], [-W - 1, 1], [-W + 1, 1], [W - 1, 1], [W + 1, 1]]) if (em[i + d]) f(i + d, k); };
  const z = za.map(a => { const r = new Float32Array(a.length); for (let y = 1; y <= h; y++) for (let x = 1; x <= w; x++) { const i = y * W + x; if (!em[i]) continue; let t = 0, p = 0; viz(i, (j, k) => { t += a[j] * k; p += k; }); r[i] = t / p; } return r; });
  // dobra: em cada linha, a distância até a quina mais próxima, medida para dentro (z), vira posição na folha
  const qe = new Int16Array(W * (h + 2)), qd = new Int16Array(W * (h + 2));
  for (let y = 1; y <= h; y++) { for (let x = 1; x <= w; x++) { const i = y * W + x; if (em[i]) qe[i] = em[i - 1] ? qe[i - 1] : x; } for (let x = w; x >= 1; x--) { const i = y * W + x; if (em[i]) qd[i] = em[i + 1] ? qd[i + 1] : x; } }
  const dobra = (x, i, zz) => { const a = qe[i], b = qd[i], esq = x - a + 1 < b + 1 - x, q = i - i % W + (esq ? a : b), dz = Math.min(Math.abs(zz - (z[0][q] + z[1][q]) / 2) + 3.5, (b - a) * 0.6 + 0.5); return esq ? a - 1 + dz : b - dz; };      // pula os 3 pontos da borda, escuros de cenário
  const V0 = [new Int32Array(W * (h + 1)).fill(-1), new Int32Array(W * (h + 1)).fill(-1)], canto = (x, y, f) => {
    const k = y * W + x; if (V0[f][k] >= 0) return V0[f][k]; let t = 0, n = 0, c = 0, l = 0; for (const i of [k, k + 1, k + W, k + W + 1]) if (em[i]) { t += z[f][i]; if (cab) c += cab[i]; l = i; n++; }
    P.push(...lugar(x, y, t / n), u0 + x, v0 + y, (u0 + dobra(x, l, t / n)) * 16, c / n * 127); N.push(0, 0, 0); return V0[f][k] = P.length / 7 - 1;
  }, face = (a, b, c) => {
    const p = a * 7, q = b * 7, r = c * 7, ux = P[q] - P[p], uy = P[q + 1] - P[p + 1], uz = P[q + 2] - P[p + 2], vx = P[r] - P[p], vy = P[r + 1] - P[p + 1], vz = P[r + 2] - P[p + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    I.push(a, b, c); for (const i of [a * 3, b * 3, c * 3]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; }
  }, quad = (a, b, c, d) => { face(a, b, c); face(a, c, d); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y + 1) * W + x + 1; if (!em[i]) continue; const f = [[x, y], [x, y + 1], [x + 1, y + 1], [x + 1, y]].map(q => canto(q[0], q[1], 0)); quad(f[0], f[1], f[2], f[3]); if (!costas && em[i - 1] && em[i + 1] && em[i - W] && em[i + W]) continue;
    const t = [[x, y], [x, y + 1], [x + 1, y + 1], [x + 1, y]].map(q => canto(q[0], q[1], 1)); if (costas) quad(t[3], t[2], t[1], t[0]); if (!em[i - 1]) quad(t[0], t[1], f[1], f[0]); if (!em[i + 1]) quad(f[3], f[2], t[2], t[3]); if (!em[i - W]) quad(t[0], f[0], f[3], t[3]); if (!em[i + W]) quad(f[1], t[1], t[2], f[2]);
  }
}
// manda para a placa: 16 bytes por vértice (posição × 32, normal, lugar na folha). Em cima de uma malha pronta, troca o que havia nela.
function enviaCasca({ P, N, I }, m) {
  const n = P.length / 7, b = new ArrayBuffer(n * 16), p = new Int16Array(b), s = new Int8Array(b), curto = n < 65536, uso = m ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
  for (let i = 0; i < n; i++) { const k = i * 8, v = i * 7, l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; p[k] = P[v] * 32; p[k + 1] = P[v + 1] * 32; p[k + 2] = P[v + 2] * 32; p[k + 3] = P[v + 5]; for (let j = 0; j < 3; j++) s[i * 16 + 8 + j] = N[i * 3 + j] / l * 127; s[i * 16 + 11] = P[v + 6]; p[k + 6] = P[v + 3]; p[k + 7] = P[v + 4]; }
  if (!m) m = {}; if (!m.vao) { m.vao = gl.createVertexArray(); m.b = gl.createBuffer(); m.i = gl.createBuffer(); }
  gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, b, uso); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, false, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.SHORT, false, 16, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, curto ? new Uint16Array(I) : new Uint32Array(I), uso); gl.bindVertexArray(null); m.n = I.length; m.tipo = curto ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT; return m;
}
// as folhas trazem, por ponto, a frente e as costas de cada peça do corpo
function malhaFilmada(id) {
  if (filme.malhas[id]) return filme.malhas[id]; const Q = FILME.q[id], d = filme.prof, e = Q.e, c = novaCasca();
  for (const [, sx, sy, w, h, ox, oy] of Q.l) {
    const W = w + 2, n = W * (h + 2), em = new Uint8Array(n), cab = new Uint8Array(n), f = new Float32Array(n), t = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = ((sy + y) * filme.L + sx + x) * 4, i = (y + 1) * W + x + 1; if (d[k + 2] < 128) continue; em[i] = 1; cab[i] = d[k + 2] < 230 ? 1 : 0; f[i] = (d[k] - 128) / 3; t[i] = (d[k + 1] - 128) / 3; }
    casca(c, w, h, em, [f, t], (x, y, z) => [(ox + x - Q.a[0]) * e, (Q.a[1] - oy - y) * e, z * e], sx, sy, cab);
  }
  return filme.malhas[id] = enviaCasca(c);
}
// os quadros que ainda não apareceram ficam prontos aos poucos, para o jogo não engasgar quando um deles entra
function adiantaFilme() { while (filme.falta.length) { const id = filme.falta.shift(); if (!filme.malhas[id]) { malhaFilmada(id); return; } } }

// ---------- que quadro cada um mostra: a escolha do original (75-quadros.js), nos quadros inteiros do vídeo ----------
const daVez = (l, i) => l[((Math.floor(i) % l.length) + l.length) % l.length];
function filmeHeroi() {
  const h = hero, [, nome, n] = heroSprite().split('.'), k = Number(n);
  switch (nome) {
    case 'walk': return daVez(['walk.0', 'walk.1', 'walk.2', 'walk.3'], h.walk / 4.5);
    case 'guard': return daVez(['guard.0', 'guard.0', 'hurt.0'], frame / 20);
    case 'duck': return daVez(['duck.0', 'duck.1'], frame / 20);
    case 'crawl': return daVez(['crawl.0', 'crouch.0'], h.walk / 4);
    case 'climb': return daVez(['climb.0', 'climb.3', 'climb.2', 'climb.1'], frame / 12);
    case 'punch': return k === 2 ? 'punch.1' : 'punch.0';
    case 'kick': return k ? 'kick.1' : 'kick.0';
    case 'jump': return k ? 'jump.1' : 'jump.0';
    case 'fall': return h.state === 'trap' || h.state === 'abismo' ? 'fall.0' : k ? 'fall.0' : 'jump.1';
    case 'swim': return 'swim.0';
    default: return nome + '.0';                               // parado, agachado, joelho, golpe levado, chegada ao chão
  }
}
function filmeVilao() {
  const v = villain, anda = () => daVez(['walk.0', 'guard.1', 'arma.0', 'guard.0'], v.walk / 5);
  switch (v.state) {
    case 'down': return 'down.0';
    case 'rise': return v.t < 14 ? 'down.0' : 'hurt.0';
    case 'hurt': return 'hurt.0';
    case 'windup': return 'arma.0';
    case 'kick': return v.t < 4 ? 'kick.1' : 'kick.2';
    case 'pwind': return 'guard.1';
    case 'punch': return 'punch.0';
    case 'walk': return anda();
    case 'tonto': return Math.abs(v.x - 62) > 0.5 ? anda() : daVez(['guard.1', 'hurt.0'], frame / 34);
    default: return daVez(['guard.0', 'guard.1'], frame / 18);
  }
}
function filmeMoca() {
  const m = girl;
  if (m.estado === 'beira') return raio ? 'fright.0' : daVez(['edge.0', 'cheer.1', 'edge.0', 'cheer.2'], frame / 24);
  if (m.estado === 'torce') return daVez(['cheer.0', 'cheer.1', 'cheer.0', 'cheer.2'], frame / 18);
  if (m.estado === 'anda') return daVez(['walk.0', 'walk.1', 'walk.2', 'walk.3'], m.walk / 3.3);
  return daVez(['idle.0', 'idle.1', 'idle.0', 'idle.1', 'pose.0', 'idle.2', 'idle.2', 'idle.3', 'idle.3'], frame / 36);
}
// a dança: em que passo entra cada quadro do vídeo
const DUETO = [0, 7, 17, 26, 35, 43, 47, 52, 62];
function passoFilme(e, quem, dt, ja) {
  if (quem === 'duo') {
    const it = montagem.item, f = it && it.tipo === 'duo' ? montagem.t / DUO_STEP : DUO_FRAMES - 1; let i = DUETO.length - 1; while (i && f < DUETO[i]) i--; e.filme = [`duo.${i}.h`, `duo.${i}.g`]; e.vira = winData.side < 0;
    const x = e.p[0] + (FILME.q[e.filme[0]].q[0] + FILME.q[e.filme[1]].q[0]) / 2 * PT3 * (e.vira ? -1 : 1); e.meio = ja || e.meio === undefined ? x : mix(e.meio, x, 1 - Math.exp(-dt * 5)); return;      // meio: a câmera acompanha o casal
  }
  const id = quem === 'hero' ? 'hero.' + filmeHeroi() : quem === 'vil' ? 'vil.' + filmeVilao() : 'girl.' + filmeMoca(), dir = (quem === 'hero' ? hero : quem === 'vil' ? villain : girl).dir;
  if (e.dir !== undefined && e.dir !== dir && !ja) { e.antes = e.filme; e.viraAntes = e.vira; e.lado = -dir; e.volta = 1; } else e.volta = ja ? 0 : Math.max(0, e.volta - dt / 0.2);
  if (DBG && filme.forca && quem === 'hero') { e.filme = [filme.forca]; e.vira = false; e.volta = 0; return; }      // conferência: um quadro escolhido no lugar do herói
  e.filme = [id]; e.dir = dir; e.vira = FILME.q[id].o !== dir;
}
function desenhaCasca(v, tex, L, A, m, passada, tinta, cabelo, sombreia = 0.3) {
  const sombra = passada === 'sombra', P = sombra ? PFILME_S : PFILME, u = P.usa(); gl.uniformMatrix4fv(u.uM, false, m);
  if (!sombra) { P.tex('tFilme', tex); gl.uniform2f(u.uFolha, L, A); gl.uniform4fv(u.uTinta, tinta || [1, 1, 1, cena.clarao * 1.4]); gl.uniform3fv(u.uCabelo, cabelo || [0, 0, 0]); gl.uniform1f(u.uSombreia, sombreia); } gl.bindVertexArray(v.vao); gl.drawElements(gl.TRIANGLES, v.n, v.tipo, 0);
}
function desenhaFilmado(id, m, passada, tinta) { if (DBG && id === filme.forca) filme.ultima = m; desenhaCasca(malhaFilmada(id), filme.cor, filme.L, filme.A, m, passada, tinta, FILME.q[id].k); }
