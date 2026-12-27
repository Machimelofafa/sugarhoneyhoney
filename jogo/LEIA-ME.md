# Jogo da abertura de "Despedida de Solteiro" (1992)

Recriação pessoal do videogame fictício da abertura da novela. Os atores (herói, vilão, moça e o abraço final) são
recortes do próprio vídeo, redesenhados ao vivo no efeito de mosaico do original; o cenário vem de `cenario.json`;
os olhos da tela-título são os blocos do mosaico da própria abertura.

Percurso (o da abertura): píer → fosso de fogo (três chamas sobem e descem em onda; passe quando apagam ou pule as
baixas) → escada da esquerda → esteira que sobe → vilão (tem que nocautear; abaixe sob o chute alto) → jacaré (passe
por cima quando ele deita) → chão cinza até o fim → vire e suba a escada rolante → teto → alçapão (abre e fecha;
quem está em cima cai na água) → grade entre os postes (espere subir e passe agachado; se descer em cima, machuca)
→ o raio quebra o teto e abre um vão entre o herói e a moça → pare do lado de cá e aperte X para dar a mão a ela.
O rio é fundo: cair nele afunda. O vilão nocauteado se levanta, mas já não luta.

Montagem: como na abertura, o jogo corta para os planos fechados do vídeo nos mesmos momentos (o golpe na luta, os
olhos da moça no nocaute, os tênis e o sorriso depois do jacaré, ela olhando para cima, a queda no alçapão com o
coração que racha, a grade, o raio, o abraço, o casal e o logotipo). A abertura do jogo e o fim repetem a linha do
tempo do vídeo (quadros 1-352 e 1933-2307). Os créditos voltam como texto, no lugar e no tempo em que aparecem
(botão Créditos desliga). Enter pula a montagem.

- `index.html` — o jogo, num arquivo só. **Gerado**: `python3 montar.py`.
- `src/shell-topo.html` — a casca (estilos, canvas, botões). `src/js/NN-*.js` — os módulos, concatenados em ordem:
  `00-base` constantes/telas · `10-cenario` camadas, corações, grade, alçapão, vão, raio · `20-atores` atlas + mosaico
  ao vivo · `30-audio` efeitos e música · `40-fase` pisos, esteira vertical, rio, fogo, jacaré, grade, alçapão, vão
  (o dano vem dos pixels da chama e do bicho) · `50-heroi` estado e física · `60-inimigos` vilão, jacaré e moça ·
  `65-montagem` sequência dos planos · `66-planos` desenho dos planos fechados · `67-letreiros` créditos · `70-logica` passo · `75-quadros` que pose cada ator mostra, HUD ·
  `80-telas` título, fim · `84-textos` legendas e textos da tela · `85-saida` escala, filtro de TV · `90-entrada` teclado/toque · `99-main` laço e
  ganchos de teste.
- Cenário na tela: `atlas/placa.webp` (o cenário parado, com a água vazada), `atlas/pecas.webp` e `atlas/hd.json` (fogo, laje,
  jacaré, grade, alçapão, corações, setas, vão). São pixels do próprio vídeo, tirados só dos quadros de `referencia/` por
  `ferramentas/hd/cenario_hd.py`; não precisa do vídeo. `alinhamento.json` leva cada quadro das folhas para a visão geral.
- `cenario.json` — o cenário antigo (170×238 células, 31 cores). O jogo só usa dele o contorno das chamas e do jacaré, que é o
  que machuca, e as casas dos corações; o gerador usa a animação do fogo para os passos que não têm quadro em `referencia/`.
- `atlas/` — gerado por `ferramentas/video/` (ver o LEIA-ME de lá): `atlas.png/json` (atores), `olhos.png/json`
  (título), `extra.json` (grade, alçapão, raio, estouro), `closes.png/json` (planos fechados), `logo.jpg/json`,
  `creditos.json`, `musica.m4a` (o áudio da abertura, formato 140 do YouTube; uso pessoal). A música toca pelo WebAudio:
  a abertura e o fim seguem a linha do tempo do vídeo; na fase ela fica num laço de 16 compassos (13,143 → 43,948 s,
  o trecho que se repete na música).
- `ferramentas/teste-percurso.js` — percurso automático (fogo → escada → esteira → luta → jacaré → rolante → abraço)
  para colar no console; `ferramentas/grava.js` grava esse percurso em PNGs para conferir glitches.
- `3d/index.html` — a versão 3D, também num arquivo só e **gerada** pelo `montar.py`. É o mesmo jogo: usa os mesmos dados e
  todos os módulos de `src/js`, menos `85-saida` e `99-main`, trocados pelos de `src3d/js`: `81-gl` base do WebGL 2 e a conta
  da profundidade · `82-cenario3d` cenário e peças (fogo, laje, jacaré, grade, corações, raio) · `83-atores3d` atores, planos
  fechados, olhos e coração do fim · `86-camera` · `87-saida3d` quadro final e filtro de TV · `99-main3d` laço, arrastar e
  ganchos de teste. `src3d/casca.json` diz o que muda na página em relação a `src/shell-topo.html`.
- Como a versão 3D fica igual ao original: cada ponto da tela ganha uma profundidade e vai para a reta que sai da câmera de
  referência até ele (`mundo()`, em `81-gl`). Vista dessa câmera, a cena é o quadro original, não importa a profundidade; as
  cores são a placa e os quadros do vídeo projetados da mesma câmera, sem luz nem material novos. A ordem de quem cobre quem é
  a do original (`uFrente`). Mexeu na aparência? Mexa no original: as duas mudam juntas.
- `ferramentas/relevo/` — o que a versão 3D tem a mais, tudo tirado das imagens de `atlas/`. `relevo.py` mede o relevo dos
  atores e dos planos fechados (contorno, partes do corpo e, nos rostos, a malha do MediaPipe) e grava `atlas_z.png`,
  `closes_z.png` e `olhos_z.png`; `cenario.py` reparte a placa em planos e refaz o que está atrás das peças soltas (`mapa3d.png`,
  `fundo3d.webp`, `pecas_z.png`, `planos3d.json`). Rode de novo se `atlas/` mudar. Pede Python 3.12 com numpy, scipy, pillow e
  mediapipe 0.10.21.
- `ferramentas/compara-3d.js` — põe as duas versões nas mesmas cenas, com a câmera de frente, e diz a diferença média de cor.
- `antigo/` — a versão com atores desenhados à mão, só de referência.

Teclas: ← → andar · Z ou ↑ pular · ↓ abaixar · X soco (e dar a mão) · C chute · P pausa · T filtro de TV · M som.
Teste: `python3 -m http.server 8123 --directory jogo` e `http://localhost:8123/index.html?dbg=1`
(`?dbg=1` expõe `window.__jogo` e não pausa ao perder o foco; vale também em `/3d/`, onde `?dbg=step` deixa o laço parado).
