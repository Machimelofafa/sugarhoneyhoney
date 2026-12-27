// ===================================================================
// Quadrinho: luz em degraus, hachura e nanquim nos vincos (vale para atores e cenário), contorno preto (o rosto fica em 77-rosto.js).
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
    cabecalho: 'varying vec3 vRep, vNRep; varying vec2 vVinco; varying float vMat; uniform float suavidade;' + (mapas ? 'uniform sampler2D mapaF, mapaL, mapaV; uniform vec3 centro, corVin; uniform vec4 vincos;' : ''),
    cor: `float mt = floor(vMat + .5), lab = mt == 1. ? smoothstep(1.02, 1.2, vMat) : 0.; float gr = rd(vRep * vec3(34., 16., 34.)) * .7 + rd(vRep * 110.) * .3; float tinta = 0.;
      bool rosto = mt == 1., cabelo = mt == 2., pano = mt == 3., pele = mt == 4., couro = mt == 0. || mt == 9.;
      { float pinc = pano ? .06 : (cabelo || rosto || mt >= 5. ? 0. : .035); corV *= 1. - pinc * smoothstep(.5, .54, gr); corV *= 1. + pinc * .9 * smoothstep(.36, .32, gr); }
      corV = mix(corV, corV * 1.28 + .04, smoothstep(.34, .5, vVinco.y) * (pano || couro ? .75 : cabelo ? .5 : .0));
      if (cabelo && suavidade > .5) { float a = atan(vRep.x, vRep.z + .002), y = vRep.y - 1.535, f1 = rd(vec3(a * 30., y * 9., 1.)), f2 = rd(vec3(a * 85., y * 13., 4.));
        corV *= mix(.72, 1.35, smoothstep(.36, .64, f1)); corV *= 1. - .42 * smoothstep(.6, .68, f2);
        float faixa = smoothstep(.024, .0, abs(y - .084 - (f1 - .5) * .034 - (f2 - .5) * .012)); corV = mix(corV, vec3(.27, .18, .095), smoothstep(.3, .45, faixa) * .7);
        float f3 = smoothstep(.016, .0, abs(y + .036 - (f1 - .5) * .04)); corV = mix(corV, vec3(.22, .125, .07), smoothstep(.4, .55, f3) * .5); }
      else if (cabelo) { vec3 q = vRep - vec3(0., 1.67, .012); float a = atan(q.x, q.y), f1 = rd(vec3(a * 16., q.z * 14., 2.)), f2 = rd(vec3(a * 52., q.z * 20., 7.));        // homens: fios penteados para trás
        corV *= mix(.62, 1.45, smoothstep(.4, .62, f1)); corV *= 1. - .5 * smoothstep(.58, .68, f2); float br = smoothstep(.03, .0, abs(q.z - .035 - (f1 - .5) * .05)) * smoothstep(.05, .09, q.y); corV = mix(corV, corV * 2.6 + .05, smoothstep(.35, .5, br) * .6); }
      tinta = smoothstep(rosto ? .5 : pele ? .3 : cabelo ? .34 : .24, rosto ? .72 : pele ? .5 : cabelo ? .6 : .42, vVinco.x + (gr - .5) * .1) * (mt >= 5. && mt <= 7. ? .0 : rosto ? .55 * (1. - lab) : pele ? .75 : pano ? .8 * smoothstep(.05, .13, length(vec2(abs(vRep.x) - .17, vRep.y - 1.37))) : .92);
      ${mapas ? `if (rosto || cabelo) { vec3 q = vRep - centro; vec2 uF = q.xy / ${FOLHA} + vec2(.5, ${FOLHAY}); vec4 f = texture2D(mapaF, uF) * step(.002, uF.y) * step(uF.y, .998), l = texture2D(mapaL, vec2(q.z, q.y) / .24 + vec2(.5, .62)); float lado = smoothstep(.62, .8, abs(vNRep.x)) * max(smoothstep(.03, .046, abs(q.x)), 1. - smoothstep(-.027, -.017, q.y)); vec4 p = mix(f, l, lado);
        p.a *= cabelo ? 0. : smoothstep(-.1, .1, vNRep.z + abs(vNRep.x) * .6); corV = mix(corV, p.rgb / max(p.a, .004), p.a);
        vec4 vv = texture2D(mapaV, uF) * vincos; corV = mix(corV, corVin, cabelo ? 0. : min(.95, max(max(vv.r, vv.g), max(vv.b, vv.a))) * smoothstep(.0, .3, vNRep.z) * (1. - lado)); }` : ''}
      corV = mix(corV, vec3(.075, .03, .05), tinta);`,
    risco: `float fr = (pano ? .8 : rosto ? .1 : pele ? .26 : cabelo ? .0 : .7) * mix(1., .12, suavidade * float(pele || rosto)), mac = pele || rosto ? mix(.03, .2, suavidade) : .0; float risco = hachura(vec2((vRep.x * .8 + vRep.y + vRep.z * .55) * 150. + rd(vRep * 18.) * .35, 0.), rd(vRep * 60.));`,
    fim: `{ float b = 1. - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += vec3(.42,.5,1.) * (.12 + diffuseColor.rgb) * smoothstep(.66, .7, b) * smoothstep(.0, .5, normal.y * .5 + normal.x * -.5 + .25) * (rosto ? ${mapas ? '.45 * smoothstep(.014, .034, length(vec2(vRep.x * .8, vRep.y - centro.y + .057)))' : '.45'} : mt >= 5. && mt <= 7. ? 0. : .45); }`,
    shader: s => {
      s.uniforms.suavidade = { value: suav };
      if (mapas) Object.assign(s.uniforms, { mapaF: { value: mapas.f }, mapaL: { value: mapas.l }, mapaV: { value: mapas.v }, centro: { value: V3(...mapas.centro) }, corVin: { value: mapas.corV }, vincos: mapas.pesos });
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
// monta o boneco: { raiz, osso: {nome: Bone}, cara: canais do rosto }
function montarModelo(d) {
  const raiz = new T3.Group(), osso = {}, base = {}, lista = [];
  for (const o of d.ossos) { const b = new T3.Bone(); b.name = o.nome; osso[o.nome] = b; base[o.nome] = V3(...o.p); lista.push(b); const p = o.pai ? base[o.pai] : V3(0, 0, 0); b.position.copy(base[o.nome]).sub(p); (o.pai ? osso[o.pai] : raiz).add(b); }
  raiz.updateMatrixWorld(true);
  const esq = new T3.Skeleton(lista), malhas = [];
  const pele = (g, mat) => { const G = new T3.Group(); for (const q of [mat, matContorno]) { const m = new T3.SkinnedMesh(g, q); m.bind(esq, new T3.Matrix4()); m.castShadow = m.receiveShadow = q === mat; m.frustumCulled = false; G.add(m); malhas.push(m); } raiz.add(G); return G; };
  const suav = d.rosto && d.rosto.fem ? 1 : 0; pele(lerMalha(d.corpo), suav ? matAtriz : matAtor);
  let cara = null;                                                // valores dos canais do rosto, os mesmos nas duas malhas (pele e contorno)
  if (d.rosto) {
    const g = lerMalha(d.cabecas.base), m = pintarRosto(d.rosto); articularRosto(g, d.rosto); m.pesos = { value: new T3.Vector4() };
    cara = { v: new Float32Array(NCAN + NBAL), pesos: m.pesos.value }; for (const q of pele(g, materialAtor(m, suav)).children) q.morphTargetInfluences = cara.v;
  }
  return { raiz, osso, base, cara, malhas };
}
