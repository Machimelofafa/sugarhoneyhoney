from motor import *; import json
R=np.load(os.environ.get('TRABALHO','.')+'/antes.npy',allow_pickle=True).item(); OUT=os.environ.get('TRABALHO','.')+'/ret'; os.makedirs(OUT,exist_ok=True)
nn=lambda v:v/np.linalg.norm(v)
def media(*ks): V=[R[k][1] for k in ks]; m=sum(nn(v) for v in V); return nn(m)*np.mean([np.linalg.norm(v) for v in V])
E={'hero':media('P.rosto.342','P.impacto.63'),'vil':media('vil.guard.1','vil.kick.0'),'girl':media('P.sorriso.161','P.surpresa.380')}
TX={'hero':'photo of a slender white man, 30 years old, clean-shaven, short dark brown hair neatly combed, plain golden yellow crew neck t-shirt',
 'vil':'photo of a muscular white man, 40 years old, clean-shaven, very short light brown buzz cut hair, bare shoulders','girl':'photo of a white woman, 30 years old, dark brown chin-length bob haircut with straight bangs, natural makeup, rose lipstick, hot pink sleeveless dress with round neckline'}
FIM=', passport photo, head and shoulders, facing the camera straight on, neutral calm expression, closed mouth, plain light grey background, soft even frontal light, sharp focus'
g=Motor(uni=False,idn=True); W,H=832,1024; cx,cy,u=W/2,470,62      # olhos à altura certa, rosto de frente
K=[(cx-u*1.0,cy-40),(cx+u*1.0,cy-40),(cx,cy+42),(cx-u*.8,cy+110),(cx+u*.8,cy+110)]; im=pontos(K,W,H)
for sem in (3,11):
    for q in ('hero','girl','vil'):
        r=g.txt(TX[q]+FIM,E[q],im,W,H,seed=sem); r.save(f'{OUT}/{q}.{sem}.png'); f=rosto(r); print(q,sem,'semelhança',round(float(nn(f['e'])@nn(E[q])),2) if f else None,flush=True)
np.save(OUT+'/ids.npy',E,allow_pickle=True)
