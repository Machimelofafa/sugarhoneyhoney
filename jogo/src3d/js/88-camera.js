// ===================================================================
// Câmera: na fase ela anda junto com o herói, de lado e um pouco de cima, mudando de ângulo conforme o piso. "Visão geral" põe a
// câmera onde estava a da abertura: a fase inteira no enquadramento do vídeo. Arrastar gira em volta; a roda aproxima.
// ===================================================================
const visao = { giro: 0, sobe: 0, zoom: 1, geral: false, pronta: false, arrasto: null };
const CAM = { alvo: [0, 3.46, -5], dist: 42.34, giro: 0, frente: 0, casa: [0, 0, 36], solta: false, sobe: 0.2525, tan: 0.1425, olho: [0, 14, 36], cima: [0, 1, 0] };
const GERAL3 = { alvo: [0, 3.46, -5], dist: 42.34, giro: 0, sobe: 0.2525, tan: 0.1425, raio: 17 };       // a câmera da abertura
const FECHADA = 0.29;                                         // meia abertura da lente que acompanha o herói (tangente)
// giro, altura e distância da câmera em cada piso: ela fica do lado para onde ele vai, para se ver o rosto
const ANGULO = { pier: [-0.42, 0.17, 12], fosso: [-0.3, 0.2, 12.6], escadaE: [0.1, 0.16, 12], patamar: [0.34, 0.14, 11.6], esteira: [0.36, 0.16, 11.6], vfloor: [0.34, 0.16, 12], crocLedge: [0.42, 0.24, 12], ledgeR: [0.3, 0.2, 13], rolante: [-0.12, 0.13, 13.2], roof: [-0.34, 0.13, 12.4] };
let lado3 = -1, chaveCam = '';
function destinoCamera() {
  const it = montagem.item, tipo = it ? it.tipo : '', bal = (a, b) => [a * Math.sin(cena.t * 0.45), b * Math.sin(cena.t * 0.31 + 1)], frente = (dist, g, s, tan = FECHADA) => { const [bg, bs] = bal(g, s); return { alvo: [0, 0, 0], dist, giro: bg, sobe: bs, tan, vel: 4, raio: 9 }; };
  if (tipo === 'close') return Object.assign(frente(5.3 / FECHADA, 0.17, 0.05), { alvo: [0, 0, 0] });
  if (tipo === 'olhos' || !tipo && state === 'title') return frente(5.3 / FECHADA, 0.13, 0.06);
  if (state === 'over' && stateT >= 40) return Object.assign(frente(4.6 / FECHADA, 0.5, 0.08), { sobe: 0.1 });
  if (tipo === 'paineis') { const c = palco.caixas[0], u = suave(montagem.t, 0, 100); return { alvo: [c.x0 + c.c * 2, c.y, c.z], dist: mix(9.6, 7.6, u), giro: mix(-0.55, 0.25, u), sobe: mix(-0.14, 0.02, u), tan: FECHADA, vel: 1e3, raio: 6 }; }
  if (tipo === 'geral') { const u = suave(montagem.t, 0, 165), k = 1 - u; return Object.assign({}, GERAL3, { giro: 0.75 * k, sobe: 0.2525 + 0.13 * k, dist: mix(33, 42.34, u), alvo: [k * 0.6, 3.46 + k * 0.4, -5], vel: 1e3 }); }
  if (state === 'win') { const p = ator3.duo ? ator3.duo.p : [0, TETO, ZTETO], x = ator3.duo ? ator3.duo.meio : 0, u = suave(montagem.t, 0, 280); return { alvo: [x, p[1] + mix(1.35, 1.6, u), p[2]], dist: mix(11.8, 7.4, u), giro: mix(-0.62, 0.42, u), sobe: mix(0.22, 0.05, u), tan: FECHADA, vel: 1e3, raio: 9 }; }
  if (visao.geral) { const [a, b] = bal(0.02, 0.006); return Object.assign({}, GERAL3, { giro: a, sobe: GERAL3.sobe + b, vel: 3 }); }
  const e = ator3.hero, p = e ? e.p : [6, 0, -1], [g, s, d] = ANGULO[e ? e.piso : 'pier'] || ANGULO.pier, [a, b] = bal(0.02, 0.008); let x = p[0] + lado3 * 1.35, y = p[1] + 1.75, dist = d, giro = g;
  if (raio) { x = mix(p[0], (VAO_X[0] + VAO_X[1]) / 2, 0.6); y += 0.7; dist = 14.5; giro = 0.1; }
  if (hero.state === 'trap' || hero.state === 'abismo' || hero.state === 'sink') y = Math.max(y, p[1] + 1.4);
  return { alvo: [clamp(x, -6.4, 7), y, p[2]], dist, giro: giro + a, sobe: s + b, tan: FECHADA, vel: 3.2, raio: 10 };
}
function moveCamera(dt) {
  const it = montagem.item, chave = it ? it.tipo + (it.nome || '') + it.a : state === 'over' && stateT >= 40 ? 'coração' : state, novo = chave !== chaveCam, vinha = chaveCam; chaveCam = chave; if (state === 'play') lado3 = mix(lado3, hero.dir, 1 - Math.exp(-dt * 1.6));
  if (it && it.tipo === 'logo' || state === 'win' && winData && winData.fimT >= 0) { cameraLogo(it ? quadroVideo() : LOGO.a + 200); visao.pronta = false; return; }
  CAM.cima = [0, 1, 0]; const d = destinoCamera(), base = d.giro; d.giro += visao.giro; d.sobe += visao.sobe; d.dist *= visao.zoom; CAM.raio = d.raio;
  let corta = novo || !visao.pronta; if (corta && state === 'play' && !it && !visao.geral && vinha.startsWith('closemaos')) { Object.assign(CAM, { alvo: V.soma(d.alvo, [-1.5, 1.4, 0]), dist: d.dist * 1.9, giro: d.giro - 0.5, sobe: d.sobe + 0.16, tan: d.tan }); corta = false; }     // a fase começa: a câmera desce até o herói
  const f = corta ? 1 : 1 - Math.exp(-dt * (visao.arrasto ? Math.max(12, d.vel) : d.vel)), fy = corta ? 1 : 1 - Math.exp(-dt * d.vel * 1.5); CAM.frente = mix(CAM.frente, base, corta ? 1 : 1 - Math.exp(-dt * d.vel)); for (const k of ['dist', 'giro', 'sobe', 'tan']) CAM[k] = mix(CAM[k], d[k], f); CAM.alvo = [mix(CAM.alvo[0], d.alvo[0], f), mix(CAM.alvo[1], d.alvo[1], fy), mix(CAM.alvo[2], d.alvo[2], f)]; visao.pronta = true;
  CAM.solta = it && it.tipo === 'geral' || state === 'win'; CAM.casa = V.soma(CAM.alvo, [Math.sin(CAM.frente) * CAM.dist, 0, Math.cos(CAM.frente) * CAM.dist]);      // onde a câmera estaria sem o arrasto: é para lá que os atores se voltam
  const cs = Math.cos(CAM.sobe), t = treme3 * 0.12; CAM.olho = V.soma(CAM.alvo, [Math.sin(CAM.giro) * cs * CAM.dist + Math.sin(cena.t * 71) * t, Math.sin(CAM.sobe) * CAM.dist + Math.sin(cena.t * 83) * t, Math.cos(CAM.giro) * cs * CAM.dist]);
}
// golpes, quedas e o raio sacodem a câmera
let treme3 = 0, hpAntes = 4;
function passoTremor(dt) { treme3 = Math.max(0, treme3 - dt * 3.2); if (hero.hp < hpAntes) treme3 = 1; hpAntes = hero.hp; if (estouros.some(e => e.t < 2)) treme3 = Math.max(treme3, 0.6); if (raio && raio.t < 12) treme3 = Math.max(treme3, 1.6 - raio.t * 0.08); }
// o letreiro do fim: a câmera sai do pingo vermelho do "i" e abre até ele inteiro, visto de baixo, como no vídeo
function cameraLogo(v) {
  const u = clamp((v - LOGO.a) / 62, 0, 1), q = 1 - Math.pow(1 - u, 2.6), k = suave(q, 0.05, 0.8), c = letreiro3.cam, a = V.mix(letreiro3.pingo, c.alvo, suave(q, 0, 1)), d = mix(0.8, c.d, q) * visao.zoom, el = mix(0.02, c.el, k) + visao.sobe, az = mix(0, c.az, k) + visao.giro + 0.03 * Math.sin(cena.t * 0.4) * k, r = mix(0, c.r, suave(q, 0.1, 0.9));
  Object.assign(CAM, { alvo: a, tan: c.tan, giro: az, sobe: el, dist: d, raio: 7, cima: [-Math.sin(r), Math.cos(r), 0], olho: V.soma(a, [Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d]) });
}
