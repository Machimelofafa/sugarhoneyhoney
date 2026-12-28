# põe as três bocas na mesma foto e escreve o caminho da janela (o do vídeo, em olhos_pan.json) → alta/planos/olhos.0/1/2.webp e olhos.json
#   olhos_monta.py foto.png boca      foto: a de olhos_base.py; boca: o nome de saída que se deu a olhos_boca.py
import sys,os,json,numpy as np; AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI+'/..'); from PIL import Image; from scipy import ndimage as nd; from olhos_iris import tinge; from planos import q,CL
R=AQUI+'/../alta/planos/'; a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); H,W=a.shape[:2]; Y,X=np.mgrid[:H,:W]
F=[tinge(a,[(238,340,41),(672,341,41)])]
for n in ('meia','aberta'):
    r=np.asarray(Image.open(f'{sys.argv[2]}.{n}.rede.png').convert('RGB')).astype(float); m=np.clip(1.25-np.hypot((X-453)/250,(Y-872)/210),0,.2)*5; m=nd.gaussian_filter(m,9)*(Y>655+0*X); m=nd.gaussian_filter(m,5); borda=(m>.05)&(m<.5); r=np.clip(r+(np.median(F[0][borda],0)-np.median(r[borda],0)),0,255); F.append(np.clip(F[0]*(1-m[...,None])+r*m[...,None],0,255).astype(np.uint8))
for i,f in enumerate(F):                                        # o fundo cinza que sobra dos lados do queixo vira pele
    g=f.astype(float); s_=(g.max(-1)-g.min(-1))/(g.max(-1)+1); m=nd.binary_dilation(nd.binary_opening((s_<.16)&(g.mean(-1)>90)&(Y>600)&((X<200)|(X>680)),iterations=1),iterations=16); m&=(Y>600)&((X<230)|(X>650)); _,(iy,ix)=nd.distance_transform_edt(m,return_indices=True); e=nd.gaussian_filter(g[iy,ix],(9,9,0)); w=nd.gaussian_filter(m.astype(float),4)[...,None]; w=np.maximum(w,m[...,None]); F[i]=np.clip(g*(1-w)+e*w,0,255).astype(np.uint8)
for i,f in enumerate(F): Image.fromarray(f).save(f'{R}olhos.{i}.webp',quality=92,method=6)
p=json.load(open(AQUI+'/olhos_pan.json')); U=sorted(map(int,p)); v=np.array([p[str(i)] for i in U]); v=np.maximum.accumulate(nd.gaussian_filter1d(v,1.1,mode='nearest')); JAN=600; jh=JAN*448/528; lin28=jh/28; y0=342-.49*jh; fim=868-.62*jh; ys=y0+v/v.max()*(fim-y0); x0=451-JAN/2
quad={str(i):(0 if i<93 else 1 if i<95 else 2,round(x0,1),round(float(y),1)) for i,y in zip(U,ys)}
# a cor média da pele: a do vídeo sobre a da foto, na mesma janela
lin=lambda u:(np.asarray(u,float)/255)**2.2; T=[]
for i in (70,90,100): C=q('olhos',i)[0][:,2:50]; b,x,y=quad[str(i)]; g=F[b][int(y):int(y+jh),int(x):int(x+JAN)]; pele=lambda c:(c[...,0]>c[...,2]*1.08)&(c[...,0]<c[...,1]*1.75)&(c.mean(-1)>np.percentile(c.mean(-1),45)); T.append(np.median(lin(C[pele(C.astype(float))]),0)/np.median(lin(g[pele(g.astype(float))]),0))
tom=np.mean(T,0); print('tom',T,tom); json.dump(dict(pontos=[[238,342],[672,343],[453,610],[285,803],[624,804]],fotos=['olhos.0','olhos.1','olhos.2'],larg=W,alt=H,janela=JAN,tom=[round(float(t),3) for t in tom],quadros=quad),open(R+'olhos.json','w')); print(ys[[0,-1]],jh)
