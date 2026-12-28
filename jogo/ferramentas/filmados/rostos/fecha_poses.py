# poses.json (medidas) → rostos.json: tamanho único por ator, posição recalculada para ele, e os quadros sem rosto à vista postos à mão
from poses import *; P=json.load(open(S+'/poses.json')); ESCALA={'hero':8.0,'girl':6.75,'vil':7.75}; r=np.pi/180
MAO={'hero.punch.0':(125,4,-4),'hero.jump.0':(58,-14,-24),'vil.hurt.0':(118,32,-8),'girl.idle.2':(158,3,-2),'girl.cheer.1':(-165,6,14)}
TROCA={'hero.walk.2':(-24,6,-2),'hero.walk.0':(-26,6,-2),'hero.walk.1':(-26,6,3)}
o={}
for k,q in QUADROS.items():
    n=q['quem']; s=ESCALA[n]; X=marcos3(MALHA[n]).astype(float)[33:]; X=X[X[:,2]>.2]; c=X.mean(0)
    if P.get(k):
        y,p,l,e,tx,ty,_=P[k]; y=(y+np.pi)%(2*np.pi)-np.pi; R=rot(y,p,l); m=e*(R@c)[:2]+[tx,ty]
        if k in TROCA: y,p,l=[v*r for v in TROCA[k]]
        t=m-s*(rot(y,p,l)@c)[:2]
    else: y,p,l=[v*r for v in MAO[k]]; C=FJ[k]['c']; t=np.array([C[0],C[1]-1.9])
    o[k]=[round(float(v),3) for v in (*t,y,p,l)]
json.dump(o,open(R0+'/rostos.json','w'),separators=(',',':')); d=np.array([[o[k][0]-FJ[k]['c'][0],o[k][1]-FJ[k]['c'][1]] for k in o]); print(d.mean(0),d.std(0),abs(d).max(0))
