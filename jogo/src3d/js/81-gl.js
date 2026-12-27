// ===================================================================
// Versão 3D, base: WebGL 2, matrizes, medidas do palco e a conta de luz que todo material usa.
// O palco é um lugar de verdade (1 unidade = 100 px do quadro geral da abertura). As medidas saem do próprio quadro: a câmera de
// referência fica em (0, YC, DIST) olhando para o fundo, e cada ponto do quadro, dada a profundidade z, vira um ponto do palco.
// Vista de longe e de frente, a cena repete o enquadramento da abertura; de perto, é um cenário em volta do ator.
// ===================================================================
const telaGL = document.getElementById('gl');
const gl = telaGL.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: DBG });
const mix = (a, b, t) => a + (b - a) * t;
const suave = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DIST = 36, HORIZ = -400, YC = 14.04;                    // HORIZ: linha do quadro na altura dos olhos da câmera de referência
const escZ = z => (DIST - z) / DIST;
const xDe = (X, z) => (X - 704) / 100 * escZ(z), yDe = (Y, z) => YC - (Y - HORIZ) / 100 * escZ(z);
const noPalco = (X, Y, z) => [xDe(X, z), yDe(Y, z), z];       // px do quadro geral + profundidade → palco
const zNoPiso = (Y, h) => DIST - (YC - h) * DIST * 100 / (Y - HORIZ);      // em que z a linha Y do quadro cai num piso de altura h

// ---------- vetores e matrizes (em coluna, como o GLSL lê) ----------
const V = {
  soma: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], tira: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], vezes: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  ponto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norma: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
};
const M4 = {
  um: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  vezes(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; },
  // posição, giro em y, x e z (nessa ordem) e tamanho
  poe(p, ry = 0, s = 1, rx = 0, rz = 0) {
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s, cy = Math.cos(ry), ny = Math.sin(ry), cx = Math.cos(rx), nx = Math.sin(rx), cz = Math.cos(rz), nz = Math.sin(rz);
    return new Float32Array([(cy * cz + ny * nx * nz) * sx, cx * nz * sx, (cy * nx * nz - ny * cz) * sx, 0, (ny * nx * cz - cy * nz) * sy, cx * cz * sy, (ny * nz + cy * nx * cz) * sy, 0, ny * cx * sz, -nx * sz, cy * cx * sz, 0, p[0], p[1], p[2], 1]);
  },
  lente(tan, asp, perto, longe) { const f = 1 / tan; return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) / (perto - longe), -1, 0, 0, 2 * longe * perto / (perto - longe), 0]); },
  reta(l, a, perto, longe) { return new Float32Array([1 / l, 0, 0, 0, 0, 1 / a, 0, 0, 0, 0, -2 / (longe - perto), 0, 0, 0, -(longe + perto) / (longe - perto), 1]); },
  olha(o, alvo, cima) { const z = V.norma(V.tira(o, alvo)), x = V.norma(V.cruz(cima || [0, 1, 0], z)), y = V.cruz(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.ponto(x, o), -V.ponto(y, o), -V.ponto(z, o), 1]); },
  inversa(m) {
    const r = new Float32Array(16), b = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.push(i === j ? 1 : 0); const a = Array.from(m);
    for (let c = 0; c < 4; c++) {
      let p = c; for (let l = c + 1; l < 4; l++) if (Math.abs(a[l * 4 + c]) > Math.abs(a[p * 4 + c])) p = l;
      for (let k = 0; k < 4; k++) { [a[c * 4 + k], a[p * 4 + k]] = [a[p * 4 + k], a[c * 4 + k]]; [b[c * 4 + k], b[p * 4 + k]] = [b[p * 4 + k], b[c * 4 + k]]; }
      const d = a[c * 4 + c] || 1e-12; for (let k = 0; k < 4; k++) { a[c * 4 + k] /= d; b[c * 4 + k] /= d; }
      for (let l = 0; l < 4; l++) if (l !== c) { const f = a[l * 4 + c]; for (let k = 0; k < 4; k++) { a[l * 4 + k] -= f * a[c * 4 + k]; b[l * 4 + k] -= f * b[c * 4 + k]; } }
    }
    r.set(b); return r;
  },
  aplica: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
};

// ---------- a cena que todos os programas enxergam (um bloco só, trocado a cada passada) ----------
const NLUZ = 12;
const GL_COMUM = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
layout(std140) uniform Cena {
  mat4 uVP; mat4 uInv; mat4 uSomb; vec4 uOlho; vec4 uSol; vec4 uSolCor; vec4 uCeu; vec4 uChao; vec4 uContra; vec4 uContraCor; vec4 uNevoa;
  vec4 uGeral;                         // tempo, exposição, sombras (0/1), qualidade
  vec4 uLuzP[${NLUZ}]; vec4 uLuzC[${NLUZ}];      // posição e alcance; cor (já com a força)
};
`;
const GL_LUZ = `
uniform sampler2DShadow tSombra; uniform sampler2D tRuido;
vec4 ruido(vec2 p) { return texture(tRuido, p); }
// ruído na face que o ponto mais encara
vec2 plano(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }
vec3 relevoN(vec3 p, vec3 n, float esc, float forca, int canal) {          // entorta a normal com a altura do ruído
  vec2 q = plano(p, n) * esc, e = vec2(1. / 256., 0.); float h = ruido(q)[canal]; vec2 d = vec2(ruido(q + e.xy)[canal] - h, ruido(q + e.yx)[canal] - h) * forca;
  vec3 a = abs(n), t = a.y > a.x && a.y > a.z ? vec3(d.x, 0., d.y) : a.x > a.z ? vec3(0., d.y, d.x) : vec3(d.x, d.y, 0.); return normalize(n - t);
}
float sombra(vec3 p, vec3 n) {
  if (uGeral.z < .5) return 1.;
  float nl = clamp(dot(n, uSol.xyz), 0., 1.); vec4 s = uSomb * vec4(p + n * (.03 + .05 * (1. - nl)), 1.); vec3 q = s.xyz * .5 + .5; if (q.z > 1. || any(lessThan(q.xy, vec2(0.))) || any(greaterThan(q.xy, vec2(1.)))) return 1.;
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831, r = 0., tx = uSol.w; int n8 = uGeral.w > .5 ? 8 : 4;
  for (int i = 0; i < n8; i++) { float a = g + float(i) * 2.39996, d = sqrt((float(i) + .5) / float(n8)) * 2.4; r += texture(tSombra, vec3(q.xy + vec2(cos(a), sin(a)) * d * tx, q.z - .0006)); }
  return r / float(n8);
}
// o que o ambiente devolve em cada direção: céu índigo, chão roxo e uma faixa clara de refletor no alto, na frente
vec3 ambiente(vec3 d) {
  float k = smoothstep(-.5, .6, d.y); vec3 c = mix(uChao.rgb, uCeu.rgb, k);
  float f = smoothstep(.55, .8, d.y * .6 + d.z * .75 - d.x * .25) + .5 * smoothstep(.75, .95, -d.x * .8 + d.y * .5); return c + vec3(.95, .9, 1.) * f * .55;
}
float espec(vec3 N, vec3 L, vec3 V, float rug) {
  vec3 H = normalize(L + V); float a = rug * rug, a2 = a * a, nh = clamp(dot(N, H), 0., 1.), nl = clamp(dot(N, L), 0., 1.), nv = clamp(dot(N, V), .05, 1.), lh = clamp(dot(L, H), .1, 1.);
  float d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.1416 * d * d) * nl / (4. * lh * lh * (rug + .5)) ;
}
// alb: cor; rug: aspereza; met: metal; pano: brilho de veludo na beirada; passa: quanto a luz atravessa (pele, nuvem)
vec3 ilumina(vec3 P, vec3 N, vec3 alb, float rug, float met, float pano, float passa) {
  vec3 V = normalize(uOlho.xyz - P); float nv = clamp(dot(N, V), 0., 1.); vec3 f0 = mix(vec3(.045), alb, met), dif = alb * (1. - met);
  float nl = dot(N, uSol.xyz), s = nl > -passa ? sombra(P, N) : 0.; vec3 c = uSolCor.rgb * s * (dif * clamp((nl + passa) / (1. + passa), 0., 1.) + f0 * espec(N, uSol.xyz, V, rug));
  c += dif * mix(uChao.rgb, uCeu.rgb, N.y * .5 + .5) + ambiente(reflect(-V, N)) * (f0 + (max(vec3(1. - rug), f0) - f0) * pow(1. - nv, 5.)) * (1. - rug * .7);
  c += uContraCor.rgb * dif * clamp(dot(N, uContra.xyz) * .8 + .2, 0., 1.) + uContraCor.rgb * (.25 + pano) * alb * pow(1. - nv, 3.);      // contraluz: solta o ator do fundo
  for (int i = 0; i < ${NLUZ}; i++) {
    vec3 d = uLuzP[i].xyz - P; float r = uLuzP[i].w, q = dot(d, d); if (q > r * r || r <= 0.) continue;
    float l = sqrt(q); vec3 L = d / l; float k = 1. - q / (r * r); k = k * k / (q + .35); float w = clamp((dot(N, L) + passa + .12) / (1.12 + passa), 0., 1.);
    c += uLuzC[i].rgb * k * (dif * w + f0 * espec(N, L, V, max(rug, .2)));
  }
  return c;
}
vec3 nevoa(vec3 c, vec3 P) { float d = distance(P, uOlho.xyz), f = 1. - exp(-pow(max(d - uNevoa.w, 0.) * .022, 1.5)); f = max(f, smoothstep(-13., -46., P.z) * .85); return mix(c, uNevoa.rgb, clamp(f, 0., 1.)); }
vec3 lin(vec3 c) { return c * c * (c * .305306 + .682171) + c * .0125229; }       // sRGB → linear
`;
function programa(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, GL_COMUM + vs], [gl.FRAGMENT_SHADER, GL_COMUM + fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').map((l, i) => i + 1 + ' ' + l).join('\n'));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nome = gl.getActiveUniform(p, i).name; u[nome.replace('[0]', '')] = gl.getUniformLocation(p, nome); }
  const b = gl.getUniformBlockIndex(p, 'Cena'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
  // as texturas têm lugar fixo: 0 sombra, 1 ruído, 2 em diante as de cada programa, na ordem em que aparecem
  gl.useProgram(p); let livre = 2; const lugar = {};
  for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); if (![gl.SAMPLER_2D, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY].includes(a.type)) continue; const l = a.name === 'tSombra' ? 0 : a.name === 'tRuido' ? 1 : livre++; lugar[a.name] = l; gl.uniform1i(u[a.name], l); }
  return { p, u, usa() { gl.useProgram(p); return u; }, tex(nome, t, tipo) { if (lugar[nome] === undefined) return; gl.activeTexture(gl.TEXTURE0 + lugar[nome]); gl.bindTexture(tipo || gl.TEXTURE_2D, t); } };
}
const TELA_CHEIA = `void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
function triangulao() { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); }

function textura({ w, h, img, dados, inf = gl.RGBA8, fmt = gl.RGBA, tipo = gl.UNSIGNED_BYTE, filtro = gl.LINEAR, repete = false, mip = false }) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const r = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (img) gl.texImage2D(gl.TEXTURE_2D, 0, inf, fmt, tipo, img); else gl.texImage2D(gl.TEXTURE_2D, 0, inf, w, h, 0, fmt, tipo, dados || null);
  if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t;
}
const imagem = src => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nao(new Error('imagem')); i.src = src; });
function bytes(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }

// sorteio com semente: o palco sai igual toda vez
function sorteio(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
// Ruído que emenda nas bordas: R manchas largas (4 oitavas), G pedra lascada, B grão fino, A riscos
function fazRuido() {
  const n = 256, rnd = sorteio(4242), d = new Uint8Array(n * n * 4), grade = k => Float32Array.from({ length: k * k }, rnd);
  const valor = (g, k, x, y) => { const X = x * k / n, Y = y * k / n, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => g[((r % k + k) % k) * k + (p % k + k) % k]; return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b); };
  const o = [4, 8, 16, 32, 64, 128].map(grade), pts = Array.from({ length: 90 }, () => [rnd() * n, rnd() * n, rnd()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, m = valor(o[0], 4, x, y) * 0.5 + valor(o[1], 8, x, y) * 0.27 + valor(o[2], 16, x, y) * 0.15 + valor(o[3], 32, x, y) * 0.08;
    let a = 1e9, b = 1e9, h = 0; for (const p of pts) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > 128) dx = 256 - dx; if (dy > 128) dy = 256 - dy; const q = dx * dx + dy * dy; if (q < a) { b = a; a = q; h = p[2]; } else if (q < b) b = q; }
    const lasca = clamp((Math.sqrt(b) - Math.sqrt(a)) / 14, 0, 1) * 0.45 + h * 0.3 + valor(o[3], 32, x, y) * 0.15 + valor(o[4], 64, x, y) * 0.1;
    d[k] = m * 255; d[k + 1] = lasca * 255; d[k + 2] = (valor(o[5], 128, x, y) * 0.6 + rnd() * 0.4) * 255; d[k + 3] = (valor(o[2], 16, x, 0) * 0.3 + valor(o[4], 64, x, y >> 3) * 0.7) * 255;
  }
  return textura({ w: n, h: n, dados: d, repete: true, mip: true });
}
