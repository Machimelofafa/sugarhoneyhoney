# a mesma rede de imagem de gera.py (RealVisXL Lightning + ControlNet Union), agora com um adaptador de identidade: todo rosto sai da mesma pessoa
import os,sys,time,numpy as np,torch
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from PIL import Image
from diffusers import StableDiffusionXLControlNetUnionImg2ImgPipeline as Img, StableDiffusionXLControlNetPipeline as Txt, ControlNetUnionModel, ControlNetModel, AutoencoderKL, DPMSolverMultistepScheduler
from ident import M as MOD, rosto
T=torch.bfloat16; torch.set_num_threads(4)
NEG='tattoo, painting, cartoon, 3d render, pixelated, mosaic, blurry, jpeg artifacts, nude, deformed, extra fingers'
class Motor:
    def __init__(s,uni=True,idn=False):
        t=time.time(); vae=AutoencoderKL.from_pretrained(MOD+'/vae',torch_dtype=T); s.uni=ControlNetUnionModel.from_pretrained(MOD+'/uni',torch_dtype=T) if uni else None; s.idn=ControlNetModel.from_pretrained(MOD+'/iid/cn',torch_dtype=T) if idn else None
        s.p=(Img if uni else Txt).from_pretrained(MOD+'/xl',controlnet=s.uni or s.idn,vae=vae,torch_dtype=T,variant='fp16'); p=s.p; p.set_progress_bar_config(disable=True); p.vae.enable_slicing()
        p.scheduler=DPMSolverMultistepScheduler(beta_start=.00085,beta_end=.012,beta_schedule='scaled_linear',num_train_timesteps=1000,timestep_spacing='trailing',algorithm_type='dpmsolver++',final_sigmas_type='zero',lower_order_final=True,euler_at_final=True)
        sd=torch.load(MOD+'/iid/ip-adapter.bin',map_location='cpu',weights_only=True); p.load_ip_adapter(sd,subfolder=None,weight_name=None,image_encoder_folder=None); del sd
        p.unet.to(dtype=T,memory_format=torch.channels_last); s.e={}; print('carregou',round(time.time()-t),flush=True)
    def emb(s,txt,neg=NEG):
        k=(txt,neg)
        if k not in s.e:
            with torch.no_grad(): s.e[k]=s.p.encode_prompt(txt,device='cpu',num_images_per_prompt=1,do_classifier_free_guidance=True,negative_prompt=neg)
        return s.e[k]
    def face(s,e,cfg): v=torch.from_numpy(np.asarray(e,np.float32)).reshape(1,1,1,512).to(T); return [torch.cat([torch.zeros_like(v),v]) if cfg>1 else v]
    def tokens(s,e,cfg):                                           # o que o adaptador diz do rosto, para a rede de pontos (IdentityNet)
        with torch.no_grad(): r=s.p.unet.encoder_hid_proj(s.face(e,cfg))[0]; return r.reshape(r.shape[0],-1,r.shape[-1])
    def txt(s,txt,e,kps,w,h,passos=8,cfg=1.5,seed=1,ip=.8,cn=.8,neg=NEG):
        t=time.time(); a,b,c,d=s.emb(txt,neg); s.p.set_ip_adapter_scale(ip); tk=s.tokens(e,cfg); f0=s.idn.__class__.forward
        def fwd(self,*x,**k): k['encoder_hidden_states']=tk; return f0(self,*x,**k)
        s.idn.forward=fwd.__get__(s.idn)
        r=s.p(prompt_embeds=a,negative_prompt_embeds=b,pooled_prompt_embeds=c,negative_pooled_prompt_embeds=d,image=kps,width=w,height=h,num_inference_steps=passos,guidance_scale=cfg,controlnet_conditioning_scale=cn,ip_adapter_image_embeds=s.face(e,cfg),generator=torch.Generator().manual_seed(seed)).images[0]; print('gerou',round(time.time()-t,1),'s',flush=True); return r
    def img(s,im,txt,e,modo,ctl,forca=.6,passos=8,cfg=1.,seed=1,ip=.8,cn=.5,ate=.8,neg=NEG,mask=None):
        # modo: 0 pose, 1 profundidade, 2 traço, 3 borda, 4 normal, 5 recorte, 6 azulejo; ctl: imagem ou lista
        t=time.time(); a,b,c,d=s.emb(txt,neg); s.p.set_ip_adapter_scale(ip if e is not None else 0.); e=np.zeros(512) if e is None else e; modo=modo if isinstance(modo,list) else [modo]; ctl=ctl if isinstance(ctl,list) else [ctl]; n=len(modo); f=lambda v:v if isinstance(v,list) else [v]*n
        r=s.p(prompt_embeds=a,negative_prompt_embeds=b,pooled_prompt_embeds=c,negative_pooled_prompt_embeds=d,image=im,control_image=ctl,control_mode=modo,width=im.width,height=im.height,strength=forca,num_inference_steps=passos,guidance_scale=cfg,controlnet_conditioning_scale=f(cn),control_guidance_start=[0.]*n,control_guidance_end=f(ate),ip_adapter_image_embeds=s.face(e,cfg),generator=torch.Generator().manual_seed(seed)).images[0]; print('gerou',im.size,round(time.time()-t,1),'s',flush=True); return r
def pontos(kps,w,h):                                              # os cinco pontos do rosto (olhos, nariz, boca) desenhados como a IdentityNet espera
    import cv2,math; C=[(255,0,0),(0,255,0),(0,0,255),(255,255,0),(255,0,255)]; o=np.zeros((h,w,3)); k=np.array(kps)
    for i,j in ((0,2),(1,2),(3,2),(4,2)):
        x,y=k[[i,j],0],k[[i,j],1]; l=math.hypot(x[0]-x[1],y[0]-y[1]); an=math.degrees(math.atan2(y[0]-y[1],x[0]-x[1])); pol=cv2.ellipse2Poly((int(x.mean()),int(y.mean())),(int(l/2),4),int(an),0,360,1); o=cv2.fillConvexPoly(o.copy(),pol,C[i])
    o=(o*.6).astype(np.uint8)
    for i,(x,y) in enumerate(k): o=cv2.circle(o.copy(),(int(x),int(y)),10,C[i],-1)
    return Image.fromarray(o)
