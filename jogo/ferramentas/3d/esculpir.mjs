// Gera atlas/modelos3d/<ator>.json: herói, vilão, moça e jacaré esculpidos em código (atores.mjs), comprimidos com meshopt.
// node esculpir.mjs [hero vil girl croc]   (sem nomes, faz todos; cada um vai para um arquivo, dá para rodar em paralelo)
import { writeFileSync, mkdirSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';
import { pessoa, jacare } from './atores.mjs';
const pasta = new URL('../../atlas/modelos3d/', import.meta.url); mkdirSync(pasta, { recursive: true });
await MeshoptEncoder.ready;
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
function empacota(m) {
  const n = m.P.length / 3; let I = m.I;
  const [remap, unicos] = MeshoptEncoder.reorderMesh(I, true, true);
  let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { min[i % 3] = Math.min(min[i % 3], m.P[i]); max[i % 3] = Math.max(max[i % 3], m.P[i]); }
  const esc = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 65535;
  // 24 bytes por vértice: posição u16×3 + vinco u8 + quina u8 | normal i8×3 + material | cor + aspereza u8×4 | ossos u8×4 | pesos u8×4
  const V = new Uint8Array(n * 24), dv = new DataView(V.buffer);
  for (let i = 0; i < n; i++) {
    const k = remap[i]; if (k === 0xffffffff) continue; const o = k * 24;
    for (let a = 0; a < 3; a++) { dv.setUint16(o + a * 2, Math.round((m.P[i * 3 + a] - min[a]) / esc), true); dv.setInt8(o + 8 + a, Math.round(Math.max(-1, Math.min(1, m.N[i * 3 + a])) * 127)); }
    V[o + 6] = Math.round(m.K[i * 3] * 255); V[o + 7] = Math.round(m.K[i * 3 + 1] * 255); dv.setInt8(o + 11, m.K[i * 3 + 2]);
    for (let a = 0; a < 4; a++) V[o + 12 + a] = Math.round(Math.max(0, Math.min(1, m.C[i * 4 + a])) * 255);
    let w = [0, 1, 2, 3].map(a => Math.round(m.W[i * 4 + a] * 255)); w[0] += 255 - w[0] - w[1] - w[2] - w[3];
    for (let a = 0; a < 4; a++) { V[o + 16 + a] = w[a] ? m.J[i * 4 + a] : 0; V[o + 20 + a] = w[a]; }
  }
  return { nv: unicos, ni: I.length, min, esc, v: b64(MeshoptEncoder.encodeVertexBuffer(V.subarray(0, unicos * 24), unicos, 24)), i: b64(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(I.buffer, I.byteOffset, I.byteLength), I.length, 4)) };
}
const quais = process.argv.slice(2).length ? process.argv.slice(2) : ['hero', 'vil', 'girl', 'croc'];
const arr = v => v.map(q => +q.toFixed(5));
for (const id of quais) {
  const t = Date.now(), m = id === 'croc' ? await jacare() : await pessoa(id);
  const s = JSON.stringify({ rosto: m.rosto, ossos: m.ossos.map(o => ({ ...o, p: arr(o.p) })), corpo: empacota(m.corpo), cabecas: Object.fromEntries(Object.entries(m.cabecas).map(([k, v]) => [k, empacota(v)])) });
  writeFileSync(new URL(id + '.json', pasta), s);
  console.log(id, ((Date.now() - t) / 1000).toFixed(1) + ' s', 'triângulos', m.corpo.I.length / 3, Object.values(m.cabecas).map(c => c.I.length / 3).join(' '), s.length, 'bytes');
}
