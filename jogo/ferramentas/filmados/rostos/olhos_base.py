# a moça bem de perto numa foto só, da franja ao queixo: dela saem o plano dos olhos e da boca (a câmera desce pelo mesmo rosto) e a faixa do título.
#   olhos_base.py saida semente ...
from motor import *
S=os.environ.get('TRABALHO','.'); W,H=896,1120; cx,cy,u=448,341,234; K=[(cx-u,cy),(cx+u,cy),(cx,cy+262),(cx-u*.74,cy+468),(cx+u*.74,cy+468)]
TX='extreme close-up photo of the face of a white woman, 30 years old, looking straight at the camera, dark brown straight bangs above the eyebrows, natural eye makeup, red lipstick, lips slightly parted, face filling the whole frame, soft frontal light, sharp focus, detailed irises, natural skin texture'
if __name__=='__main__':
    g=Motor(uni=False,idn=True); e=rosto(Image.open(S+'/ret/girl.3.png'))['e']; g.emb(TX); import gc,ctypes; g.p.text_encoder=g.p.text_encoder_2=None; gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0); g.p.vae.enable_tiling()
    for s_ in sys.argv[2:]:
        r=g.txt(TX,e,pontos(K,W,H),W,H,cfg=1.,seed=int(s_)); r.save(f'{sys.argv[1]}.{s_}.png'); f=rosto(r); print(s_,'semelhança',None if f is None else round(float(f['e']@e/np.linalg.norm(f['e'])/np.linalg.norm(e)),2),None if f is None else f['k'].round().tolist(),flush=True)
