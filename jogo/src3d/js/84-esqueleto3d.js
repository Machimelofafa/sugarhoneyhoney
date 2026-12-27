// ===================================================================
// Esqueleto: cada pose foi medida em cima de um quadro do vídeo (84-poses3d.js). Aqui ela vira o giro de cada osso; os ossos têm
// comprimento fixo, então o que no quadro parece curto demais está apontando para a câmera ou para o fundo.
// ===================================================================
const [BACIA, VENTRE, PEITO, PESCOCO, CABECA, BRD, AND, MAD, BRE, ANE, MAE, CXD, CND, PED, CXE, CNE, PEE] = Array.from({ length: 17 }, (_, i) => i);
const Q4 = {
  // giro que leva os eixos do mundo a x, y, z (ortonormais)
  eixos(x, y, z) {
    const [a, b, c, d, e, f, g, h, i] = [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]], t = a + e + i; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(f - h) / s, (g - c) / s, (b - d) / s, s / 4]; } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (d + b) / s, (g + c) / s, (f - h) / s]; } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(d + b) / s, s / 4, (h + f) / s, (g - c) / s]; } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(g + c) / s, (h + f) / s, s / 4, (b - d) / s]; } return q;
  },
  gira(q, v) { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)]; },
  vezes: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  eixo: (e, a) => { const s = Math.sin(a / 2); return [e[0] * s, e[1] * s, e[2] * s, Math.cos(a / 2)]; },
  mix(a, b, t) { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, r = [0, 1, 2, 3].map(i => a[i] * (1 - t) + b[i] * s), l = Math.hypot(...r) || 1; return r.map(v => v / l); },
  // corpo com o alto em `cima`, virado para o ângulo g (0 = de frente para a câmera, 90 = para a direita)
  rumo(cima, g) { const y = V.norma(cima), a = g * Math.PI / 180, f = [Math.sin(a), 0, Math.cos(a)], x = V.norma(V.cruz(y, f)); return Q4.eixos(x, y, V.cruz(x, y)); },
  // osso apontado para d (o osso em repouso aponta para baixo), com a dobradiça perto de h
  osso(d, h) { const y = V.vezes(V.norma(d), -1); let x = V.tira(h, V.vezes(y, V.ponto(h, y))); if (Math.hypot(...x) < 0.05) x = V.cruz(y, [0, 0, 1]); x = V.norma(x); return Q4.eixos(x, y, V.cruz(x, y)); },
};
// Pose medida → giros. As medidas estão em células do quadro (y para baixo); p.e = pontos do corpo por célula; p.o = [x, y] do pé no quadro.
//   q: [x, y, para onde a bacia aponta], t: [x, y da base do pescoço, para onde o peito aponta, profundidade], c: [para onde olha, inclinação para a direita, para a câmera]
//   d, e: braço direito e esquerdo [cotovelo, punho]; pd, pe: pernas [joelho, tornozelo, rumo do pé, bico para baixo]; cada junta: [x, y, sinal]: 1 = vem para a câmera, -1 = vai para o fundo
//   m: [dedos da direita, da esquerda] fechados de 0 a 1; k: alto da bacia; v: altura do ponto mais baixo (sem isso, encosta no chão)
function montaPose(p, quem) {
  const C = CORPO3[quem], e = p.e, em = a => [(a[0] - p.o[0]) * e, (p.o[1] - a[1]) * e], q = [], b = em(p.q), n = em(p.t), raiz = [b[0], b[1], (p.q[3] || 0) * e], [cin, pei, pes, cab] = C.col, tz = (p.t[3] || 0) * e, s = V.norma([n[0] - b[0], n[1] - b[1], tz]);
  q[BACIA] = Q4.rumo(p.k || V.mix([0, 1, 0], s, 0.45), p.q[2]); const j1 = V.soma(raiz, Q4.gira(q[BACIA], [0, cin, 0])); const gm = (p.q[2] + p.t[2]) / 2; q[VENTRE] = Q4.rumo(s, gm); const j2 = V.soma(j1, Q4.gira(q[VENTRE], [0, pei - cin, 0])), alvo = V.soma(raiz, V.vezes(s, pes)); q[PEITO] = Q4.rumo(V.mix(s, V.norma(V.tira(alvo, j2)), 0.6), p.t[2]);
  const r = Math.PI / 180, c = p.c || [p.t[2], 0, 0]; q[CABECA] = Q4.rumo([Math.sin(c[1] * r), Math.cos(c[1] * r), Math.sin((c[2] || 0) * r)], c[0]); q[PESCOCO] = Q4.mix(q[PEITO], q[CABECA], 0.5);
  const elo = (de, a, L) => { const m = em(a), dx = m[0] - de[0], dy = m[1] - de[1], z = (a[2] || 0) * Math.sqrt(Math.max(0, L * L - dx * dx - dy * dy)) + (Math.abs(a[2] || 0) > 1 ? Math.sign(a[2]) * (Math.abs(a[2]) - 1) * L : 0); return V.norma([dx, dy, z]); };
  [[p.d, BRD, -1], [p.e2, BRE, 1]].forEach(([w, k, l]) => {
    const o = V.soma(j2, Q4.gira(q[PEITO], [C.omb[0] * l, C.omb[1] - pei, C.omb[2]])), d1 = elo(o, w[0], C.br), d2 = elo(V.soma(o, V.vezes(d1, C.br)), w[1], C.an), x = V.cruz(d2, d1), ref = Q4.gira(q[PEITO], [1, 0, 0]), h = Math.hypot(...x), dob = V.norma(V.soma(V.vezes(x, 1), V.vezes(ref, 0.12)));
    q[k] = Q4.osso(d1, h < 0.02 ? ref : dob); q[k + 1] = Q4.osso(d2, h < 0.02 ? ref : dob); q[k + 2] = w[2] ? Q4.vezes(q[k + 1], Q4.eixo([0, 1, 0], (w[2][0] || 0) * r * -l)) : q[k + 1]; if (w[2] && w[2][1]) q[k + 2] = Q4.vezes(q[k + 2], Q4.eixo([0, 0, 1], w[2][1] * r * -l));
  });
  [[p.pd, CXD, -1], [p.pe, CXE, 1]].forEach(([w, k, l]) => {
    const o = V.soma(raiz, Q4.gira(q[BACIA], [C.q * l, 0, 0])), d1 = elo(o, w[0], C.cx), d2 = elo(V.soma(o, V.vezes(d1, C.cx)), w[1], C.cn), ref = Q4.gira(q[BACIA], [1, 0, 0]); let x = V.cruz(d1, d2); const h = Math.hypot(...x); if (V.ponto(x, ref) < 0) x = V.vezes(x, 0.15); x = V.norma(V.soma(x, V.vezes(ref, 0.25)));
    q[k] = Q4.osso(d1, h < 0.02 ? ref : x); q[k + 1] = Q4.osso(d2, h < 0.02 ? ref : x); const rumo = w[2] === undefined ? p.q[2] : w[2], pt = (w[3] || 0) * r, a = rumo * r, z = [Math.sin(a) * Math.cos(pt), -Math.sin(pt), Math.cos(a) * Math.cos(pt)], ex = V.norma(V.cruz([0, 1, 0], z)); q[k + 2] = Q4.eixos(ex, V.cruz(z, ex), z);
  });
  return { raiz, q, dedos: (p.m || [0.85, 0.85]).slice(), v: p.v };
}
// a mesma pose virada para o outro lado: troca direita e esquerda, como o vídeo faz ao espelhar o quadro
function espelhaPose(p) { const m = q => [q[0], -q[1], -q[2], q[3]], q = p.q.map(m); for (const [a, b] of [[BRD, BRE], [AND, ANE], [MAD, MAE], [CXD, CXE], [CND, CNE], [PED, PEE]]) { const t = q[a]; q[a] = q[b]; q[b] = t; } return { raiz: [-p.raiz[0], p.raiz[1], p.raiz[2]], q, dedos: [p.dedos[1], p.dedos[0]], v: p.v }; }
function mixPose(a, b, t) { return { raiz: V.mix(a.raiz, b.raiz, t), q: a.q.map((v, i) => Q4.mix(v, b.q[i], t)), dedos: [mix(a.dedos[0], b.dedos[0], t), mix(a.dedos[1], b.dedos[1], t)], v: mix(a.v || 0, b.v || 0, t) }; }
// onde fica cada junta, dado o giro de cada osso; assenta o corpo no chão
function juntas(p, quem) {
  const C = CORPO3[quem], q = p.q, J = [], [cin, pei, pes, cab] = C.col, vai = (a, i, v) => V.soma(a, Q4.gira(q[i], v)); J[BACIA] = p.raiz; J[VENTRE] = vai(J[BACIA], BACIA, [0, cin, 0]); J[PEITO] = vai(J[VENTRE], VENTRE, [0, pei - cin, 0]); J[PESCOCO] = vai(J[PEITO], PEITO, [0, pes - pei, 0]); J[CABECA] = vai(J[PESCOCO], PESCOCO, [0, cab - pes, 0]);
  const alto = Q4.gira(q[PEITO], [0, 1, 0]); for (const [k, l] of [[BRD, -1], [BRE, 1]]) { const sobe = Math.max(0, 0.15 - V.ponto(Q4.gira(q[k], [0, 1, 0]), alto)) * C.omb[0] * 0.24; J[k] = vai(J[PEITO], PEITO, [(C.omb[0] - sobe * 0.5) * l, C.omb[1] - pei + sobe, C.omb[2]]); J[k + 1] = vai(J[k], k, [0, -C.br, 0]); J[k + 2] = vai(J[k + 1], k + 1, [0, -C.an, 0]); }
  let y = 1e9; const ve = a => { y = Math.min(y, a[1]); }; for (const [k, l] of [[CXD, -1], [CXE, 1]]) { J[k] = vai(J[BACIA], BACIA, [C.q * l, 0, 0]); J[k + 1] = vai(J[k], k, [0, -C.cx, 0]); J[k + 2] = vai(J[k + 1], k + 1, [0, -C.cn, 0]); ve(vai(J[k + 2], k + 2, [0, -C.pe, C.ponta * 0.8])); ve(vai(J[k + 2], k + 2, [0, -C.pe, -C.calc])); ve(V.soma(J[k + 1], [0, -C.cx * 0.19, 0])); }
  ve(V.soma(J[BACIA], [0, -C.cx * 0.26, 0])); for (const k of [BRD, BRE]) { ve(V.soma(J[k + 1], [0, -2, 0])); ve(V.soma(J[k + 2], [0, -2, 0])); } ve(V.soma(J[CABECA], [0, -2, 0])); const s = (p.v || 0) - y; for (const j of J) j[1] += s; return J;
}
// desenha o boneco: m leva do corpo ao palco; o: { J (juntas já feitas), tinta, bal (balanço da saia), pisca }
function desenhaBoneco(quem, p, m, passada, o = {}) {
  const sombra = passada === 'sombra', fino = bonecos3[quem], B = sombra || reduz < 0.7 ? fino.sombra : fino, C = CORPO3[quem], J = o.J || juntas(p, quem), q = p.q, u = (sombra ? PCORPO_S : PCORPO).usa(), [cin, pei, pes, cab] = C.col; gl.uniformMatrix4fv(u.uM, false, m); gl.enable(gl.CULL_FACE);
  if (!sombra) { gl.uniform4fv(u.uTinta, o.tinta || [0.6, 0.6, 0.6, 0.03]); const c = TONS[ROSTOS[quem].pele][2]; gl.uniform4f(u.uPalp, c[0] / 255, c[1] / 255, c[2] / 255, o.pisca ? 1 : 0); }
  const g = C.br * 0.2; desenhaParte(u, B.tronco, [[q[BACIA], J[BACIA], [0, 0, 0]], [q[VENTRE], J[VENTRE], [0, cin, 0], g], [q[PEITO], J[PEITO], [0, pei, 0], g], [q[PESCOCO], J[PESCOCO], [0, pes, 0], g * 0.6], [q[CABECA], J[CABECA], [0, cab, 0], g * 0.5]], 1, 1); desenhaParte(u, (sombra ? B : fino).cabeca, [[q[CABECA], J[CABECA], [0, 0, 0]]], 1, 1);
  const s = C.br / 12.8 * (quem === 'girl' ? 0.88 : 1); [[BRD, 1, 0], [BRE, -1, 1]].forEach(([k, l, i]) => {
    const p1 = -C.br - C.an, f = p.dedos[i] * Math.PI * 0.52, r1 = [0, p1 - DEDO1 * s, 0], r2 = [0, p1 - DEDO2 * s, 0], q1 = Q4.vezes(q[k + 2], Q4.eixo([0, 0, 1], f * l)), q2 = Q4.vezes(q[k + 2], Q4.eixo([0, 0, 1], f * 1.95 * l)), a = V.soma(J[k + 2], Q4.gira(q[k + 2], [0, -DEDO1 * s, 0])), b = V.soma(a, Q4.gira(q1, [0, (DEDO1 - DEDO2) * s, 0]));
    desenhaParte(u, B.braco, [[q[k], J[k], [0, 0, 0]], [q[k + 1], J[k + 1], [0, -C.br, 0], g], [q[k + 2], J[k + 2], [0, p1, 0], g * 0.4], [q1, a, r1, 0.7 * s], [q2, b, r2, 0.7 * s]], l, -1);
  });
  for (const [k, l] of [[CXD, 1], [CXE, -1]]) desenhaParte(u, B.perna, [[q[k], J[k], [0, 0, 0]], [q[k + 1], J[k + 1], [0, -C.cx, 0], g * 1.35], [q[k + 2], J[k + 2], [0, -C.cx - C.cn, 0], g * 0.45]], l, -1);
  if (B.saia) desenhaParte(u, B.saia, [[q[BACIA], J[BACIA], [0, 0, 0]], [q[CXD], J[CXD], [-C.q, 0, 0]], [q[CXE], J[CXE], [C.q, 0, 0]]], 1, 1, [7.5, 16, 0.62, 0], o.bal); gl.disable(gl.CULL_FACE);
}
