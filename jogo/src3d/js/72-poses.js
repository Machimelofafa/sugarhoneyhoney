// ===================================================================
// Poses: cada quadro que o jogo 2D tirava do vídeo virou uma pose de esqueleto (ângulos em graus), e o corpo passa de uma
// para a outra em movimento contínuo. Escritas com o ator olhando para a direita: D é o lado da câmera, E o de trás.
//   q b p n c = quadril, barriga, peito, pescoço, cabeça [frente, giro, tombo]
//   bE/bD = braço [frente, abre, torce] · aE/aD cotovelo · mE/mD punho · dE/dD mão fechada 0..1 · oE/oD ombro sobe
//   cE/cD = coxa [frente, abre, torce] · jE/jD joelho · pE/pD ponta do pé para cima · y altura extra · g giro do corpo
// ===================================================================
const EIXOS = { q: 3, b: 3, p: 3, n: 3, c: 3, bE: 3, bD: 3, aE: 1, aD: 1, mE: 1, mD: 1, dE: 1, dD: 1, oE: 1, oD: 1, cE: 3, cD: 3, jE: 1, jD: 1, pE: 1, pD: 1, y: 1, g: 1, olho: 2, z: 1 };
const PADRAO = { bE: [4, 9, 12], bD: [4, 9, 12], aE: 16, aD: 16, dE: 0.3, dD: 0.3, cE: [2, 3, 4], cD: [2, 3, 4], jE: 3, jD: 3 };
const CHAVES = []; for (const k in EIXOS) for (let i = 0; i < EIXOS[k]; i++) CHAVES.push([k, i]);
const NCH = CHAVES.length, IDX = {}; CHAVES.forEach(([k, i], n) => { IDX[k + i] = n; });
function Pose(...os) {
  const v = new Float32Array(NCH);
  for (const o of [PADRAO, ...os]) for (const k in o) { const q = o[k]; if (typeof q === 'number') v[IDX[k + 0]] = q; else q.forEach((x, i) => { v[IDX[k + i]] = x; }); }
  return v;
}
const misturar = (a, b, t) => { const v = new Float32Array(NCH); for (let i = 0; i < NCH; i++) v[i] = a[i] + (b[i] - a[i]) * t; return v; };
const quadros = (t, ks) => {                       // ks: [[t, pose], …] em ordem; devolve a mistura no instante t
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return misturar(ks[i - 1][1], ks[i][1], suave(t, ks[i - 1][0], ks[i][0]));
  return ks[ks.length - 1][1];
};
const guardaB = { bE: [58, 4, 34], aE: 100, bD: [36, 8, 26], aD: 112, dE: 1, dD: 1, oE: 6, oD: 4 };
const PO = {
  parado: Pose(), respira: Pose({ p: [-3, 0, 0], oE: 3, oD: 3, bE: [2, 12, 12], bD: [2, 12, 12] }),
  pulo: Pose({ q: [8, 0, 0], p: [6, 0, 0], bE: [120, 22, 0], bD: [-28, 28, 0], aE: 40, aD: 45, cE: [68, 4, 0], jE: 82, cD: [-12, 4, 0], jD: 34, pE: -10, pD: -28, c: [-6, 0, 0] }),
  puloCima: Pose({ q: [4, 0, 0], bE: [95, 40, 0], bD: [60, 46, 0], aE: 40, aD: 40, cE: [48, 6, 0], jE: 70, cD: [22, 5, 0], jD: 60, pE: -18, pD: -24 }),
  cai: Pose({ q: [6, 0, 0], p: [4, 0, 0], bE: [70, 66, 0], bD: [40, 74, 0], aE: 34, aD: 30, cE: [32, 8, 0], jE: 48, cD: [6, 8, 0], jD: 38, pE: -12, pD: -16, c: [14, 0, 0], dE: 0.1, dD: 0.1 }),
  despenca: Pose({ q: [-8, 0, 0], p: [-6, 0, 0], bE: [165, 30, 0], bD: [150, 42, 0], aE: 28, aD: 22, cE: [40, 14, 0], jE: 62, cD: [8, 14, 0], jD: 44, c: [-22, 0, 0], dE: 0, dD: 0 }),
  pousa: Pose({ q: [30, 0, 0], b: [10, 0, 0], bE: [30, 30, 0], bD: [-20, 32, 0], aE: 40, aD: 40, cE: [78, 6, 0], jE: 92, cD: [56, 6, 0], jD: 98, pE: 14, pD: 8, c: [-18, 0, 0] }),
  agacha: Pose({ q: [40, 0, 0], b: [16, 0, 0], p: [8, 0, 0], c: [-40, 0, 0], n: [-14, 0, 0], cE: [118, 12, 0], jE: 118, pE: 4, cD: [86, 10, 0], jD: 140, pD: 18, bE: [62, 14, 10], aE: 50, bD: [40, 14, 10], aD: 64 }),
  agacha2: Pose({ q: [44, 0, 0], b: [16, 0, 0], p: [9, 0, 0], c: [-44, 0, 0], n: [-14, 0, 0], cE: [116, 12, 0], jE: 122, pE: 4, cD: [84, 10, 0], jD: 142, pD: 18, bE: [58, 16, 10], aE: 54, bD: [36, 16, 10], aD: 68 }),
  rasteja1: Pose({ q: [56, 0, 0], b: [14, 0, 0], p: [8, 0, 0], c: [-48, 0, 0], n: [-20, 0, 0], cE: [126, 10, 0], jE: 104, pE: 0, cD: [44, 10, 0], jD: 112, pD: 10, bE: [30, 14, 0], aE: 40, bD: [84, 12, 0], aD: 30 }),
  rasteja2: Pose({ q: [56, 0, 0], b: [14, 0, 0], p: [8, 0, 0], c: [-48, 0, 0], n: [-20, 0, 0], cE: [44, 10, 0], jE: 112, pE: 10, cD: [126, 10, 0], jD: 104, pD: 0, bE: [84, 14, 0], aE: 30, bD: [30, 12, 0], aD: 40 }),
  guarda: Pose(guardaB, { q: [6, -28, 0], b: [4, 0, 0], p: [6, -8, 0], c: [2, 30, 0], cE: [26, 8, 0], jE: 26, cD: [-18, 10, -18], jD: 20, pD: 0 }),
  guarda2: Pose(guardaB, { q: [8, -28, 0], b: [6, 0, 0], p: [8, -10, 0], c: [2, 32, 0], cE: [30, 8, 0], jE: 34, cD: [-14, 10, -18], jD: 28, bE: [62, 4, 34], bD: [40, 8, 26] }),
  esquiva: Pose(guardaB, { q: [34, -20, 0], b: [20, 0, 0], p: [14, 0, 0], c: [-34, 20, 0], cE: [112, 10, 0], jE: 112, cD: [58, 12, 0], jD: 132, pD: 24, bE: [70, 4, 34], aE: 118, bD: [60, 8, 26], aD: 122 }),
  soco0: Pose(guardaB, { q: [6, 14, 0], p: [6, 26, 0], c: [0, -34, 0], bD: [-28, 18, 20], aD: 118, cE: [28, 8, 0], jE: 28, cD: [-20, 10, -10], jD: 22 }),
  soco1: Pose(guardaB, { q: [12, 40, 0], b: [5, 12, 0], p: [8, 32, 0], c: [-6, -74, 0], bD: [91, 6, 4], aD: 3, mD: 0, oD: 8, bE: [32, 8, 30], aE: 122, cE: [36, 8, 0], jE: 38, cD: [-30, 10, -20], jD: 12, pD: -16 }),
  soco2: Pose(guardaB, { q: [8, 18, 0], p: [6, 14, 0], c: [0, -26, 0], bD: [60, 8, 20], aD: 66, cE: [30, 8, 0], jE: 30, cD: [-22, 10, -14], jD: 20 }),
  chute0: Pose(guardaB, { q: [-4, 10, 0], p: [4, 8, 0], c: [4, -14, 0], cD: [84, 6, 0], jD: 112, pD: -8, cE: [4, 4, 0], jE: 14 }),
  chute1: Pose(guardaB, { q: [-26, 34, 6], b: [4, 0, 0], p: [10, 6, 0], c: [18, -34, 0], cD: [124, 10, 0], jD: 4, pD: 8, cE: [-14, 6, 0], jE: 12, bD: [6, 40, 10], aD: 40, bE: [62, 10, 34], aE: 88 }),
  chute2: Pose(guardaB, { q: [-18, 26, 4], p: [8, 6, 0], c: [12, -26, 0], cD: [104, 8, 0], jD: 40, cE: [-8, 6, 0], jE: 14, bD: [10, 34, 10], aD: 60 }),
  joelho: Pose(guardaB, { q: [6, 8, 0], p: [10, 6, 0], c: [4, -12, 0], cD: [106, 4, 0], jD: 116, pD: -14, cE: [2, 4, 0], jE: 10, pE: -14 }),
  dor0: Pose({ q: [-14, 0, 0], b: [-12, 0, 0], p: [-12, 0, 0], n: [-14, 0, 0], c: [-28, -10, 10], bE: [50, 52, 0], bD: [20, 58, 0], aE: 40, aD: 34, cE: [34, 6, 0], jE: 26, cD: [-10, 8, 0], jD: 30, dE: 0.1, dD: 0.1 }),
  dor1: Pose({ q: [26, 0, 0], b: [16, 0, 0], p: [16, 0, 0], c: [16, 0, 0], bE: [44, 4, 50], aE: 100, bD: [30, 6, 50], aD: 108, cE: [34, 6, 0], jE: 42, cD: [2, 8, 0], jD: 34 }),
  queima: Pose({ q: [-6, 0, 0], p: [-8, 0, 0], c: [-26, 0, 0], bE: [150, 40, 0], bD: [140, 46, 0], aE: 60, aD: 66, cE: [54, 8, 0], jE: 76, cD: [4, 8, 0], jD: 20, dE: 0, dD: 0 }),
  nada1: Pose({ q: [-4, 0, 0], c: [-24, 0, 0], bE: [168, 26, 0], bD: [100, 60, 0], aE: 24, aD: 30, cE: [26, 6, 0], jE: 40, cD: [-14, 6, 0], jD: 30, dE: 0, dD: 0 }),
  nada2: Pose({ q: [-4, 0, 0], c: [-24, 0, 0], bE: [100, 60, 0], bD: [168, 26, 0], aE: 30, aD: 24, cE: [-14, 6, 0], jE: 30, cD: [26, 6, 0], jD: 40, dE: 0, dD: 0 }),
  sobe1: Pose({ q: [2, 0, 0], c: [-26, 0, 0], bE: [158, 10, 0], aE: 24, bD: [118, 14, 0], aD: 72, dE: 0.8, dD: 0.8, cE: [22, 8, 0], jE: 38, cD: [58, 8, 0], jD: 84 }),
  sobe2: Pose({ q: [2, 0, 0], c: [-26, 0, 0], bE: [118, 14, 0], aE: 72, bD: [158, 10, 0], aD: 24, dE: 0.8, dD: 0.8, cE: [58, 8, 0], jE: 84, cD: [22, 8, 0], jD: 38 }),
  caido: Pose({ q: [-86, 0, 0], b: [4, 0, 0], p: [2, 0, 0], c: [-8, 26, 0], bE: [20, 74, 0], bD: [-6, 62, 0], aE: 26, aD: 34, cE: [26, 10, 10], jE: 52, cD: [4, 12, 16], jD: 8, pE: -20, pD: -20, dE: 0.2, dD: 0.2 }),
  tomba: Pose({ q: [-46, 0, 0], b: [10, 0, 0], p: [6, 0, 0], c: [10, 0, 0], bE: [70, 50, 0], bD: [40, 56, 0], aE: 30, aD: 30, cE: [72, 8, 0], jE: 40, cD: [58, 10, 0], jD: 64, dE: 0, dD: 0 }),
  senta: Pose({ q: [-24, 0, 0], b: [18, 0, 0], p: [14, 0, 0], c: [20, 0, 0], bE: [-34, 24, 0], bD: [-38, 24, 0], aE: 14, aD: 14, cE: [84, 10, 0], jE: 92, cD: [66, 12, 0], jD: 56 }),
  ergue: Pose({ q: [38, 0, 0], b: [14, 0, 0], p: [8, 0, 0], c: [-10, 0, 0], bE: [52, 10, 0], bD: [40, 14, 0], aE: 20, aD: 24, cE: [98, 8, 0], jE: 104, cD: [28, 10, 0], jD: 98, pD: 10 }),
  // moça
  mParada: Pose({ q: [0, 0, 4], p: [-3, 0, -3], cE: [8, 1, 0], jE: 16, cD: [-2, 1, 0], jD: 0, bE: [16, 10, 40], aE: 66, bD: [-6, 14, 20], aD: 24, c: [4, 0, -3], dE: 0.2, dD: 0.2 }),
  mParada2: Pose({ q: [0, 0, -4], p: [-3, 0, 3], cE: [-2, 1, 0], jE: 0, cD: [8, 1, 0], jD: 16, bE: [18, 12, 44], aE: 78, bD: [10, 14, 34], aD: 60, c: [2, 8, 4], dE: 0.2, dD: 0.2 }),
  torce1: Pose({ q: [0, 0, 3], p: [-8, 0, 0], c: [-10, 0, 0], bE: [165, 22, 0], bD: [160, 24, 0], aE: 34, aD: 40, cE: [4, 3, 0], jE: 8, cD: [4, 3, 0], jD: 8, dE: 0, dD: 0 }),
  torce2: Pose({ q: [2, 0, -3], p: [-2, 0, 0], c: [-4, 0, 0], bE: [132, 22, 10], bD: [128, 24, 10], aE: 88, aD: 96, cE: [16, 3, 0], jE: 32, cD: [16, 3, 0], jD: 32, dE: 0.6, dD: 0.6, y: 0 }),
  beira1: Pose({ q: [14, 0, 8], p: [-10, 0, -8], c: [4, 0, 0], bE: [70, 86, 0], bD: [-20, 88, 0], aE: 14, aD: 10, cE: [-4, 2, 0], jE: 6, cD: [30, 2, 0], jD: 36, dE: 0, dD: 0 }),
  beira2: Pose({ q: [-12, 0, -8], p: [8, 0, 8], c: [2, 0, 0], bE: [-10, 96, 0], bD: [66, 82, 0], aE: 12, aD: 16, cE: [44, 2, 0], jE: 62, cD: [0, 2, 0], jD: 6, dE: 0, dD: 0 }),
  estendeH: Pose({ q: [30, 8, 0], b: [8, 0, 0], p: [6, 10, 0], c: [-26, -10, 0], n: [-10, 0, 0], bD: [104, 6, 0], aD: 6, dD: 0.05, bE: [-34, 24, 0], aE: 30, cE: [52, 8, 0], jE: 52, cD: [-26, 10, -10], jD: 10, pD: -14 }),
  estendeM: Pose({ q: [20, 8, 0], b: [6, 0, 0], p: [4, 8, 0], c: [-18, -8, 0], bD: [98, 6, 0], aD: 4, dD: 0.05, bE: [-26, 34, 0], aE: 20, cE: [26, 3, 0], jE: 26, cD: [-14, 3, 0], jD: 8, pD: -14, dE: 0 }),
  voa: Pose({ q: [24, 0, 0], p: [-10, 0, 0], c: [-26, 0, 0], bD: [120, 12, 0], aD: 14, bE: [110, 30, 0], aE: 20, cE: [40, 4, 0], jE: 20, cD: [-34, 4, 0], jD: 30, pE: -34, pD: -34, dE: 0, dD: 0 }),
  recebe: Pose({ q: [-10, 0, 0], b: [-4, 0, 0], p: [-4, 0, 0], c: [12, 0, 0], bD: [66, 14, 30], aD: 46, bE: [70, 14, 34], aE: 44, dE: 0.15, dD: 0.15, cE: [24, 8, 0], jE: 26, cD: [-16, 10, 0], jD: 8 }),
  abracaH: Pose({ q: [2, 0, 0], p: [6, 0, 0], n: [10, 0, 6], c: [14, 12, 14], bD: [58, 6, 58], aD: 78, bE: [64, 8, 60], aE: 74, dE: 0.2, dD: 0.2, cE: [6, 6, 0], jE: 6, cD: [-4, 6, 0], jD: 4 }),
  abracaM: Pose({ q: [4, 0, 0], p: [4, 0, 0], n: [6, 0, 4], c: [6, 24, 12], bD: [98, 16, 52], aD: 92, bE: [104, 14, 56], aE: 96, dE: 0.2, dD: 0.2, cE: [2, 2, 0], jE: 4, cD: [-10, 2, 0], jD: 92, pD: -40, pE: -26 }),
  maosBoca: Pose({ q: [0, 0, 0], p: [4, 0, 0], c: [2, 0, 4], bE: [62, -4, 48], aE: 128, bD: [60, -4, 50], aD: 130, dE: 0.25, dD: 0.25, mE: 10, mD: 10 }),
  maosPeito: Pose({ p: [0, 0, 0], c: [-4, 0, -6], bE: [34, 4, 62], aE: 122, bD: [32, 4, 60], aD: 118, dE: 0.4, dD: 0.4 }),
  aflita: Pose({ p: [6, 0, 0], c: [10, 0, 0], bE: [150, -14, 40], aE: 118, bD: [150, -14, 40], aD: 118, dE: 0.3, dD: 0.3, oE: 12, oD: 12 }),
  maoTesta: Pose({ p: [10, 0, 0], c: [20, 0, 0], bD: [84, 2, 44], aD: 138, bE: [6, 10, 12], aE: 20, dD: 0.2 }),
  jogaCabeca: Pose({ q: [-6, 0, 0], p: [-16, 0, 0], n: [-16, 0, 0], c: [-30, 0, 0], bE: [168, 26, 20], aE: 96, bD: [168, 26, 20], aD: 96, dE: 0.2, dD: 0.2 }),
};
// passada contínua: f vai de 0 a 1 num ciclo de dois passos
function andar(f, jeito) {
  const m = jeito === 'moca', a = f * Math.PI * 2, amp = m ? 22 : 27, v = Pose(m ? { p: [-3, 0, 0], bE: [0, 16, 10], bD: [0, 16, 10] } : { q: [4, 0, 0], p: [3, 0, 0] });
  const perna = (L, p) => {
    const s = Math.sin(p - Math.PI * 0.93);
    v[IDX['c' + L + 0]] = amp * Math.cos(p) + 5; v[IDX['c' + L + 1]] = m ? 0.5 : 2.5;
    v[IDX['j' + L + 0]] = 5 + 14 * Math.max(0, Math.sin(p * 1.0) * Math.cos(p * 0.5)) + (m ? 46 : 56) * Math.pow(Math.max(0, s), 1.25);
    v[IDX['p' + L + 0]] = 12 * Math.max(0, Math.cos(p)) - 22 * Math.max(0, Math.sin(p - 2.2)) * (p % 6.283 < 3.9 ? 1 : 0.2) + (m ? -8 : 0);
  };
  const p1 = a % (Math.PI * 2), p2 = (a + Math.PI) % (Math.PI * 2); perna('E', p1); perna('D', p2);
  const s = Math.cos(a); v[IDX.bE0] = -26 * s + 2; v[IDX.bD0] = 26 * s + 2; v[IDX.aE0] = 24 - 14 * s; v[IDX.aD0] = 24 + 14 * s;
  v[IDX.q1] = 7 * s; v[IDX.p1] = -13 * s; v[IDX.c1] = 5 * s; v[IDX.q2] = (m ? 5 : 2.5) * Math.sin(a); v[IDX.p2] = -(m ? 5 : 2.5) * Math.sin(a);
  return v;
}
const ANGB = 38 * RAD, qX = new T3.Quaternion(), qZ = new T3.Quaternion(), qT = new T3.Quaternion(), EX = V3(1, 0, 0), EY = V3(0, 1, 0), EZ = V3(0, 0, 1), eul = new T3.Euler(0, 0, 0, 'YXZ'), vA = V3(0, 0, 0), vB = V3(0, 0, 0);
const TROCA = CHAVES.map(([k, i]) => { if (/E$/.test(k)) return [IDX[k.slice(0, -1) + 'D' + i], 1]; if (/^[a-z]D$/.test(k)) return [IDX[k.slice(0, -1) + 'E' + i], 1]; if ('qbpnc'.includes(k) && i > 0 || k === 'g' || k === 'olho' && i === 0) return [IDX[k + i], -1]; return [IDX[k + i], 1]; });
// pontos do corpo que podem encostar no chão: [osso, deslocamento, raio] em metros
const APOIO = [['pe', [0, -0.085, -0.07], 0], ['pe', [0, -0.085, 0.0], 0], ['ponta', [0, -0.026, 0.0], 0], ['ponta', [0, -0.022, 0.055], 0], ['canela', [0, 0, 0.02], 0.055], ['mao', [0, 0, 0], 0.045]];
const APOIOC = [['quadril', [0, 0, -0.02], 0.11], ['peito', [0, 0.05, -0.02], 0.1], ['cabeca', [0, 0.1, 0], 0.1]];

class Ator {
  constructor(d, jeito) {
    Object.assign(this, montarModelo(d)); this.jeito = jeito; this.v = Pose(); this.alvo = this.v; this.dir = 1; this.giro = 0; this.g = 0; this.rapidez = 14;
    this.raiz.scale.setScalar(ESC); this.pos = V3(0, 0, 0); this.vel = V3(0, 0, 0); this.ant = null; this.pisca = 1 + Math.random() * 3; this.olhar = [0, 0]; this.r = valoresDe('neutro'); this.alvoR = this.r; this.vivo = 22; this.solto = false; this.primeira = true; this.cab = [0, 0, 0, 0];
    if (this.osso.saia0) this.saia = Array.from({ length: 10 }, (_, i) => ({ a: 0, w: 0, t: 0, u: 0, d: V3(Math.sin(i / 10 * Math.PI * 2), 0, Math.cos(i / 10 * Math.PI * 2)) }));
  }
  // pose escrita para a direita; olhando para a esquerda troca os lados
  pose(p, rapidez) { if (this.dir < 0 && !this.semEspelho) { const v = new Float32Array(NCH); for (let i = 0; i < NCH; i++) v[TROCA[i][0]] = p[i] * TROCA[i][1]; p = v; } this.alvo = p; if (rapidez) this.rapidez = rapidez; }
  // expressão: um nome de EXPR ou um objeto de canais
  rosto(e, rapidez = 22) { this.alvoR = valoresDe(e); this.vivo = rapidez; }
  passo(dt) {
    const k = this.primeira ? 1 : 1 - Math.exp(-this.rapidez * dt), v = this.v;
    for (let i = 0; i < NCH; i++) v[i] += (this.alvo[i] - v[i]) * k;
    const kr = this.primeira ? 1 : 1 - Math.exp(-this.vivo * dt); for (let i = 0; i < NCAN; i++) this.r[i] += (this.alvoR[i] - this.r[i]) * kr;
    let dg = this.giro - this.g; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); this.g += dg * (this.primeira ? 1 : 1 - Math.exp(-11 * dt));
    this.aplicar(dt); this.primeira = false;
  }
  aplicar(dt) {
    const v = this.v, o = this.osso, r = this.raiz, G = k => v[IDX[k]];
    const tor = (n, k, f = 1) => { eul.set(G(k + 0) * RAD * f, G(k + 1) * RAD * f, G(k + 2) * RAD * f); o[n].quaternion.setFromEuler(eul); };
    tor('quadril', 'q'); tor('barriga', 'b'); tor('peito', 'p'); tor('pescoco', 'n'); tor('cabeca', 'c');
    for (const L of ['E', 'D']) {
      const s = L === 'E' ? 1 : -1, dir = vA.set(Math.sin(ANGB) * s, -Math.cos(ANGB), 0);
      qX.setFromAxisAngle(EX, -G('b' + L + 0) * RAD); qZ.setFromAxisAngle(EZ, (G('b' + L + 1) - 38) * RAD * s); qT.setFromAxisAngle(dir, G('b' + L + 2) * RAD * s);
      o['braco' + L].quaternion.copy(qX).multiply(qZ).multiply(qT);
      const eixo = vB.set(-Math.cos(ANGB), -Math.sin(ANGB) * s, 0);
      o['anteb' + L].quaternion.setFromAxisAngle(eixo, G('a' + L + 0) * RAD); o['mao' + L].quaternion.setFromAxisAngle(eixo, G('m' + L + 0) * RAD);
      const f = G('d' + L + 0); o['dedos' + L].quaternion.setFromAxisAngle(EZ, -f * 1.45 * s); o['dedob' + L].quaternion.setFromAxisAngle(EZ, -f * 1.65 * s);
      o['polegar' + L].quaternion.setFromAxisAngle(dir, f * 0.75 * s).multiply(qT.setFromAxisAngle(EZ, -f * 0.55 * s));
      o['ombro' + L].quaternion.setFromAxisAngle(EZ, (G('o' + L + 0) + Math.max(0, G('b' + L + 0) - 80) * 0.22) * RAD * s);
      qX.setFromAxisAngle(EX, -G('c' + L + 0) * RAD); qZ.setFromAxisAngle(EZ, G('c' + L + 1) * RAD * s); qT.setFromAxisAngle(EY, G('c' + L + 2) * RAD * s);
      o['coxa' + L].quaternion.copy(qX).multiply(qZ).multiply(qT);
      o['canela' + L].quaternion.setFromAxisAngle(EX, G('j' + L + 0) * RAD); o['pe' + L].quaternion.setFromAxisAngle(EX, -G('p' + L + 0) * RAD);
      o['ponta' + L].quaternion.setFromAxisAngle(EX, Math.min(0, G('p' + L + 0) + 8) * RAD);
      eul.set((G('olho1') + this.olhar[1]) * RAD, (G('olho0') + this.olhar[0]) * RAD, 0); o['olho' + L].quaternion.setFromEuler(eul);
    }
    // rosto: os canais, a piscada (as pálpebras também acompanham o olhar) e os vincos que cada canal acende
    this.pisca -= dt; if (this.pisca < -0.16) this.pisca = 1.4 + Math.random() * 3.4;
    const c = this.cara.v, q = this.r, f = this.fecha !== undefined ? this.fecha : this.pisca < 0 ? Math.sin(-this.pisca / 0.16 * Math.PI) : 0; c.set(q);
    const inf = clamp(q[ICAN.fecI], 0, 1) * 0.55, desce = clamp(this.olhar[1] / 40, -0.12, 0.45); c[ICAN.fecI] = inf; c[ICAN.fecS] = clamp(Math.max(q[ICAN.fecS] + desce, f), -0.45, 1) * (1 - inf);
    this.cara.pesos.set(clamp(q[ICAN.sorr], 0, 1) + clamp(q[ICAN.estica], 0, 1) * 0.35, clamp(q[ICAN.sobB], 0, 1), clamp(q[ICAN.mand] * 1.3 - 0.25, 0, 1), clamp(q[ICAN.fecI] * 1.4 - 0.2, 0, 1));
    // chão: o ponto mais baixo do corpo encosta na altura do piso
    r.rotation.set(0, this.g + G('g0') * RAD, 0); r.position.set(0, 0, 0); r.updateMatrixWorld(true);
    let baixo = 1e9;
    const ve = (n, p, raio) => { vA.set(p[0], p[1], p[2]).applyMatrix4(o[n].matrixWorld); baixo = Math.min(baixo, vA.y - raio * ESC); };
    for (const [n, p, raio] of APOIO) for (const L of ['E', 'D']) ve(n + L, p, raio);
    for (const [n, p, raio] of APOIOC) ve(n, p, raio);
    if (this.semChao) baixo = 0;
    r.position.set(this.pos.x, this.pos.y - baixo + G('y0') * ESC, this.pos.z);
    if (this.saia) { this.balancaSaia(dt); this.balancaCabelo(dt); }
    r.updateMatrixWorld(true);
  }
  // cabelo solto: pende para baixo quando a cabeça inclina e passa do ponto quando ela para
  balancaCabelo(dt) {
    const v = this.v, h = Math.min(dt, 0.033), s = this.cab, G = (k, i) => v[IDX[k + i]] * RAD, soma = i => G('q', i) + G('b', i) + G('p', i) + G('n', i) + G('c', i), alvo = [clamp(-soma(0) * 0.8, -0.75, 0.75), clamp(-soma(2) * 0.8, -0.6, 0.6)];
    for (let i = 0; i < 2; i++) { if (this.primeira) { s[i] = alvo[i]; s[i + 2] = 0; } else { s[i + 2] += ((alvo[i] - s[i]) * 170 - s[i + 2] * 11) * h; s[i] += s[i + 2] * h; } this.cara.v[NCAN + i] = Math.sin(s[i]); }
  }
  // saia: cada osso é um pêndulo em volta da cintura; as coxas empurram o pano, a velocidade o deixa para trás
  balancaSaia(dt) {
    const o = this.osso, r = this.raiz.position; if (!this.ant) this.ant = r.clone();
    const vx = vB.copy(r).sub(this.ant).divideScalar(Math.max(dt, 1e-3)); this.ant.copy(r); if (vx.length() > 40) vx.set(0, 0, 0);
    this.vel.lerp(vx, 1 - Math.exp(-14 * dt)); const lv = vB.copy(this.vel).applyAxisAngle(EY, -this.g), h = Math.min(dt, 0.033);
    const pernas = ['E', 'D'].map(L => vA.set(0, -1, 0).applyQuaternion(o['coxa' + L].quaternion).clone());
    this.saia.forEach((s, i) => {
      let emp = 0; pernas.forEach((p, k) => { const lado = k ? -1 : 1, perto = 0.55 + 0.45 * clamp(s.d.x * lado * 1.4 + 0.5, 0, 1); emp = Math.max(emp, (Math.asin(clamp(p.x * s.d.x + p.z * s.d.z, -1, 1)) - 0.2) * perto); });
      const alvo = clamp(-(lv.x * s.d.x + lv.z * s.d.z) * 0.035 - lv.y * 0.05, -0.35, 0.8);
      s.w += ((alvo - s.a) * 95 - s.w * 7) * h; s.a += s.w * h; const a = Math.max(emp, s.a, -0.12);
      vA.set(s.d.z, 0, -s.d.x); o['saia' + i].quaternion.setFromAxisAngle(vA, -a);
    });
  }
}
