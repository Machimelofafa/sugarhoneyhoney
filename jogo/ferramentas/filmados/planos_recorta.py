# recorte da pessoa nas chaves dos planos fechados (SAM 2.1) → pasta/plano.quadro.rec.png
#   python3 planos_recorta.py pasta
import sys,os,glob,json,time,numpy as np,torch
torch.set_num_threads(int(os.environ.get('TH','4')))
from PIL import Image
from scipy import ndimage as nd
from planos import q,pessoa
def espalha(m,k):                                               # k pontos bem dentro da mancha e longe uns dos outros
    d=nd.distance_transform_edt(np.pad(m,1))[1:-1,1:-1]; d=np.minimum(d,4); P=[]
    for _ in range(k):
        if d.max()<1.4: break
        y,x=np.unravel_index(d.argmax(),d.shape); P.append((x+.5,y+.5)); Y,X=np.mgrid[:d.shape[0],:d.shape[1]]; d=d*np.clip(np.hypot(X-x,Y-y)/8-.25,0,1)
    return P
if __name__=='__main__':
    from transformers import Sam2Model
    pasta=sys.argv[1]; mod=Sam2Model.from_pretrained(os.environ.get('SAM2','facebook/sam2.1-hiera-large')).eval(); MED,DES=np.array([.485,.456,.406],np.float32),np.array([.229,.224,.225],np.float32)
    for f in sorted(glob.glob(pasta+'/*.json')):
        k=os.path.basename(f)[:-5]
        if os.path.exists(f'{pasta}/{k}.rec.png') or not os.path.exists(f'{pasta}/{k}.png'): continue
        if k.startswith('faixa'): continue                    # os olhos do título ocupam a imagem inteira
        t=time.time(); n,i=k.split('.'); r=json.load(open(f)); im=Image.open(f'{pasta}/{k}.png').convert('RGB'); W,H=im.size; z=pessoa(n,int(i))[r[1]:r[3],r[0]:r[2]]
        if z.mean()>.985: Image.fromarray(np.full((H,W),255,np.uint8)).save(f'{pasta}/{k}.rec.png'); print(k,'inteiro'); continue
        L=max(W,H); Q=Image.new('RGB',(L,L),(110,110,110)); Q.paste(im,(0,0)); Q=Q.resize((1024,1024),Image.BICUBIC); s=1024/L; sx,sy=W/(r[2]-r[0])*s,H/(r[3]-r[1])*s; pos,neg=espalha(z,9),espalha(~z,5); g=nd.gaussian_filter(z.astype(float),1.); Z=np.asarray(Image.fromarray(g.astype(np.float32)).resize((round(W*s/4),round(H*s/4)),Image.BICUBIC)); mi=np.full((256,256),-10.,np.float32); mi[:Z.shape[0],:Z.shape[1]]=np.clip((Z-.5)*24,-10,10)
        e=dict(pixel_values=torch.from_numpy(((np.asarray(Q,np.float32)/255-MED)/DES).transpose(2,0,1)[None]),input_points=torch.tensor([[[[x*sx,y*sy] for x,y in pos+neg]]],dtype=torch.float32),input_labels=torch.tensor([[[1]*len(pos)+[0]*len(neg)]]))
        with torch.no_grad(): d=dict(image_embeddings=mod.get_image_embeddings(e['pixel_values']),input_points=e['input_points'],input_labels=e['input_labels'],multimask_output=False); o=mod(**d,input_masks=torch.from_numpy(mi)[None,None]); o=mod(**d,input_masks=o.pred_masks[:,0].float())
        lo=torch.nn.functional.interpolate(o.pred_masks[0].float(),size=(L,L),mode='bicubic')[0,0].numpy()[:H,:W]; m=1/(1+np.exp(-np.clip(lo*1.5,-20,20))); Image.fromarray((m*255).astype(np.uint8)).save(f'{pasta}/{k}.rec.png'); a=np.asarray(Image.fromarray(z).resize((W,H),0)); print(k,'acordo %.3f'%((a&(m>.5)).sum()/max((a|(m>.5)).sum(),1)),round(time.time()-t,1),flush=True)
