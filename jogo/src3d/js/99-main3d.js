// ===================================================================
// Montagem da versão 3D e laço principal (a lógica anda a 60 passos por segundo, o desenho no ritmo da tela)
// ===================================================================
let last = 0, acc = 0, congelado = false;
const render = () => render3d(1 / 60);
// se a máquina não dá conta, a resolução cai aos poucos (e as sombras saem por último)
const ritmo = { soma: 0, n: 0 };
function medeRitmo(ms) {
  if (ms > 250 || document.hidden) return; ritmo.soma += ms; if (++ritmo.n < 50) return; const m = ritmo.soma / ritmo.n; ritmo.soma = ritmo.n = 0;
  if (m > 24 && escala3 > 0.5) { escala3 = Math.max(0.5, escala3 * 0.84); layout(); } else if (m > 30 && REN.shadowMap.enabled) { REN.shadowMap.enabled = false; LUZ.sol.castShadow = false; cena.traverse(o => { if (o.material) for (const q of [].concat(o.material)) q.needsUpdate = true; }); }
}
function loop(t) {
  if (!last) last = t; const ms = t - last; last = t; acc += Math.min(100, ms);
  while (acc >= 1000 / 60) { if (!congelado) update(); acc -= 1000 / 60; }
  if (!congelado) { render3d(Math.min(0.05, ms / 1000)); medeRitmo(ms); }
  requestAnimationFrame(loop);
}
const bVista = document.getElementById('bVista');
function trocaVista() { visao.geral = !visao.geral; bVista.setAttribute('aria-pressed', String(visao.geral)); }
bVista.addEventListener('click', e => { trocaVista(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat) trocaVista(); });
// arrastar gira a câmera em volta da cena; a roda aproxima; dois cliques voltam ao normal
screen.addEventListener('pointerdown', e => { visao.arrasto = [e.clientX, e.clientY, visao.giro, visao.sobe]; });
addEventListener('pointermove', e => { const a = visao.arrasto; if (!a) return; visao.giro = clamp(a[2] - (e.clientX - a[0]) * 0.004, -0.75, 0.75); visao.sobe = clamp(a[3] + (e.clientY - a[1]) * 0.003, -0.12, 0.6); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { visao.arrasto = null; });
screen.addEventListener('dblclick', () => { visao.giro = visao.sobe = 0; visao.zoom = 1; });
screen.addEventListener('wheel', e => { e.preventDefault(); visao.zoom = clamp(visao.zoom * Math.exp(e.deltaY * 0.001), 0.55, 1.8); }, { passive: false });

async function comecar() {
  const aviso = document.getElementById('carga'), diz = async s => { aviso.textContent = s; await new Promise(r => setTimeout(r, 20)); };
  try { const s = JSON.parse(localStorage.getItem(CONFIG) || '{}'); crt = !!s.crt; muted = !!s.muted; creditosOn = !!s.creditos; } catch (e) { /* sem armazenamento */ }
  bCrt.setAttribute('aria-pressed', String(crt)); bSom.setAttribute('aria-pressed', String(!muted)); bCred.setAttribute('aria-pressed', String(creditosOn));
  if (TOQUE) document.body.classList.add('touch');
  await T3.MeshoptDecoder.ready; newGame();
  await diz('erguendo o cenário'); montarCeu(); montarLuzes(TOQUE ? 1024 : 2048); montarCenario();
  await diz('enchendo o rio'); montarAgua(); montarFogo(); montarParticulas(); montarRaio(); montarCacos();
  await diz('chamando os atores'); montarAtores(); montarCenas(); montarFim(); montarLogo();
  A.modelos = null; layout(); addEventListener('resize', layout);
  await diz('acendendo as luzes'); render3d(1 / 60); aviso.remove();
  if (DBG) window.__jogo = {
    get state() { return state; }, hero: () => hero, villain: () => villain, croc: () => croc, girl: () => girl, PLATS, setState, startGame, keys, pressed, visao, CAM, REN, cena, HEROI, MOCA, VILAO, JACARE, layout, CENAZ, PO, IDX, mais, bota, T3, Pose, roda, mira, cabecaDe, EXPR, misturarRosto, PLANOS,
    setHero: (x, y) => { hero.x = x; hero.y = y; hero.lifting = false; hero.vy = 0; hero.ground = findLanding(x, y - 1, y + 1); corteAtores = true; visao.pronta = false; }, FOGO, playFrames: () => playFrames, setPlayFrames: n => { playFrames = n; }, setVillain: o => Object.assign(villain, o), setGirl: o => Object.assign(girl, o), setPaused: v => { paused = v; }, congelar: v => { congelado = v; }, gameOver: () => startGameOver(), setCaption: c => { caption = c; }, frame: () => frame, stateT: () => stateT,
    fastForward: n => { for (let i = 0; i < n; i++) update(); }, anda: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { update(); render3d(dt); } }, montagem, pulaMontagem: () => { while (montagem.item) { montagem.t = 1e9; passoMontagem(); } }, tocar, close, CL, GRADE, gradeDy, ALC, alcapaoFase, VAO, vao, setFeitos: o => Object.assign(feitos, o), raio: () => raio, startWin, render, iniciaRaio, duracaoPlano,
  };
  if (PARAM.get('dbg') === 'step') { congelado = true; return; }
  requestAnimationFrame(loop);
}
comecar().catch(e => { console.error(e); const c = document.getElementById('carga') || document.body.appendChild(document.createElement('div')); c.id = 'carga'; c.innerHTML = 'Este navegador não conseguiu abrir a versão 3D (precisa de WebGL 2).<br><a href="../index.html">Voltar ao jogo original</a>'; });
