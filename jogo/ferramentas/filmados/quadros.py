# Os quadros do vídeo que estão no repositório: referencia/cenas_*.png (um a cada meio segundo, 240 x 180 pontos) e, por nome, os
# poucos do atlas que guardaram o cenário em volta do ator.
import json, os
import numpy as np
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); RAIZ = os.path.join(AQUI, '..', '..', '..')

def quadro(t):
    if isinstance(t, str):
        d = os.path.join(RAIZ, 'jogo', 'atlas'); s = json.load(open(os.path.join(d, 'atlas.json')))['sprites'][t]; a = np.pad(np.asarray(Image.open(os.path.join(d, 'atlas.png')).convert('RGBA'))[..., :3], ((1, 1), (1, 1), (0, 0)))
        a = a[s['y']:s['y'] + s['h'] + 2, s['x']:s['x'] + s['w'] + 2]; q = np.zeros((180, 240, 3), np.float32); q[:a.shape[0], :a.shape[1]] = a; return q
    arq, i = ('cenas_00-40s.png', t) if t < 80 else ('cenas_40-77s.png', t - 80)
    im = Image.open(os.path.join(RAIZ, 'referencia', arq)).convert('RGB'); n = im.width // 240
    return np.asarray(im.crop((i % n * 240, i // n * 194 + 14, i % n * 240 + 240, i // n * 194 + 194))).astype(np.float32)
