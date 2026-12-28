// Conferência dos estados que o percurso não cobre. Cola no console da página aberta com ?dbg=step (2D ou 3D). Devolve uma linha por caso;
// "FALHA" no começo da linha é defeito. Casos: vitória sem pular as montagens, alçapão com perda de vida, derrota e recomeço, pausa,
// apresentação sempre igual, câmera do jogador guardada nos planos, créditos na segunda partida.
(async (casos) => {
  const j = window.__jogo, em3d = !!j.visao, log = [], h = () => j.hero(); j.congelar(true);
  const diz = (ok, nome, ...a) => log.push((ok ? 'ok     ' : 'FALHA  ') + nome + ': ' + a.join(' '));
  const passo = n => { if (em3d) { for (let i = 0; i < n; i++) { j.fastForward(1, true); if (i % 6 === 0) j.passo3(0.1); } } else j.fastForward(n); };
  const solta = () => { for (const k of ['left', 'right', 'up', 'down']) j.keys[k] = false; }, pronto = () => { j.setPaused(false); solta(); j.startGame(); j.pulaMontagem(); j.setCaption(null); };
  const T = {
    vitoria() {                                                 // o resgate com os planos inteiros, até o letreiro
      pronto(); j.setGirl({ x: 30, estado: 'beira' }); j.setVillain({ hp: 0 }); j.vao.abre = 1; j.vao.aberto = true; j.startWin(); const vi = []; let n = 0;
      while (j.montagem.item && n++ < 3000) { const it = j.montagem.item, c = it.tipo + (it.nome ? ' ' + it.nome : ''); if (vi[vi.length - 1] !== c) vi.push(c); passo(1); }
      diz(j.state === 'win' && !j.montagem.item && h().hp === 4, 'vitória sem pular', vi.join(' → '), '·', n, 'passos,', h().hp, 'vidas');
    },
    alcapao() {
      pronto(); j.setVillain({ hp: 0, state: 'down', t: 999 }); let n = 0; while (j.alcapaoFase() !== 'aberto' && n++ < 1500) passo(1); const hp = h().hp; j.setHero((j.ALC.x0 + j.ALC.x1) / 2, 58); const vi = new Set(); n = 0;
      while (n++ < 1500) { passo(1); vi.add(h().state); if (h().hp < hp && h().state === 'normal' && h().ground && !j.montagem.item) break; }
      diz(h().hp === hp - 1 && h().state === 'normal' && !!h().ground, 'queda no alçapão', [...vi].join(' → '), '·', hp, '→', h().hp, 'vidas, volta em', h().ground && h().ground.id);
    },
    derrota() {
      pronto(); h().hp = 1; j.setVillain({ hp: 0, state: 'down', t: 999 }); let n = 0; while (j.alcapaoFase() !== 'aberto' && n++ < 1500) passo(1); j.setHero((j.ALC.x0 + j.ALC.x1) / 2, 58); n = 0; while (j.state !== 'over' && n++ < 2000) passo(1); const fim = j.state; passo(200);
      j.startGame(); const abre = !!j.montagem.item; j.pulaMontagem(); const v = j.villain(); diz(fim === 'over' && abre && j.state === 'play' && h().hp === 4 && v.hp === 4 && !j.vao.aberto, 'derrota e recomeço', fim, '→', j.state, '·', h().hp, 'e', v.hp, 'vidas, vão', j.vao.aberto ? 'aberto' : 'fechado');
    },
    pausa() {
      pronto(); passo(70); const foto = () => JSON.stringify([h().x, h().y, j.villain().x, j.villain().t, j.croc().t, j.playFrames(), j.frame(), em3d && j.cena.t, em3d && j.ator3.hero && [j.ator3.hero.p, j.ator3.hero.filme], j.montagem.t]); const a = foto(); j.setPaused(true);
      for (let i = 0; i < 90; i++) { j.fastForward(1, true); if (em3d && i % 30 === 0) j.render(0.05); } const b = foto(); j.setPaused(false); passo(30); const c = foto(); diz(a === b && b !== c, 'pausa', a === b ? 'nada anda em 90 passos' : a + ' ≠ ' + b, b !== c ? 'e volta a andar' : 'e NÃO volta');
      j.startGame(); passo(50); const t = j.montagem.t; j.setPaused(true); for (let i = 0; i < 60; i++) j.fastForward(1, true); const t2 = j.montagem.t; j.setPaused(false); j.pulaMontagem(); diz(t === t2, 'pausa na montagem', t, '=', t2);
    },
    apresentacao() {                                            // o mesmo quadro da abertura depois de esperar tempos diferentes no título
      if (!em3d) return; const r = [], olha = () => JSON.stringify(j.roteiro3(), (k, v) => typeof v === 'number' ? +v.toFixed(3) : v);
      for (const espera of [3, 137, 411]) { j.setPaused(false); j.setState('title'); passo(espera); j.startGame(); let n = 0; while (j.montagem.item && !(j.montagem.item.tipo === 'geral' && j.montagem.t >= 28) && n++ < 900) passo(1); r.push(olha()); j.pulaMontagem(); }
      diz(r[0] === r[1] && r[1] === r[2], 'apresentação igual', r[0] === r[1] && r[1] === r[2] ? r[0].slice(0, 120) + '…' : r.join(' | '));
    },
    camera() {
      if (!em3d) return; const V = j.visao; for (const z of [0.45, 1.6]) {
        pronto(); passo(12); V.zoom = z; V.giro = 0.7; V.sobe = 0.3; j.passo3(0.05); const antes = [V.zoom, V.giro, V.sobe]; j.tocar([j.close('sorriso')]); j.passo3(0.05); const no = [V.zoom, V.giro, V.sobe]; V.zoom = z; V.giro = 1; j.passo3(0.05); const lim = [V.zoom, V.giro]; j.pulaMontagem(); j.passo3(0.05); const fim = [V.zoom, V.giro, V.sobe];
        diz(no.join() === '1,0,0' && lim[0] >= 0.8 && lim[0] <= 1 && lim[1] <= 0.34 && fim.join() === antes.join(), 'câmera com zoom ' + z, 'no plano', no.join(), '· limite', lim.join(), '· na volta', fim.join());
      } V.zoom = 1; V.giro = V.sobe = 0;
    },
    creditos() {
      if (!j.cred) return; pronto(); passo(900); const a = [j.cred.i, j.cred.visto.size]; j.startGame(); const b = [j.cred.i, j.cred.visto.size, j.cred.espera]; j.pulaMontagem(); diz(b.join() === '0,0,220', 'créditos na segunda partida', a.join(), '→', b.join());
    },
  };
  for (const n of casos || Object.keys(T)) try { T[n](); } catch (e) { diz(false, n, e.message); }
  solta(); return log;
})(window.__casos)
