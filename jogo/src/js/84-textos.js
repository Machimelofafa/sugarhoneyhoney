// ===================================================================
// Textos sobre a tela: legendas, título, pausa e fim (serve às duas versões)
// ===================================================================
function text(str, gx, gy, size, o = {}) {
  sc.save();
  const px = Math.max(9, Math.round(size * K));
  sc.font = `${o.weight || 700} ${px}px ${FONT}`;
  sc.textAlign = o.align || 'center';
  sc.textBaseline = 'alphabetic';
  if ('letterSpacing' in sc) sc.letterSpacing = (o.ls || 0) * px + 'px';
  const x = gx * CW, y = gy * K;
  sc.globalAlpha = o.alpha === undefined ? 1 : o.alpha;
  sc.fillStyle = 'rgba(0,0,0,0.9)';
  sc.fillText(str, x + px * 0.07, y + px * 0.09);
  sc.fillStyle = o.color || '#f6f2ff';
  sc.fillText(str, x, y);
  sc.restore();
}
const fmtTime = f => { const s = Math.floor(f / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const toque = () => document.body.classList.contains('touch');
function drawCaption() {
  if (!caption || emMontagem()) return;
  const t = caption.t, d = caption.dur;
  const a = Math.min(1, t / 15, (d - t) / 20);
  const y = caption.resgate && EM3D ? 206 : 112;                // no resgate, embaixo dos dois
  text(caption.small, 85, y, 6, { weight: 500, alpha: a });
  text(caption.big, 85, y + 16, 13, { alpha: a, ls: 0.04 });
}
function overlayText() {
  desenhaCreditos();
  if (state === 'title') {
    text(ROTULO, 85, 26, 7, { weight: 500, color: '#c9c0ee' });
    text('DESPEDIDA DE SOLTEIRO', 85, 50, 15, { ls: 0.03 });
    if (Math.floor(frame / 30) % 2 === 0) text(toque() ? 'toque para jogar' : 'aperte ENTER para jogar', 85, 200, 7, { weight: 500 });
    text('recriação de fã da novela de 1992', 85, 226, 5, { weight: 500, color: '#8b82b4' });
  } else if (state === 'play' || state === 'intro') {
    drawCaption();
    if (paused) text('PAUSA', 85, caption ? 160 : 124, 16, { ls: 0.1 });
    if (emMontagem() && montagem.t > 8 && montagem.t < 150 && state === 'intro') text(toque() ? 'toque para pular' : 'ENTER pula', 166, 233, 4.5, { weight: 500, align: 'right', color: '#b9b1dd', alpha: 0.7 });
  } else if (state === 'over' && stateT > 110) {
    text('FIM DE JOGO', 85, 200, 14, { ls: 0.05 });
    if (stateT > 200) text(toque() ? 'toque para tentar de novo' : 'aperte ENTER para tentar de novo', 85, 216, 6, { weight: 500 });
  } else if (state === 'win' && winData.fimT >= 0) {
    const a = clamp(winData.fimT / 30, 0, 1);
    text('FIM', 85, 120, 18, { ls: 0.12, alpha: a });
    text(`tempo ${fmtTime(winData.time)}`, 85, 138, 7, { weight: 500, color: '#e4dfa2', alpha: a });
    if (winData.fimT > 40) text(toque() ? 'toque para jogar de novo' : 'aperte ENTER para jogar de novo', 85, 218, 6, { weight: 500 });
  }
}
