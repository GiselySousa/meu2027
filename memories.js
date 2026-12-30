'use strict';
/* Vision Board, Diário, Bucket List e Conquistas */

/* Fotos: registros da coleção "photos", guardados em IndexedDB (o localStorage é pequeno demais) */
const Photos = {
  db:null,
  open() {
    this.db ||= new Promise((ok, fail) => {
      const r = indexedDB.open('meu2027', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', {keyPath:'id'});
      r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
    });
    return this.db;
  },
  async tx(mode, run) {
    const db = await this.open();
    return new Promise((ok, fail) => {
      const t = db.transaction('photos', mode), req = run(t.objectStore('photos'));
      t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => fail(t.error);
    });
  },
  async load() {
    try {
      for (const r of await this.tx('readonly', s => s.getAll())) {
        const cur = Store.db.photos[r.id];
        if (!cur || r.updatedAt > cur.updatedAt) Store.db.photos[r.id] = r;
      }
    } catch { toast('As fotos não puderam ser abertas neste navegador.'); }
  },
  save(rec) { this.tx('readwrite', s => s.put(rec)).catch(() => toast('Não foi possível guardar a foto neste aparelho.')); },
  clear() { return this.tx('readwrite', s => s.clear()).catch(() => {}); }
};
const photoSrc = id => { const d = id && Store.get('photos', id)?.data; return String(d || '').startsWith('data:image/') ? d : ''; };
const photoImg = (id, alt = '') => photoSrc(id) ? `<img class="photo" src="${esc(photoSrc(id))}" alt="${esc(alt)}" loading="lazy">` : '';
/* value = {data, remove} vindo do formulário; devolve o id que o registro deve guardar */
function savePhoto(oldId, value) {
  if (!value.data && !value.remove) return oldId || '';
  if (oldId) Store.del('photos', oldId);
  return value.data ? Store.put('photos', {data:value.data}).id : '';
}
function resizeImage(file, max = 900) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('Não consegui ler essa imagem.')); };
    img.src = url;
  });
}
const removeWithPhoto = (c, rec) => () => { if (rec.photoId) Store.del('photos', rec.photoId); Store.del(c, rec.id); };
const byDateDesc = c => Store.all(c).sort((a,b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt);

/* ---------- Vision Board ---------- */
const Vis = {cat:''};
const VIS_TYPES = [['foto','Foto ou imagem'],['frase','Frase'],['inspiracao','Inspiração']];
function visionPage() {
  const all = Store.all('vision').sort((a,b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
  const cats = [...new Set(all.map(v => v.category).filter(Boolean))].sort();
  if (Vis.cat && !cats.includes(Vis.cat)) Vis.cat = '';
  const list = all.filter(v => !Vis.cat || v.category === Vis.cat);
  return `<div class="head"><div><h1>Vision Board</h1><p class="sub">O que você quer ver florescer.</p></div><button class="btn" data-act="editVision">+ Adicionar</button></div>
    ${cats.length ? `<div class="tabs"><button class="${Vis.cat ? '' : 'on'}" data-act="visCat" data-cat="">Tudo</button>${cats.map(c => `<button class="${Vis.cat === c ? 'on' : ''}" data-act="visCat" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="masonry">${list.map(v => `<article class="pin ${v.type}">${photoImg(v.photoId, v.title)}
      <div class="pin-body">${v.type === 'frase' ? `<p class="phrase">${esc(v.text || v.title)}</p>` : `${v.title ? `<b>${esc(v.title)}</b>` : ''}${v.text ? `<p class="small muted">${esc(v.text)}</p>` : ''}`}
      <div class="row" style="justify-content:space-between;margin-top:8px"><span class="tag">${v.pinned ? '♡ ' : ''}${esc(v.category || 'Sem categoria')}</span><button class="btn ghost sm" data-act="editVision" data-id="${v.id}">Editar</button></div></div></article>`).join('')}</div>`
      : `<div class="card">${emptyState('Seu mural está esperando', 'Adicione fotos, frases e inspirações e organize por categorias.', 'editVision', 'Adicionar')}</div>`}`;
}

/* ---------- Diário ---------- */
const Diary = {date:'', month:''};
const MOODS = [['5','Radiante'],['4','Bem'],['3','Neutra'],['2','Cansada'],['1','Difícil']];
const moodName = v => MOODS.find(m => m[0] === String(v))?.[1] || '';
const JOURNAL_FIELDS = [['text','Pensamentos e acontecimentos'],['reflection','Reflexão'],['highlight','Acontecimento importante'],['learning','O que aprendi'],['gratitude','Gratidão']];
function diaryPage() {
  const all = byDateDesc('journal');
  const list = all.filter(j => (!Diary.date || j.date === Diary.date) && (!Diary.month || j.date.startsWith(Diary.month)));
  return `<div class="head"><div><h1>Diário</h1><p class="sub">Um cantinho só seu.</p></div><button class="btn" data-act="editJournal">+ Escrever</button></div>
    <div class="filters"><label class="f">Data<input type="date" data-state="Diary.date" value="${Diary.date}"></label><label class="f">Mês<input type="month" data-state="Diary.month" value="${Diary.month}"></label></div>
    ${Diary.date || Diary.month ? '<button class="btn ghost sm" data-act="diaryAll" style="margin-bottom:14px">Ver todos</button>' : ''}
    ${list.length ? list.slice(0,60).map(j => `<article class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${brDate(j.date)}</h2><span class="tag">${moodName(j.mood)}</span></div>
      ${JOURNAL_FIELDS.filter(([k]) => j[k]).map(([k,l]) => `<div class="label" style="margin-top:12px">${l}</div><p class="pre">${esc(j[k])}</p>`).join('')}
      ${photoImg(j.photoId, 'Foto do dia')}<br><button class="btn ghost sm" data-act="editJournal" data-id="${j.id}">Editar</button></article>`).join('') + (list.length > 60 ? '<p class="small muted">Mostrando os 60 mais recentes. Use os filtros para ver os demais.</p>' : '')
      : `<div class="card">${emptyState('Página em branco', all.length ? 'Nenhum registro nesse período.' : 'Escreva como foi o seu dia.', 'editJournal', 'Escrever')}</div>`}`;
}

/* ---------- Bucket List e Conquistas ---------- */
const Bk = {status:'', cat:''};
function bucketPage() {
  const all = Store.all('bucket').sort((a,b) => a.done - b.done || b.updatedAt - a.updatedAt);
  const cats = [...new Set(all.map(v => v.category).filter(Boolean))].sort();
  const list = all.filter(v => (!Bk.status || String(!!v.done) === Bk.status) && (!Bk.cat || v.category === Bk.cat));
  return `<div class="head"><div><h1>Bucket List</h1><p class="sub">Experiências para viver em 2027.</p></div><button class="btn" data-act="editBucket">+ Experiência</button></div>
    ${all.length ? `<p class="small muted" style="margin-bottom:10px">${all.filter(x => x.done).length} de ${all.length} realizadas</p>` : ''}
    <div class="filters"><select data-state="Bk.status" aria-label="Situação">${option('','Todas',Bk.status)}${option('false','Para viver',Bk.status)}${option('true','Realizadas',Bk.status)}</select>
    <select data-state="Bk.cat" aria-label="Categoria">${option('','Todas as categorias',Bk.cat)}${cats.map(c => option(c,c,Bk.cat)).join('')}</select></div>
    ${list.length ? `<div class="grid">${list.map(v => `<article class="card ${v.done ? 'lived' : ''}">${photoImg(v.photoId, v.title)}<h2 style="margin-top:8px">${esc(v.title)}</h2>
      ${v.category ? `<span class="tag">${esc(v.category)}</span>` : ''}<p class="small muted pre">${esc(v.desc)}</p>${v.done ? `<p class="small pos">Realizada em ${brDate(v.doneDate)}</p>` : ''}
      <div class="row" style="margin-top:10px"><button class="btn sm" data-act="toggleBucket" data-id="${v.id}">${v.done ? 'Desmarcar' : 'Vivi isso ♡'}</button><button class="btn ghost sm" data-act="editBucket" data-id="${v.id}">Editar</button></div></article>`).join('')}</div>`
      : `<div class="card">${emptyState('Sonhe aqui', 'Liste o que deseja viver, ou ajuste os filtros.', 'editBucket', 'Nova experiência')}</div>`}`;
}
function achievementsPage() {
  const list = byDateDesc('achievements');
  return `<div class="head"><div><h1>Conquistas</h1><p class="sub">Cada vitória merece lugar.</p></div><button class="btn" data-act="editAchievement">+ Conquista</button></div>
    ${list.length ? `<div class="grid">${list.map(v => `<article class="card">${photoImg(v.photoId, v.title)}<div class="label" style="margin-top:8px">${brDate(v.date)}</div><h2>${esc(v.title)}</h2>
      <p class="small muted pre">${esc(v.desc)}</p><button class="btn ghost sm" data-act="editAchievement" data-id="${v.id}">Editar</button></article>`).join('')}</div>`
      : `<div class="card">${emptyState('Sua galeria começa agora', 'Registre uma conquista, grande ou pequena.', 'editAchievement', 'Nova conquista')}</div>`}`;
}

const MemoryActions = {
  visCat: el => { Vis.cat = el.dataset.cat; },
  editVision(el) {
    const v = el.dataset.id ? Store.get('vision', el.dataset.id) : {};
    openForm({title:v.id ? 'Editar' : 'Adicionar ao mural', fields:[
      {n:'type', l:'Tipo', t:'select', opts:VIS_TYPES, v:v.type},
      {n:'photo', l:'Imagem', t:'photo', v:v.photoId}, {n:'title', l:'Título', v:v.title},
      {n:'text', l:'Frase ou descrição', t:'textarea', v:v.text},
      {n:'category', l:'Categoria', v:v.category, list:[...new Set([...Store.all('vision').map(x => x.category).filter(Boolean), ...GOAL_CATS, 'Viagens','Casa'])]},
      {n:'pinned', l:'Destacar no topo', t:'checkbox', v:v.pinned}],
      onSave({photo, ...d}) {
        if (!d.title && !d.text && !photo.data && (!v.photoId || photo.remove)) return 'Adicione uma imagem, um título ou um texto.';
        Store.put('vision', {...d, id:v.id, photoId:savePhoto(v.photoId, photo)});
      },
      onDelete:v.id && removeWithPhoto('vision', v)});
  },
  diaryAll: () => { Diary.date = ''; Diary.month = ''; },
  editJournal(el) {
    const j = el.dataset.id ? Store.get('journal', el.dataset.id) : {};
    openForm({title:j.id ? 'Editar registro' : 'Como foi o seu dia?', fields:[
      {n:'date', l:'Data', t:'date', v:j.date || Diary.date || today(), req:true},
      {n:'mood', l:'Como me senti', t:'select', opts:[['','Prefiro não marcar'], ...MOODS], v:j.mood},
      ...JOURNAL_FIELDS.map(([n,l]) => ({n, l, t:'textarea', v:j[n]})), {n:'photo', l:'Foto (opcional)', t:'photo', v:j.photoId}],
      onSave({photo, ...d}) {
        if (!d.mood && !JOURNAL_FIELDS.some(([k]) => d[k]) && !photo.data && !j.photoId) return 'Escreva algo ou marque como se sentiu.';
        Store.put('journal', {...d, id:j.id, photoId:savePhoto(j.photoId, photo)});
      },
      onDelete:j.id && removeWithPhoto('journal', j)});
  },
  toggleBucket(el) { const v = Store.get('bucket', el.dataset.id); Store.put('bucket', {id:v.id, done:!v.done, doneDate:v.done ? '' : today()}); },
  editBucket(el) {
    const v = el.dataset.id ? Store.get('bucket', el.dataset.id) : {};
    openForm({title:v.id ? 'Editar experiência' : 'Nova experiência', fields:[
      {n:'title', l:'O que quero viver', v:v.title, req:true}, {n:'desc', l:'Descrição', t:'textarea', v:v.desc},
      {n:'category', l:'Categoria', v:v.category, list:['Viagens','Aventura','Cultura','Aprendizado','Família','Amizades','Autocuidado']},
      {n:'photo', l:'Fotografia', t:'photo', v:v.photoId},
      {n:'done', l:'Já realizei', t:'checkbox', v:v.done}, {n:'doneDate', l:'Data em que realizei', t:'date', v:v.doneDate}],
      onSave({photo, ...d}) { d.doneDate = d.done ? d.doneDate || today() : ''; Store.put('bucket', {...d, id:v.id, photoId:savePhoto(v.photoId, photo)}); },
      onDelete:v.id && removeWithPhoto('bucket', v)});
  },
  editAchievement(el) {
    const v = el.dataset.id ? Store.get('achievements', el.dataset.id) : {};
    openForm({title:v.id ? 'Editar conquista' : 'Nova conquista', fields:[
      {n:'title', l:'Conquista', v:v.title, req:true}, {n:'date', l:'Data', t:'date', v:v.date || today(), req:true},
      {n:'desc', l:'Descrição', t:'textarea', v:v.desc}, {n:'photo', l:'Fotografia', t:'photo', v:v.photoId}],
      onSave({photo, ...d}) { Store.put('achievements', {...d, id:v.id, photoId:savePhoto(v.photoId, photo)}); },
      onDelete:v.id && removeWithPhoto('achievements', v)});
  }
};
