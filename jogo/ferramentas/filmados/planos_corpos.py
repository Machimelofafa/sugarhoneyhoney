# nos planos abertos (beira e água), que corpo do jogo é o de cada quadro do vídeo e onde ele está
import numpy as np,json,sys,cv2
from scipy import ndimage as nd
from planos import q,CL
import filmados as F
def cam(C,n):                                                    # roupa e pele, em duas camadas
    R=C.astype(int); r,g,b=R[...,0],R[...,1],R[...,2]
    if n=='beira': return np.dstack([(r>140)&(g<70)&(b>40)&(b<r),(r>b*1.1)&(r>85)&(g>r*.45)&(g<r*.92)&~((g>120)&(b<100))]).astype(np.float32)
    return np.dstack([(r>120)&(g>110)&(b<110)&(b<g*.75),(r>b*1.15)&(r>75)&(g>r*.4)&(g<r*.85),(g>r*1.5)&(g>=b*.8)&(g>50)]).astype(np.float32)
def corpos(n):
    ids=[k for k in F.QUADROS if (k.startswith('girl') or (k.startswith('duo') and k[-1]=='g' and int(k[4])<4))] if n=='beira' else [k for k in F.QUADROS if k in ('hero.swim.0','hero.jump.0','hero.jump.1','hero.fall.0','hero.climb.0')]
    o={}
    for k in ids:
        q_=F.QUADROS[k]; C=F.quadro(q_['t']); 
        if k.startswith('duo'): C,M,_=F.divide(k,C)
        else: C,M=F.contorno(C,F.recorte(k,C),q_)
        o[k]=(np.where(M[...,None],C,0),M,q_['alt'])
    return o
