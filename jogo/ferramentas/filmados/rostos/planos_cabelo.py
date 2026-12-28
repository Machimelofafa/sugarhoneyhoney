# o herói nos planos fechados com um corte de cabelo só: refaz a foto inteira, de leve, presa aos pontos do rosto e à identidade
#   planos_cabelo.py entrada saida forca plano:quadro ...      entrada: a pasta que saiu de planos_rosto.py; SEM: a semente
import planos_rosto as B; from planos_rosto import *
ent,out,forca,*T=sys.argv[1:]; os.makedirs(out,exist_ok=True); E={q:rosto(Image.open(f'{S}/ret/{r}.png'))['e'] for q,r in RET.items()}; B.E=E
g=Motor(uni=False,idn=True); g.p=ImgId(**g.p.components); g.p.set_progress_bar_config(disable=True)
CAB='short dark brown hair with a neat classic side part, trimmed sides and nape, no strands on the face, clean-shaven'
DE={'rosto2:409':'photo from behind of the head and neck of a slender white man, 30 years old, seen from behind his left ear, face turned away, bare neck and bare shoulder, no hands, '+CAB}
for a in T:
    n,i=a.split(':'); d=f'{out}/{n}.{i}.png'; src=f'{ent}/{n}.{i}.png'; src=src if os.path.exists(src) and a not in('rosto2:409','rosto:328') else f'{R0}/alta/planos/{n}.{i}.webp'; im=Image.open(src).convert('RGB'); W0,H0=im.size; k=(832*832/(W0*H0))**.5; W,H=[int(round(v*k/8))*8 for v in (W0,H0)]; rec=im.resize((W,H),Image.LANCZOS); _,m,L=acha(rec); costas=a in DE
    txt=DE.get(a) or 'profile photo of the head of a slender white man, 30 years old, '+CAB+', '+{'impacto':'eyes closed, head thrown back, pained grimace, yellow t-shirt','rosto':'tense, one bare naked forearm raised beside the face, bare hand on the forehead, no sleeves, bare shoulders'}.get(n,EXP.get(n,''))+', bare neck, plain grey background, soft studio light, natural skin texture, sharp focus'
    kp=None if L is None or costas else L['k']-m; e=E['hero']; p_,n_,pp,np_=g.emb(txt,NEG+', long hair, beard, mohawk, earring, sleeve, jacket, shirt cuff'); g.p.set_ip_adapter_scale(.35 if costas else .8); tk=g.tokens(e,1.); f0=g.idn.__class__.forward; t=time.time()
    def fwd(self,*x,**kk): kk['encoder_hidden_states']=tk; return f0(self,*x,**kk)
    g.idn.forward=fwd.__get__(g.idn); ctl=pontos(kp,W,H) if kp is not None else Image.new('RGB',(W,H))
    r=g.p(prompt_embeds=p_,negative_prompt_embeds=n_,pooled_prompt_embeds=pp,negative_pooled_prompt_embeds=np_,image=rec,control_image=ctl,width=W,height=H,strength=float(forca),num_inference_steps=10,guidance_scale=1.,controlnet_conditioning_scale=.65 if kp is not None else 0.,ip_adapter_image_embeds=g.face(e,1.),generator=torch.Generator().manual_seed(int(os.environ.get('SEM','5')))).images[0]
    r=r.resize((W0,H0),Image.LANCZOS); r.save(d); f=acha(r)[2]; print(n,i,'refez',round(time.time()-t),'s','semelhança %.2f'%(nn(f['e'])@nn(e)) if f else 'sem rosto',flush=True)
