// ===================================================================
// Quem aparece em cada instante: escolhe a cena, as luzes e a ordem do desenho
// ===================================================================
let luzSetas = null;
function luzesDoPalco(t) {
  const l = []; if (raio) l.push({ p: [(VAO_X[0] + VAO_X[1]) / 2, TETO + 2.2, ZTETO + 1.5], r: 22, c: V.vezes([0.75, 0.82, 1.3], 26 * cena.clarao) });
  [[55, 0], [76.5, 1], [107, 2]].forEach(([c, i]) => { const k = fogoLuz[i] * (0.82 + 0.18 * Math.sin(t * 13 + i * 2.1) * Math.sin(t * 7.3 + i)); if (k > 0.02) l.push({ p: [colX(c, -1.05), FOSSO3 + 0.55 + 0.35 * fogoLuz[i], -0.75], r: 7.5, c: V.vezes([1, 0.42, 0.1], 5.2 * Math.min(k, 1.4)) }); });
  if (!luzSetas) luzSetas = palco.setas.map(p => { const m = p.total / 2, q = p.trechos.find(q => m <= q.de + q.l), a = m - q.de, c = p.leva(q.p[0] + q.d[0] * a, q.p[1] + q.d[1] * a, 0.75); return { p: c, r: 4.6, c: [0.95, 0.42, 0.22] }; });
  l.push(...luzSetas); for (const c of palco.caixas) l.push({ p: [c.x0 + c.c * 2, c.y - 0.2, c.z + 1.2], r: 5, c: [0.4, 0.03, 0.05] });
  for (const e of estouros) if (e.t < 8) { const q = lugarNoPalco('vfloor', e.x, e.y); l.push({ p: [q[0], q[1], q[2] + 1], r: 7, c: V.vezes([1, 0.5, 0.15], 6 * (1 - e.t / 8)) }); } return l;
}
const estagio = {
  opacos(p) { const t = cena.t; desenhaPalco(p, t); desenhaAtores3d(p); desenhaJacare(p, t); desenhaCoracoes(p, t); desenhaCacos(p); if (p === 'cor') { desenhaNuvens(t); desenhaEstouros(); if (raioCai()) desenhaMalha(raios3[(raio.t >> 2) % 3], null, 'cor', null, 1.6); } },
  ceu(w, h) { desenhaCeu(undefined, undefined, w, h); }, aditivo(h) { desenhaFogo(); desenhaPontos(h); },
};
let quadroAntes = -1;
function render(dt) {
  dt = typeof dt === 'number' ? dt : 1 / 60; cena.dt = dt; cena.t += dt; const it = montagem.item, tipo = it ? it.tipo : '', fim = state === 'win' && !!winData && winData.fimT >= 0, over = state === 'over' && stateT >= 40, olhos = tipo === 'olhos' || !tipo && state === 'title', novo = !visao.pronta;
  cena.clarao = raio && raio.t < 30 ? (raio.t < 8 ? 1 - raio.t * 0.07 : raioCai() ? 0.28 : 0.05) : 0; if (paused && !emMontagem()) cena.dt = 0;
  if (tipo === 'close' && closesPx) { moveCamera(dt); montaClose(); pintaCena({ luz: LUZ_ESTUDIO, raioS: 10, opacos: desenhaClose3d, veu: null }); chaveOlhos = -1; }
  else if (olhos) { moveCamera(dt); montaOlhos(tipo ? montagem.t : stateT); pintaCena({ luz: LUZ_ESTUDIO, raioS: 10, opacos: desenhaOlhos3d }); }
  else if (tipo === 'logo' || fim) { moveCamera(dt); const v = tipo ? quadroVideo() : LOGO.a + 116; pintaCena({ luz: LUZ_ESTUDIO, raioS: 7, opacos: p => desenhaMalha(letreiro3.m, null, p), veu: [0, 0, 0, fim ? 0.72 : 1 - clamp((LOGO.a + 116 - v) / 30, 0.28, 1)] }); }
  else if (over) { passoCoracaoGrande(dt); passoTremor(dt); moveCamera(dt); pintaCena({ luz: LUZ_ESTUDIO, raioS: 8, opacos: desenhaCoracaoGrande }); }
  else {
    passoTremor(dt); passoAtores(dt, novo); passoFogo(cena.dt, cena.t); passoRespingos(cena.dt); passoPontos(cena.dt); moveCamera(dt);
    adiantaFilme(); pintaCena(Object.assign({ luz: LUZ_PALCO, luzes: luzesDoPalco(cena.t), agua: true, raioS: CAM.raio || 10, alvo: CAM.raio > 12 ? [0, 3, -6] : CAM.alvo, veu: state === 'over' ? [0, 0, 0, stateT / 40] : paused && !it ? [0.016, 0.012, 0.04, 0.55] : null }, estagio));
  }
  // por cima, só os textos e o placar
  sc.clearRect(0, 0, screen.width, screen.height); if (state === 'play' && !it && !visao.geral) desenhaPlacar2d(dt); overlayText();
}
