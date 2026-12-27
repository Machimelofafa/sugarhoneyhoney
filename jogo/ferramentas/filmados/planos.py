# os planos fechados do vídeo, como estão no jogo original (atlas/closes.png e closes_z.png): cada quadro e quais pontos dele são gente
import json,numpy as np
from PIL import Image
import os; AQUI=os.path.dirname(os.path.abspath(__file__)); ATLAS=os.path.join(AQUI,'..','..','atlas'); SRC3D=os.path.join(AQUI,'..','..','src3d')
_c=json.load(open(ATLAS+'/closes.json')); CL=_c['planos']; POS=_c['pos']; IMG=np.asarray(Image.open(ATLAS+'/closes.png').convert('RGB')); Z=np.asarray(Image.open(ATLAS+'/closes_z.png').convert('RGB'))[...,0]
def cru(n,i): p=CL[n]; x,y=POS[i]; return IMG[y:y+p['ny'],x:x+p['nx']],Z[y:y+p['ny'],x:x+p['nx']]
_R={}
def q(n,i):                                                    # um instante do plano: a imagem e o relevo, já sem o remendo que o vídeo deixou por cima
    if not sujo(n,i): return cru(n,i)
    if i not in _R: _R[i]=remenda(i) if n=='tenis' else gola(i) if n=='surpresa' else risco(i)
    return _R[i]
def sujo(n,i): return n=='tenis' and i>=123 or n=='surpresa' and i>=359 or n=='maos' and i<=19
def risco(i):                                                  # uns riscos claros que ficaram parados na imagem, por cima do cabelo
    from scipy import ndimage as nd
    C,z=cru('maos',i); C,z=C.copy(),z.copy(); R=C.astype(int); Y,X=np.mgrid[:z.shape[0],:z.shape[1]]; m=(R[...,0]>70)&(R[...,0]>R[...,2]*1.05)&(Y>=18)&(Y<34)&(X>30)&(X<52); m=nd.binary_dilation(m,np.ones((3,3)),iterations=4 if i<5 else 1)&(Y<34)&(Y>=17); l,k=nd.label(m)
    _,(iy,ix)=nd.distance_transform_edt(m,return_indices=True); C[m]=C[iy,ix][m]; z[m]=z[iy,ix][m]; return C,z
def gola(i):                                                   # depois do coração, o vídeo guarda embaixo do rosto dela a ponta dele e o painel cinza: ali vai o pescoço e o vestido do quadro limpo
    C,z=cru('surpresa',i); R=C.astype(int); h,w=z.shape
    if (np.abs(R[:20]-[170,0,5]).max(-1)<14).mean()>.15: return C,z      # o próprio coração
    A,za=cru('surpresa',352); A0=A.astype(int); Y,X=np.mgrid[:h,:w]; from scipy import ndimage as nd
    resto=((np.abs(R-[28,30,29]).max(-1)<9)|(np.abs(R-[170,0,5]).max(-1)<26)&(np.abs(A0-R).max(-1)>40))&(Y>=20); resto=nd.binary_opening(nd.binary_closing(resto,np.ones((3,3))),np.ones((2,2))); l,k=nd.label(resto,np.ones((3,3))); t=nd.sum(resto,l,range(1,k+1)) if k else [0]; resto=np.isin(l,[j+1 for j in range(k) if t[j]>25])
    mao=(R[...,0]>150)&(R[...,1]>95)&(X>36)&(Y>=22); mao=nd.binary_closing(np.pad(nd.binary_opening(mao,np.ones((2,2))),3,mode='edge'),iterations=2)[3:-3,3:-3] if i>=391 else mao&False; f=(nd.binary_dilation(resto,np.ones((3,3)))&(R.sum(-1)<130)|resto|(Y>=(28 if i>=391 else 25)))&(Y>=20)&~mao
    C,z=C.copy(),z.copy(); C[f]=A[f]; z[f]=za[f]; e=C.astype(int); p=(((e[...,0]>110)&(e[...,1]<45))|(e.sum(-1)<150))&(Y>=(23 if i<384 else 22)); l,k=nd.label(p); t=nd.sum(p,l,range(1,k+1)) if k else [0]
    p=np.isin(l,[j+1 for j in range(k) if t[j]<9])&(X>16)&(X<54); _,(iy,ix)=nd.distance_transform_edt(p,return_indices=True); C[p]=C[iy,ix][p]; return C,z      # e os pontos soltos que sobram
def remenda(i):                                                # do tênis para o riso, o vídeo guarda no alto da imagem um pedaço da calça e um retalho vermelho de quadros anteriores
    import cv2
    C,z=cru('tenis',i); C,z=C.copy(),z.copy(); h,w=z.shape; R=C.astype(int); Y,X=np.mgrid[:h,:w]; R0=cru('tenis',133)[0].astype(int); verm=(R0[...,0]>110)&(R0[...,1]<30)&(Y<11)&(X>26)&(X<42); from scipy import ndimage as nd
    if i<134: f=nd.binary_dilation(verm,np.ones((3,3)))&(Y>1); calca=(R[...,1]>R[...,0]*1.6)&(R[...,1]>60)&~verm; f&=~calca; _,(iy,ix)=nd.distance_transform_edt(f,return_indices=True); C[f]=C[iy,ix][f]; z[f]=z[iy,ix][f]; return C,z
    if i>=137:                                                 # já é o plano do riso, visto um pouco mais de perto: o alto da imagem vem dele
        A,za=cru('sorriso',141); A=cv2.resize(A.copy(),(w,h),interpolation=cv2.INTER_AREA); za=cv2.resize(za.copy(),(w,h),interpolation=cv2.INTER_AREA)
    else: A=za=None
    f=(Y>=2)&(Y<=10)&(X>=3)&(X<=29)|nd.binary_dilation(verm,np.ones((3,3)),iterations=1)
    if A is not None: C[f]=A[f]; z[f]=za[f]; return C,z
    C[:]=cv2.inpaint(C,f.astype(np.uint8),4,cv2.INPAINT_TELEA); esc=C.astype(int); z[f]=np.where((esc[...,2]>esc[...,0]*1.15),0,150)[f]; return C,z
_S=[]
def sobra():                                                   # um braço de outro quadro ficou parado no céu do plano da beira: não é dela agora
    if not _S:
        u=[i for i in sorted(set(CL['beira']['q'])) if 440<=i<=458]; A=np.stack([q('beira',i)[0].astype(int) for i in u]); med=np.median(A,0); firme=(np.abs(A-med).max(-1)<14).mean(0)>.7; quente=(med[...,0]>med[...,2]*1.05)&(med[...,0]>60); from scipy import ndimage as nd; Y=np.mgrid[:med.shape[0],:med.shape[1]][0]; _S.append(nd.binary_dilation(firme&quente&(Y<34)))
    return _S[0]
def miudo(n,i,C,z):                                            # nos dois planos abertos a pessoa é pequena: vale a cor da roupa e da pele, no que o relevo destaca
    from scipy import ndimage as nd
    R=C.astype(int); r,g,b=R[...,0],R[...,1],R[...,2]; quente=(r>b*1.05)&(r>60)&~((r>120)&(g>120)&(b<110)&(n=='beira')); calca=(n=='agua')&(g>r*1.5)&(g>b*.8)&(g>50); m=nd.binary_closing((quente|calca),np.ones((3,3)))&(z>=20)|((z>=20)&(r+g+b<130)&nd.binary_dilation(quente,iterations=2)); l,k=nd.label(m,np.ones((3,3)))
    if n=='beira' and i>426: m&=~sobra(); l,k=nd.label(m,np.ones((3,3)))
    if not k: return m&False
    t=nd.sum(m,l,range(1,k+1)); m=(l==t.argmax()+1)&(t.max()>60)
    if not m.any(): return m
    # o cabelo é quase preto, como o contorno do cenário: vale o que está colado no rosto
    pele=m&(r>g*1.1)&(g>r*.45); Y,X=np.mgrid[:m.shape[0],:m.shape[1]]; ys,xs=np.where(pele if n=='beira' else m); cx=np.median(np.where(m&(r>150)&(g<60),X,np.nan)[m&(r>150)&(g<60)]) if (n=='beira' and (m&(r>150)&(g<60)).any()) else None
    if cx is not None: yv=np.where(m&(r>150)&(g<60))[0].min(); m|=nd.binary_closing((r+g+b<75)&(np.abs(X-cx)<7)&(Y>yv-10)&(Y<yv+2)&nd.binary_dilation(m,iterations=6))
    l,k=nd.label(m,np.ones((3,3))); t=nd.sum(m,l,range(1,k+1)); return l==t.argmax()+1
def pessoa(n,i):                                               # e o pano rosa do vestido que encosta nela
    m=gente(n,i)
    if n in ('maos','sorriso','olha','aflicao','surpresa','cabeca','tenis') and m.any() and (n!='tenis' or i>=134):
        from scipy import ndimage as nd
        R=q(n,i)[0].astype(int); rosa=(R[...,0]>85)&(R[...,1]<60)&(R[...,2]>45)&(R[...,2]<R[...,0]); rosa[:int(m.shape[0]*.45)]=False; m=m|nd.binary_propagation(nd.binary_dilation(m,np.ones((3,3)),iterations=2)&rosa,mask=rosa)
        if n=='sorriso': m[-3:]=False
    return m
def sobra_de(n,i):                                              # em volta dela, o contorno escuro e a pele que ficaram fora do recorte: somem, porque a beirada da imagem ampliada é outra
    from scipy import ndimage as nd
    m=pessoa(n,i); R=q(n,i)[0].astype(int); s=R.sum(-1); cor=((R[...,0]>R[...,2]*1.08)&(s>45)|(R[...,0]>85)&(R[...,1]<60)&(R[...,2]>45))&~((R[...,0]>110)&(R[...,1]<45)&(R[...,2]<45)); t=np.ones((3,3)); perto=nd.binary_dilation(m,t,iterations=4)
    return (nd.binary_dilation(m,t)|nd.binary_propagation(nd.binary_dilation(m,t)&cor,mask=cor&perto))&~m
def na_frente(n,i):                                             # o que passa por cima da pessoa: o coração que cresce no abraço, o estouro do soco
    from scipy import ndimage as nd
    R=q(n,i)[0].astype(int); m=np.zeros(R.shape[:2],bool)
    if not (n=='casal' and i>=505 or n=='impacto' and 49<=i<=53): return m
    v=(R[...,0]>90)&(R[...,1]<45)&(R[...,2]<60); l,k=nd.label(v,np.ones((3,3))); t=nd.sum(v,l,range(1,k+1)) if k else [0]
    if max(t)<12: return m
    if n=='casal': cx=nd.center_of_mass(v,l,range(1,k+1)); bom=[j+1 for j in range(k) if t[j]>12 and cx[j][1]-t[j]**.5/2<R.shape[1]*.3]; m=np.isin(l,bom)
    else: m=l==1+int(np.argmax(t))
    return nd.binary_dilation(nd.binary_fill_holes(m),np.ones((3,3)),iterations=2 if n=='casal' else 1)&(m|(R.sum(-1)<(70 if n=='casal' else 110))|nd.binary_fill_holes(m))
def gente(n,i):                                               # os pontos que são gente (o resto que vem à frente são corações e estouros do cenário); vazio onde o quadro não tem ninguém para ampliar
    C,z=q(n,i); m=z>=90
    if n=='sorriso': m[-3:]=False                             # a borda da imagem do vídeo
    elif n in ('surpresa','rosto','rosto2','casal'):
        m[-1]=False
    if n in ('agua','beira'): return miudo(n,i,C,z)
    if n=='direcao' and i>491: return np.zeros_like(m)
    if n=='casal' and 505<=i<=508: return gente(n,510)         # o abraço ainda surgindo por cima do plano anterior
    if n=='casal' and 531<i<=539:                              # o coração passa na frente dos dois
        from scipy import ndimage as nd
        return nd.binary_opening(gente(n,519)&(C[...,1]>38)&~nd.binary_dilation(C[...,0]*(C[...,1]<30)>90))
    if n=='maos' and i<=25 or n=='cabeca' and i>=475 or n=='direcao' and 487<=i<=491:       # cabeça baixa, braços erguidos: cabelo castanho e pele, contra o azul e o painel cinza
        from scipy import ndimage as nd
        R=C.astype(int); h,w=m.shape; Y,X=np.mgrid[:h,:w]; S=nd.gaussian_filter(C.astype(float),(.7,.7,0)); pele=(R[...,0]>R[...,2]*1.12)&(R[...,1]>R[...,0]*.42)&(R[...,0]>(95 if n=='direcao' else 60)); k=(S[...,0]>S[...,2]*1.3)&(S.sum(-1)<150)&(S[...,0]>S[...,1]*1.12)
        if n=='maos': k&=~nd.binary_dilation((R[...,0]>110)&(R[...,1]<45)&(R[...,2]<60),np.ones((3,3)),iterations=2); topo=15-round(max(i-6,0)*1.6); m=(k|pele)&(Y>=max(topo,0))
        elif n=='cabeca': m=m|pele
        else: m=pele|(R.sum(-1)<60)&(Y>h*.6)&(np.abs(X-w*.5)<w*.28)
        m=nd.binary_opening(nd.binary_closing(np.pad(m,4,mode='edge'),iterations=3)[4:-4,4:-4],iterations=2 if n=='maos' else 1); l,k=nd.label(m); t=nd.sum(m,l,range(1,k+1)) if k else [0]; m=np.isin(l,[j+1 for j in range(k) if t[j]>(.5 if n=='maos' else .06)*max(t)])
        if n=='maos': m=nd.binary_fill_holes(np.pad(m,((0,1),(1,0)),constant_values=True))[:-1,1:]
        m[-1]=False if n=='cabeca' else m[-1]; return m
    if n=='impacto' and i in (49,50): return np.zeros_like(m)     # só o estouro
    if n=='tenis' and i>=134 or n=='sorriso':                  # o riso: cabelo castanho escuro e pele, contra nuvens lilases e céu azul
        from scipy import ndimage as nd
        S=nd.gaussian_filter(C.astype(float),(.6,.6,0)); m=(S[...,0]>S[...,2]*1.12)&(S.sum(-1)>9); m=nd.binary_opening(nd.binary_closing(np.pad(m,3,mode='edge'),iterations=2)[3:-3,3:-3]); m[-3 if n=='sorriso' else m.shape[0]:]=False; l,k=nd.label(m); m=l==1+np.argmax(nd.sum(m,l,range(1,k+1)))
        for y in range(12):                                    # o alto do cabelo, que o vídeo mistura com o quadro anterior
            x=np.where(m[y:y+4].any(0))[0]
            if len(x)>8: m[y,x[0]:x[-1]+1]=True
        return nd.binary_fill_holes(m)
    R=C.astype(int); verm=m&(R[...,0]>120)&(R[...,1]<40)&(R[...,2]<40)
    if m.mean()<.012 or verm.sum()>.6*m.sum() or (n=='tenis' and i<108) or (n=='casal' and not 509<=i<=531): return np.zeros_like(m)
    if n!='tenis':
        from scipy import ndimage as nd
        l,k=nd.label(nd.binary_opening(verm)); t=nd.sum(verm,l,range(1,k+1)) if k else []; m&=~nd.binary_dilation(np.isin(l,[j+1 for j in range(k) if t[j]>14])); m&=~((R[...,2]>R[...,0]*1.12)&(R[...,2]>85)); m=nd.binary_opening(m)
        if n in ('rosto','rosto2'):                            # de perfil contra a cortina roxa: a pele e o cabelo castanho de um lado, o roxo e o cinza azulado do outro
            S=nd.gaussian_filter(R.astype(float),(.6,.6,0)); quente=(S[...,0]>S[...,2]*1.1)&(S.sum(-1)>9); h,w=m.shape; quente=nd.binary_closing(np.pad(quente,3,mode='edge'),iterations=2)[3:-3,3:-3]; m=nd.binary_opening(quente&((S.sum(-1)>26)|(np.mgrid[:h,:w][0]<h*.45)))
            if n=='rosto' and (318<=i<=325 or i>=340):              # no perfil, o contorno escuro do vídeo não é barba
                pel=m&(R[...,0]>95)&(R[...,1]>55); Y,X=np.mgrid[:h,:w]; pel=nd.binary_opening(pel); x0=np.where(pel.any(1),pel.argmax(1),0); m&=(X>=x0[:,None])|(Y<h*.2)
                roxo=nd.binary_opening((S[...,2]>S[...,0]*1.05)&(S.sum(-1)>24)); m|=(Y<h*.5)&m.any(1)[:,None]&(X>m.argmax(1)[:,None])&~roxo      # e o cabelo vai até a nuca
        if n=='casal': m&=~nd.binary_dilation((R[...,0]>70)&(R[...,1]<40)&(R[...,2]<40))
        l,k=nd.label(m); t=nd.sum(m,l,range(1,k+1)) if k else [0]; m=np.isin(l,[j+1 for j in range(k) if t[j]>.04*max(t)])
        m=nd.binary_fill_holes(m)
    return m
