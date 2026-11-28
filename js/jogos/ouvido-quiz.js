// Uma fase do Mundo do Ouvido: o Paul toca, a pessoa escolhe a resposta. Tela do kit visual da Bea (ouvido-skin.js + css/jogos.css, escopo .mo-).
// O jogo entrega: gera(fase) -> rodadas, ouvir, opções, resposta certa e explicação. Quem mostra mapa, estrelas e resultado é o ouvido-mundo.js.
// Regra de som: efeito sonoro (acerto/erro) NUNCA toca por cima do exercício: se a pessoa responde com o som ainda saindo, o efeito espera ele acabar.
import { h } from '../util.js';
import { silence } from '../audio.js';
import { musicaPausa, musicaVolta } from './musica.js';
import { sfx } from './base.js';
import { estrelasAcertos } from './ouvido-logic.js';
import { peca, esquenta, reacaoAcerto, reacaoErro, src, BALAO_TXT } from './ouvido-skin.js';

/** Joga uma fase. `def` = { id, gera(f), ouvir(r, f) -> ms, opcoes(r, f), certa(r), explica(r, f), pergunta(r, f) }. `fim({ est, certas, total })` quando acaba. */
export function jogaQuiz(host, def, f, fim) {
  const root = h('div', { class: `jg vv-ouvido mo-quiz mo-${def.id}` }); host.replaceChildren(root);
  let gone = false; let timers = []; let estado = 'jogo'; let i = 0; let certas = 0; let travado = true; const rodadas = def.gera(f);
  let seguidosOk = 0; let seguidosErro = 0; let nErros = 0; let fimAudio = 0; let tocando = false; const marcas = [];
  const depois = (fn, ms) => { timers.push(setTimeout(() => { if (!gone) fn(); }, ms)); };
  const restaAudio = () => Math.max(0, fimAudio - performance.now());

  /* ---- peças da tela ---- */
  const paul = peca('paul-foco', 'mo-paul', ''); const selo = h('span', { class: 'mo-selo', 'aria-hidden': 'true' }); const balao = h('span', { class: 'mo-balao', 'aria-hidden': 'true' });
  const pergunta = h('h2', { class: 'mo-pergunta' }); const msg = h('p', { class: 'mo-explica', role: 'status', 'aria-live': 'polite' });
  const de = h('button', { type: 'button', class: 'mo-ouvir', 'aria-label': 'ouvir de novo' }, peca('ouvir-de-novo', '', ''));
  const opcEl = h('div', { class: 'mo-opcoes', role: 'group', 'aria-label': 'respostas' });
  const rod = h('span', { class: 'vv-rod mo-rod' }); const pontos = h('span', { class: 'mo-pontos', role: 'img' }); const cert = h('span', { class: 'mo-certas' });
  const rodape = h('div', { class: 'mo-rodape' }, h('span', { class: 'mo-nivel' }, peca('icone-nivel', '', ''), rod), pontos, h('span', { class: 'mo-ok' }, peca('acerto', '', ''), cert));
  const painel = h('div', { class: 'mo-painel' }, h('span', { class: 'mo-fita', 'aria-hidden': 'true' }), pergunta, de, opcEl, msg, rodape);
  root.replaceChildren(h('div', { class: 'mo-cena' }, paul, selo, balao, painel));
  esquenta();

  const poseDoPaul = (nome) => { if (paul.dataset.pose === nome) return; paul.dataset.pose = nome; paul.src = src(nome); paul.classList.remove('mo-pula'); void paul.offsetWidth; if (nome !== 'paul-foco') paul.classList.add('mo-pula'); };
  const limpaReacao = () => { selo.replaceChildren(); balao.replaceChildren(); selo.classList.remove('on'); balao.classList.remove('on'); poseDoPaul('paul-foco'); };

  const placar = () => {
    rod.textContent = `${Math.min(i + 1, rodadas.length)} de ${rodadas.length}`; cert.textContent = `certas: ${certas}`;
    pontos.setAttribute('aria-label', `pergunta ${Math.min(i + 1, rodadas.length)} de ${rodadas.length}, ${certas} ${certas === 1 ? 'certa' : 'certas'}`);
    pontos.replaceChildren(...rodadas.map((_, k) => h('i', { class: `mo-pt ${marcas[k] || (k === i ? 'atual' : 'pend')}`, 'aria-hidden': 'true' })));
  };
  /** "ouvir de novo": só vale com a rodada aberta e enquanto o som não está saindo (evita um som por cima do outro). */
  const ouvir = () => {
    if (estado !== 'jogo' || !rodadas[i] || tocando) return;
    musicaPausa(); const ms = def.ouvir(rodadas[i], f); tocando = true; fimAudio = performance.now() + ms; travado = true; de.classList.add('tocando'); de.setAttribute('aria-disabled', 'true');
    depois(() => { travado = false; }, Math.min(ms, 1000));
    depois(() => { tocando = false; de.classList.remove('tocando'); de.removeAttribute('aria-disabled'); }, ms);
  };
  const rodada = () => {
    const r = rodadas[i]; estado = 'jogo'; limpaReacao(); placar(); pergunta.textContent = def.pergunta(r, f); msg.textContent = ''; travado = true; tocando = false; de.classList.remove('tocando'); de.removeAttribute('aria-disabled');
    opcEl.replaceChildren(...def.opcoes(r, f).map(([v, txt], k) => h('button', { type: 'button', class: 'vv-opcao mo-opc', 'data-v': String(v), style: `--k:${k}`, onclick: (e) => responde(v, e.currentTarget) }, h('span', { class: 'mo-opc-t' }, txt), h('img', { class: 'mo-opc-ic', alt: '', width: 28, height: 28, decoding: 'async', draggable: 'false' }))));
    painel.classList.remove('mo-entra'); void painel.offsetWidth; painel.classList.add('mo-entra');
    depois(ouvir, 350);
  };
  function responde(v, el) {
    if (estado !== 'jogo' || travado) return; const r = rodadas[i]; const certa = String(def.certa(r)); const ok = String(v) === certa; estado = 'pausa'; travado = true;
    opcEl.querySelectorAll('.vv-opcao').forEach((b) => { b.disabled = true; if (b.dataset.v === certa) marca(b, 'ok'); });
    const apos = restaAudio(); // o efeito só entra depois que o exercício terminou de tocar
    if (ok) {
      certas++; seguidosOk++; seguidosErro = 0; marcas[i] = 'certa'; const re = reacaoAcerto(seguidosOk, i === rodadas.length - 1);
      poseDoPaul(re.paul); selo.replaceChildren(peca(re.selo, '', re.alt)); selo.classList.add('on'); msg.textContent = 'isso! 🤘'; depois(() => sfx('ok'), apos > 0 ? apos + 60 : 0);
    } else {
      seguidosErro++; seguidosOk = 0; nErros++; marcas[i] = 'erro'; const re = reacaoErro(seguidosErro, nErros - 1); const mau = el || opcEl.querySelector(`[data-v="${v}"]`); if (mau) marca(mau, 'bad');
      poseDoPaul(re.paul); balao.replaceChildren(peca(re.balao, '', BALAO_TXT[re.balao])); balao.classList.add('on'); msg.textContent = def.explica(r, f); depois(() => sfx('bad'), apos > 0 ? apos + 60 : 0);
    }
    placar(); i++;
    const espera = Math.max(ok ? 900 : 2300, apos + 400); // nunca começa o próximo exercício por cima do som que ainda está saindo
    if (i >= rodadas.length) depois(acabou, espera); else depois(rodada, espera);
  }
  function marca(b, tipo) { b.classList.add(tipo === 'ok' ? 'ok' : 'bad'); const ic = b.querySelector('.mo-opc-ic'); if (ic) { ic.src = src(tipo === 'ok' ? 'acerto' : 'erro'); ic.alt = tipo === 'ok' ? 'resposta certa' : 'sua resposta'; ic.classList.add('on'); } }
  function acabou() { estado = 'fim'; musicaVolta(); fim({ est: estrelasAcertos(certas, rodadas.length), certas, total: rodadas.length }); }
  de.addEventListener('click', () => { if (estado === 'jogo') ouvir(); });
  window.__ouvido = { jogo: def.id, responde: (v) => { travado = false; responde(v); }, get rodada() { return rodadas[i]; }, get certa() { return rodadas[i] ? def.certa(rodadas[i]) : null; }, get estado() { return estado; }, get tocando() { return tocando; } }; // só pra teste
  rodada();
  return { destroy() { gone = true; timers.forEach(clearTimeout); try { silence(); } catch { /* sem áudio */ } musicaVolta(); delete window.__ouvido; } };
}
