# leva as imagens escolhidas de uma pasta de trabalho para alta/, em WebP, com o recorte e o relevo medidos (o que filmados.py e planos_folhas.py leem)
#   python3 guarda.py pasta              corpos (id.png, id.npz, id.med.npz)          python3 guarda.py --planos pasta       planos fechados
import sys,os,glob,json,shutil,numpy as np
from PIL import Image
from scipy import ndimage as nd
AQUI=os.path.dirname(os.path.abspath(__file__)); ALTA=os.path.join(AQUI,'alta')
def corpos(pasta):
    arq=ALTA+'/lugar.json'; L=json.load(open(arq)) if os.path.exists(arq) else {}
    for f in sorted(glob.glob(pasta+'/*.med.npz')):
        k=os.path.basename(f)[:-8]; m=np.load(f); r=m['m_'+k].astype(np.int16); z=m['z'].astype(np.float32); perto=nd.binary_dilation(r>-20,iterations=10); z0,z1=float(z[perto].min()),float(z[perto].max()); q=np.round((np.clip(z,z0,z1)-z0)/(z1-z0)*255); _,(iy,ix)=nd.distance_transform_edt(~perto,return_indices=True); q=q[iy[:,:1]*0+iy,ix]; q=np.where(perto,q,0)
        M=np.stack([np.where(perto,np.clip(r,-80,80),-80)+128,q,q*0],-1).astype(np.uint8); Image.open(f'{pasta}/{k}.png').convert('RGB').save(f'{ALTA}/{k}.webp',quality=90,method=6); Image.fromarray(M).save(f'{ALTA}/{k}.med.webp',lossless=True,quality=100,method=6); L[k]=[round(float(v),4) for v in np.load(f'{pasta}/{k}.npz')['m']]+[round(z0,4),round(z1,4)]
    json.dump(dict(sorted(L.items())),open(arq,'w'),indent=0)
def planos(pasta):
    usa={f'{n}.{i}' for n,v in json.load(open(AQUI+'/chaves.json')).items() for i in v}|{f'faixa.{k}' for k in range(5)}
    for f in sorted(glob.glob(pasta+'/*.json')):
        k=os.path.basename(f)[:-5]
        if k not in usa: continue
        Image.open(f'{pasta}/{k}.png').convert('RGB').save(f'{ALTA}/planos/{k}.webp',quality=90,method=6); shutil.copy(f,f'{ALTA}/planos/{k}.json')
        for e in ('rec','cor'):
            if os.path.exists(f'{pasta}/{k}.{e}.png'): Image.open(f'{pasta}/{k}.{e}.png').save(f'{ALTA}/planos/{k}.{e}.webp',lossless=e=='cor',quality=100 if e=='cor' else 90,method=6)
if __name__=='__main__':
    os.makedirs(ALTA+'/planos',exist_ok=True); planos(sys.argv[2]) if sys.argv[1]=='--planos' else corpos(sys.argv[1])
