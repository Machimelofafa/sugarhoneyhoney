// Contornos do letreiro final ("despedida de solteiro") para virar relevo no jogo: node logo.mjs fonte.woff
// Fonte usada: Archivo Black (SIL Open Font License 1.1, The Archivo Black Project Authors). Só os contornos destas letras vão para o jogo.
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';
const b = readFileSync(process.argv[2]), f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), N = 7;
const linha = (txt, x, y, tam, junto) => { const o = []; for (const ch of txt) { const g = f.charToGlyph(ch), cs = []; let c = null, p = [0, 0];
  const pt = (X, Y) => { c.push(+X.toFixed(3), +(-Y).toFixed(3)); p = [X, Y]; };
  for (const q of g.getPath(x, -y, tam).commands) {
    if (q.type === 'M') { c = []; cs.push(c); pt(q.x, q.y); } else if (q.type === 'L') pt(q.x, q.y);
    else if (q.type === 'Q') { const a = p; for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; pt(u * u * a[0] + 2 * u * t * q.x1 + t * t * q.x, u * u * a[1] + 2 * u * t * q.y1 + t * t * q.y); } }
    else if (q.type === 'C') { const a = p; for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; pt(u ** 3 * a[0] + 3 * u * u * t * q.x1 + 3 * u * t * t * q.x2 + t ** 3 * q.x, u ** 3 * a[1] + 3 * u * u * t * q.y1 + 3 * u * t * t * q.y2 + t ** 3 * q.y); } } }
  if (cs.length) o.push({ ch, c: cs }); x += g.advanceWidth / f.unitsPerEm * tam * junto; } return { o, x }; };
const d1 = linha('despe', 0, 1.02, 1.5, 0.93), d2 = linha('dida', 0.28, 0, 1.5, 0.93), d3 = linha('DE SOLTEIRO', 0.1, -0.52, 0.5, 0.98);
writeFileSync(new URL('../../atlas/modelos3d/logo.json', import.meta.url), JSON.stringify({ linhas: [d1.o, d2.o, d3.o], larg: [d1.x, d2.x, d3.x] }));
console.log(d1.x, d2.x, d3.x);
