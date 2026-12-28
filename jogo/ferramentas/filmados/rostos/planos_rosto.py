# planos fechados com o rosto de sempre: recorta o rosto da foto, refaz só ele com a rede de identidade (presa aos cinco pontos do rosto que
# estava lá: mesma pose, mesma expressão) e devolve à foto com a beirada macia.   planos_rosto.py saida [plano:quadro ...]
import sys,json; from motor import *; import cv2
from diffusers import StableDiffusionXLControlNetImg2ImgPipeline as ImgId
R0=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); S=os.environ.get('TRABALHO','.'); sys.path.insert(0,R0)
RET={'hero':'hero.11','girl':'girl.3'}; HOMEM=('impacto','rosto','rosto2'); nn=lambda v:np.asarray(v)/np.linalg.norm(v)
TX={'hero':'close-up photo of a slender white man, 30 years old, clean-shaven, short dark brown hair','girl':'close-up photo of a white woman, 30 years old, dark brown chin-length bob haircut with straight bangs, rose lipstick'}
EXP=dict(maos='amazed open-mouth smile',sorriso='happy smile showing teeth',olha='soft smile, looking to the side',aflicao='worried',surpresa='surprised, open mouth',cabeca='eyes closed, head thrown back, seen from below, mouth wide open',impacto='pained grimace',rosto='tense',rosto2='determined, looking to the side',casal='tender')
FIM=', plain grey background, soft studio light, natural skin texture, sharp focus'
def acha(im,qual=0):                                            # o rosto na foto, com uma margem em volta para os que encostam na beirada
    import ident; m=max(im.size)//4; o=Image.fromarray(cv2.copyMakeBorder(np.asarray(im),m,m,m,m,cv2.BORDER_REFLECT_101)); L=ident.acha(o,.35) or ident.acha(o,.12); L=[l for l in L if (np.array([l[1][0]+l[1][2],l[1][1]+l[1][3]])/2>m*.8).all() and (l[1][0]+l[1][2])/2<im.width+m*1.2 and (l[1][1]+l[1][3])/2<im.height+m*1.2]; L=sorted(L,key=lambda l:-(l[1][2]-l[1][0]))[:2]
    if len(L)<=qual: return o,m,None
    if qual or im_casal(L): L=sorted(L,key=lambda l:l[1][0])
    _,bb,kk=L[qual]; return o,m,dict(b=bb,k=kk,e=ident.mede(o,kk))
CASAL=False
def im_casal(L): return CASAL and len(L)>1
def prepara(im,r):
    k=np.asarray(r['k'],float); b=np.asarray(r['b'],float); c=(b[:2]+b[2:])/2; l=max(b[2]-b[0],b[3]-b[1])*1.7; return c,l,k
def refaz(g,im,q,exp,forca,ip,cn,seed=7,passos=10,qual=0):
    o,m,L=acha(im,qual)
    if not L: return None,None
    c,l,k=prepara(im,L); N=832; x0,y0=c-l/2; A=np.float32([[N/l,0,-x0*N/l],[0,N/l,-y0*N/l]]); a=np.asarray(o); rec=Image.fromarray(cv2.warpAffine(a,A,(N,N),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT_101)); kp=(k-[x0,y0])*N/l
    s=g; t=time.time(); e=E[q]; p_,n_,pp,np_=s.emb(TX[q]+', '+exp+FIM); s.p.set_ip_adapter_scale(ip); tk=s.tokens(e,1.); f0=s.idn.__class__.forward
    def fwd(self,*x,**kk): kk['encoder_hidden_states']=tk; return f0(self,*x,**kk)
    s.idn.forward=fwd.__get__(s.idn)
    r=s.p(prompt_embeds=p_,negative_prompt_embeds=n_,pooled_prompt_embeds=pp,negative_pooled_prompt_embeds=np_,image=rec,control_image=pontos(kp,N,N),width=N,height=N,strength=forca,num_inference_steps=passos,guidance_scale=1.,controlnet_conditioning_scale=cn,ip_adapter_image_embeds=s.face(e,1.),generator=torch.Generator().manual_seed(seed)).images[0]
    # só o rosto volta: um oval pelos cinco pontos, da testa ao queixo, na cor da foto
    olhos=kp[:2].mean(0); boca=kp[3:].mean(0); ei=boca-olhos; h_=np.hypot(*ei); lado=max(np.hypot(*(kp[1]-kp[0])),h_*.55); ce=olhos+ei*.42+(kp[2]-(olhos+ei*.55))*-.25; M=np.zeros((N,N),np.uint8); cv2.ellipse(M,tuple(int(v) for v in ce),(int(lado*1.12),int(h_*1.62)),float(np.degrees(np.arctan2(ei[1],ei[0]))-90),0,360,255,-1); M=cv2.GaussianBlur(M.astype(np.float32)/255,(0,0),N/38)
    R=np.asarray(r).astype(np.float32); Q=np.asarray(rec).astype(np.float32); w=M[...,None]; med=lambda v:(v*w).sum((0,1))/w.sum(); R=np.clip(R+(med(Q)-med(R))*.8,0,255); D=Q*(1-w)+R*w; inv=cv2.invertAffineTransform(A); vol=cv2.warpAffine(D,inv,(a.shape[1],a.shape[0]),flags=cv2.INTER_AREA if l<N else cv2.INTER_CUBIC); mv=cv2.warpAffine(M,inv,(a.shape[1],a.shape[0]))[...,None]; mv=np.where(mv>.003,1.,0.); f=np.where(mv>0,vol,a.astype(np.float32)); f=np.clip(f,0,255).astype(np.uint8)[m:-m,m:-m]; print('refez',round(time.time()-t,1),'s',flush=True); return Image.fromarray(f),r
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); E={q:rosto(Image.open(f'{S}/ret/{r}.png'))['e'] for q,r in RET.items()}; g=Motor(uni=False,idn=True); g.p=ImgId(**g.p.components); g.p.set_progress_bar_config(disable=True)
    CH=json.load(open(R0+'/chaves.json')); T=sys.argv[2:] or [f'{n}:{i}' for n in ('casal','sorriso','maos','surpresa','olha','rosto2','impacto','rosto','cabeca','aflicao','tenis') for i in CH[n]]
    import gc,ctypes                                              # os textos primeiro; depois os codificadores saem da memória
    for n in sorted({a.split(':')[0] for a in T}):
        for q in (('girl','hero') if n=='casal' else ('hero' if n in HOMEM else 'girl',)): g.emb(TX[q]+', '+EXP.get(n,'')+FIM)
    g.p.text_encoder=g.p.text_encoder_2=None; gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0)
    for a in T:
        n,i=a.split(':'); d=f'{out}/{n}.{i}.png'
        if os.path.exists(d): continue
        im=Image.open(f'{R0}/alta/planos/{n}.{i}.webp').convert('RGB'); CASAL=n=='casal'; txt=[]
        for w,q in (((0,'girl'),(1,'hero')) if CASAL else ((0,'hero' if n in HOMEM else 'girl'),)):
            r,b=refaz(g,im,q,EXP.get(n,''),float(os.environ.get('FORCA','.65')),.9,.7,qual=w)
            if r is None: txt=None; break
            im=r; f=acha(im,w)[2]; txt.append('semelhança %.2f'%(nn(f['e'])@nn(E[q])) if f else 'não achou')
        if txt is None: print(n,i,'sem rosto',flush=True); continue
        im.save(d+'.tmp','PNG'); os.rename(d+'.tmp',d); print(n,i,*txt,flush=True)
