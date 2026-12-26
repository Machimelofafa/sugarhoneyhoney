// ===================================================================
// Quadrinho: luz em degraus, hachura e nanquim nos vincos (vale para atores e cenário), rosto pintado à mão e contorno preto.
// Cada vértice traz cor + aspereza, vinco (cavidade), quina (aresta) e material, tirados da própria escultura.
// ===================================================================
const V3 = (x, y, z) => new T3.Vector3(x, y, z);
const RUIDO_GLSL = `
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float rd(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// troca a luz contínua por quatro tons chapados; a hachura entra na passagem para a sombra
const TOM_GLSL = `
vec3 tomDeTinta(vec3 luz, vec3 alb, vec3 brilho, float risco, float forca, float mac){
  vec3 E = luz / max(alb, vec3(.012)); float L = max(E.r, max(E.g, E.b)); vec3 croma = mix(vec3(1.), E / max(L, 1e-3), .8); float w = max(fwidth(L) * 1.2, .012) + mac;
  float t = .30 + .27 * smoothstep(.30 - w, .30 + w, L) + .35 * smoothstep(.72 - w, .72 + w, L) + .3 * smoothstep(1.75 - w, 1.75 + w, L) + .5 * smoothstep(3.6 - w, 3.6 + w, L);
  float faixa = smoothstep(1.02, .5, L); t *= 1. - forca * risco * faixa * .42;
  vec3 c = alb * croma * t; c = mix(c, c * vec3(.80,.78,1.16), smoothstep(.75, .2, L)); 
  float s = max(brilho.r, max(brilho.g, brilho.b)); return c + mix(alb, vec3(1.), .55) * smoothstep(.16, .2, s) * .32 + smoothstep(.9, 1., s) * .5; }
float hachura(vec2 p, float n){ float a = abs(fract(p.x) - .5) * 2.; float w = fwidth(p.x) * 2.; return smoothstep(.52 + w, .52 - w, a + n * .55) * smoothstep(1.1, .5, w); }`;
const COR_LIN = 'vec3 corL = corV * corV * (corV * 0.3053 + 0.6822) + corV * 0.0125;';
function vestirMaterial(m, extra = {}) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (extra.semRuido ? '' : RUIDO_GLSL) + TOM_GLSL + (extra.cabecalho || ''))
      .replace('#include <color_fragment>', extra.semCor ? '' : 'vec3 corV = vColor.rgb; ' + (extra.cor || '') + COR_LIN + ' diffuseColor.rgb *= corL;')
      .replace('#include <roughnessmap_fragment>', extra.semCor ? 'float roughnessFactor = roughness;' : 'float roughnessFactor = roughness * vColor.a;')
      .replace('#include <opaque_fragment>', `${extra.risco || 'float risco = 0., fr = 0., mac = 0.;'}
        outgoingLight = tomDeTinta(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, diffuseColor.rgb, (reflectedLight.directSpecular + reflectedLight.indirectSpecular * .35) * ${(extra.lustro === undefined ? 1 : extra.lustro).toFixed(2)}, risco, fr, mac) + totalEmissiveRadiance;
        ${extra.fim || ''}
        #include <opaque_fragment>`);
    if (extra.shader) extra.shader(s);
  };
  m.customProgramCacheKey = () => 'tinta' + (extra.chave || '');
  return m;
}
// ---------- material dos atores ----------
function materialAtor(mapas, suav = 0) {
  const m = new T3.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  return vestirMaterial(m, {
    chave: mapas ? 'rosto' : 'ator',
    cabecalho: 'varying vec3 vRep, vNRep; varying vec2 vVinco; varying float vMat; uniform float suavidade;' + (mapas ? 'uniform sampler2D mapaF, mapaL; uniform vec3 centro;' : ''),
    cor: `float mt = floor(vMat + .5), lab = mt == 1. ? smoothstep(1.02, 1.2, vMat) : 0.; float gr = rd(vRep * vec3(34., 16., 34.)) * .7 + rd(vRep * 110.) * .3; float tinta = 0.;
      bool rosto = mt == 1., cabelo = mt == 2., pano = mt == 3., pele = mt == 4., couro = mt == 0. || mt == 9.;
      { float pinc = pano ? .06 : (cabelo || rosto || mt >= 5. ? 0. : .035); corV *= 1. - pinc * smoothstep(.5, .54, gr); corV *= 1. + pinc * .9 * smoothstep(.36, .32, gr); }
      corV = mix(corV, corV * 1.28 + .04, smoothstep(.34, .5, vVinco.y) * (pano || couro ? .75 : cabelo ? .5 : .0));
      if (cabelo && suavidade > .5) { float a = atan(vRep.x, vRep.z + .002), y = vRep.y - 1.558, f1 = rd(vec3(a * 30., y * 9., 1.)), f2 = rd(vec3(a * 85., y * 13., 4.));
        corV *= mix(.72, 1.3, smoothstep(.36, .64, f1)); corV *= 1. - .42 * smoothstep(.6, .68, f2);
        float faixa = smoothstep(.024, .0, abs(y - .084 - (f1 - .5) * .034 - (f2 - .5) * .012)); corV = mix(corV, vec3(.70, .36, .20), smoothstep(.3, .45, faixa) * .7);
        float f3 = smoothstep(.016, .0, abs(y + .036 - (f1 - .5) * .04)); corV = mix(corV, vec3(.62, .29, .17), smoothstep(.4, .55, f3) * .5); }
      tinta = smoothstep(rosto ? .5 : pele ? .3 : cabelo ? .34 : .24, rosto ? .72 : pele ? .5 : cabelo ? .6 : .42, vVinco.x + (gr - .5) * .1) * (mt >= 5. && mt <= 7. ? .0 : rosto ? .55 * (1. - lab) : pele ? .75 : pano ? .8 * smoothstep(.05, .13, length(vec2(abs(vRep.x) - .17, vRep.y - 1.37))) : .92);
      ${mapas ? `if (rosto || cabelo) { vec3 q = vRep - centro; vec4 f = texture2D(mapaF, vec2(q.x, q.y) / .24 + vec2(.5, .62)), l = texture2D(mapaL, vec2(q.z, q.y) / .24 + vec2(.5, .62)); float lado = smoothstep(.62, .8, abs(vNRep.x)); vec4 p = mix(f, l, lado);
        p.a *= cabelo ? 0. : smoothstep(-.1, .1, vNRep.z + abs(vNRep.x) * .6); corV = mix(corV, p.rgb / max(p.a, .004), p.a); }` : ''}
      corV = mix(corV, vec3(.075, .03, .05), tinta);`,
    risco: `float fr = (pano ? .8 : pele || rosto ? .26 : cabelo ? .0 : .7) * mix(1., .12, suavidade * float(pele || rosto)), mac = pele || rosto ? mix(.03, .2, suavidade) : .0; float risco = hachura(vec2((vRep.x * .8 + vRep.y + vRep.z * .55) * 150. + rd(vRep * 18.) * .35, 0.), rd(vRep * 60.));`,
    fim: `{ float b = 1. - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += vec3(.42,.5,1.) * (.12 + diffuseColor.rgb) * smoothstep(.66, .7, b) * smoothstep(.0, .5, normal.y * .5 + normal.x * -.5 + .25) * .45; }`,
    shader: s => {
      s.uniforms.suavidade = { value: suav };
      if (mapas) Object.assign(s.uniforms, { mapaF: { value: mapas.f }, mapaL: { value: mapas.l }, centro: { value: V3(...mapas.centro) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 vinco; varying vec3 vRep, vNRep; varying vec2 vVinco; varying float vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRep = position; vNRep = normal; vVinco = vinco.xy; vMat = vinco.z * 25.5;');
    },
  });
}
const matAtor = materialAtor(null), matAtriz = materialAtor(null, 1);
// contorno: a mesma malha virada do avesso e engrossada, com a espessura variando como pincel
const matContorno = new T3.MeshBasicMaterial({ color: '#08040a', side: T3.BackSide }), TRACO = { value: 1 };
matContorno.onBeforeCompile = s => {
  s.uniforms.traco = TRACO; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float traco; attribute vec3 vinco;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec4 c = modelViewMatrix * vec4(position, 1.); float m = vinco.z * 25.5; float g = clamp(-c.z * .00052, .0012, .0075) * traco * (.72 + .45 * sin(position.y * 31. + position.x * 47.) * .6 + .15);
      transformed += normal * (m > 5.5 && m < 7.5 ? -.002 : g); }`);
};
matContorno.customProgramCacheKey = () => 'contorno';

// ---------- rosto pintado: vista de frente (x, y) e de lado (z, y), em metros a partir do centro da cabeça ----------
function pintarRosto(R, ex, nome) {
  const N = 1024, K = N / 0.24, F = R.fem, H = nome !== undefined, faz = desenho => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.setTransform(K, 0, 0, -K, N / 2, N * 0.38); g.lineCap = g.lineJoin = 'round'; desenho(g); const t = new T3.CanvasTexture(c); t.colorSpace = T3.NoColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; return t; };
  const nanq = F ? '#2a0d14' : '#1d0c0a';
  // pincelada: passa pelos pontos com espessura que nasce fina, engrossa e afina
  const risco = (g, pts, larg, cor = nanq, alfa = 1, pontas = [0.15, 0.15]) => {
    const n = 40, P = t => { const u = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(u)), f = u - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; return [0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
    const A = [], B = []; for (let i = 0; i <= n; i++) { const t = i / n, p = P(t), q = P(Math.min(1, t + 0.01)), o = P(Math.max(0, t - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = larg / 2 * Math.min(1, pontas[0] + t * 3.2) * Math.min(1, pontas[1] + (1 - t) * 3.2); A.push([p[0] - dy / l * w, p[1] + dx / l * w]); B.unshift([p[0] + dy / l * w, p[1] - dx / l * w]); }
    g.globalAlpha = alfa; g.fillStyle = cor; g.beginPath(); [...A, ...B].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); g.globalAlpha = 1;
  };
  const mancha = (g, pts, cor, alfa) => { g.globalAlpha = alfa; g.fillStyle = cor; g.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? g.quadraticCurveTo(p[0], p[1], m[0], m[1]) : g.moveTo(m[0], m[1]); }); const p = pts[0], q = pts[1]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); g.fill(); g.globalAlpha = 1; };
  const doisLados = f => { for (const s of [1, -1]) f((pts) => pts.map(p => [p[0] * s, p[1]]), s); };
  const { ab, la, sor, sob } = ex, by = F ? -0.0625 : -0.0645, [ox, oy] = R.olho, r = R.r, a = R.abre, q = ab * (ex.pintada ? 0.3 : 0.85);
  const luz = F ? '#ffd9b8' : '#f3c096', quente = F ? '#ef8f7c' : '#cf7a5c', somb = F ? '#c57f74' : '#a8654e';
  const f = faz(g => {
    // manchas chapadas de luz e de cor, como o vídeo fazia
    mancha(g, [[-0.026, 0.05], [0.004, 0.055], [0.024, 0.047], [0.012, 0.036], [-0.02, 0.037]], luz, 0.6);
    mancha(g, [[-0.0035, 0.018], [0.0035, 0.018], [0.0042, -0.02], [0, -0.0255], [-0.0042, -0.02]], luz, F ? 0.4 : 0.7);
    mancha(g, [[-0.009, F ? -0.094 : -0.1], [0.009, F ? -0.094 : -0.1], [0.007, F ? -0.102 : -0.112], [-0.007, F ? -0.102 : -0.112]].map(p => [p[0], p[1] - q]), luz, 0.5);
    doisLados(m => {
      mancha(g, m(F ? [[0.028, -0.012], [0.045, -0.006], [0.052, -0.016], [0.046, -0.031], [0.032, -0.03]] : [[0.03, -0.018], [0.048, -0.012], [0.053, -0.024], [0.044, -0.034], [0.033, -0.031]]), quente, F ? 0.34 : 0.24);
      mancha(g, m([[0.026, -0.009], [0.042, -0.003], [0.047, -0.008], [0.036, -0.0155]]), luz, F ? 0.7 : 0.5);
      if (F) mancha(g, m([[ox - 0.015, oy + 0.004], [ox - 0.006, oy + 0.0145], [ox + 0.01, oy + 0.016], [ox + 0.0205, oy + 0.0105], [ox + 0.016, oy + 0.003]]), '#a2607e', 0.5);
      else mancha(g, m([[ox - 0.018, oy + 0.004], [ox - 0.006, oy + 0.0125], [ox + 0.014, oy + 0.0115], [ox + 0.016, oy + 0.003], [ox, oy + 0.0065]]), somb, 0.6);
      // olhos: pálpebra de cima em traço grosso, dobra, linha de baixo
      const cimaO = [[ox - r * 1.0, oy - a * 0.42], [ox - r * 0.62, oy + a * 0.62], [ox - r * 0.02, oy + a * 1.06], [ox + r * 0.62, oy + a * 0.86], [ox + r * 1.04, oy + a * 0.12]];
      risco(g, m(F ? [...cimaO, [ox + r * 1.42, oy + a * 0.75]] : cimaO), F ? 0.0042 : 0.0026, '#12060a', 1, [0.25, F ? 0.05 : 0.3]);
      if (F) for (let i = 0; i < 6; i++) { const t = i / 5, x = ox + r * (0.3 + t * 0.85), y = oy + a * (0.98 - t * t * 0.75); risco(g, m([[x, y], [x + 0.002 + t * 0.0022, y + 0.0021], [x + 0.0032 + t * 0.0042, y + 0.0048 - t * 0.0008]]), 0.0013, '#12060a', 1, [1, 0.02]); }
      risco(g, m([[ox - r * 0.72, oy + a * 1.35], [ox, oy + a * 1.95], [ox + r * 0.75, oy + a * 1.6], [ox + r * 1.12, oy + a * 0.9]]), F ? 0.0011 : 0.0014, nanq, 0.85);
      risco(g, m([[ox - r * 0.75, oy - a * 0.92], [ox + r * 0.1, oy - a * 1.22], [ox + r * 0.8, oy - a * 0.72], [ox + r * 1.05, oy + a * 0.05]]), F ? 0.001 : 0.0014, nanq, F ? 0.75 : 0.85);
      if (!F) risco(g, m([[ox - 0.012, oy - 0.0125], [ox - 0.002, oy - 0.016], [ox + 0.009, oy - 0.0142]]), 0.0009, nanq, 0.35);
      // nariz: aba e narina
      const nx = F ? 0.0123 : 0.0172, ny = F ? -0.029 : -0.0325;
      risco(g, m([[nx - 0.0022, ny + 0.0068], [nx, ny + 0.0012], [nx - 0.0016, ny - 0.0048], [nx - 0.005, ny - 0.0052]]), F ? 0.0011 : 0.0017, nanq, F ? 0.6 : 0.85);
      mancha(g, m([[0.0024, ny - 0.0056], [0.0048, ny - 0.0042], [0.0078, ny - 0.0052], [0.0052, ny - 0.007]]), nanq, F ? 0.55 : 0.8);
      if (!F) { risco(g, m([[0.0072, 0.02], [0.0088, 0.004], [0.0074, -0.01]]), 0.0012, somb, 0.8); }
      // sulco do sorriso, covinha
      if (sor > 0.005) { if (!F) risco(g, m([[0.0195, -0.033], [0.0305, -0.0445], [0.0375, -0.058], [0.0365, -0.069]]), F ? 0.0013 : 0.002, nanq, F ? 0.55 : 0.8); risco(g, m([[la + 0.0028, by + sor + 0.004], [la + 0.0052, by + sor - 0.001], [la + 0.0038, by + sor - 0.0058]]), 0.0012, nanq, F ? 0.45 : 0.7); }
      else if (!F) risco(g, m([[0.0205, -0.0345], [0.0275, -0.0455], [0.0305, -0.056]]), 0.0014, nanq, ex.cerra ? 0.8 : 0.22);
      if (!F) { for (let i = 0; i < 6; i++) risco(g, m([[0.0475 - i * 0.0035, -0.04 - i * 0.0055], [0.0395 - i * 0.0035, -0.052 - i * 0.006]]), 0.001, nanq, 0.22); }          // hachura da face
      if (F) mancha(g, m([[ox + 0.03, -0.045], [ox + 0.024, -0.062], [ox + 0.012, -0.08], [ox + 0.018, -0.064]]), somb, 0.22);
      else mancha(g, m([[0.05, -0.036], [0.04, -0.056], [0.03, -0.07], [0.024, -0.1], [0.045, -0.08], [0.062, -0.05]]), somb, 0.24);
    });
    if (!F) { for (let i = 0; i < 40; i++) { const u = (hash3(i, 1, 2) - 0.5) * 0.085, v = -0.076 - q - hash3(i, 5, 3) * 0.038; if (Math.abs(u) < 0.017 && v > -0.086 - q) continue; risco(g, [[u, v], [u + 0.0006, v - 0.0021]], 0.0007, nanq, 0.3); } risco(g, [[0.0002, -0.1 - q], [0.0006, -0.108 - q], [0, -0.115 - q]], 0.0015, nanq, 0.55); }
    if (!F && sob < -0.003) { risco(g, [[-0.0035, 0.034], [-0.0048, 0.027], [-0.0035, 0.021]], 0.0015, nanq, 0.85); risco(g, [[0.0035, 0.034], [0.0048, 0.027], [0.0035, 0.021]], 0.0015, nanq, 0.85); }
    if (F) doisLados(m => risco(g, m([[0.0125, 0.0285 + sob * 1.2], [0.021, 0.0335 + sob], [0.034, 0.0362 + sob * 0.5], [0.0435, 0.0325 + sob * 0.3], [0.0505, 0.0255]]), 0.0044, '#2c120e', 0.95, [0.5, 0.03]));
    if (ab < 0.003) {                                              // lábios fechados: batom com arco de cupido
      const B = F ? '#c8102f' : '#a4574b', al = F ? 1 : 0.62, hc = F ? 0.0064 : 0.004, hb = F ? 0.0082 : 0.0066, c0 = by + sor;
      g.globalAlpha = al; g.fillStyle = B; g.beginPath(); g.moveTo(-la, c0);
      g.bezierCurveTo(-la * 0.7, by + hc * 0.72, -0.0068, by + hc * 1.12, -0.0036, by + hc); g.quadraticCurveTo(-0.0015, by + hc * 0.92, 0, by + hc * 0.74); g.quadraticCurveTo(0.0015, by + hc * 0.92, 0.0036, by + hc); g.bezierCurveTo(0.0068, by + hc * 1.12, la * 0.7, by + hc * 0.72, la, c0);
      g.bezierCurveTo(la * 0.72, by - hb * 0.62, la * 0.42, by - hb, 0, by - hb); g.bezierCurveTo(-la * 0.42, by - hb, -la * 0.72, by - hb * 0.62, -la, c0); g.fill(); g.globalAlpha = 1;
      if (F) { mancha(g, [[-la * 0.9, c0 - 0.0002], [-0.006, by + hc * 0.35], [0, by + 0.001], [0.006, by + hc * 0.35], [la * 0.9, c0 - 0.0002], [0, by - 0.0012]], '#8c0820', 0.75); }
    }
    if (F && ab > 0.003 && !ex.pintada) {                          // boca aberta: o batom ganha borda lisa por cima da malha
      const cima = by + ab * 0.42 + 0.0025, baixo = by - ab * 0.95 - 0.0031, hT = cima + 0.0052, hB = baixo - 0.0052, lx = la + 0.0024, m = (hT + hB) / 2 + 0.002;
      g.fillStyle = '#c8102f'; g.beginPath(); g.moveTo(-lx, m); g.bezierCurveTo(-lx, m + 0.0075, -0.0085, hT + 0.0008, -0.0042, hT); g.quadraticCurveTo(-0.0015, hT - 0.0003, 0, hT - 0.0014); g.quadraticCurveTo(0.0015, hT - 0.0003, 0.0042, hT); g.bezierCurveTo(0.0085, hT + 0.0008, lx, m + 0.0075, lx, m);
      g.bezierCurveTo(lx, m - 0.0105, lx * 0.6, hB, 0, hB); g.bezierCurveTo(-lx * 0.6, hB, -lx, m - 0.0105, -lx, m); g.ellipse(0, (cima + baixo) / 2 + sor * 0.35, la * 0.95 + 0.0003, (cima - baixo) / 2 - 0.0022, 0, 0, Math.PI * 2); g.fill('evenodd');
      g.beginPath(); g.moveTo(-lx, m); g.bezierCurveTo(-lx, m + 0.0075, -0.0085, hT + 0.0008, -0.0042, hT); g.quadraticCurveTo(-0.0015, hT - 0.0003, 0, hT - 0.0014); g.quadraticCurveTo(0.0015, hT - 0.0003, 0.0042, hT); g.bezierCurveTo(0.0085, hT + 0.0008, lx, m + 0.0075, lx, m); g.bezierCurveTo(lx, m - 0.0105, lx * 0.6, hB, 0, hB); g.bezierCurveTo(-lx * 0.6, hB, -lx, m - 0.0105, -lx, m); g.strokeStyle = '#4a0612'; g.lineWidth = 0.0006; g.stroke();
    }
    if (ex.pintada) {                                              // sorriso aberto: batom, dentes de cima, língua
      const yc = by + sor, yT = by + ab * 0.42 - 0.0002, yB = by - ab * 0.95 + 0.0012, hT = yT + 0.0062, hB = yB - 0.0074, lx = la * 0.9;
      const boca = () => { g.beginPath(); g.moveTo(-lx, yc - 0.0004); g.bezierCurveTo(-lx * 0.62, yT + 0.0006, -lx * 0.3, yT, 0, yT - 0.0003); g.bezierCurveTo(lx * 0.3, yT, lx * 0.62, yT + 0.0006, lx, yc - 0.0004); g.bezierCurveTo(lx * 0.8, yB + 0.0052, lx * 0.46, yB, 0, yB); g.bezierCurveTo(-lx * 0.46, yB, -lx * 0.8, yB + 0.0052, -lx, yc - 0.0004); g.closePath(); };
      g.fillStyle = '#c8102f'; g.beginPath(); g.moveTo(-la, yc + 0.0003); g.bezierCurveTo(-la * 0.66, hT - 0.0012, -0.0075, hT + 0.0008, -0.0038, hT); g.quadraticCurveTo(-0.0015, hT - 0.0003, 0, hT - 0.0017); g.quadraticCurveTo(0.0015, hT - 0.0003, 0.0038, hT); g.bezierCurveTo(0.0075, hT + 0.0008, la * 0.66, hT - 0.0012, la, yc + 0.0003);
      g.bezierCurveTo(la * 0.84, hB + 0.0068, la * 0.5, hB, 0, hB); g.bezierCurveTo(-la * 0.5, hB, -la * 0.84, hB + 0.0068, -la, yc + 0.0003); g.fill();
      g.save(); boca(); g.clip(); g.fillStyle = '#3d0812'; g.fillRect(-0.05, by - 0.05, 0.1, 0.1); mancha(g, [[-0.013, yB + 0.0012], [-0.006, yB + 0.0042], [0.006, yB + 0.0042], [0.013, yB + 0.0012], [0, yB - 0.004]], '#c4485a', 1);
      g.fillStyle = '#f6efe4'; g.beginPath(); g.moveTo(-lx * 0.93, yc + 0.002); g.bezierCurveTo(-lx * 0.7, yT - 0.0066, -lx * 0.35, yT - 0.0084, 0, yT - 0.0086); g.bezierCurveTo(lx * 0.35, yT - 0.0084, lx * 0.7, yT - 0.0066, lx * 0.93, yc + 0.002); g.lineTo(lx, yc + 0.01); g.lineTo(-lx, yc + 0.01); g.fill();
      for (const x of [0, 0.0056, 0.0104, 0.0146, 0.018]) for (const k of x ? [1, -1] : [1]) risco(g, [[x * k, yT + 0.003], [x * k * 0.99, yT - 0.0085]], 0.0005, '#8a6a62', 0.5);
      mancha(g, [[-lx, yc + 0.001], [-0.008, yT + 0.0012], [0.008, yT + 0.0012], [lx, yc + 0.001], [0.008, yT - 0.0018], [-0.008, yT - 0.0018]], '#a08890', 0.45); g.restore();
      boca(); g.strokeStyle = '#2a0509'; g.lineWidth = 0.0009; g.stroke(); mancha(g, [[-0.007, yB - 0.002], [0.002, yB - 0.0024], [0.001, yB - 0.0042], [-0.006, yB - 0.0038]], '#ff8f9e', 0.85);
    }
    // boca: linha entre os lábios, sombra embaixo e brilho do batom
    if (ab < 0.003) { risco(g, [[-la * 1.02, by + sor + 0.0004], [-la * 0.5, by - 0.0002], [-0.004, by + 0.0009], [0, by + 0.0001], [0.004, by + 0.0009], [la * 0.5, by - 0.0002], [la * 1.02, by + sor + 0.0004]], F ? 0.0014 : 0.0018, '#2a0509', 1, [0.5, 0.5]); }
    if (!ex.pintada) risco(g, [[-0.011, by - ab - (F ? 0.0125 : 0.0115)], [0, by - ab - (F ? 0.0142 : 0.013)], [0.011, by - ab - (F ? 0.0125 : 0.0115)]], F ? 0.0015 : 0.0021, nanq, F ? 0.45 : 0.7);
    if (F && !ex.pintada) { mancha(g, [[0.0012, by - ab - 0.0034], [0.0088, by - ab - 0.003], [0.008, by - ab - 0.0052], [0.0022, by - ab - 0.0056]], '#ff8f9e', 0.8); mancha(g, [[-0.0085, by + ab * 0.42 + 0.0052], [-0.004, by + ab * 0.42 + 0.0064], [-0.0045, by + ab * 0.42 + 0.0048]], '#ff8b9a', 0.7); }
  });
  const l = faz(g => {                                            // de lado: sombra da mandíbula, orelha e hachura no pescoço
    mancha(g, [[-0.03, -0.055], [0.01, -0.085], [0.05, -0.104 - q], [0.052, -0.13], [-0.06, -0.13], [-0.06, -0.05]], somb, F ? 0.3 : 0.5);
    if (!F) { for (let i = 0; i < 7; i++) risco(g, [[0.004 + i * 0.006, -0.05 - i * 0.0065], [-0.004 + i * 0.006, -0.064 - i * 0.006]], 0.0013, nanq, 0.5); risco(g, [[0.001, 0.014], [-0.008, 0.016], [-0.0145, 0.007], [-0.0125, -0.006], [-0.006, -0.013]], 0.0018, nanq, 0.85); risco(g, [[-0.001, 0.004], [-0.007, 0.003], [-0.0075, -0.006]], 0.0016, nanq, 0.8); }
    for (let i = 0; i < 5; i++) risco(g, [[-0.03 + i * 0.012, -0.108 - i * 0.004], [-0.036 + i * 0.012, -0.126 - i * 0.004]], 0.0013, nanq, F ? 0.25 : 0.45);
  });
  return { f, l, centro: R.base };
}

function lerMalha(d) {
  const vb = new Uint8Array(d.nv * 24), ib = new Uint8Array(d.ni * 4), D = T3.MeshoptDecoder;
  D.decodeVertexBuffer(vb, d.nv, 24, unb64(d.v)); D.decodeIndexBuffer(ib, d.ni, 4, unb64(d.i));
  const g = new T3.BufferGeometry(), u16 = new Uint16Array(vb.buffer), i8 = new Int8Array(vb.buffer), n = d.nv;
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), K = new Uint8Array(n * 4), C = new Uint8Array(n * 4), J = new Uint8Array(n * 4), Q = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const o = i * 24; for (let a = 0; a < 3; a++) { P[i * 3 + a] = d.min[a] + u16[i * 12 + a] * d.esc; N[i * 4 + a] = i8[o + 8 + a]; } K[i * 4] = vb[o + 6]; K[i * 4 + 1] = vb[o + 7]; K[i * 4 + 2] = vb[o + 11] === 5 ? 14 : vb[o + 11] * 10; for (let a = 0; a < 4; a++) { C[i * 4 + a] = vb[o + 12 + a]; J[i * 4 + a] = vb[o + 16 + a]; Q[i * 4 + a] = vb[o + 20 + a]; } }
  g.setAttribute('position', new T3.BufferAttribute(P, 3)); g.setAttribute('normal', new T3.BufferAttribute(N, 4, true)); g.setAttribute('color', new T3.BufferAttribute(C, 4, true)); g.setAttribute('vinco', new T3.BufferAttribute(K, 4, true));
  g.setAttribute('skinIndex', new T3.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new T3.BufferAttribute(Q, 4, true)); g.setIndex(new T3.BufferAttribute(new Uint32Array(ib.buffer), 1));
  return g;
}
// monta o boneco: { raiz, osso: {nome: Bone}, rosto(nome) }
function montarModelo(d) {
  const raiz = new T3.Group(), osso = {}, base = {}, lista = [];
  for (const o of d.ossos) { const b = new T3.Bone(); b.name = o.nome; osso[o.nome] = b; base[o.nome] = V3(...o.p); lista.push(b); const p = o.pai ? base[o.pai] : V3(0, 0, 0); b.position.copy(base[o.nome]).sub(p); (o.pai ? osso[o.pai] : raiz).add(b); }
  raiz.updateMatrixWorld(true);
  const esq = new T3.Skeleton(lista), malhas = [];
  const pele = (g, mat) => { const G = new T3.Group(); for (const q of [mat, matContorno]) { const m = new T3.SkinnedMesh(g, q); m.bind(esq, new T3.Matrix4()); m.castShadow = m.receiveShadow = q === mat; m.frustumCulled = false; G.add(m); malhas.push(m); } raiz.add(G); return G; };
  const suav = d.rosto && d.rosto.fem ? 1 : 0; pele(lerMalha(d.corpo), suav ? matAtriz : matAtor);
  const rostos = {}; for (const k in d.cabecas) { rostos[k] = pele(lerMalha(d.cabecas[k]), materialAtor(pintarRosto(d.rosto, d.rosto.expr[k]), suav)); rostos[k].visible = false; }
  let atual = null;
  const rosto = nome => { if (!rostos[nome]) nome = Object.keys(rostos)[0]; if (nome === atual) return; if (atual) rostos[atual].visible = false; rostos[nome].visible = true; atual = nome; };
  if (Object.keys(rostos).length) rosto(Object.keys(rostos)[0]);
  return { raiz, osso, base, rosto, malhas };
}
