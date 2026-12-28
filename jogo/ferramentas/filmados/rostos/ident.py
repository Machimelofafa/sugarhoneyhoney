# identidade de um rosto: acha (SCRFD), alinha e mede (glintr100). Serve para conferir se dois quadros mostram a mesma pessoa
import numpy as np, cv2, onnxruntime as ort, os
M=os.environ.get('MODELOS','modelos')
_s={}
def ses(n):
    if n not in _s: o=ort.SessionOptions(); o.intra_op_num_threads=4; _s[n]=ort.InferenceSession(f'{M}/face/{n}.onnx',o,providers=['CPUExecutionProvider'])
    return _s[n]
def acha(im,lim=.35,lado=640):
    im=np.asarray(im.convert('RGB'))[...,::-1]; h,w=im.shape[:2]; r=lado/max(h,w); a=cv2.resize(im,(round(w*r),round(h*r))); t=np.zeros((lado,lado,3),np.uint8); t[:a.shape[0],:a.shape[1]]=a
    x=((t.astype(np.float32)-127.5)/128)[...,::-1].transpose(2,0,1)[None]; s=ses('scrfd_10g_bnkps'); o=s.run(None,{s.get_inputs()[0].name:x}); B=[]
    for i,st in enumerate((8,16,32)):
        sc=o[i].reshape(-1); bb=o[i+3].reshape(-1,4)*st; kp=o[i+6].reshape(-1,10)*st; n=lado//st; c=np.stack(np.mgrid[:n,:n][::-1],-1).reshape(-1,2)*st; c=np.repeat(c,2,0).astype(float)
        for j in np.where(sc>lim)[0]: B.append((float(sc[j]),np.concatenate([c[j]-bb[j,:2],c[j]+bb[j,2:]])/r,(kp[j].reshape(5,2)+c[j])/r))
    B.sort(key=lambda b:-b[0]); L=[]
    for b in B:
        if all(iou(b[1],l[1])<.4 for l in L): L.append(b)
    return L
def iou(a,b): i=max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1])); f=lambda q:(q[2]-q[0])*(q[3]-q[1]); return i/(f(a)+f(b)-i+1e-6)
DST=np.array([[38.2946,51.6963],[73.5318,51.5014],[56.0252,71.7366],[41.5493,92.3655],[70.7299,92.2041]],np.float32)
def mede(im,kps):
    A,_=cv2.estimateAffinePartial2D(kps.astype(np.float32),DST,method=cv2.LMEDS); c=cv2.warpAffine(np.asarray(im.convert('RGB')),A,(112,112)); x=((c.astype(np.float32)-127.5)/127.5).transpose(2,0,1)[None]; s=ses('glintr100'); return s.run(None,{s.get_inputs()[0].name:x})[0][0]
def rosto(im,qual=0):
    from PIL import Image
    p=max(im.size)//4; g=Image.new('RGB',(im.width+2*p,im.height+2*p),(150,152,156)); g.paste(im,(p,p)); L=acha(g)
    if len(L)<=qual: return None
    s,b,k=sorted(L,key=lambda l:-(l[1][2]-l[1][0])*(l[1][3]-l[1][1]))[qual]; return dict(s=s,b=b-p,k=k-p,e=mede(g,k))
n=lambda v:v/np.linalg.norm(v)
