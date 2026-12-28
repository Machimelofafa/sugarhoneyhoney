// ===================================================================
// Passo da lógica (60 por segundo)
// ===================================================================
// "estenda a mão" fica na tela enquanto (e só enquanto) ele alcança a mão dela
function avisoResgate() {
  const da = state === 'play' && podeResgatar(); if (da && !(caption && caption.resgate)) caption = { resgate: true, small: 'estenda a mão', big: toque() ? 'DAR A MÃO' : 'X', t: 0, dur: 1e9 }; else if (!da && caption && caption.resgate) caption = null;
  botaoResgate(!!da && !emMontagem());
}
// na pausa param todos os relógios do jogo, os das poses e os da montagem também
function update() {
  if (paused) { pressed.jump = pressed.punch = pressed.kick = pressed.start = pressed.up = false; return; }
  frame++; stateT++;
  if (emMontagem()) passoMontagem();
  else if (state === 'title') { if (pressed.start || pressed.jump) startGame(); }
  else if (state === 'play') {
    playFrames++;
    if (caption) { caption.t++; if (caption.t > caption.dur) caption = null; }
    for (const p of pendentes) p.t--;
    const prontos = pendentes.filter(p => p.t <= 0); pendentes = pendentes.filter(p => p.t > 0);
    for (const p of prontos) p.f();
    if (!emMontagem()) { updateHero(); updateVillain(); updateCroc(); updateGirl(); updateRaio(); passoCreditos(); }
    updateShards(); avisoResgate();
  } else if (state === 'win') {
    if (winData.fimT >= 0) { winData.fimT++; if (winData.fimT > 40 && (pressed.start || pressed.jump)) { musicaPara(); setState('title'); } }
  } else if (state === 'over') {
    updateShards();
    if (stateT > 200 && (pressed.start || pressed.jump)) setState('title');
  }
  pressed.jump = pressed.punch = pressed.kick = pressed.start = pressed.up = false;
}
