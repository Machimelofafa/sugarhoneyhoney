# retrato de frente → malha do busto (Hunyuan3D-2mini-turbo), em CPU
import sys,types,time,os,numpy as np,torch,cv2
import torch.nn.functional as NF, transformers
from PIL import Image
S=os.environ.get('TRABALHO','.'); torch.set_num_threads(4)
tv=types.ModuleType('torchvision'); T=types.ModuleType('torchvision.transforms')
class IM: BILINEAR=0
class Resize:
    def __init__(s,n,i=None,antialias=True): s.n=n
    def __call__(s,x): return x if x.shape[-1]==s.n else NF.interpolate(x.float(),size=(s.n,s.n),mode='bilinear',antialias=True,align_corners=False).to(x.dtype)
class CenterCrop:
    def __init__(s,n): pass
    def __call__(s,x): return x
class Normalize:
    def __init__(s,mean,std): s.m,s.d=[torch.tensor(v).view(1,3,1,1) for v in (mean,std)]
    def __call__(s,x): return (x-s.m.to(x))/s.d.to(x)
class Compose:
    def __init__(s,l): s.l=l
    def __call__(s,x):
        for f in s.l: x=f(x)
        return x
T.Resize,T.CenterCrop,T.Normalize,T.Compose,T.InterpolationMode=Resize,CenterCrop,Normalize,Compose,IM; tv.transforms=T
from transformers import Dinov2Model, Dinov2Config, CLIPVisionModelWithProjection, CLIPVisionConfig   # antes do remendo
import diffusers.utils.import_utils, diffusers.utils.torch_utils, diffusers.configuration_utils, diffusers.schedulers.scheduling_utils
sys.modules['torchvision']=tv; sys.modules['torchvision.transforms']=T; PM=types.ModuleType('pymeshlab'); PM.MeshSet=object; sys.modules['pymeshlab']=PM
sys.path.insert(0,S+'/modelos/hycod')
import hy3dgen.shapegen.pipelines as P
from hy3dgen.shapegen.models.autoencoders import ShapeVAE
# os pesos do Dinov2 usam os nomes antigos; esta versão da biblioteca mudou os nomes e partiu a primeira camada do SwiGLU em duas
def nomes(sd):
    r={}
    for k,v in sd.items():
        if '.encoder.layer.' in k:
            k=k.replace('attention.attention.query','attention.q_proj').replace('attention.attention.key','attention.k_proj').replace('attention.attention.value','attention.v_proj').replace('attention.output.dense','attention.o_proj').replace('mlp.weights_out','mlp.down_proj')
            if 'mlp.weights_in' in k: a,b=v.chunk(2,0); r[k.replace('weights_in','gate_proj')]=a; r[k.replace('weights_in','up_proj')]=b; continue
        r[k]=v
    return r
_l=torch.nn.Module.load_state_dict
torch.nn.Module.load_state_dict=lambda self,sd,*a,**k:_l(self,nomes(sd) if any('mlp.weights_in' in q for q in sd) else sd,*a,**k)
def recorta(n):                                                # fundo liso → transparente
    im=cv2.imread(f'{S}/ret/{n}.png'); h,w=im.shape[:2]; m=np.full((h,w),cv2.GC_PR_FGD,np.uint8); lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32)
    b=np.concatenate([lab[:int(h*.55),:int(w*.12)].reshape(-1,3),lab[:int(h*.55),-int(w*.12):].reshape(-1,3),lab[:int(h*.06)].reshape(-1,3)]); d=np.linalg.norm((lab-b.mean(0))/np.maximum(b.std(0),3),axis=-1); m[d<2.6]=cv2.GC_PR_BGD; m[:int(h*.05)]=cv2.GC_BGD; m[:int(h*.55),:int(w*.1)]=cv2.GC_BGD; m[:int(h*.55),-int(w*.1):]=cv2.GC_BGD; m[int(h*.35):int(h*.62),int(w*.4):int(w*.6)]=cv2.GC_FGD; m[int(h*.93):,int(w*.2):int(w*.8)]=cv2.GC_FGD
    a=np.zeros((1,65)); c=np.zeros((1,65)); cv2.grabCut(im,m,None,a,c,6,cv2.GC_INIT_WITH_MASK); f=((m==1)|(m==3)).astype(np.uint8); n_,l,st,_=cv2.connectedComponentsWithStats(f); f=(l==1+st[1:,4].argmax()).astype(np.uint8); f=cv2.GaussianBlur(cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((5,5)))*255,(0,0),1.2)
    o=np.dstack([im[...,::-1],f])[:int(h*.80)]; Image.fromarray(o).save(f'{S}/ret/{n}.rec.png'); return Image.fromarray(o)
if __name__=='__main__':
    ns=sys.argv[1:]; ims=[recorta(n) for n in ns]
    if os.environ.get('SO'): sys.exit()
    t=time.time(); c=S+'/modelos/hy/'; p=P.Hunyuan3DDiTFlowMatchingPipeline.from_single_file(c+'hunyuan3d-dit-v2-mini-turbo/model.fp16.safetensors',c+'hunyuan3d-dit-v2-mini-turbo/config.yaml',device='cpu',dtype=torch.bfloat16,use_safetensors=True)
    p.vae=ShapeVAE.from_single_file(c+'hunyuan3d-vae-v2-mini-turbo/model.fp16.safetensors',c+'hunyuan3d-vae-v2-mini-turbo/config.yaml',device='cpu',dtype=torch.float32,use_safetensors=True); p.vae.enable_flashvdm_decoder(mc_algo='mc'); print('carregou',round(time.time()-t),flush=True)
    f0=p.vae.forward; p.vae.forward=lambda x:f0(x.float())
    for n,im in zip(ns,ims):
        t=time.time(); m=p(image=im,num_inference_steps=8,guidance_scale=5.,octree_resolution=320,num_chunks=20000,generator=torch.Generator().manual_seed(7),enable_pbar=False)[0]; m.export(f'{S}/ret/{n}.ply'); print(n,m.vertices.shape,m.faces.shape,m.bounds.round(2).tolist(),round(time.time()-t),'s',flush=True)
