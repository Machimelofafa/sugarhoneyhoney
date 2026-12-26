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
# A lógica é a mesma (os módulos de src/js listados aqui); cenário, atores, câmera e saída são os de src3d/js.
# De dados, só o que ela usa: contorno das chamas e do jacaré, tempos dos planos, letreiros, modelos e a música.
s3 = aqui / 'src3d'
comuns = ('30-audio', '40-fase', '50-heroi', '60-inimigos', '65-montagem', '67-letreiros', '70-logica', '84-textos', '90-entrada')
dados3 = {
    'pal': cenario['pal'], 'layers': cenario['layers'], 'closes': {'planos': {k: {'a': v['a'], 'b': v['b']} for k, v in closes['planos'].items()}},
    'logo': {'a': logo['a']}, 'creditos': cenario['creditos'],
    'modelos': {k: json.loads((at / 'modelos3d' / f'{k}.json').read_text(encoding='utf-8')) for k in ('hero', 'vil', 'girl', 'croc')},   # ferramentas/3d/esculpir.mjs
    'logo3d': json.loads((at / 'modelos3d' / 'logo.json').read_text(encoding='utf-8')),                                              # ferramentas/3d/logo.mjs
}
if musica: dados3['musica'] = cenario['musica']
mods = sorted([aqui / 'src' / 'js' / f'{n}.js' for n in comuns] + list((s3 / 'js').glob('[0-9]*.js')), key=lambda p: p.name)
html = ((s3 / 'shell.html').read_text(encoding='utf-8').replace('__DADOS__', json.dumps(dados3, separators=(',', ':'), ensure_ascii=False).replace('</', '<\\/'))
        + '<script>\n' + (s3 / 'vendor' / 'tres.min.js').read_text(encoding='utf-8') + '\n</script>\n'
        + "<script>\n(() => {\n'use strict';\n" + '\n'.join(p.read_text(encoding='utf-8') for p in mods) + '\n})();\n</script>\n')
(aqui / '3d').mkdir(exist_ok=True); (aqui / '3d' / 'index.html').write_text(html, encoding='utf-8')
print('3d/index.html:', len(html), 'bytes')
