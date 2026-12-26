// ===================================================================
// Atores no 3D: do estado da lógica (os mesmos casos de 75-quadros.js) para a pose, a profundidade e a expressão
// ===================================================================
let HEROI, VILAO, MOCA, JACARE;
const CENAZ = { hero: 7, vil: 0.4, girl: -7 };                      // profundidade atual de cada um
const PERFIL = 62 * RAD;                                          // de lado, mas mostrando o rosto para a câmera
function montarAtores() {
  HEROI = new Ator(A.modelos.hero, 'heroi'); VILAO = new Ator(A.modelos.vil, 'heroi'); MOCA = new Ator(A.modelos.girl, 'moca');
  for (const a of [HEROI, VILAO, MOCA]) cena.add(a.raiz);
  JACARE = montarModelo(A.modelos.croc); JACARE.raiz.position.set(mx(97) + 3.45, NIVEL.rio + 0.1, Z.croc + 0.1); JACARE.ang = 0; cena.add(JACARE.raiz);
}
// em que profundidade o herói anda em cada piso
function fundoDoHeroi(h) {
  if (h.lifting) return 3.3;
  if (h.state === 'trap' || h.state === 'abismo') return -7;
  const id = h.ground && h.ground.id; if (!id) return null;
  if (id === 'rolante') { const t = clamp((165.6 - h.x) / (165.6 - 126.6), 0, 1); return mix(Z.ledge, Z.teto, t); }
  if (id === 'patamar') return mix(3.9, Z.patamar, suave(h.x, 13, 20));
  return { pier: Z.frente, fosso: Z.frente, escadaE: Z.frente, vfloor: Z.vfloor, crocLedge: Z.croc, ledgeR: Z.ledge, roof: Z.teto }[id];
}
const oscila = (f, a, b) => misturar(a, b, 0.5 - 0.5 * Math.cos(f));
function poseHeroi() {
  const h = hero, mov = (keys.left || keys.right) && state === 'play', tq = frame / 60;
  if (h.state === 'burn') return [PO.queima, 22, 'esforco'];
  if (h.state === 'sink') return [oscila(h.walk * 0.9, PO.nada1, PO.nada2), 14, 'esforco'];
  if (h.state === 'trap' || h.state === 'abismo') return [PO.despenca, 20, 'esforco'];
  if (h.state === 'espanto') return [PO.dor0, 12, 'esforco'];
  if (h.state === 'hurt') return [h.hurtT > 12 ? PO.dor0 : PO.dor1, 24, 'esforco'];
  if (h.state === 'punch') return [quadros(h.punchT, [[0, PO.guarda], [3, PO.soco0], [6, PO.soco1], [11, PO.soco1], [18, PO.guarda]]), 45, 'esforco'];
  if (h.state === 'kick') return [quadros(h.kickT, [[0, PO.guarda], [6, PO.chute0], [9, PO.chute1], [15, PO.chute1], [20, PO.chute2], [24, PO.joelho], [30, PO.guarda]]), 45, 'esforco'];
  if (h.lifting) return [oscila(tq * 7, PO.sobe1, PO.sobe2), 12, 'neutro'];
  if (!h.ground) return [h.vy < -1.6 ? PO.pulo : h.vy < 0 ? PO.puloCima : h.vy > 2 ? PO.despenca : PO.cai, 13, 'neutro'];
  const luta = vilaoDeCabeca() && h.ground.id === 'vfloor' && Math.abs(h.x - villain.x) < 40;
  if (h.crouch) {
    if (luta) return [PO.esquiva, 20, 'esforco'];
    return mov ? [oscila(h.walk * 0.62, PO.rasteja1, PO.rasteja2), 14, 'neutro'] : [oscila(tq * 2.4, PO.agacha, PO.agacha2), 18, 'neutro'];
  }
  if (h.landT > 0) return [PO.pousa, 24, 'neutro'];
  if (mov) return [andar(h.walk / 25 % 1), 18, 'neutro'];
  return luta ? [oscila(tq * 5.5, PO.guarda, PO.guarda2), 16, 'neutro'] : [oscila(tq * 2, PO.parado, PO.respira), 9, 'neutro'];
}
function poseVilao() {
  const v = villain, tq = frame / 60;
  if (v.state === 'down') return [v.t < 14 ? PO.tomba : PO.caido, v.t < 14 ? 16 : 12, 'esforco'];
  if (v.state === 'rise') return [quadros(v.t, [[0, PO.caido], [10, PO.senta], [20, PO.ergue], [32, PO.guarda]]), 16, 'bravo'];
  if (v.state === 'hurt') return [v.t > 9 ? PO.dor1 : PO.dor0, 26, 'esforco'];
  if (v.state === 'windup') return [quadros(v.t, [[0, PO.guarda], [16, PO.chute0]]), 18, 'bravo'];
  if (v.state === 'kick') return [v.t < 10 ? PO.chute1 : PO.chute2, 40, 'esforco'];
  if (v.state === 'pwind') return [PO.soco0, 26, 'bravo'];
  if (v.state === 'punch') return [v.t < 8 ? PO.soco1 : PO.soco2, 45, 'esforco'];
  if (v.state === 'walk' || v.state === 'tonto' && Math.abs(v.x - 62) > 0.5) return [misturar(andar(v.walk / 20 % 1), oscila(tq * 5, PO.guarda, PO.guarda2), v.state === 'walk' ? 0.55 : 0), 16, 'bravo'];
  if (v.state === 'tonto') { const q = (frame % 150); return [quadros(q, [[0, PO.guarda], [60, PO.guarda2], [80, PO.soco0], [88, PO.soco1], [100, PO.guarda], [150, PO.guarda]]), 22, 'bravo']; }
  return [oscila(tq * 5, PO.guarda, PO.guarda2), 14, 'bravo'];
}
function poseMoca() {
  const m = girl, tq = frame / 60;
  if (m.estado === 'beira') return raio ? [oscila(tq * 13, PO.beira1, PO.beira2), 16, 'grito'] : [oscila(tq * 2.2, PO.estendeM, PO.beira1), 8, 'neutro'];
  if (m.estado === 'torce') return [oscila(tq * 8, PO.torce1, PO.torce2), 14, 'sorriso'];
  if (m.estado === 'anda') return [andar(m.walk / 19 % 1, 'moca'), 16, 'neutro'];
  return [oscila(tq * 1.1, PO.mParada, PO.mParada2), 6, 'neutro'];
}
function vestir(a, d, x, y, z, [p, r, e]) { a.pos.set(mx(x), my(y), z); a.dir = d; a.giro = d * PERFIL; a.pose(p, r); a.rosto(e); a.olhar[0] = a.olhar[1] = 0; a.fecha = undefined; a.semChao = false; a.semEspelho = false; }
let corteAtores = true;                                           // depois de um corte, os atores entram já na pose
function atoresDoJogo(dt) {
  const zh = fundoDoHeroi(hero), k = corteAtores ? 1 : 1 - Math.exp(-dt * 7); if (zh !== null) CENAZ.hero += (zh - CENAZ.hero) * k;
  vestir(HEROI, hero.dir, hero.x, hero.y, CENAZ.hero, poseHeroi()); vestir(VILAO, villain.dir, villain.x, villain.y, CENAZ.vil, poseVilao()); vestir(MOCA, girl.dir, girl.x, 58, CENAZ.girl, poseMoca());
  if (hero.lifting) HEROI.giro = Math.PI;                         // agarrado à esteira, de costas
  if (MOCA.jeito && girl.estado === 'espera') MOCA.giro *= 0.55;
  const pisca = state === 'play' && (hero.inv > 0 && (hero.inv >> 2) % 2);
  HEROI.raiz.visible = !hero.hidden && !pisca; VILAO.raiz.visible = MOCA.raiz.visible = true;
  if (state === 'play' && hero.state === 'burn' && Math.random() < dt * 60) solta(2, [HEROI.pos.x, HEROI.pos.y + 1 + Math.random() * 4, CENAZ.hero + 0.4], [0, 3, 0], [1, 1, 0.5], { cor: ['#ffb02a', '#ff4a10', '#20181c'], brilho: 1.8, tam: 0.12, g: -3, vida: 0.7, area: 0.5 });
}
// respingos na água quando ele cai nela
let molhou = false;
function vigiaAgua() { const cai = hero.state === 'sink'; if (cai && !molhou) respingo(mx(hero.x), NIVEL.rio, CENAZ.hero, 1); molhou = cai; }
function mexeJacare(dt, t) {
  const k = state === 'play' || state === 'over' ? crocFrame() : [0, 1, 2, 3, 2, 4, 0, 0, 0, 0][Math.floor(t * 1.4) % 10], alvo = [0.02, 0.38, 0.78, 0.5, 0.3][k], o = JACARE.osso;
  JACARE.ang += (alvo - JACARE.ang) * (1 - Math.exp(-dt * 16)); o.focinho.rotation.z = -JACARE.ang; o.mandibula.rotation.z = JACARE.ang * 0.1;
  JACARE.raiz.position.y = NIVEL.rio + 0.14 + Math.sin(t * 1.3) * 0.045; JACARE.raiz.rotation.z = Math.sin(t * 0.9) * 0.008;
  for (let i = 0; i < 5; i++) o['cauda' + i].rotation.y = Math.sin(t * 1.7 - i * 0.7) * 0.09;
}
