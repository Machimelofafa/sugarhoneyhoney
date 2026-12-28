# para onde está virado o rosto em cada um dos 69 quadros: casa os marcos do rosto do quadro com os da malha da mesma pessoa
import sys,json; from cabeca import *; from scipy.optimize import least_squares
R0=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); sys.path.insert(0,R0); os.environ.setdefault('TRABALHO','/tmp'); from marcas import QUADROS; from filmados import LUGAR,UNID,PASSO
FJ=json.load(open(R0+'/../../src3d/filmados.json')); MALHA={'hero':'hero.11','girl':'girl.3','vil':'vil.3'}
def rot(y,p,r): cy,sy,cp,sp,cr,sr=np.cos(y),np.sin(y),np.cos(p),np.sin(p),np.cos(r),np.sin(r); return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
def marcos3(n):
    f=f'{S}/ret/{n}.marcos.npy'
    if not os.path.exists(f): C=Cabeca(n); g,q=C.sombreada(0); m=marcos(g); i=q[np.clip(m[:,1].astype(int),0,1023),np.clip(m[:,0].astype(int),0,1023)]; X=C.P[i]; X[i<0]=np.nan; np.save(f,X)
    return np.load(f)
def casa(X,p):                                                  # p: x para a direita, y para cima
    X=X.astype(float); p=p.astype(float); k=np.arange(33,106); k=k[~np.isnan(X[k,0])&(X[k,2]>.2)]; X=X[k]; p=p[k]; u=np.ptp(p,0).max(); best=None
    def f(v): q=X@rot(*v[:3]).T; return np.concatenate([((v[3]*q[:,0]+v[4]-p[:,0])/u),((v[3]*q[:,1]+v[5]-p[:,1])/u),[.05*v[1],.05*v[2]]])
    for y in (-1.3,-.6,0,.6,1.3):
        r=least_squares(f,[y,0,0,u,*p.mean(0)],loss='soft_l1',f_scale=.05)
        if best is None or r.cost<best.cost: best=r
    return best.x,best.cost
if __name__=='__main__':
    out={}
    for k,q in QUADROS.items():
        if not os.path.exists(f"{S}/ret/{MALHA[q['quem']]}.ply"): continue
        x,y,e,_,_=LUGAR[k]; im=Image.open(f'{R0}/alta/{k}.webp').convert('RGB'); f=(85/106 if k.startswith('duo') else UNID[q['quem']]/q['alt'])/PASSO; esc=f/e; a=FJ[k]['a']; cx,cy=((q['C'][0]+.5-x)*e,(q['C'][1]+.5-y)*e); r=.1*q['alt']*e; bx=[int(cx-r*1.6),int(cy-r*1.6),int(cx+r*1.6),int(cy+r*1.6)]; c=im.crop(bx); z=640/c.width; c=c.resize((640,640),Image.LANCZOS); d=rosto(c); X=marcos3(MALHA[q['quem']]) if MALHA[q['quem']] else None
        if d is None or d['s']<.5: out[k]=None; print(k,q['vista'],q['olha'],'sem rosto',None if d is None else round(d['s'],2)); continue
        m=marcos(np.asarray(c)); px=np.stack([bx[0]+m[:,0]/z,bx[1]+m[:,1]/z],1); pt=np.stack([(px[:,0]*esc-a[0])*PASSO,(a[1]-px[:,1]*esc)*PASSO],1); v,cu=casa(X,pt); out[k]=[*v.tolist(),cu]; print(k,q['vista'],q['olha'],'yaw %d pit %d rol %d esc %.2f pos %.1f %.1f C %s erro %.4f s %.2f'%(*np.degrees(v[:3]),*v[3:],FJ[k]['c'],cu,d['s']),flush=True)
    json.dump(out,open(S+'/poses.json','w'))
