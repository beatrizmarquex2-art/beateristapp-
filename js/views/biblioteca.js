// Biblioteca do Tocar (só no app da Bea): tablaturas e ritmos por categoria (bateria · violão · guitarra · baixo · completas).
// Cola a tablatura em texto, o app lê, rola, toca e, com o microfone, ouve se você está tocando certo. Tudo fica no aparelho/conta da Bea.
import { h } from '../util.js';
import * as store from '../store.js';
import { banner, sheet, toast, confirmSheet } from '../ui.js';
import { linhaRolar } from '../jogos/ouvido-ui.js';
import { corNota, notaClara } from '../cores-notas.js';
import { audio, out, click } from '../audio.js';
import { VOICE } from './beatlab.js';
import { COLORS } from '../beats.js';
import * as T from '../tablatura.js';
import * as P from '../pitch.js';
import { pluck } from '../strings.js';
import { getMic, micMessage } from '../mic-access.js';
import { estudo, savePdf, dropPdf } from './biblioteca-estudo.js';
import { parseMidi } from '../midi.js';
import { lerArquivo, fechar as fecharOcr } from '../tabocr-app.js';

const KIND = 'tablatura';
const SET = 'setting-biblioteca';
/* ícones: os mesmos assets do Paul e da loja que já usamos nos jogos */
const IMG = { bateria: 'jogos/paulbox/bateria.webp', violao: 'icones-loja/inst-guitarra.png', guitarra: 'jogos/paulbox/guitarra.webp', baixo: 'jogos/paulbox/baixo.webp', completas: 'jogos/paulbox/voz.webp' };
const kimg = (n, dir = 'palco') => h('img', { class: 'tb-k', src: `assets/${dir}/${n}.webp`, alt: '', draggable: 'false', decoding: 'async' });
const icon = (id) => h('span', { class: 'tb-ic' }, h('img', { src: `assets/${IMG[id] || IMG.completas}`, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }));
const catNow = () => (store.get(SET) && store.get(SET).data.cat) || 'bateria';
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
const docs = (cat) => store.list(KIND).filter((r) => r.data && (!cat || r.data.cat === cat)).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0));

/* ---------- editor (folha) ---------- */
function editSheet(rec, onDone) {
  const d = { title: '', cat: catNow(), bpm: 90, perBeat: 0, capo: 0, text: '', yt: '', pdfName: '', ...(rec ? rec.data : {}) }; let novoPdf = null; let tiraPdf = false;
  sheet(rec ? 'Editar tablatura' : 'Nova tablatura', (close) => {
    const title = h('input', { type: 'text', value: d.title, placeholder: 'nome da música ou do solo', 'aria-label': 'Nome' });
    const cat = h('select', { 'aria-label': 'Categoria' }, T.CATS.map(([id, l]) => h('option', { value: id, selected: id === d.cat }, l)));
    const bpm = h('input', { type: 'number', min: '30', max: '240', value: String(d.bpm), 'aria-label': 'Andamento (BPM)' });
    const per = h('select', { 'aria-label': 'Traços por batida' }, [[0, 'automático'], [1, '1 (semínimas)'], [2, '2 (colcheias)'], [3, '3 (tercinas)'], [4, '4 (semicolcheias)'], [6, '6'], [8, '8']].map(([v, l]) => h('option', { value: String(v), selected: v === d.perBeat }, l)));
    const text = h('textarea', { rows: '11', class: 'tb-area', spellcheck: 'false', placeholder: 'cole a tablatura aqui, assim:\n\ne|-----0-----3-----|\nB|---1-----1-------|\nG|-0-----0---------|\nD|-----------------|\nA|-----------------|\nE|-----------------|\n\npra bateria:\nHH|x-x-x-x-x-x-x-x-|\nSD|----o-------o---|\nBD|o-------o-------|\n\n(linhas [Intro] ou [Solo] viram marcadores)', 'aria-label': 'Tablatura' }); text.value = d.text;
    const info = h('p', { class: 'muted tb-info', 'aria-live': 'polite' });
    const nb = h('select', { 'aria-label': 'Compassos por seção' }, [2, 3, 4, 6, 8].map((v) => h('option', { value: String(v), selected: v === 4 }, `${v} compassos`)));
    const auto = h('button', { class: 'btn primary', type: 'button', onclick: () => { if (!text.value.trim()) { toast('cole a tablatura primeiro'); return; } text.value = T.autoSections(text.value, Number(nb.value)); upd(); toast('dividi em seções ✓'); } }, '✂ dividir em seções');
    const capo = h('select', { 'aria-label': 'Capotraste', hidden: true }, Array.from({ length: 13 }, (_, i) => h('option', { value: String(i), selected: i === (Number(d.capo) || 0) }, i ? `capo ${i}` : 'sem capo')));
    const upd = () => { const p = T.parseTab(text.value, { cat: cat.value, perBeat: Number(per.value), capo: Number(capo.value) }); info.textContent = p.events.length ? `li ${T.groups(p).length} momentos, ${p.slots} colunas${p.kind === 'drum' ? ' (bateria)' : ''}${p.sections.length ? `, ${p.sections.length} seções` : ''} · ${p.perBeat} traços por batida` : 'ainda não achei nenhuma nota. cole as linhas da tablatura (com | e traços).'; };
    [text, cat, per, capo].forEach((e) => e.addEventListener('input', upd)); upd();
    const ex = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { const e = T.EXEMPLOS[cat.value]; title.value = title.value || e.title; bpm.value = String(e.bpm); text.value = e.text; upd(); } }, 'exemplo');
    /* chips no lugar dos menus: a escolha continua nos <select> (escondidos) */
    const chips = (sel, opts, aria) => { const row = h('div', { class: 'tb-chips', role: 'radiogroup', 'aria-label': aria }); const paint = () => row.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === sel.value; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
      opts.forEach(([v, l]) => row.append(h('button', { type: 'button', role: 'radio', class: 'vv-chip', 'data-v': String(v), onclick: () => { sel.value = String(v); sel.dispatchEvent(new Event('input')); paint(); } }, l))); paint(); return row; };
    [cat, per, nb, capo].forEach((e) => { e.hidden = true; });
    const step = (dv) => () => { bpm.value = String(Math.max(30, Math.min(240, (Number(bpm.value) || 90) + dv))); };
    const stepper = h('div', { class: 'tb-stepper' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'diminuir andamento', onclick: step(-5) }, kimg('minus')), bpm, h('span', { class: 'tb-unit' }, 'bpm'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'aumentar andamento', onclick: step(5) }, kimg('plus')));
    const lab = (t) => h('div', { class: 'tb-lab' }, h('b', {}, t));
    const yt = h('input', { type: 'url', inputmode: 'url', value: d.yt || '', placeholder: 'link do vídeo no YouTube (opcional)', 'aria-label': 'Link do YouTube' });
    const fileIn = h('input', { type: 'file', accept: 'application/pdf,image/*', hidden: true, 'aria-label': 'Anexar PDF ou imagem da partitura' });
    const fileName = h('span', { class: 'tb-fname' }, d.pdfName || 'nenhum arquivo');
    const pick = h('button', { class: 'btn primary', type: 'button', onclick: () => fileIn.click() }, 'anexar PDF ou imagem');
    const rmPdf = h('button', { class: 'btn ghost', type: 'button', hidden: !d.pdfName, onclick: () => { novoPdf = null; tiraPdf = true; d.pdfName = ''; fileName.textContent = 'nenhum arquivo'; rmPdf.hidden = true; } }, 'tirar');
    fileIn.addEventListener('change', () => { const f = fileIn.files && fileIn.files[0]; if (!f) return; if (f.size > 25 * 1048576) { toast('arquivo grande demais (máx. 25 MB)'); return; } novoPdf = f; tiraPdf = false; fileName.textContent = f.name; rmPdf.hidden = false; });
    /* importar MIDI: o app lê as notas e escreve a tablatura sozinho (sem precisar do YouTube) */
    let midiNow = null; const midiTrack = h('select', { 'aria-label': 'Faixa do MIDI', hidden: true }); const midiGrid = h('select', { 'aria-label': 'Detalhe do ritmo', hidden: true }, h('option', { value: '2' }, 'ritmo: colcheias'), h('option', { value: '4' }, 'ritmo: semicolcheias'), h('option', { value: '1' }, 'ritmo: semínimas'));
    const midiInfo = h('small', { class: 'muted' }, 'importar MIDI: o app lê as notas e monta a tablatura pra você.');
    const midiIn = h('input', { type: 'file', accept: '.mid,.midi,audio/midi,audio/x-midi', hidden: true, 'aria-label': 'Importar arquivo MIDI' });
    const gen = () => { if (!midiNow) return; try { const r = T.midiToTab(midiNow, { track: Number(midiTrack.value), grid: Number(midiGrid.value), cat: cat.value }); text.value = r.text; bpm.value = String(Math.max(30, Math.min(240, r.bpm))); per.value = String(r.perBeat); per.dispatchEvent(new Event('input')); upd(); midiInfo.textContent = `li ${r.notes} notas em ${r.bars} compassos · ${r.bpm} bpm. confira de ouvido; dá pra ajustar o texto.`; } catch (e) { console.error(e); toast('não consegui ler esse MIDI'); } };
    midiTrack.addEventListener('change', gen); midiGrid.addEventListener('change', gen);
    midiIn.addEventListener('change', async () => {
      const f = midiIn.files && midiIn.files[0]; if (!f) return;
      try { midiNow = parseMidi(new Uint8Array(await f.arrayBuffer())); } catch (e) { toast(String(e.message || 'esse arquivo não é MIDI').slice(0, 80)); return; }
      const trs = T.midiTracks(midiNow); if (!trs.length) { toast('esse MIDI não tem notas de instrumento'); midiNow = null; return; }
      trs.sort((a, b) => b.n - a.n); midiTrack.replaceChildren(...trs.map((t) => h('option', { value: String(t.i) }, `${t.name} · ${t.n} notas`))); midiTrack.hidden = trs.length < 2; midiGrid.hidden = false;
      if (!title.value.trim()) title.value = f.name.replace(/\.(midi?|MIDI?)$/, ''); gen();
    });
    const midiBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => midiIn.click() }, 'importar MIDI');
    /* ler a tab de um PDF/imagem (OCR local, experimental): preenche o texto pra você conferir e corrigir */
    const ocrInfo = h('small', { class: 'muted tb-ocr-info', 'aria-live': 'polite' }, 'ler a tablatura de um PDF ou print: o app acha as linhas e os números sozinho (experimental, confira depois).');
    const ocrIn = h('input', { type: 'file', accept: 'application/pdf,image/*', hidden: true, 'aria-label': 'Ler tablatura de PDF ou imagem' });
    const ocrBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => ocrIn.click() }, 'ler a tab do PDF/imagem');
    ocrIn.addEventListener('change', async () => {
      const f = ocrIn.files && ocrIn.files[0]; ocrIn.value = ''; if (!f) return; if (f.size > 25 * 1048576) { toast('arquivo grande demais (máx. 25 MB)'); return; }
      if (text.value.trim() && !(await confirmSheet('Trocar a tablatura?', 'o texto de agora vai ser substituído pelo que o app ler do arquivo.', 'Ler e trocar'))) return;
      ocrBtn.disabled = true; ocrBtn.classList.add('busy');
      try {
        const r = await lerArquivo(f, { onStatus: (t) => { ocrInfo.textContent = t; } });
        if (!r.notas) throw new Error('não consegui ler nenhum número nesse arquivo');
        text.value = r.text; per.value = String(r.perBeat); per.dispatchEvent(new Event('input')); upd();
        if (!title.value.trim()) title.value = f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ').slice(0, 60);
        if (!d.pdfName && !novoPdf) { novoPdf = f; tiraPdf = false; fileName.textContent = f.name; rmPdf.hidden = false; }
        ocrInfo.textContent = `li ${r.bars} compassos e ${r.notas} notas. confira com o PDF aberto do lado: o ritmo vem aproximado e alguma casa pode estar errada (é só editar o texto). se a música usa capotraste, marque em ajustes.${r.avisos.length ? ` avisos: ${r.avisos.slice(0, 3).join('; ')}.` : ''}`;
        toast('li a tablatura ✓ confira antes de salvar');
      } catch (e) { console.error(e); ocrInfo.textContent = String(e.message || 'não consegui ler esse arquivo').slice(0, 160); toast('não consegui ler esse arquivo'); }
      finally { ocrBtn.disabled = false; ocrBtn.classList.remove('busy'); }
    });
    const tiles = h('div', { class: 'tb-tiles', role: 'radiogroup', 'aria-label': 'Categoria' });
    const paintT = () => tiles.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === cat.value; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    T.CATS.forEach(([v, l]) => tiles.append(h('button', { type: 'button', role: 'radio', 'data-v': v, onclick: () => { cat.value = v; cat.dispatchEvent(new Event('input')); paintT(); } }, icon(v), h('span', {}, l.replace(/ \(bateria\)/, '').replace('ritmos / solos', 'bateria')))));
    paintT();
    return h('div', { class: 'sheet-body tb-edit' },
      tiles, cat, per, nb,
      h('label', { class: 'tb-f' }, h('span', {}, 'nome'), title),
      h('label', { class: 'tb-f' }, h('span', {}, 'cole a tablatura (se tiver em texto)'), text), info,
      h('section', { class: 'tb-f tb-estudo' }, h('span', {}, 'estudar com partitura e vídeo'), h('div', { class: 'tb-file' }, pick, fileName, rmPdf, fileIn), h('div', { class: 'tb-file' }, ocrBtn, ocrIn), ocrInfo, h('div', { class: 'tb-file' }, midiBtn, midiIn), midiTrack, midiGrid, midiInfo, h('label', { class: 'tb-f' }, yt),
        h('small', { class: 'muted' }, 'o PDF fica só neste aparelho (não vai pra nuvem nem pros alunos).')),
      h('details', { class: 'tb-adv' }, h('summary', {}, kimg('settings'), h('span', {}, 'ajustes · andamento e seções')),
        h('div', { class: 'tb-advin' }, lab('andamento', null), stepper, lab('capotraste (som mais agudo, casas iguais às do papel)', null), chips(capo, [[0, 'sem'], ...[1, 2, 3, 4, 5, 6, 7, 8].map((v) => [v, String(v)])], 'Capotraste'), lab('traços por batida', null), chips(per, [[0, 'auto'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8']], 'Traços por batida'),
          lab('dividir em seções', null), chips(nb, [2, 3, 4, 6, 8].map((v) => [v, `${v} compassos`]), 'Compassos por seção'), auto)),
      h('div', { class: 'tb-actions' }, ex,
        rec ? h('button', { class: 'btn ghost', type: 'button', onclick: async () => { if (!(await confirmSheet('Apagar tablatura?', `“${d.title}” vai para a lixeira (30 dias).`, 'Apagar'))) return; await store.remove(rec.id); dropPdf(rec.id); toast('tablatura apagada'); close(); location.hash = '#/biblioteca'; } }, 'apagar') : null,
        h('button', { class: 'btn primary', type: 'button', onclick: async () => {
          const p = T.parseTab(text.value, { cat: cat.value, capo: Number(capo.value) }); const temPdf = !!d.pdfName || !!novoPdf; if (!p.events.length && !temPdf && !yt.value.trim()) { toast('cole uma tablatura, anexe o PDF ou ponha o link do vídeo'); return; }
          if (yt.value.trim() && !/youtu/i.test(yt.value)) { toast('esse link não parece do YouTube'); return; }
          const data = { ...(rec ? rec.data : {}), title: title.value.trim() || 'Sem nome', cat: cat.value, bpm: Math.max(30, Math.min(240, Number(bpm.value) || 90)), perBeat: Number(per.value), capo: Number(capo.value) || 0, text: text.value, yt: yt.value.trim(), pdfName: novoPdf ? novoPdf.name : (tiraPdf ? '' : (d.pdfName || '')) };
          const r = await store.upsert(KIND, rec ? rec.id : null, data); try { if (novoPdf) await savePdf(r.id, novoPdf); else if (tiraPdf && rec) await dropPdf(rec.id); } catch (e) { console.error(e); toast('não consegui guardar o PDF neste aparelho'); } store.upsert('setting', SET, { cat: data.cat }); toast('salvo na biblioteca ✓'); close(); onDone && onDone(r);
        } }, 'salvar')));
  });
}

/* ---------- lista ---------- */
function mountList(host) {
  let cat = catNow();
  const top = h('div', { class: 'card pad tb-top' }); const list = h('div', { class: 'tb-list' });
  const draw = () => {
    top.replaceChildren(linhaRolar('categoria', T.CATS.map(([id, l]) => [id, `${l} (${docs(id).length})`]), cat, (id) => { cat = id; store.upsert('setting', SET, { cat }); draw(); }));
    const items = docs(cat);
    list.replaceChildren(...(items.length ? items.map((r) => h('a', { class: 'card pad tb-item', href: `#/biblioteca/${r.id}` }, icon(r.data.cat),
      h('b', {}, r.data.title), h('small', {}, `${T.catLabel(r.data.cat)} · ${r.data.bpm} bpm${r.data.best != null ? ` · melhor ${r.data.best}%` : ''}`), h('span', { class: 'tb-go' }, '▶'))) :
      [h('div', { class: 'card pad tb-vazio' }, h('p', {}, `nada em “${T.catLabel(cat)}” ainda.`), h('p', { class: 'muted' }, 'cole uma tablatura ou comece por um exemplo pra ver como funciona.'),
        h('button', { class: 'btn', type: 'button', onclick: async () => { const e = T.EXEMPLOS[cat]; await store.upsert(KIND, null, { title: e.title, cat, bpm: e.bpm, perBeat: 0, text: e.text }); draw(); } }, 'colocar um exemplo'))]));
  };
  const add = h('button', { class: 'btn primary tb-add', type: 'button', onclick: () => editSheet(null, () => { cat = catNow(); draw(); }) }, '+ nova tablatura');
  /* importar vários PDFs de uma vez: uma música por arquivo, tab lida no aparelho, PDF anexado (só neste aparelho) */
  const lote = h('div', { class: 'muted tb-lote', 'aria-live': 'polite' });
  const loteIn = h('input', { type: 'file', accept: 'application/pdf,image/*', multiple: true, hidden: true, 'aria-label': 'Importar vários PDFs' });
  const loteBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => loteIn.click() }, 'importar vários PDFs de uma vez');
  loteIn.addEventListener('change', async () => {
    const fs = [...(loteIn.files || [])]; loteIn.value = ''; if (!fs.length) return; loteBtn.disabled = true; let ok = 0; const falhas = [];
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i]; const pre = `${i + 1}/${fs.length} · `; const nome = f.name.replace(/\.[a-z0-9]+$/i, '');
      const title = nome.replace(/^[0-9a-f]{6,}-/i, '').replace(/[_]+/g, ' ').replace(/\s+(electric|overdriven|acoustic|clean|distortion)\s+guitar.*$/i, '').replace(/\s+tabs?\s+do\b.*$/i, '').replace(/\s+(guitar instrumental cover|fingerstyle guitar).*$/i, '').replace(/\s+/g, ' ').trim().slice(0, 70) || 'Sem nome';
      const c = /bass|baixo/i.test(nome) ? 'baixo' : /acoustic|fingerstyle|violão|violao/i.test(nome) ? 'violao' : /electric|overdriven|distort|guitarra/i.test(nome) ? 'guitarra' : (['violao', 'guitarra', 'baixo'].includes(cat) ? cat : 'violao');
      lote.textContent = `${pre}lendo “${title}”…`;
      let text = ''; let perBeat = 0;
      try { if (f.size > 25 * 1048576) throw new Error('grande demais'); const r = await lerArquivo(f, { onStatus: (t) => { lote.textContent = `${pre}${title}: ${t}`; } }); if (r.notas) { text = r.text; perBeat = r.perBeat; ok++; } else falhas.push(title); }
      catch (e) { console.error(e); falhas.push(title); }
      try { const rec = await store.upsert(KIND, null, { title, cat: c, bpm: 90, perBeat, capo: 0, text, yt: '', pdfName: f.name }); await savePdf(rec.id, f); } catch (e) { console.error(e); toast(`não guardei “${title}”`); }
    }
    await fecharOcr(); loteBtn.disabled = false; draw();
    lote.textContent = `pronto: ${ok} de ${fs.length} com a tab lida.${falhas.length ? ` sem leitura (ficam só com o PDF): ${falhas.join(', ')}.` : ''} abra cada uma, confira e marque o capotraste e o andamento.`;
  });
  host.append(h('div', { class: 'tb-wrap' }, banner('Biblioteca', 'ritmos, solos e músicas pra estudar'), top, add, loteBtn, loteIn, lote, list));
  draw(); const off = store.subscribe(() => draw());
  return () => off();
}

/* ---------- leitor ---------- */
const CW = 38; const RH = 34; const PAD = 12;
/* música só com PDF e/ou vídeo (sem notas em texto): partitura, vídeo com loop e o ouvido ao vivo */
function mountSoEstudo(host, rec) {
  const D = rec.data; const st = estudo(rec);
  host.append(h('div', { class: 'tb-wrap tb-view' },
    h('a', { class: 'tb-voltar', href: '#/biblioteca' }, kimg('back'), h('span', {}, 'biblioteca')), banner(D.title, `${T.catLabel(D.cat)} · partitura e vídeo`), st.el,
    h('div', { class: 'row end tb-edit-row' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => editSheet(rec, () => { location.reload(); }) }, kimg('settings'), h('span', {}, 'editar')))));
  return () => st.cleanup();
}

function mountView(host, id) {
  const rec = store.get(id);
  if (!rec) { host.append(banner('Não achei', 'essa tablatura não existe'), h('p', { class: 'pad-x' }, h('a', { class: 'btn', href: '#/biblioteca' }, 'voltar à biblioteca'))); return () => {}; }
  const D = rec.data; let bpm = D.bpm || 90; let speed = 1; let mode = 'ouvir'; let count = true; let auto = true; let cursor = 0;
  if (!T.parseTab(D.text, { cat: D.cat, perBeat: D.perBeat || 0 }).events.length) return mountSoEstudo(host, rec);
  const parsed = T.parseTab(D.text, { cat: D.cat, perBeat: D.perBeat || 0, capo: Number(D.capo) || 0 }); const grp = T.groups(parsed); const drum = parsed.kind === 'drum';
  const W = (parsed.slots + 2) * CW; const H = PAD * 2 + parsed.nLines * RH;
  /* desenho */
  const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'tb-svg', role: 'img', 'aria-label': `Tablatura: ${D.title}` });
  for (let i = 0; i < parsed.nLines; i++) svg.append(svgEl('line', { x1: 0, x2: W, y1: PAD + i * RH + RH / 2, y2: PAD + i * RH + RH / 2, class: 'tb-line' }));
  parsed.bars.forEach((b) => svg.append(svgEl('line', { x1: b * CW + CW / 2 - CW / 2, x2: b * CW, y1: PAD, y2: H - PAD, class: 'tb-bar' })));
  const mark = new Map(); // slot → elementos (pra pintar certo/errado)
  const put = (slot, el) => { if (!mark.has(slot)) mark.set(slot, []); mark.get(slot).push(el); svg.append(el); };
  parsed.events.forEach((e) => {
    const x = e.slot * CW + CW / 2; const y = PAD + e.line * RH + RH / 2; const g = svgEl('g', { class: 'tb-n', 'data-slot': e.slot });
    if (e.muted) { const t = svgEl('text', { x, y: y + 5, class: 'tb-x' }); t.textContent = '✕'; g.append(t); }
    else if (drum) { g.append(svgEl('circle', { cx: x, cy: y, r: e.accent ? 13 : 10, fill: COLORS[e.voice] || '#444', class: 'tb-dot' })); }
    else { g.append(svgEl('circle', { cx: x, cy: y, r: 13, fill: corNota(e.midi), class: 'tb-dot' })); const t = svgEl('text', { x, y: y + 5, class: `tb-fret${notaClara(e.midi) ? ' clara' : ''}` }); t.textContent = String(e.fret); g.append(t); }
    put(e.slot, g);
  });
  const head = h('div', { class: 'tb-head', 'aria-hidden': 'true' }); const content = h('div', { class: 'tb-content', style: `width:${W}px;height:${H}px` }, svg, head);
  const scroll = h('div', { class: 'tb-scroll', tabindex: '0', 'aria-label': 'Tablatura (arraste para os lados)' }, content);
  const gut = h('div', { class: 'tb-gut', style: `height:${H}px` }, ...parsed.labels.map((l, i) => h('span', { style: `top:${PAD + i * RH}px;height:${RH}px` }, (l || (drum ? '' : '·')).slice(0, 3))));
  const board = h('div', { class: 'tb-board' }, gut, scroll);
  const setHead = (slot) => { head.style.transform = `translateX(${slot * CW + CW / 2 - 1}px)`; if (auto) scroll.scrollLeft = Math.max(0, slot * CW - scroll.clientWidth * 0.35); };
  scroll.addEventListener('click', (ev) => { if (run) return; const r = content.getBoundingClientRect(); cursor = Math.max(0, Math.min(parsed.slots, Math.floor((ev.clientX - r.left) / CW))); setHead(cursor); });
  /* controles */
  const play = h('button', { class: 'btn primary tb-play', type: 'button', 'aria-label': 'Tocar' }, kimg('play'), h('span', {}, 'tocar'));
  const restart = h('button', { class: 'btn ghost tb-rew', type: 'button', 'aria-label': 'Voltar ao começo', onclick: () => { stop(); cursor = 0; setHead(0); scroll.scrollLeft = 0; clearMarks(); res.replaceChildren(); } }, kimg('icon_replay', 'mundo-ouvido'));
  const bpmOut = h('output', { class: 'tb-bpm' }, String(bpm));
  const bpmSet = (d) => { bpm = Math.max(30, Math.min(240, bpm + d)); bpmOut.textContent = String(bpm); if (run) { const at = slotNow(); stop(); cursor = Math.floor(at); start(); } };
  const spd = h('div', { class: 'tb-spd' }); const modes = h('div', { class: 'tb-modes' });
  const drawOpts = () => {
    spd.replaceChildren(linhaRolar('velocidade', [[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.25, '125%']], speed, (v) => { speed = v; drawOpts(); if (run) { const at = slotNow(); stop(); cursor = Math.floor(at); start(); } }));
    modes.replaceChildren(linhaRolar('modo', [['ouvir', '🔊 ouvir'], ['junto', '🎤 tocar junto'], ['esperar', '⏳ esperar eu']], mode, (v) => { stop(); mode = v; clearMarks(); res.replaceChildren(); drawOpts(); }));
  };
  const sw = (label, get, set) => { const b = h('button', { class: `tb-sw${get() ? ' on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(get()), onclick: () => { set(!get()); b.classList.toggle('on', get()); b.setAttribute('aria-checked', String(get())); } }, h('i', {}), h('span', {}, label)); return b; };
  const secs = parsed.sections.length ? h('div', { class: 'tb-secs' }, h('span', { class: 'vv-lab' }, 'ir para'), ...parsed.sections.map((s) => h('button', { class: 'vv-chip', type: 'button', onclick: () => { if (run) stop(); cursor = s.slot; setHead(s.slot); scroll.scrollLeft = Math.max(0, s.slot * CW - 40); } }, s.label))) : null;
  const res = h('div', { class: 'tb-res', 'aria-live': 'polite' });
  const status = h('p', { class: 'tb-status muted', role: 'status' });
  /* áudio */
  const bufs = new Map();
  const pluckAt = (midi, t, v = 0.7) => { const c = audio(); let b = bufs.get(midi); if (!b) { const d = pluck(P.freqOf(midi), c.sampleRate, 3); b = c.createBuffer(1, d.length, c.sampleRate); b.copyToChannel(d, 0); bufs.set(midi, b); } const s = c.createBufferSource(); s.buffer = b; const g = c.createGain(); g.gain.value = v; s.connect(g); g.connect(out()); s.start(Math.max(t, c.currentTime)); };
  let run = null; let mic = null;
  const slotNow = () => (run ? (audio().currentTime - run.t0) / run.step : cursor);
  const clearMarks = () => { svg.querySelectorAll('.tb-n').forEach((g) => g.classList.remove('ok', 'bad', 'now')); };
  const paint = (slot, ok) => (mark.get(slot) || []).forEach((g) => { g.classList.remove('now'); g.classList.add(ok ? 'ok' : 'bad'); });
  /* microfone */
  async function openMic() {
    if (mic) return mic;
    const stream = await getMic(); const c = audio(); const src = c.createMediaStreamSource(stream); const an = c.createAnalyser(); an.fftSize = 8192; an.smoothingTimeConstant = 0; src.connect(an);
    document.documentElement.dataset.mic = 'on'; const buf = new Float32Array(an.fftSize); const lo = drum ? 0 : Math.min(...parsed.events.filter((e) => e.midi).map((e) => e.midi)); const hi = drum ? 0 : Math.max(...parsed.events.filter((e) => e.midi).map((e) => e.midi));
    mic = { det: [], ons: [], onset: P.onsetDetector({ ratio: 3, floor: 0.02, gap: 0.07 }), tick: 0,
      read() { an.getFloatTimeDomainData(buf); const t = c.currentTime; const tail = buf.subarray(buf.length - 1024); if (this.onset(P.rms(tail), t)) this.ons.push(t);
        if (!drum && (this.tick++ % 2) === 0) { const w = buf.subarray(buf.length - 4096); if (P.rms(w) > 0.01) { const r = P.detectPitch(w, c.sampleRate, { min: Math.max(40, Math.floor(P.freqOf(lo) * 0.8)), max: Math.ceil(P.freqOf(hi) * 1.7) }); if (r && r.clarity > 0.8) this.det.push({ t, f: r.freq }); } }
        const cut = t - 3; while (this.det.length && this.det[0].t < cut) this.det.shift(); while (this.ons.length && this.ons[0] < cut) this.ons.shift(); },
      stop() { try { src.disconnect(); } catch { /* ok */ } stream.getTracks().forEach((t) => t.stop()); delete document.documentElement.dataset.mic; } };
    return mic;
  }
  const closeMic = () => { if (mic) { mic.stop(); mic = null; } };
  /* tocar */
  const evAudio = parsed.events.filter((e) => !e.muted);
  async function start() {
    const c = audio(); try { await c.resume(); } catch { /* precisa de toque */ }
    if (mode !== 'ouvir') { try { await openMic(); } catch (e) { const [t, why] = micMessage(e); toast(`${t} ${why}`.slice(0, 120)); mode = 'ouvir'; drawOpts(); } }
    clearMarks(); res.replaceChildren();
    if (mode === 'esperar') return startWait();
    const step = T.stepSec(bpm, parsed.perBeat, speed); const beat = step * parsed.perBeat; const lead = count ? 4 * beat : 0.2; const t0 = c.currentTime + 0.15 + lead - cursor * step;
    run = { t0, step, beat, from: cursor, next: evAudio.findIndex((e) => e.slot >= cursor), nextClick: Math.ceil(cursor / parsed.perBeat), gi: grp.findIndex((g) => g.slot >= cursor), count, ok: 0, tot: 0, ended: false };
    if (count) for (let i = 0; i < 4; i++) click(c.currentTime + 0.15 + i * beat, i === 0 ? 2 : 1, 0.7);
    run.timer = setInterval(sched, 25); loop(); setPlay(true);
  }
  function sched() {
    if (!run || run.wait) return; const c = audio(); const horizon = c.currentTime + 0.14;
    while (run.next >= 0 && run.next < evAudio.length) { const e = evAudio[run.next]; const t = run.t0 + e.slot * run.step; if (t > horizon) break; if (mode === 'ouvir') { if (drum) VOICE[e.voice] && VOICE[e.voice](t, e.accent ? 1.15 : 0.85); else pluckAt(e.midi, t); } run.next++; }
    if (mode === 'junto' && !drum) while (run.nextClick * parsed.perBeat <= parsed.slots) { const t = run.t0 + run.nextClick * parsed.perBeat * run.step; if (t > horizon) break; click(t, run.nextClick % 4 === 0 ? 2 : 1, 0.35); run.nextClick++; }
  }
  function judge() { // confere cada momento depois da janela de tolerância
    if (!mic || !run || mode !== 'junto') return; const now = audio().currentTime; const lat = (audio().baseLatency || 0) + 0.04;
    while (run.gi >= 0 && run.gi < grp.length) {
      const g = grp[run.gi]; const tg = run.t0 + g.slot * run.step + lat; const w0 = tg - 0.14; const w1 = tg + Math.min(0.42, run.step * 1.6 + 0.2); if (now < w1) break;
      let ok; if (drum) ok = mic.ons.some((t) => t >= w0 && t <= w1); else ok = T.groupHit(g, mic.det.filter((d) => d.t >= w0 && d.t <= w1).map((d) => d.f));
      paint(g.slot, ok); run.tot++; if (ok) run.ok++; run.gi++;
    }
  }
  function loop() {
    const c = audio(); const tick = () => {
      if (!run || run.wait) return; if (mic) mic.read(); const s = slotNow(); if (s >= 0) setHead(Math.min(s, parsed.slots)); judge();
      const g = grp[Math.max(0, grp.findIndex((x) => x.slot >= s))]; svg.querySelectorAll('.tb-n.now').forEach((n) => n.classList.remove('now')); if (g && s >= 0) (mark.get(g.slot) || []).forEach((n) => { if (!n.classList.contains('ok') && !n.classList.contains('bad') && g.slot - s < 1) n.classList.add('now'); });
      status.textContent = s < 0 ? 'prepare-se…' : mode === 'junto' ? `${run.ok} de ${run.tot} certas até agora` : '';
      if (s > parsed.slots + 2 || (mode !== 'junto' && s > parsed.slots + 1)) { finish(); return; }
      run.raf = requestAnimationFrame(tick);
    }; run.raf = requestAnimationFrame(tick); void c;
  }
  function finish() {
    if (!run) return; const r = run; stop(); cursor = 0; setHead(0); scroll.scrollLeft = 0;
    if (mode === 'junto' && r.tot) summary(r.ok, r.tot);
  }
  function summary(ok, tot) {
    const p = T.pct(ok, tot); const msg = p >= 90 ? 'mandou muito bem! 🔥' : p >= 70 ? 'tá quase lá! repete mais uma vez' : 'sem pressa: tenta em 50% ou no modo “esperar eu”';
    res.replaceChildren(h('div', { class: `card pad tb-score${p >= 90 ? ' top' : ''}` }, h('b', {}, `${p}%`), h('span', {}, `${ok} de ${tot} notas certas`), h('em', {}, msg)));
    store.upsert(KIND, id, { best: Math.max(D.best || 0, p), last: p, n: (D.n || 0) + 1, lastAt: Date.now() }); D.best = Math.max(D.best || 0, p); D.n = (D.n || 0) + 1;
  }
  /* modo "esperar eu": só avança quando você toca a nota certa */
  function startWait() {
    const c = audio(); let wi = Math.max(0, grp.findIndex((g) => g.slot >= cursor)); let advT = c.currentTime; let ok = 0;
    run = { wait: true, ended: false }; setPlay(true);
    const show = () => { svg.querySelectorAll('.tb-n.now').forEach((n) => n.classList.remove('now')); const g = grp[wi]; if (g) { (mark.get(g.slot) || []).forEach((n) => n.classList.add('now')); setHead(g.slot); } };
    show();
    const tick = () => {
      if (!run || !run.wait) return; mic.read(); const g = grp[wi]; const now = c.currentTime;
      if (g && mic.ons.some((t) => t > advT)) {
        const okNow = drum ? true : T.groupHit(g, mic.det.filter((d) => d.t > advT).map((d) => d.f));
        if (okNow) { paint(g.slot, true); ok++; wi++; advT = now + 0.12; mic.ons.length = 0; mic.det.length = 0; show(); }
      }
      status.textContent = g ? `toque a nota ${wi + 1} de ${grp.length}` : '';
      if (!g) { const tot = grp.length; stop(); cursor = 0; setHead(0); res.replaceChildren(h('div', { class: 'card pad tb-score top' }, h('b', {}, '✓'), h('span', {}, `${ok} de ${tot} notas na ordem`), h('em', {}, 'agora tenta no modo “tocar junto” 🎤'))); return; }
      run.raf = requestAnimationFrame(tick);
    }; run.raf = requestAnimationFrame(tick);
  }
  function stop() { if (!run) return; clearInterval(run.timer); cancelAnimationFrame(run.raf); run = null; setPlay(false); status.textContent = ''; svg.querySelectorAll('.tb-n.now').forEach((n) => n.classList.remove('now')); closeMic(); }
  function setPlay(on) { play.replaceChildren(kimg(on ? 'stop' : 'play'), h('span', {}, on ? 'parar' : 'tocar')); play.classList.toggle('on', on); play.setAttribute('aria-label', on ? 'Parar' : 'Tocar'); }
  play.addEventListener('click', () => { if (run) { cursor = Math.max(0, Math.floor(slotNow())); stop(); setHead(cursor); } else start(); });
  drawOpts(); setHead(0);
  host.append(h('div', { class: 'tb-wrap tb-view' },
    h('a', { class: 'tb-voltar', href: '#/biblioteca' }, kimg('back'), h('span', {}, 'biblioteca')), banner(D.title, `${T.catLabel(D.cat)}${D.capo ? ` · capo ${D.capo}` : ''}${D.best != null ? ` · melhor ${D.best}%` : ''}`),
    h('section', { class: 'card pad tb-card' }, board, h('div', { class: 'tb-bar2' }, restart, play, h('div', { class: 'tb-bpmbox' }, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mais devagar', onclick: () => bpmSet(-5) }, kimg('minus')), bpmOut, h('span', {}, 'bpm'), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mais rápido', onclick: () => bpmSet(5) }, kimg('plus')))), status, res),
    h('section', { class: 'card pad tb-opts' }, modes, spd, secs, h('div', { class: 'tb-sws' }, sw('rolagem automática', () => auto, (v) => { auto = v; }), sw('contagem de 4 tempos', () => count, (v) => { count = v; })),
      h('p', { class: 'muted tb-dica' }, 'ouvir: o app toca · tocar junto: você toca e o app confere pelo microfone · esperar eu: ele só avança quando você acerta a nota. toque numa coluna da tablatura pra escolher onde começar.')),
    h('div', { class: 'row end tb-edit-row' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => editSheet(rec, () => { location.reload(); }) }, kimg('settings'), h('span', {}, 'editar tablatura')))));
  const st = (D.yt || D.pdfName) ? estudo(rec) : null; if (st) { const v = host.querySelector('.tb-view'); v.insertBefore(st.el, v.querySelector('.tb-edit-row')); }
  return () => { stop(); closeMic(); if (st) st.cleanup(); };
}

export function mount(host, parts = []) { return parts && parts[0] ? mountView(host, parts[0]) : mountList(host); }
