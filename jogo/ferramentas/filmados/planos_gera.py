# amplia os quadros-chave dos planos fechados (chaves.json), como gera.py faz com os corpos. Os escolhidos já estão em alta/planos.
#   python3 planos_gera.py pasta [plano:quadro ...]
import sys,os,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
from planos import AQUI,CL,q,pessoa
FIMC=', photo, soft light, sharp focus, detailed skin texture, plain grey background'
M_='woman, 30 years old, pale skin, dark brown bob haircut with bangs, red lipstick, '; H_='man, 30 years old, pale skin, clean-shaven, short dark brown hair, yellow t-shirt, '; V_='hot pink dress with wide shoulder straps and high round neckline, '
def frase(n,i):
    if n=='faixa': return 'extreme close-up of the eyes of a woman, 30 years old, pale smooth skin, grey eyes, thick dark eyebrows, dark bangs, looking at the camera'
    if n=='maos': return M_+('head bowed, dark brown hair covering the face, fingers of both hands together in front of the mouth' if i<17 else V_+('scared, fingers of both hands in front of the mouth and chin' if i<23 else 'laughing, hands clasped under the chin'))
    if n=='impacto': return H_+('back of the head turned to the right' if i<50 else 'head thrown back, eyes closed, lips slightly open, close-up' if i<60 else 'profile turned to the right, eyes closed, close-up')
    if n=='olhos': return 'extreme close-up of the face of a woman, 30 years old, pale smooth skin, '+('grey eyes, thick dark eyebrows, dark bangs, red lipstick' if i<78 else 'nose and red lipstick, lips closed' if i<90 else 'nose and red lipstick, mouth open')
    if n=='tenis': return 'feet of a man jumping in the air, teal green trousers, red and white canvas sneakers, side view, close-up of the feet' if i<111 else 'legs of a man in teal green trousers walking, red and white canvas sneakers, side view, close-up of the feet' if i<=133 else M_+V_+'laughing with open mouth, head tilted, close-up portrait'
    if n=='sorriso': return M_+V_+'laughing with a wide smile, white teeth, eyes almost closed, close-up portrait'
    if n=='olha': return M_+'straight bangs covering the forehead, '+V_+'smiling, looking to the right, one hand on the chest, upper body portrait'
    if n=='agua': return H_+'teal green pants, falling into water, arms raised, side view'
    if n=='aflicao': return M_+V_+('scared, mouth open, both hands on the cheeks, upper body portrait' if i<247 else 'head bowed down, face hidden behind both forearms, only dark hair visible, hands on the head, upper body')
    if n in ('rosto','rosto2'): return H_+('raising one hand in front of the face, ' if n=='rosto' and 326<i<340 else '')+'profile facing left, close-up of the head and neck, serious'
    if n=='surpresa': return M_+V_+('surprised, mouth open, head turned to the right, close-up portrait' if i<375 else 'smiling, close-up portrait' if i<391 else 'laughing, fingers of one hand touching the chin, close-up portrait')
    if n=='beira': return M_+'bare arms, hot pink dress with flared skirt, pink ballet flats, full body, dancing'
    if n=='cabeca': return 'woman, 30 years old, pale skin, dark brown hair, '+V_+('red lipstick, shouting, head tilted back, chin up, mouth open, seen from below, close-up'+(', both bare arms raised, hands behind the head' if i>=475 else '') if i<485 else 'seen from behind, back of the head, both hands holding the hair, elbows up')
    if n=='direcao': return 'back of the head of a woman, dark brown hair, both bare forearms holding the head'
    return 'couple hugging tightly, man with short dark brown hair and yellow t-shirt, woman with dark brown bob haircut and hot pink dress, upper bodies'
def regiao(n,i,mg=2):
    z=pessoa(n,i); h,w=z.shape; r,k=nd.label(z)
    if k>1: t=nd.sum(z,r,range(1,k+1)); z=np.isin(r,[j+1 for j in range(k) if t[j]>.03*t.max()])
    ys,xs=np.where(z); return max(xs.min()-mg,0),max(ys.min()-mg,0),min(xs.max()+1+mg,w),min(ys.max()+1+mg,h)
def tamanho(n,r,alvo=.55e6):
    P=CL[n]['P']; a=(r[2]-r[0])*P[0]/((r[3]-r[1])*P[1]); h=(alvo/a)**.5; return max(320,round(h*a/64)*64),max(320,round(h/64)*64)
def nitida(C,m,r,W,H,g,K=9,pot=7.,peso=.4):                          # cada mancha de cor do mosaico vira uma área de contorno firme, em vez de um borrão
    import cv2; s=np.s_[max(r[1]-3,0):r[3]+3,max(r[0]-3,0):r[2]+3]; oy,ox=s[0].start,s[1].start; c=C[s].astype(np.float32); z=m[s]; lab=cv2.cvtColor(c/255,cv2.COLOR_RGB2LAB); p=lab[z]
    if len(p)<40: return g
    cv2.setRNGSeed(1); _,rot,_=cv2.kmeans(p,min(K,len(p)//10),None,(3,40,.2),4,cv2.KMEANS_PP_CENTERS); L=np.full(z.shape,-1); L[z]=rot[:,0]; _,(iy,ix)=nd.distance_transform_edt(~z,return_indices=True); L=L[iy,ix]; caixa=(r[0]-ox+4,r[1]-oy+4,r[2]-ox+4,r[3]-oy+4); amp=lambda v:np.asarray(Image.fromarray(np.pad(v,4,mode='edge').astype(np.float32)).resize((W,H),Image.BICUBIC,box=caixa)); N=np.zeros((H,W,3)); T=np.zeros((H,W))
    for k in range(L.max()+1):
        u=(L==k).astype(float); q_=np.clip(amp(nd.gaussian_filter(u,.62)),0,1)**pot; w=nd.gaussian_filter(u,1.6)+1e-4; N+=np.stack([amp(nd.gaussian_filter(c[iy,ix][...,j]*u,1.6)/w) for j in range(3)],-1)*q_[...,None]; T+=q_
    return g*(1-peso)+N/np.maximum(T,1e-9)[...,None]*peso
def entrada(n,i,sig=.8,fundo=158):
    C,_=q(n,i); m=pessoa(n,i).astype(float); r=regiao(n,i); W,H=tamanho(n,r); w=nd.gaussian_filter(m,sig); L=np.stack([nd.gaussian_filter(C[...,c]*m,sig)/np.maximum(w,1e-4) for c in range(3)],-1); _,(iy,ix)=nd.distance_transform_edt(m<.5,return_indices=True); L=np.where(m[...,None]>0,L,L[iy,ix])
    amp=lambda v:np.asarray(Image.fromarray(np.pad(v,4,mode='edge').astype(np.float32)).resize((W,H),Image.BICUBIC,box=tuple(x+4 for x in r))); g=np.stack([amp(L[...,c]) for c in range(3)],-1); ps=W/(r[2]-r[0]); al=np.clip((amp(nd.gaussian_filter(m,.9))-.47)*ps*.9+.5,0,1)[...,None]
    g=nitida(C,m>.5,r,W,H,g)
    # clareia o conjunto, para a rede ver um retrato com luz normal; a cor do vídeo volta depois
    k=np.clip(205/max(np.percentile(g[al[...,0]>.9].max(-1),92),1),1,2.2); return Image.fromarray(np.clip(np.clip(g*k,0,255)*al+fundo*(1-al),0,255).astype(np.uint8)),r
def vizinha(n,i,c,pasta,im,r):                                       # começa da foto pronta mais parecida, levada até a pose deste quadro: o mesmo rosto continua no plano inteiro
    import cv2; from planos_move import grande,fluxo,suave,custo,ESC
    m={k:pessoa(n,k) for k in (i,c)}; g={k:grande(n,k) for k in (i,c)}; M={k:cv2.resize(m[k].astype(np.uint8),g[k].shape[1::-1],interpolation=0)>0 for k in m}; f=suave(fluxo(g[i],g[c]),M[i]); _,e=custo(g[i],g[c],M[i],M[c],f); W,H=im.size; rc=json.load(open(f'{pasta}/{n}.{c}.json')); G=np.asarray(Image.open(f'{pasta}/{n}.{c}.png').convert('RGB')).astype(np.float32); h,w=G.shape[:2]; ey=g[i].shape[0]/m[i].shape[0]
    X,Y=np.meshgrid((np.arange(W)+.5)/W*(r[2]-r[0])+r[0],(np.arange(H)+.5)/H*(r[3]-r[1])+r[1]); X,Y=X.astype(np.float32),Y.astype(np.float32); no=lambda v:cv2.remap(v,X*ESC-.5,Y*ey-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); F=no(f); px=(X+F[...,0]/ESC-rc[0])/(rc[2]-rc[0])*w; py=(Y+F[...,1]/ey-rc[1])/(rc[3]-rc[1])*h
    B=cv2.remap(G,px.astype(np.float32),py.astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); dentro=((px>4)&(px<w-4)&(py>4)&(py<h-4)).astype(np.float32); al=cv2.resize(m[i].astype(np.float32),None,fx=1,fy=1); A=cv2.remap(cv2.GaussianBlur(m[c].astype(np.float32),(0,0),.7),(X+F[...,0]/ESC-.5).astype(np.float32),(Y+F[...,1]/ey-.5).astype(np.float32),cv2.INTER_LINEAR); Ai=cv2.remap(cv2.GaussianBlur(al,(0,0),.7),X-.5,Y-.5,cv2.INTER_LINEAR)
    I=np.asarray(im).astype(np.float32); s=2.4*W/(r[2]-r[0]); b=lambda v:cv2.GaussianBlur(v,(0,0),s); p=np.clip(A*Ai*1.6-.5,0,1)*dentro; ga=(b(I*p[...,None])+3)/(b(np.clip(B,0,255)*p[...,None])+3); w_=cv2.GaussianBlur(p*np.clip(1.7-no(e)/16,0,1),(0,0),W/(r[2]-r[0])*.5)[...,None]; return Image.fromarray(np.clip(B*np.clip(ga,.4,2.5)*w_+I*(1-w_),0,255).astype(np.uint8)),float(w_.mean()/max(Ai.mean(),.01))
def faixa(k,arq):
    from planos import ATLAS; o=json.load(open(ATLAS+'/olhos.json')); F=np.asarray(Image.open(ATLAS+'/olhos.png').convert('RGB')); nx,ny=o['nx'],o['ny']; v=F[k*ny:(k+1)*ny,:nx] if F.shape[0]>=5*ny else F[:ny,k*nx:(k+1)*nx]; Image.fromarray(v).save(arq+'.cor.png'); g=np.stack([nd.gaussian_filter(np.pad(v[...,c].astype(float),4,mode='edge'),.8) for c in range(3)],-1); W,H=1088,320
    g=np.stack([np.asarray(Image.fromarray(g[...,c].astype(np.float32)).resize((W,H),Image.BICUBIC,box=(4,4,4+nx,4+ny))) for c in range(3)],-1); return Image.fromarray(np.clip(g*min(1.6,210/np.percentile(g.max(-1),92)),0,255).astype(np.uint8)),(0,0,nx,ny)
if __name__=='__main__':
    import gera; cfg=json.loads(os.environ.get('CFG','{"forca":0.8,"passos":5,"ctl":0.42,"fim":0.4,"grao":24}')); pasta=sys.argv[1]; os.makedirs(pasta,exist_ok=True); g=None
    T=[a.split(':') for a in sys.argv[2:]] or [(n,i) for n,v in json.load(open(AQUI+'/chaves.json')).items() for i in v]
    # a faixa dos olhos do título: a imagem inteira de cada quadro
    if not sys.argv[2:]: T=[('faixa',k) for k in range(5)]+T
    PA=json.load(open(AQUI+'/partida.json')) if os.path.exists(AQUI+'/partida.json') else {}; fundura=lambda k: 0 if k not in PA else 1+fundura(k.split('.')[0]+'.'+str(PA[k])); T=sorted(T,key=lambda t:fundura(f'{t[0]}.{t[1]}'))      # primeiro as fotos de que as outras partem
    for n,i in T:
        arq=f'{pasta}/{n}.{i}'; i=int(i)
        if os.path.exists(arq+'.png'): continue
        g=g or gera.G(); im,r=entrada(n,i) if n!='faixa' else faixa(i,arq); c=dict(cfg); gr=c.pop('grao',0)
        pr=json.load(open(AQUI+'/partida.json')).get(f'{n}.{i}') if os.path.exists(AQUI+'/partida.json') else None; de=im
        if pr: de,cob=vizinha(n,i,pr,pasta,im,r); c.update(json.loads(os.environ.get('CFGV','{"forca":0.7,"passos":6,"ctl":0.45,"fim":0.45}'))); gr*=.6; de.save(arq+'.de.jpg'); print(n,i,'parte de',pr,'%.2f'%cob)
        ini=Image.fromarray(np.clip(np.asarray(de).astype(float)+np.random.default_rng(7).normal(0,1,(im.height,im.width,1))*gr,0,255).astype(np.uint8)); g(ini,frase(n,i)+FIMC,ctlim=im,seed=int(os.environ.get('SEM','7')),**c).save(arq+'.tmp','PNG'); json.dump([int(v) for v in r],open(arq+'.json','w')); os.rename(arq+'.tmp',arq+'.png'); print(n,i,flush=True)
