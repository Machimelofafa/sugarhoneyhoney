# junta as três vistas (frente, lado, costas) numa folha em volta da cabeça e reduz a malha: grava cabeca.<quem>.npz (malha leve) e .webp (folha)
import sys; from cabeca import *; from scipy.ndimage import map_coordinates,gaussian_filter
import fast_simplification
QUEM={'hero':'hero.11','girl':'girl.3','vil':'vil.3'}
# corte do pescoço: fica o que está acima de y = a + b·z e a menos de r do eixo
CORTE={'hero':(-.60,-.32,.37),'girl':(-.62,-.30,.34),'vil':(-.58,-.38,.44)}
W,H=640,512
def uv(p,c):                                                    # direção a partir do meio da cabeça → lugar na folha; a frente ganha mais espaço que a nuca
    d=p-c; r=np.linalg.norm(d,axis=1)+1e-9; az=np.arctan2(d[:,0],d[:,2])/np.pi; u=.5+.5*np.sign(az)*(1.45*np.abs(az)-.45*az**2); el=np.arcsin(np.clip(d[:,1]/r,-1,1))/np.pi+.5; return u,1-el
def direcao(u,v):
    a=np.abs(2*u-1); az=np.sign(2*u-1)*(1.45-np.sqrt(np.maximum(1.45**2-1.8*a,0)))/.9*np.pi; el=(.5-v)*np.pi; return np.stack([np.cos(el)*np.sin(az),np.sin(el),np.cos(el)*np.cos(az)],-1)
def pele(rgb): r,g,b=[rgb[...,i] for i in range(3)]; return (r>95)&(r>g*1.12)&(g>b*.95)&(r<250)
def iguala(im,ref,m,mr):                                        # a vista gerada passa para a luz e a cor do retrato, no que as duas mostram
    L=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32); R=cv2.cvtColor(np.clip(ref,0,255).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(np.float32); return L,R
def faz(quem,ver=False):
    n=QUEM[quem]; C=Cabeca(n); f=np.asarray(Image.open(f'{S}/ret/{n}.frente.png').convert('RGB')).astype(np.float32); vs=[(0,f)]
    for a in (90,180):
        i=np.asarray(Image.open(f'{S}/ret/{n}.lado{a}.png').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(np.float32); q,z=C.ve(-a); m=cv2.erode((q>=0).astype(np.uint8),np.ones((9,9))); vs.append((a,preenche(i,m)))
    cy=.12; c=np.array([0,cy,-.03],np.float32)
    # para cada ponto da folha, o ponto mais de fora da malha naquela direção
    P,N=C.P,C.N; u,v=uv(P,c); K=2; w,h=W*K,H*K; ix=np.clip((v*h).astype(int),0,h-1)*w+np.clip((u*w).astype(int),0,w-1); r=np.linalg.norm(P-c,axis=1); o=np.argsort(r); lugar=np.full(w*h,-1); lugar[ix[o]]=o; lugar=lugar.reshape(h,w); lugar=preenche(lugar,(lugar>=0).astype(np.uint8)); p,nn=P[lugar].reshape(-1,3),N[lugar].reshape(-1,3)
    soma=np.zeros((w*h,3)); peso=np.zeros((w*h,1)); cores=[]
    for a,im in vs+[(-90,vs[1][1])]:
        esp=a==-90; g=np.array([-1,1,1]) if esp else 1; R=gira(-abs(a)); q=(p*g)@R.T; k=(nn*g)@R.T; _,z=C.ve(-a if not esp else 90); 
        if esp: z=z[:,::-1]
        x=(q[:,0]/ESC+1)*512; y=(1-q[:,1]/ESC)*512; vis=map_coordinates(z,(y,x),order=0)<q[:,2]+.03; cor=np.stack([map_coordinates(im[...,j],(y,x),order=1,mode='nearest') for j in range(3)],-1); kz=np.clip(k[:,2],0,1); 
        W_=np.clip((kz-.25)/.75,0,1)**2*(3.5 if a==0 else 1.)*np.where(vis,1,.0005)+1e-6
        if a==0: W_*=np.where(kz>.45,3,1)
        cores.append((cor,W_))
    # as vistas geradas acertam a cor pela frente, onde as duas veem o mesmo ponto
    F,WF=cores[0]
    for i in (1,2,3):
        G,WG=cores[i]; base=(F,WF) if i!=2 else (cores[1][0],cores[1][1]); d=(base[1]>.02)&(WG>.02); escuro=base[0].mean(1)<95
        for m in (d&escuro,d&~escuro):
            if m.sum()>300: k=np.clip(np.median(base[0][m],0)/np.maximum(np.median(G[m],0),1),.6,1.6); s=G.mean(1)<95 if m is not None and (m&escuro).sum() else G.mean(1)>=95; G[s]=np.clip(G[s]*k,0,255)
        cores[i]=(G,WG)
    for cor,w_ in cores: soma+=cor*w_[:,None]; peso+=w_[:,None]
    T=(soma/peso).reshape(h,w,3); T=T.astype(np.float32)
    if quem!='vil':                                             # a gola do retrato vira pele: o pano é o do corpo
        lab=cv2.cvtColor(np.clip(T,0,255).astype(np.uint8),cv2.COLOR_RGB2LAB).astype(int); Y=p[:,1].reshape(h,w); pano=((lab[...,2]>164)&(lab[...,1]<150) if quem=='hero' else (lab[...,1]>172)&(lab[...,2]<140))&(Y<-.3); pano=cv2.dilate(pano.astype(np.uint8),np.ones((15,15)))>0; pano&=Y<-.28; T=preenche(T,(~pano).astype(np.uint8)); g_=np.stack([gaussian_filter(T[...,j],9) for j in range(3)],-1); T=np.where(pano[...,None],g_,T).astype(np.float32)
    Pp=p.reshape(h,w,3); rr=np.hypot(Pp[...,0],Pp[...,2]+.02)
    if quem!='vil':                                             # o cabelo dos lados e da nuca no mesmo tom do da frente, sem o rendilhado
        baixo=lambda v,e:np.stack([gaussian_filter(v[...,j],e) for j in range(3)],-1); L_=T@np.array([.3,.59,.11]); frente=np.median(T[(Pp[...,1]>(.62 if quem=='hero' else .5))&(Pp[...,2]>.15)&(L_<80)],0); az=np.abs(np.arctan2(Pp[...,0],Pp[...,2]))/np.pi
        cab=((az>.36)&(Pp[...,1]>-.42)) if quem=='girl' else (az>.72)&(Pp[...,1]>-.05); m=gaussian_filter(cab.astype(np.float32),14)[...,None]*((gaussian_filter((L_<125).astype(np.float32),6)>.5)|(quem=='girl'))[...,None]; g_=baixo(T,16); T=T*(1-m)+np.clip(frente*1.12+(T-g_)*(.55 if quem=='girl' else .4),0,255)*m
    if quem=='girl':                                            # o pescoço, na sombra do cabelo no retrato, ganha a pele do rosto
        bo_=np.median(T[(np.abs(Pp[...,0])<.2)&(Pp[...,2]>.2)&(Pp[...,1]>-.1)&(Pp[...,1]<.1)],0)*.99; m=gaussian_filter(((Pp[...,1]<-.40)&(rr<.36)).astype(np.float32),5)[...,None]; T=T*(1-m)+bo_*m
    if quem=='vil':                                             # cabelo rente e escuro, com as entradas do vídeo
        az=np.abs(np.arctan2(Pp[...,0],Pp[...,2]))/np.pi; lin=np.interp(az,[0,.10,.2,.3,.37,.45,.52,.62,.75,1],[.74,.80,.86,.62,.38,.18,.22,.02,-.16,-.2]); rn=np.random.default_rng(3); ru=gaussian_filter(rn.normal(size=(h,w)),1.3); ru/=ru.std(); ru2=gaussian_filter(rn.normal(size=(h,w)),6); ru2/=ru2.std(); m=np.clip((Pp[...,1]-lin+.03*ru2+.03*ru)/.11+.5,0,1)
        orelha=((np.hypot((Pp[...,2]+.06)/.22,(Pp[...,1]-.02)/.30)<1)&(np.abs(Pp[...,0])>.52)); m=m*(1-gaussian_filter(orelha.astype(float),4)); L_=T@np.array([.3,.59,.11]); fio=np.array([66,50,39.])*(1+.16*ru+.06*ru2)[...,None]*np.clip(.75+.25*L_/np.maximum(gaussian_filter(L_,25),1),.6,1.4)[...,None]; T=T*(1-.86*m[...,None])+fio*.86*m[...,None]
    T=cv2.resize(T.astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)
    # malha leve, cortada no pescoço
    a,b,rm=CORTE[quem]; V,Fc=np.array(C.v),C.f
    if quem=='girl':                                            # a malha saiu com um topete: o alto da cabeça volta a ser redondo
        from scipy.spatial import cKDTree
        d=V-c; r=np.linalg.norm(d,axis=1); dr=d/r[:,None]; al=np.where(V[:,1]>.35)[0]; pe=np.random.default_rng(0).permutation(np.where(V[:,1]>.2)[0])[:9000]; dd,ii=cKDTree(dr[pe]).query(dr[al],k=400); w_=np.exp(-(dd/.16)**2); lis=np.median(np.sort(r[pe][ii],1)[:,40:300],1)*.5+(r[pe][ii]*w_).sum(1)/w_.sum(1)*.5; k=np.clip((V[al,1]-.35)/.3,0,1); V[al]=c+dr[al]*(r[al]*(1-k)+np.minimum(lis,r[al]+.01)*k)[:,None]
    ok=(V[:,1]>a+b*V[:,2])&((V[:,1]>-.34)|(V[:,2]>.13)|(np.hypot(V[:,0],V[:,2]+.02)<rm)|((quem=='girl')&(V[:,1]>-.5))); 
    m=trimesh.Trimesh(V,Fc[ok[Fc].all(1)],process=True); m=max(m.split(only_watertight=False),key=lambda q:len(q.faces)); vv,ff=fast_simplification.simplify(m.vertices.astype(np.float32),m.faces.astype(np.int32),target_count=5200); m=trimesh.Trimesh(vv,ff,process=True)
    # a beirada do pescoço desce mais um pouco, para entrar no corpo
    e=np.sort(m.edges,axis=1); un,ct=np.unique(e,axis=0,return_counts=True); bo=un[ct==1]; vs_=np.array(m.vertices); fs=np.array(m.faces); bi=np.unique(bo); bi=bi[np.hypot(vs_[bi,0],vs_[bi,2]+.02)<rm*1.25] if quem=='girl' else bi; bo=bo[np.isin(bo,bi).all(1)]; novo={int(i):len(vs_)+j for j,i in enumerate(bi)}; d=vs_[bi]*[.92,1,.92]+[0,-.17 if quem=='girl' else -.3,-.03]; D=set(map(tuple,m.edges)); ex=[]
    for i,j in bo:
        i,j=int(i),int(j); 
        if (i,j) not in D: i,j=j,i
        ex+=[[j,i,novo[i]],[j,novo[i],novo[j]]]
    nv=np.array(m.vertex_normals); vt=np.vstack([vs_,d]); fs=np.vstack([fs,ex]); nv=np.vstack([nv,nv[bi]]); uu,vv_=uv(np.vstack([vs_,vs_[bi]]),c)
    # emenda atrás da cabeça: os pontos do outro lado da volta são repetidos
    t=uu[fs]; vira=(t.max(1)-t.min(1))>.5; extra={}; 
    for k in np.where(vira)[0]:
        for j in range(3):
            i=int(fs[k,j])
            if uu[i]<.5:
                if i not in extra: extra[i]=len(vt)+len(extra)
                fs[k,j]=extra[i]
    if extra: e_=list(extra); vt=np.vstack([vt,vt[e_]]); nv=np.vstack([nv,nv[e_]]); uu=np.concatenate([uu,uu[e_]+1]); vv_=np.concatenate([vv_,vv_[e_]])
    Image.fromarray(np.clip(T,0,255).astype(np.uint8)).save(f'{S}/ret/cabeca.{quem}.png'); np.savez(f'{S}/ret/cabeca.{quem}.npz',v=vt,f=fs,n=nv,u=np.stack([uu,vv_],1)); print(quem,vt.shape,fs.shape,'u max',uu.max().round(3)); return vt,fs,nv,uu,vv_,T
if __name__=='__main__':
    L=[]
    for q in sys.argv[1:]:
        vt,fs,nv,uu,vv,T=faz(q); r=np.random.default_rng(1); k=60; b=r.dirichlet((1,1,1),k); P=np.concatenate([np.einsum('j,ijk->ik',w,vt[fs]) for w in b]); N=np.concatenate([np.einsum('j,ijk->ik',w,nv[fs]) for w in b]); UV=np.concatenate([np.einsum('j,ijk->ik',w,np.stack([uu,vv],1)[fs]) for w in b]); c=np.stack([map_coordinates(T[...,j],(UV[:,1]*H-.5,UV[:,0]*W-.5),order=1,mode='grid-wrap') for j in range(3)],-1)
        from vista import desenha
        L.append(np.hstack([desenha(P,N,c,a,e,360,.95) for a,e in ((0,0),(-35,0),(45,0),(-90,0),(130,0),(180,0),(20,25))]))
    cv2.imwrite(S+'/m4.jpg',np.vstack(L)[...,::-1])
