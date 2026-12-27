// ===================================================================
// Cenário: a visão geral da abertura montada em degraus que recuam. Na frente, o fosso e o píer; sobre o muro de pedra,
// o piso do vilão e o rio represado com o jacaré; atrás da cortina roxa, o teto da moça; no fundo, o céu e os painéis.
// ===================================================================
const Z = { frente: 7, patamar: 5.6, vfloor: 0.4, croc: 2.3, ledge: -1.2, teto: -7 };
const NIVEL = { rio: 9.15, baixo: 0.6 };
const cena = new T3.Scene();
const srgb = h => { const [r, g, b] = hexToRgb(h); return [r / 255, g / 255, b / 255]; };

// ---------- materiais do cenário: cor por vértice, manchas de tinta, rachaduras em nanquim e hachura na sombra, tudo no pixel ----------
const GRAO = 'varying vec3 vMundo; float grao(vec3 p){ return rd(p*1.3)*.5 + rd(p*3.7)*.3 + rd(p*11.)*.2; }';
function materialCena(o = {}, relevo = 0.05, sujeira = 0.5, chave = 'cena', racha = 0, lustro = 1) {
  const m = new T3.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0 }, o));
  return vestirMaterial(m, {
    chave: chave + relevo + sujeira + racha + lustro, lustro, cabecalho: GRAO,
    cor: `float gr = grao(vMundo); float mancha = smoothstep(.44, .46, gr) * .5 + smoothstep(.56, .58, gr) * .5; corV *= mix(1., .8 + .42 * mancha, ${sujeira.toFixed(2)});
      ${racha ? `{ float a = abs(rd(vMundo * vec3(1.1, .8, 1.1) + 7.) - .5), b = abs(rd(vMundo * vec3(2.6, 2.1, 2.6)) - .5), g = rd(vMundo * .7); corV *= 1. - ${racha.toFixed(2)} * max(smoothstep(.014, .006, a) * step(.45, g), smoothstep(.02, .01, b) * step(.62, g)); }` : ''}`,
    risco: 'float fr = .55, mac = .015; float risco = hachura(vec2((vMundo.x * .8 + vMundo.y + vMundo.z * .55) * 7. + rd(vMundo * 1.5) * .6, 0.), rd(vMundo * 3.));',
    shader: s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 pm = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\npm = instanceMatrix * pm;\n#endif\nvMundo = (modelMatrix * pm).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(gr) , dhy = dFdy(gr);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1); vec3 gd = sign(dt) * (dhx * r1 + dhy * r2);
          float longe = smoothstep(60., 16., length(vViewPosition)); normal = normalize(abs(dt) * normal - gd * ${relevo.toFixed(3)} * longe); }`);
    },
  });
}
const MAT = {
  pedra: materialCena({}, 0.14, 0.75, 'cena', 0.8, 0.12), liso: materialCena({}, 0.02, 0.5, 'cena', 0, 0.3), pano: materialCena({ side: T3.DoubleSide }, 0.0, 0.3, 'cena', 0, 0.2),
  metal: materialCena({ metalness: 0.1 }, 0.0, 0.45, 'metal'),
};
const brilho = (hex, f) => { const m = new T3.MeshBasicMaterial({ color: new T3.Color(hex).multiplyScalar(f) }); return m; };

// ---------- ajudantes de malha ----------
const solta3 = q => q.index ? q.toNonIndexed() : q;
function pinta(g, cor, rug = 0.8, f) {
  const n = g.attributes.position.count, P = g.attributes.position, N = g.attributes.normal, C = new Uint8Array(n * 4), base = typeof cor === 'string' ? srgb(cor) : cor;
  for (let i = 0; i < n; i++) { const c = f ? f(P.getX(i), P.getY(i), P.getZ(i), base, N ? N.getY(i) : 0) : base; for (let a = 0; a < 3; a++) C[i * 4 + a] = clamp(c[a], 0, 1) * 255; C[i * 4 + 3] = (c[3] === undefined ? rug : c[3]) * 255; }
  g.setAttribute('color', new T3.BufferAttribute(C, 4, true)); if (g.attributes.uv) g.deleteAttribute('uv'); return g;
}
const vezes = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const lotes = {};                                                   // geometrias por material, fundidas no fim
function poe(mat, g, x = 0, y = 0, z = 0) { if (x || y || z) g.translate(x, y, z); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); (lotes[mat] = lotes[mat] || []).push(g); return g; }
const caixaR = (w, h, d, r = 0.06) => new T3.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
// cilindro entre dois pontos
function barra(a, b, r, seg = 14, r2) {
  const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new T3.CylinderGeometry(r2 === undefined ? r : r2, r, l, seg, 1);
  g.applyMatrix4(new T3.Matrix4().makeRotationFromQuaternion(new T3.Quaternion().setFromUnitVectors(EY, d.divideScalar(l)))); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g;
}
const tubo = (pts, r, seg = 80, lados = 14, fechado) => new T3.TubeGeometry(new T3.CatmullRomCurve3(pts.map(p => V3(...p)), !!fechado, 'catmullrom', 0.05), seg, r, lados, !!fechado);
// rocha: caixa bem dividida com a superfície quebrada por ruído (o topo fica quase plano, para pisar)
function rocha(x0, x1, y0, y1, z0, z1, d, amp, semente, cor, corTopo, fend = 1) {
  d *= 1.2; const w = x1 - x0, h = y1 - y0, p = z1 - z0, g = new T3.BoxGeometry(w, h, p, Math.max(2, Math.round(w / d)), Math.max(2, Math.round(h / d)), Math.max(2, Math.round(p / d)));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = T3.mergeVertices(g, 1e-3), P = m.attributes.position, s = semente;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), topo = suave(y1 - y, 0, 0.45), e = amp * (0.25 + 0.75 * topo);
    const q = ruido(x * 0.9 + s, y * 1.3, z * 0.9) + 0.5 * ruido(x * 2.3, y * 2.9 + s, z * 2.3) + 0.28 * ruido(x * 6 + s, y * 6, z * 6), v = Math.abs(ruido(x * 1.4 + s * 2, y * 0.5, z * 1.1)) < 0.08 ? -0.6 * fend : 0;
    const bx = x - x0 < 1e-3 ? -1 : x1 - x < 1e-3 ? 1 : 0, bz = z - z0 < 1e-3 ? -1 : z1 - z < 1e-3 ? 1 : 0, by = y - y0 < 1e-3 ? -1 : 0;
    P.setXYZ(i, x + bx * (q + v) * e, y + by * (q + 0.5) * amp * 1.2 - (1 - topo) * Math.abs(q) * amp * 0.1 * (bx || bz ? 3 : 1), z + bz * (q + v) * e);
  }
  m.computeVertexNormals(); const ct = srgb(corTopo || cor);
  return pinta(m, cor, 0.92, (x, y, z, c, ny) => { const t = suave(ny, 0.55, 0.9), k = 0.62 + 0.38 * suave(y, y0, y1); return [mix(c[0] * k, ct[0], t), mix(c[1] * k, ct[1], t), mix(c[2] * k, ct[2], t), mix(0.95, 0.78, t)]; });
}
// ---------- muro de pedra: células de Voronoi, cada uma uma pedra abaulada e lascada ----------
function muroDePedra(x0, x1, y0, y1, z, nx, ny, semente) {
  const rnd = sorteio(semente), S = [], dx = (x1 - x0) / nx, dy = (y1 - y0) / ny;
  for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) S.push([x0 + (i + 0.5 + (j & 1) * 0.5 - 0.25 + (rnd() - 0.5) * 0.62) * dx, y0 + (j + 0.5 + (rnd() - 0.5) * 0.55) * dy]);
  const cores = ['#0f4a49', '#0b3b3e', '#125652', '#0d4346', '#17605a', '#0a3438'].map(srgb), gs = [];
  S.forEach((s, k) => {
    let pol = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const corta = (a, b, c) => { const o = []; pol.forEach((p, i) => { const q = pol[(i + 1) % pol.length], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; if (d <= 0) o.push(p); if (d * e < 0) { const t = d / (d - e); o.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]); } }); pol = o; };
    for (const q of S) { if (q === s || !pol.length) continue; const a = q[0] - s[0], b = q[1] - s[1], l = Math.hypot(a, b); if (l > dx * 4) continue; corta(a / l, b / l, (a * (q[0] + s[0]) + b * (q[1] + s[1])) / 2 / l - 0.075); }
    if (pol.length < 3) return;
    for (let r = 0; r < 3; r++) { const o = []; pol.forEach((p, i) => { const q = pol[(i + 1) % pol.length]; o.push([mix(p[0], q[0], 0.24), mix(p[1], q[1], 0.24)], [mix(p[0], q[0], 0.76), mix(p[1], q[1], 0.76)]); }); pol = o; }
    const n = pol.length, c = pol.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), R = 9, P = [], I = [], alt = 0.24 + rnd() * 0.2, cor = cores[Math.floor(rnd() * cores.length)], inc = [(rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.12], sm = rnd() * 50;
    for (let r = 0; r <= R; r++) { const t = r / R, e = r < 4 ? 1 - 0.035 * t * R * 0.55 : 1 - Math.pow((r - 3) / (R - 3), 1.0) * 0.98 - 0.02, h = alt * Math.pow(Math.min(1, t * 2.4), 0.5);
      for (const p of pol) { const x = mix(c[0], p[0], Math.max(0.0, e)), y = mix(c[1], p[1], Math.max(0.0, e)), f = Math.min(1, t * 3); P.push(x, y, z + h + f * (0.075 * ruido(x * 2.4, y * 2.4, sm) + 0.04 * ruido(x * 7, y * 7, sm) + (x - c[0]) * inc[0] + (y - c[1]) * inc[1])); } }
    for (let r = 0; r < R; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    gs.push(pinta(g, cor, 0.72, (x, y, zz, cc) => { const k = 0.55 + 0.45 * suave(zz - z, 0.05, 0.3) + 0.2 * ruido(x * 1.7, y * 1.7, sm); return [...vezes(cc, k), 0.7]; }));
  });
  return gs;
}
// ---------- cortina: pregas fundas que se abrem para baixo, barra solta ----------
function cortina(x0, x1, y0, y1, z, volta) {
  const nx = 400, ny = 30, P = [], I = [], L = x1 - x0;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, s = u * (L + volta); let x = x0 + s, zz = z;
    if (s > L) { const a = Math.min(1, (s - L) / 1.2); x = x1 + Math.sin(a * Math.PI / 2) * 0.76; zz = z - (1 - Math.cos(a * Math.PI / 2)) * 0.76 - Math.max(0, s - L - 1.2); }
    const f = s * 2.1 + 1.6 * Math.sin(s * 0.43) + 0.7 * Math.sin(s * 1.13 + 2), am = mix(0.2, 0.46, v), p = am * (Math.sin(f) + 0.35 * Math.sin(f * 2 + 0.8 + v) + 0.14 * Math.sin(f * 5.3 + v * 3)) + 0.12 * ruido(s * 0.8, v * 2.2, 3) * v;
    const y = mix(y1, y0, v) + (j === ny ? 0 : 0) + v * v * 0.1 * Math.sin(f + 1.2);
    s > L + 1.2 ? P.push(x + p, y, zz) : P.push(x + 0.12 * Math.cos(f) * v, y, zz + p);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1; I.push(a, c, b, b, c, c + 1); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return pinta(g, '#3d0e5c', 0.62, (x, y, zz, c) => { const fundo = suave(zz - z, -0.55, 0.45), v = suave(y, y1, y0); return [...vezes(c, mix(0.3, 1.25, fundo) * mix(0.55, 1, suave(v, 0, 0.12)) * mix(1, 0.72, suave(v, 0.7, 1))), 0.62]; });
}

// ---------- esteiras de setas: moldura vermelha acesa, cinta de nervuras e setas em relevo ----------
const esteiras = [];
const matSeta = new T3.MeshStandardMaterial({ color: '#efe9a0', emissive: '#e6dc7a', emissiveIntensity: 0.75, roughness: 0.4 }), matNervo = new T3.MeshStandardMaterial({ color: '#2b2a12', roughness: 0.55, metalness: 0.3 });
const CORTE = { value: 1 };
for (const m of [matSeta, matNervo]) {
  m.onBeforeCompile = s => {                                          // some nas pontas da esteira
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float meia; varying vec2 vCorte;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCorte = vec2((instanceMatrix * vec4(position, 1.)).x, meia);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCorte;').replace('#include <clipping_planes_fragment>', 'if (abs(vCorte.x) > vCorte.y) discard;');
  }; m.customProgramCacheKey = () => 'esteira';
}
const geoSeta = (() => { const s = new T3.Shape(); s.moveTo(-0.62, 0.27); s.lineTo(0.62, 0.015); s.lineTo(0.62, -0.015); s.lineTo(-0.62, -0.27); s.closePath(); const g = new T3.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 4 }); g.computeVertexNormals(); return g; })();
const geoNervo = new T3.CylinderGeometry(0.045, 0.045, 1, 8).rotateX(0);
function esteira(comp, larg, per, vel, setasLarg = 1) {
  const g = new T3.Group(), r = larg / 2, fundo = new T3.Mesh(pinta(caixaR(comp + 0.5, larg + 0.5, 0.36, 0.1), '#0b0a08', 0.5), MAT.liso); fundo.position.z = -0.2; g.add(fundo);
  const quadro = (w, h, raio, mat, z) => { const p = [[-w, -h], [w, -h], [w, h], [-w, h]], geos = p.map((a, i) => { const b = p[(i + 1) % 4]; return barra([...a, z], [...b, z], raio, 12); }).concat(p.map(a => new T3.SphereGeometry(raio, 14, 10).translate(a[0], a[1], z))); const m = new T3.Mesh(T3.mergeGeometries(geos.map(solta3)), mat); g.add(m); return m; };
  quadro(comp / 2 + 0.12, r + 0.12, 0.062, MAT_NEON, 0.02);
  const paraf = []; for (const x of [-1, 1]) for (const y of [-1, 1]) paraf.push(new T3.CylinderGeometry(0.06, 0.07, 0.06, 6).rotateX(Math.PI / 2).translate(x * (comp / 2 + 0.2), y * (r + 0.2), 0.0)); g.add(new T3.Mesh(pinta(T3.mergeGeometries(paraf), '#8c8c96', 0.4), MAT.metal));
  const nn = Math.ceil(comp / 0.15) + 2, ns = Math.ceil(comp / per) + 2, mk = (geo, mat, n) => { geo = geo.clone(); geo.setAttribute('meia', new T3.InstancedBufferAttribute(new Float32Array(n).fill(comp / 2), 1)); const m = new T3.InstancedMesh(geo, mat, n); m.frustumCulled = false; g.add(m); return m; };
  const nerv = mk(geoNervo, matNervo, nn), setas = mk(geoSeta, matSeta, ns); setas.castShadow = true;
  const e = { g, comp, per, vel, desl: 0, nerv, setas, nn, ns, larg, k: setasLarg }; esteiras.push(e); cena.add(g); return g;
}
const MAT_NEON = brilho('#ff1410', 1.7);
const mtx = new T3.Matrix4(), qId = new T3.Quaternion(), vS = V3(1, 1, 1), vP = V3(0, 0, 0), qVira = new T3.Quaternion().setFromAxisAngle(EZ, Math.PI);
function andaEsteiras(dt) {
  for (const e of esteiras) {
    e.desl += e.vel * dt; const mod = (a, b) => ((a % b) + b) % b;
    for (let i = 0; i < e.nn; i++) { const x = -e.comp / 2 + i * 0.15 + mod(e.desl, 0.15) - 0.15; mtx.compose(vP.set(x, 0, -0.01), qId, vS.set(1, e.larg, 1)); e.nerv.setMatrixAt(i, mtx); }
    for (let i = 0; i < e.ns; i++) { const x = -e.comp / 2 + i * e.per + mod(e.desl, e.per) - e.per / 2; mtx.compose(vP.set(x, 0, 0.04), e.vel < 0 ? qVira : qId, vS.set(e.k, e.k, 1)); e.setas.setMatrixAt(i, mtx); }
    e.nerv.instanceMatrix.needsUpdate = e.setas.instanceMatrix.needsUpdate = true; vS.set(1, 1, 1);
  }
}

// ---------- coração em relevo ----------
const formaCoracao = (() => { const s = new T3.Shape(), N = 80; for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, x = 16 * Math.sin(t) ** 3 / 17, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) / 17; i ? s.lineTo(x, y) : s.moveTo(x, y); } return s; })();
const geoCoracao = (() => {                                          // almofada: anéis do contorno até o meio, frente e costas
  const c = formaCoracao.getPoints(1).slice(0, -1), n = c.length, R = 16, P = [], I = [], o = [0, -0.02];
  for (const f of [1, -1]) { const b = P.length / 3; for (let r = 0; r <= R; r++) { const t = r / R, k = Math.sin((1 - t) * Math.PI / 2); for (const q of c) { const vale = 1 - 0.34 * Math.exp(-((q.x * k * 5) ** 2)) * suave((q.y) * k, 0.05, 0.6); P.push(mix(o[0], q.x, k), mix(o[1], q.y, k), f * (0.06 + 0.46 * Math.pow(1 - k * k, 0.5) * vale)); } }
    for (let r = 0; r < R; r++) for (let i = 0; i < n; i++) { const a = b + r * n + i, d = b + r * n + (i + 1) % n, e = a + n, g = d + n; f > 0 ? I.push(a, e, d, d, e, g) : I.push(a, d, e, d, g, e); } }
  for (let i = 0; i < n; i++) { const a = i, d = (i + 1) % n, e = (R + 1) * n; I.push(a, d, a + e, d, d + e, a + e); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = T3.mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
})();
const matCoracao = vestirMaterial(new T3.MeshStandardMaterial({ color: '#e30d1b', roughness: 0.3, emissive: '#5a0006', emissiveIntensity: 0.35 }), { chave: 'coracao', semRuido: true, semCor: true });

const COISAS = {};                       // peças que se mexem
function montarCenario() {
  const x = mx, y = my, B = -95, DIR = 265;           // até onde o cenário segue para os lados
  // ---- fosso: chão, muro, contenção ----
  const yF = y(226), yV = y(137), topoMuro = yV - 0.42;
  poe('pedra', pinta(new T3.PlaneGeometry(x(128.4) - x(B), 40, 60, 40).rotateX(-Math.PI / 2), '#20222c', 0.9, (a, b, c, k) => [...vezes(k, 0.8 + 0.3 * ruido(a, c)), 0.9]), (x(128.4) + x(B)) / 2, yF - 0.02, 4.4 + 20);
  { const rnd = sorteio(5); for (let i = 0; i < 27; i++) { const l = 1.55, cx = x(20) + i * l; if (cx > x(128)) break; poe('liso', pinta(caixaR(l - 0.05, 0.34, 0.9, 0.07), rnd() < 0.5 ? '#5a5b62' : '#4c4d55', 0.8), cx + l / 2 - 0.2, yF - 0.12, 9.35); } }
  poe('pedra', pinta(new T3.PlaneGeometry(x(129) - x(20), topoMuro - yF + 0.3).translate((x(129) + x(20)) / 2, (topoMuro + yF) / 2 - 0.55, 4.42), '#02090a', 1));
  const baixa = 0.5, xr = x(98.5);                    // na frente do rio o muro é mais baixo, para o jacaré aparecer
  for (const g of [...muroDePedra(x(20), xr, yF - 0.1, topoMuro - 0.42, 4.44, 9, 6, 11), ...muroDePedra(xr, x(129.4), yF - 0.1, topoMuro - 0.42 - baixa, 4.44, 4, 6, 12)]) poe('pedra', g);
  { const rnd = sorteio(9), n = 15, l = (x(129.8) - x(21)) / n; for (let i = 0; i < n; i++) poe('pedra', pinta(caixaR(l - 0.05, 0.4, 0.95, 0.09, 4), ['#1a6b66', '#145a58', '#1f7a70'][Math.floor(rnd() * 3)], 0.6), x(21) + (i + 0.5) * l, topoMuro - 0.2 - (x(21) + (i + 0.5) * l > xr ? baixa : 0), 4.3); }
  for (const g of muroDePedra(-4.4 - 6, -4.4 + 6, yF - 2.5, NIVEL.rio - 0.1, 0, 6, 7, 21)) { g.rotateY(Math.PI / 2); poe('pedra', g, x(129.4), 0, 0); }
  poe('pedra', pinta(new T3.PlaneGeometry(26, 6).rotateY(Math.PI / 2).translate(x(129.35), y(217) - 3.4, 17), '#0c2a2c', 0.9));
  // fundo escuro atrás do patamar e da escada
  poe('pedra', rocha(x(B), x(21), yF - 0.6, yV - 0.5, -2, 2.1, 0.55, 0.16, 3, '#1b1d3c', '#1b1d3c'));
  // ---- escada da esquerda ----
  const N = 12, ex0 = x(58), ex1 = x(22), ey0 = y(221), ey1 = y(161);
  for (let i = 0; i < N; i++) {
    const w = (ex0 - ex1) / N, h = (ey1 - ey0) / N, cx = ex0 - (i + 0.5) * w, cy = ey0 + (i + 1) * h;
    poe('liso', pinta(caixaR(w + 0.18, 0.15, 3.3, 0.05, 4), '#8d8f96', 0.55), cx + 0.03, cy - 0.075, Z.frente);
    poe('liso', pinta(caixaR(w + 0.02, h + 0.1, 3.16, 0.03), '#121218', 0.8), cx, cy - 0.15 - h / 2, Z.frente);
    poe('liso', pinta(caixaR(0.035, 0.05, 3.1, 0.015), '#e2dc92', 0.5), cx + w / 2 + 0.1, cy - 0.01, Z.frente);
  }
  for (const s of [-1, 1]) { const zz = Z.frente + s * 1.72; poe('liso', pinta((() => { const f = new T3.Shape(); f.moveTo(ex0 + 0.25, yF - 0.05); f.lineTo(ex0 + 0.25, ey0 + 0.1); f.lineTo(ex1, ey1 - 0.12); f.lineTo(ex1, yF - 0.05); return new T3.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); })(), '#17182c', 0.8), 0, 0, zz - 0.06); }
  // ---- patamar: laje sobre pilares, com guarda atrás ----
  poe('liso', pinta(caixaR(x(22) - x(B), 0.42, 6.4, 0.09, 4), '#4b4c55', 0.75), (x(22) + x(B)) / 2, y(161) - 0.21, 5.6);
  poe('liso', pinta(caixaR(x(22) - x(B) + 0.06, 0.12, 6.5, 0.04), '#7f818a', 0.6), (x(22) + x(B)) / 2, y(161) - 0.1, 5.6);
  for (let i = 0; i < 7; i++) { const cx = x(17) - i * 3.6; poe('liso', pinta(new T3.CylinderGeometry(0.27, 0.34, 6.6, 20), '#26273f', 0.8), cx, y(161) - 3.7, 8); poe('liso', pinta(new T3.CylinderGeometry(0.42, 0.3, 0.35, 20), '#3a3b58', 0.8), cx, y(161) - 0.6, 8); }
  // ---- piso do vilão: lajes de concreto, placa clara no meio com junta preta ----
  {
    const rnd = sorteio(31), larg = 2.6; for (let i = 0; i < 26; i++) for (let j = 0; j < 3; j++) { const cx = x(96.5) - (i + 0.5) * larg; if (cx < x(B)) break; const f = j === 2 ? 1.95 : 2.55, cz = [-3.0, -0.4, 1.88 + 0.0][j]; if (cx < x(21) && j === 2) continue; const t = 0.85 + rnd() * 0.3; poe('liso', pinta(caixaR(larg - 0.05, 0.5, f - 0.05, 0.05), vezes(srgb('#45464d'), t), 0.78), cx, yV - 0.25 - 0.012 * rnd(), cz); }
    poe('liso', pinta(caixaR(x(96.5) - x(20), 0.44, 1.7, 0.08, 4), '#3b3c44', 0.75), (x(96.5) + x(20)) / 2, yV - 0.23, 3.78);
    poe('liso', pinta(caixaR(x(82) - x(32), 0.1, 4.6, 0.03), '#050508', 0.9), (x(82) + x(32)) / 2, yV + 0.0, 0.55); poe('liso', pinta(caixaR(x(81) - x(33), 0.12, 4.25, 0.05, 4), '#7c80a4', 0.42), (x(81) + x(33)) / 2, yV + 0.012, 0.55);
    for (const a of [34.5, 79.5]) for (const b of [-1.3, 2.4]) poe('metal', pinta(new T3.CylinderGeometry(0.09, 0.1, 0.05, 18), '#b9bccb', 0.35), x(a), yV + 0.09, b);
  }
  poe('pedra', rocha(x(96), x(98.4), NIVEL.rio - 1.4, yV - 0.03, -3.6, 4.2, 0.24, 0.24, 8, '#3a3b42', '#4b4c54'));
  // ---- cortina e teto da moça ----
  const yT = y(58), tz0 = -10.6, tz1 = -3.5; const cr = cortina(x(6), x(95.6), yV - 0.05, yT - 0.5, -4.35, 7); poe('pano', cr);
  poe('pano', pinta(new T3.PlaneGeometry(x(97) - x(5), yT - yV).translate((x(97) + x(5)) / 2 - 0, (yT + yV) / 2, -5.6), '#0a0212', 1).translate(0, 0, 0));
  const VX = [x(VAO.x0), x(VAO.x1)];
  const roxo = '#3a1c40', roxoT = '#5a3152', tetoB = yT - 0.95;
  poe('pedra', rocha(x(4), VX[0], tetoB, yT, tz0, tz1, 0.2, 0.3, 1, roxo, roxoT)); poe('pedra', rocha(VX[1], x(97), tetoB, yT, tz0, tz1, 0.2, 0.3, 1, roxo, roxoT));
  poe('pedra', rocha(x(-9), x(5), yV + 0.0, yT - 0.35, -10.6, -4.6, 0.32, 0.55, 14, '#260a36', '#40203f')); poe('pedra', rocha(x(-17), x(-7), yV - 0.0, yT - 3.6, -10, -5, 0.32, 0.5, 15, '#1d0a2c', '#36203f'));
  { // o trecho que o raio derruba: blocos que se encaixam
    const g = new T3.Group(), rnd = sorteio(77), nx = 5, nz = 6; COISAS.vao = { g, ped: [] };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const w = (VX[1] - VX[0]) / nx, d = (tz1 - tz0) / nz, geo = rocha(-w / 2 - 0.02, w / 2 + 0.02, -0.95, 0, -d / 2 - 0.02, d / 2 + 0.02, 0.2, 0.05, i * 7 + j, roxo, roxoT, 0), m = new T3.Mesh(geo, MAT.pedra), cx = VX[0] + (i + 0.5) * w, cz = tz0 + (j + 0.5) * d; m.position.set(cx, yT, cz); m.castShadow = m.receiveShadow = true; g.add(m); COISAS.vao.ped.push({ m, x: cx, y: yT, z: cz, atraso: Math.abs(i - 2) * 0.05 + rnd() * 0.16, r: V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5), vx: (rnd() - 0.5) * 1.6 }); }
    cena.add(g);
  }
  // ponte do lado direito, com o buraco do alçapão
  const px0 = x(97), px1 = x(128.5), a0 = x(ALC.x0 - 1), a1 = x(ALC.x1 + 1), az0 = -9, az1 = -5;
  const laje = (xa, xb, za, zb, c = '#4b2b49') => poe('pedra', pinta(caixaR(xb - xa, 0.6, zb - za, 0.07, 3), c, 0.7), (xa + xb) / 2, yT - 0.3, (za + zb) / 2);
  laje(px0, a0, tz0, tz1); laje(a1, px1, tz0, tz1); laje(a0, a1, tz0, az0); laje(a0, a1, az1, tz1);
  for (const zz of [tz1 + 0.06, tz0 - 0.06]) { poe('metal', pinta(caixaR(px1 - px0, 0.34, 0.14, 0.04), '#7d7f8e', 0.4), (px0 + px1) / 2, yT - 0.62, zz); for (let i = 0; i < 18; i++) poe('metal', pinta(new T3.SphereGeometry(0.05, 10, 8), '#a9abb8', 0.35), px0 + 0.2 + i * (px1 - px0 - 0.4) / 17, yT - 0.62, zz + (zz > -7 ? 0.08 : -0.08)); }
  for (const xx of [px0 + 0.5, a0 - 0.2, a1 + 0.2, px1 - 0.4]) poe('metal', pinta(caixaR(0.22, 0.4, tz1 - tz0, 0.04), '#3b3d4a', 0.5), xx, yT - 0.8, (tz0 + tz1) / 2);
  { // folhas vermelhas do alçapão
    const w = (a1 - a0) / 2, d = az1 - az0; COISAS.alc = [-1, 1].map(s => { const p = new T3.Group(), gs = [pinta(caixaR(w - 0.05, 0.2, d - 0.06, 0.05, 4), '#8e0d10', 0.45).translate(-s * w / 2, 0, 0)]; for (const q of [-1, 1]) gs.push(pinta(caixaR(w - 0.4, 0.05, 0.12, 0.02), '#5c0608', 0.5).translate(-s * w / 2, 0.11, q * d * 0.3)); gs.push(pinta(caixaR(0.12, 0.05, d - 0.5, 0.02), '#5c0608', 0.5).translate(-s * w * 0.18, 0.11, 0), pinta(caixaR(0.12, 0.05, d - 0.5, 0.02), '#5c0608', 0.5).translate(-s * w * 0.82, 0.11, 0));
      const m = new T3.Mesh(T3.mergeGeometries(gs.map(q => { q = solta3(q); if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), MAT.liso); m.castShadow = m.receiveShadow = true; p.add(m); p.position.set(s > 0 ? a1 : a0, yT - 0.12, (az0 + az1) / 2); cena.add(p); return { p, s }; });
    for (const s of [a0, a1]) for (let i = 0; i < 4; i++) poe('metal', pinta(new T3.CylinderGeometry(0.07, 0.07, 0.4, 12).rotateX(Math.PI / 2), '#b9bbc6', 0.35), s, yT - 0.08, az0 + 0.6 + i * (d - 1.2) / 3);
  }
  // ---- postes e a grade ----
  const topo = yT + 12.5, gx = [x(GRADE.x0 - 1.6), x(GRADE.x1 + 1.6)], gz = [-9.6, -4.5];
  for (const xx of gx) for (const zz of gz) {
    poe('metal', pinta(new T3.CylinderGeometry(zz > -7 ? 0.13 : 0.2, zz > -7 ? 0.13 : 0.2, topo - yT, 20).translate(0, (topo - yT) / 2, 0), '#a4a6b4', 0.38), xx, yT, zz); poe('metal', pinta(new T3.CylinderGeometry(0.36, 0.4, 0.22, 28), '#6c6e7c', 0.45), xx, yT + 0.1, zz);
    for (let i = 0; i < 6; i++) { poe('metal', pinta(new T3.TorusGeometry(zz > -7 ? 0.14 : 0.21, 0.035, 8, 22).rotateX(Math.PI / 2), '#6c6e7c', 0.4), xx, yT + 1.6 + i * 2, zz); const t = i / 6 * Math.PI * 2; poe('metal', pinta(new T3.CylinderGeometry(0.04, 0.04, 0.06, 6), '#d0d2dc', 0.3), xx + Math.cos(t) * 0.29, yT + 0.23, zz + Math.sin(t) * 0.29); }
  }
  { // treliça em caixa: quatro montantes, travessas, diagonais e soldas
    const g = [], a = x(GRADE.x0 + 0.6), b = x(GRADE.x1 - 0.6), c = -9.1, d = -5, h = 10.4, n = 7, M = (p, q, r, k = '#c3c5d0') => g.push(pinta(barra(p, q, r, 12), k, 0.36)), S = (p, r) => g.push(pinta(new T3.SphereGeometry(r, 12, 9).translate(...p), '#8f919e', 0.42));
    for (const xx of [a, b]) for (const zz of [c, d]) M([xx, 0, zz], [xx, h, zz], 0.1);
    for (let i = 0; i <= n; i++) { const yy = i * h / n; for (const zz of [c, d]) M([a, yy, zz], [b, yy, zz], 0.07); for (const xx of [a, b]) M([xx, yy, c], [xx, yy, d], 0.07); for (const xx of [a, b]) for (const zz of [c, d]) S([xx, yy, zz], 0.155);
      if (i < n) { const y1 = yy + h / n, s = i % 2; for (const zz of [c, d]) M([s ? a : b, yy, zz], [s ? b : a, y1, zz], 0.05, '#9c9eac'); for (const xx of [a, b]) { M([xx, yy, s ? c : d], [xx, y1, s ? d : c], 0.05, '#9c9eac'); } } }
    for (let i = 0; i < 6; i++) { const xx = mix(a, b, (i + 0.5) / 6); for (const zz of [c, d]) g.push(pinta(new T3.ConeGeometry(0.07, 0.24, 12).rotateX(Math.PI).translate(xx, -0.1, zz), '#d9dbe4', 0.25)); }
    const m = new T3.Mesh(T3.mergeGeometries(g.map(q => { q = solta3(q); if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), MAT.metal); m.castShadow = m.receiveShadow = true; cena.add(m); COISAS.grade = m;
  }
  // ---- chão cinza da direita: rocha em degraus com beirais claros ----
  const yL = y(130);
  poe('pedra', rocha(x(131.6), x(DIR), NIVEL.rio - 1.5, yL, -4.5, 0.9, 0.3, 0.3, 4, '#33343a', '#4a4b50')); poe('pedra', rocha(x(136.5), x(DIR), NIVEL.rio - 1.5, yL - 0.02, -9, -4.2, 0.42, 0.34, 6, '#33343a', '#46474c')); poe('pedra', rocha(x(133), x(DIR), NIVEL.rio - 1.5, yL - 0.06, -15, -8.6, 0.55, 0.5, 7, '#2c2d34', '#3c3d43'));
  for (const [xa, zz, yy] of [[132, 1.02, yL - 0.28], [137, 1.12, yL - 0.75]]) for (let i = 0; i < 22; i++) { const l = 1.6, cx = x(xa) + (i + 0.5) * l; if (cx > x(DIR)) break; poe('liso', pinta(caixaR(l - 0.04, 0.17, 0.42, 0.05, 3), '#9a9ca3', 0.5), cx, yy, zz); }
  // ---- escada rolante ----
  {
    const F = V3(x(165.6), y(123.2), Z.ledge), T = V3(x(126.6), yT, Z.teto), d = T.clone().sub(F), hz = V3(d.x, 0, d.z), Lh = hz.length(); hz.divideScalar(Lh); const lado = V3(-hz.z, 0, hz.x), lg = 1.45, ang = Math.atan2(d.y, Lh), n = 26;
    const rot = new T3.Matrix4().makeBasis(hz, EY, lado.clone()); COISAS.rol = { F, d, n, rot, m: null };
    const deg = T3.mergeGeometries([pinta(caixaR(Lh / n * 1.02, 0.09, lg * 2 - 0.16, 0.025), '#a6a8b2', 0.4), pinta(caixaR(Lh / n * 0.9, d.y / n + 0.05, lg * 2 - 0.2, 0.02).translate(-0.02, -d.y / n / 2 - 0.02, 0), '#241033', 0.6), pinta(caixaR(0.04, 0.03, lg * 2 - 0.16, 0.012).translate(-Lh / n / 2 + 0.02, 0.045, 0), '#efe39a', 0.4), ...Array.from({ length: 13 }, (_, i) => pinta(caixaR(Lh / n * 0.9, 0.025, 0.05, 0.01).translate(0, 0.052, -lg + 0.25 + i * (lg * 2 - 0.5) / 12), '#74767f', 0.4))].map(q => { q = solta3(q); if (q.attributes.uv) q.deleteAttribute('uv'); return q; }));
    const im = new T3.InstancedMesh(deg, MAT.liso, n + 1); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; cena.add(im); COISAS.rol.m = im;
    const ao = (geo, along, up, side) => { geo.applyMatrix4(new T3.Matrix4().makeRotationZ(ang)); geo.applyMatrix4(rot); const p = F.clone().addScaledVector(hz, along).addScaledVector(lado, side); p.y += up; return geo.translate(p.x, p.y, p.z); }, LL = Math.hypot(Lh, d.y);
    for (const s of [-1, 1]) {                  // o lado da câmera é baixo, para ver os pés
      poe('liso', pinta(ao(caixaR(LL + 0.7, 0.75, 0.16, 0.07, 4), Lh / 2, d.y / 2 - 0.42, s * (lg + 0.02)), '#3a1452', 0.45)); poe('metal', pinta(ao(caixaR(LL + 0.75, 0.09, 0.24, 0.04, 4), Lh / 2, d.y / 2 + 0.0, s * (lg + 0.02)), '#8b8d9b', 0.35));
      if (s > 0) { poe('liso', pinta(ao(caixaR(LL + 0.5, 0.75, 0.05, 0.02), Lh / 2, d.y / 2 + 0.42, s * (lg + 0.05)), '#5b2a7c', 0.18)); poe('liso', pinta(ao(caixaR(LL + 0.9, 0.17, 0.27, 0.08, 6), Lh / 2, d.y / 2 + 0.9, s * (lg + 0.05)), '#0c0a10', 0.35)); } }
    poe('liso', pinta(ao(caixaR(LL, 0.35, lg * 2, 0.05), Lh / 2, d.y / 2 - 0.95, 0), '#160722', 0.7));
    // esteira de setas inclinada, do lado de trás, e a reta em cima do teto
    const comp = LL * 0.72, e = esteira(comp, 0.78, 2.35, 3.4, 1.12), pm = F.clone().addScaledVector(hz, Lh * 0.5).addScaledVector(lado, lg + 0.6); e.position.set(pm.x, pm.y + d.y * 0.5 + 2.55, pm.z);
    e.quaternion.setFromRotationMatrix(rot.clone().multiply(new T3.Matrix4().makeRotationZ(ang)).multiply(new T3.Matrix4().makeRotationY(0))); if (V3(0, 0, 1).applyQuaternion(e.quaternion).z < 0) { e.quaternion.multiply(new T3.Quaternion().setFromAxisAngle(EY, Math.PI)); esteiras.at(-1).vel *= -1; }
    const f = esteira(x(134) - x(107), 0.78, 2.6, -3.0, 1.12); f.position.set((x(134) + x(107)) / 2, y(42.5) + 0.2, -10.7);
    for (const xx of [108.5, 121, 133]) poe('metal', pinta(barra([x(xx), yT - 0.7, -10.98], [x(xx), y(44), -10.98], 0.09, 14), '#6c6e7c', 0.4));
  }
  // ---- as outras esteiras ----
  esteira(x(105.7) - x(44.5), 0.62, 2.42, -3.35, 0.95).position.set((x(105.7) + x(44.5)) / 2, y(161.6), 5.2);
  for (const xx of [50, 75, 100]) poe('metal', pinta(barra([x(xx), y(161.6), 4.5], [x(xx), y(161.6), 5.05], 0.12, 14), '#5a5c68', 0.4));
  esteira(x(79) - x(44.8), 0.62, 2.42, 3.35, 0.95).position.set((x(79) + x(44.8)) / 2, y(86), -3.5);
  for (const xx of [50, 74]) poe('metal', pinta(barra([x(xx), y(82), -4.4], [x(xx), yT - 0.6, -4.0], 0.04, 10), '#5a5c68', 0.4));
  { const e = esteira(7.0, 0.95, 2.42, 3.9, 1.2); e.rotation.z = Math.PI / 2; e.position.set(x(13.4), y(170), 2.48); }
  // ---- píer: tábuas de pedra, canos, estacas ----
  const yP = y(217);
  { const rnd = sorteio(41), l = 1.5; for (let i = 0; i < 26; i++) { const cx = x(126.4) + (i + 0.5) * l; if (cx > x(DIR)) break; poe('liso', pinta(caixaR(l - 0.05, 0.34, 3.5, 0.07, 4), vezes(srgb('#343648'), 0.85 + rnd() * 0.3), 0.62), cx, yP - 0.17, Z.frente); }
    poe('liso', pinta(caixaR(x(DIR) - x(126.4), 0.3, 0.2, 0.05), '#a2a4ad', 0.45), (x(DIR) + x(126.4)) / 2, yP - 0.28, Z.frente + 1.8);
    for (let i = 0; i < 9; i++) for (const s of [-1.3, 1.3]) poe('liso', pinta(new T3.CylinderGeometry(0.2, 0.24, 4, 18), '#1d1e2a', 0.7), x(130) + i * 4, yP - 2.2, Z.frente + s);
    const cano = (xa, alt, zz) => { const c = '#8f919d'; poe('metal', pinta(tubo([[xa, yP, zz], [xa, yP + alt - 0.35, zz], [xa + 0.09, yP + alt - 0.1, zz], [xa + 0.35, yP + alt, zz], [xa + 1.5, yP + alt, zz], [x(DIR), yP + alt, zz]], 0.17, 140, 20), c, 0.32)); poe('metal', pinta(new T3.CylinderGeometry(0.28, 0.32, 0.14, 22), '#5c5e6b', 0.4), xa, yP + 0.07, zz); for (let i = 1; i < 6; i++) { poe('metal', pinta(barra([xa + i * 4.2, yP, zz], [xa + i * 4.2, yP + alt, zz], 0.12, 16), c, 0.35)); poe('metal', pinta(new T3.TorusGeometry(0.19, 0.045, 10, 24).rotateY(Math.PI / 2), '#5c5e6b', 0.4), xa + i * 4.2 - 1.6, yP + alt, zz); } };
    cano(x(149), 1.75, 5.55); cano(x(142), 0.95, 5.85);
  }
  // ---- laje que corre no fosso ----
  { const g = T3.mergeGeometries([pinta(caixaR(6.6, 0.16, 3.0, 0.05, 4), '#3a3d5e', 0.4), pinta(caixaR(6.75, 0.08, 3.12, 0.03), '#0a0a12', 0.7).translate(0, -0.08, 0), ...[-1, 1].flatMap(a => [-1, 1].map(b => pinta(new T3.CylinderGeometry(0.1, 0.1, 0.05, 16), '#9a9cb0', 0.3).translate(a * 3, 0.09, b * 1.2)))].map(q => { q = solta3(q); if (q.attributes.uv) q.deleteAttribute('uv'); return q; })); const m = new T3.Mesh(g, MAT.liso); m.receiveShadow = true; m.position.set(0, yF + 0.02, Z.frente); cena.add(m); COISAS.laje = m; }
  // ---- painéis de corações ----
  COISAS.cor = [0, 1].map(s => {
    const g = new T3.Group(), cx = [61.8, 128.5][s], w = 8.3, gs = [pinta(caixaR(w, 2.3, 0.3, 0.08, 4), '#08080a', 0.5)];
    const cs = CASAS[s].map((_, k) => { const xx = -w / 2 + w * (k + 0.5) / 4; gs.push(pinta(caixaR(w / 4 - 0.16, 2.02, 0.12, 0.05, 4), '#33333a', 0.6).translate(xx, 0, 0.13)); const m = new T3.Mesh(geoCoracao, matCoracao); m.scale.setScalar(0.74); m.position.set(xx, -0.02, 0.36); g.add(m); return m; });
    const f = new T3.Mesh(T3.mergeGeometries(gs.map(q => { q = solta3(q); if (q.attributes.uv) q.deleteAttribute('uv'); return q; })), MAT.liso); g.add(f); g.position.set(x(cx), y(13), -13); cena.add(g); return { g, cs, esc: [1, 1, 1, 1] };
  });
  // ---- nuvens lilás de contorno preto ----
  const nuvem = (cx, cy, cz, w, h, sem) => {
    const rnd = sorteio(sem), g = [], bor = [], n = Math.round(w * 3.2); for (let i = 0; i < n; i++) { const t = (rnd() * 2 - 1), e = Math.sqrt(Math.max(0, 1 - t * t)), r = (0.35 + rnd() * 0.65) * h * (0.35 + 0.5 * e), px = t * w / 2, py = (rnd() - 0.5) * h * e * 0.62, pz = (rnd() - 0.5) * 1.6; g.push(new T3.IcosahedronGeometry(r, 4).scale(1.25, 0.8, 1).translate(px, py, pz)); bor.push(new T3.IcosahedronGeometry(r + 0.15, 3).scale(1.25, 0.84, 1).translate(px, py, pz)); }
    const limpa = a => T3.mergeGeometries(a.map(q => { q.deleteAttribute('uv'); return q; })), m = new T3.Mesh(pinta(limpa(g), '#8d78d6', 0.95, (a, b, c, k) => [...vezes(k, 0.78 + 0.3 * suave(b, -h / 2, h / 2)), 0.95]), MAT_NUVEM), o = new T3.Mesh(limpa(bor), MAT_PRETO); const G = new T3.Group(); G.add(m, o); G.position.set(cx, cy, cz); cena.add(G); (COISAS.nuvens = COISAS.nuvens || []).push({ G, x: cx, f: rnd() * 6 }); return G;
  };
  nuvem(-19, 25.5, -26, 11, 2.7, 1); nuvem(-7, 21.4, -24, 12.5, 2.3, 2); nuvem(20.5, 25, -26, 12.5, 2.6, 3); nuvem(23.5, 18.6, -24, 8, 2, 4); nuvem(-34, 19, -28, 10, 2.6, 5); nuvem(38, 22.5, -28, 12, 2.6, 6); nuvem(3, 30, -30, 13, 2.4, 7); nuvem(-26, 32, -32, 12, 2.4, 8); nuvem(28, 32, -32, 14, 2.6, 9);
  COISAS.banco = [nuvem(x(61.8) - 9, 0, -16, 13, 2.6, 21), nuvem(x(61.8) + 1.5, 0, -17, 14, 2.4, 22), nuvem(x(61.8) + 12, 0, -16, 13, 2.8, 23)]; for (const g of COISAS.banco) g.visible = false;      // só nos planos fechados dela
  // ---- funde tudo ----
  for (const k in lotes) { const m = new T3.Mesh(T3.mergeGeometries(lotes[k]), MAT[k]); m.castShadow = m.receiveShadow = true; cena.add(m); lotes[k].forEach(g => g.dispose()); }
}
const MAT_NUVEM = vestirMaterial(new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#3a2f78', emissiveIntensity: 0.35 }), { chave: 'nuvem' }), MAT_PRETO = new T3.MeshBasicMaterial({ color: '#05040c', side: T3.BackSide });

// ---------- movimento das peças (lê o estado da lógica) ----------
const alcAng = { v: 0 };
function mexeCenario(dt, t) {
  andaEsteiras(dt);
  const jogo = state === 'play' || state === 'over';
  COISAS.grade.position.y = my(GRADE.baixo + (jogo ? gradeDy() : 0)) + 0.12;
  const f = jogo ? alcapaoFase() : 'fechado', alvo = f === 'aberto' || f === 'abrindo' ? 1 : 0; alcAng.v += (alvo - alcAng.v) * (1 - Math.exp(-dt * 18));
  for (const { p, s } of COISAS.alc) p.rotation.z = s * alcAng.v * 1.45;
  COISAS.laje.position.x = mx(jogo ? lajeMeio(playFrames) : 62 + 34 * Math.cos(t * 0.5));
  const r = COISAS.rol, q = (t * 0.55) % 1; for (let i = 0; i <= r.n; i++) { const k = (i + q) / r.n; mtx.copy(r.rot); mtx.setPosition(r.F.x + r.d.x * k, r.F.y + r.d.y * k - 0.05 - (k > 0.985 || k < 0.012 ? 0.1 : 0), r.F.z + r.d.z * k); r.m.setMatrixAt(i, mtx); } r.m.instanceMatrix.needsUpdate = true;
  // vão: os blocos caem de dentro para fora
  const v = COISAS.vao; v.t = vao.abre > 0 ? (v.t || 0) + dt : 0; const aberto = vao.abre > 0;
  if (aberto || v.mexeu) for (const b of v.ped) { const a = Math.max(0, v.t - b.atraso); b.m.position.set(b.x + b.vx * a, b.y - 11 * a * a, b.z); b.m.rotation.set(b.r.x * a * 6, b.r.y * a * 6, b.r.z * a * 6); b.m.visible = a < 1.5; } v.mexeu = aberto;
  // corações dos painéis: batem, e os perdidos somem
  COISAS.cor.forEach((p, s) => p.cs.forEach((m, k) => { const vivo = coracaoAceso(s, k) ? 1 : 0; p.esc[k] += (vivo - p.esc[k]) * (1 - Math.exp(-dt * (vivo ? 9 : 30))); const bate = 1 + 0.05 * Math.pow(Math.max(0, Math.sin(t * 5 - k * 0.5)), 6); m.visible = p.esc[k] > 0.02; m.scale.setScalar(0.74 * p.esc[k] * bate); m.rotation.y = Math.sin(t * 1.3 + k) * 0.16; }));
  COISAS.nuvens.forEach(n => { n.G.position.x = n.x + Math.sin(t * 0.06 + n.f) * 1.3; });
}
