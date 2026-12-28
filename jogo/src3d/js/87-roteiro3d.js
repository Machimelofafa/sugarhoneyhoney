// ===================================================================
// O roteiro dos planos feitos com o próprio palco: a apresentação da fase, o salto diante das chamas, o vilão à espera, a moça sozinha,
// as voltas à visão geral e o gesto antes do abraço. Cada um tem a sua linha do tempo, contada nos quadros do vídeo: quem está onde, em que
// pose, com a grade, o alçapão, o jacaré e o fogo em que ponto. Nada disso toca no estado da partida (vale só enquanto se desenha).
// ===================================================================
const DUO_MEIO = 48;                                          // no abraço, o meio do vão fica a tantos pontos do corpo para a esquerda da âncora dos dois
const lugarDuo = () => [(VAO_X[0] + VAO_X[1]) / 2 + DUO_MEIO * PT3, TETO, ZTETO];
const noTempo = (l, v) => { let r = l[0][1]; for (const [a, b] of l) if (v >= a) r = b; return r; };      // l: [[quadro do vídeo, o que passa a valer], ...]
const entre = (l, v) => { if (v <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (v < l[i][0]) return mix(l[i - 1][1], l[i][1], (v - l[i - 1][0]) / (l[i][0] - l[i - 1][0])); return l[l.length - 1][1]; };
const jacareEm = (l, v) => { const k = noTempo(l, v); return { phase: ['down', 'rise', 'up', 'up', 'lower'][k], t: k === 3 ? 10 : 0 }; };
// a dança: em que passo entra cada quadro do vídeo; perto da troca, cada um desliza para onde estará no quadro seguinte (é assim que ela atravessa o vão)
const DUETO = [0, 7, 17, 26, 35, 43, 47, 52, 62];
function poseDuo(f) {
  let i = DUETO.length - 1; while (i && f < DUETO[i]) i--; const desl = {}, j = 2.4;
  for (const c of ['h', 'g']) {
    const q = k => FILME.q[`duo.${k}.${c}`].q, salto = c === 'g', la = (a, b) => (salto && a === 3 ? 5 : j), aqui = q(i); let d = [0, 0];
    if (i + 1 < DUETO.length) { const n = la(i), t = DUETO[i + 1] - f; if (t < n) { const u = suave(1 - t / n, 0, 1) / 2, p = q(i + 1); d = [(p[0] - aqui[0]) * u, salto && i === 3 ? 26 * u * (1 - u) : 0]; } }
    if (i) { const n = la(i - 1), t = f - DUETO[i]; if (t < n) { const u = (1 - suave(t / n, 0, 1)) / 2, p = q(i - 1); d = [(p[0] - aqui[0]) * u, salto && i === 4 ? 26 * u * (1 - u) : 0]; } }
    desl[`duo.${i}.${c}`] = d;
  }
  return { quem: 'duo', filme: [`duo.${i}.h`, `duo.${i}.g`], desl, p: lugarDuo(), dir: 1 };
}
const anda3 = (quem, d, passo) => `${quem}.walk.${((Math.floor(d / passo) % 4) + 4) % 4}`;
function roteiro3() {
  const it = montagem.item, win = state === 'win'; if (!it && !win) return null; const v = it ? it.a + montagem.t * VFPS / 60 : 0, u = it ? montagem.t : 0;
  const treino = (x = villain.x) => ({ quem: 'vil', x, y: 137, dir: -1, pose: 'vil.' + noTempo([[0, 'guard.1'], [14, 'guard.0'], [26, 'kick.1'], [30, 'kick.2'], [42, 'guard.0'], [56, 'guard.1'], [70, 'arma.0']], (v - (it ? it.a : 0)) % 84) });
  if (it && it.tipo === 'paineis') return { atores: [], play: 0 };
  if (it && it.tipo === 'geral') return {
    // o quadro 121 é o de referencia/fase_visao_geral.png: boca do jacaré aberta, alçapão aberto, grade embaixo
    play: 756 + (v - 107) * 2, fogo: (v - 121) * 6 / VFPS + FOGO_121, croc: jacareEm([[0, 1], [112, 2], [124, 3], [134, 2], [143, 4], [148, 0]], v), atores: [
      { quem: 'girl', x: 34, y: 58, dir: 1, pose: 'girl.' + noTempo([[0, 'cheer.1'], [116, 'cheer.0'], [130, 'cheer.2'], [144, 'cheer.0']], v) },
      { quem: 'vil', x: 70, y: 137, dir: -1, pose: 'vil.' + noTempo([[0, 'guard.0'], [113, 'guard.1'], [128, 'kick.1'], [132, 'kick.2'], [143, 'guard.0']], v) },
      { quem: 'hero', x: entre([[107, 140], [120, 137], [146, 137], [160, 134]], v), y: 217, dir: -1, pose: 'hero.' + noTempo([[0, 'walk.0'], [113, 'walk.2'], [128, 'walk.3'], [140, 'walk.1'], [150, 'down.0']], v) }] };
  if (it && it.nome === 'salto') {
    const cai = v < 172, play = cai ? 60 + (v - 161) : 211 + (v - 172) * 0.8, x = cai ? entre([[161, 121], [171, 108]], v) : entre([[172, 64], [207, 61]], v);
    return { play, laje: cai ? 99 : x - 4, jogando: true, atores: [{ quem: 'hero', piso: 'fosso', x, y: cai ? 226 - 26 * (1 - Math.pow((v - 161) / 10.5, 2)) : 226, dir: cai ? -1 : 1, pose: cai ? 'hero.jump.1' : v < 189 ? 'hero.jump.0' : 'hero.fall.0' }] };
  }
  if (it && it.nome === 'chegada') return { play: playFrames + u, jogando: true, atores: [
    { quem: 'vil', x: 70, y: 137, dir: -1, pose: 'vil.' + noTempo([[0, 'punch.0'], [357, 'guard.1'], [368, 'kick.1'], [372, 'kick.2'], [384, 'guard.0'], [398, 'arma.0']], v) },
    { quem: 'hero', piso: 'esteira', x: (LIFT.x0 + LIFT.x1) / 2, y: entre([[353, 176], [404, LIFT.top]], v), dir: 1, pose: 'hero.idle.0' }] };
  if (it && it.nome === 'moca') return { play: playFrames + u, atores: [{ quem: 'girl', x: 30, y: 58, dir: v < 446 ? -1 : 1, pose: 'girl.' + noTempo([[0, 'idle.0'], [432, 'idle.1'], [446, 'idle.2'], [461, 'idle.3']], v) }] };
  if (it && it.nome === 'passeio') { const x = entre([[1369, 53], [1450, 30]], v), para = v >= 1450; return { play: playFrames + u, atores: [{ quem: 'girl', x, y: 58, dir: para && v >= 1462 ? 1 : -1, pose: para ? v < 1462 ? 'girl.idle.1' : 'girl.pose.0' : anda3('girl', 53 - x, 1.6) }] }; }
  if (it && (it.nome === 'conjunto' || it.nome === 'volta')) {      // a fase inteira, com cada um no seu lugar
    const caido = !vilaoDeCabeca() && villain.state !== 'tonto', c = Object.assign({}, croc); for (let n = 0; n < u; n++) if (++c.t >= CROC_FASES[c.phase]) { c.t = 0; c.phase = { down: 'rise', rise: 'up', up: 'lower', lower: 'down' }[c.phase]; }
    return { play: playFrames + u, jogando: true, croc: c, atores: [
      { quem: 'girl', x: 30, y: 58, dir: 1, pose: 'girl.' + ['cheer.0', 'cheer.1', 'cheer.0', 'cheer.2'][Math.floor(u / 18) % 4] },
      caido ? { quem: 'vil', x: villain.x, y: 137, dir: villain.dir, pose: v - it.a < 24 ? 'vil.down.0' : 'vil.hurt.0' } : treino(),
      it.nome === 'volta' ? { quem: 'hero', x: checkpoint.x, y: checkpoint.y, dir: -1, pose: 'hero.walk.3' } : { quem: 'hero', x: hero.x, y: hero.y, dir: 1, pose: 'hero.walk.3' }] };
  }
  if (it && it.nome === 'gesto') {                             // ele chega à beira e se vira para ela; ela o vê do outro lado; os dois se preparam
    const pronto = v >= 1972, p = lugarDuo(), q = FILME.q['duo.0.h'].q, g = FILME.q['duo.0.g'].q, a = entre([[1933, 34], [1958, 6], [1972, 0]], v);
    return { play: playFrames, atores: pronto ? [poseDuo(0)] : [{ quem: 'girl', p: [p[0] + g[0] * PT3, p[1], p[2]], dir: 1, pose: 'girl.' + noTempo([[0, 'edge.0'], [1952, 'idle.3']], v) },
      { quem: 'hero', p: [p[0] + (q[0] + a) * PT3, p[1], p[2]], dir: -1, pose: v < 1958 ? anda3('hero', a, 6) : 'hero.walk.3' }] };
  }
  if (win) return { play: playFrames, atores: [poseDuo(it && it.tipo === 'duo' ? u / DUO_STEP : DUO_FRAMES)] };
  return null;
}
let FOGO_121 = 0;                                             // qual dos 12 passos do fogo do vídeo é o do quadro 121: chamas dos dois lados, a laje no meio
function achaFogo121() { let m = -1e9; for (let k = 0; k < 12; k++) { let s = -Math.abs(LAJE_VIDEO[k] + 3.5 - 77) * 0.3; for (let c = 0; c < 86; c++) { const h = TOPO_CHAMA[k][c] ? FOGO.y - TOPO_CHAMA[k][c] : 0, x = 44 + c; s += x > 66 && x < 98 ? -h / 20 : x < 128 ? h / 40 : 0; } if (s > m) { m = s; FOGO_121 = k; } } }
// quem se desenha agora: o elenco do roteiro ou o da partida
let elenco3 = null;
const elencoAgora = () => elenco3 ? elenco3.atores : atoresEmCena();
function comRoteiro(f) {                                       // desenha com os relógios do roteiro no lugar dos da partida, e devolve estes depois
  elenco3 = roteiro3(); if (!elenco3) { f(); return; } const g = [playFrames, croc]; if (elenco3.play !== undefined) playFrames = elenco3.play; if (elenco3.croc) croc = elenco3.croc;
  try { f(); } finally { [playFrames, croc] = g; colunasT = -1; }
}
