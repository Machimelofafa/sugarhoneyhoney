// ===================================================================
// Câmera do jogo e os planos da montagem, encenados com os próprios atores (os enquadramentos seguem os do vídeo)
// ===================================================================
const CAM = new T3.PerspectiveCamera(30, 4 / 3, 0.25, 260);
const visao = { giro: 0, sobe: 0, zoom: 1, geral: false, pos: V3(0, 0, 0), alvo: V3(0, 0, 0), pronta: false, dist: 26, treme: 0, arrasto: null };
const cenaFim = new T3.Scene(), cenaLogo = new T3.Scene(), pivo = V3(0, 0, 0), paraC = V3(0, 0, 0);
function mira(pos, alvo, fov, rolo = 0) { CAM.position.copy(pos); CAM.up.set(Math.sin(rolo), Math.cos(rolo), 0); CAM.lookAt(alvo); if (CAM.fov !== fov) { CAM.fov = fov; } CAM.updateProjectionMatrix(); CAM.updateMatrixWorld(true); }
const alturaDe = (larg, alt) => Math.max(alt, larg / CAM.aspect);         // o que precisa caber na vertical, contando a largura
const distPara = (alt, fov) => alt / 2 / Math.tan(fov / 2 * RAD);
function cameraGeral(t, perto = 1, sobe = 0) {
  const fov = 30, d = distPara(alturaDe(33, 25.6), fov) * perto, a = Math.sin(t * 0.16) * 0.16 + visao.giro, e = 0.05 + visao.sobe;
  mira(V3(Math.sin(a) * Math.cos(e) * d, 11.6 + sobe + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d), V3(0, 11.7 + sobe, 0), fov);
}
function cameraJogo(dt) {
  if (visao.geral) { cameraGeral(0); visao.pronta = false; return; }
  const h = hero, fov = 30, luta = vilaoDeCabeca() && h.y > 115 && h.y < 145 && h.x < 97, alt = alturaDe(15.5, luta ? 11.8 : 13.6) * visao.zoom, d = distPara(alt, fov), k = visao.pronta ? 1 - Math.exp(-dt * 3.6) : 1, ky = visao.pronta ? 1 - Math.exp(-dt * (h.vy > 2 ? 7 : 3)) : 1;
  const xh = mx(h.x), xa = luta ? mix(xh, mx(villain.x), 0.45) : xh + h.dir * 1.5; pivo.set(clamp(xa, mx(14), mx(156)), my(h.y) + 3.2, CENAZ.hero);
  visao.alvo.x += (pivo.x - visao.alvo.x) * k; visao.alvo.y += (pivo.y - visao.alvo.y) * ky; visao.alvo.z += (pivo.z - visao.alvo.z) * k; visao.dist += (d - visao.dist) * k; visao.pronta = true;
  const a = visao.giro + clamp(-visao.alvo.x * 0.008, -0.12, 0.12), e = 0.13 + visao.sobe;
  visao.pos.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(visao.dist).add(visao.alvo);
  visao.treme = Math.max(0, visao.treme - dt * 2.2); const s = visao.treme * visao.treme * 0.5; if (s) { visao.pos.x += (Math.random() - 0.5) * s; visao.pos.y += (Math.random() - 0.5) * s; }
  mira(visao.pos, visao.alvo, fov);
}
// ---------- planos fechados ----------
const cabecaDe = a => a.osso.cabeca.localToWorld(V3(0, 0.085, 0.01));
// câmera em volta de um ponto: az 0 = de frente (olhando para o fundo), el = altura, alt = altura do quadro em unidades
function roda(c, az, el, alt, fov, dx = 0, dy = 0, rolo = 0) {
  const d = distPara(alturaDe(alt * 1.15, alt), fov), dir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), lado = V3(Math.cos(az), 0, -Math.sin(az)), al = c.clone().addScaledVector(lado, dx); al.y += dy; mira(al.clone().addScaledVector(dir, d), al, fov, rolo);
}
function bota(a, x, y, z, giro, pose, expr, o = {}) { a.raiz.visible = true; a.dir = o.dir || 1; a.semEspelho = true; a.pos.set(x, y, z); a.giro = giro; a.pose(pose, o.r || 9); a.rosto(expr); a.fecha = o.fecha; a.olhar[0] = o.olhar ? o.olhar[0] : 0; a.olhar[1] = o.olhar ? o.olhar[1] : 0; a.semChao = !!o.solto; }
const painelX = mx(61.8), painelY = my(13), mais = (p, o) => { const v = p.slice(); for (const k in o) v[IDX[k]] += o[k]; return v; };
let paredao = null, fundoVermelho = null, cartaoEstouro = null, coracaoGrande = null;
function montarCenas() {
  fundoVermelho = new T3.Mesh(new T3.PlaneGeometry(40, 24), chapado('#c4060e')); fundoVermelho.visible = false; cena.add(fundoVermelho);
  // parede roxa com vigas pretas, o fundo dos closes dele
  paredao = new T3.Group(); paredao.visible = false; paredao.add(new T3.Mesh(new T3.PlaneGeometry(9, 7), chapado('#1d0736'))); cena.add(paredao);
  const rnd = sorteio(77), tira = (x, l, cor, y0, y1, z) => { const a = [], b = []; for (let i = 0; i <= 12; i++) { const y = mix(y0, y1, i / 12), d = Math.round(rnd() * 3) * 0.028; a.push([x - l / 2 + d, y]); b.unshift([x + l / 2 + d, y]); } const s = new T3.Shape(); [...a, ...b].forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const m = new T3.Mesh(new T3.ShapeGeometry(s), chapado(cor)); m.position.z = z; paredao.add(m); };
  for (const [x, l] of [[-2.3, 0.3], [-1.62, 0.12], [-1.0, 0.36], [-0.42, 0.11], [0.32, 0.26], [0.78, 0.1], [1.3, 0.34], [2.1, 0.2]]) tira(x, l, '#05020a', -3.4, 3.4, 0.02);
  cartaoEstouro = novoEstouro(); cena.add(cartaoEstouro);
  coracaoGrande = new T3.Mesh(geoCoracao, matCoracao); coracaoGrande.visible = false; cena.add(coracaoGrande);
}
const PISO = 58;
// ---------- ferramentas dos planos: tudo por quadro-chave (u = 0..1 do plano), medido nos quadros do vídeo ----------
const chave = (u, ks) => { if (u <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (u <= ks[i][0]) return mix(ks[i - 1][1], ks[i][1], suave(u, ks[i - 1][0], ks[i][0])); return ks[ks.length - 1][1]; };
const chaveRosto = (u, ks) => { if (u <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (u <= ks[i][0]) return misturarRosto(ks[i - 1][1], ks[i][1], suave(u, ks[i - 1][0], ks[i][0])); return ks[ks.length - 1][1]; };
const bracos = (b, a, o) => Pose({ bE: b, bD: b, aE: a, aD: a }, o);
// põe o ator de modo que, de pé e reto, o centro da cabeça caia em (x, y, z); a pose desloca a partir daí
const ALTCAB = { MOCA: 4.95, HEROI: 5.3 };
function naCabeca(quem, x, y, z, giro, pose, expr, o) { const a = quem === 'MOCA' ? MOCA : HEROI; bota(a, x, y - ALTCAB[quem], z, giro, pose, expr, { solto: true, r: 14, ...o }); }
// câmera parada de frente para (x, y, z): larg = largura do quadro nessa profundidade
function parada(x, y, z, larg, fov, rolo = 0) { mira(V3(x, y, z + distPara(alturaDe(larg, larg * 0.75), fov)), V3(x, y, z), fov, rolo); }
// fundo dos planos dela, como no vídeo: céu liso e uma fileira de nuvens com o topo em y, sem o mar
function parede(x, y, z) { paredao.visible = true; paredao.position.set(x, y, z); }
function banco(y) { for (const g of COISAS.banco) { g.visible = true; g.position.y = y - 1.7; } for (const m of COISAS.agua) m.visible = false; }
const olhosDe = a => a.osso.olhoE.getWorldPosition(V3(0, 0, 0)).add(a.osso.olhoD.getWorldPosition(V3(0, 0, 0))).multiplyScalar(0.5);
// cada plano: em(u, s) põe os atores (u = 0..1 do plano, s = segundos) e cam(u, s) enquadra
const PLANOS = {
  // ela sobe de cabeça baixa, com os dedos diante da boca, descobre o rosto, sorri, gargalha e joga a cabeça
  maos: {
    em(u, s) {
      const y = chave(u, [[0, -0.6], [0.15, -0.22], [0.3, 0.0], [0.45, 0.04]]), p = bracos([36, -12, 30], 136, { bE: [38, -8, 28], dE: 0.05, dD: 0.05, mE: -14, mD: -14, n: [chave(u, [[0.12, 12], [0.3, 0], [0.72, 0], [0.86, -8], [1, -12]]), 0, chave(u, [[0.85, 0], [1, -8]])], c: [chave(u, [[0.12, 24], [0.28, 6], [0.45, 0], [0.7, -4], [0.86, -13], [1, -16]]), chave(u, [[0.3, 6], [0.6, 0], [1, 8]]), chave(u, [[0.6, 4], [0.84, 2], [1, -16]])] });
      naCabeca('MOCA', painelX + 0.03 + chave(u, [[0.4, 0], [0.85, 0.06], [1, 0.1]]), painelY - 2.27 + y, -4, 0.6, p, chaveRosto(u, [[0.3, 'neutro'], [0.43, 'entre'], [0.57, 'sorriso'], [0.7, 'gargalhada'], [0.86, { ...EXPR.gargalhada, mand: 0.95, sobC: 0.9 }], [1, { ...EXPR.riso, mand: 0.8 }]]), { fecha: chave(u, [[0.14, 0.8], [0.28, 0], [0.88, 0], [0.97, 1]]), olhar: [6, 5] });
    },
    cam(u) { parada(painelX + 0.27, painelY - 2.29, -4, 1.26, 38); banco(painelY - 4.6); },
  },
  // de costas, a pancada, a cabeça tomba de lado com o rosto para a câmera e volta quase desmaiada
  impacto: {
    em(u, s) {
      const q = suave(u, 0.17, 0.27), f = suave(u, 0.72, 0.79), p = misturar(misturar(Pose({ p: [6, 0, 0], c: [4, 0, 0] }), Pose({ p: [-4, 0, 13], n: [-4, 0, 23], c: [-14, 0, 31], bE: [30, 40, 0], bD: [20, 44, 0], oE: 14 }), q), Pose({ p: [2, 0, 6], n: [-4, 0, 14], c: [-16, 0, 17], bE: [20, 30, 0], bD: [14, 34, 0], oE: 10 }), f);
      naCabeca('HEROI', mx(60) + mix(0.12, mix(0.26, 0.33, f), q), my(137) + 6.9 + mix(0.12, mix(0.16, 0.2, f), q), Z.vfloor, mix(1.72, mix(0.12, 0.84, f), q), p, u < 0.18 ? 'neutro' : chaveRosto(u, [[0.3, EXPR.dor], [0.7, { ...EXPR.dor, mand: 0.2, sobB: 0.3 }], [0.85, { ...EXPR.entre, fecS: 0.8 }]]), { r: 40, fecha: u < 0.18 ? 0.2 : f > 0.5 ? 0.72 : 1 });
      cartaoEstouro.visible = u > 0.17 && u < 0.36; cartaoEstouro.position.set(mx(60) + mix(0.16, 0.42, q), my(137) + 6.9 + mix(0.1, 0.36, q), Z.vfloor + (q < 0.6 ? 0.75 : -0.6)); cartaoEstouro.scale.setScalar(0.36 * chave(u, [[0.17, 1.05], [0.23, 0.95], [0.24, 1.35], [0.36, 1.05]]) + Math.sin(s * 40) * 0.01); cartaoEstouro.rotation.z = Math.floor(s * 12) * 0.35;
    },
    cam(u, s) { const t = u > 0.17 && u < 0.34 ? 0.02 : 0; parada(mx(60) + (Math.random() - 0.5) * t, my(137) + 6.9 + (Math.random() - 0.5) * t, Z.vfloor, 1.34, 30); parede(mx(60) + 0.2, my(137) + 6.9, Z.vfloor - 1.7); },
  },
  // colado no rosto: dos olhos desce para a boca, que passa de entreaberta a um "ó"
  olhos: { em(u, s) { naCabeca('MOCA', painelX, my(PISO) + 4.95, -7, 0.02, mais(PO.mParada, { q2: -4, p2: 3, n0: -3, c0: -4 - 11 * suave(u, 0.3, 0.6), c2: 4 }), chaveRosto(u, [[0.5, 'entre'], [0.7, { ...EXPR.oh, bico: 0.62, labS: 0.3, mand: 0.36, sobC: 0.3 }]]), { fecha: 0.32, olhar: [chave(u, [[0.1, 3], [0.4, -2]]), 0] }); }, cam(u) { const o = olhosDe(MOCA); parada(o.x, o.y - chave(u, [[0, -0.004], [0.3, 0.025], [0.42, 0.07], [0.58, 0.095], [0.72, 0.158]]), o.z, 0.325, 22); } },
  tenis: { em(u, s) { const x = mx(50); bota(HEROI, x, my(PISO), -7, 0.95, misturar(andar(0.02), andar(0.3), suave(u, 0.35, 0.8)), 'neutro', { r: 8 }); fundoVermelho.visible = true; fundoVermelho.position.set(x + 20 * suave(u, 0.45, 0.9) - 17, my(PISO) + 10, -11.4); }, cam() { roda(V3(HEROI.pos.x, HEROI.pos.y + 0.75, HEROI.pos.z), 0, 0.1, 2.5, 26, 0.35, 0.12, 0.05); } },
  // gargalhada de olhos fechados, a cabeça balança de um lado para o outro e no fim vai para trás
  sorriso: {
    em(u, s) {
      const x = chave(u, [[0, 0.15], [0.16, 0.2], [0.42, 0.09], [0.58, 0.05], [0.72, 0.05], [0.86, 0.07], [1, 0.1]]), y = chave(u, [[0, 0.02], [0.2, -0.03], [0.45, 0], [0.86, -0.04], [1, 0.02]]), t = suave(u, 0.88, 0.97);
      naCabeca('MOCA', mx(30) + x, my(PISO) + 4.95 + y + Math.sin(s * 34) * 0.006, -7, chave(u, [[0, 0.12], [0.2, 0.02], [0.45, 0.1], [0.86, -0.06], [1, 0.1]]), mais(PO.mParada, { p2: 0, n0: 20 - 29 * t, c0: -17 + 2 * Math.sin(s * 34) - 3 * t, c2: chave(u, [[0, 7], [0.14, -2], [0.3, 6], [0.45, 0], [0.72, -4], [0.86, 0], [1, 5]]), oE0: 20 + 4 * Math.sin(s * 34), oD0: 20 + 4 * Math.sin(s * 34) }), chaveRosto(u, [[0, 'riso'], [0.2, { ...EXPR.riso, mand: 0.5 }], [0.85, 'riso'], [0.97, { ...EXPR.riso, mand: 0.55, sorr: 0.9 }]]), { r: 20, fecha: 1 });
    },
    cam(u) { parada(mx(30), my(PISO) + 4.95 - 0.13, -7, 1.12, 28); banco(my(PISO) + 5.2); },
  },
  // braços cruzados no peito, olha para o alto à direita e abre o sorriso; o coração da esquerda pisca no painel
  olha: {
    em(u, s) { naCabeca('MOCA', painelX - 1.55 + 0.13, painelY - 0.77 + chave(u, [[0, -0.02], [0.4, 0.04], [0.7, -0.02]]), -7, 0.42, Pose({ p: [-2, 0, chave(u, [[0, 0], [0.45, 4], [0.7, 0]])], bE: [46, -6, 80], aE: 104, bD: [32, 0, 64], aD: 134, dE: 0.2, dD: 0.15, mD: -6, oE: 9, oD: 9, n: [chave(u, [[0.1, 9], [0.42, -4], [0.62, 9]]), 0, 0], c: [chave(u, [[0, -3], [0.15, -9], [0.42, -20], [0.62, -10], [1, -7]]), chave(u, [[0, 12], [0.42, 6], [0.8, 0]]), chave(u, [[0, -3], [0.42, 6], [0.8, -2]])] }), chaveRosto(u, [[0.05, 'entre'], [0.3, { ...EXPR.sorriso, sorr: 0.5 }], [0.45, 'sorriso'], [0.8, { ...EXPR.gargalhada, mand: 0.4 }]]), { fecha: 0, olhar: [10, chave(u, [[0.1, 2], [0.42, 10], [0.7, 2]])] }); },
    cam(u) { parada(painelX - 1.55, painelY - 1.2, -7, 1.95, 25.5); banco(painelY - 2.1); },
  },
  agua: { em(u, s) { const x = mx(112), z = -2.5, y = u < 0.2 ? mix(17, NIVEL.rio - 2.2, (u / 0.2) ** 2) : u < 0.75 ? NIVEL.rio - 3.9 - Math.sin(s * 5) * 0.25 - suave(u, 0.55, 0.75) * 3 : -20; bota(HEROI, x, y, z, 0.5, u < 0.2 ? PO.despenca : oscila(s * 9, PO.nada1, PO.nada2), 'esforco', { r: 12, solto: true }); if (u > 0.17 && !this.foi) { this.foi = true; respingo(x, NIVEL.rio, z, 1.3); SFX.splash(); } if (u > 0.2 && u < 0.7 && Math.random() < 0.2) solta(2, [x, NIVEL.rio, z], [0, 3, 0], [1.4, 1.4, 1], { cor: ['#bfe4ff', '#ffffff'], tam: 0.07, vida: 0.6 }); }, cam(u) { roda(V3(mx(112), NIVEL.rio + 1.2, -2.5), -0.06, 0.36, 8.6 - u, 32); } },
  // mãos no rosto; o coração estilhaça e ela se esconde atrás dos braços
  aflicao: {
    em(u, s) {
      const q = suave(u, 0.06, 0.14), v = Math.sin(s * 7) * 2.5;
      naCabeca('MOCA', painelX - 1.26 + 0.26, painelY - 0.98 + 0.1 * q, -7, 0, misturar(bracos([57, -3, 19], 141, { dE: 0.1, dD: 0.1, oE: 14, oD: 14, c: [2, 0, 3] }), bracos([93, -33, -44 + 9 * Math.sin(s * 5)], 106, { dE: 0.25, dD: 0.25, oE: 14, oD: 14, p: [4, 0, v * 0.4], n: [15, 0, 0], c: [17, 0, v] }), q), chaveRosto(u, [[0, 'aflita'], [0.3, { ...EXPR.aflita, fecS: 1, fecI: 0.6 }]]), { fecha: chave(u, [[0.05, 0.1], [0.14, 1]]) });
      if (u > 0.24 && !this.foi) { this.foi = true; solta(60, [painelX - 3.12, painelY, -12.4], [0, 1.2, 1.2], [2.2, 2.4, 1], { cor: ['#ff1a24', '#c4060e', '#7a0008'], tam: 0.12, vida: 1.5, area: 0.6, g: 8 }); SFX.snap(); }
    },
    cam() { parada(painelX - 1.26, painelY - 1.2, -7, 2.1, 25); banco(painelY - 2.1); },
  },
  // perfil: ergue a cabeça de boca aberta, enxuga a testa com o braço e olha para cima
  rosto: {
    em(u, s) {
      const q = suave(u, 0.3, 0.42) * (1 - suave(u, 0.62, 0.74)), c0 = chave(u, [[0, 36], [0.14, 2], [0.32, 4], [0.42, 14], [0.6, 12], [0.74, -4], [0.88, -14], [1, -18]]);
      naCabeca('HEROI', mx(150) + chave(u, [[0, 0.36], [0.14, 0.24], [0.45, 0.24], [0.74, 0.25], [1, 0.24]]), my(130) + 5.3 + chave(u, [[0, 0.06], [0.14, 0.1], [0.45, 0.1], [0.75, 0.07], [1, 0.05]]), Z.ledge, -1.27, misturar(Pose({ n: [c0 * 0.35, 0, 0], c: [c0 * 0.65, 0, 0], bD: [60, 0, 60], aD: 100 }), Pose({ n: [c0 * 0.35, 0, 0], c: [c0 * 0.65, 0, 0], bD: [122, 0, 60], aD: 102, dD: 0.4 }), q), chaveRosto(u, [[0, 'neutro'], [0.14, { ...EXPR.cansado, mand: 0.3, sobT: 0, sobB: 0.45 }], [0.4, 'esforco'], [0.7, { ...EXPR.cansado, mand: 0.34, sobT: 0, sobB: 0.3 }], [0.9, 'espia']]), { r: 20, fecha: q > 0.5 ? 1 : u < 0.08 ? 0.6 : 0.26, olhar: [0, chave(u, [[0.1, -8], [0.7, 0], [0.9, 12]])] });
    },
    cam(u) { parada(mx(150) + 0.02, my(130) + 5.24, Z.ledge, 0.96, 28); parede(mx(150) - 0.15, my(130) + 5.3, Z.ledge - 1.8); },
  },
  // o coração, ela de boca aberta, o coração de novo; o susto vira riso e a mão vem tapar a boca
  surpresa: {
    em(u, s) { const m = suave(u, 0.7, 0.82); naCabeca('MOCA', painelX, my(PISO) + 4.95, -7, 0.5, misturar(Pose({ n: [9, 0, 0], c: [-7, 0, 3], bE: [6, 12, 20], bD: [6, 12, 20], oE: 9, oD: 9 }), Pose({ n: [9, 0, 0], c: [-4, -6, 5], bE: [54, -8, 34], aE: 143, dE: 0.6, mE: 14, bD: [6, 12, 20], oE: 14, oD: 9 }), m), chaveRosto(u, [[0.36, 'oh'], [0.46, 'sorriso'], [0.6, { ...EXPR.sorriso, fecI: 0.6, mand: 0.32 }], [0.85, { ...EXPR.riso, fecI: 0.7 }]]), { fecha: chave(u, [[0.5, 0], [0.7, 0.35], [0.9, 0.7]]), olhar: [6, 0] }); },
    cam(u) { if (this.so(u)) { parada(painelX + 0.03, my(PISO) + 4.95 - 0.14, -7, 1.14, 28); banco(my(PISO) + 5.1); } else mira(V3(painelX - 1.04, painelY, -12.6 + distPara(alturaDe(2.4, 1.95 - u * 0.6), 28)), V3(painelX - 1.04, painelY, -12.6), 28); }, so: u => u > 0.11 && u < 0.18 || u >= 0.26,
  },
  // perfil colado, olhando para o chão; vira a nuca e volta de boca aberta
  rosto2: { em(u, s) { const c0 = chave(u, [[0, 42], [0.42, 40], [0.6, 6], [0.71, -2], [0.86, -2], [1, 20]]); naCabeca('HEROI', mx(82) + chave(u, [[0.36, 0.27], [0.57, 0.2], [0.7, 0.13], [0.86, 0.13], [1, 0.29]]), my(PISO) + 5.3 + chave(u, [[0.45, 0.12], [0.7, 0.09], [1, 0.12]]), -7, chave(u, [[0.36, -1.32], [0.56, -2.35], [0.6, -2.3], [0.71, -1.24], [0.86, -1.24], [1, -1.3]]), Pose({ n: [c0 * 0.4, 0, 0], c: [c0 * 0.6, 0, 0] }), chaveRosto(u, [[0.5, { ...EXPR.neutro, sobB: 0.4 }], [0.7, { ...EXPR.cansado, mand: 0.32, sobT: 0, sobB: 0.4 }], [1, { ...EXPR.entre, sobB: 0.35 }]]), { r: 24, fecha: u < 0.45 || u > 0.92 ? 0.6 : 0.3, olhar: [0, 0] }); }, cam() { parada(mx(82) + 0.06, my(PISO) + 5.28, -7, 0.86, 28); parede(mx(82) + 0.15, my(PISO) + 5.3, -8.7); } },
  beira: { em(u, s) { bota(MOCA, mx(MOCA_BEIRA), my(PISO), -7, 0.7 + (u < 0.55 ? s * 4.2 * (1 - u) : 0), u < 0.3 ? PO.voa : oscila(s * 8, PO.beira1, PO.beira2), 'grito', { r: 12 }); }, cam(u) { roda(V3(mx(MOCA_BEIRA + 5), my(PISO) + 2.6, -7), 0.12, 0.03, 9.6 - u, 30); } },
  // cabeça para trás, a boca escancarada; os braços sobem por trás e no fim ela se curva com as mãos na nuca
  cabeca: {
    em(u, s) {
      const q = suave(u, 0.34, 0.56), f = suave(u, 0.86, 0.92), v = Math.sin(s * 8) * 1.5;
      naCabeca('MOCA', mx(MOCA_BEIRA), my(PISO) + 4.95 + mix(0.02, -0.28, f), mix(-7, -7.6, f), 0, misturar(misturar(Pose({ p: [-4, 0, 0], n: [-13, 0, 0], c: [-23, 0, v] }), bracos([168, 26, 20], 96, { p: [-4, 0, 0], n: [-13, 0, 0], c: [-24, 0, v], dE: 0.2, dD: 0.2 }), q), bracos([116, -17, -12], 120, { n: [12, 0, 0], c: [28, 0, 0], dE: 0.35, dD: 0.35 }), f), 'brado', { r: 24, fecha: 0.72 });
    },
    cam(u) { parada(mx(MOCA_BEIRA), my(PISO) + 4.95 - 0.23, -7, 1.0, 28); banco(my(PISO) + 5.4); },
  },
  direcao: { em() { }, cam(u) { mira(V3(-8 + u * 3, 21, 14), V3(-14 + u * 3, 27.5, -26), 30); }, vazio: true },
  // abraço colado: ele de costas com o rosto virado, ela sorri por cima do ombro dele; o coração cresce da esquerda até tomar a tela
  casal: {
    em(u, s) {
      const v = Math.sin(s * 2.2) * 1.4, x = painelX - 0.24, y = painelY - 0.9;
      naCabeca('HEROI', x, y, -7, -2.35, Pose({ bE: [58, 8, 60], aE: 74, bD: [58, 6, 58], aD: 78, p: [0, 0, v], n: [8, 30, -6], c: [12, 46, -14] }), { ...EXPR.entre, fecS: 0.8 }, { fecha: 0.88, r: 8 });
      naCabeca('MOCA', x - 0.49, y - 0.12, -7.2, 0.45, Pose({ bE: [70, 20, 60], aE: 50, bD: [106, 8, 86], aD: 90, dD: 0.25, p: [0, 0, v], n: [6, 0, 6], c: [8, 0, 12] }), 'sorriso', { fecha: 0.88, r: 8 });
      coracaoGrande.visible = u > 0.12; coracaoGrande.position.set(painelX - 0.95 + chave(u, [[0.12, -0.55], [0.3, -0.72], [0.45, -0.7], [0.6, -0.3], [0.75, 0]]), painelY - 1.25 + chave(u, [[0.12, 0.24], [0.45, 0.06], [0.75, 0.1]]), -6.3); coracaoGrande.scale.setScalar(chave(u, [[0.12, 0.12], [0.2, 0.24], [0.32, 0.4], [0.46, 0.62], [0.6, 1.1], [0.76, 2.3]]) * (1 + 0.05 * Math.pow(Math.max(0, Math.sin(s * 7)), 5))); coracaoGrande.rotation.set(0, Math.sin(s * 2) * 0.1, 0);
    },
    cam() { parada(painelX - 0.95, painelY - 1.25, -7, 2.35, 25); banco(painelY - 2.35); },
  },
};
function abraco(x, y, z, g, s) {
  const dx = Math.sin(g) * 0.56, dz = Math.cos(g) * 0.56;
  bota(HEROI, x - dx, y, z - dz, g, mais(PO.abracaH, { p2: Math.sin(s * 2) * 1.5 }), 'neutro', { fecha: 0.95, r: 8 }); bota(MOCA, x + dx, y + 0.28, z + dz, g + Math.PI, PO.abracaM, 'sorriso', { fecha: 0.9, r: 8, solto: false });
}
// a cena do resgate: eles esticam a mão por cima do vão, ela salta, ele a recebe e a roda no ar
function duoEm(u, s) {
  const xm = mx(winData ? girl.x : 30), xh = xm + mx(DUO_DX) - mx(0), y = my(PISO), z = -7;
  if (u < 0.26) { bota(MOCA, xm, y, z, PERFIL, PO.estendeM, 'neutro', { r: 7 }); bota(HEROI, xh, y, z, -PERFIL, espelha(PO.estendeH), 'neutro', { r: 7 }); }
  else if (u < 0.48) { const q = (u - 0.26) / 0.22; bota(MOCA, mix(xm, xh - 0.75, suave(q, 0, 1)), y + 2.1 * Math.sin(q * Math.PI * 0.86), z, PERFIL, q < 0.72 ? PO.voa : PO.abracaM, 'sorriso', { r: 12 }); bota(HEROI, xh, y, z, -PERFIL, espelha(PO.recebe), 'esforco', { r: 9 }); }
  else { const g = -PERFIL - suave(u, 0.48, 0.92) * Math.PI * 2 - 0.2, r = Math.min(1, (u - 0.48) * 12), px = xh; abraco(px - 0.3 * (1 - r), y, z, g, s); if (u > 0.55 && !PLANOS.casal.cor) { PLANOS.casal.cor = true; solta(40, [px, y + 5.5, z], [0, 4, 0], [3, 3, 3], { cor: ['#ff1a24', '#ff5a8a', '#ffd23a'], tam: 0.075, vida: 1.8, g: 5 }); } }
}
const espelha = p => { const v = new Float32Array(NCH); for (let i = 0; i < NCH; i++) v[TROCA[i][0]] = p[i] * TROCA[i][1]; return v; };
function duoCam(u) { const xm = mx(girl.x), xh = xm + mx(DUO_DX) - mx(0), q = suave(u, 0.42, 0.7); roda(V3(mix((xm + xh) / 2, xh, q), my(PISO) + mix(3.1, 3.7, q), -7), -0.14 + u * 0.4, 0.05, mix(9.2, 5.8, q), 30); }

// ---------- corações acesos no painel ----------
// nos planos do vídeo quem pisca ou se parte é o coração da esquerda
function coracaoAceso(s, k) {
  const it = montagem.item, u = it && it.tipo === 'close' ? montagem.t / duracaoPlano(it) : 0;
  if (!s && it && it.nome === 'olha') return k > 0 || u > 0.21 && u < 0.32 || u > 0.45 && u < 0.57 || u > 0.71;
  if (!s && it && it.nome === 'aflicao') return k > 0 ? k <= hero.hp : u < 0.24;
  return k < coracoesPainel3d(s);
}
function coracoesPainel3d(s) {
  const it = montagem.item;
  if (state === 'play' || state === 'over') return s ? villain.hp : it && it.nome === 'aflicao' && montagem.t < 0.3 * duracaoPlano(it) ? hero.hp + 1 : hero.hp;
  if (state === 'intro' && s === 0 && it && it.tipo === 'paineis') return coracoesPainel();
  return state === 'win' ? (s ? villain.hp : hero.hp) : 4;
}

// ---------- fim de jogo: o coração grande racha e cai em cacos ----------
const FIM3 = { inteiro: null, peças: [], racha: null };
function montarFim() {
  cenaFim.background = new T3.Color('#060309'); cenaFim.add(new T3.HemisphereLight('#aab0ff', '#40203a', 1.3)); const l = new T3.DirectionalLight('#fff0dd', 3.2); l.position.set(-3, 4, 5); cenaFim.add(l);
  FIM3.inteiro = new T3.Mesh(geoCoracao, matCoracao); FIM3.inteiro.scale.setScalar(2.4); cenaFim.add(FIM3.inteiro);
  const rz = [[-0.02, 0.6], [0.16, 0.42], [-0.18, 0.18], [0.18, -0.14], [-0.1, -0.4], [-0.02, -0.7]], f = new T3.Shape(); rz.forEach(([a, b], i) => { const w = 0.05; i ? f.lineTo(a - w, b) : f.moveTo(a - w, b); }); for (let i = 5; i >= 0; i--) f.lineTo(rz[i][0] + 0.05, rz[i][1]);
  FIM3.racha = new T3.Mesh(new T3.ExtrudeGeometry(f, { depth: 1.12, bevelEnabled: false }).translate(0, 0, -0.56), chapado('#050103')); FIM3.racha.scale.setScalar(2.4); FIM3.racha.visible = false; cenaFim.add(FIM3.racha);
  const pts = formaCoracao.getPoints(2).map(p => [p.x, p.y]), rnd = sorteio(12), S = []; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) S.push([-1 + (i + 0.5 + (rnd() - 0.5) * 0.8) / 4.5, -1 + (j + 0.5 + (rnd() - 0.5) * 0.8) / 4.5]);
  for (const s of S) {
    let pol = pts; for (const q of S) { if (q === s || !pol.length) continue; const a = q[0] - s[0], b = q[1] - s[1], c = (a * (q[0] + s[0]) + b * (q[1] + s[1])) / 2, o = []; pol.forEach((p, i) => { const r = pol[(i + 1) % pol.length], d = a * p[0] + b * p[1] - c, e = a * r[0] + b * r[1] - c; if (d <= 0) o.push(p); if (d * e < 0) { const t = d / (d - e); o.push([mix(p[0], r[0], t), mix(p[1], r[1], t)]); } }); pol = o; }
    if (pol.length < 3) continue; const n = pol.length, cx = pol.reduce((a, p) => a + p[0] / n, 0), cy = pol.reduce((a, p) => a + p[1] / n, 0), sh = new T3.Shape(); pol.forEach((p, i) => i ? sh.lineTo(p[0] - cx, p[1] - cy) : sh.moveTo(p[0] - cx, p[1] - cy));
    const m = new T3.Mesh(new T3.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelOffset: -0.03, bevelSegments: 2 }).translate(0, 0, -0.08), matCoracao); m.scale.setScalar(2.4); m.visible = false; cenaFim.add(m); FIM3.peças.push({ m, x: cx * 2.4, y: cy * 2.4 });
  }
}
function mexeFim(dt) {
  const T = stateT, solto = T >= 90, bate = 1 + 0.06 * Math.pow(Math.max(0, Math.sin(T * 0.16)), 6); FIM3.inteiro.visible = !solto; FIM3.inteiro.scale.setScalar(2.4 * bate); FIM3.racha.visible = !solto && T > 60; FIM3.inteiro.rotation.y = FIM3.racha.rotation.y = Math.sin(T * 0.03) * 0.25;
  if (!solto) { FIM3.caiu = false; for (const p of FIM3.peças) p.m.visible = false; }
  else { if (!FIM3.caiu) { FIM3.caiu = true; noise(0.3, 0.08); for (const p of FIM3.peças) { p.m.visible = true; p.m.position.set(p.x, p.y, 0); p.m.rotation.set(0, 0, 0); p.v = V3(p.x * 0.9 + (Math.random() - 0.5) * 1.6, 1 + Math.random() * 4, (Math.random() - 0.5) * 4); p.w = V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(7); } } for (const p of FIM3.peças) { p.v.y -= 11 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.w.x * dt; p.m.rotation.y += p.w.y * dt; p.m.rotation.z += p.w.z * dt; if (p.m.position.y < -2.6) { p.m.position.y = -2.6; p.v.y *= -0.3; p.v.x *= 0.7; p.v.z *= 0.7; p.w.multiplyScalar(0.6); } } }
  mira(V3(0, 0.2, 13.5), V3(0, -0.4, 0), 30);
}

// ---------- logotipo em relevo: a câmera sai do pingo vermelho do "i" e abre até o letreiro inteiro ----------
const LOGO3 = { pingo: V3(0, 0, 0) };
function montarLogo() {
  const L = A.logo3d; cenaLogo.background = new T3.Color('#000000'); cenaLogo.add(new T3.HemisphereLight('#ffffff', '#33303c', 1.15)); const l = new T3.DirectionalLight('#ffffff', 2.8); l.position.set(-1.5, 2.4, 6); cenaLogo.add(l);
  const G = new T3.Group(), branco = vestirMaterial(new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { chave: 'logo', semRuido: true }), area = c => { let s = 0; for (let i = 0; i < c.length; i += 2) { const j = (i + 2) % c.length; s += c[i] * c[j + 1] - c[j] * c[i + 1]; } return s / 2; };
  const verm = []; L.linhas.forEach((ls, li) => { const gs = []; let primeiroI = li === 1; for (const { ch, c } of ls) {
    const cs = c.map(q => ({ q, a: area(q) })), maior = cs.reduce((a, b) => Math.abs(b.a) > Math.abs(a.a) ? b : a), sinal = Math.sign(maior.a), solidos = cs.filter(q => Math.sign(q.a) === sinal), furos = cs.filter(q => Math.sign(q.a) !== sinal);
    for (const s of solidos) {
      const pingo = ch === 'i' && s !== maior && primeiroI; if (pingo) primeiroI = false; let sh;
      if (pingo) { let x = 0, y = 0; const n = s.q.length / 2; for (let i = 0; i < n; i++) { x += s.q[i * 2] / n; y += s.q[i * 2 + 1] / n; } LOGO3.pingo.set(x, y, 0.5); verm.push(new T3.CylinderGeometry(0.2, 0.2, 0.62, 48).rotateX(Math.PI / 2).translate(x, y, 0.2)); continue; }
      const cam = (q, o) => { for (let i = 0; i < q.length; i += 2) i ? o.lineTo(q[i], q[i + 1]) : o.moveTo(q[i], q[i + 1]); return o; }; sh = cam(s.q, new T3.Shape()); for (const f of furos) sh.holes.push(cam(f.q, new T3.Path()));
      gs.push(new T3.ExtrudeGeometry(sh, { depth: li === 2 ? 0.05 : 0.5, bevelEnabled: false }));
    } }
    const g = T3.mergeGeometries(gs); if (li === 2) g.translate(0, 0, 0.42); G.add(new T3.Mesh(pinta(g, '#f4f1f6', 0.9), branco)); });
  G.add(new T3.Mesh(pinta(T3.mergeGeometries(verm), '#d5123a', 0.9), branco)); cenaLogo.add(G);
}
function cameraLogo(v) {
  const u = clamp((v - LOGO.a) / 62, 0, 1), q = 1 - Math.pow(1 - u, 2.6), fim = V3(2.1, 0.75, 0.3), a = LOGO3.pingo.clone().lerp(fim, suave(q, 0, 1)), d = mix(1.05, distPara(alturaDe(7.2, 5.4), 34), q), el = mix(0.02, -0.5, suave(q, 0.05, 0.8)), az = mix(0, -0.42, suave(q, 0.05, 0.8));
  mira(V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(a), a, 34, mix(0, 0.2, suave(q, 0.1, 0.9)));
}

// ---------- quem manda em cada instante: escolhe a cena, põe os atores e a câmera ----------
let planoAtual = null;
function encenar(dt, t) {
  const it = montagem.item, chave = it ? it.tipo + (it.nome || '') + it.a : state === 'over' && stateT >= 40 ? 'fim' : state === 'title' ? 'titulo' : state === 'win' ? 'win' : visao.geral ? 'geral' : 'jogo', novo = chave !== planoAtual;
  if (novo) { planoAtual = chave; corteAtores = true; visao.pronta = false; for (const a of [HEROI, VILAO, MOCA]) { a.primeira = true; a.ant = null; } limpaParticulas(); for (const k in PLANOS) PLANOS[k].foi = false; if (chave !== 'win') PLANOS.casal.cor = false; }
  const s = montagem.t / 60, u = it ? clamp(montagem.t / duracaoPlano(it), 0, 1) : 0, passa = () => { for (const a of [HEROI, VILAO, MOCA]) if (a.raiz.visible) a.passo(dt); corteAtores = false; };
  fundoVermelho.visible = cartaoEstouro.visible = coracaoGrande.visible = paredao.visible = false; for (const g of COISAS.banco) g.visible = false; for (const m of COISAS.agua) m.visible = true; let qual = cena;
  if (it && it.tipo === 'close') { const P = PLANOS[it.nome]; HEROI.raiz.visible = VILAO.raiz.visible = MOCA.raiz.visible = false; P.em(u, s); if (P.so && !P.so(u)) MOCA.raiz.visible = false; passa(); P.cam(u, s); }
  else if (it && it.tipo === 'olhos') { HEROI.raiz.visible = VILAO.raiz.visible = false; const o = [-1, 0.1, 1, 0][Math.floor(s / 0.75) % 4]; bota(MOCA, painelX, my(PISO), -7, 0, mais(PO.mParada, { q2: -4, p2: 3, c2: 3, c0: -4 }), 'neutro', { olhar: [o * 17, 0], fecha: s % 2.2 > 2.08 ? 1 : 0 }); passa(); const c = olhosDe(MOCA); parada(c.x, c.y, c.z, 0.4, 20); }
  else if (it && it.tipo === 'logo') { cameraLogo(quadroVideo()); qual = cenaLogo; }
  else if (it && it.tipo === 'duo') { VILAO.raiz.visible = true; vestir(VILAO, villain.dir, villain.x, villain.y, CENAZ.vil, poseVilao()); duoEm(u, s); passa(); duoCam(u); }
  else if (it && it.tipo === 'paineis') { atoresDoJogo(dt); passa(); mira(V3(painelX - 0.6 + u * 0.6, painelY - 0.4, -13 + distPara(alturaDe(9.4, 5.6 - u * 0.5), 30)), V3(painelX, painelY - 0.1, -13), 30); }
  else if (state === 'win') { cameraLogo(LOGO.a + 200); qual = cenaLogo; }
  else if (chave === 'fim') { mexeFim(dt); qual = cenaFim; }
  else { atoresDoJogo(dt); passa(); if (state === 'title' || it) cameraGeral(state === 'title' ? t : s * 0.5, it ? 1.04 - 0.1 * u : 1.06, it ? 0 : 1.3); else cameraJogo(dt); }
  return qual;
}
