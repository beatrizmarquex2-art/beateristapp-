// Visual do Mundo do Ouvido (kit de peças da Bea em assets/jogos/ouvido/, usadas como vieram: sem redesenhar).
// Só este jogo usa: nenhum outro jogo importa este arquivo. Tamanhos reais das peças vão em width/height pra tela não "pular" quando a imagem chega.
import { h } from '../util.js';

const PASTA = 'assets/jogos/ouvido/';
const TAM = { acerto: [100, 104], 'balao-quase': [140, 77], 'balao-tenta-mais-uma': [146, 99], 'balao-vamos-de-novo': [150, 126], 'balao-voce-consegue': [151, 120], 'botao-resposta-vazio': [299, 101], coroa: [143, 118], erro: [94, 101], estrela: [68, 60], 'faixa-vermelha': [299, 54], 'feedback-boa': [113, 82], 'feedback-certo': [128, 84], 'feedback-erro': [144, 80], 'icone-nivel': [92, 88], 'icone-nota': [93, 74], 'ouvir-de-novo': [337, 81], 'paul-boa': [162, 183], 'paul-erro': [128, 187], 'paul-foco': [157, 186], 'paul-incrivel': [154, 186], 'paul-pensando': [134, 186], pausa: [99, 98], reiniciar: [107, 98], 'titulo-mundo-ouvido': [654, 120] };
export const src = (nome) => `${PASTA}${nome}.webp`;
export const TEXTURA = src('textura-azul');
export const LOGO = 'assets/logo-beaterista-play.webp'; // o logotipo oficial que já existe no app (1030×309)

/** <img> de uma peça do kit. `alt` vazio = só enfeite. */
export function peca(nome, classe = '', alt = '', { lazy = false } = {}) {
  const t = TAM[nome] || [];
  return h('img', { class: classe, src: src(nome), alt, width: t[0], height: t[1], decoding: 'async', loading: lazy ? 'lazy' : undefined, draggable: 'false' });
}

/** Esquenta no cache as peças de reação (Paul, selos e balões) quando o navegador estiver livre, pra aparecerem na hora do acerto/erro. */
let esquentou = false;
export function esquenta() {
  if (esquentou) return; esquentou = true;
  const nomes = ['paul-boa', 'paul-incrivel', 'paul-pensando', 'paul-erro', 'feedback-certo', 'feedback-boa', 'balao-quase', 'balao-tenta-mais-uma', 'balao-vamos-de-novo', 'balao-voce-consegue', 'acerto', 'erro'];
  const ir = () => nomes.forEach((n) => { const i = new Image(); i.decoding = 'async'; i.src = src(n); });
  if ('requestIdleCallback' in window) requestIdleCallback(ir, { timeout: 2500 }); else setTimeout(ir, 800);
}

/** Qual Paul e qual selo mostrar. `seguidos` = acertos ou erros seguidos até agora. */
export const BALOES = ['balao-quase', 'balao-tenta-mais-uma', 'balao-vamos-de-novo', 'balao-voce-consegue'];
export const BALAO_TXT = { 'balao-quase': 'quase lá!', 'balao-tenta-mais-uma': 'tenta mais uma!', 'balao-vamos-de-novo': 'vamos de novo!', 'balao-voce-consegue': 'você consegue!' };
export function reacaoAcerto(seguidos, ultima) { return { paul: seguidos >= 3 || ultima ? 'paul-incrivel' : 'paul-boa', selo: seguidos % 2 ? 'feedback-certo' : 'feedback-boa', alt: 'certo!' }; }
export function reacaoErro(seguidos, n = 0) { return { paul: seguidos >= 2 ? 'paul-erro' : 'paul-pensando', selo: null, balao: BALOES[n % BALOES.length] }; }
