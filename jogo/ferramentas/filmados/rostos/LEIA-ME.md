# O rosto de cada ator

As fotos ampliadas de cada quadro (`alta/`) saíram de uma rede de imagem que parte só do mosaico do vídeo. O corpo aguenta: a pose e a roupa vêm
de lá. O rosto não: em poucos blocos cabe qualquer pessoa, e a rede inventava uma diferente a cada quadro. Aqui o rosto passa a ser um só por ator.

- **Quem é.** Um retrato de frente por ator, criado do zero (`retratos.py`): são pessoas que não existem, com o tipo do vídeo (cabelo, idade, roupa).
  Não é, nem tenta ser, o rosto dos atores.
- **No corpo da fase.** O retrato vira uma cabeça em três dimensões (malha e cor), a mesma nos 69 quadros. `filmados.py` tira a cabeça da foto e o jogo
  desenha a do ator no lugar, virada para onde o rosto do quadro olha (`../rostos.json`: x e y em pontos do corpo; volta, inclinação e tombo em radianos).
- **Nos planos fechados.** O rosto de cada foto é refeito com a mesma identidade, na mesma pose e com a mesma expressão, e devolvido à foto
  (`planos_rosto.py`). Nas poucas fotos em que as mãos ou os braços tapam o rosto (`maos.8`, `maos.13`, `aflicao.254`, `aflicao.277`), ficou a de antes.

Refazer as folhas não pede rede nenhuma: `python3 ../cabecas.py` (junta `alta/cabecas/` em `src3d/cabecas.*`), `python3 ../filmados.py`,
`python3 ../planos_folhas.py` e `montar.py`. Trocar o tamanho de uma cabeça é em `ESCALA`, no `cabecas.py`; a direção do rosto num quadro, em `rostos.json`.

## Para fazer outra cabeça (uma vez só por ator; processador comum, 16 GB)

`MODELOS` é a pasta das redes e `TRABALHO` a dos arquivos do caminho. Uma rede grande por vez: cada uma ocupa de 11 a 13 GB.

1. `retratos.py` — os retratos (RealVisXL V5.0 Lightning com InstantID). Escolha um por ator; `ident.py` mede se dois rostos são a mesma pessoa.
2. `malha.py <retrato>` — a malha do busto (Hunyuan3D-2mini-turbo).
3. `cabeca.py <retrato>` — acerta a malha com os marcos do rosto e projeta o retrato na frente.
4. `lados.py base <retrato>` e `lados.py <retrato>` — os lados e as costas, presos ao relevo da malha.
5. `veste.py <ator>` — junta as vistas numa folha em volta da cabeça, apara o pescoço e reduz a malha. O resultado vai para `alta/cabecas/`.
6. `poses.py` e `fecha_poses.py` — para onde olha o rosto de cada quadro; o que a medida não acha está escrito à mão em `fecha_poses.py`, e os
   ajustes finais foram feitos direto em `rostos.json`.
7. `planos_rosto.py <pasta> [plano:quadro ...]` — o rosto nas fotos dos planos fechados. `planos_cabelo.py` passa depois nas do herói, de leve e na
   foto inteira, para o cabelo ser um só; onde a silhueta muda, `../planos_recorta.py` refaz o recorte.
8. O plano dos olhos e da boca e a faixa do título saem de uma foto só, porque no vídeo a câmera desce por um rosto só: `olhos_base.py` faz a foto,
   `olhos_boca.py` abre a boca nela (com os pontos de `olhos_boca.json`), `olhos_monta.py` escreve `../alta/planos/olhos.json` com a janela de cada
   quadro (o caminho medido por `olhos_pan.py`) e `olhos_faixas.py` move a íris para fazer os três olhares do título (`olhos_faixa.json`).

A medida de que é a mesma pessoa: a semelhança do InsightFace entre os quadros do jogo pronto, todos contra todos. Nas fotos de antes ela era 0,18 em
média, para a moça e para o herói; agora é 0,54 nos dois. Pessoas diferentes ficam perto de zero; a mesma pessoa em poses diferentes, de 0,4 para cima.

## Redes e licenças

Só entram no repositório as imagens e as malhas prontas, nunca os pesos. RealVisXL V5.0 Lightning, ControlNet Union e sdxl-vae-fp16-fix são as mesmas de
`gera.py`. InstantID é Apache 2.0, mas os modelos de rosto que ele usa (antelopev2, do InsightFace) são só para pesquisa sem fins comerciais, e o
Hunyuan3D-2mini tem a licença comunitária da Tencent. Serve para este projeto, que é de uso pessoal; não serve para um produto.
