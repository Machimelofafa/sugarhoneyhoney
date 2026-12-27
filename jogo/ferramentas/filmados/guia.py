# uma guia melhor para a rede: no lugar da mancha que o vídeo dá, uma cabeça com cabelo e rosto no lado certo, e um calçado definido
import math, numpy as np
from pose import pontos, CARA, QUADROS
from scipy import ndimage as nd
CORES=dict(hero=dict(cabelo=(62,42,34),pele=(226,180,150),pe=(226,216,198)),vil=dict(cabelo=(120,92,66),pele=(226,180,150),pe=(66,46,38)),girl=dict(cabelo=(48,32,30),pele=(230,186,158),pe=(236,60,150)))
def seg(X,Y,a,b): dx,dy=b[0]-a[0],b[1]-a[1]; u=np.clip(((X-a[0])*dx+(Y-a[1])*dy)/max(dx*dx+dy*dy,1e-6),0,1); return np.hypot(X-a[0]-u*dx,Y-a[1]-u*dy),u
def retoca(I,k,a,b,s,fundo=96.,cabeca=True):
    q=QUADROS[k]; H,W=I.shape[:2]; Y,X=np.mgrid[0:H,0:W].astype(np.float32); al=q['alt']; cor=CORES[q['quem']]; T=lambda p:((p[0]+.5-a)*s,(p[1]+.5-b)*s); I=I.astype(np.float32).copy(); g=al*s; moca=q['quem']=='girl'
    # calçado: tira a mancha do pé e põe um pé com tamanho de pé
    for n in ('p2','p1'):
        P=q[n]
        if not P or len(P)<4: continue
        J,Tz,Pt=T(P[1]),T(P[2]),T(P[3]); d,u=seg(X,Y,Tz,Pt); dc,uc=seg(X,Y,J,Tz); r=(.03-.009*u)*g*(.72 if moca else 1); outras=np.full(d.shape,1e9)
        o='p1' if n=='p2' else 'p2'
        if q[o]: outras=np.minimum(outras,seg(X,Y,T(q[o][1]),T(q[o][2]))[0]); outras=np.minimum(outras,seg(X,Y,T(q[o][2]),T(q[o][3]))[0]) if len(q[o])>3 else outras
        fora=(d<.1*g)&(uc>.97)&(d>r)&(outras>.045*g)&(dc>.03*g); w=nd.gaussian_filter(fora.astype(np.float32),.006*g)[...,None]; I=I*(1-w)+fundo*w
        w=np.clip((r-d)/(.004*g)+.5,0,1)[...,None]*np.clip((u*np.hypot(Pt[0]-Tz[0],Pt[1]-Tz[1])-.0*g+dc)/(.02*g),0,1)[...,None]; c=np.array(cor['pe'],np.float32)*(1.04-.3*np.clip((d/np.maximum(r,1)),0,1)[...,None]**2); I=I*(1-w)+c*w
    # braço nu que o vídeo deixou escuro ou manchado volta à cor da pele
    dentro=np.abs(I-fundo).max(-1)>22; dt=seg(X,Y,T(q['N']),T(q['Q']))[0]; heroi=q['quem']=='hero'
    for n in ('b2','b1'):
        if not q[n]: continue
        P=[T(p) for p in q[n]]
        for i in range(len(P)-1):
            d,u=seg(X,Y,P[i],P[i+1]); r_=((.034,.028)[i]-.004*u)*g; w=np.clip((r_-d)/(.007*g)+.5,0,1)*dentro*np.where(dt>.09*g,.92,(.85 if heroi and i else .45) if n=='b1' and q['vista']!='costas' else 0); c=np.array(cor['pele'],np.float32)
            if heroi and i==0:                                  # a manga acaba no meio do braço
                wm=nd.gaussian_filter(np.clip((.042*g-d)/(.008*g)+.5,0,1)*(u<=.62)*dentro*(.7 if n=='b1' or q['vista']!='perfil' else .5)*(1. if q['vista']!='costas' else .6),.004*g)[...,None]; I=I*(1-wm)+np.array((224,164,30),np.float32)*(1.-.2*np.clip(d/(.042*g),0,1)[...,None]**2)*wm; w=w*(u>.62)
            w=nd.gaussian_filter(w,.004*g)[...,None]; c=c*(.98-.24*np.clip(d/r_,0,1)[...,None]**2); I=I*(1-w)+c*w
    if moca:                                                    # os braços e as pernas dela, finos e borrados no vídeo, são redesenhados
        saia=np.zeros_like(dt,bool)
        if q.get('barra'): yb,xa,xb=q['barra']; (xe,yy),(xd,_)=T((xa,yb)),T((xb,yb)); qx,qy=T(q['Q']); u=np.clip((Y-qy+.1*g)/max(yy-qy+.1*g,1),0,1); saia=(Y>qy-.1*g)&(Y<yy)&(X>qx+(xe-qx-.0*g)*u-.07*g*(1-u))&(X<qx+(xd-qx)*u+.07*g*(1-u))
        tronco=(dt<.085*g)|saia; ossos={n:[T(p) for p in q[n]] for n in ('p2','p1','b2','b1') if q[n]}; D={n:np.minimum.reduce([seg(X,Y,P[i],P[i+1])[0] for i in range(len(P)-1)]) for n,P in ossos.items()}
        perto=np.minimum.reduce([D[n] for n in D] or [np.full(dt.shape,1e9)]); w=nd.gaussian_filter(((perto<.085*g)&~tronco).astype(np.float32),.004*g)[...,None]; I=I*(1-w)+fundo*w
        uu=seg(X,Y,T(q['N']),T(q['Q']))[1]; falta=((dt<.1*g)|saia)&(uu>(-.02 if k=='duo.3.g' else .12))&(I[...,0]-I[...,1]<130)&(np.abs(I-fundo).max(-1)>22); w=nd.gaussian_filter(nd.binary_dilation(falta,iterations=3).astype(np.float32),.006*g)[...,None]; I=I*(1-w)+np.array((214,8,108),np.float32)*w      # o vestido é inteiro
        for n,P in ossos.items():
            perna=n[0]=='p'; raio=(.043,.03,.018) if perna else (.026,.022,.018); atras=(n[1]=='2') or q['vista']=='costas'
            for i in range(len(P)-(2 if perna else 1)):
                d,u=seg(X,Y,P[i],P[i+1]); r_=(raio[i]+(raio[i+1]-raio[i])*u)*g+(.006*g*(u>.9) if not perna and i==1 else 0); w=np.clip((r_-d)/(.005*g)+.5,0,1)*((~tronco) if perna or atras else 1.); c=np.array(cor['pele'],np.float32)*((.86 if atras else 1.)-.22*np.clip(d/r_,0,1)[...,None]**2); I=I*(1-w[...,None])+c*w[...,None]
            if perna:
                d,u=seg(X,Y,P[2],P[3]); r=(.026-.008*u)*g; w=np.clip((r-d)/(.004*g)+.5,0,1)[...,None]; I=I*(1-w)+np.array(cor['pe'],np.float32)*(1.04-.3*np.clip(d/np.maximum(r,1),0,1)[...,None]**2)*w
    if not cabeca: return I
    giro,inc=CARA.get(k,({'perfil':80,'frente':35,'costas':150}[q['vista']],None)); t=math.radians(giro)*q['olha']; ex,ey=q['C'][0]-q['N'][0],q['C'][1]-q['N'][1]; n=math.hypot(ex,ey) or 1; cima=(ex/n,ey/n) if inc is None else (math.sin(math.radians(inc)),-math.cos(math.radians(inc)))
    if inc is None: cima=(cima[0]*.5,cima[1]-.5 if cima[1]<0 else cima[1]); n=math.hypot(*cima); cima=(cima[0]/n,cima[1]/n)
    lado=(-cima[1],cima[0]); cx,cy=T(q['C']); cy+=(.012 if moca else .006)*g; R=.072*g*(.93 if moca else 1); L=R*(.72+.12*abs(math.sin(t)))*(1.14 if moca else 1); dx,dy=X-cx,Y-cy; u=(dx*lado[0]+dy*lado[1])/L; v=(dx*cima[0]+dy*cima[1])/R
    queixo=1+.22*np.clip(-v-.2,0,1); uu=u*queixo; r2=uu*uu+v*v; z=np.sqrt(np.clip(1-r2,0,1)); fr=uu*math.sin(t)+z*math.cos(t)
    # tira o que sobrava da mancha em volta da cabeça, menos braços e ombros
    br=np.full(X.shape,1e9)
    for n in ('b1','b2'):
        if q[n]:
            for i in range(len(q[n])-1): br=np.minimum(br,seg(X,Y,T(q[n][i]),T(q[n][i+1]))[0])
    ombro=seg(X,Y,T(q['N']),T(q['Q']))[0]; fora=(v>-.62)&(np.hypot(dx,dy)<2.3*R)&(br>.05*g)&(np.abs(v)<2); w=nd.gaussian_filter(fora.astype(np.float32),.008*g)[...,None]; I=I*(1-w)+fundo*w
    # pescoço
    d,_=seg(X,Y,(cx-cima[0]*R*.5,cy-cima[1]*R*.5),T((q['N'][0]+(q['C'][0]-q['N'][0])*.18,q['N'][1]+(q['C'][1]-q['N'][1])*.18))); w=np.clip((.036*g*(.8 if moca else .88)-d)/(.006*g)+.5,0,1)*(v<-.3); w=w[...,None]; I=I*(1-w)+np.array(cor['pele'],np.float32)*.86*w
    if moca: cab=(v>.34)|((fr<.42)&(v>-.98))|((v>.16)&(fr>.3))
    elif q['quem']=='vil': cab=(v>.52)|((fr<.05)&(v>.12))|((fr<-.3)&(v>-.35))
    else: cab=(v>.44)|((fr<.2)&(v>.05))|((fr<-.2)&(v>-.45))
    cab=nd.gaussian_filter(cab.astype(np.float32),.004*g)[...,None]; c=np.array(cor['pele'],np.float32)*(1-cab)+np.array(cor['cabelo'],np.float32)*cab; c=c*(.72+.3*z[...,None])
    for az in (-.42,.42):                                      # olhos e boca, só a sombra
        zz=math.cos(t+az)
        if zz>.05: px,py=math.sin(t+az)*.93,.1; w=np.exp(-(((u-px)/(.13*max(zz,.35)))**2+((v-py)/.075)**2))[...,None]*.55; c=c*(1-w)+np.array((58,40,36.))*w
    if math.cos(t)>-.2: px=math.sin(t)*.86; w=np.exp(-(((u-px)/.2)**2+((v+.48)/.05)**2))[...,None]*.35; c=c*(1-w)+np.array((150,80,74.))*w
    w=np.clip((1-np.sqrt(r2))*R/(.006*g)+.5,0,1)[...,None]
    tapa=np.clip((br-.03*g)/(.01*g),0,1)[...,None]              # a mão na frente do rosto continua na frente
    w=w*np.maximum(tapa,0 if q['vista']!='costas' else 1); I=I*(1-w)+c*w; return I

def completa(k,a,b,s,H,W):                                     # o que o outro tapa no abraço: o corpo segundo o esqueleto, para pôr por baixo
    q=QUADROS[k]; Y,X=np.mgrid[0:H,0:W].astype(np.float32); g=q['alt']*s; cor=CORES[q['quem']]; T=lambda p:((p[0]+.5-a)*s,(p[1]+.5-b)*s); moca=q['quem']=='girl'; I=np.zeros((H,W,3),np.float32); A=np.zeros((H,W),np.float32)
    def poe(d,r,c): nonlocal I,A; w=np.clip((r-d)/(.006*g)+.5,0,1); I=I*(1-w[...,None])+np.array(c,np.float32)*(1-.25*np.clip(d/np.maximum(r,1e-3),0,1)[...,None]**2)*w[...,None]; A=np.maximum(A,w)
    pano,calca=((214,8,108),None) if moca else ((222,160,26),(0,112,108))
    def membro(n):
        P=[T(p) for p in q[n]] if q[n] else []
        for i in range(len(P)-(2 if n[0]=='p' else 1)):
            d,u=seg(X,Y,P[i],P[i+1])
            if n[0]=='p' and moca: continue
            r=((.066,.05,.04)[i]+((.066,.05,.04)[i+1]-(.066,.05,.04)[i])*u)*g if n[0]=='p' else ((.036,.03,.026)[i]*g+(.008*g if i==0 and not moca else 0)); poe(d,r,calca if n[0]=='p' else (pano if i==0 and not moca else cor['pele']))
    membro('p2'); membro('b2'); d,u=seg(X,Y,T((q['N'][0],q['N'][1]+.04*q['alt'])),T(q['Q'])); poe(d,((.07-.012*u+.012*np.sin(np.pi*np.clip(u*1.6,0,1))) if moca else (.092-.012*u))*g,pano)
    if not moca: qx,qy=T(q['Q']); d=np.where(Y>qy-.035*g,np.hypot(X-qx,(Y-qy)*.8),1e9); poe(d,.084*g,calca)
    membro('p1')
    if q.get('barra'):
        yb,xa,xb=q['barra']; (xe,yy),(xd,_)=T((xa,yb)),T((xb,yb)); qx,qy=T(q['Q']); u=np.clip((Y-qy+.06*g)/max(yy-qy+.06*g,1),0,1); m=nd.gaussian_filter(((Y>qy-.06*g)&(Y<yy)&(X>qx-.075*g*(1-u)+(xe-qx)*u)&(X<qx+.075*g*(1-u)+(xd-qx)*u)).astype(np.float32),.005*g); I=I*(1-m[...,None])+np.array(pano,np.float32)*m[...,None]; A=np.maximum(A,m)
    membro('b1'); return I,A
