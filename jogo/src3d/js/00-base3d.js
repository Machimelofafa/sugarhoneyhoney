// ===================================================================
// Versão 3D: a mesma fase, a mesma física e os mesmos momentos do jogo 2D (módulos 30 a 70 e 90 de ../src/js),
// com cenário e atores em malha. A lógica continua na grade de 170 × 238 células; aqui ela vira espaço.
// ===================================================================
const T3 = window.TRES;
const A = JSON.parse(document.getElementById('dados').textContent);
const W = 170, H = 238, ASPECT = 1.86, STEP_FRAMES = 10, VFPS = 29.97;
const CLOSES = A.closes, LOGO = A.logo, CREDITOS = A.creditos;
const FONT = "'Jost', 'Futura', 'Century Gothic', 'Avenir Next', 'Trebuchet MS', sans-serif";
const PARAM = new URLSearchParams(location.search), DBG = PARAM.has('dbg');
const CONFIG = 'despedida-config-3d';
const ROTULO = 'o jogo da abertura · versão 3D';
const HEART_RED = 0, HEART_DARK = 1;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const suave = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180;
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function unb64(s) { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
const PALFORMA = A.pal.map(hexToRgb);           // paleta das camadas antigas: só para achar o contorno das chamas e do jacaré
const screen = document.getElementById('screen');

// ---------- grade → mundo ----------
const CX = 0.186, CY = 0.1;                      // unidades do mundo por coluna e por linha
const mx = x => (x - W / 2) * CX, my = y => (H - y) * CY;
const ESC = 3.2;                                 // unidades do mundo por metro (o herói tem 1,80 m)
// casas dos corações nos painéis do alto (centro, em células)
const CASAS = [[46.5, 56.5, 67.5, 77.5], [113, 123, 133.5, 143.5]];
const slotCenter = (side, k) => ({ x: CASAS[side][k], y: 16.5 });

// números pseudoaleatórios repetíveis, para o cenário sair sempre igual
function sorteio(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function ruido(x, y, z = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  return mix(mix(mix(hash3(i, j, k), hash3(i + 1, j, k), u), mix(hash3(i, j + 1, k), hash3(i + 1, j + 1, k), u), v),
    mix(mix(hash3(i, j, k + 1), hash3(i + 1, j, k + 1), u), mix(hash3(i, j + 1, k + 1), hash3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}
