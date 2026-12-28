# o caminho da câmera no plano dos olhos: quantas linhas do quadro o rosto subiu desde o começo → olhos_pan.json
import sys,os,json; AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI+'/..'); import numpy as np
from planos import q,CL; from scipy import ndimage as nd
U=sorted(set(CL['olhos']['q'])); G={i:nd.zoom(nd.gaussian_filter(q('olhos',i)[0].astype(float).mean(-1),(.6,.6)),(8,2),order=1) for i in U}; s={U[0]:0.}; lim=lambda i:(1,21) if i<=83 else (1,27)   # até o quadro 83 a boca de baixo é sobra de outro instante
for a,b in zip(U,U[1:]):
    A,B=G[a],G[b]; H=A.shape[0]; y0,y1=[int(v*H/28) for v in lim(b)]; best=None
    for d in range(-8,48):                                        # B[y] ~ A[y+d]
        ya,yb=max(y0,-d),min(y1,H-d,y1-d if b<=83 else H-d)
        if yb-ya<H*.25: continue
        e=np.abs(B[ya:yb,8:-8]-A[ya+d:yb+d,8:-8]).mean()+.02*abs(d)*.2
        if best is None or e<best[0]: best=(e,d)
    s[b]=s[a]+best[1]*28/H
print({k:round(v,2) for k,v in s.items()}); json.dump(s,open(AQUI+'/olhos_pan.json','w'))
