// ===================================================================
// Montagem: a abertura corta do jogo para planos fechados (rostos, tênis, água, coração) e escreve
// os créditos por cima. Aqui os mesmos planos, tirados do vídeo, entram nos mesmos momentos do jogo,
// e os letreiros voltam no lugar e no tempo em que aparecem no vídeo.
// ===================================================================
const CL = CLOSES.planos;
// item da montagem: { tipo, a, b } com a..b = quadros do vídeo que ele cobre (toca na velocidade do vídeo)
const close = nome => ({ tipo: 'close', nome, a: CL[nome].a, b: CL[nome].b });
const montagem = { fila: [], item: null, t: 0, fim: null };
function tocar(itens, fim) {
  if (montagem.item) {                       // já tem montagem: entra no fim da fila
    montagem.fila.push(...itens);
    if (fim) { const f0 = montagem.fim; montagem.fim = () => { if (f0) f0(); fim(); }; }
    return;
  }
  montagem.fila = itens.slice(); montagem.fim = fim || null; proximoPlano();
}
function proximoPlano() {
  montagem.item = montagem.fila.shift() || null; montagem.t = 0;
  if (!montagem.item) { const f = montagem.fim; montagem.fim = null; if (f) f(); }
}
const emMontagem = () => !!montagem.item;
const duracaoPlano = it => Math.round((it.b - it.a + 1) * 60 / VFPS);
const quadroVideo = () => montagem.item.a + Math.floor(montagem.t * VFPS / 60);
function passoMontagem() {
  montagem.t++;
  // Enter (ou tocar na tela) pula o resto
  if (pressed.start && montagem.t > 8) {
    const fim = montagem.fim; montagem.fila = []; montagem.fim = null; montagem.item = null;
    // a música acompanha o pulo: começo da fase (depois da abertura) ou o logotipo (no fim)
    if (state === 'intro') musicaEm(352 / VFPS, true);
    else if (state === 'win') musicaEm(2191 / VFPS, false);
    if (fim) fim();
    return;
  }
  if (montagem.t >= duracaoPlano(montagem.item)) proximoPlano();
}
// close do painel da esquerda (quadros 208-258): em que quadro do vídeo entra cada coração
const PAINEL = { entra: [230, 237, 245, 252] };
const coracoesPainel = () => PAINEL.entra.filter(q => quadroVideo() >= q).length;
