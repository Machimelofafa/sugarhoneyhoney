// ===================================================================
// Câmera: na fase ela anda junto com o herói, de lado e um pouco de cima, mudando de ângulo conforme o piso. "Visão geral" põe a
// câmera onde estava a da abertura: a fase inteira no enquadramento do vídeo. Arrastar gira em volta; a roda aproxima.
// ===================================================================
const visao = { giro: 0, sobe: 0, zoom: 1, geral: false, pronta: false, arrasto: null, guarda: null };
const CAM = { alvo: [0, 3.46, -5], dist: 42.34, giro: 0, frente: 0, casa: [0, 0, 36], solta: false, sobe: 0.2525, tan: 0.1425, olho: [0, 14, 36], cima: [0, 1, 0] };
const GERAL3 = { alvo: [0, 3.46, -5], dist: 42.34, giro: 0, sobe: 0.2525, tan: 0.1425, raio: 17 };       // a câmera da abertura
const FECHADA = 0.29;                                         // meia abertura da lente que acompanha o herói (tangente)
// giro, altura e distância da câmera em cada piso: ela fica do lado para onde ele vai, para se ver o rosto
const ANGULO = { pier: [-0.42, 0.17, 12], fosso: [-0.3, 0.2, 12.6], escadaE: [0.1, 0.16, 12], patamar: [0.34, 0.14, 11.6], esteira: [0.36, 0.16, 11.6], vfloor: [0.34, 0.16, 12], crocLedge: [0.42, 0.24, 12], ledgeR: [0.3, 0.2, 13], rolante: [-0.12, 0.13, 13.2], roof: [-0.34, 0.13, 12.4] };
const DO_LADO_DA_GRADE = [0.5, 0.15, 12.8];                    // da rolante até a grade: do lado de cá dela, que assim se vê aberta, com o alçapão junto
let lado3 = -1, chaveCam = '';
// ---------- a mão do jogador: quanto ela pode mudar de cada plano. O que ele ajusta na fase não entra nos planos da montagem, e volta depois ----------
const LIMITES = {
  jogo: { giro: 1.15, sobe: [-0.12, 0.95], zoom: [0.45, 1.6] }, palco: { giro: 0.6, sobe: [-0.12, 0.5], zoom: [0.75, 1.25] }, close: { giro: 0.34, sobe: [-0.16, 0.2], zoom: [0.8, 1] },
  par: { giro: 0.3, sobe: [-0.05, 0.25], zoom: [0.92, 1.25] }, olhos: { giro: 0.4, sobe: [-0.2, 0.25], zoom: [0.75, 1.05] }, paineis: { giro: 0.4, sobe: [-0.15, 0.3], zoom: [0.85, 1.25] }, logo: { giro: 0.3, sobe: [-0.12, 0.2], zoom: [0.85, 1.2] }, over: { giro: 1.15, sobe: [-0.3, 0.6], zoom: [0.6, 1.4] },
};
function limites() { const it = montagem.item, t = it ? it.tipo : ''; return LIMITES[t === 'close' || t === 'olhos' || t === 'paineis' || t === 'logo' ? t : t === 'duo' || t && it.nome === 'gesto' ? 'par' : t ? 'palco' : state === 'title' ? 'olhos' : state === 'win' ? 'logo' : state === 'over' ? 'over' : 'jogo']; }
const cabeNaMao = () => { const l = limites(); visao.giro = clamp(visao.giro, -l.giro, l.giro); visao.sobe = clamp(visao.sobe, l.sobe[0], l.sobe[1]); visao.zoom = clamp(visao.zoom, l.zoom[0], l.zoom[1]); };
const zeraVisao = () => { visao.giro = visao.sobe = 0; visao.zoom = 1; if (visao.arrasto && visao.arrasto.andou) visao.arrasto = null; };
const chavePlano = () => { const it = montagem.item; return it ? it.tipo + (it.nome || '') + it.a : state === 'over' && stateT >= 40 ? 'coração' : state; };
function trocaPlano(antes) {
  const jogo = state === 'play' && !montagem.item; if (state === 'play' && montagem.item && antes === 'play') visao.guarda = { giro: visao.giro, sobe: visao.sobe, zoom: visao.zoom }; else if (state !== 'play') visao.guarda = null;
  zeraVisao(); if (jogo && visao.guarda) { Object.assign(visao, visao.guarda); visao.guarda = null; }
}
// ---------- enquadrar: de um ângulo dado, onde a câmera fica para que os pontos caibam em kx × ky da tela, com o meio deles em (ox, oy) ----------
function enquadra(pts, { giro, sobe, tan = FECHADA, kx = 0.8, ky = 0.8, ox = 0, oy = 0, min = 0 }) {
  const cs = Math.cos(sobe), ss = Math.sin(sobe), cg = Math.cos(giro), sg = Math.sin(giro), f = [sg * cs, ss, cg * cs], r = [cg, 0, -sg], u = [-sg * ss, cs, -cg * ss], tx = tan * telaGL.width / telaGL.height, q = pts.map(p => [V.ponto(p, r), V.ponto(p, u), V.ponto(p, f)]);
  const meio = k => { const v = q.map(p => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; }, c = meio(2); let a = meio(0), b = meio(1), d = min;
  for (let n = 0; n < 6; n++) {                                // o que está mais perto aparece maior: acerta o meio e a distância juntos
    d = min; for (const p of q) d = Math.max(d, p[2] - c + Math.abs(p[0] - a) / (tx * kx), p[2] - c + Math.abs(p[1] - b) / (tan * ky)); const X = q.map(p => (p[0] - a) / (d - p[2] + c)), Y = q.map(p => (p[1] - b) / (d - p[2] + c)); a += (Math.min(...X) + Math.max(...X)) / 2 * d; b += (Math.min(...Y) + Math.max(...Y)) / 2 * d;
  }
  a -= ox * tx * d; b -= oy * tan * d; return { alvo: [0, 1, 2].map(i => r[i] * a + u[i] * b + f[i] * c), dist: d, giro, sobe, tan };
}
const caixaDe = (p, w = 0.72, h = 3.25) => [[p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], [p[0] - w, p[1] + h, p[2]], [p[0] + w, p[1] + h, p[2]]];
// os cantos do corpo que está à mostra: os limites de cada pose, no lugar, no tamanho e no giro em que ela é desenhada
const medidas3 = {};
function limitesDaPose(id) { if (medidas3[id]) return medidas3[id]; const Q = FILME.q[id]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [, , , w, h, ox, oy] of Q.l) { x0 = Math.min(x0, (ox - Q.a[0]) * Q.e); x1 = Math.max(x1, (ox + w - Q.a[0]) * Q.e); y0 = Math.min(y0, (Q.a[1] - oy - h) * Q.e); y1 = Math.max(y1, (Q.a[1] - oy) * Q.e); } return medidas3[id] = [x0, x1, y0, y1]; }
function cantosDoAtor(e) { const m = M4.poe(e.p, giroDoAtor(e), [e.vira ? -PT3 : PT3, PT3, PT3]), r = []; for (const id of e.filme) { const [x0, x1, y0, y1] = limitesDaPose(id), d = e.desl && e.desl[id] || [0, 0]; for (const x of [x0, x1]) for (const y of [y0, y1]) r.push(M4.aplica(m, [x + d[0], y + d[1], 0])); } return r; }
let quadroDuo = null;                                         // o casal: a caixa anda macia de uma pose para a outra, mas nunca deixa a pose do momento de fora
function cantosDuo(novo) { const c = cantosDoAtor(ator3.duo); if (novo || !quadroDuo) quadroDuo = c.map(p => p.slice()); else quadroDuo = quadroDuo.map((p, i) => V.mix(p, c[i], 1 - Math.exp(-(cena.dt || 0) * 4.5))); return [...c, ...quadroDuo]; }

const PLANOS3 = {                                              // os planos do roteiro (87-roteiro3d.js), medidos sobre os quadros do vídeo
  salto(v) { return v < 172 ? { alvo: [2.75, FOSSO3 + 2.05, -1.05], dist: 8.4, giro: -0.1, sobe: 0.07 } : { alvo: [colX(61, -1.05) + 1.1, FOSSO3 + 1.45, -1.05], dist: mix(7.9, 7.5, suave(v, 172, 207)), giro: mix(0.1, 0, suave(v, 172, 207)), sobe: 0.06 }; },
  chegada(v) { return { alvo: [-3.7, MEIO + 1.05, -3.6], dist: 11.8, giro: mix(0.2, 0.1, suave(v, 353, 412)), sobe: 0.12 }; },
  moca(v) { return { alvo: [colX(30, ZTETO) + 0.45, TETO + 1.35, ZTETO], dist: 7.4, giro: mix(0.12, -0.02, suave(v, 417, 477)), sobe: 0.05 }; },
  passeio(v) { return { alvo: [-5.1, TETO + 1.35, ZTETO], dist: 7.6, giro: mix(-0.02, 0.1, suave(v, 1369, 1474)), sobe: 0.05 }; },
  conjunto() { return GERAL3; }, volta() { return GERAL3; },
  gesto(v, novo) { const l = elencoAgora().map(a => ator3[a.quem]).filter(e => e && e.filme); return enquadra([...l.flatMap(cantosDoAtor), [VAO_X[0], TETO, ZTETO], [VAO_X[1], TETO, ZTETO], ...caixaDe(V.soma(lugarDuo(), [-90 * PT3, 0, 0])), ...caixaDe(V.soma(lugarDuo(), [22 * PT3, 0, 0]))], { giro: mix(0.1, -0.12, suave(v, 1933, 1988)), sobe: 0.07, kx: 0.8, ky: creditosOn ? 0.52 : 0.62, oy: creditosOn ? -0.36 : -0.12 }); },
};
function destinoCamera(novo) {
  const it = montagem.item, tipo = it ? it.tipo : '', bal = (a, b) => [a * Math.sin(cena.t * 0.45), b * Math.sin(cena.t * 0.31 + 1)], frente = (dist, g, s, tan = FECHADA) => { const [bg, bs] = bal(g, s); return { alvo: [0, 0, 0], dist, giro: bg, sobe: bs, tan, vel: 4, raio: 9 }; };
  if (tipo === 'close') return frente(5.3 / FECHADA, 0.1, 0.03);
  if (tipo === 'olhos' || !tipo && state === 'title') return frente(5.3 / FECHADA, 0.13, 0.06);
  if (state === 'over' && stateT >= 40) return Object.assign(frente(4.6 / FECHADA, 0.5, 0.08), { sobe: 0.1 });
  if (tipo === 'paineis') { const c = palco.caixas[0], u = suave(montagem.t, 0, 100); return { alvo: [c.x0 + c.c * 2, c.y - 1.12, c.z], dist: mix(6.7, 6.35, u), giro: mix(0.16, 0, u), sobe: mix(-0.03, 0.02, u), tan: FECHADA, vel: 1e3, raio: 6 }; }
  if (tipo === 'geral') return Object.assign({ vel: 1e3 }, GERAL3);
  if (tipo === 'cena') return Object.assign({ tan: FECHADA, vel: 1e3, raio: 9 }, PLANOS3[it.nome](quadroVideo(), novo));
  if (state === 'win' && ator3.duo && ator3.duo.filme) { const u = suave(montagem.t, 0, 280); return Object.assign(enquadra(cantosDuo(novo), { giro: mix(-0.36, 0.3, u), sobe: mix(0.12, 0.04, u), kx: 0.8, ky: 0.74, oy: -0.04, min: 7.2 }), { vel: 1e3, raio: 9 }); }
  if (visao.geral) { const [a, b] = bal(0.02, 0.006); return Object.assign({}, GERAL3, { giro: a, sobe: GERAL3.sobe + b, vel: 3 }); }
  const e = ator3.hero, p = e ? e.p : [6, 0, -1], cai = hero.state === 'trap' || hero.state === 'abismo' || hero.state === 'sink', [a, b] = bal(0.02, 0.008);
  // o raio e o resgate: os dois e o vão no quadro, com um lugar embaixo para a legenda
  if (p[1] > TETO - 1.5 && hero.x < 84 && (raio || vao.aberto) && !cai) return Object.assign(enquadra([...caixaDe([colX(girl.x, ZTETO), TETO, ZTETO], 0.8, 2.9), ...caixaDe([p[0], TETO, p[2]]), [(VAO_X[0] + VAO_X[1]) / 2, TETO + (raio ? 3.9 : 0), ZTETO]], { giro: 0.12 + a, sobe: 0.1 + b, kx: 0.82, ky: 0.6, oy: raio ? 0 : 0.2, min: 10.5 }), { vel: raio ? 5 : 3.2, raio: 10 });
  const perto = e && e.piso === 'roof' && hero.x > (GRADE.x0 + GRADE.x1) / 2 - 8, [g, s, d] = perto ? DO_LADO_DA_GRADE : ANGULO[e ? e.piso : 'pier'] || ANGULO.pier; let x = p[0] + lado3 * 1.35, y = p[1] + 1.75; if (perto) x = Math.max(p[0] - 1.35, -0.4);
  if (cai) y = Math.max(y, p[1] + 1.4);
  return { alvo: [clamp(x, -6.4, 7), y, p[2]], dist: d, giro: g + a, sobe: s + b, tan: FECHADA, vel: 3.2, raio: 10 };
}
function moveCamera(dt) {
  const it = montagem.item, chave = chavePlano(), novo = chave !== chaveCam, vinha = chaveCam; if (novo) trocaPlano(vinha); chaveCam = chave; cabeNaMao(); if (state === 'play') lado3 = mix(lado3, hero.dir, 1 - Math.exp(-dt * 1.6));
  if (it && it.tipo === 'logo' || state === 'win' && winData && winData.fimT >= 0) { cameraLogo(it ? quadroVideo() : LOGO.a + 200); visao.pronta = false; return; }
  let corta = novo || !visao.pronta; CAM.cima = [0, 1, 0]; const d = destinoCamera(corta), base = d.giro; d.giro += visao.giro; d.sobe += visao.sobe; d.dist *= visao.zoom; CAM.raio = d.raio;
  if (corta && state === 'play' && !it && !visao.geral && vinha.startsWith('closemaos')) { Object.assign(CAM, { alvo: V.soma(d.alvo, [-1.5, 1.4, 0]), dist: d.dist * 1.9, giro: d.giro - 0.5, sobe: d.sobe + 0.16, tan: d.tan }); corta = false; }     // a fase começa: a câmera desce até o herói
  const f = corta ? 1 : 1 - Math.exp(-dt * (visao.arrasto ? Math.max(12, d.vel) : d.vel)), fy = corta ? 1 : 1 - Math.exp(-dt * d.vel * 1.5); CAM.frente = mix(CAM.frente, base, corta ? 1 : 1 - Math.exp(-dt * d.vel)); for (const k of ['dist', 'giro', 'sobe', 'tan']) CAM[k] = mix(CAM[k], d[k], f); CAM.alvo = [mix(CAM.alvo[0], d.alvo[0], f), mix(CAM.alvo[1], d.alvo[1], fy), mix(CAM.alvo[2], d.alvo[2], f)]; visao.pronta = true;
  CAM.solta = it && it.tipo === 'geral' || state === 'win'; CAM.casa = V.soma(CAM.alvo, [Math.sin(CAM.frente) * CAM.dist, 0, Math.cos(CAM.frente) * CAM.dist]);      // onde a câmera estaria sem o arrasto: é para lá que os atores se voltam
  const cs = Math.cos(CAM.sobe), t = treme3 * 0.12; CAM.olho = V.soma(CAM.alvo, [Math.sin(CAM.giro) * cs * CAM.dist + Math.sin(cena.t * 71) * t, Math.sin(CAM.sobe) * CAM.dist + Math.sin(cena.t * 83) * t, Math.cos(CAM.giro) * cs * CAM.dist]);
}
// golpes, quedas e o raio sacodem a câmera
let treme3 = 0, hpAntes = 4;
function passoTremor(dt) { treme3 = Math.max(0, treme3 - dt * 3.2); if (hero.hp < hpAntes) treme3 = 1; hpAntes = hero.hp; if (estouros.some(e => e.t < 2)) treme3 = Math.max(treme3, 0.6); if (raio && raio.t >= 0 && raio.t < 12) treme3 = Math.max(treme3, 1.6 - raio.t * 0.08); }
// o letreiro do fim: a câmera sai do pingo vermelho do "i" e abre até ele inteiro, visto de baixo, como no vídeo
function cameraLogo(v) {                              // recua do pingo até o letreiro inteiro, como no vídeo; as letras estão deitadas (z é o alto)
  const R = letreiro3.rota, n = R.length, f = clamp(v, R[0][0], R[n - 1][0]); let i = 0; while (i < n - 2 && f > R[i + 1][0]) i++;
  const h = R[i + 1][0] - R[i][0], t = (f - R[i][0]) / h, val = (j, k) => k === 3 ? Math.log(R[j][k]) : R[j][k], incl = (j, k) => { if (j < 1) return (val(1, k) - val(0, k)) / (R[1][0] - R[0][0]); if (j > n - 2) return 0; const a = (val(j, k) - val(j - 1, k)) / (R[j][0] - R[j - 1][0]), b = (val(j + 1, k) - val(j, k)) / (R[j + 1][0] - R[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const q = k => val(i, k) * (1 + 2 * t) * (1 - t) * (1 - t) + incl(i, k) * h * t * (1 - t) * (1 - t) + val(i + 1, k) * t * t * (3 - 2 * t) + incl(i + 1, k) * h * t * t * (t - 1);
  const parado = suave(v, R[n - 1][0] - 12, R[n - 1][0] + 30), G = letreiro3.escala, a = [q(1) * G, q(2) * G, 0.5 * G], d = Math.exp(q(3)) * visao.zoom * G, ph = clamp(q(4) + visao.sobe, 0.15, 1.5), th = q(5) - visao.giro + 0.02 * Math.sin(cena.t * 0.4) * parado, ro = q(6);
  const para = [-Math.cos(ph) * Math.sin(th), Math.cos(ph) * Math.cos(th), -Math.sin(ph)], lado = [Math.cos(th), Math.sin(th), 0], cima = [-Math.sin(ph) * Math.sin(th), Math.sin(ph) * Math.cos(th), Math.cos(ph)];
  Object.assign(CAM, { alvo: a, tan: letreiro3.tan, giro: 0, sobe: 0, dist: d, raio: 42, cima: cima.map((c, j) => c * Math.cos(ro) - lado[j] * Math.sin(ro)), olho: a.map((c, j) => c - para[j] * d) });
}
