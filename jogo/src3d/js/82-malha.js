// ===================================================================
// Modelador: monta malhas a partir de formas simples (caixa chanfrada, placa recortada, cano, pedra) e desenha.
// Cada vértice: posição, normal, material, cor (o 4º valor depende do material) e coordenada própria da peça.
// ===================================================================
const MAT = { piso: 0, pedra: 1, pano: 2, metal: 3, luz: 4, laca: 5, borracha: 6, nuvem: 7, terra: 8, liso: 9 };
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
class Malha {
  constructor() { this.p = []; this.q = []; this.t = []; this.n = 0; this.m = null; this.mat = 0; this.cor = [128, 128, 128, 255]; }
  pinta(mat, cor, a = 255) { this.mat = mat; const c = typeof cor === 'string' ? rgb(cor) : cor; this.cor = [c[0], c[1], c[2], a]; return this; }
  em(m) { this.m = m; return this; }                        // tudo o que vier depois sai transformado por m
  vert(p, n, u = 0, v = 0) {
    if (this.m) { const m = this.m; p = M4.aplica(m, p); n = V.norma([m[0] * n[0] + m[4] * n[1] + m[8] * n[2], m[1] * n[0] + m[5] * n[1] + m[9] * n[2], m[2] * n[0] + m[6] * n[1] + m[10] * n[2]]); }
    this.p.push(p[0], p[1], p[2], u, v); this.q.push(n[0] * 127, n[1] * 127, n[2] * 127, this.mat, ...this.cor); return this.n++;
  }
  tri(a, b, c) { this.t.push(a, b, c); }
  // quadrilátero a b c d (anti-horário visto de fora); normais por vértice ou uma só
  quad(a, b, c, d, n, uv) {
    n = n || V.norma(V.cruz(V.tira(b, a), V.tira(c, a))); const N = Array.isArray(n[0]) ? n : [n, n, n, n], U = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const k = [a, b, c, d].map((p, i) => this.vert(p, N[i], U[i][0], U[i][1])); this.tri(k[0], k[1], k[2]); this.tri(k[0], k[2], k[3]);
  }
  // caixa com as arestas chanfradas: a luz corre pela quina, como em peça de verdade
  caixa(x0, y0, z0, x1, y1, z1, b = 0.03) {
    b = Math.min(b, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01); const lo = [x0, y0, z0], hi = [x1, y1, z1], eixo = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    // canto (sx, sy, sz) encostado na face do eixo e
    const canto = (s, e) => s.map((v, i) => i === e ? (v > 0 ? hi[i] : lo[i]) : (v > 0 ? hi[i] - b : lo[i] + b)), nor = (e, s) => eixo[e].map(v => v * s);
    for (let e = 0; e < 3; e++) for (const s of [-1, 1]) {
      const u = (e + 1) % 3, v = (e + 2) % 3, c = (a, d) => { const k = [0, 0, 0]; k[e] = s; k[u] = a; k[v] = d; return canto(k, e); }, o = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)]; if (s < 0) o.reverse(); this.quad(...o, nor(e, s));
    }
    if (b < 1e-4) return this;
    for (let e = 0; e < 3; e++) { const u = (e + 1) % 3, v = (e + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) {      // chanfro ao longo do eixo e
      const k = se => { const r = [0, 0, 0]; r[e] = se; r[u] = su; r[v] = sv; return r; }, a = canto(k(-1), u), b2 = canto(k(1), u), c = canto(k(1), v), d = canto(k(-1), v), nu = nor(u, su), nv = nor(v, sv);
      if (su * sv > 0) this.quad(b2, a, d, c, [nu, nu, nv, nv]); else this.quad(a, b2, c, d, [nu, nu, nv, nv]);
    } }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const s = [sx, sy, sz], k = [0, 1, 2].map(e => this.vert(canto(s, e), nor(e, s[e]))); if (sx * sy * sz > 0) this.tri(k[0], k[1], k[2]); else this.tri(k[0], k[2], k[1]); }
    return this;
  }
  // Placa de contorno livre: `pol` no plano (u, v), de h0 a h1; leva(u, v, h) diz onde o ponto fica. aneis: [recuo, altura] da beirada até o tampo
  placa(pol, h0, h1, leva, aneis, tampo) {
    if (area2(pol) < 0) pol = pol.slice().reverse(); const O = leva(0, 0, 0), eu = V.tira(leva(1, 0, 0), O), ev = V.tira(leva(0, 1, 0), O), eh = V.tira(leva(0, 0, 1), O), vira = V.ponto(V.cruz(eu, ev), eh) < 0;
    const dir = (a, b, h) => V.norma([eu[0] * a + ev[0] * b + eh[0] * h, eu[1] * a + ev[1] * b + eh[1] * h, eu[2] * a + ev[2] * b + eh[2] * h]), n = pol.length; aneis = aneis || [[0, h1 - 0.03], [0.03, h1]];
    const linhas = [[0, h0], ...aneis].map(([r, h]) => recua(pol, r).map(p => [p[0], p[1], h])), fora = pol.map((p, i) => { const a = pol[(i + n - 1) % n], b = pol[(i + 1) % n]; return { e: V.norma([p[1] - a[1], a[0] - p[0], 0]), d: V.norma([b[1] - p[1], p[0] - b[0], 0]) }; });
    const p3 = p => leva(p[0], p[1], p[2]), q4 = (a, b, c, d, N, U) => vira ? this.quad(b, a, d, c, [N[1], N[0], N[3], N[2]], [U[1], U[0], U[3], U[2]]) : this.quad(a, b, c, d, N, U);
    let s = 0; for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, l = Math.hypot(pol[j][0] - pol[i][0], pol[j][1] - pol[i][1]), f = fora[i].d, fi = V.ponto(fora[i].e, f) > 0.75 ? V.norma(V.soma(fora[i].e, f)) : f, fj = V.ponto(fora[j].d, f) > 0.75 ? V.norma(V.soma(fora[j].d, f)) : f;
      for (let k = 0; k + 1 < linhas.length; k++) {
        const a = linhas[k][i], b = linhas[k][j], c = linhas[k + 1][j], d = linhas[k + 1][i], inc = x => { if (x <= 0) return 0; const [r0, y0] = x === 1 ? [0, h0] : aneis[x - 2], [r1, y1] = aneis[Math.min(x - 1, aneis.length - 1)]; return Math.atan2(r1 - r0, Math.max(y1 - y0, 1e-4)); };
        const ka = k === 0 ? 0 : (inc(k) + inc(k + 1)) / 2, kc = k + 2 >= linhas.length ? Math.PI / 2 * 0.96 : (inc(k + 1) + inc(k + 2)) / 2, N = (g, t) => dir(g[0] * Math.cos(t), g[1] * Math.cos(t), Math.sin(t));
        q4(p3(a), p3(b), p3(c), p3(d), [N(fi, ka), N(fj, ka), N(fj, kc), N(fi, kc)], [[s, a[2]], [s + l, b[2]], [s + l, c[2]], [s, d[2]]]);
      }
      s += l;
    }
    const topo = linhas[linhas.length - 1], nt = dir(0, 0, 1), ix = topo.map(p => this.vert(p3(p), nt, p[0], p[1])); if (tampo !== false) for (const [a, b, c] of orelhas(topo)) vira ? this.tri(ix[a], ix[c], ix[b]) : this.tri(ix[a], ix[b], ix[c]);
    return this;
  }
  piso(pol, y0, y1, b = 0.04) { return this.placa(pol, y0, y1, (x, z, h) => [x, h, z], [[0, y1 - b], [b * 0.35, y1 - b * 0.3], [b, y1]]); }
  // cano por uma linha de pontos, com as curvas arredondadas
  cano(pts, r, lados = 14, curva = 0) {
    if (curva) { const l = [pts[0]]; for (let i = 1; i + 1 < pts.length; i++) { const a = V.norma(V.tira(pts[i - 1], pts[i])), b = V.norma(V.tira(pts[i + 1], pts[i])), p = V.soma(pts[i], V.vezes(a, curva)), q = V.soma(pts[i], V.vezes(b, curva)); for (let k = 0; k <= 6; k++) { const t = k / 6; l.push(V.mix(V.mix(p, pts[i], t), V.mix(pts[i], q, t), t)); } } l.push(pts[pts.length - 1]); pts = l; }
    let ref = null, ant = null, s = 0; const n = pts.length;
    for (let i = 0; i < n; i++) {
      const t = V.norma(V.tira(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)])); if (!ref) ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const x = V.norma(V.cruz(ref, t)), y = V.cruz(t, x); ref = y; if (i) s += Math.hypot(...V.tira(pts[i], pts[i - 1]));
      const ix = []; for (let k = 0; k <= lados; k++) { const a = k / lados * Math.PI * 2, d = V.soma(V.vezes(x, Math.cos(a)), V.vezes(y, Math.sin(a))); ix.push(this.vert(V.soma(pts[i], V.vezes(d, r)), d, k / lados, s)); }
      if (ant) for (let k = 0; k < lados; k++) { this.tri(ant[k], ant[k + 1], ix[k + 1]); this.tri(ant[k], ix[k + 1], ix[k]); } ant = ix;
      if (i === 0 || i === n - 1) { const nn = V.vezes(t, i ? 1 : -1), c = this.vert(pts[i], nn), b = []; for (let k = 0; k <= lados; k++) { const a = k / lados * Math.PI * 2; b.push(this.vert(V.soma(pts[i], V.vezes(V.soma(V.vezes(x, Math.cos(a)), V.vezes(y, Math.sin(a))), r)), nn)); } for (let k = 0; k < lados; k++) i ? this.tri(c, b[k], b[k + 1]) : this.tri(c, b[k + 1], b[k]); }
    }
    return this;
  }
  // superfície nu × nv a partir de f(u, v) → ponto; as normais saem da própria forma
  folha(nu, nv, f, vira) {
    const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let n = V.norma(V.cruz(V.tira(at(i + 1, j), at(i - 1, j)), V.tira(at(i, j + 1), at(i, j - 1)))); if (vira) n = V.vezes(n, -1); ix.push(this.vert(at(i, j), n, i / nu, j / nv)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ix[j * (nu + 1) + i], b = a + 1, c = a + nu + 2, d = a + nu + 1; if (vira) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); } }
    return this;
  }
  pronta() {
    const n = this.n, b = new ArrayBuffer(n * 28), f = new Float32Array(b), s = new Int8Array(b), u8 = new Uint8Array(b); for (let i = 0; i < n; i++) { for (let k = 0; k < 5; k++) f[i * 7 + k] = this.p[i * 5 + k]; for (let k = 0; k < 4; k++) { s[i * 28 + 20 + k] = Math.round(this.q[i * 8 + k]); u8[i * 28 + 24 + k] = this.q[i * 8 + 4 + k]; } }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, false, 28, 20); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(this.t), gl.STATIC_DRAW); gl.bindVertexArray(null); const r = { vao, n: this.t.length, vertices: n }; this.p = this.q = this.t = null; return r;
  }
}
const area2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
// contorno (anti-horário) recuado para dentro
function recua(p, r) {
  if (!r) return p; const n = p.length; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], u = V.norma([q[0] - a[0], q[1] - a[1], 0]), v = V.norma([b[0] - q[0], b[1] - q[1], 0]), m = [-u[1] - v[1], u[0] + v[0]], k = m[0] * m[0] + m[1] * m[1], e = Math.min(2 / Math.max(k, 0.5), 2.2); return [q[0] + m[0] * r * e, q[1] + m[1] * r * e]; });
}
// triângulos de um contorno anti-horário qualquer (corta as "orelhas")
const junto = (a, b) => a === b || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6;                // a costura dos furos repete pontos
function orelhas(p) {
  const l = p.map((_, i) => i), r = [], c = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); let v = 0;
  while (l.length > 3 && v < p.length * p.length * 2) {
    let cortou = false; for (let i = 0; i < l.length; i++) {
      v++; const a = p[l[(i + l.length - 1) % l.length]], b = p[l[i]], d = p[l[(i + 1) % l.length]]; if (c(a, b, d) <= 1e-9) continue;
      let dentro = false; for (const k of l) { const q = p[k]; if (junto(q, a) || junto(q, b) || junto(q, d)) continue; if (c(a, b, q) >= -1e-9 && c(b, d, q) >= -1e-9 && c(d, a, q) >= -1e-9) { dentro = true; break; } } if (dentro) continue;
      r.push([l[(i + l.length - 1) % l.length], l[i], l[(i + 1) % l.length]]); l.splice(i, 1); cortou = true; break;
    }
    if (!cortou) break;
  }
  if (l.length >= 3) for (let i = 1; i + 1 < l.length; i++) r.push([l[0], l[i], l[i + 1]]); return r;
}

// ---------- o programa que desenha as malhas ----------
let PMALHA = null, PMALHA_S = null;
function montarMalhas() {
  const vs = `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aC;
uniform mat4 uM; out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU; flat out int vM;
void main() { vec4 p = uM * vec4(aP, 1.); vP = p.xyz; vN = mat3(uM) * (aN.xyz / 127.); vC = aC; vU = aU; vM = int(aN.w + .5); gl_Position = uVP * p; }`;
  PMALHA = programa(vs, GL_LUZ + `
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vU; flat in int vM; out vec4 cor; uniform vec4 uTinta; uniform float uBrilho;
void main() {
  if (uTinta.a < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > uTinta.a) discard;      // ralo: deixa ver através
  vec3 N = normalize(vN), a = lin(vC.rgb) * uTinta.rgb, V = normalize(uOlho.xyz - vP); if (!gl_FrontFacing) N = -N; vec4 r = ruido(plano(vP, N) * .31), g = ruido(plano(vP, N) * 1.7); vec3 c; float met = 0., rug = .8, pano = 0., passa = 0.;
  if (vM == ${MAT.luz}) { c = a * vC.a * 12. * uBrilho; cor = vec4(nevoa(c, vP), 1.); return; }
  if (vM == ${MAT.piso}) { a *= .72 + .5 * r.r + .16 * (g.b - .5); rug = mix(.38, .85, smoothstep(.3, .62, r.r * .7 + g.r * .3)); N = relevoN(vP, N, .9, .22, 0); N = relevoN(vP, N, 3.1, .1, 2); }
  else if (vM == ${MAT.pedra}) { float h = ruido(plano(vP, N) * .55 + vC.a * 7.3).g; a *= .55 + .75 * h + .35 * (r.r - .5); a = mix(a, a * vec3(.8, 1.05, 1.05), g.r); rug = .55 + .35 * g.r; N = relevoN(vP + vC.a * 13., N, .55, .9, 1); N = relevoN(vP, N, 1.9, .5, 0); }
  else if (vM == ${MAT.pano}) { a *= .8 + .4 * r.r; N = relevoN(vP, N, 2.7, .1, 2); rug = .95; pano = 2.2; passa = .12; }
  else if (vM == ${MAT.metal}) { met = .85; rug = mix(.28, .5, r.r) + .1 * g.a; a *= .75 + .35 * g.a; N = relevoN(vP, N, 1.3, .06, 0); }
  else if (vM == ${MAT.laca}) { rug = .22 + .1 * r.r; }
  else if (vM == ${MAT.borracha}) { a *= .85 + .3 * r.r; rug = .5 + .25 * g.r; N = relevoN(vP, N, 3.3, .12, 2); }
  else if (vM == ${MAT.terra}) { a *= .5 + .9 * r.r; rug = .95; N = relevoN(vP, N, .7, 1., 1); }
  else if (vM == ${MAT.nuvem}) { passa = .6; rug = .95; a *= .9 + .2 * r.r; }
  c = ilumina(vP, N, a, rug, met, pano, passa); if (vM == ${MAT.nuvem}) c += a * .22; if (vM == ${MAT.laca}) c += a * (1. - vC.a) * 4. * uBrilho;
  cor = vec4(nevoa(c, vP), 1.);
}`);
  PMALHA_S = programa(`layout(location=0) in vec3 aP; uniform mat4 uM; void main() { gl_Position = uSomb * uM * vec4(aP, 1.); }`, `void main() {}`);
}
const UM = M4.um();
// passada: 'cor' ou 'sombra'
function desenhaMalha(o, m, passada, tinta, brilho) {
  const P = passada === 'sombra' ? PMALHA_S : PMALHA, u = P.usa(); gl.uniformMatrix4fv(u.uM, false, m || UM);
  if (passada !== 'sombra') { gl.uniform4fv(u.uTinta, tinta || [1, 1, 1, 1]); gl.uniform1f(u.uBrilho, brilho === undefined ? 1 : brilho); }
  gl.bindVertexArray(o.vao); gl.drawElements(gl.TRIANGLES, o.n, gl.UNSIGNED_INT, 0);
}
