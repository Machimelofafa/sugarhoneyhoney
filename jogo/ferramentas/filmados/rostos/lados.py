# lados e costas de cada cabeça: parte da projeção da frente e a rede refaz o que o retrato não mostra, presa ao relevo da malha
import sys; from cabeca import *; from scipy.ndimage import map_coordinates
def base(n):                                                    # cor por ponto da malha: a da frente onde o retrato vê; no resto, a do ponto visto mais perto
    C,f,q=projeta(n); f=f.astype(np.float32); x=np.clip((C.v[:,0]/ESC+1)*512,0,1023); y=np.clip((1-C.v[:,1]/ESC)*512,0,1023); cor=np.stack([map_coordinates(f[...,c],(y,x),order=1) for c in range(3)],-1)
    _,z=C.ve(0); vis=C.v[:,2]>z[y.astype(int),x.astype(int)]-.02; bom=vis&(C.nv[:,2]>.42); t=cKDTree(C.v[bom]*[1,1.6,1]); d,i=t.query(C.v[~bom]*[1,1.6,1],k=8); c=cor[bom]; w=1/(d+1e-3); cor[~bom]=(c[i]*w[...,None]).sum(1)/w.sum(1)[...,None]
    if n[:4]!='girl':                                           # cabelo curto: atrás da orelha, até a nuca
        cab=np.median(cor[bom&(C.v[:,1]>.55)],0); k=~bom&(C.v[:,1]>-.2)&(C.v[:,2]<-.07-.1*np.clip(-C.v[:,1],-1,.2)); cor[k]=cab*(.85+.3*np.random.default_rng(3).random((k.sum(),1)))
    return C,cor,bom,f
def vista(C,cor,ang,n=1024):
    q,z=C.ve(ang,n); m=q>=0; k=9; nf=len(C.f); 
    # ponto da lista → vértice mais perto (os 9 primeiros blocos são amostras das faces)
    vi=np.where(q<k*nf,C.f[np.clip(q%nf,0,nf-1),0],q-k*nf); o=np.full((n,n,3),128.,np.float32); o[m]=cor[vi[m]]; N=np.zeros((n,n,3),np.float32); N[...,2]=1; N[m]=C.N[q[m]]@gira(ang).T; D=np.where(m,(z-z[m].min())/np.ptp(z[m])*215+40,0); return o,m,N,D,vi
FIM={'hero':('a slender white man, 30 years old, clean-shaven, short dark brown hair neatly combed, plain golden yellow crew neck t-shirt'),'vil':('a muscular white man, 40 years old, clean-shaven, very short light brown buzz cut hair, bare shoulders'),'girl':('a white woman, 30 years old, dark brown chin-length bob haircut with straight bangs, hot pink sleeveless dress')}
ANG=((90,'side profile view photo of '),(180,'photo from behind of the back of the head of '))
if __name__=='__main__':
    if sys.argv[1]=='base':                                     # as entradas da rede, uma cabeça por vez
        for n in sys.argv[2:]:
            C,cor,bom,_=base(n); np.save(f'{S}/ret/{n}.cor.npy',cor.astype(np.float32)); np.save(f'{S}/ret/{n}.bom.npy',bom)
            for ang,_ in ANG:
                o,m,N,D,_=vista(C,cor,-ang); Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save(f'{S}/ret/{n}.base{ang}.png'); Image.fromarray(np.clip((N*.5+.5)*255,0,255).astype(np.uint8)).save(f'{S}/ret/{n}.nor{ang}.png'); Image.fromarray(np.repeat(D[...,None],3,2).astype(np.uint8)).save(f'{S}/ret/{n}.pro{ang}.png')
        sys.exit()
    from motor import *; E_={n:rosto(Image.open(f'{S}/ret/{n}.png'))['e'] for n in sys.argv[1:]}; g=Motor()
    for n in sys.argv[1:]:
        for ang,tx in ANG:
            if os.path.exists(f'{S}/ret/{n}.lado{ang}.png'): continue
            im,nm,dp=[Image.open(f'{S}/ret/{n}.{k}{ang}.png').convert('RGB').resize((896,896),Image.LANCZOS) for k in ('base','nor','pro')]
            g.img(im,tx+FIM[n.split('.')[0]]+', plain grey background, soft even frontal light, natural hair, realistic skin, sharp focus',E_[n] if ang==90 else None,[1,4],[dp,nm],forca=.72,passos=10,seed=5,ip=.5,cn=[.55,.45],ate=.85).save(f'{S}/ret/{n}.lado{ang}.png')
