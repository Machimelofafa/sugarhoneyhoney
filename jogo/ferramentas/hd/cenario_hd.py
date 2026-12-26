"""Cenário em alta definição, só com os pixels do vídeo que estão em referencia/ (não precisa do vídeo).

  fase_visao_geral.png  quadro 121 em tamanho cheio: é a base de tudo
  cenas_*.png           um quadro a cada 0,5 s (240x180). As outras visões gerais e os planos ampliados do mesmo cenário
                        são levados para a geometria (alinhamento.json) e para as cores do quadro 121 e tapam o que os
                        atores, o fogo e o jacaré escondem; também dão os outros quadros do fogo, do jacaré e do alçapão.

Saída: atlas/placa.webp (cenário sem nada que se mexe, água vazada), atlas/pecas.webp e atlas/hd.json.
Uso: python3 cenario_hd.py   (numpy, opencv-python, scipy; ~20 s)
"""
import base64, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2, numpy as np
from scipy.spatial import cKDTree

AQUI = Path(__file__).resolve().parent
JOGO = AQUI.parent.parent
REF = JOGO.parent / 'referencia'
CW, CH = 170, 238                 # células do cenário
HX, HY = 8, 4                     # px da placa por célula
ref8 = cv2.imread(str(REF / 'fase_visao_geral.png'))
ref = ref8.astype(np.float32)     # BGR
VH, VW = ref.shape[:2]
AL = json.loads((AQUI / 'alinhamento.json').read_text())     # quadro -> sx, sy, tx, ty (célula da folha = s * quadro 121 + t)
folhas = [cv2.imread(str(REF / f)) for f in ('cenas_00-40s.png', 'cenas_40-77s.png')]


def quadro(t):                    # '045' = 4,5 s
    n = int(t) // 5
    r, c = divmod(n % 80, 10)
    return folhas[n // 80][14 + 194 * r:194 + 194 * r, 240 * c:240 * c + 240]


def leva(t, interp=cv2.INTER_CUBIC):
    sx, sy, tx, ty = AL[t]
    M = np.float32([[sx, 0, tx], [0, sy, ty]])
    w = cv2.warpAffine(quadro(t), M, (VW, VH), flags=interp | cv2.WARP_INVERSE_MAP)
    v = np.zeros((180, 240), np.uint8); v[3:-3, 3:-3] = 1
    return w, cv2.warpAffine(v, M, (VW, VH), flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP) > 0


# ---------- cor: polinômio de 2º grau por plano, ajuste robusto (os atores não coincidem e saem do ajuste) ----------
def fatores(a):
    b, g, r = np.sqrt(a.reshape(-1, 3).astype(np.float64) / 255).T
    return np.stack([np.ones(len(b)), b, g, r, b * b, g * g, r * r, b * g, b * r, g * r], 1)


def ajusta(ts):
    X, Y = [], []
    b = cv2.GaussianBlur(ref, (0, 0), 2.5)[4::5, 4::5]
    for t in ts:
        w, v = leva(t, cv2.INTER_LINEAR); m = v[4::5, 4::5]
        X.append(cv2.GaussianBlur(w, (0, 0), 2.5)[4::5, 4::5][m]); Y.append(b[m])
    X, Y = np.vstack(X), np.vstack(Y)
    K, T, w = fatores(X), np.sqrt(Y / 255.), np.ones(len(X))
    reg = np.diag([0] + [1.] * 3 + [3.] * 6) * len(X) * 1e-4
    for _ in range(25):
        C = np.linalg.solve((K * w[:, None]).T @ K + reg, (K * w[:, None]).T @ T)
        w = 1 / (1 + (np.abs(K @ C - T).max(1) / .04) ** 2) ** 1.5
    return C


PLANOS = {
    'geral': ['035', '040', '045', '050', '300', '305', '310', '425', '435', '445', '450'],
    'torre': ['500', '565', '570'], 'rampa': ['330', '345'], 'luta': ['160', '210', '200'], 'ceu': ['140', '150', '620'],
}
Q = {}
def plano(ts):
    C = ajusta(ts)
    for t in ts:
        w, _ = leva(t)
        Q[t] = np.clip(np.clip(fatores(w) @ C, 0, 1) ** 2 * 255, 0, 255).reshape(w.shape).astype(np.float32)
with ThreadPoolExecutor(4) as ex: list(ex.map(plano, PLANOS.values()))
Q['040'] = ref                    # é o próprio quadro 121


def caixas(*bs):
    m = np.zeros((VH, VW), np.float32)
    for x0, y0, x1, y1 in bs: m[y0:y1, x0:x1] = 1
    return m


placa = ref.copy()
def poe(img, m, s=2.0):
    global placa
    a = cv2.GaussianBlur(m, (0, 0), s)[..., None]; placa = placa * (1 - a) + img * a


mediana = lambda ts: np.median(np.stack([Q[t] for t in ts]), 0).astype(np.float32)
calor = lambda i: i[..., 2] - i[..., 0]

# ---------- moça e herói: outras visões gerais em que eles estão em outro lugar ----------
ceu = mediana(['300', '305', '310', '425', '435', '445', '450'])
poe(ceu, caixas((232, 58, 342, 290)), 5)
poe(mediana(['300', '305', '310', '445', '450']), caixas((1052, 662, 1246, 972)))

# ---------- fosso: em cada ponto, a mediana dos quadros sem fogo ali ----------
ts = ['040', '035', '045', '050', '445', '450', '300', '305', '310']
st = np.stack([Q[t] for t in ts])
quente = np.stack([cv2.dilate(np.maximum(calor(i), i.max(2) - 62), np.ones((11, 11))) for i in st])
quente[6:, 740:, :875] = 999      # letreiro
quente[:, 928:] = 999             # daqui para baixo é a laje ou o pé do fogo
serve = quente < 12
par = np.where(serve[..., None], st, np.nan)
with np.errstate(all='ignore'):
    import warnings; warnings.simplefilter('ignore'); par = np.nanmedian(par, 0)
falta = np.isnan(par[..., 0]).astype(np.uint8)
buraco = np.zeros((VH, VW), np.uint8); buraco[772:928, 352:1056] = falta[772:928, 352:1056]
par = np.nan_to_num(par).astype(np.uint8)
par = cv2.inpaint(par, buraco, 5, cv2.INPAINT_TELEA).astype(np.float32)
# pé da parede, atrás da laje: repete a fiada de pedras de cima, escurecendo até o chão
pe = par[848:925, 392:1000][::-1]
par[926:1003, 392:1000] = pe * np.linspace(.8, .35, 77)[:, None, None]
par[926:1003, 352:392] = (6, 2, 2)
par[926:1003, 1000:1056] = par[850:927, 1000:1056]
poe(par, caixas((398, 772, 1054, 1002), (354, 926, 398, 1002)), 1.2)
poe(par, caixas((925, 700, 1052, 775)), 1.2)
# o fio de luz da beirada, cortado pelas chamas
for y in range(1000, 1030):
    l = ref[y, 402:950]; placa[y, 402:950] = np.median(l[calor(l) < 12], 0) if (calor(l) < 12).sum() > 40 else (6, 6, 6)

# ---------- cortina e chão do vilão ----------
poe(Q['210'], caixas((494, 418, 676, 488)))
chao = placa.copy()
chao[340:420, 494:656] = np.median(ref[340:420, 470:496], 1)[:, None]                         # moldura da placa (o trilho vem depois)
chao[480:556, 494:676] = cv2.flip(placa[480:556, 312:494], 1)                                 # dobras da cortina
poe(chao, caixas((494, 340, 654, 420), (494, 484, 676, 552)), 2.5)
poe(mediana(['300', '305', '310']), caixas((632, 552, 676, 618)))
chao = placa.copy()
chao[552:618, 494:640] = np.median(ref[552:618, 440:492], 1)[:, None]                         # fileiras retas do piso
poe(chao, caixas((494, 552, 634, 618)), 2)

# ---------- torre: sem a grade e com o alçapão fechado ----------
com_grade = placa.copy()
poe(Q['330'], caixas((737, 0, 868, 262)), 1)
poe(Q['565'], caixas((737, 262, 868, 322)), 1)
placa[0:34, 744:812] = np.median(placa[40:80, 744:812], 0)            # a ponta da grade erguida sai da placa
poe(Q['565'], caixas((800, 252, 1040, 322)), 1)
poe(Q['450'], caixas((800, 318, 1040, 384)), 1.5)

# ---------- esteiras: trilho vazio + um ladrilho com uma seta ----------
amarelo = lambda i: np.clip((np.minimum(i[..., 1], i[..., 2]) - 34 - i[..., 0] * .25) / 40, 0, 1)
FAIXAS = {   # nome: eixo, x0, y0, x1, y1 do trilho; começo e período do ladrilho (px do quadro 121); passo por quadro (fração)
    'bottom': ('x', 368, 706, 876, 756, 490, 107.6, -3 / 13),
    'top': ('x', 900, 170, 1126, 210, 921, 116.0, -4 / 14),
    'sign': ('x', 370, 360, 656, 403, 378, 107.6, 3 / 13),
    'left': ('y', 86, 596, 140, 920, 640, 115.5, -7 / 26),
}
def ladrilho(eixo, x0, y0, x1, y1, ini, per):
    a, b = int(ini), int(round(ini + per))
    t = (ref[y0:y1, a:b] if eixo == 'x' else ref[a:b, x0:x1]).copy()
    ax = 1 if eixo == 'x' else 0          # emenda: as duas pontas do ladrilho terminam na mesma cor de fundo
    n = 10; t = np.moveaxis(t, ax, 0); med = (t[:3].mean(0) + t[-3:].mean(0)) / 2
    for k in range(n):
        w = 1 - k / n; t[k] = t[k] * (1 - w) + med * w; t[-1 - k] = t[-1 - k] * (1 - w) + med * w
    return np.moveaxis(t, 0, ax)

LAD = {k: ladrilho(*v[:7]) for k, v in FAIXAS.items()}
OLIVA = np.median(ref[172:206, 1018:1040].reshape(-1, 3), 0)
# parte inclinada da esteira da direita
TRILHO = np.array([[1126, 172], [1160, 172], [1329, 352], [1299, 384], [1126, 214]], np.int32)
seta = ref[288:360, 1226:1296].copy()
seta_a = amarelo(seta)
ys, xs = np.mgrid[288:360, 1226:1296]
seta_a *= (cv2.GaussianBlur(cv2.fillPoly(np.zeros((VH, VW), np.float32), [TRILHO], 1), (0, 0), 1)[288:360, 1226:1296])
m = cv2.fillPoly(np.zeros((VH, VW), np.float32), [TRILHO], 1)
am = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5))), (0, 0), 1.5)
placa = placa * (1 - am[..., None]) + OLIVA * am[..., None]

# ---------- água: vazada na placa; as faixas de azul sobem por baixo dela (no jogo) ----------
def azul(i): return np.clip((i[..., 0] - np.maximum(i[..., 1] * 1.6, i[..., 2] * 1.5) - 34) / 30, 0, 1)
zona = caixas((786, 398, 1100, 655), (1060, 592, 1392, 945))
agua = azul(placa)
for t in ('050', '035', '445'): agua = np.maximum(agua, azul(Q[t]) * caixas((790, 440, 1100, 600)))
agua = np.maximum(agua, caixas((822, 570, 1092, 632)))
agua = np.where(caixas((880, 480, 1000, 580)) > 0, 1, agua)
agua = np.maximum(agua, caixas((1088, 608, 1150, 640)))
n, rot, est, _ = cv2.connectedComponentsWithStats((agua < .5).astype(np.uint8))          # ciscos soltos no meio da água
for k in range(1, n):
    if est[k, 4] < 260: agua[rot == k] = 1
verde = (placa[..., 1] > placa[..., 2] + 14) & (placa[..., 1] > placa[..., 0] + 4) & (caixas((780, 440, 1150, 640)) > 0)
placa[cv2.dilate(verde.astype(np.uint8), np.ones((5, 5))) > 0] = (8, 6, 6)
agua = cv2.GaussianBlur((agua * zona).astype(np.float32), (0, 0), .8)
AZUL = {'escuro': np.median(ref[695:760, 1260:1380].reshape(-1, 3), 0), 'claro': np.median(ref[775:830, 1260:1380].reshape(-1, 3), 0)}
sem = np.minimum(placa, np.array([40, 40, 40], np.float32)); k = agua[..., None]     # nas bordas, fica só o contorno escuro
placa_cor = np.where(k > .02, np.clip((placa - k * AZUL['claro']) / np.maximum(1 - k, .15), 0, 255), placa)
placa_cor = np.where((k > .02) & (k < .98), np.minimum(placa_cor, placa), placa_cor)

# ---------- corações: painel vazio na placa, o recheio de cada casa como peça ----------
CASAS = {'e': [(351, 428), (434, 510), (522, 596), (606, 674)], 'd': [(896, 974), (980, 1059), (1070, 1144), (1150, 1227)]}
CINZA = np.array([26, 23, 27], np.float32)
fundo_casa = placa_cor.copy()
for l in CASAS.values():
    for x0, x1 in l: fundo_casa[33:108, x0:x1] = CINZA
    a, b = l[0][0], l[-1][1]
    for (_, p), (q, _) in zip(l, l[1:]): fundo_casa[31:110, p:q] = 1
casas_m = cv2.GaussianBlur(sum(caixas((l[0][0], 32, l[-1][1], 109)) for l in CASAS.values()), (0, 0), .8)[..., None]
cheio = placa_cor.copy()
placa_cor = placa_cor * (1 - casas_m) + fundo_casa * casas_m
vaza = (calor(placa_cor) > 9) & (caixas((338, 28, 692, 114), (884, 28, 1234, 114)) > 0)          # vermelho que vazava dos corações
placa_cor[vaza] = (12, 4, 6)

placa_rgba = np.dstack([placa_cor, 255 * (1 - agua)])

# ---------- peças ----------
def hd(img): return cv2.resize(np.clip(img, 0, 255).astype(np.float32), (CW * HX, CH * HY), interpolation=cv2.INTER_AREA)
PECAS = {}
def peca(nome, img, cx, cy, cw, ch):          # recorta em células um quadro inteiro (BGR ou BGRA, px do quadro 121)
    if img.shape[2] == 3: img = np.dstack([img, np.full(img.shape[:2], 255, np.float32)])
    p = img.copy(); p[..., :3] *= p[..., 3:] / 255
    p = hd(p); p[..., :3] /= np.maximum(p[..., 3:] / 255, 1e-3)
    PECAS[nome] = dict(img=p[cy * HY:(cy + ch) * HY, cx * HX:(cx + cw) * HX], x=cx, y=cy, w=cw, h=ch)

# corações
for lado, l in CASAS.items():
    for i, (x0, x1) in enumerate(l):
        c0, c1 = int(np.floor(x0 * CW / VW)), int(np.ceil(x1 * CW / VW))
        a = cv2.GaussianBlur(caixas((x0, 33, x1, 108)), (0, 0), .8) * 255
        peca(f'coracao.{lado}{i}', np.dstack([ref, a]), c0, 7, c1 - c0, 18)

# grade: o que muda entre o quadro com ela embaixo e a torre vazia
dif = np.abs(com_grade - placa).max(2)
ceu_ = np.clip((com_grade[..., 0] - com_grade[..., 2] - 20) / 14, 0, 1)                             # azul = vão da grade
ag = np.clip((cv2.GaussianBlur(dif, (0, 0), .7) - 14) / 14, 0, 1) * (1 - ceu_) * caixas((738, 0, 862, 296))
ag[250:] *= np.clip((com_grade[250:].min(2) - 34) / 20, 0, 1)                                        # sobre o piso, só o ferro
peca('grade', np.dstack([com_grade, cv2.GaussianBlur(ag, (0, 0), .6) * 255]), 88, 0, 17, 68)

# alçapão abrindo e aberto (fechado é a própria placa)
al = caixas((812, 256, 1034, 378))
meio = ref.copy(); meio[:326] = Q['500'][:326]
mm = caixas((845, 256, 1034, 326), (812, 292, 850, 326))
base = placa_cor.copy(); am = cv2.GaussianBlur(mm, (0, 0), 1.5)[..., None]; meio = np.where(np.arange(VH)[:, None, None] < 326, base * (1 - am) + meio * am, meio)
for nome, i in (('abrindo', meio), ('aberto', ref)):
    peca('alcapao.' + nome, np.dstack([i, cv2.GaussianBlur(al, (0, 0), 1.2) * 255]), 97, 56, 29, 31)

# o vão que o raio abre (62,0 s): o teto partido em degraus, com o céu aparecendo até embaixo; o plano corta em y=341, e dali
# para baixo a fenda continua fechando aos poucos
vao = Q['620'].copy(); av = caixas((268, 243, 456, 338))
cx = 326; linha = np.median(vao[322:334], 0)
for y in range(334, 548):
    q = (y - 334) // 9; larg = 1 - .8 * (q * 9) / 214; xc = cx + (0, 3, -2, 4, 0, -4, 2)[q % 7]
    xs = np.arange(286, 372); f = np.clip(cx + (xs - xc) / larg, 0, VW - 1).astype(int)
    vao[y, xs] = linha[f]; av[y, xs] = np.abs(f - cx) < 26
peca('vao', np.dstack([vao, cv2.GaussianBlur(av, (0, 0), 1.6) * 255]), 31, 54, 26, 70)

# laje que corre por cima do fosso (inteira no quadro de 4,5 s, na ponta da esquerda)
LAJE = np.array([[236, 930], [543, 930], [492, 1019], [172, 1019], [172, 996]], np.int32)
la = cv2.GaussianBlur(cv2.fillPoly(np.zeros((VH, VW), np.float32), [LAJE], 1), (0, 0), 1)
laje = Q['045'].copy(); q = np.clip(calor(laje) / 10, 0, 1)[..., None]
laje = laje * (1 - q) + np.array([33, 18, 17], np.float32) * q
peca('laje', np.dstack([laje, la * 255]), 20, 208, 47, 22)

# jacaré: deitado, abrindo a boca, em pé
for nome, t, topo in (('deitado', '050', 540), ('boca', '035', 480), ('pe', '040', 462)):
    i = Q[t]; seco = 1 - azul(i)
    a = seco * caixas((800, topo, 1140, 634))
    a *= cv2.fillPoly(np.zeros((VH, VW), np.float32), [np.array([[796, 634], [796, 596], [838, 462], [926, 462], [1000, 546], [1150, 606], [1150, 634]], np.int32)], 1)
    i = np.where(a[..., None] > .02, np.clip((i - (1 - a[..., None]) * AZUL['escuro']) / np.maximum(a[..., None], .2), 0, 255), i)
    peca('jacare.' + nome, np.dstack([i, a * 255]), 96, 103, 42, 40)

# seta da parte inclinada
s = np.zeros((VH, VW, 4), np.float32); s[288:360, 1226:1296, :3] = seta; s[288:360, 1226:1296, 3] = seta_a * 255
peca('seta', s, 148, 64, 10, 18)

# ladrilhos das esteiras: esticados para um número inteiro de px da placa
ESTEIRAS = {}
for nome, (eixo, x0, y0, x1, y1, ini, per, passo) in FAIXAS.items():
    fx, fy = CW * HX / VW, CH * HY / VH
    r = [round(x0 * fx), round(y0 * fy), round(x1 * fx), round(y1 * fy)]
    P = round(per * (fx if eixo == 'x' else fy))
    tam = (P, r[3] - r[1]) if eixo == 'x' else (r[2] - r[0], P)
    t = cv2.resize(LAD[nome], tam, interpolation=cv2.INTER_AREA)
    PECAS['ladrilho.' + nome] = dict(img=np.dstack([t, np.full(t.shape[:2], 255, np.float32)]), x=0, y=0, w=0, h=0)
    f0 = (ini - (x0 if eixo == 'x' else y0)) * (fx if eixo == 'x' else fy)
    ESTEIRAS[nome] = dict(eixo=eixo, x=r[0], y=r[1], w=r[2] - r[0], h=r[3] - r[1], P=P, passo=passo, fase=round(f0) % P)

# ---------- fogo: 12 passos. Cinco têm o quadro verdadeiro; os outros vêm da animação antiga (31 cores), com a cor de cada
# célula aprendida nos cinco pares (vizinhança 5x5 mais parecida) ----------
A = json.loads((JOGO / 'cenario.json').read_text()); L = A['layers']['fire']
pal = np.array([[int(p[i:i + 2], 16) for i in (5, 3, 1)] for p in A['pal']], np.float32)
velho = [pal[np.frombuffer(base64.b64decode(f), np.uint8).reshape(L['h'], L['w'])] for f in L['frames']]
REAIS = {1: '035', 3: '040', 7: '045', 8: '045', 11: '050'}
def chama(i, fundo=(10, 8, 6)):                 # tira a chama do fundo escuro: cobertura pelo quanto é quente
    a = np.clip((calor(i) - 12) / 34, 0, 1); a[:768] = 0; a[1006:] = 0
    a[:, :382] = 0; a[:, 1052:] = 0
    c = (i - (1 - a[..., None]) * np.array(fundo, np.float32)) / np.maximum(a[..., None], .2)
    return np.dstack([np.clip(c, 0, 255), a * 255])
nucleo = lambda f: calor(f) > 34
def vizinhos(f):
    p = f * np.clip((calor(f) - 10) / 20, 0, 1)[..., None]
    p = cv2.copyMakeBorder(p, 2, 2, 2, 2, cv2.BORDER_CONSTANT)
    v = [p[2 + dy:2 + dy + L['h'], 2 + dx:2 + dx + L['w']] * (1.6 if dx == dy == 0 else 1 / (1 + .5 * (abs(dx) + abs(dy)))) for dy in range(-2, 3) for dx in range(-2, 3)]
    alt = np.repeat(np.linspace(0, 60, L['h'])[:, None], L['w'], 1)[..., None]
    return np.concatenate(v + [alt], 2).reshape(L['h'] * L['w'], -1)
FX, FY = [], []
for k, t in REAIS.items():
    if k == 8: continue
    c = chama(Q[t]); c[..., :3] *= c[..., 3:] / 255
    g = cv2.resize(c, (CW, CH), interpolation=cv2.INTER_AREA)[L['y']:L['y'] + L['h'], L['x']:L['x'] + L['w']].reshape(-1, 4)
    v = vizinhos(velho[k]); perto = np.abs(v[:, :-1]).sum(1) > 0
    FX.append(v[perto]); FY.append(g[perto])
arv = cKDTree(np.vstack(FX)); FY = np.vstack(FY)
for k in range(12):
    if k in REAIS: peca(f'fogo.{k}', chama(Q[REAIS[k]]), L['x'], L['y'], L['w'], L['h']); continue
    v = vizinhos(velho[k]); out = np.zeros((len(v), 4), np.float32); perto = np.abs(v[:, :-1]).sum(1) > 0
    d, n = arv.query(v[perto], k=6); w = 1 / (d + 8) ** 2; out[perto] = (FY[n] * w[..., None]).sum(1) / w.sum(1)[:, None]
    p = out.reshape(L['h'], L['w'], 4); p[(1003 * CH // VH) - L['y']:] = 0; p[:6] = 0; p[:, :2] = 0; p[:, 83:] = 0
    p = cv2.resize(p, (L['w'] * HX, L['h'] * HY), interpolation=cv2.INTER_NEAREST)
    p = cv2.GaussianBlur(p, (0, 0), sigmaX=1.6, sigmaY=1.0)
    p[..., 3] = np.clip((p[..., 3] - 30) * 255 / 170, 0, 255); p[..., :3] = np.clip(p[..., :3] / np.maximum(p[..., 3:] / 255, .25), 0, 255)
    PECAS[f'fogo.{k}'] = dict(img=p, x=L['x'], y=L['y'], w=L['w'], h=L['h'])

# ---------- paleta do que ainda é desenhado por índice: cor medida no quadro 121 ----------
bi = np.frombuffer(base64.b64decode(A['base']), np.uint8).reshape(CH, CW)
g = cv2.resize(ref, (CW, CH), interpolation=cv2.INTER_AREA); parado = np.ones((CH, CW), bool)
for x0, y0, x1, y1 in ((28, 12, 42, 66), (60, 74, 82, 140), (94, 100, 138, 144), (44, 158, 130, 236), (126, 148, 150, 220), (88, 0, 126, 88)): parado[y0:y1, x0:x1] = 0
pal_hd = []
for k, p in enumerate(A['pal']):
    m = (bi == k) & parado
    c = np.median(g[m], 0) if m.sum() > 25 else pal[k]
    if np.abs(c - pal[k]).max() > 45: c = pal[k]
    pal_hd.append('#%02x%02x%02x' % tuple(int(round(v)) for v in c[::-1]))

# ---------- close do painel (quadros 208-258): vazio (7,0 s) sem o letreiro e cada casa cheia (8,5 s), em px da folha ----------
vz = cv2.GaussianBlur(quadro('070'), (0, 0), .01).astype(np.float32); chd = quadro('085').astype(np.float32)
vz[74:112, 96:236] = np.median(np.concatenate([vz[74:112, 12:90], vz[116:122, 12:90]]), (0, 1))
PECAS['painel'] = dict(img=np.dstack([vz, np.full(vz.shape[:2], 255, np.float32)]), x=0, y=0, w=0, h=0)
for k, (x0, x1) in enumerate(((8, 60), (63, 115), (118, 167), (171, 226))):
    p = chd[4:64, x0:x1]; PECAS[f'casa.{k}'] = dict(img=np.dstack([p, np.full(p.shape[:2], 255, np.float32)]), x=x0, y=4, w=x1 - x0, h=60)

# ---------- empacota ----------
ordem = sorted(PECAS, key=lambda n: -PECAS[n]['img'].shape[0]); LARG = 2100; x = y = alt = 0; pos = {}
for n in ordem:
    h, w = PECAS[n]['img'].shape[:2]
    if x + w > LARG: x = 0; y += alt + 2; alt = 0
    pos[n] = (x, y); x += w + 2; alt = max(alt, h)
at = np.zeros((y + alt, LARG, 4), np.float32); meta = {}
for n, (x, y) in pos.items():
    p = PECAS[n]; h, w = p['img'].shape[:2]; at[y:y + h, x:x + w] = p['img']
    meta[n] = dict(sx=x, sy=y, sw=w, sh=h, x=p['x'], y=p['y'], w=p['w'], h=p['h'])
saida = JOGO / 'atlas'
def webp(nome, img, q): cv2.imwrite(str(saida / nome), np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
pl = placa_rgba.copy(); a = pl[..., 3:] / 255; pl[..., :3] *= a; pl = hd(pl); pl[..., :3] /= np.maximum(pl[..., 3:] / 255, 1e-2)
webp('placa.webp', pl, 93); webp('pecas.webp', at, 93)
rgb = lambda c: '#%02x%02x%02x' % tuple(int(round(v)) for v in c[::-1])
(saida / 'hd.json').write_text(json.dumps(dict(
    hx=HX, hy=HY, pecas=meta, esteiras=ESTEIRAS, pal=pal_hd, agua={k: rgb(v) for k, v in AZUL.items()}, vazio=rgb(CINZA),
    trilho=[[round(px * CW / VW, 3), round(py * CH / VH, 3)] for px, py in TRILHO.tolist()],
    seta=dict(dx=round(78 * CW / VW, 3), dy=round(80.5 * CH / VH, 3), passo=-4 / 14)), separators=(',', ':')))
for f in ('placa.webp', 'pecas.webp', 'hd.json'): print(f, (saida / f).stat().st_size)
print('fundo_rgb', at.shape)
