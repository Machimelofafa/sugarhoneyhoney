// ===================================================================
// Atores: recortes do vídeo da abertura, guardados num atlas.
// Na abertura os atores são vídeo com efeito de mosaico: blocos de tamanho fixo na tela
// (LX × LY px do quadro geral; na vertical, um campo do vídeo), cobertos ou não conforme o ator passa por cima.
// Aqui cada quadro é remosaicado ao vivo na mesma grade, então o movimento mistura as cores
// dos blocos como no original, em vez de deslizar sprites inteiros.
// ===================================================================
const LX = 6.95, LY = 4.4;               // bloco do mosaico, em px do quadro geral (1408 × 1058)
const OVX = 1408 / W, OVY = 1058 / H;    // px do quadro geral por célula do cenário
const ATLAS = A.atlas;
const SP = ATLAS.sprites;
const PXA = ATLAS.px;                    // px do quadro geral por px do atlas
let atlasData = null, atlasPeso = null, atlasRelevo = null, atlasW = 0, atlasH = 0;     // relevo: só na versão 3D (atlas_z.png)

// Os recortes vêm de planos com luz diferente; aqui cada material (camisa, calça, pele, vestido) vai para a cor que tem
// na visão geral (medida em referencia/fase_visao_geral.png). A troca é gradual, para não marcar fronteira.
const rampa = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
function corDaVisaoGeral(d, o, vilao) {
  const r = d[o], v = d[o + 1], a = d[o + 2];
  let gr, gv, ga;
  if (vilao) {                                                   // calça oliva-escura, pele mais fria
    const pele = rampa(r, 88, 132);
    gr = 0.6 + 0.27 * pele; gv = 0.92 + 0.08 * pele; ga = 0.74 + 0.3 * pele;
  } else {
    const calca = rampa(v - r, 6, 30), camisa = rampa(Math.min(r, v * 1.5) - a, 55, 90) * (1 - calca);
    const vestido = rampa(r - v, 75, 105) * rampa(a, 22, 45), pele = 1 - Math.max(calca, camisa, vestido);
    gr = 0.5 * calca + 0.85 * camisa + 0.96 * vestido + 0.92 * pele;
    gv = 0.68 * calca + 0.87 * camisa + vestido + pele;
    ga = 0.76 * calca + 0.5 * camisa + 0.77 * vestido + 1.05 * pele;
  }
  d[o] = r * gr; d[o + 1] = vilao ? Math.min(v * gv, r * gr * 0.88) : v * gv; d[o + 2] = a * ga;
}
// a beirada do recorte traz um pouco da cor do cenário do plano: conta para a forma, quase nada para a cor
function prepararAtlas() {
  const d = atlasData;
  atlasPeso = new Float32Array(atlasW * atlasH);
  for (const id in SP) {
    const s = SP[id], vilao = id.startsWith('vil.');
    const cheio = (i, j) => i >= 0 && j >= 0 && i < s.w && j < s.h && d[((s.y + j) * atlasW + s.x + i) * 4 + 3] > 127;
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
      const k = (s.y + j) * atlasW + s.x + i;
      if (d[k * 4 + 3] < 8) continue;
      corDaVisaoGeral(d, k * 4, vilao);
      atlasPeso[k] = cheio(i - 1, j) && cheio(i + 1, j) && cheio(i, j - 1) && cheio(i, j + 1) ? 1 : 0.06;
    }
  }
}

function carregarAtlas(pronto) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = atlasW = img.width; c.height = atlasH = img.height;
    const cx = c.getContext('2d'); cx.drawImage(img, 0, 0);
    atlasData = cx.getImageData(0, 0, atlasW, atlasH).data;
    prepararAtlas();
    pronto();
  };
  img.src = ATLAS.img;
}

// lista os ids que começam com o prefixo, em ordem
const seq = pref => Object.keys(SP).filter(k => k.startsWith(pref + '.')).sort();
const ANIM = {};
function montarAnimacoes() {
  for (const ator of ['hero', 'vil', 'girl']) {
    ANIM[ator] = {};
    for (const id of Object.keys(SP)) {
      if (!id.startsWith(ator + '.')) continue;
      const nome = id.split('.')[1];
      (ANIM[ator][nome] = ANIM[ator][nome] || []).push(id);
    }
    for (const n in ANIM[ator]) ANIM[ator][n].sort();
  }
  ANIM.duo = { duo: seq('duo') };
}

// área do bloco coberta por cada pixel do atlas, acumulada por bloco: r, g, b com peso, cobertura, soma dos pesos, relevo
const NB = 6;
let blocos = new Float32Array(NB * 64 * 64);
const tiny = document.createElement('canvas');
const tcx = tiny.getContext('2d');
const macio = document.createElement('canvas'), mcx = macio.getContext('2d');

// refaz o mosaico do ator na grade fixa da tela, em `blocos` (o ator que cobre menos de 45% de um bloco não entra nele).
// (xv, yv) = âncora em px do quadro geral; flip espelha; esc = tamanho do ator (no alto da fase o herói aparece menor no
// vídeo); o bloco do mosaico não muda com o tamanho, como na abertura.
function mosaico(id, xv, yv, flip, esc) {
  const s = SP[id]; if (!s || !atlasData) return null;
  const sx = s.x, sy = s.y, w = s.w, h = s.h;
  const PXA = ATLAS.px * (esc || 1);
  const ax = flip ? w - s.ax : s.ax;
  const x0 = xv - ax * PXA, y0 = yv - s.ay * PXA;
  const bx0 = Math.floor(x0 / LX), by0 = Math.floor(y0 / LY);
  const bx1 = Math.ceil((x0 + w * PXA) / LX), by1 = Math.ceil((y0 + h * PXA) / LY);
  const nw = bx1 - bx0, nh = by1 - by0;
  if (blocos.length < nw * nh * NB) blocos = new Float32Array(nw * nh * NB);
  blocos.fill(0, 0, nw * nh * NB);
  for (let j = 0; j < h; j++) {
    const py0 = y0 + j * PXA, py1 = py0 + PXA;
    const r0 = Math.floor(py0 / LY), r1 = Math.floor((py1 - 1e-6) / LY);
    for (let i = 0; i < w; i++) {
      const si = flip ? w - 1 - i : i;
      const o = ((sy + j) * atlasW + sx + si) * 4;
      const a = atlasData[o + 3]; if (a < 8) continue;
      const px0 = x0 + i * PXA, px1 = px0 + PXA;
      const c0 = Math.floor(px0 / LX), c1 = Math.floor((px1 - 1e-6) / LX);
      const aa = a / 255, pc = aa * atlasPeso[o >> 2], R = atlasData[o] * pc, G = atlasData[o + 1] * pc, B = atlasData[o + 2] * pc;
      const z = atlasRelevo ? atlasRelevo[o >> 2] * aa : 0;
      for (let r = r0; r <= r1; r++) {
        const ov_y = Math.min(py1, (r + 1) * LY) - Math.max(py0, r * LY);
        for (let c = c0; c <= c1; c++) {
          const ar = ov_y * (Math.min(px1, (c + 1) * LX) - Math.max(px0, c * LX));
          const k = ((r - by0) * nw + (c - bx0)) * NB;
          blocos[k] += R * ar; blocos[k + 1] += G * ar; blocos[k + 2] += B * ar; blocos[k + 3] += aa * ar; blocos[k + 4] += pc * ar; blocos[k + 5] += z * ar;
        }
      }
    }
  }
  return { bx0, by0, nw, nh };
}
const COBRE = 0.45 * LX * LY;
// desenha o ator no canvas de saída
function desenharAtor(ctx, F, id, xv, yv, flip, alfa, esc) {
  const m = mosaico(id, xv, yv, flip, esc); if (!m) return;
  const { bx0, by0, nw, nh } = m;
  tiny.width = nw; tiny.height = nh;
  const im = tcx.createImageData(nw, nh), d = im.data;
  for (let k = 0; k < nw * nh; k++) {
    if (blocos[k * NB + 3] < COBRE) continue;
    const inv = 1 / blocos[k * NB + 4];
    d[k * 4] = blocos[k * NB] * inv; d[k * 4 + 1] = blocos[k * NB + 1] * inv; d[k * 4 + 2] = blocos[k * NB + 2] * inv; d[k * 4 + 3] = 255;
  }
  tcx.putImageData(im, 0, 0);
  ctx.save();
  if (alfa !== undefined && alfa < 1) ctx.globalAlpha = alfa;
  if (crt) {
    // a mesma maciez do vídeo que o cenário já tem: blocos dobrados sem suavizar e depois ampliados com suavização,
    // então cada bloco continua inteiro no meio e só a passagem para o vizinho amacia
    macio.width = nw * 2 + 2; macio.height = nh * 2 + 2;
    mcx.imageSmoothingEnabled = false; mcx.drawImage(tiny, 1, 1, nw * 2, nh * 2);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(macio, (bx0 - 0.5) * LX * F, (by0 - 0.5) * LY * F, (nw + 1) * LX * F, (nh + 1) * LY * F);
  } else {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, bx0 * LX * F, by0 * LY * F, nw * LX * F, nh * LY * F);
  }
  ctx.restore();
}
