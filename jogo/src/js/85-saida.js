// ===================================================================
// Saída: escala inteira na vertical, célula 1,86:1, filtro de TV opcional
// ===================================================================
let scanPattern = null, vignette = null;
function layout() {
  const dpr = window.devicePixelRatio || 1;
  const bar = document.querySelector('.bar').offsetHeight;
  const touchH = document.body.classList.contains('touch') ? document.getElementById('touch').offsetHeight : 0;
  const availW = Math.max(120, document.documentElement.clientWidth - 32) * dpr;
  const availH = Math.max(120, window.innerHeight - bar - touchH - 48) * dpr;
  const k = Math.min(availH / H, availW / (W * ASPECT));
  // a placa do cenário é maior que a tela e é reduzida com suavização, então não precisa de escala inteira
  // (o vídeo tem 4,45 px por linha do cenário: acima de 5 só custaria tempo; o navegador amplia o resto)
  const cabe = Math.max(0.5, Math.floor(k * 4) / 4);
  K = Math.min(5, cabe);
  CW = K * ASPECT;
  screen.width = Math.round(W * CW); screen.height = Math.round(H * K);
  screen.style.width = (screen.width * cabe / K / dpr) + 'px';
  screen.style.imageRendering = cabe > K ? 'auto' : '';
  F = screen.height / 1058;                       // px da tela por px do quadro geral do vídeo
  comp.width = screen.width; comp.height = screen.height;
  tmpH.width = Math.ceil(screen.width / 4); tmpH.height = Math.ceil(screen.height / 4);
  const p = document.createElement('canvas'); p.width = 1; p.height = Math.max(2, Math.round(K));
  const pc = p.getContext('2d');
  // linhas de leve: a cor tem que ficar a do vídeo
  const dark = Math.max(1, Math.round(p.height * 0.38));
  pc.fillStyle = 'rgba(0,0,0,0.13)'; pc.fillRect(0, p.height - dark, 1, dark);
  scanPattern = sc.createPattern(p, 'repeat');
  const w = screen.width, h = screen.height;
  vignette = sc.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.16)');
}
// 1) cenário → comp  2) atores com mosaico por cima  3) filtro de TV opcional
// Na montagem, o plano fechado (ou o logotipo, ou os olhos) toma a tela inteira.
const comp = document.createElement('canvas'), cc = comp.getContext('2d');
const tmpH = document.createElement('canvas'), th = tmpH.getContext('2d');
function present() {
  const w = screen.width, h = screen.height, it = montagem.item;
  cc.imageSmoothingEnabled = false;
  if (it && it.tipo === 'close') desenhaClose(cc);
  else if (it && it.tipo === 'logo') { const v = quadroVideo(); desenhaLogo(cc, v, clamp((LOGO.a + 116 - v) / 30, 0, 1)); }
  else if (it && it.tipo === 'olhos') { cc.fillStyle = '#000'; cc.fillRect(0, 0, w, h); drawOlhos(cc, montagem.t); }
  else if (it && it.tipo === 'paineis') desenhaPainel(cc);
  else if (state === 'win' && winData.fimT >= 0) desenhaLogo(cc, LOGO.a + 116, 0.3);
  else {
    cc.imageSmoothingEnabled = true;
    cc.drawImage(buf, 0, 0, w, h);
    cc.imageSmoothingEnabled = false;
    drawActors(cc);
    if (state === 'title') drawOlhos(cc, stateT);
  }
  sc.save();
  sc.imageSmoothingEnabled = false;
  if (!crt) sc.drawImage(comp, 0, 0);
  else {
    sc.drawImage(comp, 0, 0);
    // brilho do tubo: a imagem reduzida a 1/4 e somada de volta, ampliada com suavização
    th.drawImage(comp, 0, 0, tmpH.width, tmpH.height);
    sc.globalCompositeOperation = 'lighter'; sc.globalAlpha = 0.09; sc.imageSmoothingEnabled = true;
    sc.drawImage(tmpH, 0, 0, w, h);
    sc.globalAlpha = 1; sc.globalCompositeOperation = 'source-over';
    if (K >= 2) { sc.fillStyle = scanPattern; sc.fillRect(0, 0, w, h); }
    sc.fillStyle = vignette; sc.fillRect(0, 0, w, h);
  }
  sc.restore();
}
function render() {
  const it = montagem.item;
  document.body.classList.toggle('titulo', state === 'title');          // mostra o botão da versão 3D
  if (it && (it.tipo === 'paineis' || it.tipo === 'close' || it.tipo === 'logo' || it.tipo === 'olhos')) { /* o plano toma a tela */ }
  else if (state === 'title') drawTitle();
  else if (state === 'over') drawOver();
  else if (state === 'win') drawWin();
  else { drawLevel(); drawHud(); if (paused) dim(0.5); }
  present();
  overlayText();
}
