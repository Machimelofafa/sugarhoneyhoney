"""Monta index.html: casca (src/shell-topo.html) + cenário + atlas de atores + olhos do título + peças extras do cenário
+ planos fechados + logotipo + créditos (+ música, se houver atlas/musica.*) + módulos src/js/NN-*.js em ordem."""
import json, base64
from pathlib import Path

aqui = Path(__file__).parent
at = aqui / 'atlas'
casca = (aqui / 'src' / 'shell-topo.html').read_text(encoding='utf-8')
cenario = json.loads((aqui / 'cenario.json').read_text(encoding='utf-8'))
dataurl = lambda p, tipo: f'data:{tipo};base64,' + base64.b64encode(p.read_bytes()).decode()

atlas = json.loads((at / 'atlas.json').read_text(encoding='utf-8'))
cenario['atlas'] = {
    'px': atlas['px'],
    'sprites': {k: {c: v[c] for c in ('x', 'y', 'w', 'h', 'ax', 'ay', 'f')} for k, v in atlas['sprites'].items()},
    'img': dataurl(at / 'atlas.png', 'image/png'),
}
olhos = json.loads((at / 'olhos.json').read_text(encoding='utf-8'))
olhos['img'] = dataurl(at / 'olhos.png', 'image/png')
cenario['olhos'] = olhos          # faixa dos olhos da abertura para a tela-título (ferramentas/video/olhos.py)
cenario['extra'] = json.loads((at / 'extra.json').read_text(encoding='utf-8'))      # grade, alçapão, raio, estouro
closes = json.loads((at / 'closes.json').read_text(encoding='utf-8'))
closes['img'] = dataurl(at / 'closes.png', 'image/png')
cenario['closes'] = closes        # planos fechados da montagem (ferramentas/video/closes.py)
logo = json.loads((at / 'logo.json').read_text(encoding='utf-8'))
logo['img'] = dataurl(at / 'logo.jpg', 'image/jpeg')
cenario['logo'] = logo
cenario['creditos'] = json.loads((at / 'creditos.json').read_text(encoding='utf-8'))
musica = sorted(at.glob('musica.*'))
if musica:                        # áudio da abertura (uso pessoal): toca na abertura, na fase e no fim
    tipo = {'.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.webm': 'audio/webm'}[musica[0].suffix]
    cenario['musica'] = dataurl(musica[0], tipo)

hd = json.loads((at / 'hd.json').read_text(encoding='utf-8'))      # cenário com os pixels do vídeo (ferramentas/hd/cenario_hd.py)
hd['placa'] = dataurl(at / 'placa.webp', 'image/webp'); hd['img'] = dataurl(at / 'pecas.webp', 'image/webp')
cenario['hd'] = hd
# do cenário antigo o jogo só usa o contorno das chamas e do jacaré (é o que machuca) e as casas dos corações
cenario.pop('base'); cenario.pop('conv')
cenario['layers'] = {k: cenario['layers'][k] for k in ('fire', 'croc')}
cenario['extra'] = {k: cenario['extra'][k] for k in ('raio', 'impacto')}

dados = json.dumps(cenario, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
js = '\n'.join(p.read_text(encoding='utf-8') for p in sorted((aqui / 'src' / 'js').glob('[0-9]*.js')))
html = casca.replace('__CENARIO__', dados) + "\n<script>\n(() => {\n'use strict';\n" + js + "\n})();\n</script>\n"
(aqui / 'index.html').write_text(html, encoding='utf-8')
print('index.html:', len(html), 'bytes')

# ---------- versão 3D: 3d/index.html ----------
# É o mesmo jogo, com os mesmos dados e módulos; só a saída muda (85-saida e 99-main dão lugar aos módulos de src3d/js).
# De dados, ela troca a folha dos atores pelos quadros inteiros do vídeo com profundidade (ferramentas/filmados), o vídeo do letreiro final pelos
# contornos das letras e leva a mais o relevo dos planos fechados e dos olhos (ferramentas/relevo/relevo.py).
s3 = aqui / 'src3d'
cenario['relevo'] = {k: dataurl(at / f'{k}.png', 'image/png') for k in ('olhos_z',)}
cenario['logo3d'] = json.loads((at / 'logo3d.json').read_text(encoding='utf-8'))
cenario['filmados'] = {'cor': dataurl(s3 / 'filmados.webp', 'image/webp'), 'prof': dataurl(s3 / 'filmados_z.webp', 'image/webp'), 'q': json.loads((s3 / 'filmados.json').read_text(encoding='utf-8')),
                       'rosto': dataurl(s3 / 'cabecas.webp', 'image/webp'), 'cab': json.loads((s3 / 'cabecas.json').read_text(encoding='utf-8'))}
cenario['chaves'] = {**json.loads((s3 / 'planos.json').read_text(encoding='utf-8')), 'c': json.loads((s3 / 'planos_corpos.json').read_text(encoding='utf-8')), **{k: dataurl(s3 / f'planos_{k}.webp', 'image/webp') for k in ('mov', 'z')},
                     **{k: [dataurl(s3 / f'planos{n}{e}.webp', 'image/webp') for n in range(2)] for k, e in (('cor', ''), ('rec', '_rec'))}}      # as fotos vão em duas folhas de até 4096 px, o limite de muito celular
cenario['closes']['img'] = dataurl(s3 / 'planos_fundo.webp', 'image/webp')      # os mesmos planos, sem as figuras pequenas da beira e da água
cenario['atlas'].pop('img'); cenario['logo']['img'] = ''; cenario['hd'].pop('placa')
trocas = json.loads((s3 / 'casca.json').read_text(encoding='utf-8'))      # o que muda na página: [trecho do original, trecho novo]
for de, para in trocas:
    assert casca.count(de) == 1, f'casca.json: trecho não encontrado (ou repetido) em shell-topo.html: {de!r}'
    casca = casca.replace(de, para)
mods = sorted([p for p in (aqui / 'src' / 'js').glob('[0-9]*.js') if p.stem not in ('85-saida', '99-main')] + list((s3 / 'js').glob('[0-9]*.js')), key=lambda p: p.name)
dados = json.dumps(cenario, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/')
html = casca.replace('__CENARIO__', dados) + "\n<script>\n(() => {\n'use strict';\n" + '\n'.join(p.read_text(encoding='utf-8') for p in mods) + "\n})();\n</script>\n"
(aqui / '3d').mkdir(exist_ok=True); (aqui / '3d' / 'index.html').write_text(html, encoding='utf-8')
print('3d/index.html:', len(html), 'bytes')
