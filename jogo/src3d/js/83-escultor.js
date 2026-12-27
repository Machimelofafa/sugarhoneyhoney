// ===================================================================
// Escultor: uma forma dada por distância (negativa dentro) vira uma casca de blocos miúdos. Cada parte do corpo tem a sua grade,
// deitada ao longo do osso, e as faces dos blocos dobram junto com as juntas (quem dobra é o programa de vértices).
// ===================================================================
const PELE = 0, TECIDO = 1, FIO = 2, COURO = 3, OLHO = 4, BRILHO = 5;                // do que é feito cada bloco (vai no 4º valor da cor)
const VA = 0.6, VC = 0.3;                                    // lado do bloco no corpo e na cabeça (1 = um ponto do herói no vídeo)
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const smax = (a, b, k) => -smin(-a, -b, k);
const elip = (x, y, z, a, b, c) => { const p = Math.hypot(x / a, y / b, z / c), q = Math.hypot(x / a / a, y / b / b, z / c / c); return q < 1e-6 ? -Math.min(a, b, c) : p * (p - 1) / q; };
// cone de pontas redondas entre a e b; ch achata em z
function cone(x, y, z, a, b, ra, rb, ch = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, (z - a[2] - dz * t) / ch) - (ra + (rb - ra) * t);
}
// curva suave por uma tabela [[y, a, b, ...], ...] em ordem crescente de y; devolve a coluna k
function curva(t, y, k = 1) {
  const n = t.length; if (y <= t[0][0]) return t[0][k]; if (y >= t[n - 1][0]) return t[n - 1][k]; let i = 0; while (y > t[i + 1][0]) i++; const a = t[i], b = t[i + 1], p = t[i - 1] || a, q = t[i + 2] || b, h = b[0] - a[0], u = (y - a[0]) / h;
  const ma = p === a ? (b[k] - a[k]) / h : (b[k] - p[k]) / (b[0] - p[0]), mb = q === b ? (b[k] - a[k]) / h : (q[k] - a[k]) / (q[0] - a[0]), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * mb;
}
// corpo torneado: em cada altura, meia largura, frente e costas; e = quanto a seção é quadrada
function torno(x, y, z, t, e = 2.3) {
  const n = t.length, w = curva(t, y, 1), f = curva(t, y, z > 0 ? 2 : 3), d = (Math.pow(Math.pow(Math.abs(x) / w, e) + Math.pow(Math.abs(z) / f, e), 1 / e) - 1) * Math.min(w, f); return Math.max(d, t[0][0] - y, y - t[n - 1][0]);
}
const acaso3 = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
// ruído macio, para mancha de pele e amassado de pano
function mancha(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), w = s(z - k), f = (a, b, c) => acaso3(i + a, j + b, k + c); return mix(mix(mix(f(0, 0, 0), f(1, 0, 0), u), mix(f(0, 1, 0), f(1, 1, 0), u), v), mix(mix(f(0, 0, 1), f(1, 0, 1), u), mix(f(0, 1, 1), f(1, 1, 1), u), v), w);
}
// escala de tons tirada do vídeo; cada bloco cai num degrau dela, com um grão bem leve
const degrade = (...h) => h.map(rgb);
function tom(r, t, i, j, k) { const v = clamp(t + (acaso3(i, j, k) - 0.5) * 0.035, 0, 0.999) * (r.length - 1), q = Math.round(v * 4) / 4, n = Math.min(r.length - 2, Math.floor(q)), u = q - n; return [0, 1, 2].map(c => Math.round(mix(r[n][c], r[n + 1][c], u))); }

let GROSSO = 1;                                               // para a sombra bastam blocos com o dobro do lado
let mtE = 0;                                                  // material que a forma escolheu no último ponto pedido
// o: { v, cx: [x0, y0, z0, x1, y1, z1], forma(x, y, z) → distância (e mtE), cor(m, x, y, z, N, abrigo, i, j, k) → [r, g, b, do quê] }
function esculpir(o) {
  const v = o.v * GROSSO, [x0, y0, z0, x1, y1, z1] = o.cx, i0 = Math.floor(x0 / v), j0 = Math.floor(y0 / v), k0 = Math.floor(z0 / v), nx = Math.ceil(x1 / v) - i0 + 1, ny = Math.ceil(y1 / v) - j0 + 1, nz = Math.ceil(z1 / v) - k0 + 1, L = nx * ny, T = L * nz, d = new Float32Array(T), m = new Uint8Array(T), cheio = new Float32Array(T);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) { mtE = 0; const e = o.forma((i + i0) * v, (j + j0) * v, (k + k0) * v); d[q] = e; m[q] = mtE; cheio[q] = e < 0 ? 1 : 0; }
  const r = Math.max(1, Math.round(1.7 / v)), ab = borra(borra(cheio, new Float32Array(T), nx, ny, nz, r), new Float32Array(T), nx, ny, nz, r), em = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && d[k * L + j * nx + i] < 0, at = (i, j, k) => d[clamp(k, 0, nz - 1) * L + clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)];
  const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], l = []; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (!em(i, j, k)) continue; let f = 0; for (let q = 0; q < 6; q++) if (!em(i + F[q][0], j + F[q][1], k + F[q][2])) f |= 1 << q; if (f) l.push(i, j, k, f); }
  let n = 0; for (let q = 3; q < l.length; q += 4) for (let f = l[q]; f; f &= f - 1) n++; const s = novoVox(n); s.lado = v;
  for (let q = 0; q < l.length; q += 4) {
    const [i, j, k, f] = [l[q], l[q + 1], l[q + 2], l[q + 3]], x = (i + i0) * v, y = (j + j0) * v, z = (k + k0) * v, N = V.norma([at(i + 1, j, k) - at(i - 1, j, k), at(i, j + 1, k) - at(i, j - 1, k), at(i, j, k + 1) - at(i, j, k - 1)]), a = clamp(1.6 - ab[k * L + j * nx + i] * 1.55, 0.2, 1), c = o.cor(m[k * L + j * nx + i], x, y, z, N, a, i + i0, j + j0, k + k0);
    for (let g = 0; g < 6; g++) if (f >> g & 1) poeVox(s, i + i0, j + j0, k + k0, g, c[0], c[1], c[2], 255 - (c[3] || 0) * 8, N[0], N[1], N[2], a);
  }
  return enviaVox(s, true);
}

// ---------- desenho: a cadeia de ossos de cada parte ----------
// Em cada junta o giro passa de um osso ao outro aos poucos, em torno do próprio ponto da junta: o cotovelo dobra sem murchar.
const NOSSO = 5; let PCORPO = null, PCORPO_S = null;
function montarCorpoProg() {
  const vs = sombra => `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; layout(location=2) in vec4 aN;       // bloco e face; cor e do que é feito; normal e abrigo
uniform mat4 uM; uniform vec4 uQ[${NOSSO}], uR[${NOSSO}]; uniform vec3 uJ[${NOSSO}]; uniform vec4 uForma;      // giro, lugar em repouso (e raio da dobra) e lugar no corpo de cada junta; lado do bloco, espelho, sentido do osso
uniform int uN; uniform vec4 uSaia; uniform vec3 uBal;                                  // saia: alto, comprimento, quanto as coxas empurram; balanço
${sombra ? '' : 'out vec3 vP; out vec3 vN; out vec2 vQ; out vec4 vC; flat out vec3 vF; out float vA;'}
const vec2 Q[6] = vec2[6](vec2(-.5), vec2(.5, -.5), vec2(.5), vec2(-.5), vec2(.5), vec2(-.5, .5));
vec3 gira(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  int f = int(aP.w + .5); vec2 q = Q[gl_VertexID % 6]; float s = f % 2 == 0 ? 1. : -1.; if ((f / 2 == 1 ? -s : s) * uForma.y < 0.) q = q.yx;     // todas as faces giram para o mesmo lado: as de costas não se pintam
   vec3 n = f < 2 ? vec3(s, 0., 0.) : f < 4 ? vec3(0., s, 0.) : vec3(0., 0., s), o = f < 2 ? vec3(.5 * s, q) : f < 4 ? vec3(q.x, .5 * s, q.y) : vec3(q, .5 * s), p = (aP.xyz + o) * uForma.x, N = aN.xyz / 127.;
  p.x *= uForma.y; n.x *= uForma.y; N.x *= uForma.y; vec4 g = uQ[0]; int k0 = 0;
  if (uSaia.y > 0.) {                                         // a saia: presa na cintura, empurrada pelas coxas, e balança
    float t = clamp((uSaia.x - p.y) / uSaia.y, 0., 1.), e = smoothstep(-3.5, 3.5, p.x), w = uSaia.z * smoothstep(.1, .9, t); vec3 a = uJ[0] + gira(uQ[0], p - uR[0].xyz), d = uJ[1] + gira(uQ[1], p - uR[1].xyz), c = uJ[2] + gira(uQ[2], p - uR[2].xyz);
    p = mix(a, mix(d, c, e), w) + uBal * t * t; vec4 h = dot(uQ[1], uQ[2]) < 0. ? -uQ[2] : uQ[2]; h = mix(uQ[1], h, e); if (dot(h, g) < 0.) h = -h; g = normalize(mix(g, h, w));
  } else {
    for (int k = 1; k < uN; k++) { float w = smoothstep(-uR[k].w, uR[k].w, (p.y - uR[k].y) * uForma.z); if (w <= 0.) break; vec4 b = uQ[k]; if (dot(b, g) < 0.) b = -b; g = normalize(mix(g, b, w)); k0 = k; }
    p = uJ[k0] + gira(g, p - uR[k0].xyz);
  }
  vec4 P = uM * vec4(p, 1.); ${sombra ? 'gl_Position = uSomb * P;' : 'vP = P.xyz; vQ = q; vC = aC; mat3 m = mat3(uM); vF = normalize(m * gira(g, n)); vN = m * gira(g, N); vA = aN.w / 127.; gl_Position = uVP * P;'}
}`;
  PCORPO = programa(vs(false), GL_LUZ + `
in vec3 vP; in vec3 vN; in vec2 vQ; in vec4 vC; flat in vec3 vF; in float vA; out vec4 cor; uniform vec4 uTinta; uniform vec4 uPalp;      // tinta: cor e luz própria; pálpebra: cor e quanto está fechada
void main() {
  int m = int((1. - vC.a) * 255. / 8. + .5); vec3 b = vC.rgb; if (m == ${OLHO} && uPalp.a > .5) { b = uPalp.rgb; m = ${PELE}; }
  vec3 N = normalize(mix(normalize(vN + 1e-4), vF, .2)), a = lin(b) * uTinta.rgb; vec2 q = abs(vQ), w = fwidth(vQ); float risca = smoothstep(.34, .5, max(q.x, q.y)) * clamp(1.25 - max(w.x, w.y) * 4., 0., 1.); a *= 1. - .16 * risca;
  float rug = m == ${PELE} ? .5 : m == ${TECIDO} ? .92 : m == ${FIO} ? .4 : m == ${COURO} ? .3 : m == ${OLHO} ? .12 : .35, passa = m == ${PELE} ? .3 : m == ${TECIDO} ? .14 : .04, pano = m == ${TECIDO} ? 1.3 : m == ${FIO} ? .9 : .35;
  vec3 c = ilumina(vP, N, a, rug, 0., pano, passa); if (m == ${PELE}) c += a * vec3(.16, .035, .02) * (.4 + .6 * vA); c *= .34 + .66 * vA; c += a * uTinta.a; cor = vec4(nevoa(c, vP), 1.);
}`);
  PCORPO_S = programa(vs(true), `void main() {}`);
}
const uQb = new Float32Array(NOSSO * 4), uJb = new Float32Array(NOSSO * 3), uRb = new Float32Array(NOSSO * 4);
// cadeia: [[giro, lugar, repouso, raio da dobra], ...] do primeiro osso ao último
function desenhaParte(u, s, cadeia, espelho, sentido, saia, bal) {
  cadeia.forEach(([q, p, r, b], i) => { uQb.set(q, i * 4); uJb.set(p, i * 3); uRb.set(r, i * 4); uRb[i * 4 + 3] = b || 1; });
  gl.uniform4fv(u.uQ, uQb); gl.uniform3fv(u.uJ, uJb); gl.uniform4fv(u.uR, uRb); gl.uniform1i(u.uN, cadeia.length); gl.uniform4f(u.uForma, s.lado, espelho, sentido, 0); gl.uniform4fv(u.uSaia, saia || [0, 0, 0, 0]); gl.uniform3fv(u.uBal, bal || [0, 0, 0]);
  gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, s.n);
}
