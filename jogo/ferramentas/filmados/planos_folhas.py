# junta as chaves dos planos fechados nas folhas do jogo: cor, recorte, movimento e índice (planos0.webp, planos0_rec.webp..., planos_mov.webp, planos.json)
#   python3 planos_folhas.py [pasta de saída]       lê alta/planos e grava em src3d/
import sys,os,json,numpy as np,cv2
from PIL import Image
from scipy import ndimage as nd
from planos import AQUI,CL,q,pessoa
from planos_move import grande,fluxo,suave,custo,ESC
cv2.setNumThreads(1); lin=lambda v:(v/255.)**2.2
def inteira(A):                                                  # tira do recorte os riscos e furinhos por dentro da pessoa (os vãos de verdade ficam)
    B=nd.binary_closing(np.pad(A>.35,8,mode='edge'),iterations=4)[8:-8,8:-8]; l,k=nd.label(~B); t=nd.sum(~B,l,range(1,k+1)) if k else [0]; B|=np.isin(l,[j+1 for j in range(k) if t[j]<A.size*.0012]); return np.maximum(A,nd.gaussian_filter(nd.binary_erosion(B,iterations=3,border_value=1).astype(float),1.2))
def tom(k,pasta):                                                # a chave ampliada, com a cor do quadro do vídeo em manchas largas e a cor da pessoa continuada para fora dela
    n,i=k.split('.'); r=json.load(open(f'{pasta}/{k}.json')); G=np.asarray(Image.open(f'{pasta}/{k}.webp').convert('RGB')).astype(float); A=np.asarray(Image.open(f'{pasta}/{k}.rec.webp').convert('L')).astype(float)/255; A=inteira(A); H,W=A.shape; C,_=q(n,int(i)); z=pessoa(n,int(i)); s=np.s_[r[1]:r[3],r[0]:r[2]]; h,w=r[3]-r[1],r[2]-r[0]; K=4; rw,rh=w*K,h*K
    red=lambda v:np.asarray(Image.fromarray(v.astype(np.float32)).resize((rw,rh),Image.BOX)); g=np.stack([red(lin(G[...,c])*A) for c in range(3)],-1); ga=red(A); v=np.repeat(np.repeat(lin(C[s].astype(float)),K,0),K,1); va=np.repeat(np.repeat(z[s].astype(float),K,0),K,1); va=va*(ga>.3)
    e=2.2*K; bl=lambda u,p:nd.gaussian_filter(u*p[...,None],(e,e,0))/(nd.gaussian_filter(p,e)[...,None]+1e-3); gan=np.clip((bl(v,va)+.004)/(bl(g/np.maximum(ga,1e-3)[...,None],va)+.004),.2,3.5); fora=nd.gaussian_filter(va,e)<.03; _,(iy,ix)=nd.distance_transform_edt(fora,return_indices=True); gan=gan[iy,ix]
    gan=np.stack([np.asarray(Image.fromarray(gan[...,c].astype(np.float32)).resize((W,H),Image.BICUBIC)) for c in range(3)],-1); R=np.clip(lin(G)*gan,0,1)**(1/2.2)*255; firme=nd.binary_erosion(A>.95,iterations=2,border_value=1)
    if firme.any() and not firme.all(): _,(iy,ix)=nd.distance_transform_edt(~firme,return_indices=True); E=R[iy,ix]; R=np.where(firme[...,None],R,nd.gaussian_filter(E,(1.5,1.5,0)))
    yb=int(np.where(z.any(1))[0].max())+1                       # embaixo, a foto acaba onde a pessoa acaba no quadro
    if n!='tenis' and r[3]>yb: c=round(H*(yb-r[1])/(r[3]-r[1])); R,A,r=R[:c],A[:c],[r[0],r[1],r[2],yb]
    return R.astype(np.uint8),(A*255).astype(np.uint8),r
def movimentos(n,ch,pasta):                                      # para cada quadro: a foto que melhor serve e o caminho até ela
    u=sorted(set(CL[n]['q'])); G={}; saida={}; g=lambda i:G.setdefault(i,grande(n,i)); tam=lambda i:cv2.resize(pessoa(n,i).astype(np.uint8),g(i).shape[1::-1],interpolation=0)>0
    for i in u:
        z=pessoa(n,i); h,w=z.shape
        if not z.any() or not ch: continue
        M=tam(i); L=[]
        for c in sorted(ch,key=lambda c:abs(c-i))[:4]:
            if c==i or n=='casal' and i>c: L.append((0.,c,np.zeros(g(i).shape[:2]+(2,),np.float32))); break      # no abraço, só o coração se mexe
            f=suave(fluxo(g(i),g(c)),M); L.append((custo(g(i),g(c),M,tam(c),f)[0]+.25*abs(c-i),c,f))
        v=min(L,key=lambda v:v[0]); mw,mh=(w+1)//2,(h+1)//2; f=cv2.resize(v[2],(mw,mh),interpolation=cv2.INTER_AREA); f=np.dstack([f[...,0]/ESC,f[...,1]/(ESC*CL[n]['P'][1]/CL[n]['P'][0])]); k=np.abs(f[z[::2,::2][:mh,:mw]]).max()
        if k>15.9: print('longe demais',n,i,v[1],round(float(k),1))
        saida[i]=[(v[1],np.dstack([np.clip(np.round(f*8+128),0,255),np.zeros((mh,mw))]).astype(np.uint8))]; print(n,i,'←',v[1],'%.0f'%v[0])
    return saida
def prateleiras(tam,W,H=1e9):                                   # em prateleiras, da mais alta à mais baixa; passou de H, continua na folha seguinte
    x=y=alt=f=0; pos={}
    for i in sorted(range(len(tam)),key=lambda i:-tam[i][1]):
        w,h=tam[i]
        if x+w>W: x=0; y+=alt; alt=0
        if y+h>H: f+=1; x=y=alt=0
        pos[i]=(x,y,f); x+=w; alt=max(alt,h)
    return [pos[i] for i in range(len(tam))],y+alt
def olhos(pasta):                                                # a faixa dos olhos: cinco quadros, um por imagem
    L=[]
    for k in range(5): L.append((Image.open(f'{pasta}/faixa.{k}.webp').convert('RGB'),Image.open(f'{pasta}/faixa.{k}.cor.webp').convert('RGB')))
    # cor do vídeo em manchas largas, a mesma correção para as cinco: a íris não muda de cor quando o olhar anda
    g=[lin(np.asarray(G).astype(float)) for G,_ in L]; W,H=L[0][0].size; e=2.2*W/L[0][1].width; b=lambda u:nd.gaussian_filter(np.mean(u,0),(e,e,0)); k=np.clip((b([lin(np.asarray(V.resize((W,H),0)).astype(float)) for _,V in L])+.004)/(b(g)+.004),.2,3.5); out=[(np.clip(u*k,0,1)**(1/2.2)*255).astype(np.uint8) for u in g]
    return out
def desce(pasta,larg=528):                                      # os olhos e a boca da moça: no vídeo a câmera desce por um rosto só; aqui, uma janela que desce por uma foto só
    j=json.load(open(f'{pasta}/olhos.json')); W=round(larg*j['larg']/j['janela']); F=[]
    for a in j['fotos']:                                         # a cor média da pele do vídeo; a mesma para as três bocas
        v=np.asarray(Image.open(f'{pasta}/{a}.webp').convert('RGB').resize((W,round(W*j['alt']/j['larg'])),Image.LANCZOS)).astype(float); F.append(np.clip(lin(v)*np.array(j['tom']),0,1)**(1/2.2)*255)
    return [f.astype(np.uint8) for f in F],{i:(b,round(x*W/j['larg']),round(y*W/j['larg'])) for i,(b,x,y) in j['quadros'].items()}
def principal(pasta,saida,LARG=4096):
    CH=json.load(open(AQUI+'/chaves.json')); ds=desce(pasta) if os.path.exists(f'{pasta}/olhos.json') else None; CH={n:[i for i in v if os.path.exists(f'{pasta}/{n}.{i}.rec.webp')] for n,v in CH.items()}; T=[f'{n}.{i}' for n,v in CH.items() for i in v]; from multiprocessing import Pool
    with Pool(int(os.environ.get('TH','4'))) as p: im=p.starmap(tom,[(k,pasta) for k in T]); mov=p.starmap(movimentos,[(n,v,pasta) for n,v in CH.items()])
    lim=[(k,)+r for k,r in zip(T,im)]; tem_olhos=os.path.exists(f'{pasta}/faixa.0.webp'); ol=olhos(pasta) if tem_olhos else []
    # no tamanho em que aparecem: 12 pixels por ponto do quadro (as figuras pequenas, 16)
    P=[]
    for k,c,a,r in lim:
        n=k.split('.')[0]; f=16 if n in('agua','beira') else 11; w=min(c.shape[1],(r[2]-r[0])*f); h=round(c.shape[0]*w/c.shape[1]); P.append((k,np.asarray(Image.fromarray(c).resize((w,h),Image.LANCZOS)),np.asarray(Image.fromarray(a).resize((w,h),Image.BOX)),r))
    todos=[(p[1],p[2]) for p in P]+[(o,np.full(o.shape[:2],255,np.uint8)) for o in ol+(ds[0] if ds else [])]; pos,H=prateleiras([(c.shape[1]+4,c.shape[0]+4) for c,_ in todos],LARG,LARG); nf=max(p[2] for p in pos)+1; alt=[max(y+a.shape[0]+4 for (_,a),(x,y,f) in zip(todos,pos) if f==n) for n in range(nf)]; alt=[v+v%2 for v in alt]; F=[np.zeros((v,LARG,3),np.uint8) for v in alt]; R=[np.zeros((v,LARG),np.uint8) for v in alt]
    for (c,a),(x,y,f) in zip(todos,pos): h,w=a.shape; F[f][y:y+h+4,x:x+w+4]=np.pad(c,((2,2),(2,2),(0,0)),mode='edge'); R[f][y:y+h+4,x:x+w+4]=np.pad(a,2,mode='edge')
    K={}; O=[]; desceu=[]
    for m,((c,a),(x,y,f)) in enumerate(zip(todos,pos)):
        v=[x+2,y+2,a.shape[1],a.shape[0]]
        if m<len(P): n,i=P[m][0].split('.'); r=P[m][3]; K[i]=v+[r[0],r[1],r[2]-r[0],r[3]-r[1],f]
        elif m<len(P)+len(ol): O.append(v+[0,0,52,11,f])
        else: desceu.append((v,f))
    for i,(b,wx,wy) in (ds[1] if ds else {}).items(): v,f=desceu[b]; K[i]=[v[0]+wx,v[1]+wy,528,448,2,0,48,28,f]
    L=[(i,c,a) for s in mov for i,o in s.items() for c,a in o]+([(-1,0,np.full((14,26,3),(128,128,0),np.uint8))] if ds else []); pm,hm=prateleiras([a.shape[1::-1] for _,_,a in L],1024); hm=max(hm,1); M=np.zeros((hm,1024,3),np.uint8); Fq={}
    for (i,c,a),(x,y,_) in zip(L,pm): M[y:y+a.shape[0],x:x+a.shape[1]]=a; Fq.setdefault(str(i),[]).append([int(c),x,y])
    if ds: parado=Fq.pop('-1')[0]; Fq.update({i:[[int(i)]+parado[1:]] for i in ds[1]})      # cada quadro tem a sua janela: nada a deslocar
    [(Image.fromarray(a).save(f'{saida}/planos{n}.webp',quality=int(os.environ.get('Q',80)),method=6),Image.fromarray(b[::2,::2]).save(f'{saida}/planos{n}_rec.webp',quality=70,method=6)) for n,(a,b) in enumerate(zip(F,R))]; Image.fromarray(M).save(f'{saida}/planos_mov.webp',lossless=True,quality=100,method=6); json.dump(dict(k=K,f=Fq,o=O),open(f'{saida}/planos.json','w'),separators=(',',':'))
    print([a.shape for a in F],M.shape,{e:os.path.getsize(f'{saida}/planos{e}')//1024 for e in [f'{n}.webp' for n in range(nf)]+['_mov.webp','.json']},'KB')
if __name__=='__main__':
    from planos import SRC3D; principal(AQUI+'/alta/planos',sys.argv[1] if len(sys.argv)>1 else SRC3D)
