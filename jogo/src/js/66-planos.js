// ===================================================================
// Desenho dos planos da montagem (a versão 3D mostra os mesmos quadros em relevo, em src3d/js/83-atores3d.js e 87-saida3d.js)
// ===================================================================
const CLPOS = CLOSES.pos;
let closesImg = null, logoImg = null;
(() => {
  const a = new Image(); a.onload = () => { closesImg = a; }; a.src = CLOSES.img;
  const b = new Image(); b.onload = () => { logoImg = b; }; b.src = LOGO.img;
})();

// plano fechado: uma imagenzinha com uma cor por bloco do mosaico, esticada na grade de blocos do plano
function desenhaClose(ctx) {
  const it = montagem.item, p = CL[it.nome], w = ctx.canvas.width, h = ctx.canvas.height;
  const v = clamp(quadroVideo(), p.a, p.b), [sx, sy] = CLPOS[p.q[v - p.a]];
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  if (!closesImg) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(closesImg, sx, sy, p.nx, p.ny, p.F[0] * F, p.F[1] * F, p.nx * p.P[0] * F, p.ny * p.P[1] * F);
}
// logotipo 3D: um quadro a cada dois do vídeo; parado no fim e escurecendo
function desenhaLogo(ctx, v, alfa) {
  const L = LOGO, w = ctx.canvas.width, h = ctx.canvas.height;
  const k = clamp(Math.floor((v - L.a) / L.passo), 0, L.n - 1);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  if (!logoImg) return;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = alfa;
  ctx.drawImage(logoImg, (k % L.cols) * L.w, Math.floor(k / L.cols) * L.h, L.w, L.h, 0, 0, w, h);
  ctx.restore();
}
// close do painel da esquerda (quadros 208-258): o próprio plano do vídeo, os corações entrando um a um
function desenhaPainel(ctx) {
  const w = ctx.canvas.width, h = ctx.canvas.height, p = PC.painel, x0 = 4, y0 = 2.33, kx = w / 234.67, ky = h / 176.33;   // o recorte da tela na folha
  ctx.save(); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(pecasImg, p.sx + x0, p.sy + y0, 234.67, 176.33, 0, 0, w, h);
  for (let k = 0; k < coracoesPainel(); k++) { const c = PC['casa.' + k]; ctx.drawImage(pecasImg, c.sx, c.sy, c.sw, c.sh, (c.x - x0) * kx, (c.y - y0) * ky, c.w * kx, c.h * ky); }
  ctx.restore();
}
