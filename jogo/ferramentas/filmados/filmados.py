#!/usr/bin/env python3
# Atores filmados: transforma cada quadro ampliado (alta/) num corpo de verdade, com frente, costas e membros soltos. A forma, as juntas e
# a cor de cada pano são as do quadro do vídeo (referencia/, mascaras.npz, marcas.py); o detalhe é o da imagem ampliada. Grava em src3d/
# a folha de cores, a de profundidade e o índice (filmados.webp, filmados_z.webp, filmados.json).
#   python3 filmados.py [pasta]    tudo, em um minuto          python3 filmados.py --ver saida.png hero.guard.0 ...   confere os recortes
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); ALTA = os.path.join(AQUI, 'alta'); LUGAR = json.load(open(os.path.join(ALTA, 'lugar.json')))
from marcas import QUADROS
from quadros import quadro
UNID = {'hero': 85, 'vil': 84, 'girl': 77}                      # altura de cada um em pontos do corpo (o palco usa os mesmos)
LUM = np.array([.3, .55, .15])
from cabecas import ESCALA
# A cabeça não sai do quadro: cada ator tem uma só, em volume (rostos/ e cabecas.py), e rostos.json diz onde ela fica e para onde olha em
# cada quadro. Aqui a do quadro é apagada do pescoço para cima.
ROSTOS = json.load(open(os.path.join(AQUI, 'rostos.json'))) if os.path.exists(os.path.join(AQUI, 'rostos.json')) else {}

MANGA = {'duo.3.g'}                                               # a manga do braço erguido encosta no cabelo: é roupa, e fica
NO_BRACO = {'hero.crawl.0', 'duo.4.g', 'duo.5.g'}                # onde o rosto do quadro foi parar também na peça do braço que passa por trás

# ---------- que pano ou pele é cada ponto ----------
def materiais(C, quem):
    r, g, b = [C[..., i] / 255 for i in range(3)]; mx, mn = C.max(-1) / 255, C.min(-1) / 255; m = {}
    m['escuro'] = mx < .2
    if quem == 'hero':
        m['calca'] = (g > r * 1.25) & (b > r * 1.05) & (mx > .12); m['camisa'] = (b < g * .5) & (r > .3) & (g > r * .5); m['pele'] = (r > g * 1.12) & (b >= g * .5) & (r > .25)
    elif quem == 'vil':
        m['pele'] = (r > .52) & (r > b * 1.18); m['calca'] = (mx < .5); m['camisa'] = np.zeros_like(mx, bool)
    else:
        m['camisa'] = (r > .4) & (g < r * .42) & (b > g * 1.2); m['pele'] = (r > .28) & (g > r * .5) & (r > b * .95) & (mx > .3); m['calca'] = np.zeros_like(mx, bool)
    return m

# ---------- distância de cada ponto a um membro, em raios dele ----------
def capsulas(P, R, X, Y):
    melhor = np.full(X.shape, 1e9); Z = np.zeros(X.shape); T = np.zeros(X.shape)
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy + 1e-6; t = np.clip(((X - a[0]) * dx + (Y - a[1]) * dy) / L, 0, 1)
        d = np.hypot(X - a[0] - dx * t, Y - a[1] - dy * t) / (R[i] + (R[i + 1] - R[i]) * t); k = d < melhor; melhor[k] = d[k]; Z[k] = (a[2] + (b[2] - a[2]) * t)[k]; T[k] = (i + t)[k]
    return melhor, Z, T
PADRAO = {  # z de quem não foi marcado, em centésimos da altura
    'perfil': dict(b1=(9, 10, 9), b2=(-9, -10, -8), p1=(4.5, 5, 4.5, 4.5), p2=(-4.5, -5, -4.5, -4.5)), 'frente': dict(b1=(2, 4, 6), b2=(2, 4, 6), p1=(1.5, 2, 1, 3), p2=(-1, 0, -1, 1)), 'costas': dict(b1=(0, -1, -3), b2=(0, -1, -3), p1=(1, 0, 0, -1), p2=(-1, -1, -1, -1)) }
RAIO = {'hero': dict(b=(.06, .043, .034), p=(.068, .052, .044, .036), tronco=(.1, .085), cab=.07), 'vil': dict(b=(.05, .042, .036), p=(.066, .05, .042, .036), tronco=(.115, .085), cab=.07), 'girl': dict(b=(.036, .03, .028), p=(.052, .038, .028, .028), tronco=(.085, .065), cab=.08)}
def partes(q):
    a = q['alt']; R = RAIO[q['quem']]; o = {}; zq = q.get('z', 0)
    for n in ('b2', 'p2', 'p1', 'b1'):
        if not q[n]: continue
        pz = PADRAO[q['vista']][n]; o[n] = ([(p[0] + .5, p[1] + .5, ((p[2] if len(p) > 2 else pz[i]) + zq) * a / 100) for i, p in enumerate(q[n])], [r * a for r in R[n[0]]])
        if n[0] == 'b': o[n] = (o[n][0], o[n][1][:-1] + [o[n][1][-1] * 1.25])      # a mão fechada é mais larga que o pulso
    return o

# ---------- silhueta → meia espessura, como um balão ----------
def balao(m, k):
    ix = -np.ones(m.shape, int); n = int(m.sum()); ix[m] = np.arange(n); ys, xs = np.where(m); li, co, va = [np.arange(n)], [np.arange(n)], [np.full(n, 4.)]
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        y, x = ys + dy, xs + dx; ok = (y >= 0) & (x >= 0) & (y < m.shape[0]) & (x < m.shape[1]); j = np.where(ok, ix[np.clip(y, 0, m.shape[0] - 1), np.clip(x, 0, m.shape[1] - 1)], -1); ok = j >= 0; li.append(np.arange(n)[ok]); co.append(j[ok]); va.append(np.full(ok.sum(), -1.))
    u = spsolve(coo_matrix((np.concatenate(va), (np.concatenate(li), np.concatenate(co))), (n, n)).tocsr(), np.ones(n)); h = np.zeros(m.shape); h[m] = np.sqrt(2 * np.maximum(u, 0)); return h * k
def borra(v, m, s):                                              # média só dentro da máscara
    w = nd.gaussian_filter(m.astype(float), s); return np.where(m, nd.gaussian_filter(np.where(m, v, 0.), s) / np.maximum(w, 1e-6), v)
def preenche(C, tem, onde):                                      # cor dos pontos tapados: a do vizinho visível da mesma parte
    if not tem.any(): return C
    _, (iy, ix) = nd.distance_transform_edt(~tem, return_indices=True); D = C.copy(); D[onde] = C[iy[onde], ix[onde]]
    for _ in range(3):
        for c in range(3): D[..., c] = np.where(onde, borra(D[..., c], tem | onde, 1.2), D[..., c])
    return D

def semente(v, M, mat, n, quem, G):                              # de onde sai a cor da parte tapada: do pano certo e longe da divisa, para não trazer a cor de quem passa na frente
    pano = mat['camisa'] if n == 'c' and quem != 'vil' else mat['pele'] if n == 'c' else mat['calca'] if n[0] == 'p' and quem != 'girl' else np.ones_like(v)
    if n == 'c': pano = pano | (G['cab'] < 1.1)
    for k, p in ((4, pano), (2, pano), (2, np.ones_like(v)), (1, np.ones_like(v))):
        d = v & p & ~nd.binary_dilation(M & ~v, iterations=k)
        if d.sum() > .25 * v.sum(): return d
    return v
def contorno(C, M, q):
    # tira a franja: a borda quase preta ao lado de pano claro é sombra do cenário, não é o ator. O cabelo fica como está.
    L = C @ LUM; mat = materiais(C, q['quem']); Y, X = np.mgrid[0:180, 0:240]; cabelo = np.hypot(X - q['C'][0], Y - q['C'][1]) < .12 * q['alt']; M0 = M.copy()
    for _ in range(3):
        d = nd.distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1]; borda = M & (d < 1.5); viz = nd.maximum_filter(np.where(M & ~borda, L, 0), 5); som = borda & (L < viz * .4) & (viz > 70) & ~mat['pele'] & ~cabelo
        if q['quem'] != 'hero': som &= ~mat['calca'] | (viz > 110)
        if not som.any(): break
        M = M & ~som
    for _ in range(3): M = np.where(cabelo, M0, (nd.uniform_filter(M.astype(float), 3) * 9 > 4.5) & M0)      # sem dentes
    r, n = nd.label(M, np.ones((3, 3)))
    if n > 1: t = nd.sum(M, r, range(1, n + 1)); M = np.isin(r, [i + 1 for i in range(n) if t[i] >= max(18, .012 * t.max())])
    # o ponto da borda é metade cenário: a cor dele puxa para a de dentro
    d = nd.distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1]; b = M & (d < 1.5); dentro = M & ~b; w = nd.uniform_filter(dentro.astype(float), 3); C = C.copy()
    for c in range(3): m = nd.uniform_filter(np.where(dentro, C[..., c], 0.), 3) / np.maximum(w, 1e-6); C[..., c] = np.where(b & (w > .05), C[..., c] * .4 + m * .6, C[..., c])
    return C, M

ORDEM = ['b2', 'p2', 'c', 'p1', 'b1']
def custos(q, C, M):
    a, quem = q['alt'], q['quem']; R = RAIO[quem]; Y, X = np.mgrid[0:C.shape[0], 0:C.shape[1]] + .5; P = partes(q); m = materiais(C, quem); pt = lambda p: (p[0] + .5, p[1] + .5, 0.)
    lado = {'perfil': .82, 'frente': 1.08, 'costas': 1.08}[q['vista']]; Cb, N, Q = pt(q['C']), pt(q['N']), pt(q['Q']); T1 = (N[0] + (Q[0] - N[0]) * .22, N[1] + (Q[1] - N[1]) * .22, 0.)
    cab = np.hypot(X - Cb[0], Y - Cb[1]) / (R['cab'] * a); pes = capsulas([Cb, N], [.045 * a, .05 * a], X, Y)[0]; tr = capsulas([T1, Q], [R['tronco'][0] * a * lado, R['tronco'][1] * a * lado], X, Y)[0]; nuc = np.minimum(np.minimum(cab, pes), tr); saia = np.zeros_like(M)
    if q.get('barra'):
        y, x0, x1 = q['barra']; t = np.clip((Y - Q[1] + .06 * a) / max(y - Q[1] + .06 * a, 1), 0, 1); w = R['tronco'][1] * a * .9; esq, dir_ = Q[0] - w + (x0 - Q[0] + w) * t, Q[0] + w + (x1 - Q[0] - w) * t; saia = (Y > Q[1] - .06 * a) & (Y < y + 1.5) & (X > esq - 1) & (X < dir_ + 1); nuc = np.where(saia, np.minimum(nuc, .6), nuc)
    cus = {'c': nuc.copy()}; inf = {}
    for n in P: d, z, t = capsulas(P[n][0], P[n][1], X, Y); inf[n] = (d, z, t); cus[n] = d - (.2 if n in ('b1', 'p1') else 0)
    longe = np.minimum(cab, pes) > 1.25; manga = {n: inf[n][2] < 1.05 for n in ('b1', 'b2') if n in inf}
    for n in cus:
        perna, braco = n[0] == 'p', n[0] == 'b'; c = cus[n]
        if n == 'b2' and q['vista'] == 'perfil' and quem != 'vil': c += np.where(m['camisa'] & (nuc < 1.02), 1.2, 0)      # de perfil, camisa dentro do tronco não é o braço de trás
        if quem == 'hero': c += np.where(m['calca'], 0 if perna else 4, 0) + np.where(m['camisa'], 4 if perna else (np.where(manga[n], .1, 3) if braco else -.2), 0) + np.where(m['pele'], (np.where(inf[n][2] > 1.85, 0, 4) if perna else 0 if braco else np.where(longe, 1.6, 0)), 0)
        elif quem == 'vil': c += np.where(m['calca'] & (Y > min(N[1], Q[1])) & (cab > 1.3), 0 if perna else (2.5 if braco else .8), 0) + np.where(m['pele'], 3 if perna else 0, 0)
        else: c += np.where(m['camisa'], (np.where(inf[n][2] > 1.8, 0, 4) if perna else 4 if braco else -.5), 0) + np.where(m['pele'], 0 if perna or braco else np.where(longe, np.where(saia, 3, .9), 0), 0) + np.where(m['escuro'] & (cab < 1.6), 0 if n == 'c' else 3, 0)
    if q.get('zd') is not None and (m['pele'] & (cab < .8)).sum() > 20:      # pele bem à frente do rosto é mão, não rosto
        z = q['zd']; frente = m['pele'] & (cab > .7) & (z > np.median(z[m['pele'] & (cab < .8)]) + .13 * np.ptp(np.percentile(z[M], (2, 98)))); q['mao'] = frente; cus['c'] = cus['c'] + np.where(frente, 2.5, 0)
    ns = [n for n in ORDEM if n in cus]; E = np.stack([cus[n] for n in ns])
    E = np.stack([nd.uniform_filter(np.minimum(e, 6), 3) * .5 + np.minimum(e, 6) * .5 for e in E]); return ns, E, inf, dict(cab=cab, pes=pes, tr=tr, nuc=nuc, saia=saia), P
def separa(q, C, M):
    ns, E, inf, G, P = custos(q, C, M); rot = E.argmin(0); rot[~M] = -1
    # sobras soltas de cada parte passam para a vizinha
    for _ in range(3):
        for i, n in enumerate(ns):
            r, k = nd.label(rot == i)
            if k < 2: continue
            t = nd.sum(rot == i, r, range(1, k + 1))
            for j in range(k):
                if t[j] >= max(14 * (q['alt'] / 120) ** 2, .2 * t.max()): continue
                s = r == j + 1; v = rot[nd.binary_dilation(s) & ~s & (rot >= 0)]
                if len(v): rot[s] = np.bincount(v).argmax()
    # divisas lisas: cada ponto fica com a parte que domina em volta dele
    g = np.stack([nd.gaussian_filter((rot == i).astype(float), .011 * q['alt']) for i in range(len(ns))]); rot = np.where(M, g.argmax(0), -1)
    return ns, rot, inf, G, P

def recorte(idq, C):                                             # o recorte automático com os retoques de marcas.py
    q = QUADROS[idq]; F = np.load(os.path.join(AQUI, 'mascaras.npz'))[idq] > 0
    for lista, v in ((q.get('mais') or [], 1), (q.get('menos') or [], 0)):
        for pol in lista: im = Image.fromarray(F.astype(np.uint8)); ImageDraw.Draw(im).polygon(pol, fill=v); F = np.asarray(im) > 0
    if idq.startswith('duo'): F = F & ~((C[..., 2] > C[..., 0] * 1.13) & (C[..., 2] > C[..., 1] * 1.13) & (C[..., 2] > 90))      # nuvens entre os braços
    if q['quem'] == 'vil': F = F & ~((C[..., 0] > 105) & (C[..., 0] > C[..., 1] * 2.5) & (C[..., 0] > C[..., 2] * 2.2))      # o painel vermelho, no vão do braço
    return F
def divide(idq, C):                                              # no par, cada ponto é de um só: decide pela cor da roupa e pela distância ao corpo
    par = idq[:-1] + ('g' if idq[-1] == 'h' else 'h'); A, B = recorte(idq, C), recorte(par, C); C, U = contorno(C, A | B, QUADROS[idq]); EA, EB = custos(QUADROS[idq], C, U)[1].min(0), custos(QUADROS[par], C, U)[1].min(0); so_a, so_b = A & ~B & (EA < EB + 1.5) | ~A & B & (EA < EB - 1.5), 0
    meu = U & (so_a | (A & B & (EA < EB))); outro = U & ~meu
    for _ in range(2):                                           # ilhas pequenas trocam de dono
        for x in (0, 1):
            r, n = nd.label(meu if x == 0 else outro)
            for j in range(1, n + 1):
                s = r == j
                if s.sum() < 16 and (nd.binary_dilation(s) & (outro if x == 0 else meu)).any(): meu, outro = (meu & ~s, outro | s) if x == 0 else (meu | s, outro & ~s)
    return C, meu, outro

PASSO, NITIDEZ, LARG = .5, 7., 1170                                         # malha: um ponto a cada meio ponto do corpo; imagem: pixels por ponto do corpo
CANON = {}
def linear(v): return (np.clip(v, 0, 255) / 255) ** 2.2
def tons(quem):                                                  # a cor de cada pano e da pele no vídeo inteiro: a mediana dos quadros daquele ator
    if quem in CANON: return CANON[quem]
    A = {}
    for k, q in QUADROS.items():
        if q['quem'] != quem or k.startswith('duo'): continue
        C, M = contorno(quadro(q['t']), recorte(k, quadro(q['t'])), q); D = nd.distance_transform_edt(M) > 1.5
        for n, m in materiais(C, quem).items():
            if (m & D).sum() > 25: A.setdefault(n, []).append(np.median(linear(C[m & D]), 0))
    CANON[quem] = {n: np.median(v, 0) for n, v in A.items()}; return CANON[quem]
CLARA = linear(np.array([222, 172, 142.]))                       # a pele numa luz normal: o vídeo a mostra na penumbra do cenário
def trava(G, al, ent, C, M, quem):
    # cada pano (e a pele) da imagem ampliada vai para a cor que tem no vídeo inteiro; sombra, dobra e textura são as da imagem
    K = 4; H, W = al.shape; h, w = H // K, W // K; red = lambda v: v[:h * K, :w * K].reshape(h, K, w, K, *v.shape[2:]).mean((1, 3)); L = linear(G); g = red(L * al[..., None]) / np.maximum(red(al), 1e-3)[..., None]; ga = red(al) > .8; mg = materiais(g ** (1 / 2.2) * 255, quem); can = dict(tons(quem)); can['pele'] = can['pele'] * .35 + CLARA * .65
    soma, peso = np.zeros((h, w, 3)), np.zeros((h, w)); achou = {}
    for n in ('calca', 'camisa', 'pele'):
        m = mg[n] & ga
        if n not in can or m.sum() < 40: continue
        k = np.clip(can[n] / np.maximum(np.median(g[m], 0), 1e-3), .45, 2.2); achou[n] = k; p = nd.gaussian_filter(nd.binary_opening(m).astype(float), 1.); soma += k * p[..., None]; peso += p
    if not achou: return G
    neutro = np.clip(nd.gaussian_filter((ga & ~(mg['calca'] | mg['camisa'] | mg['pele'])).astype(float), 1.) - .15, 0, 1) * .8; soma += neutro[..., None]; peso += neutro; longe = peso < .08; _, (iy, ix) = nd.distance_transform_edt(longe, return_indices=True); gan = (soma / np.maximum(peso, 1e-3)[..., None])[iy, ix]; gan = np.stack([np.asarray(Image.fromarray(gan[..., c].astype(np.float32)).resize((w * K, h * K), Image.BICUBIC)) for c in range(3)], -1); gan = np.pad(gan, ((0, H - h * K), (0, W - w * K), (0, 0)), mode='edge')
    return np.clip(L * gan, 0, 1) ** (1 / 2.2) * 255
def afina(p, I, r=5, eps=6e-4):                                  # filtro guiado: o recorte segue as bordas da própria imagem
    I = I @ LUM / 255; bx = lambda v: nd.uniform_filter(v, 2 * r + 1); mi, mp = bx(I), bx(p); a = (bx(I * p) - mi * mp) / (bx(I * I) - mi * mi + eps); return np.clip(bx(a) * I + bx(mp - a * mi), 0, 1)
def carrega(idq):                                                # a imagem ampliada, o recorte e o relevo dela, e onde ela cai no quadro (guarda.py gravou)
    x, y, e, z0, z1 = LUGAR[idq]; G = np.asarray(Image.open(os.path.join(ALTA, idq + '.webp')).convert('RGB')).astype(float); m = np.asarray(Image.open(os.path.join(ALTA, idq + '.med.webp')).convert('RGB')).astype(np.float32); L = (m[..., 0] - 128) / 8
    al = afina(1 / (1 + np.exp(-np.clip(L, -20, 20))), G); al = np.clip((al - .5) * 2.2 + .5, 0, 1); r, n = nd.label(al > .5)
    if n > 1: t = nd.sum(al, r, range(1, n + 1)); al = al * (np.isin(r, [i + 1 for i in range(n) if t[i] > .02 * t.max()]) | (r == 0))
    return G, al, (x, y, e), z0 + m[..., 1] * (z1 - z0) / 255
def reduz(v, W, H, w, h):                                        # média por área, em float
    f = lambda u: np.asarray(Image.fromarray(u.astype(np.float32)).resize((w, h), Image.BOX if W / w > 1.5 else Image.BILINEAR)); return f(v) if v.ndim == 2 else np.stack([f(v[..., c]) for c in range(v.shape[2])], -1)
def _contorno_cabeca(idq, ancora, h, w):                          # a cabeça nova vista de frente, em pontos do corpo: o rosto com o queixo, e o pescoço
    x, y, *g = ROSTOS[idq]; quem = QUADROS[idq]['quem']; v = np.load(os.path.join(ALTA, 'cabecas', quem + '.npz')); F = v['f'].astype(int); v = v['v'].astype(float); s = ESCALA[quem] / PASSO
    ya, pi, ro = [float(t) for t in g]; R = np.array([[np.cos(ro), -np.sin(ro), 0], [np.sin(ro), np.cos(ro), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, np.cos(pi), -np.sin(pi)], [0, np.sin(pi), np.cos(pi)]]) @ np.array([[np.cos(ya), 0, np.sin(ya)], [0, 1, 0], [-np.sin(ya), 0, np.cos(ya)]])
    p = v @ R.T * s; px = np.stack([ancora[0] + x / PASSO + p[:, 0], ancora[1] - y / PASSO - p[:, 1]], 1); f = 4; saida = []; meio = v[F].mean(1); fundo = v[F][..., 1].min(1); r_ = np.hypot(meio[:, 0], meio[:, 2])
    pesc = (fundo < -.42) & (meio[:, 2] < .13) & (r_ < .42) if quem != 'girl' else (r_ < .3) & (fundo < -.45); rosto = ~pesc & (fundo > -.66)
    for t in (rosto, pesc):
        im = Image.new('L', (w * f, h * f)); d = ImageDraw.Draw(im); [d.polygon([tuple(c) for c in q], fill=255) for q in (px[F[t]] * f)]; saida.append(np.asarray(im.resize((w, h), Image.BOX)) > 100)
    return saida

def corpo(idq, so=False):
    q0 = QUADROS[idq]; quem = q0['quem']; C0 = quadro(q0['t'])
    if idq.startswith('duo'): C0, M0, O0 = divide(idq, C0)
    else: C0, M0 = contorno(C0, recorte(idq, C0), q0)
    G, al, ent, zd = carrega(idq); G = trava(G, al, ent, C0, M0, quem); H, W = al.shape; f = (85 / 106 if idq.startswith('duo') else UNID[quem] / q0['alt']) / PASSO      # pontos da malha por ponto do quadro
    w, h = round(W * f / ent[2]), round(H * f / ent[2]); C, cob, zd = reduz(G, W, H, w, h), reduz(al, W, H, w, h), reduz(zd, W, H, w, h); M = cob > .5
    f0 = f; J = lambda p: ((p[0] + .5 - ent[0]) * f0 - .5, (p[1] + .5 - ent[1]) * f0 - .5) + tuple(p[2:]); q = dict(q0, alt=q0['alt'] * f, C=J(q0['C']), N=J(q0['N']), Q=J(q0['Q']), zd=zd); e = f0 = f
    for n in ('b1', 'b2', 'p1', 'p2'): q[n] = [J(p) for p in q0[n]] if q0[n] else q0[n]
    if q0.get('barra'): y, x0, x1 = q0['barra']; q['barra'] = (J((0, y))[1], J((x0, 0))[0], J((x1, 0))[0])
    a = q['alt']
    ns, rot, inf, G_, P = separa(q, C, M)
    if idq in ('duo.7.g', 'duo.8.g'):                             # abraçada, os braços dela acabam nas costas dele, como no vídeo: não passam para o outro lado
        jx, jy = np.floor((np.arange(w) + .5) / f0 + ent[0]).astype(int), np.floor((np.arange(h) + .5) / f0 + ent[1]).astype(int); U = nd.binary_dilation(M0 | O0, iterations=1); dentro = U[np.clip(jy, 0, U.shape[0] - 1)][:, np.clip(jx, 0, U.shape[1] - 1)]
        sai = np.isin(rot, [i for i, n in enumerate(ns) if n[0] == 'b']) & ~dentro; r, k = nd.label(M & ~sai); M = (r == 1 + np.argmax(nd.sum(M, r, range(1, k + 1)))); cob = np.where(M, cob, 0.); rot = np.where(M, rot, -1)
    Y, X = np.mgrid[0:h, 0:w] + .5; vis = {n: rot == i for i, n in enumerate(ns)}; cam = {}
    zq = q.get('z', 0) * a / 100; kt = {'perfil': 1.12, 'frente': .66, 'costas': .66}[q['vista']]
    na_frente = lambda n: n[1] == '1' or q['vista'] == 'frente' and n[0] == 'b'      # quem passa na frente só continua por baixo na junta com o tronco
    # até onde cada parte continua por baixo das outras
    for n in ns:
        if n == 'c': ext = M & (np.minimum(np.minimum(G_['cab'], G_['pes']), G_['tr']) < 1.02) & ~vis['c']; ext |= M & G_['saia'] & ~vis['c'] & (Y < (q['barra'][0] if q.get('barra') else 0) - 1) if q.get('barra') else False
        else: ext = M & (inf[n][0] < (.7 if na_frente(n) and n[0] == 'b' else .98)) & ~vis[n] & ((inf[n][2] < (.55 if na_frente(n) else 9 if n[0] == 'p' else 2.02)))
        if n[0] == 'b' and vis[n].sum() < 12: rot[vis[n]] = ns.index('c'); vis['c'] = vis['c'] | vis[n]; vis[n] = np.zeros_like(M); cam[n] = M & (inf[n][0] < .98) & (inf[n][2] < 2.05); continue      # braço todo escondido: existe do outro lado do corpo
        r, k = nd.label(vis[n] | ext); bons = [j for j in range(1, k + 1) if (vis[n] & (r == j)).any()]; cam[n] = np.isin(r, bons) & (vis[n] | ext); cam[n] |= nd.binary_closing(np.pad(cam[n], 4), iterations=1 if n[0] == 'b' else 3)[4:-4, 4:-4] & M
    alt_f, alt_b = {}, {}
    for n in ns:
        m = cam[n]
        if not m.any(): continue
        base = m.copy(); corte = None
        if n == 'c' and q.get('barra'): corte = q['barra'][0]; s = m.copy(); [s.__ior__(np.roll(s, 1, 0) & (Y > corte - 10 * e) & (Y < corte + 14 * e)) for _ in range(int(16 * e))]; base = s | m      # a saia é aberta embaixo
        if quem == 'hero' and not q['p1'] and n == 'c': yb = np.where(m)[0].max(); s = m.copy(); [s.__ior__(np.roll(s, 1, 0) & (Y > yb - 3 * e) & (Y < yb + 16 * e)) for _ in range(int(18 * e))]; base = s | m
        h = balao(base, 1.)
        if n == 'c':
            wc = np.clip(1.6 - np.minimum(G_['cab'], G_['pes'] * 1.3), 0, 1); ws = np.where(G_['saia'], np.clip((Y - q['Q'][1]) / (.1 * a), 0, 1), 0) if q.get('barra') else 0; k = kt + (1.2 - kt) * wc; k = k + (.95 - k) * ws; h = h * nd.gaussian_filter(k, .02 * a); z = np.full(m.shape, zq); lim = .125 * a
        else: z = nd.gaussian_filter(inf[n][1], .012 * a); lim = 1.35 * max(P[n][1])
        h = lim * np.tanh(h / lim); alt_f[n], alt_b[n] = [z, h], None
    # quem passa na frente fica mesmo na frente: o braço sobe o que faltar sobre o tronco
    for n in [n for n in ns if n[0] == 'b' and n in alt_f]:
        z, h = alt_f[n]; j = inf[n][2]
        for o in ns:
            if o == n or o not in alt_f: continue
            s = vis[n] & cam[o]; s = s & (j > .55)
            if s.sum() < 6: continue
            falta = np.where(s, alt_f[o][0] + alt_f[o][1] * .92 - z, 0.); falta = np.maximum(falta, 0)
            if falta.max() <= 0: continue
            # o que falta vale para o osso inteiro dali em diante, sem degrau
            tt = np.linspace(0, len(P[n][0]) - 1, 25); f = np.array([np.percentile(falta[s & (np.abs(j - t) < .15)], 60) if (s & (np.abs(j - t) < .15)).sum() > 2 else np.nan for t in tt]); ok = ~np.isnan(f); f = np.interp(tt, tt[ok], f[ok]) if ok.any() else np.zeros(25)
            f[tt < .3] *= tt[tt < .3] / .3; f = nd.gaussian_filter1d(f, 2); z = z + np.interp(j, tt, f)
        alt_f[n][0] = z
    fr = {n: alt_f[n][0] + alt_f[n][1] for n in alt_f}; tr = {n: alt_f[n][0] - alt_f[n][1] for n in alt_f}
    VF = np.full(M.shape, np.nan)
    for n in alt_f: VF = np.where(vis[n], fr[n], VF)
    # relevo miúdo (rosto, dobras, mãos): o do modelo de profundidade, só no que passa rápido demais para o volume do corpo ter
    VT = np.where(np.isnan(VF), 0, VF); g = lambda v, t: nd.gaussian_filter(np.where(M, v, 0.), t) / np.maximum(nd.gaussian_filter(M.astype(float), t), 1e-3); dz, dv = zd - g(zd, .05 * a), VT - g(VT, .05 * a); den = nd.binary_erosion(M, iterations=4); inc = np.clip((dz * dv)[den].sum() / max((dz ** 2)[den].sum(), 1e-6), .02 * a / max(np.ptp(zd[M]), 1e-3), .25 * a / max(np.ptp(zd[M]), 1e-3)) if den.any() else 0
    fino = np.clip((zd - g(zd, .03 * a)) * inc * 1.6, -.02 * a, .02 * a) * np.clip(nd.distance_transform_edt(M) / 5, 0, 1)
    for n in alt_f: fr[n] = np.where(vis[n], fr[n] + fino, fr[n])
    # no abraço, quem o vídeo mostra atrás fica atrás: a frente dele não passa da de quem o tapa
    if idq.startswith('duo') and not so and int(idq.split('.')[1]) > 3:
        o = corpo(idq[:-1] + ('g' if idq[-1] == 'h' else 'h'), True); de = o['ent']; Fo = np.full(o['M'].shape, np.nan)
        for n_, m_, _, f_, _, v_ in o['camadas']: Fo = np.where(v_, f_, Fo)
        gx, gy = np.arange(M.shape[1]), np.arange(M.shape[0]); ox, oy = np.round(gx + (ent[0] - de[0]) * f0).astype(int), np.round(gy + (ent[1] - de[1]) * f0).astype(int); qx, qy = np.floor((gx + .5) / f0 + ent[0]).astype(int), np.floor((gy + .5) / f0 + ent[1]).astype(int)
        pega = lambda A, y_, x_, v_: np.where(((y_ >= 0) & (y_ < A.shape[0]))[:, None] & ((x_ >= 0) & (x_ < A.shape[1]))[None], A[np.clip(y_, 0, A.shape[0] - 1)][:, np.clip(x_, 0, A.shape[1] - 1)], v_)
        S = pega(O0, qy, qx, False) & M; T_ = np.where(S, pega(np.where(np.isnan(Fo), 1e9, Fo), oy, ox, 1e9), 1e9); T_ = nd.minimum_filter(T_, 5) - 1.2 * e
        for n in alt_f: fr[n] = np.minimum(fr[n], T_); tr[n] = np.minimum(tr[n], fr[n] - .3 * e)
    # e o que ela tapa não pode furar a frente
    VF = np.full(M.shape, np.nan)
    for n in alt_f: VF = np.where(vis[n], fr[n], VF)
    teto = nd.minimum_filter(np.where(np.isnan(VF), 1e9, VF), 5)
    for n in sorted(alt_f, key=lambda n: n != 'c'):
        tap = cam[n] & ~vis[n]; lt = teto
        if n[0] == 'p' and 'c' in alt_f: lt = np.minimum(teto, nd.minimum_filter(np.where(cam['c'] & ~vis['p1'] & ~vis['p2'] if 'p1' in vis and 'p2' in vis else cam['c'] & ~vis[n], fr['c'], 1e9), 3) - .6 * e)
        fr[n] = np.where(tap, np.minimum(fr[n], lt - .9 * e), fr[n]); tr[n] = np.minimum(tr[n], fr[n] - .3 * e)
    cam_out = []; mat = materiais(C, quem)
    pernas = np.logical_or.reduce([vis[n] for n in vis if n[0] == 'p'] or [np.zeros_like(M)])
    cheio = M & (cob > .97); Cv = C      # na beirada do recorte o ponto já tem fundo misturado: a cor das partes tapadas sai de dentro
    if cheio.any(): _, (iy, ix) = nd.distance_transform_edt(~cheio, return_indices=True); C = np.where(cheio[..., None], C, C[iy, ix])
    for n in alt_f:
        D = preenche(C, semente(vis[n], M, mat, n, quem, G_), cam[n] & ~vis[n])
        if n == 'c' and quem != 'girl':                              # debaixo do braço, na altura da cintura, vale o pano mais perto: camisa em cima, calça embaixo
            t_ = cam[n] & ~vis[n] & (inf[ns[-1]][0] < 9) & ((Y - q['N'][1]) * (1 if q['Q'][1] > q['N'][1] else 0) > .5 * (q['Q'][1] - q['N'][1])); s_ = (nd.binary_erosion(vis['c'], iterations=2) & (mat['camisa'] if quem == 'hero' else mat['pele'])) | (nd.binary_erosion(np.logical_or.reduce([vis[o] for o in vis if o[0] == 'p'] or [np.zeros_like(M)]), iterations=2) & mat['calca'])
            if t_.any() and s_.sum() > 30: D[t_] = preenche(C, s_, t_)[t_]
        if n[0] == 'b': D = braco_tapado(C, D, cam[n] & ~vis[n], inf[n][2], vis, mat, n, quem, G_)
        if n == 'c' and quem != 'girl' and not idq.startswith('duo'): D = np.where(pernas[..., None], C, D)
        cam_out.append((n, cam[n], D, fr[n], tr[n], vis[n]))
    ys, xs = np.where(M); ref = (J((180, 0))[0] + .5) if idq.startswith('duo') else None; pe = [p[3][0] for p in (q['p1'], q['p2']) if p] + [p[2][0] for p in (q['p1'], q['p2']) if p]
    ax = ref if ref is not None else (J((q0['ax'], 0))[0] if 'ax' in q0 else .5 * q['Q'][0] + .5 * float(np.mean(pe)) if pe else q['Q'][0]) + .5; ay = J((0, q0['ay']))[1] + .5 if 'ay' in q0 else np.percentile(ys, 99.9) + 1
    cr = (G_['cab'] < 1.5) & (Y < q['N'][1] - .012 * a) if q['N'][1] > q['C'][1] + .04 * a else G_['cab'] < 1.15; L = C @ LUM; fio = M & cr & (L < 90) & (L > 8); cab = np.median(C[fio], 0) if fio.sum() > 30 else np.array([50., 25, 18])
    # a cabeça do quadro sai: do meio do pescoço para cima, sem levar ombro nem roupa
    u = np.array([q['C'][0] - q['N'][0], q['C'][1] - q['N'][1]]); u = u / (np.hypot(*u) + 1e-6); sobe = (X - .5 - q['N'][0]) * u[0] + (Y - .5 - q['N'][1]) * u[1]; pano = mat['camisa'] & (G_['cab'] > (.4 if idq in MANGA else .95)); alc = {'hero': 1.6, 'vil': 1.42, 'girl': 2.1}[quem]
    # ela olha de lado ou de costas: o ombro nu fica perto do rosto, e só o que está dentro da cabeça vai embora
    cabeca = (sobe > .028 * a) & (G_['cab'] < alc) & ~pano; cabeca |= (G_['cab'] < 1.05) & (sobe > 0) & ~pano
    if quem == 'girl': cabeca |= mat['escuro'] & (G_['cab'] < 2.4) & ~pano
    cabeca = nd.binary_closing(np.pad(cabeca, 6), iterations=2)[6:-6, 6:-6] & ~pano
    # e o que sobra do queixo e do rosto dele, onde a cabeça nova passa na frente (a roupa fica)
    novo, pesc = _contorno_cabeca(idq, (ax, ay), *M.shape); resto = mat['pele'] | mat['escuro']; novo = nd.binary_dilation(novo, iterations=2); cabeca |= novo & resto & ~mat['camisa']
    if idq == 'hero.jump.1': cabeca |= nd.binary_dilation(novo, iterations=2) & resto & ~mat['camisa']
    if idq == 'hero.down.0': cabeca |= nd.binary_dilation(novo, iterations=7) & mat['camisa'] & (sobe > .02 * a)
    zc = float(np.median(((fr['c'] + tr['c']) / 2)[vis['c'] & (G_['cab'] < .8)])) if (vis['c'] & (G_['cab'] < .8)).sum() > 10 else zq
    C = Cv
    return dict(cabeca=cabeca, novo=novo, zc=zc, q=q, ent=ent, C=C, M=M, cob=cob, rot=rot, ns=ns, cabelo=cab, atras=cr, camadas=cam_out, ancora=(ax, ay), esc=PASSO, G=G, al=al)

def braco_tapado(C, D, tap, t, vis, mat, n, quem, G):             # o que não se vê do braço: manga até o cotovelo (só o herói), pele daí em diante
    if not tap.any(): return D
    D = D.copy(); pele = mat['pele'] & (C @ LUM > 70); bracos = np.logical_or.reduce([vis[o] for o in vis if o[0] == 'b']); manga = t < 1.02 if quem == 'hero' else np.zeros_like(tap)
    for onde, fontes in ((tap & manga, (vis[n] & mat['camisa'], vis['c'] & mat['camisa'])), (tap & ~manga, (vis[n] & pele, bracos & pele, vis['c'] & pele & (G['cab'] < .9)))):
        for i, f in enumerate(fontes):
            f = nd.binary_erosion(f) if nd.binary_erosion(f).sum() > 20 else f
            if onde.any() and f.sum() > 12: D[onde] = preenche(C, f, onde)[onde] if i == 0 else np.median(C[f], 0); break
    return D
def pecas(idq):                                                  # as peças de um quadro, prontas para as folhas
    q0 = QUADROS[idq]; c = corpo(idq); G, al, M = c['G'], c['al'], c['M']; h, w = M.shape; R = NITIDEZ * PASSO; H1, W1 = round(h * R), round(w * R); res = lambda v, m=Image.BICUBIC: np.asarray(Image.fromarray(v.astype(np.float32)).resize((W1, H1), m)) if v.ndim == 2 else np.stack([np.asarray(Image.fromarray(v[..., i].astype(np.float32)).resize((W1, H1), m)) for i in range(3)], -1)
    # imagem no tamanho da folha; fora do ator, a cor de dentro continua, para a borda não puxar o fundo
    I, A = res(G, Image.LANCZOS), res(al); firme = nd.binary_erosion(A > .97, iterations=1)
    L = []; Mx = {n: v for n, _, _, _, _, v in c['camadas']}
    for n, m, D, f, b, v in c['camadas']:
        if n == 'c' or idq in NO_BRACO:
            m = m & ~c['cabeca' if n == 'c' else 'novo']; r, k = nd.label(m)
            if k > 1: t = nd.sum(m, r, range(1, k + 1)); m = np.isin(r, [i + 1 for i in range(k) if t[i] > .06 * t.max()])      # sem mechas soltas
        outros = np.zeros_like(M);
        for o, u in Mx.items(): outros |= u if o != n else False
        perto = nd.binary_dilation(outros, iterations=2) & nd.binary_dilation(m, iterations=1); cov = np.where(perto, nd.gaussian_filter(m.astype(float), 1.3), np.where(nd.binary_dilation(m, iterations=1), c['cob'], 0.)); cov = np.where(nd.binary_dilation(c['cabeca'], iterations=2), np.minimum(cov, nd.gaussian_filter(m.astype(float), .9)), cov) if n == 'c' else cov; cov = np.where(m & (cov < .5), .52, cov) if False else cov
        ys, xs = np.where(cov > .02); y0, y1, x0, x1 = max(ys.min() - 1, 0), min(ys.max() + 2, h), max(xs.min() - 1, 0), min(xs.max() + 2, w)
        # beirada sem degraus: perto dela a altura é a média em volta
        beira = np.clip(1.4 - nd.distance_transform_edt(m) / 3, 0, 1) * m; f, b = [z * (1 - beira) + borra(z, m, 1.7) * beira for z in (f, b)]
        _, (iy, ix) = nd.distance_transform_edt(~m, return_indices=True); f, b = f[iy, ix], b[iy, ix]; f, b = np.maximum(f, b + .1), b
        # a cor da peça continua para fora dela: nem o fundo nem a peça vizinha entram pela beirada
        jan = np.s_[max(round(y0 * R) - 2, 0):round(y1 * R) + 2, max(round(x0 * R) - 2, 0):round(x1 * R) + 2]; liso = np.zeros_like(M)      # camisa e calça se encostam na mesma altura: ali vale a própria imagem dos dois lados
        if n in ('c', 'p1', 'p2') and q0['quem'] != 'girl':
            for o in Mx: liso |= Mx[o] if o != n and (o == 'c') != (n == 'c') and o[0] != 'b' else False
        fn = firme[jan] & (res(nd.gaussian_filter((outros & ~liso).astype(float), 1.1))[jan] < .33); E = np.zeros((H1, W1, 3)); Ij = I[jan]
        if not fn.any(): fn = firme[jan] if firme[jan].any() else np.ones(fn.shape, bool)
        _, (jy, jx) = nd.distance_transform_edt(~fn, return_indices=True); Ej = Ij[jy, jx]; E[jan] = np.stack([np.where(fn, Ij[..., i], nd.gaussian_filter(Ej[..., i], 1.)) for i in range(3)], -1)
        tap = m & ~v; tp = np.clip(res(nd.gaussian_filter((tap[iy, ix] & ~nd.binary_dilation(v) & ~(nd.binary_dilation(v, iterations=4) & nd.binary_dilation(liso, iterations=2))).astype(float), .8)) * 1.3, 0, 1)[..., None]; T = E if not tap.any() else E * (1 - tp) + res(D[iy, ix]) * tp
        Y0, X0 = round(y0 * R), round(x0 * R); th, tw = int(np.ceil((y1 - y0) * R)), int(np.ceil((x1 - x0) * R)); t = T[Y0:Y0 + th, X0:X0 + tw]; t = np.pad(t, ((0, th - t.shape[0]), (0, tw - t.shape[1]), (0, 0)), mode='edge')
        s = np.s_[y0:y1, x0:x1]; L.append((n, x0, y0, cov[s], f[s], b[s], (c['atras'] & (n == 'c'))[s], np.clip(np.round(t), 0, 255).astype(np.uint8)))
    q = c['q']; e = PASSO; J = lambda p: [round((p[0] + .5 - c['ancora'][0]) * e, 2), round((c['ancora'][1] - p[1] - .5) * e, 2)]
    x, y, *g = ROSTOS[idq]; e_ = c['zc'] * e
    return dict(r=[round(x, 2), round(y, 2), round(e_, 2)] + [round(v, 3) for v in g], o=q['olha'], a=[round(float(v), 2) for v in c['ancora']], e=e, q=J(q['Q']), c=J(q['C']), k=[round(float((v / 255) ** 2.2), 4) for v in c['cabelo']]), L
def arruma(tam, W):                                              # prateleiras: do mais alto ao mais baixo
    x = y = alt = 0; pos = {}
    for i in sorted(range(len(tam)), key=lambda i: -tam[i][0]):
        h, w = tam[i]
        if x + w > W: x = 0; y += alt; alt = 0
        pos[i] = (x, y); x += w; alt = max(alt, h)
    return [pos[i] for i in range(len(tam))], y + alt
def principal(ids=None, saida=None):
    from multiprocessing import Pool
    ids = ids or list(QUADROS); saida = saida or os.path.join(AQUI, '..', '..', 'src3d'); R = NITIDEZ * PASSO
    with Pool(int(os.environ.get('TH', 4))) as p: prontos = p.map(pecas, ids, chunksize=1)
    todas = [(k, i, l) for k, (m, L) in zip(ids, prontos) for i, l in enumerate(L)]; meta = {k: dict(m, l=[None] * len(L)) for k, (m, L) in zip(ids, prontos)}
    # a folha de profundidade e a de cor têm a mesma arrumação: um ponto da malha vale R pixels de cor
    pos, H = arruma([(l[3].shape[0] + 1, l[3].shape[1] + 1) for _, _, l in todas], LARG); prof = np.zeros((H, LARG, 3), np.uint8); cor = np.zeros((int(np.ceil(H * R)), int(LARG * R), 3), np.uint8)
    for (k, i, (n, x0, y0, cov, f, b, cr, t)), (x, y) in zip(todas, pos):
        h, w = cov.shape; m = cov > .02; lo, hi = float(b[m].min()), float(f[m].max()); esc = 254 / max(hi - lo, 1); Q = lambda v: np.clip(np.round((v - lo) * esc), 0, 255).astype(np.uint8); prof[y:y + h, x:x + w] = np.stack([np.where(m, Q(f), 0), np.where(m, Q(b), 0), np.clip(np.round(cov * 127), 0, 127) + 128 * (cr & m)], -1); Y, X = round(y * R), round(x * R); cor[Y:Y + t.shape[0], X:X + t.shape[1]] = t[:cor.shape[0] - Y, :cor.shape[1] - X]
        meta[k]['l'][i] = [n, x, y, w, h, int(x0), int(y0), round(lo, 2), round(1 / esc, 5)]
    Image.fromarray(cor).save(os.path.join(saida, 'filmados.webp'), quality=int(os.environ.get('Q', 88)), method=6); Image.fromarray(prof).save(os.path.join(saida, 'filmados_z.webp'), lossless=True, quality=100, method=6)
    json.dump(meta, open(os.path.join(saida, 'filmados.json'), 'w'), separators=(',', ':')); print(cor.shape, prof.shape, [os.path.getsize(os.path.join(saida, a)) // 1024 for a in ('filmados.webp', 'filmados_z.webp', 'filmados.json')], 'KB')

def ver(saida, ids, f=int(os.environ.get('F', 4)), W=1960):
    COR = dict(b2=(90, 90, 255), p2=(60, 170, 170), c=(230, 200, 60), p1=(70, 230, 120), b1=(255, 90, 90)); ims = []
    for k in ids:
        c = corpo(k); ys, xs = np.where(c['M']); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; fundo = np.array([96, 128, 96.]); A = np.where(c['M'][..., None], 255 * (c['C'] / 255) ** .8, fundo); B = np.tile(fundo, (180, 240, 1)); Z = np.zeros((180, 240)) - 99
        for i, n in enumerate(c['ns']): B[c['rot'] == i] = COR[n]
        for n, m, D, fr, b, v in c['camadas']: Z = np.where(v, fr, Z)
        zz = np.where(Z > -98, np.clip((Z + 16) * 6, 0, 255), 30)[..., None].repeat(3, -1); im = np.concatenate([v[y0:y1, x0:x1] for v in (A, B, zz)], 1).astype(np.uint8); ims.append((k, Image.fromarray(im).resize((im.shape[1] * f, im.shape[0] * f), 0)))
    x = y = h = 0; pos = []
    for k, i in ims:
        if x + i.width > W: x = 0; y += h + 4; h = 0
        pos.append((x, y)); x += i.width + 6; h = max(h, i.height)
    S = Image.new('RGB', (W, y + h))
    for (k, i), p in zip(ims, pos): S.paste(i, p); ImageDraw.Draw(S).text((p[0] + 2, p[1] + 2), k, fill=(0, 0, 0))
    S.save(saida); print(saida, S.size)
if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--ver': ver(sys.argv[2], sys.argv[3:])
    else: principal(None, *sys.argv[1:2])
