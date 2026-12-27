#!/usr/bin/env python3
# Recorta os atores dos quadros do vídeo com o SAM 2.1 (sam2.1-hiera-large, licença Apache 2.0), usando as juntas de marcas.py como
# dica, e grava mascaras.npz: para cada quadro, 180 x 240 valores (> 0 é ator). Só precisa rodar de novo se marcas.py ganhar
# quadros ou mudar as juntas. Pede Python 3 com numpy, pillow, torch e transformers; sem placa de vídeo leva uns 15 s por quadro.
#   python3 recorta.py                 os quadros que faltam          python3 recorta.py vil.guard duo      refaz os que começam assim
import os, sys
import numpy as np, torch
from PIL import Image
from transformers import Sam2Model, Sam2Processor
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
from marcas import QUADROS
from quadros import quadro
SAIDA = os.path.join(AQUI, 'mascaras.npz'); MODELO = os.environ.get('SAM2', 'facebook/sam2.1-hiera-large')
meio = lambda a, b, f=.5: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)

def dicas(q):                                                    # pontos que com certeza são do ator
    p = [q['C'], q['N'], meio(q['N'], q['Q'])]
    if q['b1']: p += [meio(q['b1'][0], q['b1'][1]), meio(q['b1'][1], q['b1'][2])]
    if q['b2']: p += [meio(q['b2'][1], q['b2'][2], .8)]
    for n in ('p1', 'p2'):
        if q[n]: p += [meio(q[n][1], q[n][2]), q[n][3]] + ([q[n][2], meio(q[n][0], q[n][1])] if n == 'p1' else [])
    return p

def recorta(k, mod, pr):
    q = QUADROS[k]; C = Image.fromarray(quadro(q['t']).astype(np.uint8)); P = [q['C'], q['N'], q['Q']] + [p for l in (q['b1'], q['b2'], q['p1'], q['p2']) if l for p in l]
    r = q['alt'] * .11; X, Y = [p[0] for p in P], [p[1] for p in P]; bx = [max(0, min(X) - r), max(0, min(Y) - r), min(240, max(X) + r), min(180, max(Y) + r * .6)]
    if q.get('barra'): bx[0] = min(bx[0], q['barra'][1] - 2); bx[2] = max(bx[2], q['barra'][2] + 2)
    L = int(max(bx[2] - bx[0], bx[3] - bx[1]) * 1.18); x0, y0 = int((bx[0] + bx[2] - L) / 2), int((bx[1] + bx[3] - L) / 2)
    im = Image.new('RGB', (L, L)); im.paste(C, (-x0, -y0)); im = im.point(lambda v: min(255, int((v / 255) ** .8 * 255))).resize((1024, 1024), Image.BICUBIC); s = 1024 / L
    fora = []                                                    # no par, o corpo do outro não é dele
    for j, u in QUADROS.items():
        if j != k and u['t'] == q['t']: p = u['p2'] or u['p1']; fora += [u['C'], meio(u['N'], u['Q']), meio(p[1], p[2])]
    w = lambda p: [(p[0] + .5 - x0) * s, (p[1] + .5 - y0) * s]; pos = dicas(q)
    i = pr(images=im, input_points=[[[w(p) for p in pos + fora]]], input_labels=[[[1] * len(pos) + [0] * len(fora)]], input_boxes=[[[(bx[0] - x0) * s, (bx[1] - y0) * s, (bx[2] - x0) * s, (bx[3] - y0) * s]]], return_tensors='pt')
    with torch.no_grad():                                        # duas voltas: a segunda parte do resultado da primeira
        e = mod.get_image_embeddings(i['pixel_values']); d = dict(image_embeddings=e, input_points=i['input_points'], input_labels=i['input_labels'], input_boxes=i['input_boxes'], multimask_output=False)
        a = mod(**d); a = mod(**d, input_masks=a.pred_masks[:, 0].float())
    lo = torch.nn.functional.interpolate(a.pred_masks[0].float(), size=(L, L), mode='bilinear', antialias=True)[0, 0].numpy(); F = np.full((180, 240), -20., np.float32)
    ya, xa, yb, xb = max(0, y0), max(0, x0), min(180, y0 + L), min(240, x0 + L); F[ya:yb, xa:xb] = lo[ya - y0:yb - y0, xa - x0:xb - x0]; print(k, round(float(a.iou_scores.flatten()[0]), 3), int((F > 0).sum()), flush=True)
    return np.clip(np.round(F * 8), -127, 127).astype(np.int8)

if __name__ == '__main__':
    M = dict(np.load(SAIDA)) if os.path.exists(SAIDA) else {}; pre = tuple(sys.argv[1:]); ids = [k for k in QUADROS if (k.startswith(pre) if pre else k not in M)]
    if ids:
        mod = Sam2Model.from_pretrained(MODELO).eval(); pr = Sam2Processor.from_pretrained(MODELO)
        for k in ids: M[k] = recorta(k, mod, pr)
        np.savez_compressed(SAIDA, **{k: M[k] for k in QUADROS})
