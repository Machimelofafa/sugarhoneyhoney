# planos fechados: quadros-chave (os que serão ampliados) e o movimento de cada quadro até eles
import sys, os, numpy as np, cv2, json
from planos import AQUI,CL,q,pessoa
cv2.setNumThreads(1); ESC=4
def grande(n,i): p=CL[n]; a,_=q(n,i); r=p['P'][1]/p['P'][0]; b=cv2.GaussianBlur(a,(0,0),.8); return cv2.resize(b,(p['nx']*ESC,round(p['ny']*ESC*r)),interpolation=cv2.INTER_CUBIC)
D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); D.setFinestScale(1); D.setVariationalRefinementIterations(8)
def fluxo(a,b):                                                 # para cada ponto de a, onde ele está em b (em pontos do mosaico)
    ga,gb=[cv2.cvtColor(v,cv2.COLOR_RGB2GRAY) for v in (a,b)]; f=D.calc(ga,gb,None); return f
def puxa(b,f): h,w=f.shape[:2]; X,Y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32)); return cv2.remap(b,X+f[...,0],Y+f[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def baixa(v): return cv2.GaussianBlur(v.astype(np.float32),(0,0),ESC*2.2)
def suave(f,M,r=1.):                                              # do caminho medido ponto a ponto, só o que um corpo faz: mexer inteiro (deslizar, girar, crescer) e dobrar de leve; assim o rosto da foto nunca entorta
    h,w=f.shape[:2]; Y,X=np.mgrid[:h,:w].astype(np.float32); m=M[::2,::2]
    if m.sum()<30: return np.zeros_like(f)
    A=np.stack([X[::2,::2][m],Y[::2,::2][m],np.ones(m.sum(),np.float32)],1)/[w,h,1]; v=f[::2,::2][m].astype(np.float64); p=np.ones(len(v))
    for _ in range(12): K=(A*p[:,None]).T@A+np.diag([2e-3*len(v)]*2+[0]); S=np.linalg.solve(K,(A*p[:,None]).T@v); p=1/(1+(np.hypot(*(v-A@S).T)/(1.5*ESC))**2)
    g=(np.dstack([X/w,Y/h,np.ones((h,w))])@S).astype(np.float32); d=(f-g); t=np.hypot(d[...,0],d[...,1]); k=M*1./(1+(t/(3*ESC))**4); e=5*ESC; d=cv2.GaussianBlur(d*k[...,None].astype(np.float32),(0,0),e)/(cv2.GaussianBlur(k.astype(np.float32),(0,0),e)[...,None]+.05); t=np.hypot(d[...,0],d[...,1])/ESC+1e-6; return (g+d*(np.tanh(t/2.5)*2.5/t)[...,None]).astype(np.float32)
def custo(ga,gb,Ma,Mb,f):                                           # o que a foto b, levada até o quadro a, deixa errado: cor e contorno
    b=puxa(gb,f).astype(np.float32); b=b*(baixa(ga)+8)/(baixa(b)+8); e=cv2.GaussianBlur(np.abs(b-ga.astype(np.float32)).mean(-1),(0,0),ESC); mb=puxa(Mb.astype(np.float32),f); x=cv2.GaussianBlur(np.abs(mb-Ma),(0,0),ESC*.7)>.55; return float(np.percentile(e[Ma],85))+70*float(x.sum()/max(Ma.sum(),1)),e
def tabela(n,alcance=99):                                          # quanto custa mostrar o quadro x com a foto do quadro y
    u=[i for i in sorted(set(CL[n]['q'])) if pessoa(n,i).any()]; G={i:grande(n,i) for i in u}; M={i:cv2.resize(pessoa(n,i).astype(np.uint8),G[i].shape[1::-1],interpolation=0)>0 for i in u}; E=np.full((len(u),len(u)),99.)
    for x,i in enumerate(u):
        for y,j in enumerate(u):
            if abs(i-j)<=alcance: E[x,y]=0 if i==j else custo(G[i],G[j],M[i],M[j],suave(fluxo(G[i],G[j]),M[i]))[0]
    return u,E
def chaves(n,lim=13.,tem=(),mais=99):                              # às fotos que já existem, soma a que mais melhora, até todo quadro ter uma que sirva
    u,E=tabela(n) if not isinstance(n,tuple) else n; ch=[u.index(i) for i in tem if i in u]
    if not u: return u,[],E
    while mais>0:
        at=E[:,ch].min(1) if ch else np.full(len(u),99.)
        if (at<lim).all(): break
        g=[(np.maximum(at-lim,0)-np.maximum(np.minimum(at,E[:,y])-lim,0)).sum() for y in range(len(u))]; ch.append(int(np.argmax(g))); mais-=1
    return u,sorted(ch),E
if __name__=='__main__':                                           # python3 planos_move.py [limite] [planos]: quais fotos ainda faltam
    from multiprocessing import Pool
    CH=json.load(open(AQUI+'/chaves.json')); N=[n for n in (sys.argv[2:] or CH) if CH[n]]; lim=float(sys.argv[1]) if len(sys.argv)>1 else 13.
    with Pool(4) as p: T=dict(zip(N,p.map(tabela,N,chunksize=1)))
    for n in N: u,ch,E=chaves(T[n],lim,CH[n]); a=E[:,[u.index(i) for i in CH[n]]].min(1); print(n,len(u),'tem',CH[n],'faltam',[u[k] for k in ch if u[k] not in CH[n]],'pior %.0f médio %.1f'%(a.max(),a.mean()))
