// ===================================================================
// Efeitos: água em faixas de azul, chamas desenhadas, faíscas, respingos, estilhaços de coração, estouro, raio, céu e luzes
// ===================================================================
const TEMPO = { value: 0 }, corLin = h => new T3.Color(h);
const VERT_MUNDO = 'varying vec3 vM; void main(){ vec4 p = modelMatrix * vec4(position, 1.); vM = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';

// ---------- céu: faixas chapadas de azul com retícula, como a tinta do cenário ----------
function montarCeu() {
  const m = new T3.ShaderMaterial({
    side: T3.BackSide, depthWrite: false, uniforms: { a: { value: corLin('#0d0c33') }, b: { value: corLin('#2c2f86') }, c: { value: corLin('#4a4aa8') } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 a, b, c; varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = d.y * 1.6 + .28, k = floor(h * 7.) / 7., f = fract(h * 7.);
      vec2 q = gl_FragCoord.xy / 5.; q = mat2(.707, -.707, .707, .707) * q; float r = length(fract(q) - .5); float t = clamp(k + step(r, f * .62) / 7., 0., 1.);
      gl_FragColor = vec4(mix(mix(c, b, smoothstep(0., .45, t)), a, smoothstep(.35, 1., t)), 1.); }`,
  });
  const ceu = new T3.Mesh(new T3.SphereGeometry(100, 32, 24), m); ceu.frustumCulled = false; ceu.renderOrder = -10; cena.add(ceu);
}
// ---------- água ----------
const AGUA_COR = `uniform float t; uniform vec3 c0, c1, c2, espuma; varying vec3 vM;`;
function matAgua(modo) {
  return new T3.ShaderMaterial({
    uniforms: { t: TEMPO, c0: { value: corLin('#071a5e') }, c1: { value: corLin('#0f39ad') }, c2: { value: corLin('#1f63e0') }, espuma: { value: corLin('#bfe4ff') }, onda: ONDA }, vertexShader: VERT_MUNDO, side: T3.DoubleSide,
    fragmentShader: AGUA_COR + RUIDO_GLSL + 'uniform vec4 onda;' + (modo === 'queda' ? `void main(){
      float y = vM.y, f = rd(vec3(vM.x * 1.7, y * .35 + t * 2.6, 0.)), g = rd(vec3(vM.x * 5., y * .8 + t * 4.2, 3.)), q = f * .7 + g * .3;
      vec3 c = q < .42 ? c0 : q < .6 ? c1 : c2; float base = smoothstep(3.2, .4, y), topo = smoothstep(8.6, 9.2, y);
      c = mix(c, espuma, step(.74 - base * .3 - topo * .2, q)); gl_FragColor = vec4(c, 1.); }`
      : `void main(){
      vec2 p = vM.xz; float d = rd(vec3(p.x * .55, p.y * .9 - t * .5, t * .2)) * 1.1 + rd(vec3(p.x * 1.7, p.y * 2.2 - t * .9, t * .3)) * .35;
      float v = p.y * .62 - t * ${modo === 'alto' ? '.55' : '.3'} + d, f = fract(v), k = mod(floor(v), 3.);
      vec3 c = k < .5 ? c0 : k < 1.5 ? c1 : mix(c1, c2, .6); float longe = smoothstep(-8., -40., p.y);
      float r = rd(vec3(p.x * 1.3, floor(v) * 7., 1.)); c = mix(c, espuma, step(f, .045 + .03 * r) * step(.45, r) * (1. - longe)); c = mix(c, c2, step(.9, f) * .8 * (1. - longe));
      float raia = rd(vec3(p.x * .9, p.y * 7. - t, 5.)); c = mix(c, c2 * 1.25, step(.83, raia) * .8 * (1. - longe));
      ${modo === 'baixo' ? 'float perto = smoothstep(7.5, 4.4, p.y); c = mix(c, espuma, step(.78 - perto * .42, rd(vec3(p.x * 2.4, p.y * 3. - t * 2.4, 2.))) * step(.02, perto));' : ''}
      if (onda.w > 0.) { float e = distance(p, onda.xy) - onda.z; c = mix(c, espuma, step(abs(abs(e) - .35 * onda.w), .07 * onda.w + .02) * step(e, .6)); }
      gl_FragColor = vec4(c, 1.); }`),
  });
}
const ONDA = { value: new T3.Vector4(0, 0, 0, 0) };              // anel de respingo: x, z, raio, força
function montarAgua() {
  const e = mx(96), d = mx(265), q = (g, m) => { const o = new T3.Mesh(g, m); cena.add(o); (COISAS.agua = COISAS.agua || []).push(o); return o; };
  const rio = matAgua('alto'); q(new T3.PlaneGeometry(260, 204.4).rotateX(-Math.PI / 2).translate(e + 130, NIVEL.rio, 4.4 - 102.2), rio); q(new T3.PlaneGeometry(220, 188).rotateX(-Math.PI / 2).translate(e - 110, NIVEL.rio, -106), rio);
  const c0 = mx(129.4), perf = [[0, 0], [0.16, -0.05], [0.34, -0.25], [0.46, -0.8], [0.56, -2.5], [0.66, NIVEL.baixo - NIVEL.rio]], P = [], I = [], n = 24;
  perf.forEach(([z, y], j) => { for (let i = 0; i <= n; i++) P.push(c0 + (d - c0) * i / n, NIVEL.rio + y, 4.4 + z); if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } });
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); q(g, matAgua('queda'));
  q(new T3.PlaneGeometry(d - c0, 40).rotateX(-Math.PI / 2).translate((d + c0) / 2, NIVEL.baixo, 4.9 + 20), matAgua('baixo'));
}

// ---------- fogo: línguas desenhadas em camadas chapadas; a altura de cada uma segue a coluna que machuca ----------
const FOGO3 = { n: 150, alt: null, itens: [], malha: null, luz: null, forca: 0, meio: 0 };
function montarFogo() {
  const g = new T3.InstancedBufferGeometry(), b = new T3.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), n = FOGO3.n, rnd = sorteio(404), pos = new Float32Array(n * 4); FOGO3.alt = new Float32Array(n);
  g.setIndex(b.index); g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv);
  for (let i = 0; i < n; i++) { const c = 44 + 83 * ((i * 0.618034) % 1), fila = i % 3; pos.set([mx(c), 5.55 + fila * 1.25 + (rnd() - 0.5) * 0.7, rnd() * 100, 0.75 + rnd() * 0.85], i * 4); FOGO3.itens.push({ c, k: 0.72 + rnd() * 0.42 }); }
  g.setAttribute('lugar', new T3.InstancedBufferAttribute(pos, 4)); const h = new T3.InstancedBufferAttribute(FOGO3.alt, 1); h.setUsage(T3.DynamicDrawUsage); g.setAttribute('alt', h); g.instanceCount = n;
  const m = new T3.ShaderMaterial({
    uniforms: { t: TEMPO }, side: T3.DoubleSide, vertexShader: `attribute vec4 lugar; attribute float alt; varying vec2 vU; varying float vS, vH; void main(){ vU = vec2(uv.x * 2. - 1., uv.y); vS = lugar.z; vH = alt; float h = alt;
      vec3 p = vec3(lugar.x + position.x * lugar.w * (.7 + .16 * h), ${(my(226) + 0.02).toFixed(3)} + position.y * h * 1.12, lugar.y); if (alt < .12) p = vec3(0., -99., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float t; varying vec2 vU; varying float vS, vH; ${RUIDO_GLSL} void main(){ float y = vU.y, s = vS;
      float x = vU.x + (rd(vec3(s, y * vH * .9 - t * 3.6, 0.)) - .5) * 1.5 * y + sin(t * 5. + s + y * 4.) * .12 * y;
      float w = pow(1. - y, .62) * smoothstep(-.12, .16, y) * .86; float d = abs(x) / max(w, .001) + (rd(vec3(x * 2.4 + s, y * vH * 1.6 - t * 5.4, 2.)) - .42) * .75 * (.25 + y);
      if (d > 1.) discard; vec3 c = d > .86 ? vec3(.045, .003, .004) : d > .62 ? vec3(.86, .045, .008) : d > .38 ? vec3(1.35, .27, .02) : d > .16 ? vec3(1.6, .74, .06) : vec3(1.7, 1.35, .62);
      gl_FragColor = vec4(c, 1.); }`,
  });
  FOGO3.malha = new T3.Mesh(g, m); FOGO3.malha.frustumCulled = false; cena.add(FOGO3.malha);
}
function mexeFogo(dt) {
  const L = A.layers.fire, t = playFrames, col = quadrosPorColuna(t), fat = afinaFogo(col), k = 1 - Math.exp(-dt * 11); let soma = 0, peso = 0;
  FOGO3.itens.forEach((q, i) => { const c = Math.round(q.c) - L.x, f = col[c]; let h = 0; if (f >= 0 && c >= 0 && c < L.w) { const tp = TOPO_CHAMA[f][c]; if (tp) h = (FOGO.y - tp) * fat[c] * CY * 1.12 * q.k; } FOGO3.alt[i] += (h - FOGO3.alt[i]) * k; soma += FOGO3.alt[i]; peso += FOGO3.alt[i] * mx(q.c); });
  FOGO3.malha.geometry.attributes.alt.needsUpdate = true; FOGO3.forca = soma / FOGO3.n; if (soma > 1) FOGO3.meio = peso / soma;
  LUZ.fogo.position.set(FOGO3.meio, 2.6 + FOGO3.forca, 8); LUZ.fogo.intensity = FOGO3.forca * (150 + 26 * Math.sin(TEMPO.value * 17) * Math.sin(TEMPO.value * 7.3));
  if (Math.random() < dt * 26 * Math.min(1, FOGO3.forca)) { const q = Math.floor(Math.random() * FOGO3.n); if (FOGO3.alt[q] > 0.8) solta(1, [mx(FOGO3.itens[q].c), 0.6 + FOGO3.alt[q] * 0.6, 5.6 + Math.random() * 2.6], [0, 3.2, 0], [1.2, 1.6, 0.6], { cor: '#ffb02a', brilho: 2.4, tam: 0.05, g: -1.2, vida: 1.5 }); }
}

// ---------- partículas soltas (respingo, faísca, pedra, caco de coração) ----------
const PART = { n: 420, l: [], m: null, i: 0 };
function montarParticulas() {
  PART.m = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 0), new T3.MeshBasicMaterial({ color: '#ffffff' }), PART.n); PART.m.frustumCulled = false; PART.m.setColorAt(0, new T3.Color(1, 1, 1));
  for (let i = 0; i < PART.n; i++) { PART.l.push({ v: 0 }); PART.m.setMatrixAt(i, mtx.makeScale(0, 0, 0)); PART.m.setColorAt(i, new T3.Color(0, 0, 0)); } cena.add(PART.m);
}
function solta(n, p, v, esp, o) { for (let k = 0; k < n; k++) { const q = PART.l[PART.i], a = () => (Math.random() - 0.5) * 2; q.p = V3(p[0] + a() * (o.area || 0), p[1], p[2] + a() * (o.area || 0)); q.d = V3(v[0] + a() * esp[0], v[1] + a() * esp[1], v[2] + a() * esp[2]); q.v = q.v0 = o.vida * (0.6 + Math.random() * 0.6); q.t = o.tam * (0.6 + Math.random() * 0.9); q.g = o.g === undefined ? 12 : o.g; q.r = Math.random() * 6; PART.m.setColorAt(PART.i, new T3.Color(Array.isArray(o.cor) ? o.cor[k % o.cor.length] : o.cor).multiplyScalar(o.brilho || 1)); PART.i = (PART.i + 1) % PART.n; } PART.m.instanceColor.needsUpdate = true; }
const giraP = new T3.Quaternion();
function mexeParticulas(dt) { PART.l.forEach((q, i) => { if (q.v <= 0) return; q.v -= dt; if (q.v <= 0) { PART.m.setMatrixAt(i, mtx.makeScale(0, 0, 0)); return; } q.d.y -= q.g * dt; q.p.addScaledVector(q.d, dt); q.r += dt * 5; const s = q.t * Math.min(1, q.v / q.v0 * 2.4); PART.m.setMatrixAt(i, mtx.compose(q.p, giraP.setFromAxisAngle(vP.set(0.6, 0.64, 0.48), q.r), vS.set(s, s, s))); vS.set(1, 1, 1); }); PART.m.instanceMatrix.needsUpdate = true; }
function limpaParticulas() { for (const q of PART.l) if (q.v > 0) q.v = 1e-6; }
function respingo(x, y, z, forca = 1) { solta(Math.round(44 * forca), [x, y, z], [0, 7 * forca, 0], [2.8, 3.4, 2], { cor: ['#bfe4ff', '#5f9cff', '#ffffff', '#1f63e0'], tam: 0.11, vida: 1.1, area: 0.4, g: 15 }); ONDA.value.set(x, z, 0.2, 1); }

// ---------- estouro do golpe: explosão vermelha com a estrela amarela ----------
const estrela = (n, r1, r2, sem, prof = 0.06) => { const rnd = sorteio(sem), s = new T3.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + (rnd() - 0.5) * 0.16, r = (i % 2 ? r2 : r1) * (0.78 + rnd() * 0.42); i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new T3.ExtrudeGeometry(s, { depth: prof, bevelEnabled: false }); };
const chapado = (h, f = 1) => new T3.MeshBasicMaterial({ color: corLin(h).multiplyScalar(f) });
function novoEstouro() { const g = new T3.Group(), a = new T3.Mesh(estrela(11, 1.18, 0.74, 5), chapado('#080206')), b = new T3.Mesh(estrela(11, 1.0, 0.62, 5), chapado('#d10610', 1.2)), c = new T3.Mesh(estrela(8, 0.52, 0.27, 9), chapado('#ffe23a', 1.35)); b.position.z = 0.07; c.position.z = 0.14; g.add(a, b, c); g.visible = false; return g; }
const ESTOUROS = [];
// ---------- raio ----------
const RAIO3 = { g: null, var: [] };
function montarRaio() {
  RAIO3.g = new T3.Group();
  for (let k = 0; k < 3; k++) {
    const rnd = sorteio(88 + k), P = []; let x = (rnd() - 0.5) * 3; for (let i = 0; i <= 9; i++) { P.push([i === 9 ? 0 : x, 15 * (1 - i / 9)]); x = x * 0.6 + (rnd() - 0.5) * 2.4; }
    const fita = w => { const s = new T3.Shape(); P.forEach((p, i) => { const e = w * (1.15 - i / 9); i ? s.lineTo(p[0] - e, p[1]) : s.moveTo(p[0] - e, p[1]); }); for (let i = 9; i >= 0; i--) s.lineTo(P[i][0] + w * (1.15 - i / 9), P[i][1] + (i % 2 ? 0.25 : -0.15)); return new T3.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); };
    const G = new T3.Group(), a = new T3.Mesh(fita(0.46), chapado('#0a0614')), b = new T3.Mesh(fita(0.32), chapado('#ffe98a', 2.4)), c = new T3.Mesh(fita(0.12), chapado('#ffffff', 3)); b.position.z = 0.12; c.position.z = 0.24; G.add(a, b, c); RAIO3.g.add(G); RAIO3.var.push(G);
  }
  RAIO3.g.position.set(mx((VAO.x0 + VAO.x1) / 2), my(58), -7); RAIO3.g.visible = false; cena.add(RAIO3.g);
}
// ---------- cacos dos corações do painel (posições vêm da lógica) ----------
const CACOS = { m: null, n: 90 };
function montarCacos() { CACOS.m = new T3.InstancedMesh(new T3.TetrahedronGeometry ? new T3.TetrahedronGeometry(0.2) : new T3.IcosahedronGeometry(0.17, 0), chapado('#ff1a24', 1.1), CACOS.n); CACOS.m.frustumCulled = false; CACOS.m.count = 0; cena.add(CACOS.m); for (let i = 0; i < 4; i++) { const e = novoEstouro(); ESTOUROS.push(e); cena.add(e); } }

// ---------- luzes ----------
const LUZ = {};
function montarLuzes(sombra) {
  LUZ.ceu = new T3.HemisphereLight('#a9b0ff', '#4a3350', 1.25); cena.add(LUZ.ceu);
  LUZ.sol = new T3.DirectionalLight('#fff0dd', 3.1); LUZ.sol.castShadow = true; const c = LUZ.sol.shadow; c.mapSize.set(sombra, sombra); Object.assign(c.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 90 }); c.bias = -0.0006; c.normalBias = 0.05; c.radius = 2; cena.add(LUZ.sol, LUZ.sol.target);
  LUZ.fogo = new T3.PointLight('#ff8a2a', 0, 26, 1.6); LUZ.clarao = new T3.PointLight('#fff3c0', 0, 60, 1.2); LUZ.clarao.position.set(mx(43), 24, -2); cena.add(LUZ.fogo, LUZ.clarao);
}
const solDir = V3(-0.42, 0.66, 0.62).normalize();
function seguirLuz(p) { LUZ.sol.target.position.set(Math.round(p.x * 4) / 4, Math.round(p.y * 4) / 4, Math.round(p.z * 4) / 4); LUZ.sol.position.copy(LUZ.sol.target.position).addScaledVector(solDir, 42); }

let clarao3 = 0;
function mexeEfeitos(dt) {
  mexeFogo(dt); mexeParticulas(dt);
  if (ONDA.value.w > 0) { ONDA.value.z += dt * 3.2; ONDA.value.w = Math.max(0, ONDA.value.w - dt * 0.75); }
  const vis = state === 'play' || state === 'over', n = vis ? Math.min(CACOS.n, shards.length) : 0; CACOS.m.count = n;
  for (let i = 0; i < n; i++) { const p = shards[i]; mtx.compose(vP.set(mx(p.x), my(p.y), -12.3 + (i % 5) * 0.2), giraP.setFromAxisAngle(EX, p.life * 0.3 + i), vS.set(1, 1, 1)); CACOS.m.setMatrixAt(i, mtx); } CACOS.m.instanceMatrix.needsUpdate = true;
  ESTOUROS.forEach((g, i) => { const e = estouros[i]; g.visible = !!e && vis; if (!e) return; const s = e.t < 3 ? 0.5 + e.t * 0.3 : 1.25 + e.t * 0.012; g.scale.setScalar(s * 1.25); g.position.set(mx(e.x), my(e.y), CENAZ.hero + 1.25); g.rotation.z = Math.floor(e.t / 4) * 0.5 + i; g.quaternion.premultiply(giraP.identity()); });
  const r = raio && raio.t < 30 ? raio.t : -1, liga = r >= 0 && (r >> 1) % 3 !== 2; RAIO3.g.visible = liga; RAIO3.var.forEach((g, i) => { g.visible = i === (r >> 2) % 3; });
  clarao3 = r >= 0 && r < 8 ? 0.6 - r * 0.075 : Math.max(0, clarao3 - dt * 3); LUZ.clarao.intensity = liga ? 900 : 0;
  if (raio && raio.t === 9 && !RAIO3.ja) { RAIO3.ja = true; solta(60, [mx(43), my(58), -7], [0, 4, 0], [5, 4, 4], { cor: ['#5a3152', '#2c1230', '#8a5a7c', '#0a0410'], tam: 0.17, vida: 1.4, area: 1.2 }); } if (!raio) RAIO3.ja = false;
}
