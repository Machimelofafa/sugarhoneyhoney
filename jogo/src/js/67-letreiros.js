// ===================================================================
// Letreiros da abertura: quando entra cada um e o desenho deles (serve às duas versões)
// ===================================================================
const PLAY_CRED = ['JAYME', 'EDUARDO', 'MARIA ESTELA', 'ANA ROSA', 'CRISTINA', 'BÁRBARA', 'OTHON', 'LÉA', 'DANTON', 'GUGA',
  'as crianças', 'apresentando', 'SERGIO', 'LOLITA'];
const credFila = PLAY_CRED.map(k => CREDITOS.findIndex(c => c.l.join(' / ').includes(k)));
const cred = { visto: new Set(), i: 0, t: 0, espera: 220 };
const momentoCalmo = () => !caption && !raio && hero.state === 'normal' && !hero.hidden && hero.inv <= 0 && !(vilaoDeCabeca() && Math.abs(hero.y - villain.y) < 12) && !vao.aberto;
function reiniciaCreditos() { cred.visto.clear(); cred.i = 0; cred.t = 0; cred.espera = 220; }
// durante a fase, os letreiros que no vídeo passam sobre o jogo vão entrando em ordem, um de cada vez
function passoCreditos() {
  while (cred.i < credFila.length && cred.visto.has(credFila[cred.i]) && cred.t === 0) cred.i++;
  if (cred.i >= credFila.length) return;
  if (cred.espera > 0) { cred.espera--; return; }
  if (cred.t === 0 && !momentoCalmo()) return;                // não entra por cima de luta, tombo, legenda ou raio
  const c = CREDITOS[credFila[cred.i]];
  cred.t++;
  if (cred.t >= (c.b - c.a + 1) * 60 / VFPS) { cred.visto.add(credFila[cred.i]); cred.i++; cred.t = 0; cred.espera = 200; }
}
// cada linha é esticada na caixa medida no vídeo; branco com sombra preta, como na abertura
function desenhaLetreiro(c, alfa, v) {
  sc.save();
  sc.globalAlpha = alfa;
  for (let i = 0; i < c.l.length; i++) {
    if (c.a2 && i >= 2 && v !== undefined && v < c.a2) continue;
    const [x0, y0, x1, y1] = c.c[i], txt = c.l[i];
    const minusc = txt !== txt.toUpperCase();
    const px = (y1 - y0) * F / (minusc ? 0.8 : 0.71);
    sc.font = `700 ${px}px ${FONT}`;
    if ('letterSpacing' in sc) sc.letterSpacing = '0px';
    const larg = sc.measureText(txt).width || 1, esc = (x1 - x0) * F / larg;
    sc.save();
    sc.translate(x0 * F, y1 * F); sc.scale(esc, 1);
    const s = Math.max(1, 4 * F);
    sc.fillStyle = 'rgba(0,0,0,0.85)'; sc.fillText(txt, s / esc, s);
    sc.lineWidth = Math.max(1, 2.5 * F); sc.strokeStyle = 'rgba(0,0,0,0.75)'; sc.lineJoin = 'round'; sc.strokeText(txt, 0, 0);
    sc.fillStyle = '#ffffff'; sc.fillText(txt, 0, 0);
    sc.restore();
  }
  sc.restore();
}
function desenhaCreditos() {
  if (!creditosOn) return;
  const it = montagem.item;
  if (it && it.tipo !== 'geral' && it.tipo !== 'duo') {
    const v = quadroVideo();
    CREDITOS.forEach((c, i) => {
      if (v < c.a || v > c.b) return;
      cred.visto.add(i);
      desenhaLetreiro(c, clamp(Math.min(v - c.a + 1, c.b - v + 1) / 5, 0, 1), v);
    });
    return;
  }
  if (state === 'play' && !it && cred.i < credFila.length && cred.espera <= 0 && cred.t > 0) {
    const c = CREDITOS[credFila[cred.i]], dur = (c.b - c.a + 1) * 60 / VFPS;
    desenhaLetreiro(c, clamp(Math.min(cred.t, dur - cred.t) / 10, 0, 1));
  }
}
