#!/usr/bin/env python3
# A cabeça de cada ator: uma malha e uma folha de cor por pessoa, as mesmas em todos os quadros. Junta alta/cabecas/<ator>.npz (malha leve,
# em volta de zero, com 2 de altura) e .webp (cor em volta da cabeça) e grava src3d/cabecas.webp e src3d/cabecas.json.
#   python3 cabecas.py [pasta]            (como as malhas e as cores foram feitas: rostos/LEIA-ME.md)
import base64, json, os, sys
import numpy as np
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); DE = os.path.join(AQUI, 'alta', 'cabecas')
ESCALA = {'hero': 8.0, 'girl': 7.3, 'vil': 7.75}               # pontos do corpo por unidade da malha; a mesma conta de rostos.json
TOM = {'hero': 1.15, 'girl': 1.0, 'vil': 1.18}                    # a pele do retrato na claridade da pele do corpo (o cabelo fica como está)
VOLTA = 1.25                                                     # a folha repete um quarto da volta, para a emenda atrás da cabeça não aparecer
def principal(saida=None):
    saida = saida or os.path.join(AQUI, '..', '..', 'src3d'); fs, meta = [], {}
    b = lambda v, t: base64.b64encode(np.ascontiguousarray(np.round(v)).astype(t).tobytes()).decode()
    for k, q in enumerate(ESCALA):
        d = np.load(os.path.join(DE, q + '.npz')); T = np.asarray(Image.open(os.path.join(DE, q + '.webp')).convert('RGB')); H, W = T.shape[:2]; T = T.astype(float); T = T * (1 + (TOM[q] - 1) * np.clip((T @ [.3, .55, .15] - 62) / 45, 0, 1)[..., None]); T = np.where(T > 225, 225 + 30 * (1 - np.exp(-(T - 225) / 30)), T).astype(np.uint8); fs.append(np.concatenate([T, T[:, :round(W * (VOLTA - 1))]], 1))
        n = d['n'] / np.maximum(np.linalg.norm(d['n'], axis=1, keepdims=True), 1e-6); uv = np.stack([np.clip(d['u'][:, 0] / VOLTA, 0, 1), (k + np.clip(d['u'][:, 1], 1 / H, 1 - 1 / H)) / len(ESCALA)], 1)
        meta[q] = dict(p=b(d['v'] * ESCALA[q] * 256, '<i2'), n=b(n * 127, 'i1'), u=b(uv * 65535, '<u2'), i=b(d['f'], '<u2'))
    F = np.concatenate(fs, 0); Image.fromarray(F).save(os.path.join(saida, 'cabecas.webp'), quality=90, method=6); json.dump(meta, open(os.path.join(saida, 'cabecas.json'), 'w'), separators=(',', ':'))
    print(F.shape, [os.path.getsize(os.path.join(saida, a)) // 1024 for a in ('cabecas.webp', 'cabecas.json')], 'KB')
if __name__ == '__main__': principal(*sys.argv[1:2])
