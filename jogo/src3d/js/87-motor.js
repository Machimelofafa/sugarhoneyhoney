// ===================================================================
// Motor de imagem: sombra do refletor, cena em alta faixa de luz, cantos escurecidos, água, fogo, brilho e revelação final
// ===================================================================
const cena = { olho: [0, 0, 0], sol: [0, 1, 0], vp: null, dt: 0, t: 0, giro: 0, clarao: 0 };
let ubo = null, dUbo = new Float32Array(180), tRuido3 = null, sombraFB = null, tSombra = null, ladoSombra = 2048, alvos = null, PAO = null, PPROF = null, PBORRA = null, PDESCE = null, PSOBE = null, PFINAL = null, PCOPIA = null, faixaLarga = true, funda = true;
let amostras = 4, reduz = 1, finura = 2;                      // finura: 2 = tudo; 1 = sem oclusão nem reflexo; 0 = também sem sombra macia

// luz do palco: um refletor morno no alto à esquerda, o céu índigo por cima, contraluz azul por trás
const LUZ_PALCO = { sol: [-0.5, 0.8, 0.62], solCor: [2.7, 2.42, 2.08], ceu: [0.17, 0.17, 0.3], chao: [0.075, 0.06, 0.1], contra: [0.45, 0.42, -0.79], contraCor: [0.42, 0.47, 0.95], nevoa: [0.0225, 0.0185, 0.118], perto: 17, exposicao: 1.0 };
const LUZ_ESTUDIO = { sol: [-0.52, 0.62, 0.66], solCor: [1.55, 1.47, 1.39], ceu: [0.36, 0.34, 0.38], chao: [0.2, 0.17, 0.19], contra: [0.6, 0.3, -0.74], contraCor: [0.5, 0.52, 0.85], nevoa: [0, 0, 0], perto: 900, exposicao: 1.0 };

function montarMotor() {
  faixaLarga = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); funda = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
  ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, dUbo.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo); tRuido3 = fazRuido(); montaSombra();
  PPROF = programa(TELA_CHEIA, `uniform sampler2D tZ; uniform vec2 uZ; out vec4 cor; void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; float a = texelFetch(tZ, min(p, textureSize(tZ, 0) - 1), 0).r; cor = vec4(2. * uZ.x * uZ.y / (uZ.y + uZ.x - (a * 2. - 1.) * (uZ.y - uZ.x))); }`);
  // oclusão: quanto do entorno de cada ponto está tapado pelas coisas vizinhas
  PAO = programa(TELA_CHEIA, `
uniform sampler2D tProf, tCor; uniform vec2 uTam; uniform vec2 uTan; out vec4 cor;      // o ator filmado (alfa 0) tapa os outros, mas não escurece: a imagem dele já traz as sombras
vec3 em(vec2 uv) { float d = textureLod(tProf, uv, 0.).r; return vec3((uv * 2. - 1.) * uTan * d, -d); }
void main() {
  vec2 uv = gl_FragCoord.xy / uTam, e = 1. / uTam; vec3 p = em(uv); if (-p.z > 70.) { cor = vec4(1.); return; }
  vec3 a = em(uv + vec2(e.x, 0.)) - p, b = p - em(uv - vec2(e.x, 0.)), c = em(uv + vec2(0., e.y)) - p, d = p - em(uv - vec2(0., e.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831, o = 0., R = .75, r = R / (-p.z * uTan.y) * .5;
  for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., an = g + float(i) * 2.39996; vec2 q = uv + vec2(cos(an) * uTam.y / uTam.x, sin(an)) * r * sqrt(k); vec3 v = em(q) - p; float l2 = dot(v, v); o += max(0., dot(v, N) - .012 * -p.z * .12) / (l2 + .02) * smoothstep(1., 0., l2 / (R * R)) * .42; }
  cor = vec4(1. - clamp(o / 12. * 2.6, 0., 1.) * textureLod(tCor, uv, 0.).a);
}`);
  PBORRA = programa(TELA_CHEIA, `uniform sampler2D tA, tProf; uniform vec2 uTam; out vec4 cor; void main() { vec2 e = 1. / vec2(textureSize(tA, 0)), uv = gl_FragCoord.xy / uTam; float d = textureLod(tProf, uv, 0.).r, s = 0., p = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 q = uv + (vec2(x, y) + .5) * e; float w = 1. / (.02 + abs(textureLod(tProf, q, 0.).r - d) / d * 12.); s += textureLod(tA, q, 0.).r * w; p += w; } float a = s / p; cor = vec4(mix(vec3(1.), vec3(a, a, a * .9 + .1), .92), 1.); }`);
  PCOPIA = programa(TELA_CHEIA, `uniform sampler2D tA; uniform vec2 uTam; out vec4 cor; void main() { cor = textureLod(tA, gl_FragCoord.xy / uTam, 0.); }`);
  PDESCE = programa(TELA_CHEIA, `uniform sampler2D tA; uniform vec2 uTam; uniform float uCorta; out vec4 cor; void main() { vec2 uv = gl_FragCoord.xy / uTam, e = .75 / uTam; vec4 m = (textureLod(tA, uv + e * vec2(-1., -1.), 0.) + textureLod(tA, uv + e * vec2(1., -1.), 0.) + textureLod(tA, uv + e * vec2(-1., 1.), 0.) + textureLod(tA, uv + e, 0.) + 2. * textureLod(tA, uv, 0.)) / 6.; vec3 c = m.rgb; if (uCorta > 0.) { c = min(c, vec3(14.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uCorta, uCorta * 2.4, l) * m.a; } cor = vec4(c, 1.); }`);
  PSOBE = programa(TELA_CHEIA, `uniform sampler2D tA; uniform vec2 uTam; uniform float uK; out vec4 cor; void main() { vec2 uv = gl_FragCoord.xy / uTam, e = 1. / vec2(textureSize(tA, 0)); vec3 c = textureLod(tA, uv, 0.).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = i < 2 ? vec2(float(i) * 2. - 1., 0.) : vec2(0., float(i) * 2. - 5.); c += 2. * textureLod(tA, uv + d * e, 0.).rgb; vec2 q = vec2(i % 2 == 0 ? -1. : 1., i < 2 ? -1. : 1.); c += textureLod(tA, uv + q * e, 0.).rgb; } cor = vec4(c / 16. * uK, 1.); }`);
  PFINAL = programa(TELA_CHEIA, `
uniform sampler2D tA, tB; uniform vec2 uTam; uniform float uLinha, uBloom; uniform bool uTV; uniform vec4 uVeu; out vec4 cor;
vec3 revela(vec3 x) { x *= .72; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec2 p = gl_FragCoord.xy, uv = p / uTam; vec4 m = textureLod(tA, uv, 0.); vec3 c = m.rgb + textureLod(tB, uv, 0.).rgb * uBloom; c *= uGeral.y; vec2 q = uv - .5; c *= 1. - .55 * smoothstep(.25, .95, dot(q, q) * 2.1) * m.a;
  float l = dot(c, vec3(.3, .55, .15)); c = max(vec3(0.), mix(vec3(l), c, 1.05)); c = revela(c); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255.;
  if (uTV) { c = min(vec3(1.), c + .07 * textureLod(tB, uv, 0.).rgb); if (uLinha >= 2.) { float k = floor(uTam.y - p.y); if (mod(k, uLinha) >= uLinha - max(1., floor(uLinha * .38 + .5))) c *= .84; } }
  cor = vec4(mix(c, uVeu.rgb, uVeu.a), 1.);
}`);
}
function montaSombra() {
  if (tSombra) { gl.deleteTexture(tSombra); gl.deleteFramebuffer(sombraFB); } const n = ladoSombra; tSombra = textura({ w: n, h: n, inf: gl.DEPTH_COMPONENT24, fmt: gl.DEPTH_COMPONENT, tipo: gl.UNSIGNED_INT }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  sombraFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, sombraFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tSombra, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
function layout() {                                // as contas de tamanho são as do original (85-saida.js)
  const dpr = window.devicePixelRatio || 1, bar = document.querySelector('.bar').offsetHeight, touchH = document.body.classList.contains('touch') ? document.getElementById('touch').offsetHeight : 0;
  const availW = Math.max(120, document.documentElement.clientWidth - 32) * dpr, availH = Math.max(120, window.innerHeight - bar - touchH - 48) * dpr, cabe = Math.max(0.5, Math.floor(Math.min(availH / H, availW / (W * ASPECT)) * 4) / 4);
  K = Math.min(5, cabe); CW = K * ASPECT; screen.width = Math.round(W * CW); screen.height = Math.round(H * K); screen.style.width = (screen.width * cabe / K / dpr) + 'px'; F = screen.height / 1058;
  telaGL.width = Math.round(screen.width * reduz); telaGL.height = Math.round(screen.height * reduz); montaAlvos();
}
function montaAlvos() {
  if (alvos) { for (const f of alvos.fbs) gl.deleteFramebuffer(f); for (const t of alvos.ts) gl.deleteTexture(t); for (const r of alvos.rbs) gl.deleteRenderbuffer(r); }
  const w = telaGL.width, h = telaGL.height, a = alvos = { w, h, fbs: [], ts: [], rbs: [] }, cor = faixaLarga ? gl.RGBA16F : gl.RGBA8, n = Math.min(amostras, gl.getParameter(gl.MAX_SAMPLES));
  const fb = () => { const f = gl.createFramebuffer(); a.fbs.push(f); gl.bindFramebuffer(gl.FRAMEBUFFER, f); return f; }, tx = (w1, h1, o = {}) => { const t = textura(Object.assign({ w: w1, h: h1, inf: cor, fmt: gl.RGBA, tipo: faixaLarga ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE }, o)); a.ts.push(t); return t; }, rb = (f, s) => { const r = gl.createRenderbuffer(); a.rbs.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (s) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); return r; };
  const alvo = (w1, h1, o) => { const t = tx(w1, h1, o), f = fb(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w: w1, h: h1 }; };
  a.cor = tx(w, h); a.z = tx(w, h, { inf: gl.DEPTH_COMPONENT24, fmt: gl.DEPTH_COMPONENT, tipo: gl.UNSIGNED_INT, filtro: gl.NEAREST }); a.fb = fb(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.cor, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, a.z, 0);
  if (n > 1) { const c = rb(cor, n), z = rb(gl.DEPTH_COMPONENT24, n); a.ms = fb(); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) a.ms = null; }
  const w2 = Math.max(2, w >> 1), h2 = Math.max(2, h >> 1); a.prof = faixaLarga ? alvo(w2, h2, funda ? { inf: gl.R32F, fmt: gl.RED, tipo: gl.FLOAT, filtro: gl.NEAREST } : { inf: gl.R16F, fmt: gl.RED, tipo: gl.HALF_FLOAT, filtro: gl.NEAREST }) : null; a.ao = alvo(w2, h2, { inf: gl.RGBA8, tipo: gl.UNSIGNED_BYTE }); a.meia = alvo(w2, h2);
  a.brilho = []; for (let i = 0, x = w2, y = h2; i < 6 && x > 8 && y > 8; i++, x >>= 1, y >>= 1) a.brilho.push(alvo(x, y)); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

const PERTO = 0.5, LONGE = 160; let mAtual = null;
function enviaCena(L, luzes, alvo, raioS) {
  const d = dUbo, w = alvos.w, h = alvos.h, vp = M4.vezes(M4.lente(CAM.tan, w / h, PERTO, LONGE), M4.olha(CAM.olho, CAM.alvo, CAM.cima)); cena.vp = vp; cena.olho = CAM.olho; cena.sol = V.norma(L.sol); cena.giro = CAM.giro;
  // a sombra cobre um círculo em volta do que se olha, preso à grade dela para não tremer
  const s = cena.sol, base = M4.olha(s, [0, 0, 0]), px = 2 * raioS / ladoSombra, c = M4.aplica(base, alvo), q = [Math.round(c[0] / px) * px, Math.round(c[1] / px) * px, c[2]]; const mv = base.slice(); mv[12] -= q[0]; mv[13] -= q[1]; mv[14] -= q[2]; const somb = M4.vezes(M4.reta(raioS, raioS, -34, 34), mv); cena.somb = somb;
  d.set(vp, 0); d.set(M4.inversa(vp), 16); d.set(somb, 32); d.set([...CAM.olho, 1], 48); d.set([...s, 1 / ladoSombra], 52); d.set([...L.solCor, 0], 56); const cl = cena.clarao; d.set([L.ceu[0] + cl * 0.9, L.ceu[1] + cl * 0.95, L.ceu[2] + cl * 1.3, 0], 60); d.set([...L.chao, 0], 64); d.set([...V.norma(L.contra), 0], 68); d.set([...L.contraCor, 0], 72); d.set([L.nevoa[0] + cl * 0.2, L.nevoa[1] + cl * 0.22, L.nevoa[2] + cl * 0.4, L.perto], 76); d.set([cena.t, L.exposicao, 1, finura], 80);
  d.fill(0, 84); luzes.slice(0, NLUZ).forEach((l, i) => { d.set([...l.p, l.r], 84 + i * 4); d.set([...l.c, 0], 132 + i * 4); }); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, d);
}
// o: { luz, luzes, alvo, raioS, opacos(passada), ceu(w, h) ou null, agua, aditivo(alt), veu }
function pintaCena(o) {
  const a = alvos, { w, h } = a; enviaCena(o.luz, o.luzes || [], o.alvo || CAM.alvo, o.raioS || 10);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tRuido3); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sombraFB); gl.viewport(0, 0, ladoSombra, ladoSombra); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); o.opacos('sombra'); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tSombra);
  gl.bindFramebuffer(gl.FRAMEBUFFER, a.ms || a.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); o.opacos('cor'); if (o.ceu) { gl.depthMask(false); o.ceu(w, h); gl.depthMask(true); }
  if (a.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, a.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
  const tela = (P, alvo, m, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, alvo.f || a.fb); gl.viewport(0, 0, alvo.w, alvo.h); const u = P.usa(); if (u.uTam) gl.uniform2f(u.uTam, alvo.w, alvo.h); if (m) for (const n in m) P.tex(n, m[n]); if (k) k(u); triangulao(); }, cheia = { f: a.fb, w, h };
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); const fino = finura > 1 && a.prof;
  if (fino || o.agua && a.prof) tela(PPROF, a.prof, { tZ: a.z }, u => gl.uniform2f(u.uZ, PERTO, LONGE));
  if (fino) { tela(PAO, a.ao, { tProf: a.prof.t, tCor: a.cor }, u => gl.uniform2f(u.uTan, CAM.tan * w / h, CAM.tan)); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); tela(PBORRA, cheia, { tA: a.ao.t, tProf: a.prof.t }); gl.disable(gl.BLEND); }
  if (o.agua) {
    if (fino) tela(PCOPIA, a.meia, { tA: a.cor }); gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); const u = PAGUA.usa(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tSombra); PAGUA.tex('tMeia', a.meia.t); if (a.prof) PAGUA.tex('tProf', a.prof.t); gl.uniform1i(u.uReflete, fino ? 1 : 0); gl.bindVertexArray(agua3.vao); gl.drawElements(gl.TRIANGLES, agua3.n, gl.UNSIGNED_INT, 0);
  }
  if (o.aditivo) { gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.viewport(0, 0, w, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); o.aditivo(h); gl.disable(gl.BLEND); }
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false); const b = a.brilho; b.forEach((q, i) => tela(PDESCE, q, { tA: i ? b[i - 1].t : a.cor }, u => gl.uniform1f(u.uCorta, i ? 0 : 1)));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = b.length - 1; i > 0; i--) tela(PSOBE, b[i - 1], { tA: b[i].t }, u => gl.uniform1f(u.uK, 0.85)); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const u = PFINAL.usa(); gl.uniform2f(u.uTam, w, h); PFINAL.tex('tA', a.cor); PFINAL.tex('tB', b[0].t); gl.uniform1f(u.uBloom, 0.2); gl.uniform1i(u.uTV, crt ? 1 : 0); gl.uniform1f(u.uLinha, K >= 2 ? Math.max(2, Math.round(K * reduz)) : 0); gl.uniform4fv(u.uVeu, o.veu || [0, 0, 0, 0]); triangulao(); gl.depthMask(true);
}
