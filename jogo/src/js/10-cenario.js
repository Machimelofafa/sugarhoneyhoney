// ===================================================================
// Cenário: placa com os pixels do vídeo, água, esteiras, fogo, corações dos painéis,
// e as peças do fim: grade que sobe e desce, alçapão, vão aberto pelo raio
// ===================================================================
// índices da paleta → canvas; 255 = transparente (peças sobrepostas)
function indexCanvas(idx, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = c.getContext('2d'), im = cx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    if (idx[i] === 255) continue;
    const p = PALRGB[idx[i]]; im.data[i * 4] = p[0]; im.data[i * 4 + 1] = p[1]; im.data[i * 4 + 2] = p[2]; im.data[i * 4 + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  return c;
}

// ---------- placa e peças tiradas do vídeo ----------
const PC = HD.pecas;
let placaImg = null, pecasImg = null;
function carregarCenario(pronto) {
  let falta = 2; const ok = () => { if (--falta === 0) pronto(); };
  const a = new Image(); a.onload = () => { placaImg = a; ok(); }; a.src = HD.placa;
  const b = new Image(); b.onload = () => { pecasImg = b; ok(); }; b.src = HD.img;
}
// desenha uma peça no lugar dela, deslocada (dx, dy) células
function drawPeca(nome, dx, dy) {
  const p = PC[nome];
  g.drawImage(pecasImg, p.sx, p.sy, p.sw, p.sh, p.x + (dx || 0), p.y + (dy || 0), p.w, p.h);
}
// esteira: o ladrilho (uma seta) repetido no trilho, andando como no vídeo
function drawEsteira(c, nome, step) {
  const p = PC['ladrilho.' + nome], P = c.P, desl = ((Math.round(step * c.passo * P) + c.fase) % P + P) % P;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
  if (c.eixo === 'x') for (let x = c.x + desl - P; x < c.x + c.w; x += P) g.drawImage(pecasImg, p.sx, p.sy, p.sw, p.sh, x, c.y, p.sw, p.sh);
  else for (let y = c.y + desl - P; y < c.y + c.h; y += P) g.drawImage(pecasImg, p.sx, p.sy, p.sw, p.sh, c.x, y, p.sw, p.sh);
  g.restore();
}
// a parte inclinada da esteira da direita: a mesma seta descida em diagonal
function drawTrilho(step) {
  const s = HD.seta, f = ((step * s.passo) % 1 + 1) % 1;
  g.save(); g.beginPath(); HD.trilho.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip();
  for (let k = -3; k <= 1; k++) drawPeca('seta', (k + f) * s.dx, (k + f) * s.dy);
  g.restore();
}
// o rio: faixas de dois azuis que sobem por trás da placa (que é vazada na água); no alto, mais longe, são estreitas
const AGUA = [{ x: 94, y: 88, w: 41, h: 60, faixa: 34 }, { x: 127, y: 130, w: 43, h: 84, faixa: 68 }];
function drawAgua(step) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (const a of AGUA) {
    const x = a.x * HX, y0 = a.y * HY, w = a.w * HX, h = a.h * HY, P = 2 * a.faixa;
    g.fillStyle = HD.agua.escuro; g.fillRect(x, y0, w, h);
    g.beginPath(); g.rect(x, y0, w, h); g.save(); g.clip();
    g.fillStyle = HD.agua.claro;
    for (let y = y0 - Math.round((step % 12) * P / 12); y < y0 + h; y += P) g.fillRect(x, y, w, a.faixa);
    g.restore();
  }
  g.restore();
}
// fosso: cada chama (FOGO.slots, em 40-fase.js) mostra as colunas dela tiradas do passo do vídeo que lhe cabe agora.
// Devolve uma fatia por trecho de colunas no mesmo passo e na mesma altura: { k: passo, c0, n: colunas, f: altura }
function fatiasDoFogo(t) {
  const col = quadrosPorColuna(t), fat = afinaFogo(col), l = [];
  for (let c0 = 0; c0 < col.length;) {
    let c1 = c0; while (c1 + 1 < col.length && col[c1 + 1] === col[c0] && fat[c1 + 1] === fat[c0]) c1++;
    if (col[c0] >= 0) l.push({ k: col[c0], c0, n: c1 - c0 + 1, f: fat[c0] });
    c0 = c1 + 1;
  }
  return l;
}
function drawFogo(t) {
  const L = A.layers.fire, pe = FOGO.y - L.y;
  drawPeca('laje', Math.round(lajeMeio(t)) - 43, 0);
  for (const { k, c0, n, f } of fatiasDoFogo(t)) {
    const p = PC['fogo.' + k];
    g.drawImage(pecasImg, p.sx + c0 * HX, p.sy, n * HX, pe * HY, L.x + c0, FOGO.y - pe * f, n, pe * f);
  }
}
// fora da fase (abertura e fim) o fogo e a laje seguem os 12 passos do vídeo, sem precisar deixar passagem
const LAJE_VIDEO = [93, 99, 91, 78, 67, 56, 49, 43, 41, 34, 30, 26];
function drawFogoVideo(step) {
  const k = step % 12;
  drawPeca('laje', LAJE_VIDEO[k] - 43, 0); drawPeca('fogo.' + k);
}
// a grade desce dy linhas da posição de cima (dy = 0: embaixo, encostada no teto; negativo: erguida)
const drawGrade = dy => drawPeca('grade', 0, Math.round(dy));
const drawAlcapao = k => { if (k) drawPeca(k === 1 ? 'alcapao.abrindo' : 'alcapao.aberto'); };     // fechado é a própria placa
const JACARE = ['deitado', 'boca', 'pe', 'pe', 'boca'];

// ---------- o vão que o raio abre no teto, entre a moça e o herói (a peça vem do plano dela na beira) ----------
function drawVao(abre) {
  const p = PC.vao, n = Math.max(1, Math.round(Math.min(1, abre) * p.h));            // a rachadura desce do tampo
  g.drawImage(pecasImg, p.sx, p.sy, p.sw, n * HY, p.x, p.y, p.w, n);
}
// o raio (quadro 1803) e o estouro do golpe (quadro 576), na grade do cenário
const RAIO_IMG = indexCanvas(unb64(EXTRA.raio.px), EXTRA.raio.w, EXTRA.raio.h);
const IMPACTO_IMG = indexCanvas(unb64(EXTRA.impacto.px), EXTRA.impacto.w, EXTRA.impacto.h);
function drawRaio(x, yPe) { g.drawImage(RAIO_IMG, Math.round(x - RAIO_IMG.width / 2), Math.round(yPe - RAIO_IMG.height)); }
function drawImpacto(x, y, esc) {
  const w = Math.round(IMPACTO_IMG.width * esc), h = Math.round(IMPACTO_IMG.height * esc);
  g.drawImage(IMPACTO_IMG, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
}

// ---------- corações dos painéis ----------
function drawHearts(side, n) {
  for (let k = 0; k < n; k++) drawPeca('coracao.' + (side ? 'd' : 'e') + k);          // a placa tem as casas vazias
}
function slotCenter(side, k) {
  const cells = A.hearts[side][k].cells;
  let sx = 0, sy = 0; for (const [x, y] of cells) { sx += x; sy += y; }
  return { x: sx / cells.length, y: sy / cells.length };
}
const HEART_RED = PAL[14], HEART_DARK = PAL[18];

// coração grande, por equação implícita, rasterizado na grade
function bigHeartMask(cx, cy, size) {
  const m = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = (i + 0.5 - cx) * ASPECT / size, Y = -(j + 0.5 - cy) / size;
    const a = X * X + Y * Y - 1;
    if (a * a * a - X * X * Y * Y * Y <= 0) m[j * W + i] = 1;
  }
  return m;
}
const at = (m, i, j) => i >= 0 && j >= 0 && i < W && j < H && m[j * W + i] === 1;
function drawBigHeart(cx, cy, size, crack) {
  const m = bigHeartMask(cx, cy, size);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!at(m, i, j)) {
      if (at(m, i - 1, j) || at(m, i + 1, j) || at(m, i, j - 1) || at(m, i, j + 1)) R(g, i, j, 1, 1, OUT);
      continue;
    }
    R(g, i, j, 1, 1, (!at(m, i + 1, j) || !at(m, i, j + 1)) ? HEART_DARK : HEART_RED);
  }
  if (crack) {
    let x = cx;
    for (let y = Math.floor(cy - size * 0.55); y < cy + size; y++) {
      if (!at(m, Math.round(x), y)) continue;
      x += ((y >> 2) % 2 ? 1 : -1) * 0.6;
      R(g, Math.round(x), y, 1, 1, OUT);
    }
  }
  return m;
}

// cenário completo de um quadro (sem atores)
function drawLevel() {
  const step = Math.floor(frame / STEP_FRAMES);
  drawAgua(step);
  g.drawImage(placaImg, 0, 0, W, H);
  drawAlcapao(alcapaoQuadro());
  drawGrade(gradeDy());
  for (const nome in HD.esteiras) drawEsteira(HD.esteiras[nome], nome, step);
  drawTrilho(step);
  if (state === 'play' || state === 'over') drawFogo(playFrames); else drawFogoVideo(step);
  drawPeca('jacare.' + JACARE[crocFrame()]);
  if (vao.abre > 0) drawVao(vao.abre);
}
