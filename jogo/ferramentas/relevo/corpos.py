"""Corpos dos atores da versão 3D: de cada quadro do vídeo sai um corpo inteiro, com frente, costas e membros separados.

Entrada: atlas.png e atlas.json (jogo/atlas/). Saída (jogo/atlas/):
  corpo.json       onde está cada quadro e a âncora dele (folha própria, com folga em volta)
  corpo_cor.webp   a cor de cada pixel, com a beirada do recorte limpa do que era cenário do plano
  corpo_z.png      a profundidade da matéria em cada pixel: (R, G) = frente e costas do que está na frente;
                   (B, A) = frente e costas do que fica escondido atrás (a perna de lá, o peito atrás do braço); 0 = nada
  corpo_cor2.webp  a cor do que fica escondido
A pose (MediaPipe) diz a profundidade de cada osso; cada parte do corpo é inflada em volta do osso dela, a partir da silhueta.
O desenho visto de frente continua a ser o do vídeo.

Uso: python3.12 -m venv v && v/bin/pip install mediapipe==0.10.21 scipy pillow && v/bin/python corpos.py
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ni
sys.path.insert(0, str(Path(__file__).resolve().parent))
from relevo import infla, materiais, AT

LADO = {}
ZE = 2.6                       # níveis do PNG por px do atlas
SEM_POSE = ('hero.fall', 'hero.jump', 'hero.swim', 'hero.crawl.3', 'hero.duck.0', 'hero.down', 'vil.hurt', 'vil.down', 'girl.fright')
# ossos: (de, até, grupo, espessura em relação à largura, raio típico em fração da altura do corpo)
OMB, QUA = (11, 12), (23, 24)
MEMBROS = [(11, 13, 'be', .062), (13, 15, 'be', .05), (15, 19, 'be', .04), (12, 14, 'bd', .062), (14, 16, 'bd', .05), (16, 20, 'bd', .04),
           (23, 25, 'pe', .085), (25, 27, 'pe', .068), (27, 31, 'pe', .055), (24, 26, 'pd', .085), (26, 28, 'pd', .068), (28, 32, 'pd', .055)]


ALTURA = {'hero': 80, 'vil': 80, 'girl': 64, 'duo': 64}      # corpo em pé, em px do atlas


def classes(a, quem, m, lado=0):
    """0 = não é do ator (cenário que veio no recorte); 1 pele, 2 cabelo/escuro, 3 rosa, 4 camisa, 5 calça, 6 calça oliva, 7 tênis"""
    f = ni.uniform_filter(a.astype(float), (3, 3, 1)) * .4 + a * .6; r, g, b = f[..., 0], f[..., 1], f[..., 2]; mx, mn = f.max(-1), f.min(-1); ys = np.nonzero(m)[0]; topo, pe = ys.min(), ys.max(); y = np.mgrid[0:m.shape[0], 0:m.shape[1]][0]
    pele = (r > g + 14) & (g > b - 4) & (r > 78) & (b > r * .28); escuro = mx < 78
    k = np.zeros(m.shape, int); k[pele] = 1
    if quem == 'girl' or quem == 'duo':
        k[(r - g > 60) & (b > g + 4) & (r > 80)] = 3; k[escuro & (y < topo + 18)] = 2; k[(k == 0) & (r > b) & (r > g) & (mx > 60)] = 1
        k[(mn > 105)] = 1
    if quem in ('hero', 'duo'):
        k[(g > r + 7) & (g > 38) & (g > b * .76) & (mx < 172)] = 5; k[(r > 105) & (g > r * .55) & (b < g * .62)] = 4; k[(k == 0) & (r > 95) & (g > r * .5) & (b < g * 1.02)] = 1; k[(r > g + 14) & (b > g * 1.04) & (y < pe - 9)] = 0
        k[escuro & (r >= b * .8) & (g < r + 8) & (y < topo + 14)] = 2; k[(k == 0) & (y > pe - 9) & (mx > 80) & (b < r * 1.25)] = 7
    if quem == 'vil':
        k[(mx < 125) & (r >= b - 2) & (g > b * .8) & (y > topo + 20) & ~pele] = 6; k[escuro & (y < topo + 14)] = 2; k[escuro & (r > b + 3) & (g >= b - 3) & (y > topo + 26)] = 6
    if quem == 'hero':                                  # retalhos verdes soltos da calça são da parede de pedra
        lab, n = ni.label((k == 5) & m)
        if n > 1: t = ni.sum(lab > 0, lab, range(1, n + 1)); k[np.isin(lab, [i + 1 for i in range(n) if t[i] < t.max() * .1])] = 0
    if lado and quem != 'girl':                         # escuro do lado do rosto (abaixo da testa) é cenário, não cabelo
        x = np.mgrid[0:m.shape[0], 0:m.shape[1]][1]; q = (k == 1) & m & (y > topo + 3) & (y < topo + 13)
        if q.sum() > 8: k[(k == 2) & (y > topo + 5) & ((x - x[q].mean()) * lado > 0)] = 0
    return k


def limpa_mascara(a, m, quem, lado):
    lab, n = ni.label(m, np.ones((3, 3)))
    if n > 1: t = ni.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if t[i] >= max(12, t.max() * .04)])
    if quem != 'duo':
        # o que não é do ator e encosta no lado de fora sai; o que está por dentro fica (a cor é refeita depois)
        k = classes(a, quem, m, lado)
        for _ in range(5):
            fora = ni.binary_dilation(~np.pad(m, 1), np.ones((3, 3)))[1:-1, 1:-1]; sai = m & fora & (k == 0)
            if not sai.any(): break
            m = m & ~sai
        # fiapos de um ou dois pixels
        miolo = ni.binary_opening(np.pad(m, 2), np.ones((3, 3) if quem != 'girl' else (2, 2)))[2:-2, 2:-2]; m = m & ni.binary_dilation(miolo, np.ones((3, 3)))
        lab, n = ni.label(m)
        if n > 1: t = ni.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if t[i] >= max(12, t.max() * .06)])
    if quem != 'girl' and quem != 'duo': m = m | ni.binary_closing(np.pad(m, 6), np.ones((6, 1)))[6:-6, 6:-6]      # o cinto
    furo, k = ni.label(~m)
    if k: t = ni.sum(~m, furo, range(1, k + 1)); m = m | np.isin(furo, [i + 1 for i in range(k) if t[i] <= 5])
    viz = ni.convolve(m.astype(int), np.ones((3, 3), int), mode='constant')
    return (m & (viz >= 4)) | (viz >= 7)


def limpa_cor(a, m, quem, lado):
    """a beirada do recorte traz a cor do cenário do plano: ela passa a valer a cor do miolo mais próximo"""
    f = a.astype(float); dentro = ni.binary_erosion(m, np.ones((3, 3)), border_value=0)
    lum = f.mean(-1); esc = ni.maximum_filter(np.where(dentro, lum, 0), 5); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    roxo = (b > g + 6) & (b > r * .75) & (lum < 90); suja = m & ~dentro & ((lum < esc * .62) | roxo)
    suja |= m & roxo & ni.binary_dilation(~m, np.ones((3, 3)), iterations=2)
    bom = m & ~suja
    if quem != 'duo': bom &= classes(a, quem, m, lado) > 0
    if bom.sum() < 10: bom = m
    iy, ix = ni.distance_transform_edt(~bom, return_distances=False, return_indices=True); return f[iy, ix]


def ao_osso(xx, yy, p, q):
    d = q[:2] - p[:2]; t = np.clip(((xx - p[0]) * d[0] + (yy - p[1]) * d[1]) / max(d @ d, 1e-6), 0, 1)
    return np.hypot(xx - p[0] - t * d[0], yy - p[1] - t * d[1]), p[2] + t * (q[2] - p[2])


def anatomia(P, A):
    """troca o z estimado pelo que o comprimento dos ossos permite: o osso que parece curto no quadro está virado para a câmera ou para longe dela"""
    P = P.copy(); z = -P[:, 2]; n = np.zeros(33)
    def vira(p, q, osso, base, k=.85):
        d = np.hypot(*(P[q, :2] - P[p, :2])); L = osso * A; quer = z[q] - z[p]; return base + np.sign(quer) * min(abs(quer) * .8, np.sqrt(max(L * L - d * d, 0)) * k)
    for (p, q), L in ((QUA, .15), (OMB, .22)):
        d = vira(p, q, L, 0); n[p], n[q] = -d / 2, d / 2
    for p, q, L in ((11, 13, .175), (13, 15, .15), (12, 14, .175), (14, 16, .15), (23, 25, .245), (25, 27, .24), (24, 26, .245), (26, 28, .24)): n[q] = vira(p, q, L, n[p], .75)
    for p, q in ((15, 19), (16, 20), (27, 31), (28, 32)): n[q] = n[p] + np.clip(z[q] - z[p], -2.5, 2.5)
    n[0:11] = np.clip(z[0:11] - (z[11] + z[12]) / 2, -4, 4); P[:, 2] = n; return P


def corpo(id, a, m, P):
    """devolve (zf, zb, zf2, zb2, cor, cor2): alturas em px, em relação ao meio do corpo"""
    h, w = m.shape; quem = id.split('.')[0]; cor = limpa_cor(a, m, quem, LADO[id]); mat = ni.median_filter(materiais(np.clip(cor, 0, 255).astype(np.uint8)), 3); yy, xx = np.mgrid[0:h, 0:w] + .5
    ys = np.nonzero(m)[0]; alt = ALTURA[quem]; nada = np.full(m.shape, np.nan)
    duo = id.startswith('duo'); vil = id.startswith('vil'); moca = id.startswith('girl'); zf2, zb2, cor2 = nada.copy(), nada.copy(), cor.copy()
    if P is None or duo:
        # sem pose: silhueta inflada, e cada peça de roupa ou pele por cima dela
        base = infla(m); t = np.minimum(base, .19 * alt) * .78; salto = np.zeros(m.shape)
        for c in (1, 2, 3, 4, 5, 6):
            q = (mat == c) & m; lab, n = ni.label(q)
            for i in range(1, n + 1):
                s = lab == i
                if s.sum() >= 8: salto = np.maximum(salto, np.minimum(infla(s), 9))
        zf = ni.gaussian_filter(.62 * t + .55 * salto, .7); return np.maximum(zf, .6), -np.maximum(t, .6), zf2, zb2, cor, cor2
    P = anatomia(P, ALTURA[quem]); tam = ALTURA[quem]
    pele, calca = mat == 1, (mat == 5) | (mat == 6)
    omb, qua = (P[11] + P[12]) / 2, (P[23] + P[24]) / 2; larg = max(np.hypot(*(P[11, :2] - P[12, :2])), .2 * alt * .6)
    # 1. a quem pertence cada pixel
    marca = np.full(m.shape, -1); melhor = np.full(m.shape, 9e9); zc = np.zeros(m.shape); dono = {}
    zmembro = {g: np.mean([P[j, 2] for x in MEMBROS if x[2] == g for j in x[:2]]) for g in ('be', 'bd', 'pe', 'pd')}
    dt, zt = ao_osso(xx, yy, omb, qua); rt = np.maximum(larg * .5, .11 * alt)
    cab = np.array([P[0, 0] * .35 + (P[7, 0] + P[8, 0]) * .325, P[0, 1] * .35 + (P[7, 1] + P[8, 1]) * .325, (P[7, 2] + P[8, 2]) / 2])
    topo = np.array([cab[0] + (cab[0] - omb[0]) * .25, ys.min() + .055 * alt, cab[2]]); dc, zz = ao_osso(xx, yy, topo, cab); rc = .085 * alt
    cand = [(dt / rt * .95, zt, 't')]; cand.append((np.where(yy < omb[1] + .01 * alt, dc / rc * .8, 9), zz * .5, 'c'))
    for i, (p, q, g, r) in enumerate(MEMBROS):
        d, z = ao_osso(xx, yy, P[p], P[q]); s = d / (r * alt); braco = g[0] == 'b'
        if braco:                                       # braço: pele (o herói tem manga curta; o vilão e a moça, o braço todo nu)
            tronco = dt < rt * .9; s = np.where(pele, s * .8, s * 1.7) if not vil else np.where(tronco & (d > r * alt * .85), s * 1.9, s * .9)
        else: s = np.where(yy < qua[1] - .02 * alt, s * 2.2, s) * (1.15 if moca and i in (6, 9) else .9)
        frente = zmembro[g] > zt.mean(); s = s * (.93 if frente else 1.07); cand.append((s, z, g))
    for i, (s, z, g) in enumerate(cand):
        q = m & (s < melhor); melhor[q] = s[q]; marca[q] = i; zc[q] = z[q]
    grupo = np.array(['-'] * (len(cand) + 1), object); grupo[:len(cand)] = [c[2] for c in cand]; G = np.where(marca >= 0, grupo[marca], '-')
    if moca:                                            # o vestido é do tronco, até a barra
        G[m & (mat == 3)] = 't'
    # 2. cada parte inflada na forma dela; o centro acompanha o osso
    meia = np.zeros(m.shape); centro = np.zeros(m.shape); tem = np.zeros(m.shape, bool); fundo = {'t': (.62, .2), 'c': (.95, .12), 'b': (.95, .06), 'p': (.95, .095)}
    peso = np.zeros(m.shape)
    for g in ('t', 'c', 'be', 'bd', 'pe', 'pd'):
        s = m & (G == g)
        if not s.any(): continue
        # a parte entra um pouco nas vizinhas, para emendar sem degrau
        s2 = ni.binary_dilation(s, iterations=2) & m; f, teto = fundo[g[0]]; e = np.minimum(infla(s2) * f, teto * alt)
        if g == 't':
            zg = np.interp(yy, [omb[1], qua[1]], [omb[2] * .6, 0]) if qua[1] > omb[1] + 2 else np.zeros(m.shape)
        elif g == 'c': zg = np.full(m.shape, cab[2] * .55)
        else:
            z0 = np.zeros(m.shape); d0 = np.full(m.shape, 9e9)
            for c, (p, q, gg, r) in zip(cand[2:], MEMBROS):
                if gg == g: d, z = ao_osso(xx, yy, P[p], P[q]); k = d < d0; d0[k] = d[k]; z0[k] = z[k]
            zg = z0
        dono[g] = (s, s2, e, zg)
        meia = np.where(s, e, meia); centro = np.where(s, zg, centro); tem |= s
    # centros suavizados perto das juntas, sem misturar um braço com o peito que está atrás dele
    lisa = ni.gaussian_filter(np.where(m, centro, 0), 1.2) / np.maximum(ni.gaussian_filter(m.astype(float), 1.2), 1e-3); perto = np.abs(lisa - centro) < .05 * alt; centro = np.where(perto, lisa, centro)
    meia = np.maximum(ni.gaussian_filter(meia, .6), .7); zf, zb = centro + meia, centro - meia
    # 3. o que fica atrás: o tronco atrás do braço, a perna de lá atrás da de cá
    def cor_de(s):
        s = s & m
        if s.sum() < 6: return None
        iy, ix = ni.distance_transform_edt(~s, return_distances=False, return_indices=True); return ni.gaussian_filter(cor[iy, ix], (2, 2, 0))
    def poe(onde, f, b, c):
        nonlocal zf2, zb2, cor2
        if c is None or not onde.any(): return
        livre = onde & np.isnan(zf2); novo = onde & ~livre; zf2 = np.where(livre, f, np.where(novo, np.fmax(zf2, f), zf2)); zb2 = np.where(livre, b, np.where(novo, np.fmin(zb2, b), zb2)); cor2 = np.where(livre[..., None], c, cor2)
    if 't' in dono:
        s = dono['t'][0]; casco = ni.binary_closing(np.pad(s, 12), iterations=8)[12:-12, 12:-12] & m; atras = casco & np.isin(G, ['be', 'bd', 'pe', 'pd']); e = np.minimum(infla(casco) * .62, .2 * alt); zt2 = dono['t'][3]
        poe(atras, zt2 + e, zt2 - e, cor_de(s))
    for g in ('be', 'bd', 'pe', 'pd'):
        irmao = g[0] + ('d' if g[1] == 'e' else 'e'); cc = None
        for i_membro, (p, q, gg, r) in enumerate(MEMBROS):
            if gg != g or p in (15, 16): continue
            d, z = ao_osso(xx, yy, P[p], P[q]); rr = r * alt * (.8 if g[0] == 'b' else .85); s = m & (d < rr) & (G != g)
            if g[0] == 'p' and moca: s &= mat != 3
            if g[0] == 'p': s &= G != 't'
            if g[0] == 'b' and P[p, 2] + P[q, 2] > omb[2] * 2 + 2: s &= False      # o braço da frente aparece no quadro; só o de trás se esconde
            if cc is None:
                if g[0] == 'p' and not moca: fonte = (G == g) | (G == irmao)
                else: fonte = pele & (G != 'c')
                cc = cor_de(fonte); cc = np.broadcast_to(np.median(cor[m], 0), cor.shape) if cc is None else np.broadcast_to(np.median(cor[fonte & m], 0) * .92, cor.shape)
            if i_membro in (0, 3) and quem == 'hero' and (mat == 4)[m].any(): cc_ = np.broadcast_to(np.median(cor[(mat == 4) & m], 0), cor.shape)
            else: cc_ = cc
            e = np.sqrt(np.maximum(rr ** 2 - d ** 2, .5)); poe(s, z + e, z - e, cc_)
    # some com o que ficaria na frente do que o vídeo mostra; junta o que encosta
    pega = ~np.isnan(zf2); sobe = pega & (zf2 > zf - .8); dz = np.where(sobe, zf2 - (zf - .8), 0); zf2, zb2 = zf2 - dz, zb2 - dz
    junto = pega & (zf2 >= zb - .8); zb = np.where(junto, np.minimum(zb, zb2), zb); zf2[junto] = np.nan; zb2[junto] = np.nan; zf2[~m] = np.nan; zb2[~m] = np.nan
    lab, n = ni.label(~np.isnan(zf2))
    if n: t = ni.sum(lab > 0, lab, range(1, n + 1)); some = np.isin(lab, [i + 1 for i in range(n) if t[i] < 24]); zf2[some] = np.nan; zb2[some] = np.nan
    # costas: a mesma cor, menos na cabeça, que atrás é cabelo
    cab_ = m & (G == 'c'); cabelo = cab_ & (cor.mean(-1) < 60); tras = ni.gaussian_filter(cor[tuple(ni.distance_transform_edt(~m, return_distances=False, return_indices=True))], (1, 1, 0))
    if cab_.sum() > 20: tras[cab_] = np.median(cor[cabelo], 0) if cabelo.sum() > 8 else np.array([46, 26, 20.])
    cor2 = np.where(np.isnan(zf2)[..., None], tras, cor2)
    return zf, zb, zf2, zb2, cor, cor2


def poses(quadros):
    import mediapipe as mp
    det = mp.solutions.pose.Pose(static_image_mode=True, model_complexity=2, min_detection_confidence=.1); R = {}
    for id, (a, m, s) in quadros.items():
        if id.startswith('duo') or (id.startswith(SEM_POSE) and not id.startswith('girl')): continue
        h, w = m.shape; f = np.full((110, 110, 3), (120, 120, 125), np.uint8); ox, oy = (110 - w) // 2, (110 - h) // 2
        f[oy:oy + h, ox:ox + w][m] = a[m]; g = np.clip(np.asarray(Image.fromarray(f).resize((880, 880), Image.LANCZOS)).astype(float) * 1.35, 0, 255).astype(np.uint8); r = det.process(g)
        if r.pose_landmarks: R[id] = np.array([[l.x * 110 - ox, l.y * 110 - oy, l.z * 110] for l in r.pose_landmarks.landmark])
    return R


# nestes quadros o recorte cortou o cabelo da moça: a cabeça vem de outro quadro dela, para o lado em que ela olha
CABECA = {'girl.cheer': 'girl.idle.09', 'girl.edge': 'girl.idle.08', 'girl.fright': 'girl.idle.08'}
def devolve_cabeca(id, a, m, P, fonte):
    fa, fm = fonte; ys, xs = np.nonzero(fm[:13]); y0, x0 = ys.min(), int(round(xs.mean())); omb = (P[11] + P[12]) / 2; nariz = P[0]; dx, dy = nariz[0] - omb[0], nariz[1] - omb[1]; n = max(np.hypot(dx, dy), 1)
    cx, cy = omb[0] + dx / n * 8.5, omb[1] + min(dy / n, -.75) * 8.5              # o centro da cabeça fica a esta distância dos ombros
    a, m = a.copy(), m.copy()
    for y in range(12):
        for x in range(-7, 8):
            if not (0 <= x0 + x < fm.shape[1]) or not fm[y0 + y, x0 + x] or np.hypot(x * .9, y - 6) > 7: continue
            c = fa[y0 + y, x0 + x]
            if c[0] - c[1] > 70 and c[2] > c[1] + 4: continue                    # o vestido não vem junto
            Y, X = int(round(cy)) - 6 + y, int(round(cx)) + x
            if 0 <= Y < m.shape[0] and 0 <= X < m.shape[1] and (not m[Y, X] or y < 9): a[Y, X] = c; m[Y, X] = True
    return a, m


def cabelo(p, dona, n=10, some=9, sobe=4):
    """Na subida, o cabelo escuro sumiu do recorte em três dos quatro quadros: a cabeça inteira vem do quadro vizinho,
    da mesma tomada, encostada pelo rosto (a beirada da frente) e pelo queixo."""
    id, m, z, c1, c2, ax, ay, f = p; frente = lambda t: np.median([np.nonzero(l)[0].min() for l in t[3:9] if l.any()]); lado = 6
    dx = int(round(frente(m) - frente(dona[1]))) + lado - 1; pad = lambda t, v=0: np.pad(t, ((sobe, 0), (lado, lado)) + ((0, 0),) * (t.ndim - 2), constant_values=v)
    meio = lambda q, t: np.median(((q[0].astype(float) + q[1]) / 2)[:n][t[:n]]); dz = int(round(meio(z, m) - meio(dona[2], dona[1])))
    m2, zz, a, b = pad(m), np.stack([pad(k) for k in z]), pad(c1), pad(c2); m2[:sobe + some] = False; zz[:, :sobe + some] = 0; y0 = sobe + some - n; h, w = n, dona[1].shape[1]; x0 = max(0, dx); w = min(w, m2.shape[1] - x0)
    jan = np.s_[y0:y0 + h, x0:x0 + w]; q = dona[1][:h, :w]; m2[jan] |= q
    for k in range(4): t = dona[2][k][:h, :w].astype(int); zz[k][jan] = np.where(q, np.where(t > 0, np.clip(t + dz, 1, 255), 0), zz[k][jan])
    for s, t in ((a, dona[3]), (b, dona[4])): s[jan] = np.where(q[..., None], t[:h, :w], s[jan])
    ys, xs = np.nonzero(m2); j = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; return (id, m2[j], zz[(slice(None),) + j], a[j], b[j], ax + lado - xs.min(), ay + sobe - ys.min(), f)


def main():
    J = json.loads((AT / 'atlas.json').read_text()); a = np.asarray(Image.open(AT / 'atlas.png').convert('RGBA')); FOLGA = 3; quadros = {}; maior = 0
    for id, s in J['sprites'].items():
        c = a[s['y']:s['y'] + s['h'], s['x']:s['x'] + s['w']]; cima = 16 if id.startswith(tuple(CABECA)) else FOLGA; c = np.pad(c, ((cima, FOLGA), (FOLGA, FOLGA), (0, 0))); LADO[id] = s['f']
        quadros[id] = (c[..., :3], limpa_mascara(c[..., :3], c[..., 3] > 100, id.split('.')[0], s['f']), dict(ax=s['ax'] + FOLGA, ay=s['ay'] + cima, f=s['f']))
    R = poses(quadros); fontes = {k: (limpa_cor(*quadros[k][:2], 'girl', LADO[k]), quadros[k][1]) for k in set(CABECA.values())}
    for id in list(quadros):
        for pre, fonte in CABECA.items():
            if id == 'girl.edge.02': R[id] = R['girl.edge.03']                   # o mesmo gesto, um instante antes
            if id.startswith(pre) and id in R: c, m, s = quadros[id]; c = limpa_cor(c, m, 'girl', LADO[id]); c, m = devolve_cabeca(id, c, m, R[id], fontes[fonte]); quadros[id] = (c.clip(0, 255).astype(np.uint8), m, s)
    # cada quadro cortado no tamanho certo e arrumado em prateleiras
    pecas = []; q = lambda z: np.where(np.isnan(z), 0, np.clip(np.round(z * ZE) + 128, 1, 255)).astype(np.uint8)
    for id, (c, m, s) in quadros.items():
        f, b, f2, b2, cor, cor2 = corpo(id, c, m, None if id.startswith(SEM_POSE) else R.get(id)); f, b, f2, b2 = [np.where(m, z, np.nan) for z in (f, b, f2, b2)]; maior = max(maior, np.nanmax(np.abs(f)), np.nanmax(np.abs(b)))
        ys, xs = np.nonzero(m); jan = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; pecas.append((id, m[jan], np.stack([q(z) for z in (f, b, f2, b2)], 0)[(slice(None),) + jan], cor[jan], cor2[jan], s['ax'] - xs.min(), s['ay'] - ys.min(), s['f']))
    dona = next(p for p in pecas if p[0] == 'hero.climb.1'); pecas = [cabelo(p, dona) if p[0] in ('hero.climb.0', 'hero.climb.2', 'hero.climb.3') else p for p in pecas]
    pecas.sort(key=lambda p: (-p[1].shape[0], p[0])); W = 1024; x = y = linha = 0; lugar = {}
    for p in pecas:
        h, w = p[1].shape
        if x + w + 4 > W: x, y, linha = 0, y + linha + 4, 0
        lugar[p[0]] = (x + 2, y + 2); x += w + 4; linha = max(linha, h)
    H = y + linha + 4; Z = np.zeros((4, H, W), np.uint8); C = np.zeros((2, H, W, 3)); T = np.zeros((H, W), bool); S = {}
    for id, m, z, c1, c2, ax, ay, f in pecas:
        x, y = lugar[id]; h, w = m.shape; jan = np.s_[y:y + h, x:x + w]; Z[(slice(None),) + jan] = z; T[jan] = m
        for k, c in enumerate((c1, c2)): C[k][jan] = np.where(m[..., None], c, 0)
        S[id] = [x, y, w, h, round(float(ax), 2), round(float(ay), 2), f]
    iy, ix = ni.distance_transform_edt(~T, return_distances=False, return_indices=True); perto = ni.binary_dilation(T, iterations=2)[..., None]      # a cor transborda: o webp não puxa o preto para a beirada
    for k, (nome, qual) in enumerate((('corpo_cor.webp', 93), ('corpo_cor2.webp', 82))): Image.fromarray(np.clip(np.round(np.where(perto, C[k][iy, ix], 0)), 0, 255).astype(np.uint8)).save(AT / nome, quality=qual, method=6)
    Image.fromarray(np.concatenate(list(Z), 0)).save(AT / 'corpo_z.png', optimize=True)          # as quatro alturas empilhadas, em cinza
    (AT / 'corpo.json').write_text(json.dumps({'px': J['px'], 'ze': ZE, 'h': H, 'sprites': {k: S[k] for k in sorted(S)}}, separators=(',', ':')))
    print('folha', W, H, '; maior altura', round(maior, 1), 'px; poses', len(R), {n: (AT / n).stat().st_size // 1024 for n in ('corpo_cor.webp', 'corpo_cor2.webp', 'corpo_z.png', 'corpo.json')}, 'KB')


if __name__ == '__main__': main()
