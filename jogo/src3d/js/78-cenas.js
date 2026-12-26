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
let fundoVermelho = null, cartaoEstouro = null, coracaoGrande = null;
function montarCenas() {
  fundoVermelho = new T3.Mesh(new T3.PlaneGeometry(40, 24), chapado('#c4060e')); fundoVermelho.visible = false; cena.add(fundoVermelho);
  cartaoEstouro = novoEstouro(); cena.add(cartaoEstouro);
  coracaoGrande = new T3.Mesh(geoCoracao, matCoracao); coracaoGrande.visible = false; cena.add(coracaoGrande);
}
const PISO = 58;
// cada plano: em(u, s) põe os atores (u = 0..1 do plano, s = segundos) e cam(u, s) enquadra
const PLANOS = {
  maos: { em(u, s) { const p = u < 0.28 ? mais(PO.maosBoca, { c0: 22, n0: 10 }) : u < 0.62 ? mais(PO.maosBoca, { c0: -4, bE0: -10, bD0: -10 }) : mais(PO.maosBoca, { c0: -16 + Math.sin(s * 9) * 3, n0: -6, bE0: -20, bD0: -20 }); bota(MOCA, painelX - 3.1, my(PISO), -7, 0.62, p, u < 0.3 ? 'neutro' : u < 0.62 ? 'sorriso' : 'grito', { r: 6, fecha: u < 0.24 ? 0.9 : u > 0.62 ? 0.45 : 0, olhar: [10, 4] }); }, cam(u) { roda(cabecaDe(MOCA), -0.16, -0.12, 2.35 - u * 0.25, 30, 0.72, -0.15); } },
  impacto: { em(u, s) { const q = suave(u, 0.18, 0.34); bota(HEROI, mx(60), my(137), Z.vfloor, 0.95, misturar(mais(PO.guarda, { c1: -20 }), mais(PO.dor0, { c2: 34, n2: 22, c0: -14, p2: 10 }), q * (1 - 0.5 * suave(u, 0.7, 1))), u < 0.2 ? 'neutro' : 'esforco', { r: 30, fecha: u > 0.2 && u < 0.75 ? 1 : 0.2 }); cartaoEstouro.visible = u > 0.18 && u < 0.86; const c = cabecaDe(HEROI); cartaoEstouro.position.set(c.x + 0.95, c.y + 0.42, c.z - 0.2); cartaoEstouro.scale.setScalar(0.4 + 0.75 * suave(u, 0.18, 0.3) + Math.sin(s * 40) * 0.03); cartaoEstouro.rotation.z = Math.floor(s * 12) * 0.35; }, cam(u, s) { const t = u > 0.18 && u < 0.4 ? (Math.random() - 0.5) * 0.12 : 0; roda(cabecaDe(HEROI), 0.1, 0.02, 2.4, 28, 0.35 + t, -0.1 + t, -0.1); } },
  olhos: { em(u, s) { bota(MOCA, painelX, my(PISO), -7, 0, mais(PO.mParada, { c0: -4, c2: 3, q2: -4, p2: 3 }), u < 0.55 ? 'neutro' : 'grito', { fecha: 0, olhar: [Math.sin(s * 3) * 9, 0] }); }, cam(u) { const c = cabecaDe(MOCA); roda(c, 0, 0, 0.62 - 0.08 * u, 22, 0, mix(0.0, -0.19, suave(u, 0.2, 0.75))); } },
  tenis: { em(u, s) { const x = mx(50); bota(HEROI, x, my(PISO), -7, 0.95, misturar(andar(0.02), andar(0.3), suave(u, 0.35, 0.8)), 'neutro', { r: 8 }); fundoVermelho.visible = true; fundoVermelho.position.set(x + 20 * suave(u, 0.45, 0.9) - 17, my(PISO) + 10, -11.4); }, cam() { roda(V3(HEROI.pos.x, HEROI.pos.y + 0.75, HEROI.pos.z), 0, 0.1, 2.5, 26, 0.35, 0.12, 0.05); } },
  sorriso: { em(u, s) { bota(MOCA, mx(30), my(PISO), -7, Math.sin(s * 2.2) * 0.13, mais(PO.mParada, { c2: Math.sin(s * 3.1) * 7, c0: -3 + Math.sin(s * 9) * 2, p2: Math.sin(s * 3.1) * -2, oE0: 6 + 5 * Math.sin(s * 9), oD0: 6 + 5 * Math.sin(s * 9) }), 'sorriso', { r: 14, fecha: 0.18 + 0.3 * Math.max(0, Math.sin(s * 3.1)) }); }, cam(u) { roda(cabecaDe(MOCA), 0.08, -0.03, 1.85 - u * 0.2, 26, 0.1, -0.08); } },
  olha: { em(u, s) { bota(MOCA, painelX + 0.4, my(PISO), -7, 0.55, mais(PO.maosPeito, { c0: -10 * suave(u, 0.1, 0.5), c1: 14, p0: Math.sin(s * 2) }), u < 0.35 ? 'neutro' : 'sorriso', { fecha: 0, olhar: [8, 10] }); }, cam(u) { roda(cabecaDe(MOCA), -0.1, -0.05, 2.9 - u * 0.3, 28, 0.25, -0.35); } },
  agua: { em(u, s) { const x = mx(112), z = -2.5, y = u < 0.2 ? mix(17, NIVEL.rio - 2.2, (u / 0.2) ** 2) : u < 0.75 ? NIVEL.rio - 3.9 - Math.sin(s * 5) * 0.25 - suave(u, 0.55, 0.75) * 3 : -20; bota(HEROI, x, y, z, 0.5, u < 0.2 ? PO.despenca : oscila(s * 9, PO.nada1, PO.nada2), 'esforco', { r: 12, solto: true }); if (u > 0.17 && !this.foi) { this.foi = true; respingo(x, NIVEL.rio, z, 1.3); SFX.splash(); } if (u > 0.2 && u < 0.7 && Math.random() < 0.2) solta(2, [x, NIVEL.rio, z], [0, 3, 0], [1.4, 1.4, 1], { cor: ['#bfe4ff', '#ffffff'], tam: 0.07, vida: 0.6 }); }, cam(u) { roda(V3(mx(112), NIVEL.rio + 1.2, -2.5), -0.06, 0.36, 8.6 - u, 32); } },
  aflicao: { em(u, s) { bota(MOCA, painelX - 0.35, my(PISO), -7, 0, mais(PO.aflita, { c2: Math.sin(s * 4) * 6, c0: 6, p2: Math.sin(s * 4) * -3 }), 'grito', { r: 10, fecha: 0.95 }); if (u > 0.3 && !this.foi) { this.foi = true; solta(46, [painelX - 3.1, painelY, -12.4], [0, 1.6, 1.4], [2.2, 2.6, 1], { cor: ['#ff1a24', '#c4060e', '#7a0008'], tam: 0.1, vida: 1.5, area: 0.5, g: 8 }); SFX.snap(); } }, cam() { roda(cabecaDe(MOCA), 0.06, -0.1, 3.0, 30, -0.42, -0.25); } },
  rosto: { em(u, s) { const q = suave(u, 0.18, 0.38) * (1 - suave(u, 0.68, 0.86)); bota(HEROI, mx(150), my(130), Z.ledge, -1.15, misturar(mais(PO.parado, { c0: 8, n0: 4 }), Pose({ c: [16, 0, 0], bE: [93, 7, 32], aE: 113, dE: 0.15, mE: 10 }), q), 'neutro', { r: 9, fecha: q > 0.6 ? 1 : 0.3, olhar: [0, -8] }); }, cam(u) { roda(cabecaDe(HEROI), -0.05, 0.02, 1.75, 26, -0.05, -0.06); } },
  surpresa: { em(u, s) { const v = u > 0.36; bota(MOCA, painelX, my(PISO), -7, v ? 0.42 : 0.2, u < 0.72 ? mais(PO.maosPeito, { c0: -6, c2: 5 }) : mais(PO.maosBoca, { bE0: -44, bE2: -30, c2: 6 }), u < 0.7 ? 'grito' : 'sorriso', { r: 7, olhar: [10, 0] }); }, cam(u) { if (u < 0.36) mira(V3(painelX - 1.04, painelY, -12.6 + distPara(alturaDe(2.4, 1.95 - u * 0.6), 28)), V3(painelX - 1.04, painelY, -12.6), 28); else roda(cabecaDe(MOCA), -0.06, -0.05, 2.1, 28, 0.12, -0.22); }, so: u => u >= 0.36 },
  rosto2: { em(u, s) { bota(HEROI, mx(82), my(PISO), -7, -1.2 - 0.55 * Math.sin(suave(u, 0.2, 0.9) * Math.PI), mais(PO.parado, { c0: mix(12, 0, suave(u, 0.55, 0.95)), n0: mix(1, 0, suave(u, 0.55, 0.95)) }), 'neutro', { r: 10, fecha: u < 0.5 ? 0.45 : 0 }); }, cam() { roda(cabecaDe(HEROI), -0.08, 0.02, 1.65, 26, -0.04, -0.05); } },
  beira: { em(u, s) { bota(MOCA, mx(MOCA_BEIRA), my(PISO), -7, 0.7 + (u < 0.55 ? s * 4.2 * (1 - u) : 0), u < 0.3 ? PO.voa : oscila(s * 8, PO.beira1, PO.beira2), 'grito', { r: 12 }); }, cam(u) { roda(V3(mx(MOCA_BEIRA + 5), my(PISO) + 2.6, -7), 0.12, 0.03, 9.6 - u, 30); } },
  cabeca: { em(u, s) { bota(MOCA, mx(MOCA_BEIRA), my(PISO), -7, 0, mais(PO.jogaCabeca, { c2: Math.sin(s * 6) * 7, c0: 26, n0: 8 }), 'grito', { r: 9, fecha: 0.8 }); }, cam(u) { roda(cabecaDe(MOCA), 0.12, -0.14, 2.3 - 0.25 * u, 28, 0, -0.12); } },
  direcao: { em() { }, cam(u) { mira(V3(-8 + u * 3, 21, 14), V3(-14 + u * 3, 27.5, -26), 30); }, vazio: true },
  casal: {
    em(u, s) { const x = mx(66), z = -7, g = -1.42 + s * 0.1; abraco(x, my(PISO), z, g, s); const k = suave(u, 0.18, 0.9); coracaoGrande.visible = u > 0.12; const c = V3(x, my(PISO) + 4.7, z); coracaoGrande.position.set(c.x - mix(2.1, 0, suave(u, 0.35, 0.95)), c.y + mix(0.5, 0, k), c.z + mix(-2.4, 3.9, k)); coracaoGrande.scale.setScalar(mix(0.35, 3.6, k * k) * (1 + 0.06 * Math.pow(Math.max(0, Math.sin(s * 7)), 5))); coracaoGrande.rotation.set(0, Math.sin(s * 2) * 0.12, 0); },
    cam() { roda(V3(mx(66), my(PISO) + 4.7, -7), 0, 0, 3.4, 28, -0.2, 0); },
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
  fundoVermelho.visible = cartaoEstouro.visible = coracaoGrande.visible = false; let qual = cena;
  if (it && it.tipo === 'close') { const P = PLANOS[it.nome]; HEROI.raiz.visible = VILAO.raiz.visible = MOCA.raiz.visible = false; P.em(u, s); if (P.so && !P.so(u)) MOCA.raiz.visible = false; passa(); P.cam(u, s); }
  else if (it && it.tipo === 'olhos') { HEROI.raiz.visible = VILAO.raiz.visible = false; const o = [-1, 0.1, 1, 0][Math.floor(s / 0.75) % 4]; bota(MOCA, painelX, my(PISO), -7, 0, mais(PO.mParada, { q2: -4, p2: 3, c2: 3, c0: -4 }), 'neutro', { olhar: [o * 17, 0], fecha: s % 2.2 > 2.08 ? 1 : 0 }); passa(); roda(cabecaDe(MOCA), 0, 0, 0.7, 20, 0, 0.045); }
  else if (it && it.tipo === 'logo') { cameraLogo(quadroVideo()); qual = cenaLogo; }
  else if (it && it.tipo === 'duo') { VILAO.raiz.visible = true; vestir(VILAO, villain.dir, villain.x, villain.y, CENAZ.vil, poseVilao()); duoEm(u, s); passa(); duoCam(u); }
  else if (it && it.tipo === 'paineis') { atoresDoJogo(dt); passa(); mira(V3(painelX - 0.6 + u * 0.6, painelY - 0.4, -13 + distPara(alturaDe(9.4, 5.6 - u * 0.5), 30)), V3(painelX, painelY - 0.1, -13), 30); }
  else if (state === 'win') { cameraLogo(LOGO.a + 200); qual = cenaLogo; }
  else if (chave === 'fim') { mexeFim(dt); qual = cenaFim; }
  else { atoresDoJogo(dt); passa(); if (state === 'title' || it) cameraGeral(state === 'title' ? t : s * 0.5, it ? 1.04 - 0.1 * u : 1.06, it ? 0 : 1.3); else cameraJogo(dt); }
  return qual;
}
