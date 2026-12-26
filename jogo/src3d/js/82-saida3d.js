// ===================================================================
// Saída: a cena em luz linear, contorno de nanquim tirado da profundidade, brilho das luzes fortes, filtro de TV opcional;
// por cima, uma tela 2D transparente com os corações, as legendas e os letreiros (na mesma área 4:3 do jogo original)
// ===================================================================
const TOQUE = matchMedia('(pointer: coarse)').matches;
const REN = new T3.WebGLRenderer({ canvas: screen, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: DBG });
REN.toneMapping = T3.NoToneMapping; REN.shadowMap.enabled = true; REN.shadowMap.type = T3.PCFSoftShadowMap; REN.autoClear = true; REN.outputColorSpace = T3.LinearSRGBColorSpace;
const QUAD = { cena: new T3.Scene(), cam: new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: null };
QUAD.m = new T3.Mesh(new T3.PlaneGeometry(2, 2)); QUAD.m.frustumCulled = false; QUAD.cena.add(QUAD.m);
const VQ = 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }', alvo3 = (w, h, o) => new T3.WebGLRenderTarget(w, h, Object.assign({ type: T3.HalfFloatType, depthBuffer: false }, o));
const ALVO = {}; let escala3 = 1;
const mBrilho = new T3.ShaderMaterial({ vertexShader: VQ, uniforms: { c: { value: null } }, depthTest: false, fragmentShader: 'uniform sampler2D c; varying vec2 uv0; void main(){ vec3 a = min(texture2D(c, uv0).rgb, vec3(4.)); float l = max(a.r, max(a.g, a.b)); gl_FragColor = vec4(a * smoothstep(.95, 1.7, l), 1.); }' });
const mBorra = new T3.ShaderMaterial({ vertexShader: VQ, uniforms: { c: { value: null }, d: { value: new T3.Vector2() } }, depthTest: false, fragmentShader: 'uniform sampler2D c; uniform vec2 d; varying vec2 uv0; void main(){ vec3 a = texture2D(c, uv0).rgb * .227; a += (texture2D(c, uv0 + d * 1.385).rgb + texture2D(c, uv0 - d * 1.385).rgb) * .316; a += (texture2D(c, uv0 + d * 3.231).rgb + texture2D(c, uv0 - d * 3.231).rgb) * .0703; gl_FragColor = vec4(a, 1.); }' });
const mFinal = new T3.ShaderMaterial({
  vertexShader: VQ, depthTest: false, uniforms: { c: { value: null }, z: { value: null }, b1: { value: null }, b2: { value: null }, px: { value: new T3.Vector2() }, pl: { value: new T3.Vector2(0.25, 260) }, traco: { value: 1.3 }, tv: { value: 1 }, clarao: { value: 0 }, escuro: { value: 0 }, alt: { value: 1080 }, t: TEMPO },
  fragmentShader: `uniform sampler2D c, z, b1, b2; uniform vec2 px, pl; uniform float traco, tv, clarao, escuro, alt, t; varying vec2 uv0;
    float inv(vec2 p){ float d = texture2D(z, p).r; return mix(1. / pl.x, 1. / pl.y, d); }                       // 1/distância: reta nos planos, então só salta nas beiradas
    void main(){ vec2 p = uv0; vec3 a = texture2D(c, p).rgb; if (tv > .5) { vec2 q = (p - .5) * .0011; a.r = texture2D(c, p + q).r; a.b = texture2D(c, p - q).b; }
      float i0 = inv(p), e = 0.; vec2 o = px * traco; for (int k = 0; k < 4; k++) { vec2 d = k == 0 ? vec2(o.x, 0.) : k == 1 ? vec2(0., o.y) : k == 2 ? o * .707 : vec2(o.x, -o.y) * .707; float s = 2. * i0 - inv(p + d) - inv(p - d); e = max(e, abs(s) / i0); }
      float tinta = smoothstep(.022, .05, e) * smoothstep(.0065, .012, i0); a = mix(a, vec3(.012, .006, .02), tinta * .94);
      a += texture2D(b1, p).rgb * .42 + texture2D(b2, p).rgb * .5;
      float l = dot(a, vec3(.2126, .7152, .0722)); a = max(vec3(0.), mix(vec3(l), a, 1.12)); a = min(a, vec3(.7) + (1. - exp(-(a - .7) * 2.4)) * .3 * step(.7, a) + step(a, vec3(.7)) * 9.);
      a = mix(a, vec3(1., .97, .82), clarao); a *= 1. - escuro;
      a = mix(a * 12.92, 1.055 * pow(max(a, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, a));
      if (tv > .5) { float f = sin(p.y * min(alt, 1200.) * 1.5708); a *= .95 + .065 * f; }
      vec2 v = p - .5; a *= 1. - dot(v, v) * (tv > .5 ? .5 : .28); gl_FragColor = vec4(a, 1.); }`,
});
function passaQuad(m, alvo) { QUAD.m.material = m; REN.setRenderTarget(alvo); REN.render(QUAD.cena, QUAD.cam); }

// ---------- tela 2D por cima ----------
const hud = document.getElementById('hud'), sc = hud.getContext('2d');
let K = 1, CW = 2, F = 1, HX0 = 0, HY0 = 0, DPR = 1;
function layout() {
  const w = Math.max(200, document.documentElement.clientWidth), h = Math.max(160, window.innerHeight), tela = window.devicePixelRatio || 1;
  DPR = Math.min(tela, TOQUE ? 1.5 : 2) * escala3; REN.setPixelRatio(1); REN.setSize(Math.round(w * DPR), Math.round(h * DPR), false); screen.style.width = w + 'px'; screen.style.height = h + 'px';
  const W3 = Math.round(w * DPR), H3 = Math.round(h * DPR); for (const k in ALVO) ALVO[k].dispose();
  const z = new T3.DepthTexture(W3, H3, T3.UnsignedIntType); ALVO.cena = alvo3(W3, H3, { depthBuffer: true, depthTexture: z, samples: 4 }); const m = (n, a) => { ALVO[n] = alvo3(Math.max(2, W3 >> a), Math.max(2, H3 >> a)); }; m('a1', 2); m('a2', 2); m('b1', 4); m('b2', 4);
  CAM.aspect = w / h; mFinal.uniforms.px.value.set(1 / W3, 1 / H3); mFinal.uniforms.alt.value = h; mFinal.uniforms.traco.value = clamp(H3 / 760, 0.8, 2.6);
  hud.width = Math.round(w * tela); hud.height = Math.round(h * tela); hud.style.width = w + 'px'; hud.style.height = h + 'px';
  const util = hud.height - (TOQUE ? 0 : document.querySelector('.bar').offsetHeight + 14) * tela, alt = Math.min(util, hud.width / (W * ASPECT) * H); K = alt / H; CW = K * ASPECT; F = alt / 1058; HX0 = (hud.width - W * CW) / 2; HY0 = (util - alt) / 2;
}
const caminhoCoracao = (x, y, r) => { sc.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2, a = x + 16 * Math.sin(t) ** 3 / 17 * r, b = y - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 17 * r; i ? sc.lineTo(a, b) : sc.moveTo(a, b); } sc.closePath(); };
const batida = [[1, 1, 1, 1], [1, 1, 1, 1]];
function coracoesHud(dt) {
  const u = Math.min(hud.width / (hud.height > hud.width ? 17 : 34), hud.height / 19), m = u * 0.55;
  for (const s of [0, 1]) {
    const w = u * 6.3, x0 = s ? hud.width - w - m : m, y0 = m, hp = s ? villain.hp : hero.hp; if (s && !(hero.y > 100 && hero.y < 150 && hero.x < 140)) continue;
    sc.fillStyle = 'rgba(5,4,12,.82)'; sc.beginPath(); sc.roundRect(x0, y0, w, u * 1.75, u * 0.16); sc.fill();
    for (let k = 0; k < 4; k++) { const cx = x0 + u * (0.87 + k * 1.52), cy = y0 + u * 0.9, vivo = k < hp ? 1 : 0; batida[s][k] += (vivo - batida[s][k]) * (1 - Math.exp(-dt * 7)); const b = batida[s][k];
      sc.fillStyle = '#26262e'; sc.fillRect(cx - u * 0.68, cy - u * 0.7, u * 1.36, u * 1.38); if (b < 0.04) continue; const r = u * 0.6 * (vivo ? b * (1 + 0.05 * Math.sin(frame * 0.09 - k)) : 1 + (1 - b) * 0.9); sc.globalAlpha = vivo ? 1 : b;
      caminhoCoracao(cx, cy, r); sc.lineWidth = u * 0.17; sc.strokeStyle = '#000'; sc.lineJoin = 'round'; sc.stroke(); sc.fillStyle = '#d90a18'; sc.fill(); sc.save(); sc.clip(); sc.fillStyle = '#8f0511'; sc.beginPath(); sc.ellipse(cx + r * 0.5, cy + r * 0.55, r * 0.9, r * 0.75, -0.7, 0, 7); sc.fill(); sc.fillStyle = '#ff6a70'; sc.beginPath(); sc.ellipse(cx - r * 0.45, cy - r * 0.42, r * 0.24, r * 0.14, -0.6, 0, 7); sc.fill(); sc.restore(); sc.globalAlpha = 1; }
    sc.font = `700 ${u * 0.5}px ${FONT}`; sc.textAlign = s ? 'right' : 'left'; sc.textBaseline = 'top'; sc.fillStyle = '#000'; const nome = s ? 'O RIVAL' : 'O NOIVO', tx = s ? x0 + w : x0; sc.fillText(nome, tx + u * 0.04, y0 + u * 1.9); sc.fillStyle = '#e4dfa2'; sc.fillText(nome, tx, y0 + u * 1.86);
  }
}
function faixaDosOlhos() {                                        // a tela preta com a faixa entre dois fios vermelhos
  const o = 1 - Math.pow(1 - Math.min(1, montagem.t / 24), 3), h = hud.height, w = hud.width, meio = h / 2, a = meio - 234 * F * o, b = meio + 234 * F * o, f = 35 * F;
  sc.fillStyle = '#000'; sc.fillRect(0, 0, w, a); sc.fillRect(0, b, w, h - b); sc.fillStyle = '#c1000c'; sc.fillRect(0, a, w, f); sc.fillRect(0, b - f, w, f);
}
function desenhaHud(dt) {
  sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, hud.width, hud.height); const it = montagem.item;
  if (it && it.tipo === 'olhos') faixaDosOlhos();
  if (state === 'title') { const g = sc.createLinearGradient(0, 0, 0, hud.height); g.addColorStop(0, 'rgba(6,4,18,.72)'); g.addColorStop(0.3, 'rgba(6,4,18,0)'); g.addColorStop(0.74, 'rgba(6,4,18,0)'); g.addColorStop(1, 'rgba(6,4,18,.72)'); sc.fillStyle = g; sc.fillRect(0, 0, hud.width, hud.height); }
  if ((state === 'play' || state === 'over' && stateT < 40) && !it) coracoesHud(dt);
  sc.setTransform(1, 0, 0, 1, HX0, HY0); overlayText();
}
// ---------- um quadro inteiro ----------
let vezSombra = false;
function render3d(dt) {
  TEMPO.value += paused ? 0 : dt; const t = TEMPO.value, d = paused ? 0 : dt;
  const qual = encenar(Math.max(d, 1e-4), t), it = montagem.item;
  if (qual === cena) { vigiaAgua(); mexeCenario(d, t); mexeJacare(d, t); mexeEfeitos(d); for (const e of estouros) if (e.t === 0 || e.t === 1) visao.treme = 1; const close = it && (it.tipo === 'close' || it.tipo === 'olhos'); seguirLuz(close ? paraC.copy(CAM.position).lerp(cabecaDe(MOCA.raiz.visible ? MOCA : HEROI), 0.8) : visao.geral || state === 'title' || it ? paraC.set(0, 11, -1) : visao.alvo); const c = LUZ.sol.shadow.camera, r = close ? 7 : visao.geral || state === 'title' || it ? 22 : 15; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); } }
  const f = mFinal.uniforms; f.tv.value = crt ? 1 : 0; f.clarao.value = qual === cena ? clarao3 : 0; f.escuro.value = paused ? 0.5 : state === 'over' && stateT < 40 ? stateT / 40 : it && it.tipo === 'logo' ? 1 - clamp((LOGO.a + 116 - quadroVideo()) / 30, 0, 1) * 0.7 - 0.3 : state === 'win' && winData.fimT >= 0 ? 0.7 : 0;
  if (TOQUE) { REN.shadowMap.autoUpdate = false; vezSombra = !vezSombra; REN.shadowMap.needsUpdate = vezSombra; }      // no celular, sombra um quadro sim, outro não
  REN.setRenderTarget(ALVO.cena); REN.render(qual, CAM);
  mBrilho.uniforms.c.value = ALVO.cena.texture; passaQuad(mBrilho, ALVO.a1);
  const borra = (a, b) => { mBorra.uniforms.c.value = a.texture; mBorra.uniforms.d.value.set(1 / a.width, 0); passaQuad(mBorra, b); mBorra.uniforms.c.value = b.texture; mBorra.uniforms.d.value.set(0, 1 / b.height); passaQuad(mBorra, a); };
  borra(ALVO.a1, ALVO.a2); mBorra.uniforms.c.value = ALVO.a1.texture; mBorra.uniforms.d.value.set(1 / ALVO.a1.width, 1 / ALVO.a1.height); passaQuad(mBorra, ALVO.b1); borra(ALVO.b1, ALVO.b2);
  f.c.value = ALVO.cena.texture; f.z.value = ALVO.cena.depthTexture; f.b1.value = ALVO.a1.texture; f.b2.value = ALVO.b1.texture; passaQuad(mFinal, null);
  document.body.classList.toggle('jogando', state === 'play' && !paused); document.body.classList.toggle('cena', !!montagem.item && !paused); desenhaHud(dt);
}
