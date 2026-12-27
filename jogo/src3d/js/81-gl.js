// ===================================================================
// Versão 3D, base: o mesmo jogo e a mesma arte, com volume.
// Cada ponto do quadro (coluna, linha) ganha uma profundidade z e é posto na reta que vai da câmera de referência até ele.
// Vista dessa câmera, a cena é o quadro original, em qualquer profundidade; o volume aparece quando a câmera sai do lugar.
// As cores não são recalculadas: são as da placa e dos quadros do vídeo, projetadas a partir da mesma câmera.
// ===================================================================
const telaGL = document.getElementById('gl');
const gl = telaGL.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: DBG });
const UX = 0.186, UY = 0.1;              // unidades do mundo por coluna e por linha
const DIST = 46;                         // a câmera de referência fica em (0, 0, DIST) olhando para -z
const TAN = H * UY / 2 / DIST;           // meia abertura vertical: a altura do quadro cabe certinha em z = 0
const PX_CEL = 1 / OVX, PY_CEL = 1 / OVY;    // células por px do quadro geral
const mix = (a, b, t) => a + (b - a) * t;
const suave = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// (coluna, linha, z) → mundo
function mundo(cx, cy, z) { const s = (DIST - z) / DIST; return [(cx - W / 2) * UX * s, (H / 2 - cy) * UY * s, z]; }

// pedaços de GLSL comuns a todos os programas
const GL_COMUM = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const float DIST = ${DIST.toFixed(1)}; const vec2 U = vec2(${UX}, ${UY}); const vec2 MEIO = vec2(${W / 2}.0, ${H / 2}.0);
vec3 mundo(vec2 c, float z) { float s = (DIST - z) / DIST; return vec3((c.x - MEIO.x) * U.x * s, (MEIO.y - c.y) * U.y * s, z); }
vec2 celula(vec3 p) { vec2 q = p.xy * DIST / (DIST - p.z); return vec2(q.x / U.x + MEIO.x, MEIO.y - q.y / U.y); }
`;
// uFrente: quanto o ponto finge estar mais perto da câmera, só para decidir quem cobre quem. É a ordem de desenho do
// original: fogo e jacaré por cima do cenário, atores por cima de tudo.
const GL_VERT = GL_COMUM + `
uniform mat4 uVP; uniform vec3 uOlho; uniform float uFrente;
vec4 projeta(vec3 p) {
  vec4 a = uVP * vec4(p, 1.0); if (uFrente == 0.0) return a;
  vec3 d = uOlho - p; float l = length(d); vec4 b = uVP * vec4(p + d / l * min(uFrente, l * 0.8), 1.0);
  a.z = b.z / b.w * a.w; return a;
}
`;
function programa(vs, fs, vertice) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, (vertice === false ? GL_COMUM : GL_VERT) + vs], [gl.FRAGMENT_SHADER, GL_COMUM + fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').map((l, i) => i + 1 + ' ' + l).join('\n'));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const nome = gl.getActiveUniform(p, i).name; u[nome] = gl.getUniformLocation(p, nome); }
  return { p, u, usa() { gl.useProgram(p); return u; } };
}
// textura a partir de imagem, tela 2D ou bytes; pre = cor multiplicada pela transparência (para suavizar como o canvas faz)
function textura(fonte, { filtro = gl.LINEAR, pre = false, w, h, mip = false } = {}) {
  const t = gl.createTexture(); t.o = { filtro, pre, mip }; gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
  if (fonte) pinta(t, fonte); else if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return t;
}
function pinta(t, fonte, w, h) {
  gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, t.o.pre); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, fonte); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fonte);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (t.o.mip) gl.generateMipmap(gl.TEXTURE_2D);
}
function liga(u, unidade, t) { gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unidade); }

// matrizes em coluna (como o GLSL lê)
function vezes(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; }
function lente(perto, longe) { const f = 1 / TAN, asp = W * UX / (H * UY); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) / (perto - longe), -1, 0, 0, 2 * longe * perto / (perto - longe), 0]); }
const imagem = src => new Promise((ok, nao) => { const i = new Image(); i.onload = () => ok(i); i.onerror = nao; i.src = src; });
// bytes RGBA de uma imagem
function bytes(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; }
