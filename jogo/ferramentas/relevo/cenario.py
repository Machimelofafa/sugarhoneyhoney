"""Profundidade do cenário da versão 3D: reparte a placa da visão geral em planos e diz a que distância cada um fica.

Nada é redesenhado: a versão 3D projeta a própria placa sobre estes planos. O que se cria aqui é só o que a placa não
mostra, atrás das peças soltas (placas de setas, painéis, postes, canos, escada rolante), copiado da vizinhança.

Saída em jogo/atlas/:
  mapa3d.png   170 × 238, uma célula por pixel: R = plano da frente, G = plano de trás das peças soltas, B = relevo
  fundo3d.webp a placa sem as peças soltas (vazada na água, como a placa)
  pecas_z.png  relevo das peças que se mexem (fogo, jacaré), na disposição de pecas.webp
  planos3d.json a profundidade de cada plano: p = [[linha, z]...] ou z = a + b·x + c·y (células), entre lo e hi; esp = espessura das peças soltas;
               sobre = piso que a peça nunca atravessa
Uso: v/bin/python cenario.py  (mesmo ambiente do relevo.py)
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
from relevo import infla

AT = Path(__file__).resolve().parents[2] / 'atlas'
W, H, HX, HY = 170, 238, 8, 4
placa = np.asarray(Image.open(AT / 'placa.webp').convert('RGBA')).astype(float)
cel = placa.reshape(H, HY, W, HX, 4).mean((1, 3)); R, G, B, AL = [cel[..., i] for i in range(4)]; lum = 0.3 * R + 0.59 * G + 0.11 * B
Y, X = np.mgrid[0:H, 0:W] + 0.5


def poli(*pts):
    s = 8; im = Image.new('L', (W * s, H * s)); ImageDraw.Draw(im).polygon([(x * s, y * s) for x, y in pts], fill=1)
    return np.asarray(im)[s // 2::s, s // 2::s] > 0


def ret(x0, y0, x1, y1): return (X > x0) & (X < x1) & (Y > y0) & (Y < y1)


def chao(*p): return dict(p=[list(q) for q in p])                       # piso: profundidade por linha, em trechos [linha, z]
def plano(a, b, c, lo, hi): return dict(a=a, b=b, c=c, lo=lo, hi=hi)
def parede(z): return dict(p=[[0, z]])
def solta(p, esp): return dict(p, esp=esp)


lilas = (B > 105) & (R > 55) & (B > R + 35) & (Y < 52); escuro = lum < 30
nuvem = lilas | (ni.binary_dilation(lilas, np.ones((7, 5))) & escuro & (Y < 52)); nuvem = ni.binary_closing(nuvem, np.ones((3, 3)))
chaoD = poli((123, 87), (170, 87), (170, 136), (132, 136), (132, 131), (133, 128), (133, 122), (121, 122), (121, 117.5), (124, 115), (123, 112), (121, 111.5), (121, 108), (124.5, 105), (126, 100), (124, 96), (125, 92))
teto = poli((17, 55.5), (131, 55.5), (126, 72), (98, 72), (98, 74), (13, 72), (10.5, 69), (11, 65), (13, 61))
cortina = poli((13, 71), (99, 72), (99, 103), (97, 112), (97, 122), (94, 122), (90, 126.5), (36, 127), (36, 124), (30, 124), (28, 127), (7, 126), (6, 124), (0, 124), (0, 103), (3, 95), (6, 86), (9, 72))
piso = poli((0, 124), (6, 124), (7, 126), (28, 127), (30, 124), (36, 124), (36, 127), (90, 126.5), (90, 122), (96, 122), (97, 125), (91, 146), (28, 146), (19, 162), (0, 162))
escada = poli((28, 146), (19, 159), (19, 172), (24, 172), (24, 181), (29, 181), (29, 190), (33, 190), (33, 198), (38, 198), (38, 206), (42, 206), (42, 238), (48.5, 238), (48.5, 192), (43, 183), (39, 175), (35, 168), (31, 158), (28, 152))
rolante = poli((131, 56), (137.5, 60), (157, 99), (151, 115), (148, 117.5), (145, 116), (125, 77), (125, 71))
setaTopo = poli((106, 34.5), (142, 34.5), (165.5, 78), (157, 93.5), (152.5, 92), (134, 51), (106, 51))
cano1 = poli((148, 188), (170, 188), (170, 195.5), (152, 195.5), (152, 202), (148, 202)); cano2 = poli((141, 201), (170, 201), (170, 206), (146, 206), (146, 222), (141, 222))

# de trás para a frente: nome, onde fica, plano
PLANOS = [
    ('ceu', Y < 89, parede(-14)),
    ('nuvem', nuvem, solta(parede(-12.6), 0.6)),
    ('agua', Y > 87.5, chao((88, -12.6), (146, 1.5), (238, 8.4))),
    ('chaoE', ret(0, 86, 9, 126), chao((86, -12.2), (126, -3.2))),
    ('chaoD', chaoD, chao((87, -12.0), (134, -0.8))),
    ('teto', teto, chao((55.5, -9.4), (72, -3.2))),
    ('cortina', cortina, parede(-3.2)),
    ('piso', piso, chao((125, -3.2), (162, 6.8))),
    ('muroE', ret(0, 162, 43, 238), parede(6.8)),
    ('pedra', poli((26, 146), (129, 146), (129, 238), (43, 238), (43, 195), (26, 160)), parede(2.5)),
    ('escada', escada, plano(-13.56, -0.2279, 0.1457, 2.5, 6.8)),
    ('pier', ret(127, 210, 170, 226.5), chao((210, 6.9), (222, 8.9))),
    ('beirada', ret(47.5, 224.5, 115.2, 238), solta(parede(7.6), 1.1)),
    ('rolante', rolante, dict(solta(plano(38.3, -0.447, 0.1948, -10.5, -3.2), 1.3), sobre='chaoD')),
    ('poste1', ret(83.6, 0, 89, 73), solta(parede(-2.3), 0.45)),
    ('poste2', ret(99, 0, 104, 55.5), solta(parede(-9.2), 0.45)),
    ('painel1', ret(41, 4.5, 83, 27), solta(parede(-10.6), 0.5)),
    ('painel2', ret(106, 4.5, 148.5, 27), solta(parede(-10.6), 0.5)),
    ('setaMeio', ret(42.5, 76.5, 81.5, 94), solta(parede(-2.5), 0.4)),
    ('setaBaixo', ret(42, 155, 107.5, 172.5), solta(parede(3.3), 0.4)),
    ('setaEsq', ret(7.5, 129.5, 18.8, 211), solta(parede(7.4), 0.5)),
    ('setaTopo', setaTopo, solta(parede(-9.6), 0.5)),
    ('cano1', cano1, solta(parede(7.2), 0.4)),
    ('cano2', cano2, solta(parede(9.1), 0.4)),
]
nomes = [n for n, _, _ in PLANOS]; frente = np.zeros((H, W), int); tras = np.zeros((H, W), int)
for i, (n, m, p) in enumerate(PLANOS):
    if 'esp' in p: tras[m & (tras == 0)] = frente[m & (tras == 0)]; frente[m] = i
    else: frente[m] = i; tras[m] = 0
solto = np.isin(frente, [i for i, (_, _, p) in enumerate(PLANOS) if 'esp' in p])
# uma peça solta em cima de outra (painel sobre nuvem): atrás das duas fica o que é firme
firme = np.zeros((H, W), int)
for i, (n, m, p) in enumerate(PLANOS):
    if 'esp' not in p: firme[m] = i
tras = np.where(solto, firme, frente)

# ---------- a placa sem as peças soltas ----------
F = placa.copy(); som = np.kron(solto, np.ones((HY, HX))) > 0; som = ni.binary_dilation(som, np.ones((5, 9))); halo = np.kron(np.isin(frente, [i for i, (n, _, _) in enumerate(PLANOS) if n.startswith('seta')]), np.ones((HY, HX))) > 0; som |= ni.binary_dilation(halo, np.ones((33, 49)));   # as placas acesas mancham o que está em volta
TR = np.kron(tras, np.ones((HY, HX), int)); I = {n: i for i, n in enumerate(nomes)}
yy, xx = np.nonzero(som)
def linha(y, reg):                                          # cor média da linha y dentro do plano, sem as peças
    q = ~som[y] & (TR[y] == reg) & (F[y, :, 3] > 128); q[:16] = q[-24:] = False; return np.median(placa[y][q], 0) if q.sum() > 20 else None
for reg in np.unique(TR[som]):
    m = som & (TR == reg); nm = nomes[reg]
    if nm == 'agua': F[m] = 0; continue
    if nm == 'ceu':                                         # sem nuvem nem painel sobra o azul liso de cada linha
        lil = np.kron(lilas | nuvem, np.ones((HY, HX))) > 0; cor = None
        cores = []
        for y in range(H * HY):
            q = (TR[y] == reg) & ~som[y] & ~lil[y]; q[:20] = q[-28:] = False; cores.append(np.median(placa[y][q], 0) if q.sum() > 30 else [np.nan] * 4)
        cores = np.array(cores); bons = ~np.isnan(cores[:, 0]); cores = np.stack([np.interp(np.arange(len(cores)), np.nonzero(bons)[0], cores[bons, k]) for k in range(4)], 1); cores = ni.gaussian_filter1d(cores, 6, axis=0)
        F[m] = cores[np.nonzero(m)[0]]; continue
    if nm == 'pedra':                                       # pedras de baixo da placa de setas, repetidas para cima; embaixo, o fim do muro
        for y, x in zip(*np.nonzero(m)): yo = y + 26 * HY if y < 178 * HY else 2 * 222 * HY - y; F[y, x] = placa[min(yo, H * HY - 1), x if x > 49 * HX else 98 * HX - x]
        continue
    if nm == 'cortina':                                     # as pregas descem retas: espelha para cima o pano de baixo
        for x in np.unique(np.nonzero(m)[1]):
            ys = np.nonzero(m[:, x])[0]; b = ys[-1] + 3; F[ys, x] = placa[np.minimum(2 * b - ys, 123 * HY), x]
        continue
    for y in np.unique(np.nonzero(m)[0]):                    # chão, muro liso: continua a linha de um lado ao outro
        q = np.nonzero(m[y])[0]
        for gr in np.split(q, np.nonzero(np.diff(q) > 1)[0] + 1):
            a, b = gr[0] - 3, gr[-1] + 3; ok = lambda v: 14 < v < W * HX - 26 and TR[y, v] == reg and not som[y, v] and F[y, v, 3] > 128; ca, cb = ok(a), ok(b)
            med = linha(y, reg); A = placa[y, a] if ca else placa[y, b] if cb else med; Bc = placa[y, b] if cb else A
            if A is None or Bc is None: A = Bc = F[y - 1, gr[0]]
            t = np.linspace(0, 1, len(gr))[:, None]; F[y, gr] = A * (1 - t) + Bc * t
F[..., 3] = np.where(F[..., 3] > 128, 255, 0)

# ---------- relevo dentro de cada plano (0 a 1): pregas da cortina, pedras do muro, nuvens cheias ----------
rel = np.zeros((H, W)); eh = lambda n: (frente == nomes.index(n)); ft = lambda n: (tras == nomes.index(n))
lf = (F[..., :3] @ [0.3, 0.59, 0.11]).reshape(H, HY, W, HX).mean((1, 3))                  # luz da placa já sem as peças
c = ft('cortina'); pano = ni.gaussian_filter(lf * c, (6, 0.9)) / np.maximum(ni.gaussian_filter(c * 1.0, (6, 0.9)), 1e-3); rel[c] = np.clip((pano[c] - 3) / 13, 0, 1) * 0.8
lab, n = ni.label(ft('pedra') & (lf > 11))
for i in range(1, n + 1): q = lab == i; rel = np.maximum(rel, np.where(q, np.clip(infla(q, 0.54) / 4.5, 0, 1) * 0.75, 0))
nv = eh('nuvem'); rel[nv] = np.clip(infla(nv, 0.54) / 7, 0, 1)[nv]

# ---------- relevo do fogo e do jacaré ----------
pc = np.asarray(Image.open(AT / 'pecas.webp').convert('RGBA')).astype(float); hd = json.loads((AT / 'hd.json').read_text()); PZ = np.zeros(pc.shape[:2])
for n, s in hd['pecas'].items():
    if not n.startswith(('fogo.', 'jacare.', 'casa.', 'coracao.')): continue
    q = pc[s['sy']:s['sy'] + s['sh'], s['sx']:s['sx'] + s['sw']][2::4, 2::4]; a = (q[..., 3] > 120) if n[0] in 'fj' else (q[..., 0] > 75) & (q[..., 0] > q[..., 1] * 2.2); z = infla(a); z = np.asarray(Image.fromarray(z.astype(np.float32)).resize((s['sw'], s['sh']), Image.BICUBIC))
    PZ[s['sy']:s['sy'] + s['sh'], s['sx']:s['sx'] + s['sw']] = np.clip(z / 14, 0, 1)

Image.fromarray(np.stack([frente, tras, np.round(rel * 63) * 4], -1).astype(np.uint8)).save(AT / 'mapa3d.png', optimize=True)
Image.fromarray(np.clip(F, 0, 255).astype(np.uint8)).save(AT / 'fundo3d.webp', quality=88, method=6)
Image.fromarray((np.round(PZ * 31) * 8).astype(np.uint8)).resize((PZ.shape[1] // 4, PZ.shape[0] // 4), Image.BOX).save(AT / 'pecas_z.png', optimize=True)
(AT / 'planos3d.json').write_text(json.dumps([dict(n=n, **p) for n, _, p in PLANOS], separators=(',', ':')))
for f in ('mapa3d.png', 'fundo3d.webp', 'pecas_z.png', 'planos3d.json'): print(f, (AT / f).stat().st_size // 1024, 'KB')
