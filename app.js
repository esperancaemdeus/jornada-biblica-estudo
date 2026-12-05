const $ = (selector) => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
const overlay = $('#dialog-overlay');
const modalBackground = [$('.skip'),$('.top'),main,$('#player')];
let previousFocus;
const modalOpen = () => !overlay.hidden;
const focusable = () => [...dialog.querySelectorAll('a[href],button,input,textarea,[tabindex="0"]')]
  .filter(element => !element.disabled && element.getClientRects().length);
function closeModal() {
  if(!modalOpen()) return;
  overlay.hidden = true;
  document.body.classList.remove('modal-open');
  modalBackground.forEach(element => { element.inert = false; });
  if(previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  previousFocus = null;
}
const preferencesKey = 'jornada-biblica-estudo-v1';
let preferences = {last:'GEN/1', size:24, marks:{}, notes:{}, hymns:{}, speed:1, theme:'light', speech:true};
try { Object.assign(preferences, JSON.parse(localStorage.getItem(preferencesKey))); } catch {}
function save() {
  try { localStorage.setItem(preferencesKey, JSON.stringify(preferences)); }
  catch { notify('Não foi possível salvar neste navegador.'); }
}
function applyPreferences() {
  const root = document.documentElement;
  root.dataset.theme = preferences.theme;
  root.dataset.focus = Boolean(preferences.focus);
  root.style.setProperty('--size', preferences.size + 'px');
}
applyPreferences();
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[char]);
const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase();
const branches = [
  ['biblia','Bíblia','▤'], ['estudos','Estudos','◇'], ['oracoes','Orações','♧'], ['harpa','Harpa Cristã','♫']
];
let books, editorial, hymns, locationVersion = 0, current, selectedVerse, installPrompt, statusTimer;
const cache = new Map();
const colors = {ouro:'#ffe49a', rosa:'#ffc7d6', laranja:'#ffd1aa', verde:'#c8edbb', azul:'#cfe4ff'};
const readings = {
  'EXO/2': {title:'O nascimento de Moisés', detail:'O capítulo acompanha o nascimento de Moisés, sua descoberta pela filha de Faraó e os acontecimentos que o levam a Midiã.', refs:[['ACT',7,20],['HEB',11,23]]},
  'GEN/1': {title:'A criação', detail:'O capítulo organiza a criação em seis dias. Primeiro aparecem as distinções que ordenam o mundo, como luz e trevas. Depois surgem os seres que habitam esses espaços. A imagem de Deus em 1:26–27 orienta a leitura da responsabilidade humana diante da criação.', refs:[['PSA',8,4],['JHN',1,1]]},
  'JHN/14': {title:'O caminho, a verdade e a vida', detail:'Jesus fala aos discípulos no contexto de sua despedida. O diálogo com Tomé dá lugar à afirmação de 14:6, e a segunda parte do capítulo trata da presença do Consolador e da promessa de paz.', refs:[['JHN',13,36],['JHN',16,7],['ACT',2,1]]}
};
const speechMarks = {
  'GEN/1': {
    3:['god','Haja luz'], 6:['god','Haja expansão'], 9:['god','Juntem-se as águas'],
    11:['god','Produza a terra'], 14:['god','Haja luminares'], 20:['god','Produzam as águas'],
    22:['god','Frutificai'], 24:['god','Produza a terra'], 26:['god','Façamos'],
    28:['god','Frutificai'], 29:['god','Eis que'], 30:['god','E a todo']
  }
};
const fetchJSON = async (name) => {
  const response = await fetch('./data/' + name + '.json');
  if (!response.ok) throw new Error('Falha ao carregar ' + name);
  return response.json();
};
async function fetchOptional(name) {
  try {
    const value = await fetchJSON(name);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function getBook(id) {
  if (!cache.has(id)) {
    cache.set(id, fetchJSON(id).catch(error => { cache.delete(id); throw error; }));
  }
  return cache.get(id);
}
const bookByID = (id) => books.find(book => book.id === id);
const bibleLink = (id,ch,v) => '#biblia/' + id + '/' + ch + (v ? '/' + v : '');
const label = (id,ch,v) => bookByID(id).name + ' ' + ch + (v ? ':' + v : '');
function showDialog(title, html) {
  const wasOpen = modalOpen();
  if(!wasOpen) previousFocus = document.activeElement;
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML = html;
  overlay.hidden = false;
  document.body.classList.add('modal-open');
  modalBackground.forEach(element => { element.inert = true; });
  dialog.scrollTop = 0;
  dialog.focus({preventScroll:true});
}
$('#close').onclick = closeModal;
overlay.addEventListener('click', event => { if(event.target === overlay) closeModal(); });
dialog.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if(link) { event.preventDefault(); goTo(link.getAttribute('href')); }
});
document.addEventListener('keydown', event => {
  if(!modalOpen()) return;
  if(event.key === 'Escape') { event.preventDefault(); closeModal(); }
  if(event.key !== 'Tab') return;
  const controls = focusable();
  const first = controls[0], last = controls.at(-1);
  if(!first) { event.preventDefault(); return; }
  if(document.activeElement === dialog || (event.shiftKey && document.activeElement === first) ||
    (!event.shiftKey && document.activeElement === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});
function notify(message) {
  $('#status').textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { $('#status').textContent = ''; }, 3400);
}
const featured = [
  ['PSA',91,'1','Refúgio e confiança'], ['PSA',23,'1','Cuidado e direção'],
  ['ISA',41,'10','Coragem em tempos difíceis'], ['MAT',11,'28','Descanso para quem está cansado'],
  ['ROM',8,'38','O amor de Deus'], ['PHP',4,'6','Oração em meio à ansiedade']
];
// The original 1440×320 files contain four 360px panels.
const bookCoverPanels = {
  '1CH':1,'1JN':1,'1PE':1,'1TH':1,'2CO':2,'2PE':2,'2TI':3,
  DAN:1,DEU:1,EST:1,EZK:1,GAL:1,HAB:1,HAG:1,HEB:1,HOS:1,ISA:2,JAS:1,
  JHN:1,JOB:1,JON:2,JOS:1,MAT:2,MIC:1,MRK:1,NAM:1,NEH:1,NUM:2,
  PHP:1,PRO:3,PSA:2,RUT:2,SNG:1,TIT:1,ZEC:1
};
const panelPositions = ['1.786%','33.929%','66.071%','98.214%'];
function cover(id, extra = '') {
  const position = panelPositions[bookCoverPanels[id] ?? 0];
  return `<img class="book-cover ${extra}" src="./assets/livros/${id}.webp" alt=""
    width="320" height="320" style="--book-panel:${position}" ${extra ? '' : 'loading="lazy"'} decoding="async">`;
}
function featuredLinks() {
  return featured.map(([id,ch,v,theme]) => `<a class="featured-link" href="${bibleLink(id,ch,v)}"><strong>${escape(label(id,ch,v))}</strong><span>${theme}</span></a>`).join('');
}
function bookList(id) {
  return ['Antigo Testamento','Novo Testamento'].map((name,i) =>
    `<details ${bookByID(id).testament === i ? 'open' : ''}><summary>${name}</summary><div class="library-books">` +
    books.filter(book => book.testament === i).map(book =>
      `<a class="book-card ${book.id === id ? 'selected' : ''}" href="${bibleLink(book.id,1)}">${cover(book.id)}<span class="book-name">${escape(book.name)}</span></a>`).join('') +
    '</div></details>').join('');
}
function chooseBook(area,id) {
  showDialog('Escolher livro', `<input class="picker-search" id="book-query" type="search" placeholder="Buscar livro" aria-label="Buscar livro">
    <div class="picker-tabs" role="group" aria-label="Testamento"><button data-testament="0">Antigo Testamento</button><button data-testament="1">Novo Testamento</button></div>
    <div class="picker-books" id="book-picker"></div><p id="book-feedback" role="status"></p>`);
  let testament = bookByID(id).testament;
  const query = $('#book-query');
  const tabs = [...dialog.querySelectorAll('[data-testament]')];
  function update() {
    const q = normalize(query.value);
    tabs.forEach(button => button.setAttribute('aria-pressed', String(!q && Number(button.dataset.testament) === testament)));
    const shown = books.filter(book => q ? normalize(book.name).includes(q) || normalize(book.short) === q : book.testament === testament);
    $('#book-picker').innerHTML = shown.map(book => `<button class="book-card" data-pick-book="${book.id}">
      ${cover(book.id)}<span class="book-name">${escape(book.name)}</span></button>`).join('');
    $('#book-feedback').textContent = shown.length ? '' : 'Nenhum livro encontrado.';
    $('#book-picker').querySelectorAll('[data-pick-book]').forEach(button => {
      button.onclick = () => {
        const picked = button.dataset.pickBook;
        if(area === 'biblia') chooseChapter(picked,picked === id ? current.ch : 1);
        else goTo('#' + area + '/' + picked);
      };
    });
  }
  tabs.forEach(button => { button.onclick = () => { testament = Number(button.dataset.testament); query.value = ''; update(); }; });
  query.oninput = update;
  update();
}
function goTo(hash) {
  if(modalOpen()) closeModal();
  if(window.location.hash === hash) route();
  else window.location.hash = hash;
}
function chooseChapter(id,ch) {
  const book = bookByID(id);
  showDialog(escape(book.name) + ' · Capítulos', `<div class="picker-tabs"><button data-action="books">‹ Livros</button></div>
    <div class="chapter-grid">${Array.from({length:book.count}, (_,i) =>
      `<a class="button" ${ch === i+1 ? 'aria-current="true"' : ''} href="${bibleLink(id,i+1)}">${i+1}</a>`).join('')}</div>`);
  dialog.querySelector('[aria-current="true"]')?.focus();
}
function adjacent(id,ch,delta) {
  const index = books.findIndex(book => book.id === id);
  const book = books[index];
  const next = ch + delta;
  if(next >= 1 && next <= book.count) return bibleLink(id,next);
  const neighbor = books[index + delta];
  return neighbor ? bibleLink(neighbor.id,delta < 0 ? neighbor.count : 1) : '';
}
function formatVerse(id,ch,number,body) {
  if (!preferences.speech) return escape(body);
  const mark = speechMarks[id + '/' + ch]?.[number];
  if (mark) {
    const start = body.indexOf(mark[1]);
    if(start !== -1) {
      const narration = {'3':'; e houve luz','9':': e foi assim','11':': e foi assim','15':': e foi assim','24':': e foi assim','30':': e foi assim'};
      const ending = narration[number] ? body.indexOf(narration[number],start) : -1;
      const end = ending < 0 ? body.length : ending;
      return escape(body.slice(0,start)) + `<span class="${mark[0]}">${escape(body.slice(start,end))}</span>` + escape(body.slice(end));
    }
  }
  if (id === 'JHN' && ch === 14) {
    const start = number === '6' ? body.indexOf(':') + 1 : 0;
    if (['1','2','3','4','6','7','9','10','11','12','13','14','15','16','17','18','19','20','21','23','24','25','26','27','28','29','30','31'].includes(number)) {
      const inline = ['9','23'].includes(number) ? body.indexOf(':') + 1 : start;
      if (!['6','9','23'].includes(number) || inline > 0) return escape(body.slice(0,inline)) + `<span class="jesus">${escape(body.slice(inline))}</span>`;
    }
  }
  return escape(body);
}
const illustrationFile = (file) => typeof file === 'string' && /^[a-z0-9-]+\.webp$/.test(file);
function scenesFor(id,ch) {
  const items = illustrations.chapters?.[id + '/' + ch];
  return Array.isArray(items) ? items.filter(item => item && Number.isInteger(item.first) &&
    Number.isInteger(item.last) && item.last >= item.first && illustrationFile(item.file)) : [];
}
function sceneFigure(scene) {
  return `<figure class="passage-figure"><img src="./assets/cenas/${scene.file}" alt="${escape(scene.description)}"
    width="640" height="360" loading="lazy" decoding="async"></figure>`;
}
function sceneCards(id,ch,scenes) {
  if(!scenes.length) return '';
  return `<section class="chapter-scenes"><span class="eyebrow">Neste capítulo</span><h2>Cenas da passagem</h2>
    ${scenes.map(scene => `<a class="scene-card" href="${bibleLink(id,ch,scene.first)}">${sceneFigure(scene)}
      <div class="scene-caption"><span class="eyebrow">${escape(label(id,ch,scene.first) + (scene.last === scene.first ? '' : '–' + scene.last))}</span>
      <h3>${escape(scene.title)}</h3></div></a>`).join('')}</section>`;
}
function studyContent(id,ch) {
  const data = editorial[id], study = readings[id + '/' + ch];
  const refs = study?.refs.map(([b,c,v]) => `<li><a href="${bibleLink(b,c,v)}">${escape(label(b,c,v))}</a></li>`).join('');
  const prepared = current?.book.id === id && current.ch === ch ? current.verses.filter(verse => verse[2]?.length) : [];
  return `<details open><summary>Estudo do capítulo</summary><p>${escape(study?.detail || 'Abra um versículo para consultar as notas de tradução disponíveis nesta edição.')}</p></details>
  <details><summary>Contexto do livro</summary><p>${escape(data.intro)}</p></details>
  ${refs ? `<details><summary>Referências cruzadas</summary><ul>${refs}</ul></details>` : ''}
  ${prepared.length ? `<details><summary>Notas da edição</summary><ul>${prepared.map(([v,,notes]) => `<li><a href="${bibleLink(id,ch,v)}">${escape(v)}</a> · ${escape(notes.join(' • '))}</li>`).join('')}</ul></details>` : ''}
  <details><summary>Orações de ${escape(bookByID(id).name)}</summary><ul>${data.prayers.map(([ref,title],i) => `<li><a href="#oracoes/${id}/${i+1}">${escape(title)}</a> · ${escape(ref)}</li>`).join('')}</ul></details>`;
}
async function renderBible(parts,version) {
  const [id,chapter,focusVerse] = parts.length ? parts : preferences.last.split('/');
  const book = bookByID(id) || books[0];
  const ch = Math.max(1,Math.min(book.count,parseInt(chapter,10) || 1));
  const verses = (await getBook(book.id))[ch - 1];
  if(version !== locationVersion) return;
  current = {book,ch,verses};
  preferences.last = book.id + '/' + ch;
  save();
  const previous = adjacent(book.id,ch,-1), next = adjacent(book.id,ch,1);
  const scenes = scenesFor(book.id,ch);
  main.innerHTML = `<div class="layout"><aside class="library" aria-label="Livros da Bíblia">${bookList(book.id)}</aside>
  <article class="reader"><div class="chapter-bar">
  ${previous ? `<a class="button" aria-label="Capítulo anterior" href="${previous}">‹</a>` : '<button disabled aria-label="Capítulo anterior">‹</button>'}
  <button data-action="books" class="mobile-books">Livros</button><button data-action="chapters">Capítulo ${ch} ▾</button>
  ${next ? `<a class="button" aria-label="Próximo capítulo" href="${next}">›</a>` : '<button disabled aria-label="Próximo capítulo">›</button>'}
  </div><div class="reading-head reading-book">
  <div class="reading-book-title">${cover(book.id,'reader-cover')}<div><span class="eyebrow">Bíblia Livre · BLIVRE</span><h1>${escape(label(book.id,ch))}</h1></div></div>
  <button data-action="listen">▷ Ouvir capítulo</button></div>
  <div class="chips"><button class="study-toggle" data-action="chapter-study">Estudo</button><button data-action="featured">Palavras de esperança</button>${scenes.length ? '<button class="scenes-toggle" data-action="scenes">Cenas da passagem</button>' : ''}</div>
  <p class="section-title">${escape(readings[book.id + '/' + ch]?.title || 'Texto bíblico')}</p>
  ${verses.map(([v,body]) => {
    const key = book.id + '/' + ch + '/' + v;
    const mark = colors[preferences.marks[key]];
    return `<button class="verse ${featured.some(([b,c,n]) => b === book.id && c === ch && n === v) ? 'editorial-mark' : ''}" id="verso-${escape(v)}" data-verse="${escape(v)}" ${mark ? `data-mark style="--mark:${mark}"` : ''}>
    <span class="num">${escape(v)}</span><span class="verse-text">${formatVerse(book.id,ch,v,body)}${preferences.notes[key] ? ' <small aria-label="Com anotação">✎</small>' : ''}</span></button>`;
  }).join('')}</article><aside class="study" aria-label="Estudo">${sceneCards(book.id,ch,scenes)}<div class="study-feature"><span class="eyebrow">Seleção de passagens</span><h2>Palavras de esperança</h2>${featuredLinks()}</div>${studyContent(book.id,ch)}</aside></div>`;
  if (focusVerse) {
    const element = document.getElementById('verso-' + focusVerse);
    if(element) { element.scrollIntoView({block:'center'}); element.focus({preventScroll:true}); }
  }
}
function displayPrayers(parts) {
  const book = bookByID(parts[0]) || bookByID(preferences.last.split('/')[0]) || books[0];
  const intro = editorial[book.id];
  const index = Number(parts[1]) - 1;
  const prayerText = ([ref,title,request],i) => {
    const customArt = prayerArt[book.id + '/' + (i+1)];
    const defaultArt = illustrations.prayers?.[book.id + '/' + ref];
    const source = illustrationFile(customArt) ? './assets/oracoes/' + customArt :
      illustrationFile(defaultArt) ? './assets/cenas/' + defaultArt : '';
    const [ch,v] = ref.split(':');
    return `<article class="card prayer-card" id="oracao-${i+1}">
      ${source ? `<img class="prayer-cover" src="${source}" alt="" width="640" height="360" loading="lazy" decoding="async">` : ''}
      <div class="prayer-copy"><div class="eyebrow">${escape(book.name + ' ' + ref)}</div><h3>${escape(title)}</h3>
      <p>Senhor, ${escape(request)}. Ajuda-nos a viver esta oração nas escolhas de hoje. Amém.</p>
      <a href="${bibleLink(book.id,ch,v.split('-')[0])}">Ler passagem</a></div></article>`;
  };
  main.innerHTML = `<section class="page prayer-page"><div class="prayer-heading"><div><span class="eyebrow">Orações por livro</span><h1>Orações de ${escape(book.name)}</h1><p>${escape(intro.intro)}</p></div><button data-action="pick-prayer" data-book="${book.id}">Escolher livro ▾</button></div>
    <div class="cards prayer-cards">${intro.prayers.map(prayerText).join('')}</div></section>`;
  if(index >= 0 && index < 3) $('#oracao-' + (index+1)).scrollIntoView({block:'center'});
}
function displayStudies(parts) {
  const book = bookByID(parts[0]) || bookByID(preferences.last.split('/')[0]) || books[0];
  main.innerHTML = `<section class="page"><div class="study-heading">${cover(book.id,'reader-cover')}<div><span class="eyebrow">${escape(book.name)}</span><h1>Estudos</h1><p>Panorama dos livros, notas da edição e guias de leitura.</p></div></div>
  <div class="formline"><button data-action="pick-study" data-book="${book.id}">${escape(book.name)} ▾</button></div>
  <div class="cards"><article class="card"><h3>${escape(book.name)}</h3><p>${escape(editorial[book.id].intro)}</p><a href="${bibleLink(book.id,1)}">Abrir a leitura</a></article>
  <article class="card"><h3>Estudos de capítulo</h3><p><a href="#biblia/GEN/1">Gênesis 1 · A criação</a></p><p><a href="#biblia/JHN/14">João 14 · O caminho, a verdade e a vida</a></p></article>
  <article class="card"><h3>Glossário</h3><p><strong>Torá</strong> · termo hebraico para instrução ou lei, usado também para os cinco primeiros livros.</p><p><strong>Abbá</strong> · palavra aramaica para pai, preservada em Marcos 14:36.</p><p><strong>Evangelho</strong> · do grego <i>euangélion</i>, boa notícia.</p></article></div></section>`;
}
let hymnFilter = {query:'', favorites:false};
let hymnContent, prayerArt = {}, illustrations = {}, recording;
function showHymnRows() {
  const query = $('#hymn-search').value;
  const favoritesOnly = $('#hymn-faves').checked;
  hymnFilter = {query,favorites:favoritesOnly};
  const q = normalize(query);
  const rows = hymns.filter(([n,title]) => (!favoritesOnly || preferences.hymns[n]) &&
    (!q || (/^\d+$/.test(q) ? n === Number(q) : normalize(title).includes(q))));
  $('#hymn-count').textContent = rows.length + (rows.length === 1 ? ' hino' : ' hinos');
  $('#hymn-rows').innerHTML = rows.map(([n,title]) => `<div class="row">
    <a ${Number(location.hash.split('/')[1]) === n ? 'aria-current="page"' : ''} href="#harpa/${n}"><strong>${String(n).padStart(3,'0')}</strong> ${escape(title)}</a>
    <button data-hymn="${n}" aria-pressed="${Boolean(preferences.hymns[n])}" aria-label="Favoritar hino ${n}">${preferences.hymns[n] ? '★' : '☆'}</button></div>`).join('') || '<p>Nenhum hino encontrado.</p>';
}
const hymnStorageKey = 'jornada-biblica-harpa-letras-v1';
let localHymns;
function normalizeHymnImport(data) {
  const result = {};
  const clean = (text) => typeof text === 'string' ? text.replace(/<br\s*\/?\s*>/gi,'\n').trim() : '';
  for(let n = 1; n <= 640; n++) {
    const item = data?.[n];
    if(!item || typeof item !== 'object') continue;
    let sections;
    if(Array.isArray(item.sections)) {
      sections = item.sections.map((section,i) => ({
        title:clean(section?.title) || 'Estrofe ' + (i+1), text:clean(section?.text)
      }));
    } else if(item.verses && typeof item.verses === 'object') {
      const verses = Object.entries(item.verses).filter(([key]) => /^\d+$/.test(key))
        .sort(([a],[b]) => Number(a) - Number(b));
      sections = verses.map(([key,text]) => ({title:'Estrofe ' + key,text:clean(text)}));
      const chorus = clean(item.coro);
      if(chorus && sections.length) sections.splice(1,0,{title:'Refrão',text:chorus});
    }
    sections = sections?.filter(section => section.text);
    if(sections?.length) result[n] = {sections};
  }
  return result;
}
function hymnSections(n) {
  const entries = localHymns?.[n]?.sections || hymnContent?.[n]?.sections;
  return Array.isArray(entries) ? entries.filter(item => item && typeof item.text === 'string' && item.text.trim()) : [];
}
function showHymnImport() {
  showDialog('Importar letras da Harpa',`
    <p>Escolha um arquivo JSON de letras para leitura e narração neste dispositivo.</p>
    <p class="hint">A importação fica neste navegador. O arquivo pode conter os 640 hinos ou apenas parte do hinário.</p>
    <label for="harpa-import">Arquivo de letras (.json)</label>
    <input id="harpa-import" type="file" accept=".json,application/json">
    <p id="harpa-import-feedback" role="status"></p>`);
}
async function importHymns(field) {
  const file = field.files?.[0];
  const feedback = $('#harpa-import-feedback');
  if(!file || !feedback) return;
  field.disabled = true;
  try {
    if(file.size > 2_000_000) throw new Error('Escolha um arquivo JSON de até 2 MB.');
    let data;
    try { data = JSON.parse((await file.text()).replace(/^\uFEFF/,'')); }
    catch { throw new Error('O arquivo não contém JSON válido.'); }
    const imported = normalizeHymnImport(data);
    const count = Object.keys(imported).length;
    if(!count) throw new Error('Nenhuma letra reconhecida. Use um JSON organizado pelo número do hino.');
    const merged = {...localHymns,...imported};
    try { localStorage.setItem(hymnStorageKey,JSON.stringify(merged)); }
    catch { throw new Error('O navegador não conseguiu guardar as letras. Libere espaço e tente novamente.'); }
    localHymns = merged;
    if(!dialog.contains(field)) return;
    closeModal();
    await route(false);
    notify(count + (count === 1 ? ' hino importado.' : ' hinos importados.'));
  } catch (error) { feedback.textContent = error.message; }
  finally { field.disabled = false; }
}
function showRecording(n) {
  const filename = hymnContent[n]?.audio;
  if (typeof filename !== 'string' || !/^[a-z0-9-]+\.(mp3|ogg|m4a)$/.test(filename)) return;
  stopAudio();
  if(recording) recording.pause();
  recording = new Audio('./assets/harpa/' + filename);
  const player = recording;
  const refresh = () => {
    const button = $('#recording-toggle');
    const seek = $('#recording-seek');
    if(!button || !seek || recording !== player) return;
    button.textContent = player.paused ? '▷ Tocar gravação' : 'Ⅱ Pausar gravação';
    seek.max = Number.isFinite(player.duration) ? player.duration : 0;
    seek.value = player.currentTime;
  };
  for (const event of ['timeupdate','loadedmetadata','pause','play','ended']) player.addEventListener(event,refresh);
  player.play().catch(() => notify('Gravação indisponível.'));
}
async function renderHarpa(parts,version) {
  [hymns,hymnContent] = await Promise.all([hymns || fetchJSON('harpa'),hymnContent || fetchOptional('harpa-conteudo')]);
  if(version !== locationVersion) return;
  if(!localHymns) {
    try { localHymns = normalizeHymnImport(JSON.parse(localStorage.getItem(hymnStorageKey))); }
    catch { localHymns = {}; }
  }
  const available = hymns.filter(([number]) => hymnSections(number).length).length;
  const entry = hymns.find(([number]) => number === Number(parts[0]));
  const [n,title] = entry || [];
  const sections = entry ? hymnSections(n) : [];
  const hasRecording = entry && typeof hymnContent[n]?.audio === 'string';
  main.innerHTML = `<section class="page harpa-page ${entry ? 'hymn-open' : ''}">
    <aside class="hymn-catalog"><h1>Harpa Cristã</h1>
      <div class="formline hymn-filters"><input id="hymn-search" value="${escape(hymnFilter.query)}" type="search" placeholder="Buscar hino por número ou título" aria-label="Buscar hino por número ou título"><label><input type="checkbox" id="hymn-faves" ${hymnFilter.favorites ? 'checked' : ''}> Favoritos</label></div>
      <div class="formline harpa-acervo"><button data-action="hymn-import">Importar letras</button><span class="hint">${available} de ${hymns.length} letras disponíveis</span></div>
      <p id="hymn-count" class="eyebrow" aria-live="polite"></p><div id="hymn-rows" class="rows"></div>
    </aside>
    <article class="hymn-reader">${entry ? `<div class="banner hymn-banner"><span class="eyebrow">Hino ${String(n).padStart(3,'0')}</span><h2>${escape(title)}</h2></div>
    <div class="formline"><a class="button" href="#harpa">‹ Catálogo</a><button data-hymn-detail="${n}" aria-pressed="${Boolean(preferences.hymns[n])}">${preferences.hymns[n] ? '★ Favorito' : '☆ Favoritar'}</button>
      ${sections.length ? `<button data-hymn-audio="${n}">▷ Ouvir narração</button>` : ''}
      ${hasRecording ? `<button id="recording-toggle" data-recording="${n}">▷ Tocar gravação</button><input id="recording-seek" type="range" min="0" max="0" value="0" step="0.1" aria-label="Progresso da gravação">` : ''}
    </div>
    ${sections.length ? sections.map(({title:heading,text},i) => `<section class="card hymn-section" data-hymn-section="${i}"><h3>${escape(heading || 'Estrofe ' + (i+1))}</h3><p>${escape(text)}</p></section>`).join('') : '<section class="card hymn-section hymn-unavailable"><h3>Letra ainda sem cadastro</h3><p>Importe um arquivo de letras para ler e ouvir este hino neste dispositivo.</p><button data-action="hymn-import">Importar letras</button></section>'}
    ${hymnContent[n]?.credit ? `<p class="hint">${escape(hymnContent[n].credit)}</p>` : ''}`
    : '<div class="banner hymn-banner"><h2>Harpa Cristã</h2><p>Escolha um hino no catálogo para abrir sua página.</p></div>'}</article></section>`;
  $('#hymn-search').oninput = showHymnRows;
  $('#hymn-faves').onchange = showHymnRows;
  showHymnRows();
}
async function renderSearch(query,version) {
  main.innerHTML = `<section class="page"><h1>Busca</h1><p>Procurando por <strong>${escape(query)}</strong>…</p><div class="rows" id="results"></div></section>`;
  const term = normalize(query);
  const list = [];
  const matches = await Promise.all(books.map(async book => {
    try {
      const chapters = await getBook(book.id);
      return chapters.flatMap((verses,i) => verses.filter(([,body]) => normalize(body).includes(term)).slice(0,100)
        .map(([v,body]) => [bibleLink(book.id,i+1,v),label(book.id,i+1,v),body]));
    } catch { return null; }
  }));
  if(version !== locationVersion) return;
  for (const results of matches) if(results) list.push(...results);
  main.querySelector('p').textContent = `${list.length > 100 ? 'Primeiros 100 de ' : ''}${list.length} resultados para “${query}”.${matches.includes(null) ? ' Alguns livros estavam indisponíveis.' : ''}`;
  $('#results').innerHTML = list.slice(0,100).map(([href,title,body]) => `<a class="row" href="${href}"><strong>${escape(title)}</strong><span>${escape(body)}</span></a>`).join('');
}
function reference(query) {
  const match = normalize(query).match(/^(.+?)\s*(\d+)(?:\s*[:.]\s*(\d+))?$/);
  if(!match) return null;
  const name = match[1].trim();
  const book = books.find(item => [item.name,item.short,item.id].some(word => normalize(word) === name));
  if(!book || Number(match[2]) < 1 || Number(match[2]) > book.count) return null;
  return bibleLink(book.id,Number(match[2]),match[3]);
}
$('#search').onsubmit = event => {
  event.preventDefault();
  const query = new FormData(event.currentTarget).get('q').trim();
  if(query) window.location.hash = reference(query) || '#busca/' + encodeURIComponent(query);
};
async function route(resetScroll = true) {
  const version = ++locationVersion;
  if (!books || !editorial) return;
  const [tab,...parts] = window.location.hash.slice(1).split('/');
  const active = branches.some(([key]) => key === tab) ? tab : tab === 'busca' ? 'busca' : 'biblia';
  $('#nav').innerHTML = branches.map(([key,text,icon]) => `<a href="#${key}" aria-label="${text}" ${key === active ? 'aria-current="page"' : ''}><span class="icon" aria-hidden="true">${icon}</span><span class="nav-label">${text}</span>${key === 'harpa' ? '<span class="nav-short" aria-hidden="true">Harpa</span>' : ''}</a>`).join('');
  if (modalOpen() && resetScroll) closeModal();
  if(recording && resetScroll) { recording.pause(); recording = null; }
  if (resetScroll) window.scrollTo(0,0);
  try {
    if(active === 'estudos') displayStudies(parts);
    else if(active === 'oracoes') displayPrayers(parts);
    else if(active === 'harpa') await renderHarpa(parts,version);
    else if(active === 'busca') {
      let query = '';
      try { query = decodeURIComponent(parts[0] || '').trim(); } catch {}
      if(query) await renderSearch(query,version);
      else main.innerHTML = '<p class="loading">Digite uma palavra ou referência para buscar.</p>';
    } else await renderBible(parts,version);
  } catch {
    if(version === locationVersion) main.innerHTML = '<p class="loading">Não foi possível carregar este conteúdo. Volte à Bíblia ou tente novamente com conexão.</p>';
  }
  if(version === locationVersion) refreshPlayer();
}
let audio, utterance, stopTimer, timerMinutes = 0;
const synth = window.speechSynthesis;
function refreshPlayer() {
  const player = $('#player');
  player.hidden = !audio;
  document.querySelectorAll('.playing').forEach(element => element.classList.remove('playing'));
  if(!audio) { player.innerHTML = ''; return; }
  const item = audio.items[audio.index];
  if(audio.title && window.location.hash === '#harpa/' + audio.hymn) {
    const section = document.querySelector(`[data-hymn-section="${item[0]}"]`);
    section?.classList.add('playing');
    if(audio.lastSection !== item[0]) section?.scrollIntoView({block:'nearest'});
    audio.lastSection = item[0];
  }
  if(!audio.title && current?.book.id === audio.id && current.ch === audio.ch && (window.location.hash.startsWith('#biblia') || !window.location.hash)) {
    document.getElementById('verso-' + item[0])?.classList.add('playing');
  }
  player.innerHTML = `<button class="play" data-audio="toggle" aria-label="${audio.paused ? 'Retomar' : 'Pausar'}">${audio.paused ? '▷' : 'Ⅱ'}</button>
  <button data-audio="prev" aria-label="Trecho anterior">‹</button><button data-audio="next" aria-label="Próximo trecho">›</button>
  <div class="track"><strong>${escape(audio.title || label(audio.id,audio.ch,item[0]))}</strong><progress value="${audio.index+1}" max="${audio.items.length}" aria-label="Progresso da narração"></progress></div>
  <button data-audio="options" aria-label="Ajustes da narração">${preferences.speed}×</button><button data-audio="stop" aria-label="Encerrar narração">×</button>`;
}
function stopAudio() {
  audio = null;
  utterance = null;
  clearTimeout(stopTimer);
  timerMinutes = 0;
  synth?.cancel();
  refreshPlayer();
}
function speak() {
  if(!audio) return;
  utterance = null;
  synth.cancel();
  synth.resume();
  const item = audio.items[audio.index];
  const speech = new SpeechSynthesisUtterance(item[1]);
  utterance = speech;
  speech.lang = 'pt-BR';
  speech.rate = preferences.speed;
  const voices = synth.getVoices().filter(voice => voice.lang.toLowerCase().replace('_','-') === 'pt-br');
  const preferredVoice = voices.find(voice => /natural|luciana|google/.test(voice.name.toLowerCase())) || voices[0];
  if(preferredVoice) speech.voice = preferredVoice;
  speech.onend = () => {
    if(utterance !== speech || !audio) return;
    if(audio.index + 1 >= audio.items.length) stopAudio();
    else { audio.index++; speak(); }
  };
  speech.onerror = event => {
    if(utterance !== speech || ['interrupted','canceled'].includes(event.error)) return;
    stopAudio(); notify('Narração indisponível neste dispositivo.');
  };
  audio.paused = false;
  synth.speak(speech);
  refreshPlayer();
}
function startAudio(verse) {
  if(!synth || !window.SpeechSynthesisUtterance) { notify('Este navegador não oferece narração.'); return; }
  recording?.pause();
  const {book,ch,verses} = current;
  const items = verse ? verses.filter(([v]) => v === verse) : verses;
  if(!items.length) return;
  clearTimeout(stopTimer);
  timerMinutes = 0;
  audio = {id:book.id,ch,items,index:0,paused:false};
  speak();
}
function showVerse(number) {
  const verse = current.verses.find(([v]) => v === number);
  if(!verse) return;
  selectedVerse = {number,key:current.book.id + '/' + current.ch + '/' + number,text:verse[1]};
  const title = label(current.book.id,current.ch,number);
  const scene = /^\d+$/.test(number) && scenesFor(current.book.id,current.ch).find(
    item => Number(number) >= item.first && Number(number) <= item.last);
  const prayers = editorial[current.book.id].prayers.map(([where,heading],i) => {
    const [ch,range] = where.split(':');
    const [start,end = start] = range.split('-').map(Number);
    return Number(ch) === current.ch && Number(number) >= start && Number(number) <= end
      ? `<p><a href="#oracoes/${current.book.id}/${i+1}">${escape(heading)}</a></p>` : '';
  }).join('');
  showDialog(title,`<p class="verse-preview">${formatVerse(current.book.id,current.ch,number,verse[1])}</p>
  ${scene ? `<div class="modal-scene">${sceneFigure(scene)}<p class="hint">${escape(scene.title)}</p></div>` : ''}
  <div class="actions"><button data-action="verse-audio">Ouvir</button><button data-action="copy">Copiar</button><button data-action="share">Compartilhar</button></div>
  <h3>Destaque</h3><div class="actions">${Object.entries(colors).map(([name,color]) => `<button data-color="${name}" style="background:${color};color:#202333">${name}</button>`).join('')}<button data-color="">Remover</button></div>
  <label for="note">Sua anotação</label><textarea id="note">${escape(preferences.notes[selectedVerse.key])}</textarea><button data-action="note">Salvar anotação</button>
  ${verse[2]?.length ? `<h3>Nota da edição</h3><p>${escape(verse[2].join(' • '))}</p>` : ''}${prayers}`);
}
function installed() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || preferences.installed;
}
function choices(title,key,entries) {
  return `<fieldset class="settings-choices"><legend>${title}</legend>${entries.map(([value,text]) =>
    `<label><input type="radio" name="${key}" data-pref="${key}" value="${value}" ${preferences[key] === value ? 'checked' : ''}><span>${text}</span></label>`).join('')}</fieldset>`;
}
function displaySettings() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  showDialog('Configurações',`<label>Tamanho do texto <input data-pref="size" type="range" min="19" max="37" value="${preferences.size}"></label>
  ${choices('Tema','theme',[['light','Marfim'],['dark','Escuro']])}
  <label><input data-pref="speech" type="checkbox" ${preferences.speech ? 'checked' : ''}> Colorir falas nos trechos revisados</label>
  <label><input data-pref="focus" type="checkbox" ${preferences.focus ? 'checked' : ''}> Modo leitura</label>
  <div class="actions"><button data-action="offline">Baixar Bíblia para leitura offline</button><button data-action="backup">Exportar dados</button><label class="button">Importar dados <input id="import" type="file" accept=".json,application/json" hidden></label></div>
  ${installed() ? '' : `<h3>Instalar aplicativo</h3>${installPrompt ? '<button data-action="install">Instalar aplicativo</button>' : ios ? '<p>No Safari, abra Compartilhar e toque em Adicionar à Tela de Início.</p>' : '<p>No navegador, abra o menu e procure Instalar app ou Adicionar à tela inicial.</p>'}`}
  <h3>Texto bíblico</h3><p>Bíblia Livre (BLIVRE), © 2018 Diego Santos, Mario Sérgio e Marco Teles. Almeida 1819, edição Textus Receptus. <a href="https://ebible.org/porbr2018/copyright.htm">Fonte</a> · <a href="https://creativecommons.org/licenses/by/4.0/br/">CC BY 4.0 Brasil</a>.</p>
  <p class="hint">A coloração das falas foi revisada em Gênesis 1 e João 14. Suas anotações e preferências ficam neste dispositivo.</p>`);
}
$('#settings').onclick = displaySettings;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  if(modalOpen() && $('#dialog-title').textContent === 'Configurações') displaySettings();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  preferences.installed = true;
  save();
  if(modalOpen() && $('#dialog-title').textContent === 'Configurações') displaySettings();
});
async function copy(text) {
  if(navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const field = document.createElement('textarea');
  field.value = text;
  (modalOpen() ? $('#dialog-body') : document.body).append(field);
  field.select();
  const success = document.execCommand('copy');
  field.remove();
  if(!success) throw new Error('copy');
}
async function downloadOffline(button) {
  const worker = navigator.serviceWorker?.controller;
  if(!worker) { notify('Abra o projeto em HTTPS e recarregue a página para ativar o modo offline.'); return; }
  button.disabled = true;
  const original = button.textContent;
  const channel = new MessageChannel();
  const time = setTimeout(() => {
    channel.port1.close();
    button.disabled = false;
    button.textContent = original;
    notify('O download não respondeu. Confira sua conexão e tente novamente.');
  }, 120000);
  channel.port1.onmessage = ({data}) => {
    if(data.progress) { button.textContent = 'Baixando ' + data.progress + '%'; return; }
    clearTimeout(time);
    channel.port1.close();
    button.disabled = false;
    button.textContent = original;
    notify(data.ok
      ? (data.missingCovers ? 'Bíblia pronta para leitura offline. Algumas capas não foram baixadas.' : 'Bíblia pronta para leitura offline.')
      : 'O download ficou incompleto. Tente novamente.');
  };
  worker.postMessage({type:'offline',books:books.map(book => book.id)},[channel.port2]);
}
document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if(!button) return;
  if(button.dataset.hymnAudio) {
    if(!synth || !window.SpeechSynthesisUtterance) { notify('Este navegador não oferece narração.'); return; }
    const n = Number(button.dataset.hymnAudio);
    const title = hymns.find(([number]) => number === n)?.[1];
    const items = hymnSections(n).map(({text},i) => [i,text]);
    if(title && items.length) {
      recording?.pause();
      clearTimeout(stopTimer);
      timerMinutes = 0;
      audio = {title,hymn:n,items,index:0,paused:false};
      speak();
    }
    return;
  }
  if(button.dataset.recording) {
    if(recording && !recording.paused) recording.pause();
    else if(recording) { recording.play().catch(() => notify('Gravação indisponível.')); }
    else showRecording(Number(button.dataset.recording));
    return;
  }
  if(button.dataset.verse) { showVerse(button.dataset.verse); return; }
  if(button.dataset.hymnDetail) {
    const n = button.dataset.hymnDetail;
    preferences.hymns[n] = !preferences.hymns[n];
    save();
    button.textContent = preferences.hymns[n] ? '★ Favorito' : '☆ Favoritar';
    button.setAttribute('aria-pressed',String(Boolean(preferences.hymns[n])));
    showHymnRows();
    return;
  }
  if(button.dataset.hymn) {
    const n = button.dataset.hymn;
    preferences.hymns[n] = !preferences.hymns[n];
    save(); showHymnRows();
    document.querySelector(`[data-hymn="${n}"]`)?.focus();
    return;
  }
  if(button.dataset.color !== undefined && selectedVerse) {
    if(button.dataset.color) preferences.marks[selectedVerse.key] = button.dataset.color;
    else delete preferences.marks[selectedVerse.key];
    save(); closeModal(); route(false); return;
  }
  if(button.dataset.audio && audio) {
    if(button.dataset.audio === 'stop') stopAudio();
    if(button.dataset.audio === 'prev' || button.dataset.audio === 'next') {
      audio.index = Math.max(0,Math.min(audio.items.length-1,audio.index + (button.dataset.audio === 'prev' ? -1 : 1)));
      speak();
    }
    if(button.dataset.audio === 'toggle') {
      if(audio.paused) synth.resume(); else synth.pause();
      audio.paused = !audio.paused; refreshPlayer();
    }
    if(button.dataset.audio === 'options') showDialog('Narração',choices('Velocidade','speed',[[.75,'0,75×'],[1,'1×'],[1.25,'1,25×'],[1.5,'1,5×']]) +
      `<fieldset class="settings-choices"><legend>Temporizador</legend>${[[0,'Fim da leitura'],[5,'5 min'],[15,'15 min'],[30,'30 min']].map(([value,text]) =>
      `<label><input type="radio" name="timer" data-timer value="${value}" ${timerMinutes === value ? 'checked' : ''}><span>${text}</span></label>`).join('')}</fieldset>`);

    return;
  }
  const action = button.dataset.action;
  if(action === 'hymn-import') { showHymnImport(); return; }
  if(action === 'books') chooseBook('biblia',current.book.id);
  if(action === 'chapters') chooseChapter(current.book.id,current.ch);
  if(action === 'pick-prayer') chooseBook('oracoes',button.dataset.book);
  if(action === 'pick-study') chooseBook('estudos',button.dataset.book);
  if(action === 'featured') showDialog('Palavras de esperança', '<div class="featured-grid">' + featuredLinks() + '</div>');
  if(action === 'scenes') showDialog('Cenas da passagem',sceneCards(current.book.id,current.ch,scenesFor(current.book.id,current.ch)));
  if(action === 'chapter-study') showDialog('Estudo',studyContent(current.book.id,current.ch));
  if(action === 'listen') startAudio();
  if(action === 'verse-audio') { closeModal(); startAudio(selectedVerse.number); }
  if(action === 'note') {
    const note = $('#note').value.trim();
    if(note) preferences.notes[selectedVerse.key] = note;
    else delete preferences.notes[selectedVerse.key];
    save(); closeModal(); route(false); notify('Anotação salva.');
  }
  if(action === 'copy' || action === 'share') {
    const title = label(current.book.id,current.ch,selectedVerse.number);
    const text = selectedVerse.text + ' — ' + title + ' (Bíblia Livre)';
    const url = new URL(bibleLink(current.book.id,current.ch,selectedVerse.number),window.location.href).href;
    try {
      if(action === 'share' && navigator.share) await navigator.share({title,text,url});
      else { await copy(action === 'share' ? text + '\n' + url : text); notify('Copiado.'); }
    } catch (error) { if(error.name !== 'AbortError') notify('Não foi possível compartilhar ou copiar.'); }
  }
  if(action === 'install' && installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      if((await prompt.userChoice).outcome === 'accepted') { preferences.installed = true; save(); }
    } catch { notify('Abra o menu do navegador para instalar.'); }
    displaySettings();
  }
  if(action === 'offline') downloadOffline(button);
  if(action === 'backup') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(preferences,null,2)],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url; link.download = 'jornada-biblica-dados.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }
});
document.addEventListener('change', async event => {
  if(event.target.id === 'harpa-import') { await importHymns(event.target); return; }
  const field = event.target;
  if(field.id === 'recording-seek' && recording) recording.currentTime = Number(field.value);
  if(field.dataset.pref) {
    preferences[field.dataset.pref] = field.type === 'checkbox' ? field.checked : ['size','speed'].includes(field.dataset.pref) ? Number(field.value) : field.value;
    save(); applyPreferences();
    if(field.dataset.pref === 'speech') route(false);
    if(field.dataset.pref === 'speed' && audio && !audio.paused) speak();
  }
  if(field.matches('[data-timer]')) {
    clearTimeout(stopTimer);
    timerMinutes = Number(field.value);
    if(timerMinutes) stopTimer = setTimeout(stopAudio,timerMinutes*60000);
    notify(Number(field.value) ? 'Temporizador definido.' : 'A narração para no fim da leitura.');
  }
  if(field.id === 'import' && field.files[0]) {
    try {
      const data = JSON.parse(await field.files[0].text());
      const validKey = /^[A-Z0-9]+\/\d+\/\d+(?:-\d+)?$/;
      if(!data || typeof data !== 'object' || !['notes','marks','hymns'].every(key => data[key] && typeof data[key] === 'object' && !Array.isArray(data[key]))) throw Error();
      for(const [key,value] of Object.entries(data.notes)) if(validKey.test(key) && typeof value === 'string') preferences.notes[key] = value;
      for(const [key,value] of Object.entries(data.marks)) if(validKey.test(key) && Object.hasOwn(colors,value)) preferences.marks[key] = value;
      for(const [key,value] of Object.entries(data.hymns)) if(/^\d+$/.test(key) && Number(key) <= 640 && typeof value === 'boolean') preferences.hymns[key] = value;
      if(typeof data.last === 'string' && /^[A-Z0-9]+\/\d+$/.test(data.last)) preferences.last = data.last;
      if(['light','dark'].includes(data.theme)) preferences.theme = data.theme;
      if(Number.isInteger(data.size) && data.size >= 19 && data.size <= 37) preferences.size = data.size;
      if([.75,1,1.25,1.5].includes(data.speed)) preferences.speed = data.speed;
      for(const key of ['speech','focus']) if(typeof data[key] === 'boolean') preferences[key] = data[key];
      save(); applyPreferences(); closeModal(); route(false); notify('Dados importados.');
    } catch { notify('Arquivo de dados inválido.'); }
  }
});
window.addEventListener('hashchange',() => route());
try {
  [books,editorial,prayerArt,illustrations] = await Promise.all([fetchJSON('books'),fetchJSON('editorial'),fetchOptional('oracoes-artes'),fetchOptional('ilustracoes')]);
  if(!window.location.hash) history.replaceState(null,'','#biblia');
  await route();
} catch {
  main.innerHTML = '<p class="loading">Não foi possível abrir os dados do projeto. Sirva a pasta por HTTP para usar o aplicativo.</p>';
}
if(navigator.serviceWorker) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if(hadController && !reloading) {
      reloading = true;
      window.location.reload();
    }
  });
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
    .then(registration => registration.update()).catch(() => {});
}
