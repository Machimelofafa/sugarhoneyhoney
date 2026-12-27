#!/usr/bin/env python3
# Atores filmados: transforma cada quadro do vídeo num corpo de verdade, com frente, costas e membros soltos, sem mexer em nenhum
# ponto da imagem. Lê os quadros de referencia/cenas_*.png, o recorte de mascaras/ e as juntas de marcas.py; grava a folha de
# cores e a de profundidade em src3d/ (filmados.png, filmados_z.png, filmados.json).
#   python3 filmados.py            tudo          python3 filmados.py --ver saida.png hero.guard.0 ...   confere os recortes
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from marcas import QUADROS
from quadros import quadro
UNID = {'hero': 85, 'vil': 84, 'girl': 77}                      # altura de cada um em pontos do corpo (o palco usa os mesmos)
LUM = np.array([.3, .55, .15])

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
RAIO = {'hero': dict(b=(.045, .036, .032), p=(.068, .052, .044, .036), tronco=(.1, .085), cab=.07), 'vil': dict(b=(.05, .042, .036), p=(.066, .05, .042, .036), tronco=(.115, .085), cab=.07), 'girl': dict(b=(.036, .03, .028), p=(.052, .038, .028, .028), tronco=(.085, .065), cab=.08)}
def partes(q):
    a = q['alt']; R = RAIO[q['quem']]; o = {}; zq = q.get('z', 0)
    for n in ('b2', 'p2', 'p1', 'b1'):
        if not q[n]: continue
        pz = PADRAO[q['vista']][n]; o[n] = ([(p[0] + .5, p[1] + .5, ((p[2] if len(p) > 2 else pz[i]) + zq) * a / 100) for i, p in enumerate(q[n])], [r * a for r in R[n[0]]])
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
    a, quem = q['alt'], q['quem']; R = RAIO[quem]; Y, X = np.mgrid[0:180, 0:240] + .5; P = partes(q); m = materiais(C, quem); pt = lambda p: (p[0] + .5, p[1] + .5, 0.)
    lado = {'perfil': .82, 'frente': 1.08, 'costas': 1.08}[q['vista']]; Cb, N, Q = pt(q['C']), pt(q['N']), pt(q['Q']); T1 = (N[0] + (Q[0] - N[0]) * .22, N[1] + (Q[1] - N[1]) * .22, 0.)
    cab = np.hypot(X - Cb[0], Y - Cb[1]) / (R['cab'] * a); pes = capsulas([Cb, N], [.045 * a, .05 * a], X, Y)[0]; tr = capsulas([T1, Q], [R['tronco'][0] * a * lado, R['tronco'][1] * a * lado], X, Y)[0]; nuc = np.minimum(np.minimum(cab, pes), tr); saia = np.zeros_like(M)
    if q.get('barra'):
        y, x0, x1 = q['barra']; t = np.clip((Y - Q[1] + .06 * a) / max(y - Q[1] + .06 * a, 1), 0, 1); w = R['tronco'][1] * a * .9; esq, dir_ = Q[0] - w + (x0 - Q[0] + w) * t, Q[0] + w + (x1 - Q[0] - w) * t; saia = (Y > Q[1] - .06 * a) & (Y < y + 1.5) & (X > esq - 1) & (X < dir_ + 1); nuc = np.where(saia, np.minimum(nuc, .6), nuc)
    cus = {'c': nuc.copy()}; inf = {}
    for n in P: d, z, t = capsulas(P[n][0], P[n][1], X, Y); inf[n] = (d, z, t); cus[n] = d - (.2 if n in ('b1', 'p1') else 0)
    longe = np.minimum(cab, pes) > 1.25; manga = {n: inf[n][2] < 1.05 for n in ('b1', 'b2') if n in inf}
    for n in cus:
        perna, braco = n[0] == 'p', n[0] == 'b'; c = cus[n]
        if quem == 'hero': c += np.where(m['calca'], 0 if perna else 4, 0) + np.where(m['camisa'], 4 if perna else (np.where(manga[n], .35, 3) if braco else -.2), 0) + np.where(m['pele'], (np.where(inf[n][2] > 1.85, 0, 4) if perna else 0 if braco else np.where(longe, 1.6, 0)), 0)
        elif quem == 'vil': c += np.where(m['calca'] & (Y > min(N[1], Q[1])) & (cab > 1.3), 0 if perna else (2.5 if braco else .8), 0) + np.where(m['pele'], 3 if perna else 0, 0)
        else: c += np.where(m['camisa'], (np.where(inf[n][2] > 1.8, 0, 4) if perna else 4 if braco else -.5), 0) + np.where(m['pele'], 0 if perna or braco else np.where(longe, np.where(saia, 3, .9), 0), 0) + np.where(m['escuro'] & (cab < 1.6), 0 if n == 'c' else 3, 0)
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
                if t[j] >= max(14, .2 * t.max()): continue
                s = r == j + 1; v = rot[nd.binary_dilation(s) & ~s & (rot >= 0)]
                if len(v): rot[s] = np.bincount(v).argmax()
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

def corpo(idq):
    q = QUADROS[idq]; a, quem = q['alt'], q['quem']; C = quadro(q['t']); par = np.zeros((180, 240), bool)
    if idq.startswith('duo'): C, M, par = divide(idq, C)
    else: C, M = contorno(C, recorte(idq, C), q)
    ns, rot, inf, G, P = separa(q, C, M); Y, X = np.mgrid[0:180, 0:240] + .5; vis = {n: rot == i for i, n in enumerate(ns)}; cam = {}
    zq = q.get('z', 0) * a / 100; kt = {'perfil': 1.12, 'frente': .66, 'costas': .66}[q['vista']]
    # até onde cada parte continua por baixo das outras
    for n in ns:
        if n == 'c': ext = (M | par) & (np.minimum(np.minimum(G['cab'], G['pes']), G['tr']) < 1.02) & ~vis['c']; ext |= M & G['saia'] & ~vis['c'] & (Y < (q['barra'][0] if q.get('barra') else 0) - 1) if q.get('barra') else False
        else: ext = (M | par) & (inf[n][0] < .98) & ~vis[n]
        r, k = nd.label(vis[n] | ext); bons = [j for j in range(1, k + 1) if (vis[n] & (r == j)).any()]; cam[n] = np.isin(r, bons) & (vis[n] | ext)
    alt_f, alt_b = {}, {}
    for n in ns:
        m = cam[n]
        if not m.any(): continue
        base = m.copy(); corte = None
        if n == 'c' and q.get('barra'): corte = q['barra'][0]; k = nd.binary_dilation(m & (np.abs(Y - corte) < 8), iterations=1); s = m.copy(); [s.__ior__(np.roll(s, 1, 0) & (Y > corte - 10) & (Y < corte + 14)) for _ in range(16)]; base = s | m      # a saia é aberta embaixo
        if quem == 'hero' and not q['p1'] and n == 'c': yb = np.where(m)[0].max(); s = m.copy(); [s.__ior__(np.roll(s, 1, 0) & (Y > yb - 3) & (Y < yb + 16)) for _ in range(18)]; base = s | m
        h = balao(base, 1.)
        if n == 'c':
            wc = np.clip(1.6 - np.minimum(G['cab'], G['pes'] * 1.3), 0, 1); ws = np.where(G['saia'], np.clip((Y - q['Q'][1]) / (.1 * a), 0, 1), 0) if q.get('barra') else 0; k = kt + (1.2 - kt) * wc; k = k + (.95 - k) * ws; h = h * nd.gaussian_filter(k, .02 * a); z = np.full(m.shape, zq); lim = .16 * a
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
    # e o que ela tapa não pode furar a frente
    VF = np.full(M.shape, np.nan)
    for n in alt_f: VF = np.where(vis[n], fr[n], VF)
    teto = nd.minimum_filter(np.where(np.isnan(VF), 1e9, VF), 3)
    for n in alt_f:
        tap = cam[n] & ~vis[n]; fr[n] = np.where(tap, np.minimum(fr[n], teto - .7), fr[n]); tr[n] = np.minimum(tr[n], fr[n] - .8)
    cam_out = []
    for n in alt_f: D = preenche(C, vis[n], cam[n] & ~vis[n]); cam_out.append((n, cam[n], D, fr[n], tr[n], vis[n]))
    # âncora: o chão embaixo dos pés, no meio do corpo
    ys, xs = np.where(M); pe = [p[3][0] for p in (q['p1'], q['p2']) if p] + [p[2][0] for p in (q['p1'], q['p2']) if p]; ax = q.get('ax', .5 * q['Q'][0] + .5 * float(np.mean(pe)) if pe else q['Q'][0]) + .5; ay = q.get('ay', int(ys.max()) + 1)
    # cabelo: a cor dele e a parte da cabeça que, atrás, é só cabelo
    cr = (G['cab'] < 1.5) & (Y < q['N'][1] - .012 * a) if q['N'][1] > q['C'][1] + .04 * a else G['cab'] < 1.15; L = C @ LUM; fio = M & cr & (L < 90) & (L > 8); cab = np.median(C[fio], 0) if fio.sum() > 8 else np.array([50., 25, 18])
    if idq.startswith('duo'): ax, ay = 180.5, int(np.where(M | par)[0].max()) + 1      # no par, os dois seguem a mesma régua
    return dict(q=q, C=C, M=M, rot=rot, ns=ns, cabelo=cab, atras=cr, camadas=cam_out, ancora=(ax, ay), esc=85 / 106 if idq.startswith('duo') else UNID[quem] / a)

def principal():
    itens, meta = [], {}
    from multiprocessing import Pool
    with Pool(4) as p: prontos = p.map(corpo, QUADROS, chunksize=1)
    for k, c in zip(QUADROS, prontos):
        L = []
        for n, m, D, f, b, v in c['camadas']:
            ys, xs = np.where(m); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1; itens.append((k, len(L), y1 - y0, x1 - x0, D[y0:y1, x0:x1], m[y0:y1, x0:x1], f[y0:y1, x0:x1], b[y0:y1, x0:x1], (c['atras'] & (n == 'c'))[y0:y1, x0:x1])); L.append([n, 0, 0, int(x1 - x0), int(y1 - y0), int(x0), int(y0)])
        q = c['q']; e = c['esc']; J = lambda p: [round((p[0] + .5 - c['ancora'][0]) * e, 1), round((c['ancora'][1] - p[1] - .5) * e, 1)]
        meta[k] = dict(o=q['olha'], a=[round(float(v), 2) for v in c['ancora']], e=round(float(e), 4), q=J(q['Q']), c=J(q['C']), k=[round(float((v / 255) ** 2.2), 4) for v in c['cabelo']], l=L); print(k, [l[0] + ':%dx%d' % (l[3], l[4]) for l in L], flush=True)
    itens.sort(key=lambda i: -i[2]); W = 1024; x = y = h = 0; pos = []
    for i in itens:
        if x + i[3] + 2 > W: x = 0; y += h; h = 0
        pos.append((x + 1, y + 1)); x += i[3] + 2; h = max(h, i[2] + 2)
    H = y + h; cor = np.zeros((H, W, 3), np.uint8); prof = np.zeros((H, W, 3), np.uint8)
    for i, (x, y) in zip(itens, pos):
        k, n, hh, w, D, m, f, b, cr = i; meta[k]['l'][n][1:3] = [int(x), int(y)]; _, (iy, ix) = nd.distance_transform_edt(~np.pad(m, 1), return_indices=True); cor[y - 1:y + hh + 1, x - 1:x + w + 1] = np.clip(np.round(np.pad(D, ((1, 1), (1, 1), (0, 0)))[iy, ix]), 0, 255); q = lambda v: np.clip(np.round(v * 3) + 128, 1, 255).astype(np.uint8); prof[y:y + hh, x:x + w][m] = np.stack([q(f[m]), q(b[m]), np.where(cr[m], 200, 255)], -1)
    d = os.path.join(AQUI, '..', '..', 'src3d'); Image.fromarray(cor).save(os.path.join(d, 'filmados.webp'), lossless=True, quality=100, method=6); Image.fromarray(prof).save(os.path.join(d, 'filmados_z.webp'), lossless=True, quality=100, method=6)
    json.dump(meta, open(os.path.join(d, 'filmados.json'), 'w'), separators=(',', ':')); print(W, H, [os.path.getsize(os.path.join(d, a)) for a in ('filmados.webp', 'filmados_z.webp', 'filmados.json')])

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
    else: principal()
