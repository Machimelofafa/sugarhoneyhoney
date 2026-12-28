# malha do busto + retrato → cabeça vestida: projeta o retrato na frente e refaz os lados e as costas, tudo da mesma pessoa
import os,sys,time,numpy as np,cv2,trimesh
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
from ident import ses,rosto
S=os.environ.get('TRABALHO','.'); ESC=1.05
def gira(ang,elev=0):
    a,e=np.radians(ang),np.radians(elev); return np.array([[1,0,0],[0,np.cos(e),-np.sin(e)],[0,np.sin(e),np.cos(e)]])@np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
class Cabeca:
    def __init__(s,n):
        s.n=n; f=f'{S}/ret/{n}.limpa.npz'
        if not os.path.exists(f):
            m=trimesh.load(f'{S}/ret/{n}.ply',process=True); p=max(m.split(only_watertight=False),key=lambda q:len(q.faces)); trimesh.smoothing.filter_taubin(p,iterations=4); np.savez(f,v=p.vertices,f=p.faces,n=p.vertex_normals)
        d=np.load(f); s.v,s.f,s.nv=d['v'].astype(np.float32),d['f'],d['n'].astype(np.float32)
        r=np.random.default_rng(1); k=9; b=r.dirichlet((1,1,1),k).astype(np.float32); b[0]=1/3; T=s.v[s.f]; N=s.nv[s.f]; s.P=np.concatenate([np.einsum('j,ijk->ik',w,T) for w in b]+[s.v]); s.N=np.concatenate([np.einsum('j,ijk->ik',w,N) for w in b]+[s.nv]); s.N/=np.linalg.norm(s.N,axis=1,keepdims=True)+1e-9
    def ve(s,ang,n=1024,elev=0):                                # qual ponto aparece em cada ponto da imagem (vista reta) e a profundidade
        R=gira(ang,elev); p=s.P@R.T; x=np.clip(((p[:,0]/ESC+1)*n/2).astype(int),0,n-1); y=np.clip(((1-p[:,1]/ESC)*n/2).astype(int),0,n-1); i=y*n+x; z=np.full(n*n,-9.,np.float32); np.maximum.at(z,i,p[:,2]); q=np.full(n*n,-1); o=np.where(p[:,2]>=z[i]-1e-6)[0]; q[i[o]]=o
        z=z.reshape(n,n); q=q.reshape(n,n)
        for _ in range(4):                                      # furos: o vizinho mais à frente
            F=q<0; Z=np.stack([np.roll(z,d,(0,1)) for d in ((0,1),(0,-1),(1,0),(-1,0))]); Q=np.stack([np.roll(q,d,(0,1)) for d in ((0,1),(0,-1),(1,0),(-1,0))]); k=Z.argmax(0); c=(Q>=0).sum(0)>=3; m=F&c; q[m]=np.take_along_axis(Q,k[None],0)[0][m]; z[m]=np.take_along_axis(Z,k[None],0)[0][m]
        return q,z
    def sombreada(s,ang,n=1024):
        q,z=s.ve(ang,n); g=np.full((n,n),200.); m=q>=0; N=s.N[q[m]]@gira(ang).T; g[m]=60+180*np.clip(N@np.array([-.25,.35,.9]),0,1); return np.repeat(g[...,None],3,2).astype(np.uint8),q
def marcos(im):                                                 # 106 marcos do rosto
    f=rosto(Image.fromarray(im)); b=f['b']; c=(b[:2]+b[2:])/2; e=192/(max(b[2:]-b[:2])*1.5); A=np.array([[e,0,96-c[0]*e],[0,e,96-c[1]*e]],np.float32); x=cv2.warpAffine(im,A,(192,192),borderValue=(150,150,150)).astype(np.float32).transpose(2,0,1)[None]
    s=ses('2d106det'); p=s.run(None,{s.get_inputs()[0].name:x})[0].reshape(-1,2); return ((p+1)*96-A[:,2])/e
def contorno(m,c,ang):                                          # onde o raio que sai de c deixa a silhueta
    r=[]; h,w=m.shape
    for a in ang:
        d=np.arange(0,900); x=(c[0]+np.cos(a)*d).astype(int); y=(c[1]-np.sin(a)*d).astype(int); ok=(x>=0)&(x<w)&(y>=0)&(y<h); v=np.where(ok&(m[np.clip(y,0,h-1),np.clip(x,0,w-1)]>0))[0]; r.append((c[0]+np.cos(a)*v[-1],c[1]-np.sin(a)*v[-1]))
    return np.array(r)
def projeta(n,ver=False):
    t=time.time(); C=Cabeca(n); foto=np.asarray(Image.open(f'{S}/ret/{n}.png').convert('RGB')); alfa=np.asarray(Image.open(f'{S}/ret/{n}.rec.png'))[...,3]; alfa=np.vstack([alfa,np.repeat(alfa[-1:],foto.shape[0]-alfa.shape[0],0)])
    g,q=C.sombreada(0); a,b=marcos(g),marcos(foto); print(n,'marcos',np.abs(a-a.mean(0)).max(0).round(),np.abs(b-b.mean(0)).max(0).round())
    M,_=cv2.estimateAffinePartial2D(a.astype(np.float32),b.astype(np.float32),method=cv2.LMEDS); an=np.radians(np.arange(8,173,6)); ca=a.mean(0)-[0,20]; cb=M[:,:2]@ca+M[:,2]; sa=contorno(q>=0,ca,an); sb=contorno(alfa>128,cb,an); 
    X=np.vstack([a,sa]); Y=np.vstack([b,sb]); lin=(M[:,:2]@X.T).T+M[:,2]; k=np.unique(X.round(1),axis=0,return_index=True)[1]; rb=RBFInterpolator(X[k],(Y-lin)[k],smoothing=60,kernel='thin_plate_spline',neighbors=None)
    g=np.stack(np.meshgrid(np.arange(0,1024,16),np.arange(0,1024,16)),-1).reshape(-1,2).astype(float); d=np.clip(rb(g),-45,45).reshape(64,64,2).astype(np.float32); d=cv2.resize(d,(1024,1024),interpolation=cv2.INTER_CUBIC); xy=np.stack(np.meshgrid(np.arange(1024),np.arange(1024)),-1).astype(np.float32); mp=xy@M[:,:2].T.astype(np.float32)+M[:,2].astype(np.float32)+d
    lisa=foto.copy(); f=(alfa>200).astype(np.uint8); lab=cv2.cvtColor(foto,cv2.COLOR_RGB2LAB).astype(np.float32); fundo=np.median(lab[:300,:120].reshape(-1,3),0); perto=cv2.erode(f,np.ones((61,61)))==0; f[perto&(np.linalg.norm((lab-fundo)*[.6,1.6,1.6],axis=-1)<16)]=0; f=cv2.erode(cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((5,5))),np.ones((7,7))); lisa=preenche(lisa,f)      # o fundo cinza não pode vazar para o cabelo
    frente=cv2.remap(lisa,mp[...,0],mp[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); print('residuo',np.abs(Y-lin).mean().round(1),round(time.time()-t,1),'s'); return C,frente,q
def preenche(im,m):
    from scipy.ndimage import distance_transform_edt as D
    i=D(m==0,return_distances=False,return_indices=True); return im[i[0],i[1]]
if __name__=='__main__':
    L=[]
    for n in sys.argv[1:]:
        C,f,q=projeta(n); Image.fromarray(f).save(f'{S}/ret/{n}.frente.png'); k=q>=0; o=f.copy(); o[~k]=90; g,_=C.sombreada(0); foto=np.asarray(Image.open(f'{S}/ret/{n}.png').convert('RGB').resize((832,1024))); L.append(np.hstack([foto,o,g]))
    cv2.imwrite(S+'/m2.jpg',cv2.resize(np.vstack(L),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)[...,::-1])
