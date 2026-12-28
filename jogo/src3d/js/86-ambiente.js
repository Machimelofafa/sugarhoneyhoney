// ===================================================================
// O que envolve o palco: céu, rio, queda-d'água, fogo do fosso, fagulhas, respingos, raio
// ===================================================================
let PCEU = null, PAGUA = null, PFOGO = null, PPONTO = null, agua3 = null, tChamas = null, raios3 = [], pontos = null;
const AGUA_X1 = 70;
function montarAmbiente() {
  // céu: o índigo da abertura, mais claro perto do horizonte; o raio acende tudo
  PCEU = programa(`void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 1., 1.); }`, `
out vec4 cor; uniform vec2 uTam; uniform vec3 uAlto, uBaixo; uniform float uRaio; uniform sampler2D tRuido;
void main() {
  vec4 a = uInv * vec4(gl_FragCoord.xy / uTam * 2. - 1., 1., 1.); vec3 d = normalize(a.xyz / a.w - uOlho.xyz); vec3 c = mix(uBaixo, uAlto, smoothstep(-.08, .42, d.y));
  c *= .92 + .16 * texture(tRuido, d.xy * vec2(.5, 1.3) / (.35 - d.z)).r; cor = vec4(c + vec3(.22, .25, .55) * uRaio, 1.);
}`);
  // água: as faixas de dois azuis da abertura correm com o rio; por cima, ondas, espuma e o reflexo da cena (procurado na própria imagem)
  PAGUA = programa(`
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aC; out vec3 vP; out vec3 vN; out vec2 vU; out vec4 vC;
void main() { vP = aP; vN = aN.xyz / 127.; vU = aU; vC = aC; gl_Position = uVP * vec4(aP, 1.); }`, GL_LUZ + `
in vec3 vP; in vec3 vN; in vec2 vU; in vec4 vC; out vec4 cor; uniform sampler2D tMeia, tProf; uniform bool uReflete;
void main() {
  float t = uGeral.x, queda = vC.g, espuma = vC.b; vec3 N = normalize(vN), V = normalize(uOlho.xyz - vP);
  vec2 w = vec2(vU.x, vU.y - t * mix(.55, 2.2, queda)); vec4 a = ruido(w * vec2(.11, .07)), b = ruido(w * vec2(.31, .16) + 7.3 + t * .01); float o = a.r + .5 * b.r;
  vec2 e = vec2(1. / 64., 0.); vec2 q = w * vec2(.05, .075); float h = ruido(q).r; vec2 g = vec2(ruido(q + e.xy).r - h, ruido(q + e.yx).r - h); q = w * vec2(.13, .19) + t * .02; h = ruido(q).r; g += .7 * vec2(ruido(q + e.xy).r - h, ruido(q + e.yx).r - h);
  float longe = clamp(14. / distance(uOlho.xyz, vP), .15, 1.); vec3 T = normalize(cross(vec3(0., 0., 1.), N) + vec3(1e-4, 0., 0.)); N = normalize(N + (vec3(1., 0., 0.) * g.x + (queda > .5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.)) * g.y) * .85 * longe * (1. + queda));
  float faixa = smoothstep(-.25, .25, sin((w.y + mix(.22, .1, queda) * (o - .7)) * mix(2.6, 5.2, queda))); vec3 fundo = mix(vec3(.0012, .003, .10), vec3(.004, .026, .27), faixa);
  float nv = clamp(dot(N, V), 0., 1.), f = .03 + .97 * pow(1. - nv, 4.2); vec3 R = reflect(-V, normalize(mix(N, vec3(0., 1., 0.), queda > .5 ? 0. : .82))); R.y = abs(R.y) + .02; vec3 r = mix(uNevoa.rgb * 1.3, uCeu.rgb * 1.6, clamp(R.y * 2., 0., 1.));
  if (uReflete && queda < .5) {                       // caminha pelo raio refletido até passar para trás de alguma coisa
    vec3 p = vP + R * .06; float passo = .22; for (int i = 0; i < 26; i++) {
      p += R * passo; passo *= 1.13; vec4 c = uVP * vec4(p, 1.); vec2 uv = c.xy / c.w * .5 + .5; if (c.w < .1 || any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) break; float d = textureLod(tProf, uv, 0.).r;
      if (c.w > d + .02 && c.w < d + passo * 1.6 + .5) { vec2 m = smoothstep(vec2(0.), vec2(.09), uv) * smoothstep(vec2(0.), vec2(.09), 1. - uv); vec2 f = vec2(.0035, .012); vec3 q = vec3(0.); for (int j = -2; j <= 2; j++) q += min(textureLod(tMeia, uv + f * vec2(float(j * j % 3) - 1., float(j)), 0.).rgb, 1.4);           // reflexo borrado na vertical, como em água mexida
        r = mix(r, q * .2, m.x * m.y * .85); break; }
    }
  }
  float s = sombra(vP, vec3(0., 1., 0.)); vec3 c = fundo * (.55 + .75 * s); c = mix(c, r, clamp(f * 1.15 + .1, 0., 1.)); c += uSolCor.rgb * s * pow(clamp(dot(N, normalize(V + uSol.xyz)), 0., 1.), 220.) * 1.6 * (1. - espuma) * (1. - queda);
  for (int i = 0; i < ${NLUZ}; i++) { vec3 L = uLuzP[i].xyz - vP; float d = dot(L, L), k = uLuzP[i].w; if (k <= 0. || d > k * k) continue; float l = sqrt(d); k = 1. - d / (k * k); c += uLuzC[i].rgb * k * k / (d + .5) * (pow(clamp(dot(N, normalize(V + L / l)), 0., 1.), 60.) * 1.6 + fundo * 1.5); }
  float fio = smoothstep(.62, .95, ruido(vec2(w.x * .55, w.y * .1)).g * .55 + b.r * .75); float es = clamp(espuma * (1.2 * smoothstep(.5, .95, a.r * .7 + .6 * b.g) + .2 * espuma) + queda * fio * .05, 0., 1.);
  c = mix(c, vec3(.17, .24, .52) * (.35 + s * .9), es * .75); cor = vec4(nevoa(c, vP), 1.);
}`);
  // fogo: fatias em profundidade de um mesmo volume; a altura de cada coluna é a do jogo (é ela que queima)
  PFOGO = programa(`
out vec3 vP; uniform vec4 uCaixa; uniform vec4 uZ; flat out float vI;
void main() { vec2 q = vec2(gl_VertexID == 1 || gl_VertexID > 3 ? 1. : 0., gl_VertexID == 2 || gl_VertexID == 3 || gl_VertexID == 5 ? 1. : 0.); if (gl_VertexID == 4) q = vec2(1., 0.); float i = float(gl_InstanceID); vI = i; vP = vec3(mix(uCaixa.x, uCaixa.y, q.x), mix(uCaixa.z, uCaixa.w, q.y), mix(uZ.x, uZ.y, (i + .5) / uZ.z)); gl_Position = uVP * vec4(vP, 1.); }`, `
in vec3 vP; flat in float vI; out vec4 cor; uniform vec4 uCaixa, uZ; uniform sampler2D tRuido, tChama;
void main() {
  float t = uGeral.x, B = .037; vec2 g = fract(vI * vec2(.618, .381)) * B; vec3 p = vec3((floor((vP.xy + g) / B) + .5) * B - g, vP.z); float y = p.y - uCaixa.z, zi = vI / uZ.z, u0 = (p.x - uCaixa.x) / (uCaixa.y - uCaixa.x);
  vec4 n1 = texture(tRuido, vec2(p.x * .09 + p.z * .31, y * .06 - t * .16)), n2 = texture(tRuido, vec2(p.x * .23 - p.z * .43 + .4, y * .13 - t * .42)); float torce = ((n1.r - .5) * .75 + (n2.r - .5) * .3) * clamp(y * .9, 0., 1.6);
  vec2 alt = texture(tChama, vec2(u0 + torce / (uCaixa.y - uCaixa.x), .5)).rg * 4.; float h = max(alt.r, alt.g); if (h < .03) discard;
  float meio = 1. - pow(abs(zi * 2. - 1.), 2.) * .65, lingua = texture(tRuido, vec2(p.x * .3 + p.z * .57 + n1.r * .4, y * .07 - t * .21)).r; h *= meio * (.12 + 1.85 * smoothstep(.22, .85, lingua)); float k = 1. - y / max(h, .02); if (k <= 0.) discard;
  float nucleo = smoothstep(0., .12, alt.g * h / max(alt.r, alt.g) - y), d = smoothstep(0., .42, k + (n2.r - .5) * .7) * smoothstep(0., .34, y + .06 + .22 * (n2.g - .5)) * mix(.34, 1., nucleo); vec3 c = mix(vec3(.55, .075, .01), vec3(1., .3, .035), smoothstep(.05, .5, k + n2.r * .25)); c = mix(c, vec3(1., .66, .3), smoothstep(.4, 1., k * (.55 + .8 * n2.r))); float a = d * 4.2 / uZ.z;
  cor = vec4(c * a * 1.55, a * .8);
}`);
  tChamas = textura({ w: 86, h: 1, inf: gl.RGBA8 });
  PPONTO = programa(`
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform float uAlt; out vec4 vC;
void main() { gl_Position = uVP * vec4(aP.xyz, 1.); gl_PointSize = clamp(aP.w * uAlt / gl_Position.w, 1., 40.); vC = aC; }`, `
in vec4 vC; out vec4 cor; void main() { vec2 q = abs(gl_PointCoord - .5); float a = 1. - smoothstep(.36, .5, max(q.x, q.y)); if (a <= 0.) discard; cor = vec4(vC.rgb * vC.rgb * 9. * a * vC.a, a * vC.a * .6); }`);
  pontos = { n: 0, max: 900, d: new Float32Array(900 * 8), vao: gl.createVertexArray(), b: gl.createBuffer(), l: [] }; gl.bindVertexArray(pontos.vao); gl.bindBuffer(gl.ARRAY_BUFFER, pontos.b); gl.bufferData(gl.ARRAY_BUFFER, pontos.d.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);

  // ----- a forma da água: lago de cima, queda, poço de baixo. cor do vértice: g = queda, b = espuma -----
  const m = new Malha(), X0 = xDe(1060, ZPAREDE) - 0.3, foz = -2.62;
  const plano = (x0, x1, z0, z1, y, nx, nz, esp) => { const ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz); m.cor = [0, 0, 255 * clamp(esp ? esp(x, z) : 0, 0, 1), 255]; ix.push(m.vert([x, y, z], [0, 1, 0], x, z)); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = ix[j * (nx + 1) + i]; const b = a + 1, c = a + nx + 2, d = a + nx + 1; m.tri(a, c, b); m.tri(a, d, c); } };
  plano(0.2, X0, -30, foz + 0.1, RIO_ALTO, 6, 40, (x, z) => Math.max(0, 0.9 - (foz - z) * 1.1) * 0.5); plano(X0, AGUA_X1, -30, foz, RIO_ALTO, 60, 40, (x, z) => Math.max(0, 1 - (foz - z) * 0.9)); plano(-AGUA_X1, 0.2, -60, -14, RIO_ALTO - 0.02, 20, 20); plano(0.2, AGUA_X1, -60, -30, RIO_ALTO, 20, 8);
  { const nx = 60, nv = 16, ix = [], alt = RIO_ALTO - RIO_BAIXO; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nx; i++) { const v = j / nv, x = mix(X0, AGUA_X1, i / nx), cai = Math.pow(v, 1.6), z = foz + 0.62 * Math.sin(Math.min(1, v * 1.15) * Math.PI / 2), y = RIO_ALTO - alt * cai; m.cor = [0, 255 * suave(v, 0, 0.25), 255 * clamp(Math.max(0.85 - v * 5, (v - 0.72) * 3.4), 0, 1), 255]; const nn = V.norma([0, 0.62 * (1 - v) + 0.1, 1]); ix.push(m.vert([x, y, z], nn, x, foz + v * (alt + 0.4))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nx; i++) { const a = ix[j * (nx + 1) + i], b = a + 1, c = a + nx + 2, d = a + nx + 1; m.tri(a, c, b); m.tri(a, d, c); } }
  plano(X0, AGUA_X1, foz + 0.55, 2, RIO_BAIXO, 60, 16, (x, z) => Math.max(0, 1 - (z - foz - 0.55) * 0.75)); plano(X0, AGUA_X1, 2, 60, RIO_BAIXO, 30, 20); plano(-AGUA_X1, X0, 0, 60, RIO_BAIXO, 40, 24, (x, z) => x < 3.5 ? Math.max(0, 0.7 - z * 2.2) : 0); plano(3.2, X0, foz, 0, RIO_BAIXO, 2, 4);
  agua3 = m.pronta();

  // ----- raio: um tubo quebrado, com galhos, em três desenhos -----
  const rnd = sorteio(1803); for (let v = 0; v < 3; v++) { const q = new Malha().pinta(MAT.luz, '#dfe6ff', 255), ramo = (p, d, n, r) => { const l = [p]; for (let i = 0; i < n; i++) { p = V.soma(p, [d[0] + (rnd() - 0.5) * 1.1, d[1] * (0.7 + rnd() * 0.6), d[2] + (rnd() - 0.5) * 0.5]); l.push(p); if (r > 0.04 && rnd() < 0.4) ramo(p, [(rnd() - 0.5) * 1.3, d[1] * 0.7, (rnd() - 0.5) * 0.5], 3, r * 0.45); } for (let i = 0; i + 1 < l.length; i++) q.cano([l[i], l[i + 1]], r * (1 - 0.35 * i / l.length), 6); return l; };
    const base = [(VAO_X[0] + VAO_X[1]) / 2, TETO, ZTETO], topo = [base[0] + 1.6 - v, 17, ZTETO - 2], n = 11; let p = topo; const l = [p]; for (let i = 1; i <= n; i++) { p = V.mix(topo, base, i / n); if (i < n) p = [p[0] + (rnd() - 0.5) * 1.3, p[1], p[2] + (rnd() - 0.5) * 0.6]; l.push(p); if (i > 2 && i < n - 1 && rnd() < 0.6) ramo(p, [(rnd() - 0.5) * 1.6, -0.75, (rnd() - 0.5) * 0.8], 4, 0.035); }
    for (let i = 0; i < n; i++) q.cano([l[i], l[i + 1]], 0.085, 8); raios3.push(q.pronta()); }
}
function desenhaCeu(alto = '#0d0c33', baixo = '#2a2464', w, h) { const u = PCEU.usa(), f = c => { const k = rgb(c).map(v => Math.pow(v / 255, 2.2)); return k; }; PCEU.tex('tRuido', tRuido3); gl.uniform2f(u.uTam, w, h); gl.uniform3fv(u.uAlto, f(alto)); gl.uniform3fv(u.uBaixo, f(baixo)); gl.uniform1f(u.uRaio, cena.clarao); triangulao(); }

// ---------- fogo ----------
const NFATIA = 28, chama3 = new Float32Array(86), nucleo3 = new Float32Array(86), chamaTex = new Uint8Array(86 * 4), FOGO_X = [colX(44, -1.05), colX(130, -1.05)], fogoLuz = [0, 0, 0];
const fogoDoJogo = () => elenco3 ? !!elenco3.jogando : state === 'play' || state === 'over';      // as três chamas da fase, ou os 12 passos do vídeo
function passoFogo(dt, t) {
  const L = A.layers.fire, jogando = fogoDoJogo(), col = jogando ? quadrosPorColuna(playFrames) : null, fat = jogando ? afinaFogo(col) : null, k = ((Math.floor(elenco3 && elenco3.fogo !== undefined ? elenco3.fogo : t * 6) % 12) + 12) % 12, soma = [0, 0, 0];
  for (let c = 0; c < 86; c++) {
    const q = jogando ? (c < col.length ? col[c] : -1) : c < 80 ? k : -1, tp = q >= 0 && c < L.w ? TOPO_CHAMA[q][c] : 0, h = tp ? (FOGO.y - tp) * (fat ? fat[c] : 1) * OVY / 100 * escZ(-1.05) : 0; nucleo3[c] = h; chama3[c] = mix(chama3[c], h, 1 - Math.exp(-dt * (h > chama3[c] ? 16 : 11)));
  }
  for (let c = 0; c < 86; c++) { const h = (chama3[Math.max(0, c - 1)] + chama3[c] * 2 + chama3[Math.min(85, c + 1)]) / 4; chamaTex[c * 4] = clamp(h / 4 * 255, 0, 255); chamaTex[c * 4 + 1] = clamp((nucleo3[Math.max(0, c - 1)] + nucleo3[c] * 2 + nucleo3[Math.min(85, c + 1)]) / 16 * 255, 0, 255); chamaTex[c * 4 + 3] = 255;      // vermelho: a altura amaciada, que dá a franja; verde: a do passo, que é a que queima e dá o núcleo
    soma[c < 23 ? 0 : c < 43 ? 1 : 2] += h; }
  gl.bindTexture(gl.TEXTURE_2D, tChamas); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 86, 1, gl.RGBA, gl.UNSIGNED_BYTE, chamaTex);
  [23, 20, 43].forEach((n, i) => { fogoLuz[i] = soma[i] / n; });
  // fagulhas
  for (let i = 0; i < 3; i++) if (Math.random() < fogoLuz[i] * dt * 26) { const c = [[0, 23], [23, 43], [43, 84]][i], q = c[0] + Math.random() * (c[1] - c[0]); if (chama3[q | 0] > 0.4) ponto([mix(FOGO_X[0], FOGO_X[1], q / 86), FOSSO3 + chama3[q | 0] * (0.4 + Math.random() * 0.5), -0.5 - Math.random() * 1.3], [(Math.random() - 0.5) * 0.7, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 0.5], 0.8 + Math.random() * 1.1, [1, 0.45 + Math.random() * 0.25, 0.12, 1], 0.03 + Math.random() * 0.025, -0.35); }
}
function desenhaFogo() { const u = PFOGO.usa(); PFOGO.tex('tRuido', tRuido3); PFOGO.tex('tChama', tChamas); gl.uniform4f(u.uCaixa, FOGO_X[0], FOGO_X[1], FOSSO3 - 0.1, FOSSO3 + 3.7); gl.uniform4f(u.uZ, -2.15, -0.12, NFATIA, 0); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, NFATIA); }

// ---------- fagulhas e respingos ----------
function ponto(p, v, vida, cor, tam, g = 4) { if (pontos.l.length < pontos.max) pontos.l.push({ p, v, vida, t: 0, cor, tam, g }); }
function passoPontos(dt) {
  const d = pontos.d; let n = 0; pontos.l = pontos.l.filter(k => (k.t += dt) < k.vida); for (const k of pontos.l) { k.v[1] -= k.g * dt; k.p = V.soma(k.p, V.vezes(k.v, dt)); if (k.g < 0) { k.v[0] += Math.sin(k.t * 9 + k.tam * 900) * dt * 2.4; } const a = clamp((1 - k.t / k.vida) * 2, 0, 1) * k.cor[3]; d.set([k.p[0], k.p[1], k.p[2], k.tam, k.cor[0], k.cor[1], k.cor[2], a], n * 8); n++; } pontos.n = n;
  if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, pontos.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n * 8)); }
}
function desenhaPontos(alt) { if (!pontos.n) return; const u = PPONTO.usa(); gl.uniform1f(u.uAlt, alt / (2 * CAM.tan) * 1); gl.bindVertexArray(pontos.vao); gl.drawArrays(gl.POINTS, 0, pontos.n); }
// pulos, quedas na água e golpes soltam alguma coisa
const antes3 = { estado: '', chao: true, estouros: 0, raio: false };
function passoRespingos(dt) {
  const h = hero, e = ator3.hero; if (!e) return; const spray = (p, n, cor, f, g, tam) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.random() * f; ponto(V.soma(p, [Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15]), [Math.cos(a) * r * 0.5, f * (0.6 + Math.random() * 0.9), Math.sin(a) * r * 0.5], 0.5 + Math.random() * 0.5, cor, tam * (0.6 + Math.random()), g); } };
  if (h.state === 'sink' && antes3.estado !== 'sink') spray([e.p[0], RIO_ALTO, e.p[2]], 70, [0.5, 0.62, 0.95, 0.9], 2.6, 7, 0.06); if (h.state === 'trap' && e.p[1] < RIO_ALTO + 0.6 && antes3.estado === 'trap') spray([e.p[0], RIO_ALTO, e.p[2]], 12, [0.5, 0.62, 0.95, 0.9], 3, 7, 0.07);
  if (estouros.length > antes3.estouros) { const q = estouros[estouros.length - 1], p = lugarNoPalco('vfloor', q.x, q.y); spray([p[0], p[1], p[2] + 0.6], 26, [1, 0.6, 0.1, 1], 1.8, 5, 0.05); }
  if (raio && raio.t >= 0 && !antes3.raio) for (let i = 0; i < 60; i++) ponto([(VAO_X[0] + VAO_X[1]) / 2 + (Math.random() - 0.5) * 1.6, TETO + 0.1, ZTETO + (Math.random() - 0.5) * 2], [(Math.random() - 0.5) * 5, 2 + Math.random() * 5, (Math.random() - 0.5) * 5], 0.6 + Math.random() * 0.8, [0.8, 0.85, 1, 1], 0.03, 9);
  antes3.estado = h.state; antes3.estouros = estouros.length; antes3.raio = !!raio && raio.t >= 0;
  if (Math.random() < dt * 40) ponto([mix(xDe(1060, ZPAREDE), 11, Math.random()), RIO_BAIXO + 0.05, -1.95 + Math.random() * 0.25], [(Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.9, 0.3 + Math.random() * 0.5], 0.5, [0.3, 0.38, 0.62, 0.55], 0.05, 4.5);      // borrifo da queda
}
const raioCai = () => !!raio && raio.t >= 0 && raio.t < 30 && (raio.t >> 1) % 3 !== 2;
