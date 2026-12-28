// ===================================================================
// Atores filmados: são os do vídeo, ponto por ponto. Cada quadro virou um corpo com volume (ferramentas/filmados): tronco, braços e
// pernas são peças soltas, com frente, costas e a profundidade de cada uma. De frente, a imagem é a do vídeo, na cor do vídeo; quem
// arrasta a câmera vê o corpo de lado. O jogo escolhe o quadro, como no original.
// A cabeça é outra história: cada ator tem uma só, em volume, a mesma em todos os quadros. O quadro só diz onde ela fica e para onde olha.
// ===================================================================
const FILME = A.filmados;                              // { cor, prof: folhas; q: { nome: { o: lado, a: âncora, e: pontos do corpo por ponto do quadro, q: quadril, c: cabeça, l: peças } } }
const PT3 = 1.06 * PXA / 100;                                // um ponto do corpo, no palco
const filme = { cor: null, prof: null, L: 0, A: 0, malhas: {}, falta: [], tona: -1e4 };
let PFILME = null, PFILME_S = null;
async function carregarFilmados() {
  const [c, z, r] = await Promise.all([imagem(FILME.cor), imagem(FILME.prof), imagem(FILME.rosto)]); filme.rosto = textura({ img: r, mip: true }); FILME.rosto = null; filme.L = c.width; filme.A = c.height; filme.cor = textura({ img: c, mip: true }); filme.prof = bytes(z); filme.LZ = z.width; filme.R = c.width / z.width; FILME.cor = FILME.prof = null; filme.falta = Object.keys(FILME.q);
  const vs = sombra => `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aT; uniform mat4 uM; ${sombra ? '' : 'out vec3 vP; out vec3 vN; out vec3 vT; out vec2 vF;'}
void main() { vec4 p = uM * vec4(aP.xyz / 256., 1.); ${sombra ? 'gl_Position = uSomb * p;' : 'vP = p.xyz; vN = mat3(uM) * aN.xyz; vF = aN.zw / 127.; vT = vec3(aT, aP.w / 32767.); gl_Position = uVP * p;'} }`;
  PFILME = programa(vs(false), GL_LUZ + `
in vec3 vP; in vec3 vN; in vec3 vT; in vec2 vF; out vec4 cor; uniform sampler2D tFilme; uniform vec4 uTinta; uniform vec3 uCabelo; uniform float uSombreia, uCorta, uTona, uCabeca;
// a cor que, revelada no fim (87-motor.js), dá de volta exatamente a do vídeo
vec3 desrevela(vec3 y) { y = min(y, vec3(.985)); vec3 b = .59 * y - .03, a = 2.51 - 2.43 * y; y = (b + sqrt(b * b + 4. * a * (.14 * y))) / (2. * a) / .72; float l = dot(y, vec3(.3, .55, .15)); return max(vec3(0.), l + (y - l) / 1.05) / uGeral.y; }
vec3 ponto(vec2 t) { return lin(texture(tFilme, t, -.6).rgb); }
void main() {
  if (vP.y < uTona) discard;                                                  // o que já está debaixo d'água
  if (uCorta > 0. && texture(tFilme, vT.xy).a < uCorta) discard;                // nos planos fechados, a silhueta é a da imagem
  vec3 N = normalize(vN), luz = vec3(0.), c = ponto(vT.xy);
  // de frente, é o ponto do vídeo e mais nada; o flanco, que o vídeo só mostra de raspão, repete os pontos de dentro do corpo, dobrados na quina
  float k = uCabeca > .5 ? 0. : smoothstep(1.15, 1.8, dot(normalize(uOlho.xz - vP.xz), N.xz) / max(vF.x, .06)); vec3 lado = lin(texture(tFilme, vec2(vT.z, vT.y), 2.).rgb); lado = mix(lado, uCabelo * (.55 + 1.6 * dot(lado, vec3(.3, .55, .15))), clamp(vF.y * smoothstep(.15, -.25, vF.x), 0., 1.));
  c = mix(c, lado, k) * mix(1., .7 + .3 * smoothstep(-.5, .5, vF.x), k) * mix(1. - uSombreia, 1., uSombreia > 0. ? sombra(vP + uSol.xyz * 1.1, uSol.xyz) : 1.);
  // a cabeça é uma malha inteira, com a luz do retrato: um claro-escuro leve, do lado do refletor, dá o volume quando ela vira
  if (uCabeca > .5) c *= .74 + .34 * smoothstep(-.55, .95, dot(N, normalize(uSol.xyz + vec3(0., 0., .5))));
  for (int i = 0; i < ${NLUZ}; i++) { vec3 d = uLuzP[i].xyz - vP; float r = uLuzP[i].w, q = dot(d, d); if (q > r * r || r <= 0.) continue; float l = sqrt(q), u = 1. - q / (r * r); luz += uLuzC[i].rgb * u * u / (q + .6) * clamp(dot(N, d / l) * .7 + .3, 0., 1.); }
  c = c * uTinta.rgb * (1. + min(luz * .22, vec3(1.5)) + uTinta.a); cor = vec4(desrevela(c), 0.);      // alfa 0: o motor não soma brilho nem oclusão
}`);
  PFILME_S = programa(vs(true), `void main() {}`);
}
// ---------- casca fechada e lisa de uma peça: frente, costas e a parede entre as duas, com a beirada passando entre os pontos ----------
// w, h: tamanho da grade; cob: quanto de cada ponto é do ator (0 a 1); F, B: altura da frente e das costas; lugar(x, y, z) → posição; U(x), V(y): lugar na folha (0 a 1)
const novaCasca = () => ({ P: [], N: [], I: [] });
function casca({ P, N, I }, w, h, cob, F, B, lugar, U, V, cab, costas = true) {
  const n = w * h, em = i => cob[i] >= 0.5, corta = (d, f) => (cob[d] - 0.5) / Math.max(cob[d] - cob[f], 1e-4);
  // dobra: em cada linha, a distância até a quina mais próxima, medida para dentro (z), vira posição na folha
  const qe = new Float32Array(n), qd = new Float32Array(n), ze = new Float32Array(n), zd = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!em(i)) continue; let f = x; while (f + 1 < w && em(y * w + f + 1)) f++; const j = y * w + f, e0 = x ? x - corta(i, i - 1) : 0, d0 = f + 1 < w ? f + corta(j, j + 1) : f, a = (F[i] + B[i]) / 2, b = (F[j] + B[j]) / 2;
    for (let k = i; k <= j; k++) { qe[k] = e0; qd[k] = d0; ze[k] = a; zd[k] = b; } x = f;
  }
  const ponto = (x, y, z, i) => { const esq = x - qe[i] < qd[i] - x, dz = Math.min(Math.abs(z - (esq ? ze[i] : zd[i])) + 1.5, (qd[i] - qe[i]) * 0.6), l = lugar(x, y, z); P.push(l[0], l[1], l[2], U(x), V(y), U(esq ? qe[i] + dz : qd[i] - dz), cab ? cab[i] * 127 : 0); N.push(0, 0, 0); return P.length / 7 - 1; };
  const nos = [0, 1].map(() => new Int32Array(n).fill(-1)), hor = [0, 1].map(() => new Int32Array(n).fill(-1)), ver = [0, 1].map(() => new Int32Array(n).fill(-1));
  const no = (i, l) => nos[l][i] >= 0 ? nos[l][i] : nos[l][i] = ponto(i % w, Math.floor(i / w), l ? B[i] : F[i], i);
  const meio = (i, j, l) => {                                  // onde a beirada cruza a linha entre dois vizinhos
    const m = Math.min(i, j), g = Math.abs(i - j) === 1 ? hor[l] : ver[l]; if (g[m] >= 0) return g[m]; const d = em(i) ? i : j, f = d === i ? j : i, t = corta(d, f), xd = d % w, yd = Math.floor(d / w), c = (F[d] + B[d]) / 2, e = (F[d] - B[d]) * 0.25;
    return g[m] = ponto(xd + (f % w - xd) * t, yd + (Math.floor(f / w) - yd) * t, l ? c - e : c + e, d);
  };
  const face = (a, b, c) => {
    const p = a * 7, q = b * 7, r = c * 7, ux = P[q] - P[p], uy = P[q + 1] - P[p + 1], uz = P[q + 2] - P[p + 2], vx = P[r] - P[p], vy = P[r + 1] - P[p + 1], vz = P[r + 2] - P[p + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    I.push(a, b, c); for (const i of [a * 3, b * 3, c * 3]) { N[i] += nx; N[i + 1] += ny; N[i + 2] += nz; }
  };
  const fecha = v => {                                         // v: contorno de um pedaço, cada item [i, j] (j < 0: o próprio ponto)
    const a = v.map(q => q[1] < 0 ? no(q[0], 0) : meio(q[0], q[1], 0)), b = v.map((q, k) => costas || q[1] >= 0 ? q[1] < 0 ? no(q[0], 1) : meio(q[0], q[1], 1) : -1);
    for (let k = 2; k < v.length; k++) { face(a[0], a[k - 1], a[k]); if (costas) face(b[0], b[k], b[k - 1]); }
    for (let k = 0; k < v.length; k++) { const m = (k + 1) % v.length; if (v[k][1] >= 0 && v[m][1] >= 0) { face(b[k], b[m], a[m]); face(b[k], a[m], a[k]); } }
  };
  for (let y = 0; y + 1 < h; y++) for (let x = 0; x + 1 < w; x++) {
    const i = y * w + x, q = [i, i + w, i + w + 1, i + 1], d = q.map(em), t = d[0] + d[1] + d[2] + d[3]; if (!t) continue;
    if (t === 2 && d[0] === d[2]) { for (let k = 0; k < 4; k++) if (d[k]) fecha([[q[k], -1], [q[k], q[(k + 1) % 4]], [q[(k + 3) % 4], q[k]]]); continue; }
    const v = []; for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (d[k]) v.push([q[k], -1]); if (d[k] !== d[m]) v.push([q[k], q[m]]); } fecha(v);
  }
}
// normais alisadas pelos vizinhos, para a quina entre a frente e o flanco não sair serrilhada
function alisaNormais(c, vezes) {
  for (let v = 0; v < vezes; v++) {
    const { N, I } = c, S = N.slice(); for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; S[i] = N[i] * 2; S[i + 1] = N[i + 1] * 2; S[i + 2] = N[i + 2] * 2; }
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k] * 3, b = I[t + (k + 1) % 3] * 3; for (let j = 0; j < 3; j++) { S[a + j] += N[b + j]; S[b + j] += N[a + j]; } } c.N = S;
  }
  return c;
}
// manda para a placa: 16 bytes por vértice (posição × 256, normal, lugar na folha). Em cima de uma malha pronta, troca o que havia nela.
function enviaCasca({ P, N, I }, m) {
  const n = P.length / 7, b = new ArrayBuffer(n * 16), p = new Int16Array(b), u = new Uint16Array(b), s = new Int8Array(b), curto = n < 65536, uso = m ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW;
  for (let i = 0; i < n; i++) { const k = i * 8, v = i * 7, l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; p[k] = P[v] * 256; p[k + 1] = P[v + 1] * 256; p[k + 2] = P[v + 2] * 256; p[k + 3] = P[v + 5] * 32767; for (let j = 0; j < 3; j++) s[i * 16 + 8 + j] = N[i * 3 + j] / l * 127; s[i * 16 + 11] = P[v + 6]; u[k + 6] = P[v + 3] * 65535; u[k + 7] = P[v + 4] * 65535; }
  if (!m) m = {}; if (!m.vao) { m.vao = gl.createVertexArray(); m.b = gl.createBuffer(); m.i = gl.createBuffer(); }
  gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, b, uso); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, false, 16, 8); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, 16, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, curto ? new Uint16Array(I) : new Uint32Array(I), uso); gl.bindVertexArray(null); m.n = I.length; m.tipo = curto ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT; return m;
}
// a folha de profundidade traz, por ponto da malha, a frente, as costas e quanto daquele ponto é do ator (e se, atrás, é cabelo)
function malhaFilmada(id) {
  if (filme.malhas[id]) return filme.malhas[id]; const Q = FILME.q[id], d = filme.prof, e = Q.e, c = novaCasca();
  for (const [, sx, sy, w, h, ox, oy, lo, kz] of Q.l) {
    const n = w * h, cob = new Float32Array(n), cab = new Uint8Array(n), F = new Float32Array(n), B = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = ((sy + y) * filme.LZ + sx + x) * 4, i = y * w + x; cob[i] = (d[k + 2] & 127) / 127; cab[i] = d[k + 2] >> 7; F[i] = lo + d[k] * kz; B[i] = lo + d[k + 1] * kz; }
    casca(c, w, h, cob, F, B, (x, y, z) => [(ox + x + 0.5 - Q.a[0]) * e, (Q.a[1] - oy - y - 0.5) * e, z * e], x => (sx + x + 0.5) / filme.LZ, y => (sy + y + 0.5) * filme.R / filme.A, cab);
  }
  return filme.malhas[id] = enviaCasca(alisaNormais(c, 3));
}
// os quadros que ainda não apareceram ficam prontos aos poucos, para o jogo não engasgar quando um deles entra
function adiantaFilme() { while (filme.falta.length) { const id = filme.falta.shift(); if (!filme.malhas[id]) { malhaFilmada(id); return; } } }

// ---------- que quadro cada um mostra: a escolha do original (75-quadros.js), nos quadros inteiros do vídeo ----------
const daVez = (l, i) => l[((Math.floor(i) % l.length) + l.length) % l.length];
function filmeHeroi() {
  const h = hero, [, nome, n] = heroSprite().split('.'), k = Number(n); if (h.state === 'espanto') return 'hurt.0';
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
    case 'idle': return 'walk.3';                              // em pé, sem guarda: a postura de repouso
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
function passoFilme(e, a, dt, ja) {
  e.desl = a.desl || null; if (a.filme) { e.filme = a.filme; e.vira = false; e.volta = 0; e.dir = undefined; return; }
  const quem = a.quem, id = a.pose || (quem === 'hero' ? 'hero.' + filmeHeroi() : quem === 'vil' ? 'vil.' + filmeVilao() : 'girl.' + filmeMoca()), dir = a.dir || (quem === 'hero' ? hero : quem === 'vil' ? villain : girl).dir;
  if (e.dir !== undefined && e.dir !== dir && !ja) { e.antes = e.filme; e.viraAntes = e.vira; e.lado = -dir; e.volta = 1; } else e.volta = ja ? 0 : Math.max(0, e.volta - dt / 0.2);
  if (DBG && filme.forca && quem === 'hero') { e.filme = [filme.forca]; e.vira = false; e.volta = 0; return; }      // conferência: um quadro escolhido no lugar do herói
  e.filme = [id]; e.dir = dir; e.vira = FILME.q[id].o !== dir;
}
// a malha da cabeça de cada um, já no tamanho do corpo: posição × 256, normal e lugar na folha
function montarCabecas() {
  filme.cab = {}; for (const [quem, d] of Object.entries(FILME.cab)) {
    const b = k => Uint8Array.from(atob(d[k]), c => c.charCodeAt(0)).buffer, p = new Int16Array(b('p')), n = new Int8Array(b('n')), u = new Uint16Array(b('u')), c = novaCasca(); c.I = Array.from(new Uint16Array(b('i')));
    for (let i = 0; i < p.length / 3; i++) { const U = u[i * 2] / 65535; c.P.push(p[i * 3] / 256, p[i * 3 + 1] / 256, p[i * 3 + 2] / 256, U, u[i * 2 + 1] / 65535, U, 0); c.N.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); }
    filme.cab[quem] = enviaCasca(c);
  } FILME.cab = null;
}
const DONO = id => id.startsWith('duo') ? (id.endsWith('g') ? 'girl' : 'hero') : id.split('.')[0];
const poeCabeca = r => M4.vezes(M4.poe([r[0], r[1], r[2]], 0, 1, 0, r[5]), M4.vezes(M4.poe([0, 0, 0], 0, 1, r[4]), M4.poe([0, 0, 0], r[3])));      // lugar; e o giro do pescoço, a inclinação e a queda para o lado
function desenhaCasca(v, tex, L, A, m, passada, tinta, cabelo, sombreia = 0.3, corta = 0, cabeca = 0) {
  const sombra = passada === 'sombra', P = sombra ? PFILME_S : PFILME, u = P.usa(); gl.uniformMatrix4fv(u.uM, false, m);
  if (!sombra) { P.tex('tFilme', tex); gl.uniform4fv(u.uTinta, tinta || [1, 1, 1, cena.clarao * 1.4]); gl.uniform3fv(u.uCabelo, cabelo || [0, 0, 0]); gl.uniform1f(u.uSombreia, sombreia); gl.uniform1f(u.uCorta, corta); gl.uniform1f(u.uCabeca, cabeca); gl.uniform1f(u.uTona, filme.tona); } gl.bindVertexArray(v.vao); gl.drawElements(gl.TRIANGLES, v.n, v.tipo, 0);
}
function desenhaFilmado(id, m, passada, tinta) { if (DBG && id === filme.forca) filme.ultima = m; const Q = FILME.q[id];
  desenhaCasca(malhaFilmada(id), filme.cor, filme.L, filme.A, m, passada, tinta, Q.k); if (Q.r) { const R = Q.m || (Q.m = poeCabeca(Q.r)); desenhaCasca(filme.cab[DONO(id)], filme.rosto, 0, 0, M4.vezes(m, R), passada, tinta, null, 0.3, 0, 1); }
}
