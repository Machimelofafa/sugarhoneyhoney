# o resto dos planos fechados: a folha do vídeo sem as figuras pequenas, o relevo com a marca de quem é gente e o lugar dos corpos
#   python3 planos_fundo.py [pasta de saída]        grava planos_fundo.webp, planos_z.webp e planos_corpos.json em src3d/
import sys,json,numpy as np,cv2
from PIL import Image
from scipy import ndimage as nd
import planos as cl; from planos import CL,POS,IMG,Z,q,pessoa
from planos_corpos import cam,corpos,F
def corpo_de(n,i):                                              # que corpo do jogo é o de cada instante (casa.py mediu; aqui, escolhido à vista)
    if n=='beira':
        for a,k,v,s in ((424,'girl.pose.0',0,.33),(426,'duo.1.g',1,.41),(432,'duo.3.g',0,.41),(440,'girl.fright.0',0,.33),(450,'girl.cheer.2',0,.33),(452,'girl.edge.0',0,.33),(454,'girl.cheer.1',0,.33),(458,'girl.edge.0',0,.33),(460,'girl.cheer.1',0,.33),(999,'girl.cheer.0',0,.33)):
            if i<a: return k,v,s
    if 207<=i<=216: return 'hero.climb.0',0,.36
    if 217<=i<=231: return 'hero.swim.0',0,.42
def relevo_olhos():                                             # o plano dos olhos é uma janela que desce por uma foto só: o relevo é o do rosto dessa foto, visto pela mesma janela
    import os; f=cl.AQUI+'/alta/planos/olhos.json'
    if not os.path.exists(f): return {}
    j=json.load(open(f)); a,b,nariz,c,d=np.array(j['pontos'],float); u=b[0]-a[0]; meio=(a[0]+b[0])/2; jan=j['janela']; jh=jan*28/48; g=lambda X,Y,x,y,sx,sy:np.exp(-((X-x)/(sx*u))**2-((Y-y)/(sy*u))**2); saida={}
    for i,(_,x0,y0) in j['quadros'].items():
        X,Y=np.meshgrid(x0+(np.arange(52)-2+.5)*jan/48,y0+(np.arange(28)+.5)*jh/28); bo=(c+d)/2
        z=128-62*np.clip(np.abs(X-meio)/(u*.98),0,1.3)**2.2+16*g(X,Y,meio,a[1]-.26*u,.7,.1)+30*np.exp(-((X-meio)/(.12*u))**2)*np.clip((Y-a[1]+.2*u)/(nariz[1]-a[1]+.2*u),0,1)**1.4*(Y<nariz[1]+.02*u)+44*g(X,Y,nariz[0],nariz[1],.17,.16)-15*g(X,Y,a[0],a[1],.27,.13)-15*g(X,Y,b[0],b[1],.27,.13)+20*g(X,Y,bo[0],bo[1],.3,.16)+14*g(X,Y,bo[0],bo[1]+.5*u,.26,.17)
        saida[int(i)]=np.clip(np.round(z),60,235).astype(np.uint8)
    return saida
def principal(saida):
    B={**corpos('beira'),**corpos('agua')}; img=IMG.copy(); zz=np.zeros(Z.shape+(3,),np.uint8); zz[...,0]=Z; fig={}; RO=relevo_olhos()
    for n,p in CL.items():
        u=sorted(set(p['q'])); h,w=p['ny'],p['nx']
        if n not in ('agua','beira'):
            for i in u:
                if cl.sujo(n,i): x,y=POS[i]; img[y:y+h,x:x+w],zz[y:y+h,x:x+w,0]=q(n,i)      # sem o que o vídeo deixou de quadros anteriores
                if n=='casal' and i<505:                          # os dois ainda longe: são os corpos do jogo, e o fundo continua atrás deles
                    x,y=POS[i]; C=q(n,i)[0].astype(float); r_,g_,b_=C[...,0],C[...,1],C[...,2]; Y,X=np.mgrid[:h,:w]; g=nd.binary_dilation(((r_>b_*1.05)&(r_>50)&(g_>30)|(g_>r_*1.3)&(g_>b_*.8)&(g_>45)|(r_>80)&(b_>50)&(g_<45)|(r_>b_*1.3)&(g_>b_*1.1)&(r_>40))&(X>48)&(X<78)&(Y>6)&(Y<39),iterations=2)&(X>46)&(X<80)&(Y>5)&(Y<40)
                    for j in range(h):
                        k=np.where(g[j])[0]
                        if len(k): bom=np.where(~g[j])[0]; C[j,k]=np.stack([np.interp(k,bom,C[j,bom,c]) for c in range(3)],-1)
                    img[y:y+h,x:x+w]=C; zz[y:y+h,x:x+w,0]=np.where(g,0,zz[y:y+h,x:x+w,0]); fig[i]=['duo.8',0,66.4,22.6,.34]; continue
                m=pessoa(n,i); x,y=POS[i]; s=np.s_[y:y+h,x:x+w]; z=zz[s][...,0].copy()
                if m.any(): bom=m&(z>=60); _,(iy,ix)=nd.distance_transform_edt(~bom,return_indices=True) if bom.any() else (0,(np.mgrid[:h,:w])); z=np.where(m&(z<60),z[iy,ix],z); z=np.where(m&(z<60),(90+60*np.tanh(nd.distance_transform_edt(np.pad(m,((0,9),(9,9)),mode='edge'))[:h,9:-9]/6)).astype(np.uint8),z)      # onde o relevo não tinha ninguém
                z=RO.get(i,z) if n=='olhos' else z; zz[s][...,0]=z; ff=cl.na_frente(n,i)
                if n=='casal' and i>519 and m.any(): z5=np.maximum(q(n,519)[1],60); z=np.where(cl.pessoa(n,519)&~ff,z5,z); zz[s][...,0]=z      # o relevo dos dois é o mesmo até o coração cobrir tudo
                zz[s][...,1]=np.where(ff,30,(m|(cl.pessoa(n,519) if n=='casal' and i>519 else m))*255+(cl.sobra_de(n,i)&~m)*80*(not(n=='casal' and i>519))) if m.any() else 0
            continue
        L=[]; T0=[]
        for i in u:
            T=cam(q(n,i)[0],n)
            if n=='beira' and i>426: T[cl.sobra()]=0
            c=corpo_de(n,i)
            if not c: continue
            k,vira,s=c; C,M,alt=B[k]; ys,xs=np.where(M); A=cam(C,n)[ys.min():ys.max()+1,xs.min():xs.max()+1]; a=A[:,::-1] if vira else A; sx=s*p['P'][1]/p['P'][0]; a=cv2.resize(a.copy(),(round(a.shape[1]*sx),round(a.shape[0]*s)),interpolation=cv2.INTER_AREA); ah,aw=a.shape[:2]; P=max(ah,aw); Tp=np.pad(T,((P,P),(P,P),(0,0))); r=sum(cv2.filter2D(Tp[...,j].copy(),-1,a[...,j].copy(),borderType=cv2.BORDER_CONSTANT,anchor=(0,0)) for j in range(a.shape[2]))[:Tp.shape[0]-ah+1,:Tp.shape[1]-aw+1]
            if L and L[-1][1]==k: Y,X=np.mgrid[:r.shape[0],:r.shape[1]]; r=r*np.exp(-(((X-P-L[-1][5])/6)**2+((Y-P-L[-1][6])/9)**2)/2)      # não salta de um quadro para o outro
            y,x=np.unravel_index(r.argmax(),r.shape); L.append([i,k,vira,s,sx,int(x-P),int(y-P)]); T0.append(M[ys.min():ys.max()+1,xs.min():xs.max()+1][:,::-1 if vira else 1])
        tapa={i:np.zeros((h,w),bool) for i in u}
        for (i,k,vira,s,sx,x,y),m in zip(L,T0):
            q_=F.QUADROS[k]; ys,xs=np.where(B[k][1]); qx,qy=q_['Q'][0]+.5-xs.min(),q_['Q'][1]+.5-ys.min(); W=xs.max()+1-xs.min(); qx=W-qx if vira else qx; un=q_['alt']/(77 if k.startswith('girl') else 85) if not k.startswith('duo') else 106/85; fig[i]=[k,vira,round(x+qx*sx,2),round(y+qy*s,2),round(un*s,4)]
            g=cv2.resize(m.astype(np.uint8).copy(),(round(m.shape[1]*sx),round(m.shape[0]*s)),interpolation=cv2.INTER_AREA)>0; t=tapa[i]; y0,x0=max(y,0),max(x,0); y1,x1=min(y+g.shape[0],h),min(x+g.shape[1],w)
            if y1>y0 and x1>x0: t[y0:y1,x0:x1]|=g[y0-y:y1-y,x0-x:x1-x]
        for i in u:
            t=cam(q(n,i)[0],n).max(-1)>0; z=q(n,i)[1]; perto=nd.binary_dilation(tapa[i],iterations=3); tapa[i]=nd.binary_dilation(tapa[i]|(t&perto)|((z>=30)&perto),iterations=2)
            if fig.get(i): tapa[i]|=nd.binary_dilation(cl.miudo(n,i,*q(n,i)),np.ones((3,3)),iterations=2)
            if n=='beira' and i>=424: tapa[i]|=nd.binary_dilation(cl.sobra(),iterations=2)
            if n=='agua': tapa[i]|=nd.binary_dilation((z>=30)&(np.mgrid[:h,:w][0]<45),iterations=1)
        # o fundo atrás de quem saiu: a mediana do trecho em que a câmera está parada; no raio, o quadro mais próximo em que o ponto aparece
        P={}; seg=[(420,431),(440,468),(432,439)] if n=='beira' else [(204,240)]; Yy,Xx=np.mgrid[:h,:w]
        for s0,s1 in seg:
            us=[i for i in u if s0<=i<=s1]; D={i:q(n,i)[0].astype(float) for i in us}; tp={i:nd.binary_dilation(tapa[i],iterations=1 if n=='beira' and i<424 else 3)|(nd.binary_dilation((cam(D[i],n).max(-1)>0)&(Yy<48),iterations=2) if n=='beira' else False) for i in us}
            if s0!=432:
                V=np.stack([np.where(tp[i][...,None],np.nan,D[i]) for i in us]); import warnings; warnings.simplefilter('ignore'); med=np.nanmedian(V[:4] if s0==420 else V,0); med=np.where(np.isnan(med),np.nanmedian(V,0),med); med=np.where(np.isnan(med)&(Yy<40)[...,None],P[420],med) if 420 in P else med; buraco=np.isnan(med[...,0])
                if buraco.any(): _,(iy,ix)=nd.distance_transform_edt(buraco,return_indices=True); med=med[iy,ix]
                plate=P[s0]=med
            for i in us:
                x,y=POS[i]; C=D[i].copy()
                if n=='agua': cx=[fig[j][2] for j in us if j in fig]; caixa=(Xx>min(cx)-14)&(Xx<max(cx)+16)&(Yy<33); r,g,b=C[...,0],C[...,1],C[...,2]; espuma=(b>130)&(r>70)&(g<r*1.3)&(Yy>18); troca=(caixa&~espuma)|tp[i]&~espuma; C[troca]=plate[troca]
                elif s0==432:
                    amarelo=nd.binary_dilation((C[...,0]>110)&(C[...,1]>C[...,0]*.86)&(C[...,2]<110),iterations=2); f=tp[i]&~(amarelo&~nd.binary_dilation(cl.sobra(),iterations=3)); C[f]=P[440][f]
                else: C=plate
                img[y:y+h,x:x+w]=np.clip(np.round(C),0,255); z=Z[y:y+h,x:x+w]; zz[y:y+h,x:x+w,0]=np.where(tp[i]|((np.abs(C-D[i]).max(-1)>24)),0,z) if n=='beira' else np.where((caixa&(z>=20))|tp[i],0,z)
    Image.fromarray(img).save(f'{saida}/planos_fundo.webp',lossless=True,quality=100,method=6); Image.fromarray(zz).save(f'{saida}/planos_z.webp',lossless=True,quality=100,method=6); json.dump(fig,open(f'{saida}/planos_corpos.json','w'),separators=(',',':'))
    import os; print([os.path.getsize(f'{saida}/{a}')//1024 for a in ('planos_fundo.webp','planos_z.webp','planos_corpos.json')],'KB',len(fig))
if __name__=='__main__':
    from planos import SRC3D; principal(sys.argv[1] if len(sys.argv)>1 else SRC3D)
