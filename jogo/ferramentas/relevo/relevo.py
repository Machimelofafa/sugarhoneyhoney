"""Relevo dos atores da versão 3D: dá profundidade aos quadros reais do vídeo, sem mudar um pixel deles.

Entrada: atlas.png, closes.png e olhos.png (jogo/atlas/). Saída, na mesma disposição de cada folha:
  atlas_z.png   quanto cada pixel do ator avança em direção à câmera (0 = beirada do corpo)
  closes_z.png  idem para os blocos dos planos fechados (0 = fundo do plano)
  olhos_z.png   idem para a faixa dos olhos
A forma vem de três coisas: a silhueta inflada (equação de Poisson: um membro vira cilindro, a cabeça vira esfera), cada
peça de roupa ou pele inflada por cima dela, e, nos planos em que há um rosto legível, a profundidade medida no rosto.

Uso: python3.12 -m venv v && v/bin/pip install mediapipe==0.10.21 scipy pillow && v/bin/python relevo.py
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ni
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

AT = Path(__file__).resolve().parents[2] / 'atlas'


def infla(m, asp=1.0):
    """altura da silhueta m inflada, em pixels (largura do pixel = 1, altura = asp); disco -> meia esfera"""
    m = np.pad(m, 1); idx = -np.ones(m.shape, int); ys, xs = np.nonzero(m); n = len(ys)
    if not n: return np.zeros((m.shape[0] - 2, m.shape[1] - 2))
    idx[ys, xs] = np.arange(n); ky = 1 / asp ** 2; I, J, V = [np.arange(n)], [np.arange(n)], [np.full(n, 2 + 2 * ky)]
    for dy, dx, k in ((0, 1, 1), (0, -1, 1), (1, 0, ky), (-1, 0, ky)):
        q = idx[ys + dy, xs + dx]; s = q >= 0; I.append(np.nonzero(s)[0]); J.append(q[s]); V.append(np.full(s.sum(), -k))
    u = spsolve(coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(n, n)).tocsc(), np.full(n, 4.0))
    z = np.zeros(m.shape); z[ys, xs] = np.sqrt(np.maximum(u, 0)); return z[1:-1, 1:-1]


def materiais(a):
    """rótulo por pixel: 1 pele, 2 cabelo/escuro, 3 rosa, 4 amarelo, 5 verde-água, 6 calça oliva"""
    r, g, b = [a[..., i].astype(float) for i in range(3)]; mx = np.maximum(np.maximum(r, g), b)
    k = np.ones(r.shape, int); k[mx < 62] = 2
    k[(g - r > 8) & (g > 40)] = 5; k[(r - g > 70) & (b > g + 8) & (b > 50)] = 3; k[(r > 120) & (g > 85) & (b < g * 0.55)] = 4
    return k


def partes(a, m, asp=1.0, minimo=6):
    """soma do inchaço de cada peça de material (braço sobre a camisa, cabeça sobre o pescoço...)"""
    k = ni.median_filter(materiais(a), 3) * m; z = np.zeros(m.shape)
    for c in range(1, 7):
        lab, n = ni.label(k == c)
        for i in range(1, n + 1):
            q = lab == i
            if q.sum() >= minimo: z = np.maximum(z, infla(q, asp))
    return z


def grava(z, escala, nome, niveis=48):
    """0-255 = 0-escala; poucos níveis, para o PNG ficar pequeno"""
    q = np.round(np.clip(z / escala, 0, 1) * (niveis - 1)) * (255 / (niveis - 1))
    Image.fromarray(np.round(q).astype(np.uint8)).save(AT / nome, optimize=True); print(nome, (AT / nome).stat().st_size // 1024, 'KB')


# ---------- atores do jogo ----------
def atores():
    J = json.loads((AT / 'atlas.json').read_text()); a = np.asarray(Image.open(AT / 'atlas.png').convert('RGBA')); Z = np.zeros(a.shape[:2])
    for id, s in J['sprites'].items():
        c = a[s['y']:s['y'] + s['h'], s['x']:s['x'] + s['w']]; m = c[..., 3] > 100
        # o corpo é mais raso que largo; as peças por cima dele separam braço, tronco e cabeça
        z = 0.52 * infla(m) + 0.5 * partes(c[..., :3], m); z = ni.gaussian_filter(z, 0.7) * m
        Z[s['y']:s['y'] + s['h'], s['x']:s['x'] + s['w']] = z
    print('atores: maior avanço', Z.max().round(1), 'px'); grava(Z, 20, 'atlas_z.png')


# ---------- planos fechados ----------
def frente_por_cor(nome, a):
    """máscara do que está na frente nos planos sem retrato (segmentador não serve)"""
    r, g, b = [a[..., i].astype(float) for i in range(3)]; quente = (r > b + 12) & (r > 45)
    if nome == 'agua': return ni.binary_closing(quente | ((g - r > 25) & (g > b - 12) & (g > 50)), iterations=1)
    if nome == 'beira': return quente & ~((r > 120) & (g > 110) & (b < 110))
    if nome == 'tenis':
        fundo = np.zeros(r.shape, bool); q = a.reshape(-1, 3); cs, n = np.unique(q, axis=0, return_counts=True)
        c = cs[np.argmax(n * (np.abs(cs[:, 1].astype(int) - cs[:, 0]) < 200))]; igual = np.abs(a.astype(int) - c).sum(-1) < 40
        lab, k = ni.label(igual); maior = np.argmax(ni.sum(igual, lab, range(1, k + 1))) + 1 if k else 0; fundo = lab == maior
        return ni.binary_opening(~fundo)
    return None


def closes():
    import mediapipe as mp
    seg = mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=0)
    malha = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, min_detection_confidence=0.2)
    C = json.loads((AT / 'closes.json').read_text()); im = Image.open(AT / 'closes.png').convert('RGB'); Z = np.zeros((im.height, im.width)); rostos = 0
    for nome, p in C['planos'].items():
        nx, ny, asp = p['nx'], p['ny'], p['P'][1] / p['P'][0]; qs = sorted(set(p['q'])); quad, masc, face = [], [], []
        for q in qs:
            x, y = C['pos'][q]; c = im.crop((x, y, x + nx, y + ny)); a = np.asarray(c); quad.append(a); fz = None
            m = frente_por_cor(nome, a)
            if m is None:
                g = np.clip(np.asarray(c.resize((640, round(640 * ny * asp / nx)), Image.BICUBIC)).astype(float) * 1.5, 0, 255).astype(np.uint8)
                s = seg.process(g).segmentation_mask; m = np.asarray(Image.fromarray(s).resize((nx, ny), Image.BOX))
                f = malha.process(g).multi_face_landmarks
                if f:
                    L = np.array([[l.x * nx, l.y * ny, -l.z * nx] for l in f[0].landmark]); X, Y = np.round(L[:, 0] - 0.5).astype(int), np.round(L[:, 1] - 0.5).astype(int)
                    ok = (X >= 0) & (Y >= 0) & (X < nx) & (Y < ny); pele = materiais(a) == 1
                    larg, alt = np.ptp(L[:, 0]), np.ptp(L[:, 1]) * asp
                    # um rosto que não cai em cima da pele, ou fino demais, foi lido errado (perfil, braço na frente)
                    if ok.mean() > 0.9 and pele[Y[ok], X[ok]].mean() > 0.55 and larg > 0.55 * alt:
                        from scipy.interpolate import LinearNDInterpolator
                        yy, xx = np.mgrid[0:ny, 0:nx] + 0.5; fz = LinearNDInterpolator(L[:, :2], L[:, 2])(xx, yy); rostos += 1
            masc.append(m.astype(float)); face.append(fz)
        M = np.array(masc)
        if nome not in ('agua', 'beira', 'tenis') and len(M) > 2: M = ni.median_filter(M, size=(3, 1, 1), mode='nearest')      # sem piscar de um quadro para o outro
        for q, a, m, fz in zip(qs, quad, M, face):
            x, y = C['pos'][q]; r, g, b = [a[..., i].astype(float) for i in range(3)]; verm = (r > 95) & (g < 45) & (b < 60); lum = (0.3 * r + 0.59 * g + 0.11 * b)
            m = m > 0.5
            if nome == 'olhos': m[:] = True
            if nome not in ('agua', 'beira', 'tenis', 'olhos'): m &= ~(verm & ~ni.binary_dilation(ni.binary_erosion(m, iterations=3), iterations=4)) if nome != 'impacto' else True
            lab, n = ni.label(m)
            if n: t = ni.sum(m, lab, range(1, n + 1)); m = np.isin(lab, [i + 1 for i in range(n) if t[i] >= 12])
            # a pessoa continua para fora do quadro: a silhueta só cai a zero nas beiradas de dentro
            pad = 14; mb = np.pad(m, ((0, pad), (pad, pad)), mode='edge'); mb = np.pad(mb, ((pad, 0), (0, 0)), mode='edge' if m[0].mean() > 0.25 else 'constant'); corta = lambda z: z[pad:pad + ny, pad:pad + nx]
            teto = nx * 0.2; corpo = np.minimum(corta(infla(mb, asp)), teto)
            if nome == 'olhos':                             # rosto cortado: a testa e as faces curvam, os lábios saltam, narinas e boca aberta afundam
                yy, xx = np.mgrid[0:ny, 0:nx] + 0.5; labio = (r > g * 2.1) & (r > 70); fundo = ni.gaussian_filter((lum < 40) * 1.0, 1)
                corpo = nx * (0.24 - 0.2 * ((xx - nx / 2) / (nx / 2)) ** 2 + 0.05 * np.exp(-((xx - nx / 2) / 5) ** 2)); fz = None
                pecas = 0.9 * np.minimum(infla(ni.binary_closing(labio, iterations=2), asp), 6) - 0.07 * nx * fundo
            else: pecas = np.minimum(partes(a, m, asp, 20), teto)
            z = 0.5 * corpo + 0.4 * pecas
            if fz is not None:
                d = np.isfinite(fz); fz = np.where(d, fz, 0); base = np.percentile(fz[d], 12); w = ni.gaussian_filter((ni.binary_erosion(d, iterations=2)).astype(float), 1.5) * m
                nivel = (z * w).sum() / max(w.sum(), 1e-6); z = z * (1 - w) + w * (nivel * 0.75 + (fz - base) * 0.75)
            z = np.maximum(z + m * (0.05 * nx * (lum - ni.gaussian_filter(lum, 3)) / 255), m * 0.02 * nx) + m * 0.03 * nx         # luz e sombra dão o miúdo: nariz, dedos, mechas
            z = ni.gaussian_filter(z, 0.6) * m
            # o que não é pessoa: corações e a explosão são cartões com relevo na frente do fundo; as nuvens, um pouco
            fr = verm & ~m; z += fr * (0.02 * nx + 0.25 * np.minimum(infla(fr, asp), 0.12 * nx)); z += (~m & ~fr & (b > 95) & (b > g + 15)) * 0.012 * nx
            Z[y:y + ny, x:x + nx] = np.clip(z / nx, 0, 0.25)
    print('planos fechados:', rostos, 'quadros com o rosto medido'); grava(Z, 0.25, 'closes_z.png')


# ---------- faixa dos olhos ----------
def olhos():
    J = json.loads((AT / 'olhos.json').read_text()); a = np.asarray(Image.open(AT / 'olhos.png').convert('L')).astype(float); n, ny, nx = len(J['quadros']), J['ny'], J['nx']; Z = np.zeros(a.shape)
    yy, xx = np.mgrid[0:ny, 0:nx] + 0.5
    for k in range(n):
        l = a[k * ny:(k + 1) * ny]; nariz = 0.75 * np.exp(-((xx - 26) / 6.5) ** 2) * (0.55 + 0.45 * yy / ny); testa = 0.35 * np.exp(-(yy / 2.4) ** 2)
        globo = sum(0.5 * np.exp(-((xx - c) / 7) ** 2 - ((yy - 6) / 3) ** 2) - 0.32 * np.exp(-((xx - c) / 11) ** 2 - ((yy - 6) / 4.5) ** 2) for c in (11, 41.5))
        Z[k * ny:(k + 1) * ny] = np.clip(0.3 + nariz + testa + globo + 0.12 * (l - ni.gaussian_filter(l, 2)) / 128 - 0.25 * ((xx - 26) / 26) ** 4, 0, 1.4)
    grava(Z, 1.4, 'olhos_z.png')


if __name__ == '__main__':
    quais = sys.argv[1:] or ['atores', 'closes', 'olhos']
    for q in quais: {'atores': atores, 'closes': closes, 'olhos': olhos}[q]()
