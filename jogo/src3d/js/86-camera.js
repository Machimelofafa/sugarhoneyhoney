// ===================================================================
// Câmera: parada no ponto de onde o quadro é o do original, ela sai um pouco de lado acompanhando o herói.
// Arrastar gira em volta da cena, a roda aproxima, V segue o herói de perto.
// ===================================================================
const visao = { giro: 0, sobe: 0, zoom: 1, perto: false, neutra: false, pronta: false, arrasto: null };
const CAM = { alvo: [0, 0, -3.5], dist: DIST + 3.5, giro: 0, sobe: 0, olho: [0, 0, DIST], vp: null };
const PIVO = -3.5;                                // a cena gira em volta deste z
let relogio = 0, lado = -1, girado = 0;                      // girado: quanto a câmera está fora do ponto de referência (radianos)
// a borda macia dos blocos só faz sentido de frente: de lado, eles ficam com a quina viva
const maciez = () => clamp(1 - (girado - 0.12) / 0.25, 0.04, 1);

function destinoCamera() {
  const it = montagem.item, balanco = (a, b) => [a * Math.sin(relogio * 0.45), b * Math.sin(relogio * 0.31 + 1)];
  const d = { alvo: [0, 0, PIVO], dist: DIST - PIVO, giro: 0, sobe: 0, vel: 0.06 };
  if (it && it.tipo === 'close' || state === 'title' || it && it.tipo === 'olhos') { [d.giro, d.sobe] = balanco(0.075, 0.03); d.alvo = [0, 0, 1]; d.dist = DIST - 1; }
  else if (it && (it.tipo === 'paineis' || it.tipo === 'logo')) { [d.giro, d.sobe] = balanco(0.09, 0.04); d.alvo = [0, 0, 0]; d.dist = DIST; }
  else if (state === 'over' && stateT >= 40) { [d.giro, d.sobe] = balanco(0.22, 0.06); d.alvo = [0, 0, 0]; d.dist = DIST; }
  else {
    const a = state === 'win' ? { x: (girl.x + hero.x) / 2, y: girl.y, dir: 0 } : hero, [bx, by] = balanco(0.012, 0.006);
    d.giro = (a.x - W / 2) / (W / 2) * 0.085 + bx; d.sobe = (H / 2 - a.y) / (H / 2) * 0.03 + 0.03 + by; d.vel = 0.035;
    if (it && it.tipo === 'geral') { const t = suave(montagem.t, 0, 170); d.giro = mix(0.42, d.giro, t); d.sobe = mix(0.2, d.sobe, t); d.vel = 1; }       // a fase aparece de lado e a câmera vem para a frente
    if (visao.perto) {                            // atrás do ombro, sem mostrar o que fica fora da fase
      const z = state === 'win' ? zAtor.duo : zAtor.hero, alto = 23 * TAN / UY * DIST / (DIST - z), largo = alto * W / H;
      lado = mix(lado, a.dir, 0.03); d.alvo = mundo(clamp(a.x, largo * 0.8, W - largo * 0.8), clamp(a.y - 34, alto - 10, H - alto + 6), z); d.dist = 23; d.giro = -0.26 * lado + bx; d.sobe = 0.07 + by; d.vel = 0.05;
    }
  }
  d.giro += visao.giro; d.sobe += visao.sobe; d.dist *= visao.zoom;
  return d;
}
let cenaCamera = '';
function moveCamera(dt) {
  relogio += dt;
  if (visao.neutra) Object.assign(CAM, { alvo: [0, 0, PIVO], dist: DIST - PIVO, giro: 0, sobe: 0 });
  else {
    const d = destinoCamera(), it = montagem.item, c = it ? it.tipo + (it.nome || '') : state, corte = c !== cenaCamera || !visao.pronta;       // corte de plano: sem deslizar de uma cena para a outra
    cenaCamera = c; const f = corte ? 1 : 1 - Math.pow(1 - (visao.arrasto ? Math.max(d.vel, 0.3) : d.vel), dt * 60);
    for (const k of ['dist', 'giro', 'sobe']) CAM[k] = mix(CAM[k], d[k], f); CAM.alvo = CAM.alvo.map((v, i) => mix(v, d.alvo[i], f));
  }
  visao.pronta = true; girado = Math.hypot(CAM.giro, CAM.sobe);
  const cg = Math.cos(CAM.giro), sg = Math.sin(CAM.giro), cs = Math.cos(CAM.sobe), ss = Math.sin(CAM.sobe), A0 = CAM.alvo, r = CAM.dist;
  const tras = [sg * cs, ss, cg * cs], dir = [cg, 0, -sg], cima = [-sg * ss, cs, -cg * ss], o = CAM.olho = [A0[0] + tras[0] * r, A0[1] + tras[1] * r, A0[2] + tras[2] * r], esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  CAM.vp = vezes(lente(4, 160), new Float32Array([dir[0], cima[0], tras[0], 0, dir[1], cima[1], tras[1], 0, dir[2], cima[2], tras[2], 0, -esc(dir, o), -esc(cima, o), -esc(tras, o), 1]));
}
// presa: a câmera de referência, para o que não sai do lugar
const VP_FIXA = vezes(lente(4, 160), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -DIST, 1]));
function poeCamera(u, frente, presa) { gl.uniformMatrix4fv(u.uVP, false, presa ? VP_FIXA : CAM.vp); if (u.uOlho) gl.uniform3fv(u.uOlho, CAM.olho); if (u.uFrente) gl.uniform1f(u.uFrente, frente); }
