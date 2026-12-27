// Compara a versão 3D com o original: as mesmas cenas nas duas, com sorteio fixo e a câmera 3D parada de frente.
// Mostra a diferença média por canal (0 a 255). Precisa do servidor local (ver LEIA-ME.md) e do Playwright.
// uso: node compara-3d.js [cena,cena] [http://localhost:8123]
const { chromium } = require('playwright');
const [, , quais, base = 'http://localhost:8123'] = process.argv;
const cenas = {
  titulo: 'j.fastForward(120);',
  geral: "ini(); j.setState('intro'); j.tocar([{ tipo: 'geral', a: 107, b: 207 }]); j.fastForward(150);",
  painel: "ini(); j.setState('intro'); j.tocar([{ tipo: 'paineis', a: 208, b: 258 }]); j.fastForward(80);",
  pier: 'ini(); j.fastForward(200);',
  escada: 'ini(); j.setHero(40, 190); j.fastForward(5);',
  luta: 'ini(); j.setHero(50, 137); j.hero().dir = 1; j.hero().inv = 999; j.fastForward(47);',
  teto: 'ini(); j.setFeitos({ jacare: true, alto: true, grade: true }); j.setHero(112, 58); j.setPlayFrames(200); j.fastForward(4);',
  raio: 'ini(); j.setFeitos({ jacare: true, alto: true, grade: true, passou: true }); j.setHero(79, 58); j.keys.left = true; j.fastForward(16); j.keys.left = false;',
  coracao: 'ini(); j.gameOver(); j.fastForward(75);',
  fim: 'ini(); j.startWin(); j.pulaMontagem(); j.fastForward(60);',
};
for (const n of ['maos', 'impacto', 'olhos', 'tenis', 'sorriso', 'olha', 'agua', 'aflicao', 'rosto', 'surpresa', 'rosto2', 'beira', 'cabeca', 'direcao', 'casal']) cenas[n] = `ini(); j.tocar([j.close('${n}')]); j.fastForward(30);`;
const roda = codigo => {                          // no navegador: monta a cena e devolve os pixels, sem os textos
  const j = window.__jogo, ini = () => { const m = j.montagem; m.item = null; m.fila = []; m.fim = null; j.setState('title'); j.startGame(); j.pulaMontagem(); };
  eval(codigo); if (j.visao) { j.visao.neutra = true; j.visao.pronta = false; } j.render();
  const t = j.telaGL || document.getElementById('screen'), c = document.createElement('canvas'); c.width = t.width; c.height = t.height; const x = c.getContext('2d'); x.drawImage(t, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return btoa(s);
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const abre = async cam => {
    const p = await b.newPage({ viewport: { width: 1000, height: 780 } }); p.on('pageerror', e => { console.log(cam, e.message); process.exitCode = 1; });
    await p.addInitScript(() => { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; });
    // os textos saem numa tela própria na versão 3D; para comparar só a imagem, ficam de fora nas duas
    await p.route('**/index.html*', async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: (await x.text()).replace(/^(.*\S)?\s*overlayText\(\);$/m, '$1') }); });
    await p.goto(`${base}/${cam}index.html?dbg=step`); await p.waitForFunction(() => window.__jogo, null, { timeout: 60000 }); await p.waitForTimeout(400); return p;
  };
  const [o, t] = await Promise.all([abre(''), abre('3d/')]);
  for (const n in cenas) {
    if (quais && !quais.split(',').includes(n)) continue;
    const [x, y] = (await Promise.all([o, t].map(p => p.evaluate(roda, cenas[n])))).map(s => Buffer.from(s, 'base64')); let s = 0, k = 0;
    for (let i = 0; i < x.length; i++) if (i % 4 !== 3) { const d = Math.abs(x[i] - y[i]); s += d; if (d > 48) k++; }
    console.log(n.padEnd(10), 'média', (s / x.length * 4 / 3).toFixed(2), ' canais com mais de 48:', (k / x.length * 400 / 3).toFixed(2) + '%');
  }
  await b.close();
})();
