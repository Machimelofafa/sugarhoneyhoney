# para cada imagem gerada: recorte fino do ator (SAM 2.1) e relevo (Depth Anything V2 Small, Apache 2.0) → pasta/id.med.npz
#   python3 mede.py pasta [ids]        depois, python3 guarda.py pasta leva tudo para alta/
import sys, os, glob, time, numpy as np, torch
from PIL import Image
torch.set_num_threads(int(os.environ.get('TH','4')))
from transformers import Sam2Model, Sam2Processor, AutoModelForDepthEstimation
from pose import pontos, QUADROS
def principal(pasta,ids):
    mod=Sam2Model.from_pretrained(os.environ.get('SAM2','facebook/sam2.1-hiera-large')).eval(); pr=Sam2Processor.from_pretrained(os.environ.get('SAM2','facebook/sam2.1-hiera-large')); da=AutoModelForDepthEstimation.from_pretrained(os.environ.get('RELEVO','depth-anything/Depth-Anything-V2-Small-hf')).eval()
    for k in ids:
        arq=f'{pasta}/{k}'; t=time.time(); im=Image.open(arq+'.png').convert('RGB'); a,b,s=np.load(arq+'.npz')['m']; W,H=im.size; L=max(W,H); q=Image.new('RGB',(L,L),(110,110,110)); q.paste(im,(0,0)); q=q.resize((1024,1024),Image.BICUBIC); f=1024/L
        junto=False; alvos=[k]; w=lambda p:[(p[0]-a)*s*f,(p[1]-b)*s*f]; out={}
        J={n:pontos(n) for n in alvos}; meio=lambda p,i,j,u=.5:(p[i][0]+(p[j][0]-p[i][0])*u,p[i][1]+(p[j][1]-p[i][1])*u)
        for n in alvos:
            p=J[n]; pos=[(QUADROS[n]['C'][0]+.5,QUADROS[n]['C'][1]+.5)]+[meio(p,i,j,u) for i,j,u in ((1,8,.45),(1,11,.45),(8,9,.6),(9,10,.6),(11,12,.6),(12,13,.6),(2,3,.6),(3,4,.6),(5,6,.6),(6,7,.6)) if i in p and j in p]
            neg=[(QUADROS[o]['C'][0]+.5,QUADROS[o]['C'][1]+.5) for o in alvos if o!=n]+[meio(J[o],1,8,.5) for o in alvos if o!=n and 8 in J[o]]; cantos=[(W*f*x,H*f*y) for x,y in ((.03,.04),(.97,.04),(.97,.96),(.03,.96),(.6,.12))] if n=='hero.swim.0' else []      # meio corpo num quadro largo: os cantos são fundo
            xs=[w(v)[0] for v in p.values()]; ys=[w(v)[1] for v in p.values()]; r=QUADROS[n]['alt']*.1*s*f; bx=[max(0,min(xs)-r),max(0,min(ys)-r),min(W*f,max(xs)+r),min(H*f,max(ys)+r)]
            if not junto: bx=[max(0,min(bx[0],W*f*.04)),max(0,min(bx[1],H*f*.03)),max(bx[2],W*f*.96),max(bx[3],H*f*.97)]
            i=pr(images=q,input_points=[[[w(v) for v in pos+neg]+[list(v) for v in cantos]]],input_labels=[[[1]*len(pos)+[0]*(len(neg)+len(cantos))]],input_boxes=[[bx]],return_tensors='pt')
            with torch.no_grad():
                e=mod.get_image_embeddings(i['pixel_values']); d=dict(image_embeddings=e,input_points=i['input_points'],input_labels=i['input_labels'],input_boxes=i['input_boxes'],multimask_output=False); r1=mod(**d); r1=mod(**d,input_masks=r1.pred_masks[:,0].float())
            lo=torch.nn.functional.interpolate(r1.pred_masks[0].float(),size=(L,L),mode='bicubic')[0,0].numpy()[:H,:W]; out['m_'+n]=np.clip(lo*8,-127,127).astype(np.int8)
        x=torch.from_numpy(np.asarray(im.resize((round(W/14*.95)*14,round(H/14*.95)*14),Image.BICUBIC)).copy()).permute(2,0,1).float()/255; x=(x-torch.tensor([.485,.456,.406])[:,None,None])/torch.tensor([.229,.224,.225])[:,None,None]
        with torch.no_grad(): z=da(pixel_values=x[None]).predicted_depth
        out['z']=torch.nn.functional.interpolate(z[None],size=(H,W),mode='bicubic')[0,0].numpy().astype(np.float16); np.savez_compressed(arq+'.med.npz',**out); print(k,round(time.time()-t,1),flush=True)
if __name__=='__main__':
    pasta=sys.argv[1]; ids=[os.path.basename(f)[:-4] for f in sorted(glob.glob(pasta+'/*.png'))]; ids=[k for k in ids if (not sys.argv[2:] or k in sys.argv[2:]) and (sys.argv[2:] or not os.path.exists(f'{pasta}/{k}.med.npz'))]; principal(pasta,ids)
