# Jogo da Despedida

Recriação pessoal e nostálgica do videogame fictício da abertura da novela *Despedida de Solteiro* (1992).
O herói atravessa o píer, o fosso de fogo, a esteira, o vilão, o jacaré, a escada rolante, o alçapão e a grade
até o raio abrir um vão entre ele e a moça.

**Jogar:** https://machimelofafa.github.io/sugarhoneyhoney/

**Versão 3D:** botão "Jogar em 3D" na tela inicial, ou https://machimelofafa.github.io/sugarhoneyhoney/3d/
A mesma fase e as mesmas regras, com cenário e personagens modelados em estilo de quadrinho (contorno de nanquim,
sombra em degraus, rosto pintado). Precisa de um navegador com WebGL 2.

## Controles

| Tecla | Ação |
| --- | --- |
| ← → | andar |
| Z ou ↑ | pular |
| ↓ | abaixar |
| X | soco (e dar a mão no final) |
| C | chute |
| P | pausa |
| T | filtro de TV |
| M | som |
| Enter | pula a montagem |

Na versão 3D, V ou o botão "Visão geral" mostra a fase inteira, arrastar gira a câmera, a roda do mouse aproxima e
dois cliques voltam ao normal.

No celular aparecem botões na tela.

## Como funciona

O jogo inteiro é um único arquivo, [`jogo/index.html`](jogo/index.html), sem servidor nem dependências (só a fonte
Jost, do Google Fonts). Os atores, o cenário, os planos fechados e a música saem da própria abertura e ficam
embutidos no arquivo.

- `jogo/src/` — casca HTML e módulos JavaScript (`NN-*.js`, concatenados em ordem).
- `jogo/atlas/`, `jogo/cenario.json` — assets extraídos do vídeo.
- `jogo/ferramentas/hd/` — monta o cenário a partir dos quadros de `referencia/` (não precisa do vídeo).
- `jogo/src3d/` — cenário, atores, câmera e saída da versão 3D; a lógica vem dos mesmos módulos de `jogo/src/js/`.
- `jogo/ferramentas/3d/` — esculpe os modelos por código e gera `jogo/atlas/modelos3d/`.
- `jogo/montar.py` — gera `jogo/index.html` e `jogo/3d/index.html` a partir de tudo isso.
- `jogo/ferramentas/` — scripts de extração do vídeo e testes de percurso.
- `qa/` — relatório e capturas de teste.
- `referencia/` — quadros de referência da abertura.

Detalhes do percurso e dos módulos em [`jogo/LEIA-ME.md`](jogo/LEIA-ME.md).

## Rodar localmente

```bash
python3 -m http.server 8123 --directory jogo
```

Abra `http://localhost:8123/index.html`. Com `?dbg=1` o jogo expõe `window.__jogo` e não pausa ao perder o foco.

Para regerar as duas páginas depois de mexer em `jogo/src/` ou `jogo/src3d/`:

```bash
cd jogo && python3 montar.py
```

## Deploy

Todo push na `main` publica `jogo/index.html` e `jogo/3d/index.html` no GitHub Pages pelo workflow
[`.github/workflows/pages.yml`](.github/workflows/pages.yml). Lembre de rodar `montar.py` e commitar os dois
arquivos gerados antes do push.

## Créditos de terceiros

A versão 3D usa [three.js](https://threejs.org) e meshoptimizer (licença MIT). O letreiro em relevo parte dos contornos
da fonte Archivo Black (SIL Open Font License 1.1).

## Aviso

Projeto de fã, sem fins lucrativos e sem qualquer ligação com os autores ou detentores dos direitos de
*Despedida de Solteiro*. Imagens e áudio vêm da abertura original e pertencem aos seus donos; estão aqui só por
nostalgia. Se você é o detentor dos direitos e quer que algo saia, abra uma issue.
