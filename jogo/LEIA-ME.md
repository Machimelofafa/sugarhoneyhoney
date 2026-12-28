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
  para colar no console, com ou sem pular as montagens; `ferramentas/teste-estados.js` confere o que ele não cobre (alçapão, derrota
  e recomeço, pausa, câmera do jogador nos planos, créditos na segunda partida); `ferramentas/grava.js` grava esse percurso em PNGs para conferir glitches.
- `3d/index.html` — a versão 3D, também num arquivo só e **gerada** pelo `montar.py`. É o mesmo jogo: usa os mesmos dados e
  todos os módulos de `src/js`, menos `85-saida` e `99-main`, trocados pelos de `src3d/js`. `src3d/casca.json` diz o que muda na
  página em relação a `src/shell-topo.html`. As regras, os tempos e o que machuca continuam os da grade do jogo original.
  - `81-gl` base do WebGL 2, contas de vetor e matriz e a conta da luz · `82-malha` o modelador (caixas, placas com contorno
    qualquer, pisos, canos, panos) e os materiais · `83-palco` o palco inteiro, peça por peça: pisos, muro de pedra, escadas,
    plataforma, rio, cortina, esteira rolante, torre com a grade, alçapão, painéis de setas, placares e o teto que quebra ·
    `84-filmados3d` os atores: qual quadro do vídeo aparece em cada instante e o corpo fechado e liso de cada quadro ·
    `85-atores3d` onde cada ator pisa, jacaré, corações, nuvens e estouros · `86-ambiente` céu, água com reflexo,
    fogo, faíscas, respingos e raio · `87-motor` a imagem: sombras, luz, cantos escurecidos, reflexo, brilho e cor final ·
    `87-roteiro3d` as cenas da abertura e do fim feitas com o próprio palco, cada uma com a sua linha do tempo em quadros do vídeo,
    sem mexer na partida · `88-camera` o enquadramento e o quanto o jogador pode mudar de cada plano · `89-planos3d` planos fechados, olhos do título, coração que racha, letreiro do fim e placar da tela ·
    `98-cena3d` o que aparece em cada instante · `99-main3d` laço, qualidade automática, arrastar e ganchos de teste.
  - As medidas saem do quadro geral da abertura: cada peça tem a coluna e a linha que ocupa nele e ganha uma profundidade
    (`xDe`, `yDe`, `noPalco`). 100 pontos do quadro geral valem 1 unidade em z = 0. Por isso a visão geral (tecla V) repete a
    composição do vídeo, e a câmera da fase pode andar por dentro dela.
  - Os atores são os do vídeo, em alta resolução: 69 quadros ampliados e transformados em corpos fechados, com frente, costas e
    lados (`src3d/filmados.webp` cor, `filmados_z.webp` profundidade da frente e das costas e o contorno, `filmados.json` onde está
    cada peça). Do vídeo vêm a pose, a silhueta, a roupa e a cor de cada pano; o que o mosaico dele não guarda (rosto, mãos, dobras,
    trama, fios de cabelo) foi completado por uma rede de imagem, e o que nenhum quadro mostra (lados, costas, o que ficou atrás de
    um braço) continua os pontos visíveis mais próximos. A cabeça é uma peça à parte, uma só por ator em todos os quadros
    (`src3d/cabecas.webp` e `cabecas.json`), virada em cada um para onde o rosto do vídeo olha: por isso cada personagem é a mesma pessoa
    do começo ao fim. É uma pessoa inventada, não o rosto dos atores recuperado. A luz do
    palco não repinta ninguém: só entram a sombra do cenário, o clarão do fogo e o dos golpes. O corpo se vira para onde a câmera
    estaria sem arrastar, e gira de verdade quando o ator muda de lado.
  - Os planos fechados têm a pessoa em alta resolução e o fundo e os corações no mosaico do jogo. 58 quadros foram refeitos como
    foto (`src3d/planos*.webp` e `planos.json`); os outros usam a foto mais parecida, levada para onde a pessoa está naquele instante
    e com a cor larga do quadro do vídeo. O rosto dessas fotos tem a mesma identidade da cabeça usada na fase. É uma foto só por vez, para o rosto nunca aparecer dobrado. Nos dois
    planos abertos (a moça na beira e a queda na água) e no começo do abraço, quem aparece são os corpos da fase.
  - Cada piso do jogo tem uma linha no palco, com profundidade e altura (`LINHA3`, em `85-atores3d`); é onde anda quem está nele.
  - A qualidade se ajusta sozinha (`DEGRAUS`, em `99-main3d`): cai a resolução, depois o reflexo e os cantos escurecidos.
- `ferramentas/filmados/` — faz os atores do 3D. As imagens ampliadas já escolhidas estão em `alta/` (cor, recorte e relevo de cada
  quadro; em `alta/planos/`, as dos planos fechados), então refazer as folhas não pede rede nenhuma, só numpy, scipy, pillow e opencv:
  `python3 filmados.py` (corpos), `python3 planos_folhas.py` e `python3 planos_fundo.py` (planos fechados), depois `montar.py`.
  `python3 filmados.py --ver saida.png hero.guard.0` mostra como um quadro foi separado em peças.
  - `marcas.py` diz, por quadro, onde estão as juntas, o que acrescentar e o que tirar; `mascaras.npz` é o recorte do ator no vídeo
    (`recorta.py`, SAM 2.1); `chaves.json` diz que quadros de cada plano fechado são
    ampliados (o dos olhos sai de uma foto só, com o caminho da câmera em `alta/planos/olhos.json`), `partida.json` quais deles partem de outra foto pronta do mesmo plano, e `planos_move.py` mede o que ainda falta cobrir.
  - `rostos.json` diz onde fica e para onde olha a cabeça em cada quadro; `cabecas.py` junta as três cabeças numa folha só. Como elas foram
    feitas: `rostos/LEIA-ME.md`.
  - Para ampliar de novo um quadro (torch, diffusers e transformers; uns 40 s por imagem sem placa de vídeo): `gera.py` parte da cor e
    da forma do vídeo (`guia.py`, `frases.py`) e usa RealVisXL V5.0 Lightning, ControlNet Union e o VAE sdxl-vae-fp16-fix, na pasta
    `MODELOS`; `mede.py` recorta e mede o relevo (SAM 2.1 e Depth Anything V2 Small); `guarda.py` leva o resultado para `alta/`. Nos
    planos fechados: `planos_gera.py`, `planos_recorta.py` e `guarda.py --planos`. As redes rodam no próprio computador.
- `ferramentas/relevo/relevo.py` — mede o relevo dos planos fechados nos quadros do vídeo e grava `closes_z.png` e
  `olhos_z.png`. Rode de novo se `atlas/` mudar. Pede Python 3.12 com numpy, scipy, pillow e mediapipe 0.10.21.
- `atlas/logo3d.json` — os contornos das letras do letreiro final em 3D, tirados da fonte Archivo Black (The Archivo Black
  Project Authors, licença SIL OFL 1.1).
- `antigo/` — a versão com atores desenhados à mão, só de referência.

Teclas: ← → andar · Z ou ↑ pular · ↓ abaixar · X soco (e dar a mão) · C chute · P pausa · T filtro de TV · M som.
Teste: `python3 -m http.server 8123 --directory jogo` e `http://localhost:8123/index.html?dbg=1`
(`?dbg=1` expõe `window.__jogo` e não pausa ao perder o foco; vale também em `/3d/`, onde `?dbg=step` deixa o laço parado).
