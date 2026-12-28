# a cor da íris da moça (verde-acinzentada, a do retrato): só a cor muda, o desenho fica
import numpy as np
def tinge(im,olhos,cor=(.93,.98,.93),k=.82,dentro=None):
    a=im.astype(float); Y,X=np.mgrid[:a.shape[0],:a.shape[1]]
    for q,(cx,cy,r) in enumerate(olhos):
        R=np.hypot(X-cx,Y-cy)/r; w=np.clip((1.02-R)/.08,0,1)*np.clip((R-.28)/.2,0,1); l=a@np.array([.3,.59,.11]); quente=np.clip((a[...,0]-a[...,2]-6)/40,0,1); w=w*k*quente*(1 if dentro is None else dentro[q]); al=l[...,None]*np.array(cor)*1.06+3; a=a*(1-w[...,None])+al*w[...,None]
    return np.clip(a,0,255).astype(np.uint8)
