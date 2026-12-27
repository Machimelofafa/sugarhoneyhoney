// ===================================================================
// Saída da versão 3D: a cena vai para um quadro com serrilhado suavizado e passa pelo mesmo filtro de TV do original
// ===================================================================
let quadro = null, PPOS = null, tLogo = null, amostras = 4, reduz = 1;
function layout() {                                // as contas de tamanho são as do original (85-saida.js)
  const dpr = window.devicePixelRatio || 1;
  const bar = document.querySelector('.bar').offsetHeight;
  const touchH = document.body.classList.contains('touch') ? document.getElementById('touch').offsetHeight : 0;
  const availW = Math.max(120, document.documentElement.clientWidth - 32) * dpr;
  const availH = Math.max(120, window.innerHeight - bar - touchH - 48) * dpr;
  const cabe = Math.max(0.5, Math.floor(Math.min(availH / H, availW / (W * ASPECT)) * 4) / 4);
  K = Math.min(5, cabe); CW = K * ASPECT;
  screen.width = Math.round(W * CW); screen.height = Math.round(H * K);
  screen.style.width = (screen.width * cabe / K / dpr) + 'px';
  F = screen.height / 1058;
  telaGL.width = Math.round(screen.width * reduz); telaGL.height = Math.round(screen.height * reduz);
  montaQuadro();
}
function montaQuadro() {
  const w = telaGL.width, h = telaGL.height, q = quadro; if (q) { gl.deleteFramebuffer(q.ms); gl.deleteFramebuffer(q.fb); gl.deleteRenderbuffer(q.c); gl.deleteRenderbuffer(q.z); gl.deleteTexture(q.t); }
  const n = Math.min(amostras, gl.getParameter(gl.MAX_SAMPLES)), rb = f => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); return r; };
  const c = rb(gl.RGBA8), z = rb(gl.DEPTH_COMPONENT24), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
  const t = textura(null, { w, h, mip: true }), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); quadro = { ms, fb, c, z, t, w, h };
}
function montarSaida() {
  PPOS = programa(`void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`, `
out vec4 cor; uniform sampler2D tCena; uniform vec2 uTam; uniform float uLinha; uniform bool uTV, uMoldura;
void main() {
  vec2 p = gl_FragCoord.xy, uv = p / uTam; vec3 k = texelFetch(tCena, ivec2(p), 0).rgb; vec2 c = vec2(uv.x, 1. - uv.y) * vec2(${W}., ${H}.);
  if (uMoldura) {                                                // a moldura escura da tela da abertura não acompanha a câmera (perfil medido na placa)
    vec2 q = c * vec2(${HX}., ${HY}.);
    k *= clamp((q.x - 6.5) / 5., 0., 1.) * clamp(max((1345.8 - q.x) / 5.5, (1360. - q.x) * .014), 0., 1.) * clamp(.05 + q.y * .27, 0., 1.) * clamp((948.4 - q.y) / 3.2, .1, 1.);
  }
  if (uTV) {
    k = min(vec3(1.), k + .09 * textureLod(tCena, uv, 2.).rgb);                               // brilho do tubo
    if (uLinha >= 2.) { float l = floor(uTam.y - p.y); if (mod(l, uLinha) >= uLinha - max(1., floor(uLinha * .38 + .5))) k *= .87; }      // linhas
    float r0 = min(uTam.x, uTam.y) * .35, r1 = max(uTam.x, uTam.y) * .75; k *= 1. - .16 * clamp((distance(p, uTam / 2.) - r0) / (r1 - r0), 0., 1.);   // cantos
  }
  cor = vec4(k, 1.);
}`, false);
}

// painel da esquerda (quadros 208-258): o plano do vídeo no fundo, os corações entrando em relevo
function desenhaPainel3d() {
  const p = PC.painel, x0 = 4, y0 = 2.33, lw = 234.67, lh = 176.33, kx = W / lw, ky = H / lh, fw = pecasImg.width, fh = pecasImg.height;
  peca3({ tex: tPecas, ret: [0, 0, W, H], fonte: [(p.sx + x0) / fw, (p.sy + y0) / fh, lw / fw, lh / fh], z: [-1, 0, 0], alem: 0.15, copias: [[0, 1]] });
  for (let k = 0; k < coracoesPainel(); k++) { const c = PC['casa.' + k]; peca3({ tex: tPecas, fonte: naFolha(c), ret: [(c.x - x0) * kx, (c.y - y0) * ky, c.w * kx, c.h * ky], z: [-0.95, 0, 0], frente: 0.3, copias: [[0, 1, 5.5]] }); }
}
// logotipo: as letras claras ganham corpo atrás delas; o fundo preto fica no lugar
function desenhaLogo3d(v, alfa) {
  const L = LOGO, k = clamp(Math.floor((v - L.a) / L.passo), 0, L.n - 1), W0 = L.cols * L.w, H0 = Math.ceil(L.n / L.cols) * L.h; if (!logoImg) return;
  if (!tLogo) tLogo = textura(logoImg, { mip: true });
  const o = { tex: tLogo, ret: [0, 0, W, H], fonte: [(k % L.cols) * L.w / logoImg.width, Math.floor(k / L.cols) * L.h / logoImg.height, L.w / logoImg.width, L.h / logoImg.height], z: [0, 0, 0] };
  if (alfa >= 1) peca3(Object.assign({ solta: true, corte: 0.16, copias: pilha(8, 0.22, 0.45).slice(0, -1) }, o));
  peca3(Object.assign({ alfa, solta: alfa >= 1, corte: 0.02, copias: [[0, 1]] }, o));
}

function render(dt) {
  const w = quadro.w, h = quadro.h, it = montagem.item, tipo = it ? it.tipo : '', fim = state === 'win' && !!winData && winData.fimT >= 0, over = state === 'over' && stateT >= 40;
  const plano = tipo === 'close' || tipo === 'logo' || tipo === 'olhos' || tipo === 'paineis', olhos = tipo === 'olhos' || !plano && state === 'title', fase = !plano && !olhos && !fim && !over;
  passoZ(!visao.pronta); moveCamera(typeof dt === 'number' ? dt : 1 / 60);
  // fora do WebGL primeiro: o que se pinta na tela `buf`
  veus.escuro[3] = state === 'over' ? stateT / 40 * 0.7 : paused ? 0.5 : 0; veus.clarao[3] = fase && raio && raio.t < 8 ? 0.55 - raio.t * 0.07 : 0; if (!fase) veus.escuro[3] = 0;
  if (fase) pintaCena(); else if (over && !plano) { drawOver(); chaveBuf = ''; }
  gl.bindFramebuffer(gl.FRAMEBUFFER, quadro.ms); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (tipo !== 'close') chaveClose = '';
  if (tipo === 'close') desenhaClose3d();
  else if (tipo === 'logo') { const v = quadroVideo(); desenhaLogo3d(v, clamp((LOGO.a + 116 - v) / 30, 0, 1)); }
  else if (olhos) desenhaOlhos3d(tipo === 'olhos' ? montagem.t : stateT);
  else if (tipo === 'paineis') desenhaPainel3d();
  else if (fim) desenhaLogo3d(LOGO.a + 116, 0.3);
  else if (over) desenhaCoracao3d();
  else { desenhaCenario(); desenhaPecas(); desenhaCacos(); desenhaGraficos(); desenhaAtores3d(); }
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, quadro.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, quadro.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  const u = PPOS.usa(); liga(u.tCena, 0, quadro.t); if (crt) gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform2f(u.uTam, w, h); gl.uniform1i(u.uTV, crt ? 1 : 0); gl.uniform1i(u.uMoldura, fase ? 1 : 0); gl.uniform1f(u.uLinha, K >= 2 ? Math.max(2, Math.round(K * reduz)) : 0);
  gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3);
  // por cima, só os textos
  sc.clearRect(0, 0, screen.width, screen.height); overlayText();
}
