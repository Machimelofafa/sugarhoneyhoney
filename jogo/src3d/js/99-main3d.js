// ===================================================================
// Laço da versão 3D (a lógica anda a 60 passos por segundo, o desenho no ritmo da tela) e a câmera nas mãos do jogador
// ===================================================================
let last = 0, acc = 0, congelado = false;
// Se a máquina não dá conta, a qualidade desce um degrau por vez: suavização, oclusão e reflexo, resolução. Se nem no último degrau o
// ritmo melhorou, o desenho não é o culpado (tela travada em 30 quadros para poupar bateria, por exemplo) e ela volta.
const DEGRAUS = [[4, 1, 2, 2048], [2, 1, 2, 2048], [0, 0.85, 2, 1536], [0, 0.75, 1, 1024], [0, 0.6, 1, 1024], [0, 0.5, 0, 1024]], ritmo = { soma: 0, q: [], degrau: 0, inicio: 0, fixo: false };       // amostras, tamanho, finura, lado da sombra
function qualidade(d) { ritmo.degrau = d; [amostras, reduz, finura, ladoSombra] = DEGRAUS[d]; montaSombra(); layout(); }
function medeRitmo(ms) {
  if (ritmo.fixo || ms > 2000 || document.hidden) return; ritmo.q.push(ms); ritmo.soma += ms; if (ritmo.q.length < 5 || ritmo.q.length < 50 && ritmo.soma < 1600) return;
  const m = ritmo.q.sort((a, b) => a - b)[ritmo.q.length >> 1]; ritmo.soma = 0; ritmo.q = []; if (m < 24) return;       // a mediana: um engasgo solto não conta
  if (!ritmo.degrau) ritmo.inicio = m; const fim = DEGRAUS.length - 1;
  if (ritmo.degrau < fim) qualidade(Math.min(fim, ritmo.degrau + (m > 90 ? 3 : m > 45 ? 2 : 1))); else { ritmo.fixo = true; if (m < 40 && m > ritmo.inicio * 0.9) qualidade(0); }
}
function loop(t) {
  if (!last) last = t; const ms = t - last; last = t; acc += Math.min(100, ms);
  while (acc >= 1000 / 60) { if (!congelado) update(); acc -= 1000 / 60; }
  render(Math.min(0.05, ms / 1000)); if (!congelado) medeRitmo(ms);
  requestAnimationFrame(loop);
}
const bVista = document.getElementById('bVista');
function trocaVista() { visao.geral = !visao.geral; bVista.setAttribute('aria-pressed', String(visao.geral)); }
bVista.addEventListener('click', e => { trocaVista(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat) trocaVista(); });
// Arrastar gira a câmera; dois cliques voltam ao normal. Toque sem arrastar vale o mesmo que no original (começa, pula, tira da pausa),
// por isso ele só chega ao jogo quando o dedo levanta.
document.getElementById('palco').addEventListener('pointerdown', e => { if (e.target !== screen) return; e.stopPropagation(); audioOn(); visao.arrasto = { x: e.clientX, y: e.clientY, giro: visao.giro, sobe: visao.sobe, andou: false }; if (screen.setPointerCapture) try { screen.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro simulado */ } }, true);
addEventListener('pointermove', e => {
  const a = visao.arrasto; if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.andou && Math.hypot(dx, dy) < 6) return;
  a.andou = true; const plano = emMontagem() || state === 'title', m = plano ? 0.7 : 1.15; visao.giro = clamp(a.giro - dx * 0.005, -m, m); visao.sobe = clamp(a.sobe + dy * 0.0035, plano ? -0.3 : -0.12, plano ? 0.4 : 0.95);
});
addEventListener('pointerup', () => { const a = visao.arrasto; visao.arrasto = null; if (!a || a.andou) return; audioOn(); if (paused) pausa(); else pressed.start = true; });
addEventListener('pointercancel', () => { visao.arrasto = null; });
screen.addEventListener('dblclick', () => { visao.giro = visao.sobe = 0; visao.zoom = 1; });
screen.addEventListener('wheel', e => { e.preventDefault(); visao.zoom = clamp(visao.zoom * Math.exp(e.deltaY * 0.001), 0.45, 1.6); }, { passive: false });

function start() {
  try { const s = JSON.parse(localStorage.getItem(CONFIG) || '{}'); crt = s.crt === true; muted = !!s.muted; creditosOn = !!s.creditos; } catch (e) { /* sem armazenamento */ }
  bCrt.setAttribute('aria-pressed', String(crt)); bSom.setAttribute('aria-pressed', String(!muted)); bCred.setAttribute('aria-pressed', String(creditosOn));
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
  montarAnimacoes(); newGame(); layout(); addEventListener('resize', layout);
  // ganchos de teste locais (?dbg=...), os mesmos do original mais a câmera
  if (DBG) window.__jogo = {
    get state() { return state; }, hero: () => hero, villain: () => villain, croc: () => croc, girl: () => girl, ANIM, SP, PLATS, setState, startGame, keys, pressed, telaGL, visao, CAM, layout, ator3, cena, letreiro3, qual: qualidade, luz: LUZ_PALCO, estudio: LUZ_ESTUDIO,
    setHero: (x, y) => { hero.x = x; hero.y = y; hero.lifting = false; hero.vy = 0; hero.ground = findLanding(x, y - 1, y + 1); visao.pronta = false; }, FOGO, playFrames: () => playFrames, setPlayFrames: n => { playFrames = n; },
    setVillain: o => Object.assign(villain, o), setGirl: o => Object.assign(girl, o), setPaused: v => { paused = v; }, congelar: v => { congelado = v; }, gameOver: () => startGameOver(), setCaption: c => { caption = c; }, frame: () => frame, stateT: () => stateT,
    fastForward: (n, cego) => { for (let i = 0; i < n; i++) update(); if (!cego) render(); }, montagem, pulaMontagem: () => { while (montagem.item) { montagem.t = 1e9; passoMontagem(); } }, tocar, close, CL, GRADE, gradeDy, ALC, alcapaoFase, VAO, vao,
    setFeitos: o => Object.assign(feitos, o), raio: () => raio, passo3: dt => { cena.dt = dt; cena.t += dt; passoAtores(dt); moveCamera(dt); passoFogo(dt, cena.t); passoRespingos(dt); passoPontos(dt); }, startWin, render, boneco: { bonecos3, montaPose, desenhaBoneco, pintaCena, MEDIDAS, ESC_POSE, DUETO, ESC_DUETO, espelhaPose, M4, LUZ_PALCO, LUZ_ESTUDIO, juntas, poseDueto, montarCorpos }, qualidade: () => ({ amostras, reduz }),
  };
  document.getElementById('carga').remove();
  if (new URLSearchParams(location.search).get('dbg') === 'step') { render(); return; }
  requestAnimationFrame(loop);
}
(async () => {
  if (!gl) throw new Error('sem WebGL 2');
  pecasImg = await imagem(HD.img); montarMotor(); montarMalhas(); montarVoxels(); montarPalco(); montarAmbiente(); montarNuvens(); montarJacare(); montarCoracoes(); montarCubo(); montarEstouro(); montarCoracaoGrande(); montarLetreiro(); await carregarPlanos(); await montarCorpos(); start();
})().catch(e => {
  console.error(e); const c = document.getElementById('carga') || document.body.appendChild(document.createElement('div')); c.id = 'carga';
  c.innerHTML = 'Este navegador não conseguiu abrir a versão 3D (precisa de WebGL 2).<br><a href="../index.html">Voltar ao jogo original</a>';
});
