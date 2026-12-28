# da foto única saem as cinco imagens da faixa do título: olhos no centro, à direita e à esquerda.   olhos_faixas.py foto olhos_faixa.json pasta
import sys,json,numpy as np; from PIL import Image; from scipy import ndimage as nd; from olhos_iris import tinge; from olhos_olhar import move,abertura
foto,marc,out=sys.argv[1:4]; a=np.asarray(Image.open(foto).convert('RGB')).astype(float); O=json.load(open(marc)); e0,e1=(229,342),(670,345); k=605/(e1[0]-e0[0]); a=np.pad(a,((0,0),(80,80),(0,0)),mode='reflect'); Y,X=np.mgrid[:320,:1088].astype(float)
lim=92; ac=1/.62; d=np.clip(lim-Y,0,None); y=np.where(Y<lim,lim-(d+(ac-1)*np.maximum(d-10+10*np.exp(-d/10),0)),Y)      # a sobrancelha mais perto do olho, como a dela no vídeo
sx=(X-(267+872)/2)/k+(e0[0]+e1[0])/2+80; sy=(y-133)/k+343.5; b=np.clip(np.stack([nd.map_coordinates(a[...,c],(sy,sx),order=3,mode='nearest') for c in range(3)],-1),0,255); b=tinge(b,[o['iris'] for o in O],dentro=[abertura(b,o) for o in O]); D=int(sys.argv[4]) if len(sys.argv)>4 else 44
for q,v in enumerate((D,D,0,-D,0)): Image.fromarray(move(b,O,v) if v else b).save(f'{out}/faixa.{q}.png')
