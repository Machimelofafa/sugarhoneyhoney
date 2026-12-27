// ===================================================================
// Gestos: a lógica do jogo diz o que cada ator faz; aqui isso vira uma pose que nunca para nem salta. As poses do vídeo são as
// chaves; entre uma e outra os ossos giram, e a pose na tela persegue a pedida: depressa no golpe, devagar em quem espera.
// ===================================================================
const poses3 = {};
const pose3 = id => poses3[id] || (poses3[id] = montaPose(Object.assign({ e: ESC_POSE[id.split('.')[0]] }, MEDIDAS[id]), id.split('.')[0]));
const PARES = [[BRD, BRE], [AND, ANE], [MAD, MAE], [CXD, CXE], [CND, CNE], [PED, PEE]];
// o outro passo da caminhada: o braço e a perna de lá fazem o que os de cá faziam; tronco e cabeça ficam
function outroPasso(p) { const q = p.q.slice(), m = v => Q4.vezes([0, 1, 0, 0], [v[0], -v[1], -v[2], v[3]]); for (const [a, b] of PARES) { q[a] = m(p.q[b]); q[b] = m(p.q[a]); } return { raiz: p.raiz, q, dedos: [p.dedos[1], p.dedos[0]], v: p.v }; }
const passos3 = {}; function passada3(quem) { if (!passos3[quem]) { const a = pose3(quem + '.walk.00'), b = pose3(quem + '.walk.01'); passos3[quem] = [a, b, outroPasso(a), outroPasso(b)]; } return passos3[quem]; }
// anda por uma roda de poses; f = 1 leva de uma à seguinte. para = fica um pouco em cada uma
function roda3(l, f, para) { const n = l.length, g = ((f % n) + n) % n, i = Math.floor(g), t = g - i; return mixPose(l[i], l[(i + 1) % n], para ? suave(t, para, 1) : t); }
const onda3 = (a, b, f) => mixPose(pose3(a), pose3(b), 0.5 - 0.5 * Math.cos(f));

// cada gesto: [pose, pressa]
function gestoHeroi() {
  const h = hero, [, nome, n] = heroSprite().split('.'), k = Number(n);
  switch (nome) {
    case 'walk': return [roda3(passada3('hero'), h.walk / 6), 20];
    case 'idle': return [onda3('hero.idle.0', 'hero.idle.1', frame / 26), 9];
    case 'guard': return [onda3('hero.guard.0', 'hero.guard.1', frame / 9), 14];
    case 'duck': return [onda3('hero.duck.0', 'hero.duck.1', frame / 12), 20];
    case 'crouch': return [pose3('hero.crouch.0'), 18];
    case 'crawl': return [roda3([pose3('hero.crawl.1'), pose3('hero.crawl.3')], h.walk / 5), 16];
    case 'climb': return [roda3([0, 1, 2, 3].map(i => pose3('hero.climb.' + i)), frame / 15), 12];
    case 'swim': return [roda3([0, 1, 2, 1].map(i => pose3('hero.swim.' + i)), frame / 11), 10];
    case 'punch': return [pose3(k === 2 ? 'hero.punch.2' : 'hero.punch.0'), k === 2 ? 42 : 24];
    case 'kick': return [pose3(k ? 'hero.kick.1' : 'hero.kick.0'), k ? 36 : 26];
    case 'knee': return [pose3('hero.knee.0'), 22];
    case 'hurt': return [pose3('hero.hurt.0'), 26];
    case 'jump': return [pose3('hero.jump.0'), 18];
    case 'fall': return [pose3(k ? 'hero.fall.1' : 'hero.fall.0'), 11];
    default: return [pose3('hero.down.0'), 26];
  }
}
function gestoVilao() {
  const v = villain, guarda = () => onda3('vil.guard.0', 'vil.guard.1', frame / 10), anda = () => roda3([pose3('vil.walk.1'), pose3('vil.walk.0')], v.walk / 5);
  switch (v.state) {
    case 'down': return [pose3(v.t > 12 ? 'vil.down.1' : 'vil.down.0'), 15];
    case 'rise': return [pose3(v.t < 8 ? 'vil.down.1' : v.t < 18 ? 'vil.down.0' : 'vil.levanta'), 11];
    case 'hurt': return [pose3('vil.hurt.0'), 26];
    case 'windup': return [pose3('vil.guard.2'), 17];
    case 'kick': return [pose3('vil.kick.0'), 34];
    case 'pwind': return [pose3('vil.arma'), 17];
    case 'punch': return [pose3('vil.punch.0'), 38];
    case 'walk': return [anda(), 16];
    case 'tonto': return [mixPose(Math.abs(v.x - 62) > 0.5 ? anda() : guarda(), pose3('vil.hurt.0'), 0.36 + 0.16 * Math.sin(frame / 17)), 8];
    default: return [guarda(), 11];
  }
}
function gestoMoca() {
  const m = girl, r = (l, f, para) => roda3(l.map(i => pose3('girl.' + i)), f, para);
  if (m.estado === 'beira') return raio ? [onda3('girl.fright.00', 'girl.fright.01', frame / 5), 16] : [r(['edge.00', 'edge.02', 'edge.00', 'edge.04'], frame / 24), 10];
  if (m.estado === 'torce') { const f = frame / 11, p = r(['cheer.00', 'cheer.03', 'cheer.05', 'cheer.03', 'cheer.02', 'cheer.03'], f); p.v = 3.4 * Math.abs(Math.sin(f * Math.PI)); return [p, 16]; }
  if (m.estado === 'anda') return [roda3(passada3('girl'), m.walk / 3.4), 16];
  return [r(['idle.a', 'idle.b', 'idle.a', 'idle.c'], frame / 80, 0.55), 7];
}

// ---------- a dança: os dois saem do mesmo quadro ----------
let dueto3 = null;
function poseDueto(f) {
  if (!dueto3) {
    dueto3 = DUETO.map(d => ({ k: d.k, h: montaPose(Object.assign({ e: ESC_DUETO, o: d.o }, d.h), 'hero'), g: montaPose(Object.assign({ e: ESC_DUETO, o: d.o }, d.g), 'girl') }));
    // o vídeo é raso e as medidas, soltas: de mãos dadas, o herói chega o que faltar para as mãos se encontrarem
    const falta = d => juntas(d.g, 'girl')[MAE][0] + 7.5 - juntas(d.h, 'hero')[MAD][0], de = k => dueto3.find(d => d.k === k), f19 = falta(de(19)); for (const d of dueto3) { const s = d.k <= 19 ? f19 : d.k < 31 ? falta(d) : 0; d.h.raiz = V.soma(d.h.raiz, [s, 0, 0]); }
  }
  let i = 0; while (i < dueto3.length - 2 && f > dueto3[i + 1].k) i++; const a = dueto3[i], b = dueto3[i + 1], t = clamp((f - a.k) / (b.k - a.k), 0, 1); return { hero: mixPose(a.h, b.h, t), girl: mixPose(a.g, b.g, t) };
}

// ---------- um passo da animação de um ator ----------
const PT3 = 1.06 * PXA / 100;                                // um ponto do corpo, no palco
function persegue(e, quem, alvo, pressa, dt, ja) {
  const b = e.bonecos || (e.bonecos = {}), a = b[quem] || (b[quem] = { P: null, bal: [0, 0, 0], v: [0, 0, 0], onde: null, olho: 1 + Math.random() * 2 }), corta = ja || !a.P;
  a.P = corta ? alvo : mixPose(a.P, alvo, 1 - Math.exp(-dt * pressa)); a.J = juntas(a.P, quem); a.olho -= dt; if (a.olho < 0) a.olho = 1.6 + Math.random() * 3.4;
  if (quem !== 'girl') return a;
  // a saia fica para trás quando ela anda, passa do ponto e volta
  const p = V.soma(V.vezes(e.p, 1 / PT3), a.J[BACIA]); if (corta || !a.onde || dt <= 0) { a.bal = [0, 0, 0]; a.v = [0, 0, 0]; }
  else for (let k = 0; k < 3; k++) { const puxa = clamp(-(p[k] - a.onde[k]) / dt * 0.075, -6, 6) * (k === 1 ? 0.5 : 1); a.v[k] += ((puxa - a.bal[k]) * 130 - a.v[k] * 9) * Math.min(dt, 0.03); a.bal[k] = clamp(a.bal[k] + a.v[k] * Math.min(dt, 0.03), -7, 7); }
  a.onde = p; return a;
}
function passoGesto(e, quem, dt, ja) {
  if (quem === 'duo') { const it = montagem.item, f = it && it.tipo === 'duo' ? montagem.t / DUO_STEP : DUO_FRAMES - 1, d = poseDueto(f), vira = winData.side < 0; for (const q of ['hero', 'girl']) persegue(e, q, vira ? espelhaPose(d[q]) : d[q], 24, dt, ja); const x = e.p[0] + (e.bonecos.hero.J[PEITO][0] + e.bonecos.girl.J[PEITO][0]) / 2 * PT3; e.meio = ja || e.meio === undefined ? x : mix(e.meio, x, 1 - Math.exp(-dt * 5)); return; }      // meio: a câmera acompanha o casal
  const [p, k] = quem === 'hero' ? gestoHeroi() : quem === 'vil' ? gestoVilao() : gestoMoca(), dir = (quem === 'hero' ? hero : quem === 'vil' ? villain : girl).dir; persegue(e, quem, dir < 0 ? espelhaPose(p) : p, k, dt, ja);
}
