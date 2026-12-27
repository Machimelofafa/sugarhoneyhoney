# amplia os quadros dos atores com uma rede aberta de imagem, partindo da cor e da forma do vídeo. Não faz parte da montagem: as imagens
# escolhidas já estão em alta/. Pede uma pasta MODELOS com xl (RealVisXL V5.0 Lightning), uni (ControlNet Union SDXL promax) e vae
# (sdxl-vae-fp16-fix), e Python 3 com torch, diffusers, numpy, scipy e pillow. Sem placa de vídeo, uns 40 s por imagem.
#   python3 gera.py pasta [hero.walk duo.3 ...]     SEM=7 é a semente, CFG as medidas
import sys, os, time, json, numpy as np, torch
from PIL import Image
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
from diffusers import StableDiffusionXLControlNetUnionImg2ImgPipeline as Pipe, ControlNetUnionModel, AutoencoderKL, DPMSolverMultistepScheduler
T=torch.bfloat16; MOD=os.environ.get('MODELOS','modelos')
FIM=', studio photo, plain grey background, soft light, sharp focus'
PROMPT={
 'hero':'slender white man, pale skin, clean-shaven, 30 years old, short dark brown hair, calm face, {p}, plain golden yellow t-shirt, bare forearms, plain teal green cotton trousers, white sneakers'+FIM,
 'vil':'muscular white man, pale skin, clean-shaven, 40 years old, very short light brown hair, {p}, calm face, bare chest, plain dark brown trousers, black belt, dark brown boots'+FIM,
 'girl':'adult woman, 35 years old, mature adult face, tall, pale skin, dark brown bob haircut with bangs, {p}, hot pink sleeveless dress with flared skirt down to the knees, pink flat shoes'+FIM,
 'duo':'couple dancing, {p}, man with short dark brown hair, golden yellow t-shirt, teal green trousers, woman with dark brown bob haircut, hot pink sleeveless dress'+FIM}
NEG='open mouth, tattoo, painting, cartoon, 3d render, pixelated, mosaic, blurry, jpeg artifacts, nude, deformed'
class Refs:                                                    # modo: None, 'grava' (nome) ou 'usa' [nomes]
    def __init__(s): s.modo=None; s.nomes=[]; s.passo=0; s.de=0; s.peso=float(os.environ.get('PESO','.35'))
class AtRef:
    def __init__(s,R,nome): s.R=R; s.nome=nome
    def __call__(s,attn,hidden_states,encoder_hidden_states=None,attention_mask=None,temb=None,**k):
        R=s.R; x=hidden_states; kv=x
        if R.modo=='grava': torch.save(x.to(T).clone(),f'ref/{R.nomes[0]}/{R.passo}-{s.nome}.pt')
        B,_,_=x.shape; h=attn.heads; f=lambda v:v.view(B,-1,h,v.shape[-1]//h).transpose(1,2); q=f(attn.to_q(x)); conta=lambda kv:torch.nn.functional.scaled_dot_product_attention(q,f(attn.to_k(kv)),f(attn.to_v(kv))); y=conta(x)
        if R.modo=='usa' and R.passo>=R.de: y=y*(1-R.peso)+R.peso*conta(torch.cat([x]+[torch.load(f'ref/{n}/{R.passo}-{s.nome}.pt',mmap=True) for n in R.nomes],1))      # a referência entra com peso: dá o rosto e o tom, sem mandar na pose
        return attn.to_out[1](attn.to_out[0](y.transpose(1,2).reshape(B,-1,x.shape[-1])))/attn.rescale_output_factor
class G:
    def __init__(s):
        t=time.time(); cn=ControlNetUnionModel.from_pretrained(MOD+'/uni',torch_dtype=T); vae=AutoencoderKL.from_pretrained(MOD+'/vae',torch_dtype=torch.float32)
        s.p=Pipe.from_pretrained(MOD+'/xl',controlnet=cn,vae=vae,torch_dtype=T,variant='fp16'); s.vt=T if os.environ.get('RAPIDO') else torch.float32; s.p.vae.to(s.vt,memory_format=torch.channels_last); s.p.set_progress_bar_config(disable=True); s.p.vae.enable_slicing()
        s.p.unet.to(memory_format=torch.channels_last); s.p.controlnet.to(memory_format=torch.channels_last)
        s.p.scheduler=DPMSolverMultistepScheduler(beta_start=.00085,beta_end=.012,beta_schedule='scaled_linear',num_train_timesteps=1000,timestep_spacing='trailing',algorithm_type='dpmsolver++',final_sigmas_type='zero',lower_order_final=True,euler_at_final=True)
        s.R=Refs(); pr={}
        for n,v in s.p.unet.attn_processors.items(): pr[n]=AtRef(s.R,n.replace('.','_')) if n.startswith('up_blocks') and '.attn1.' in n else v
        s.p.unet.set_attn_processor(pr); s.e={}; print('carregou',round(time.time()-t),flush=True)
    def emb(s,txt):
        if txt not in s.e:
            with torch.no_grad(): s.e[txt]=s.p.encode_prompt(txt,device='cpu',num_images_per_prompt=1,do_classifier_free_guidance=True,negative_prompt=NEG)
        return s.e[txt]
    def __call__(s,im,txt,forca=.75,passos=8,ctl=.45,fim=.6,cp=.7,fimp=.8,cfg=1.,seed=7,ref=None,grava=None,de=0,pose=None,brim=0,ctlim=None,de_img=None):
        a,b,c,d=s.emb(txt); t=time.time()
        s.R.modo='grava' if grava else 'usa' if ref else None; s.R.nomes=[grava] if grava else ref or []; desl=passos-min(int(passos*forca),passos); s.R.passo=desl; s.R.de=de
        if grava: os.makedirs('ref/'+grava,exist_ok=True)
        def passou(p,i,t_,kw):                                     # ao gravar uma imagem pronta, cada passo parte dela com o ruído daquele passo
            s.R.passo=i+1+desl
            if de_img is not None and i+1<len(p.scheduler.timesteps): kw['latents']=p.scheduler.add_noise(z,torch.randn(z.shape,generator=torch.Generator().manual_seed(seed),dtype=torch.float32),p.scheduler.timesteps[i+1:i+2]).to(T)
            return kw
        v=s.p.vae; g=torch.Generator().manual_seed(seed); x=torch.from_numpy(np.asarray(im.convert('RGB'))).permute(2,0,1)[None].float()/127.5-1
        with torch.no_grad():
            if de_img is not None: x=torch.from_numpy(np.asarray(de_img.convert('RGB').resize(im.size,Image.LANCZOS)).copy()).permute(2,0,1)[None].float()/127.5-1
            z=v.encode(x.to(s.vt)).latent_dist.mode().float()*v.config.scaling_factor; t1=time.time()
            y=s.p(prompt_embeds=a,negative_prompt_embeds=b,pooled_prompt_embeds=c,negative_pooled_prompt_embeds=d,image=z.to(T),control_image=[pose,ctlim or im] if pose else [ctlim or im],control_mode=[0,6] if pose else [6],height=im.height,width=im.width,strength=forca,num_inference_steps=passos,controlnet_conditioning_scale=[cp,ctl] if pose else [ctl],control_guidance_start=[0.,0.] if pose else [0.],control_guidance_end=[fimp,fim] if pose else [fim],guidance_scale=cfg,generator=g,callback_on_step_end=passou,output_type='latent').images; z=y; s.ult=z.float().numpy(); t2=time.time()
            r=v.decode((z.float()/v.config.scaling_factor).to(s.vt)).sample[0].float(); r=Image.fromarray(((r.clamp(-1,1)+1)*127.5).round().byte().permute(1,2,0).numpy())
        print('   codifica',round(t1-t,1),'passos',round(t2-t1,1),'decodifica',round(time.time()-t2,1),flush=True)
        print('  gerou',im.size,round(time.time()-t,1),'s',flush=True); return r
def iguala(C,M,quem):                                        # a mesma luz em todos os quadros: cada pano e a pele vão para a cor que têm no vídeo inteiro
    import filmados as fb; from scipy import ndimage as nd
    can=dict(fb.tons(quem)); can['pele']=can['pele']*.35+fb.linear(np.array([222,172,142.]))*.65; L=fb.linear(C); mt=fb.materiais(C,quem); dentro=nd.distance_transform_edt(M)>1.5; g=np.zeros(C.shape); p=np.zeros(M.shape)+1e-6
    for n in ('calca','camisa','pele'):
        m=mt[n]&M
        if n not in can or (m&dentro).sum()<12: continue
        k=np.clip(can[n]/np.maximum(np.median(L[m&dentro],0),1e-3),.5,3.2); w=nd.gaussian_filter(m.astype(float),1.); g+=k*w[...,None]; p+=w
    um=np.clip(1-p,0,1)[...,None]; g=(g+um*(g/p[...,None] if 0 else 1.25))/(p[...,None]+um); return np.where(M[...,None],np.clip(L*g,0,1)**(1/2.2)*255,C)
from marcas import QUADROS as QD
def ator(k,so=False):
    import filmados as F
    q=F.QUADROS[k]; C=F.quadro(q['t'])
    if k.startswith('duo'):
        C,A,B=F.divide(k,C); M=A if so else A|B; ga,gb=('girl','hero') if k[-1]=='g' else ('hero','girl'); C=iguala(C,A,ga); C=C if so else iguala(C,B,gb)
    else: C,M=F.contorno(C,F.recorte(k,C),q); C=iguala(C,M,q['quem'])
    ys,xs=np.where(M); return C,M,(xs.min(),ys.min(),xs.max()+1,ys.max()+1)
def entrada(k,tam=(640,896),margem=1.12,fundo=158,sig=1.5,sm=1.1,so=False):
    from scipy import ndimage as nd
    C,M,(x0,y0,x1,y1)=ator(k,so); P=60; abraco=so and k.startswith('duo') and int(k.split('.')[1])>3
    if abraco:                                                 # no abraço, o quadro cobre o corpo inteiro, também o que o outro tapa
        q=QD[k]; r_=.075*q['alt']; js=[p for n in ('b1','b2','p1','p2') for p in (q[n] or [])]; x0,y0=min(x0,*[p[0]-r_*.6 for p in js],q['C'][0]-r_),min(y0,q['C'][1]-r_*1.1); x1,y1=max(x1,*[p[0]+r_*.6 for p in js],q['C'][0]+r_),max(y1,*[p[1]+r_*.4 for p in js])
    if (x1-x0)>(y1-y0)*1.05: tam=(896,640)
    W,H=tam; s=min(W/((x1-x0)*margem),H/((y1-y0)*margem)); cx,cy=(x0+x1)/2,(y0+y1)/2; a,b=cx-W/s/2,cy-H/s/2; cx0=(a+P,b+P,a+P+W/s,b+P+H/s)
    amp=lambda v:np.asarray(Image.fromarray(np.pad(v,P,mode='edge').astype(np.float32)).resize((W,H),Image.BICUBIC,box=cx0))
    if k=='hero.walk.3':                                       # a mão de trás, que sobra na frente da calça, sai: vira calça
        import filmados as fb; q=QD[k]; mt=fb.materiais(C,'hero'); Y_,X_=np.mgrid[:M.shape[0],:M.shape[1]]; p,r_=q['b1'],.05*q['alt']; d=np.minimum.reduce([np.hypot(X_-(p[1][0]+(p[2][0]-p[1][0])*t),Y_-(p[1][1]+(p[2][1]-p[1][1])*t)) for t in np.linspace(0,1.15,24)]); z=nd.binary_dilation(M&(Y_>q['Q'][1]-.04*q['alt'])&(Y_<q['Q'][1]+.25*q['alt'])&(C[...,0].astype(int)>C[...,1]*1.02),iterations=1)&(d>r_)&M; C=C.copy(); C[z]=np.median(C[mt['calca']&M],0); QD[k]=dict(q,b2=None); import guia; guia.QUADROS[k]=QD[k]
    # a cor se alisa só dentro do corpo e respeitando os contornos fortes (roupa x pele); a silhueta se alisa à parte
    m=M.astype(float); D=C.astype(float); w=nd.gaussian_filter(m,sig)
    L=np.stack([nd.gaussian_filter(D[...,c]*m,sig)/np.maximum(w,1e-4) for c in range(3)],-1)
    _,(iy,ix)=nd.distance_transform_edt(~M,return_indices=True); L=np.where(M[...,None],L,L[iy,ix]); g=np.stack([amp(L[...,c]) for c in range(3)],-1)
    ms=np.asarray(Image.fromarray(np.pad(nd.gaussian_filter(m,sm),P).astype(np.float32)).resize((W,H),Image.BICUBIC,box=cx0)); al=np.clip((ms-(.6 if k.startswith('girl') or k in SOLO and k[-1]=='g' else .47))*s*.9+.5,0,1)[...,None]
    from guia import retoca
    import filmados as fb                                                  # cada pano com a sua cor e divisa nítida; a sombra é a do vídeo
    dono=[(k[-1]=='g' and 'girl' or 'hero')] if so and k.startswith('duo') else [k.split('.')[0]] if not k.startswith('duo') else []
    for quem in dono:
        mt=fb.materiais(C,quem); ns=[n for n in ('calca','camisa','pele') if n in mt and (mt[n]&M).sum()>20 and n in fb.tons(quem)]
        if len(ns)<2: continue
        def limpo(z):                                              # manchinha isolada de outro pano não conta
            z=nd.binary_opening(z&M); r_,n_=nd.label(z); t=nd.sum(z,r_,range(1,n_+1)) if n_ else [0]; return np.isin(r_,[i+1 for i in range(n_) if t[i]>.012*M.sum()])
        pr=np.stack([amp(nd.gaussian_filter(limpo(mt[n]).astype(float),.9)) for n in ns]); dona=pr.argmax(0); certo=np.clip(pr.max(0)*4-.6,0,1); can=dict(fb.tons(quem)); can['pele']=can['pele']*.35+fb.linear(np.array([222,172,142.]))*.65
        lum=nd.gaussian_filter(fb.linear(g)@np.array([.3,.55,.15]),6)
        for i,n in enumerate(ns):
            z=(dona==i)&(al[...,0]>.5)
            if z.sum()<200: continue
            sombra=np.clip(lum/np.median(lum[z]),.45,1.7)**.7; c=np.clip(can[n]*sombra[...,None],0,1)**(1/2.2)*255; w=(nd.gaussian_filter((dona==i).astype(np.float32),1.)*certo*.85)[...,None]; g=g*(1-w)+c*w
    v=g*al+fundo*(1-al)
    if abraco:
        from guia import completa
        u,w=completa(k,a,b,s,H,W); w=w[...,None]; por=u*w+fundo*(1-w)*1.; v=por if k[-1]=='g' or k in ('duo.7.h','duo.8.h') else np.where(w>0,g*al+(u*1.+fundo*(1-w))*(1-al),v)      # ela, abraçada, aparece aos pedaços no vídeo: a guia é o corpo inteiro redesenhado
    for j in ([k] if so or not k.startswith('duo') else [k[:-1]+'g',k[:-1]+'h']): v=retoca(v,j,a,b,s,fundo)
    return Image.fromarray(np.clip(nd.gaussian_filter(v,(1.2,1.2,0)),0,255).astype(np.uint8)),(a,b,s)
SOLO={'duo.%d.%s'%(i,p) for i in range(9) for p in 'gh'}      # separados no quadro: cada um é gerado sozinho, maior
REF={'hero':('hero.guard.0','ref-hero.webp'),'vil':('vil.guard.0','ref-vil.webp'),'girl':('girl.cheer.0','ref-girl.webp')}      # a imagem aprovada que dá o rosto, o cabelo e a roupa dos outros quadros
def lote(ids,pasta,cfg,semente=7,de=0):
    cfg=dict(cfg); grao=cfg.pop('grao',0)
    from pose import desenha; from frases import FRASE
    os.makedirs(pasta,exist_ok=True); g=None
    def faz(k,sem,**x):
        so=k in SOLO; q=k.split('.')[0]; im,(a,b,s)=entrada(k,so=so)
        ps=desenha(k,a,b,s,*im.size,ks=[k[:-1]+'h',k[:-1]+'g'] if q=='duo' and not so else None,ator=im); txt=PROMPT[({'g':'girl','h':'hero'}[k[-1]] if so else q)].format(p=FRASE[k])
        ini=Image.fromarray(np.clip(np.asarray(im).astype(float)+np.random.default_rng(sem).normal(0,1,(im.height,im.width,1))*grao,0,255).astype(np.uint8)) if grao else im      # um grão na partida vira trama, pele e cabelo; sem ele a imagem sai lisa
        r=g(ini,txt,ctlim=im,pose=ps if cfg.get('cp',.7)>0 else None,seed=sem,**x,**cfg); arq=f'{pasta}/{k}'; np.savez(arq+'.npz',z=g.ult.astype(np.float32),m=[a,b,s],tam=im.size); r.save(arq+'.png.tmp','PNG'); os.rename(arq+'.png.tmp',arq+'.png'); print(k,flush=True)
    for k in ids:
        if os.path.exists(f'{pasta}/{k}.png'): continue
        g=g or G(); q=k.split('.')[0]; quem=['hero','girl'] if q=='duo' and k not in SOLO else [{'g':'girl','h':'hero'}[k[-1]] if q=='duo' else q]
        for n in quem:                                            # a referência vem primeiro e deixa gravado o que a rede viu nela
            r,sr=REF[n]
            if not os.path.exists(f'ref/h6-{n}/ok'):
                im,(a,b,s_)=entrada(r); g(im,PROMPT[n].format(p=FRASE[r]),pose=desenha(r,a,b,s_,*im.size,ator=im),seed=7,grava='h6-'+n,de_img=Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'alta',sr)),forca=1.,passos=cfg['passos'],ctl=.5,fim=.6); open(f'ref/h6-{n}/ok','w').close()
        if not os.path.exists(f'{pasta}/{k}.png'): faz(k,semente,ref=[f'h6-{n}' for n in quem],de=de)
if __name__=='__main__':
    from pose import QUADROS
    ids=[k for k in QUADROS if not (k.startswith('duo') and k not in SOLO and k[-1]=='g')]; pre=tuple(sys.argv[2:]); ids=[k for k in ids if not pre or k.startswith(pre)]
    lote(ids,sys.argv[1],json.loads(os.environ.get('CFG','{"forca":0.8,"passos":5,"ctl":0.5,"fim":0.5,"cp":0,"grao":18}')),int(os.environ.get('SEM','7')),int(os.environ.get('DE','0')))
