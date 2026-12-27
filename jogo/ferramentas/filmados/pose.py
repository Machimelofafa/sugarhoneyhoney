# esqueleto no formato OpenPose (18 pontos) a partir das juntas de marcas.py
import sys, math, numpy as np
from PIL import Image, ImageDraw
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from marcas import QUADROS
COR=[(255,0,0),(255,85,0),(255,170,0),(255,255,0),(170,255,0),(85,255,0),(0,255,0),(0,255,85),(0,255,170),(0,255,255),(0,170,255),(0,85,255),(0,0,255),(85,0,255),(170,0,255),(255,0,255),(255,0,170),(255,0,85)]
SEG=[(1,2),(1,5),(2,3),(3,4),(5,6),(6,7),(1,8),(8,9),(9,10),(1,11),(11,12),(12,13),(1,0),(0,14),(14,16),(0,15),(15,17)]
CARA={'hero.fall.0':(-80,None),'hero.idle.0':(115,None)}   # por quadro: (giro do rosto em graus: 0 = para a câmera, 90 = perfil, >110 = de costas ; inclinação do rosto em graus)
def pontos(k):
    q=QUADROS[k]; a=q['alt']; o=q['olha']; v=q['vista']; p={}; m=lambda x:(x[0]+.5,x[1]+.5)
    p[1]=m(q['N'])
    # de perfil, o lado da frente é o direito de quem olha para a direita; de frente, a direita do ator é a esquerda da imagem
    f1='d' if o>0 else 'e'
    if v!='perfil':
        x1=q['b1'][0][0] if q['b1'] else q['N'][0]-1; x2=q['b2'][0][0] if q['b2'] else 2*q['N'][0]-x1; f1=('d' if x1<x2 else 'e') if v=='frente' else ('e' if x1<x2 else 'd')
    D=dict(d=(2,3,4),e=(5,6,7)); P=dict(d=(8,9,10),e=(11,12,13)); f2='e' if f1=='d' else 'd'
    for n,l in (('b1',f1),('b2',f2)):
        if q[n]:
            for i,j in zip(D[l],q[n]): p[i]=m(j)
    if v!='perfil' and q['p1'] and q['p2']:
        x1,x2=q['p1'][0][0],q['p2'][0][0]; g=(('d' if x1<x2 else 'e') if v=='frente' else ('e' if x1<x2 else 'd')) if x1!=x2 else f1
    else: g=f1
    for n,l in (('p1',g),('p2','e' if g=='d' else 'd')):
        if q[n]:
            for i,j in zip(P[l],q[n][:3]): p[i]=m(j)
    # rosto
    giro,inc=CARA.get(k,({'perfil':80,'frente':35,'costas':150}[v],None)); r=.062*a; cx,cy=q['C'][0]+.5,q['C'][1]+.5+.012*a
    ex,ey=q['C'][0]-q['N'][0],q['C'][1]-q['N'][1]; n=math.hypot(ex,ey) or 1; cima=(ex/n,ey/n) if inc is None else (math.sin(math.radians(inc)),-math.cos(math.radians(inc)))
    if inc is None: cima=(cima[0]*.5,cima[1]-.5 if cima[1]<0 else cima[1]); n=math.hypot(*cima) or 1; cima=(cima[0]/n,cima[1]/n)
    lado=(-cima[1],cima[0]); t=math.radians(giro)*o       # lado: direita da imagem quando a cabeça está em pé
    def pt(az,h,rr=1.): z=math.cos(t+az); return (cx+(lado[0]*math.sin(t+az)*rr+cima[0]*h)*r, cy+(lado[1]*math.sin(t+az)*rr+cima[1]*h)*r), z
    for i,az,h,rr in ((0,0,-.12,1.05),(14,-.42,.25,.95),(15,.42,.25,.95),(16,-1.5,.05,1.),(17,1.5,.05,1.)):
        q_,z=pt(az,h,rr)
        if z>-.35 if i in (16,17) else z>-.05: p[i]=q_
    return p
def desenha(k,x0,y0,s,W,H,ks=None,ator=None):
    if ator is not None:                                       # distância de cada pixel até o ator, em pontos do vídeo
        from scipy import ndimage as nd
        longe=nd.distance_transform_edt((np.abs(np.asarray(ator).astype(int)-158).max(-1)<6)[::4,::4])*4/s
    im=Image.new('RGB',(W,H)); e=max(3,round(min(W,H)/768*5))
    for k in (ks or [k]):
        p={i:((x-x0)*s,(y-y0)*s) for i,(x,y) in pontos(k).items()}
        if ator is not None:                                   # braço que o vídeo não mostra não se desenha: a rede faria um a mais
            fora=lambda i:i in p and longe[int(np.clip(p[i][1],0,H-1))//4,int(np.clip(p[i][0],0,W-1))//4]>1.2
            for a,b in ((3,4),(6,7)):
                if fora(b) or fora(a): d=[round(float(longe[int(np.clip(p[i][1],0,H-1))//4,int(np.clip(p[i][0],0,W-1))//4]),1) for i in (a,b) if i in p]; tira=max(d)>2.6; print('  braço fora',k,a,b,d,'sai' if tira else 'fica'); [p.pop(i,0) for i in (a,b) if tira]
        for n,(i,j) in enumerate(SEG):
            if i in p and j in p:
                (xa,ya),(xb,yb)=p[i],p[j]; L=math.hypot(xb-xa,yb-ya)/2; an=math.atan2(yb-ya,xb-xa); t=np.linspace(0,2*math.pi,40); pol=[((xa+xb)/2+L*math.cos(u)*math.cos(an)-e*math.sin(u)*math.sin(an),(ya+yb)/2+L*math.cos(u)*math.sin(an)+e*math.sin(u)*math.cos(an)) for u in t]
                ImageDraw.Draw(im).polygon(pol,fill=tuple(int(c*.6) for c in COR[n]))
        for i,(x,y) in p.items(): ImageDraw.Draw(im).ellipse((x-e,y-e,x+e,y+e),fill=COR[i])
    return im
if __name__=='__main__':
    import gera
    ids=[k for k in QUADROS if not k.startswith('duo') or k.endswith('.h')]; cel=[]
    for k in ids:
        i,(a,b,s)=gera.entrada(k); d=desenha(k,a,b,s,*i.size,ks=[k[:-1]+'h',k[:-1]+'g'] if k.startswith('duo') else None); o=Image.blend(i,d,.55); c=Image.new('RGB',(192,192)); o.thumbnail((192,192)); c.paste(o,((192-o.width)//2,0)); ImageDraw.Draw(c).text((2,2),k,fill=(255,255,255)); cel.append(c)
    L=Image.new('RGB',(192*10,192*((len(cel)+9)//10))); [L.paste(c,(n%10*192,n//10*192)) for n,c in enumerate(cel)]; L.save('poses.png'); print(len(cel))
