// ===================================================================
// Laço da versão 3D (a lógica anda a 60 passos por segundo, o desenho no ritmo da tela), câmera nas mãos do jogador
// ===================================================================
let last = 0, acc = 0, congelado = false;
// Se a máquina não dá conta, a qualidade desce um degrau por vez: primeiro a suavização das bordas, depois a resolução. Se nem no
// último degrau o ritmo melhorou, o desenho não é o culpado (tela travada em 30 quadros para poupar bateria, por exemplo) e ela volta.
const DEGRAUS = [[4, 1], [2, 1], [0, 1], [0, 0.8], [0, 0.64], [0, 0.5]], ritmo = { soma: 0, n: 0, degrau: 0, inicio: 0, fixo: false };
function qualidade(d) { const r = reduz; ritmo.degrau = d; [amostras, reduz] = DEGRAUS[d]; if (r !== reduz) layout(); else montaQuadro(); }
function medeRitmo(ms) {
  if (ritmo.fixo || ms > 250 || document.hidden) return; ritmo.soma += ms; if (++ritmo.n < 60) return;
  const m = ritmo.soma / ritmo.n; ritmo.soma = ritmo.n = 0; if (m < 25) return;
  if (!ritmo.degrau) ritmo.inicio = m;
  if (ritmo.degrau + 1 < DEGRAUS.length) qualidade(ritmo.degrau + 1); else { ritmo.fixo = true; if (m > ritmo.inicio * 0.9) qualidade(0); }
}
function loop(t) {
  if (!last) last = t; const ms = t - last; last = t; acc += Math.min(100, ms);
  while (acc >= 1000 / 60) { if (!congelado) update(); acc -= 1000 / 60; }
  render(Math.min(0.05, ms / 1000)); if (!congelado) medeRitmo(ms);
  requestAnimationFrame(loop);
}
const bVista = document.getElementById('bVista');
function trocaVista() { visao.perto = !visao.perto; bVista.setAttribute('aria-pressed', String(visao.perto)); }
bVista.addEventListener('click', e => { trocaVista(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat) trocaVista(); });
// Arrastar gira a câmera; dois cliques voltam ao normal. Toque sem arrastar vale o mesmo que no original (começa, pula, tira da pausa),
// por isso ele só chega ao jogo quando o dedo levanta.
const palco = document.getElementById('palco');
palco.addEventListener('pointerdown', e => { if (e.target !== screen) return; e.stopPropagation(); audioOn(); visao.arrasto = { x: e.clientX, y: e.clientY, giro: visao.giro, sobe: visao.sobe, andou: false }; if (screen.setPointerCapture) try { screen.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro simulado */ } }, true);
addEventListener('pointermove', e => {
  const a = visao.arrasto; if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.andou && Math.hypot(dx, dy) < 6) return;
  a.andou = true; const perto = emMontagem() || state === 'title'; visao.giro = clamp(a.giro - dx * 0.004, perto ? -0.4 : -0.75, perto ? 0.4 : 0.75); visao.sobe = clamp(a.sobe + dy * 0.003, -0.12, perto ? 0.25 : 0.6);
});
addEventListener('pointerup', () => { const a = visao.arrasto; visao.arrasto = null; if (!a || a.andou) return; audioOn(); if (paused) pausa(); else pressed.start = true; });
addEventListener('pointercancel', () => { visao.arrasto = null; });
screen.addEventListener('dblclick', () => { visao.giro = visao.sobe = 0; visao.zoom = 1; });
screen.addEventListener('wheel', e => { e.preventDefault(); visao.zoom = clamp(visao.zoom * Math.exp(e.deltaY * 0.001), 0.4, 1.15); }, { passive: false });

function start() {
  try { const s = JSON.parse(localStorage.getItem(CONFIG) || '{}'); crt = s.crt !== false; muted = !!s.muted; creditosOn = !!s.creditos; } catch (e) { /* sem armazenamento */ }
  bCrt.setAttribute('aria-pressed', String(crt)); bSom.setAttribute('aria-pressed', String(!muted)); bCred.setAttribute('aria-pressed', String(creditosOn));
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  montarAnimacoes(); newGame(); layout(); addEventListener('resize', layout);
  // ganchos de teste locais (?dbg=...), os mesmos do original mais a câmera
  if (DBG) window.__jogo = {
    get state() { return state; }, hero: () => hero, villain: () => villain, croc: () => croc, girl: () => girl, ANIM, SP, PLATS, setState, startGame, keys, pressed, telaGL, visao, CAM, layout, zAtor,
    setHero: (x, y) => { hero.x = x; hero.y = y; hero.lifting = false; hero.vy = 0; hero.ground = findLanding(x, y - 1, y + 1); visao.pronta = false; }, FOGO, playFrames: () => playFrames, setPlayFrames: n => { playFrames = n; },
    setVillain: o => Object.assign(villain, o), setGirl: o => Object.assign(girl, o), setPaused: v => { paused = v; }, congelar: v => { congelado = v; }, gameOver: () => startGameOver(), setCaption: c => { caption = c; }, frame: () => frame, stateT: () => stateT,
    fastForward: (n, cego) => { for (let i = 0; i < n; i++) update(); if (!cego) render(); }, montagem, pulaMontagem: () => { while (montagem.item) { montagem.t = 1e9; passoMontagem(); } }, tocar, close, CL, GRADE, gradeDy, ALC, alcapaoFase, VAO, vao,
    setFeitos: o => Object.assign(feitos, o), raio: () => raio, startWin, render, qualidade: () => ({ amostras, reduz }),
  };
  document.getElementById('carga').remove();
  if (new URLSearchParams(location.search).get('dbg') === 'step') { render(); return; }
  requestAnimationFrame(loop);
}
(async () => {
  if (!gl) throw new Error('sem WebGL 2');
  await new Promise(carregarCenario); await new Promise(carregarAtlas); await carregarCenario3d(); await carregarAtores3d(); montarSaida(); start();
})().catch(e => {
  console.error(e); const c = document.getElementById('carga') || document.body.appendChild(document.createElement('div')); c.id = 'carga';
  c.innerHTML = 'Este navegador não conseguiu abrir a versão 3D (precisa de WebGL 2).<br><a href="../index.html">Voltar ao jogo original</a>';
});
