# move o olhar: numa faixa de olhos (1088 × 320) recorta cada íris, refaz o branco por baixo e a põe adiante, sempre atrás das pálpebras
import json,sys; import numpy as np; from PIL import Image; from scipy import ndimage as nd
def abertura(im,ol):                                            # o que é olho entre as pálpebras: polígono marcado à mão, com a borda macia
    m=Image.new('L',(im.shape[1]*2,im.shape[0]*2)); from PIL import ImageDraw; ImageDraw.Draw(m).polygon([(x*2,y*2) for x,y in ol['fenda']],fill=255); return nd.gaussian_filter(np.asarray(m.resize((im.shape[1],im.shape[0]),Image.BOX)).astype(float)/255,1.4)
def move(im,olhos,d,sobe=0):
    im=im.astype(float); Y,X=np.mgrid[:im.shape[0],:im.shape[1]]; out=im.copy()
    for o in olhos:
        cx,cy,r=o['iris']; F=abertura(im,o); dx=d*o.get('k',1); R=np.hypot(X-cx,Y-cy); iris=np.clip((r+3.5-R)/5,0,1)      # a íris com o anel escuro
        # o branco por baixo: o que se vê em volta continua para dentro, com a sombra da pálpebra de cima
        dentro=F>.6; topo=np.where(dentro.any(0),dentro.argmax(0),0); prof=(Y-topo[None])/(r*1.5); luz=np.clip(.52+.62*np.clip(prof,0,1)**.7,0,1.06); claro=nd.gaussian_filter(im.mean(-1),2); ve=(dentro&(R>r+9)&(claro>im[dentro&(R>r+9)].mean()*.86)).astype(float); G=lambda v:nd.gaussian_filter(v,(r*.32,r*.42)); W=np.stack([G(im[...,c]/luz*ve)/(G(ve)+1e-4) for c in range(3)],-1)*luz[...,None]
        falta=np.clip((r+16-R)/14,0,1)*dentro; falta=np.maximum(falta,iris)[...,None]; base=im*(1-falta)+W*falta
        # a íris, na claridade que tinha embaixo da pálpebra, no lugar novo; o brilho da luz quase não anda
        sx=np.clip(X-dx,0,im.shape[1]-1); sy=np.clip(Y-sobe,0,im.shape[0]-1); mv=np.stack([nd.map_coordinates(im[...,c],(sy,sx),order=1) for c in range(3)],-1); m2=nd.map_coordinates(iris,(sy,sx),order=1)
        # o pedaço de íris que estava coberto pela pálpebra: completa com a cor do mesmo raio
        cob=nd.map_coordinates(F,(sy,sx),order=1); R2=np.hypot(X-dx-cx,Y-sobe-cy); perfil=np.array([np.median(im[(np.abs(R-q)<2.5)&(F>.9)],0) if ((np.abs(R-q)<2.5)&(F>.9)).sum()>4 else [40,34,32] for q in range(int(r)+8)]); cheio=perfil[np.clip(R2,0,int(r)+7).astype(int)]*np.clip(luz,.4,1)[...,None]; mv=mv*cob[...,None]+cheio*(1-cob[...,None])
        novo=base*(1-m2[...,None])+mv*m2[...,None]; out=out*(1-F[...,None])+novo*F[...,None]
    return np.clip(out,0,255).astype(np.uint8)
if __name__=='__main__':
    ent,marc,out=sys.argv[1:4]; im=np.asarray(Image.open(ent).convert('RGB')); O=json.load(open(marc)); d=float(sys.argv[4])
    L=[Image.fromarray(move(im,O,v)) for v in (d,0,-d)]; r=Image.new('RGB',(im.shape[1],im.shape[0]*3+8)); [r.paste(l,(0,i*(im.shape[0]+4))) for i,l in enumerate(L)]; r.save(out)
