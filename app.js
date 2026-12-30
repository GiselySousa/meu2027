'use strict';
/* Navegação, formulários em janela, eventos e inicialização */
const ICONS = {
  inicio:'<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/>', metas:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
  anual:'<path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h3"/>', mensal:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3"/>',
  vision:'<path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="15" cy="9" r="1.5"/>', calendario:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  financeiro:'<path d="M4 7h15v12H4zM4 7l11-3v3M15 13h4"/>', roda:'<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  habitos:'<path d="M17 3l3 3-3 3M4 11V9a3 3 0 013-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 01-3 3H4"/>', diario:'<path d="M12 6c-2-2-5-2-8-1v13c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v13"/>',
  bucket:'<path d="M4 7l2 2 3-3M4 16l2 2 3-3M12 8h8M12 17h8"/>', conquistas:'<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M8 20h8"/>',
  aniversarios:'<path d="M4 20h16M5 20v-8h14v8M5 15c2 2 3-1 5 0s3 2 4 0 3 1 5 0M9 12V9M15 12V9M12 12V7"/>', retrospectiva:'<path d="M11 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18 3v4M16 5h4"/>',
  assistente:'<path d="M5 5h14v11H10l-5 4zM9 10h.01M12 10h.01M15 10h.01"/>', tarefas:'<path d="M4 4h16v16H4zM8 12l3 3 5-6"/>',
  configuracoes:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>', plus:'<path d="M12 5v14M5 12h14"/>'};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const NAV = [['inicio','Início'],['metas','Metas'],['anual','Plano anual'],['mensal','Plano mensal'],['vision','Vision Board'],['calendario','Calendário'],
  ['financeiro','Financeiro'],['roda','Roda da Vida'],['habitos','Hábitos'],['diario','Diário'],['bucket','Bucket List'],['conquistas','Conquistas'],
  ['aniversarios','Aniversários'],['retrospectiva','Retrospectiva 2027'],['assistente','Minha Assistente'],['configuracoes','Configurações']];
const PAGES = {inicio:dashboardPage, financeiro:financePage, tarefas:tasksPage, assistente:assistantPage, metas:goalsPage, anual:annualPage, mensal:monthlyPage,
  calendario:calendarPage, vision:visionPage, diario:diaryPage, bucket:bucketPage, conquistas:achievementsPage,
  roda:wheelPage, retrospectiva:retroPage, habitos:habitsPage, aniversarios:birthdayPage, configuracoes:settingsPage};
const route = () => { const r = location.hash.slice(1); return PAGES[r] ? r : 'inicio'; };

function render() {
  const r = route(), y = scrollY;
  $('#sidebar').innerHTML = `<div class="brand"><b>MEU 2027</b><button class="icon" data-act="collapse" aria-label="Recolher ou expandir menu">${icon('menu')}</button></div>
    <nav class="nav">${NAV.map(([k,l]) => `<a href="#${k}" class="${r === k ? 'on' : ''}" title="${l}">${icon(k)}<span>${l}</span></a>`).join('')}</nav>`;
  $('#topbar').innerHTML = `<b style="letter-spacing:1px;color:#A9786F">MEU 2027</b><a class="icon" href="#configuracoes" aria-label="Configurações">${icon('configuracoes')}</a>`;
  const item = (k, l) => `<a href="#${k}" class="${r === k ? 'on' : ''}">${icon(k)}${l}</a>`;
  $('#bottombar').innerHTML = item('inicio','Início') + item('financeiro','Financeiro') +
    `<button class="plus" data-act="quickAdd" aria-label="Adicionar">${icon('plus')}</button>` + item('assistente','Assistente') +
    `<button data-act="drawer">${icon('menu')}Menu</button>`;
  $('#view').innerHTML = PAGES[r]();
  scrollTo(0, y);
}

/* ---------- janelas ---------- */
function field(f) {
  const v = f.v ?? '', req = f.req ? 'required' : '';
  if (f.t === 'checkbox') return `<label class="row f"><input type="checkbox" name="${f.n}" ${v ? 'checked' : ''}> ${f.l}</label>`;
  if (f.t === 'checks') return `<fieldset class="checks"><legend>${esc(f.l)}</legend>${f.opts.map(([o,l]) => `<label><input type="checkbox" name="${f.n}" value="${esc(o)}" ${(f.v || []).includes(o) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</fieldset>`;
  if (f.t === 'photo') return `<label class="f">${esc(f.l)}<input type="file" accept="image/*" name="${f.n}"></label>${photoSrc(f.v) ? `<img class="photo thumb" src="${esc(photoSrc(f.v))}" alt="Imagem atual"><label class="row f"><input type="checkbox" name="${f.n}_remove"> Remover imagem atual</label>` : ''}`;
  if (f.t === 'range') return `<label class="f">${esc(f.l)}: <output>${esc(v)}</output><input type="range" min="0" max="10" step="1" name="${f.n}" value="${esc(v)}" oninput="this.previousElementSibling.value=this.value"></label>`;
  let input;
  if (f.t === 'select') input = `<select name="${f.n}">${f.opts.map(([o,l]) => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (f.t === 'textarea') input = `<textarea name="${f.n}" rows="4">${esc(v)}</textarea>`;
  else if (f.t === 'money') input = `<input name="${f.n}" inputmode="decimal" placeholder="0,00" value="${moneyInput(f.v)}" ${req}>`;
  else input = `<input name="${f.n}" type="${f.t || 'text'}" value="${esc(v)}" ${req} maxlength="200" ${f.list ? `list="dl_${f.n}"` : ''}>${f.list ? `<datalist id="dl_${f.n}">${f.list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
  return `<label class="f">${esc(f.l)}${input}</label>`;
}
function openForm({title, fields, onSave, onDelete, onReady}) {
  const d = $('#modal');
  d.innerHTML = `<form><h2>${esc(title)}</h2>${fields.map(field).join('')}<p class="neg small" id="formError"></p>
    <div class="row">${onDelete ? '<button type="button" class="btn danger" id="del">Excluir</button>' : ''}<span style="flex:1"></span>
    <button type="button" class="btn ghost" data-act="closeModal">Cancelar</button><button class="btn">Salvar</button></div></form>`;
  d.className = '';
  const form = $('form', d), images = {};
  let loading = 0;
  fields.filter(f => f.t === 'photo').forEach(f => form.elements[f.n].onchange = async e => {
    const file = e.target.files[0];
    delete images[f.n];
    if (!file) return;
    loading++;
    try { images[f.n] = await resizeImage(file); } catch (err) { toast(err.message); e.target.value = ''; }
    loading--;
  });
  form.onsubmit = e => {
    e.preventDefault();
    const out = {};
    if (loading) return $('#formError').textContent = 'Aguarde a foto carregar.';
    for (const f of fields) {
      const el = form.elements[f.n];
      if (f.t === 'photo') { out[f.n] = {data:images[f.n] || '', remove:!!form.elements[f.n + '_remove']?.checked}; continue; }
      if (f.t === 'checks') { out[f.n] = [...form.querySelectorAll(`[name="${f.n}"]:checked`)].map(x => x.value); continue; }
      out[f.n] = f.t === 'checkbox' ? el.checked : f.t === 'money' ? parseMoney(el.value) : el.value.trim();
      if ((f.t === 'money' && Number.isNaN(out[f.n])) || (f.req && out[f.n] === '')) return $('#formError').textContent = 'Confira o campo: ' + f.l;
    }
    const error = onSave(out);
    if (error) return $('#formError').textContent = error;
    d.close(); render(); toast('Salvo');
  };
  if (onDelete) $('#del', d).onclick = () => { if (confirm('Excluir este item?')) { onDelete(); d.close(); render(); } };
  onReady?.(form);
  if (!d.open) d.showModal();
}
function openInfo(title, html) {
  const d = $('#modal');
  d.className = '';
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${html}<br><button type="button" class="btn ghost" data-act="closeModal">Fechar</button></form>`;
  if (!d.open) d.showModal();
}

/* ---------- ações ---------- */
const ACTIONS = {
  ...FinActions, ...PlanActions, ...CalActions, ...LifeActions, ...MemoryActions, ...InsightActions,
  collapse: () => { document.body.classList.toggle('collapsed'); lsSet('meu2027.collapsed', document.body.classList.contains('collapsed')); return false; },
  drawer: () => { document.body.classList.add('drawer'); return false; },
  closeDrawer: () => { document.body.classList.remove('drawer'); return false; },
  closeModal: () => { $('#modal').close(); return false; },
  quickAdd: () => { openInfo('O que vamos registrar?', '<div class="row"><button type="button" class="btn" data-act="newTx">Lançamento</button><button type="button" class="btn" data-act="newTask">Tarefa</button></div>'); return false; },
  newTask: () => taskForm(),
  newPriority: () => taskForm({}, true),
  editTask: el => taskForm(Store.get('tasks', el.dataset.id)),
  toggleTask: el => { const t = Store.get('tasks', el.dataset.id); Store.put('tasks', {id:t.id, done:!t.done}); },
  async analyze(el) {
    const kind = el.dataset.kind;
    Assistant.kind = kind; Assistant.answer = ''; Assistant.answerTitle = ANALYSES[kind][0];
    if (!hasData(kind, Assistant.month)) Assistant.answer = 'Ainda não há registros suficientes para esta análise. Cadastre seus dados e tente de novo (nada foi enviado).';
    else if (Secrets.get().geminiKey) {
      Assistant.busy = true; render();
      try { Assistant.answer = await askGemini(manualText(kind)); }
      catch (e) { Assistant.answer = 'Não consegui analisar. ' + (e instanceof TypeError ? 'Verifique sua internet.' : e.message); }
      Assistant.busy = false;
    } else toast('Relatório pronto logo abaixo');
  },
  copyReport: () => { copyText($('#report').value, $('#report')); return false; },
  async testGemini(el) {
    const f = el.closest('form'); Secrets.set({geminiKey:f.key.value.trim(), geminiModel:f.model.value.trim()});
    if (!Secrets.get().geminiKey) { toast('Cole a chave primeiro'); return false; }
    el.disabled = true;
    try { await askGemini('Responda apenas: OK'); toast('Gemini conectado'); } catch (e) { alert(e.message); }
    el.disabled = false; return false;
  },
  async syncNow() { await Sync.run(); toast(Sync.error ? 'Falha: ' + Sync.error : 'Sincronizado'); },
  signOut: () => Sync.signOut(),
  exportJson: () => { download(`meu2027-backup-${today()}.json`, JSON.stringify(Store.backup(), null, 2), 'application/json'); return false; },
  wipe: async () => {
    if (!confirm('Apagar os dados, chaves e login deste aparelho? A nuvem não é apagada. Exporte um backup antes.')) return false;
    Object.keys(localStorage).filter(k => k.startsWith('meu2027.')).forEach(k => localStorage.removeItem(k));
    await Photos.clear(); location.reload(); return false;
  },
  async copySql() {
    try { await copyText(await (await fetch('supabase.sql')).text()); } catch { toast('Use o botão Baixar.'); }
    return false;
  }
};
const FORMS = {
  profile(f) {
    const v = f.opening.value.trim() ? parseMoney(f.opening.value) : 0;
    if (Number.isNaN(v)) return toast('Saldo inválido');
    Store.setPref('name', f.name.value.trim()); Store.setPref('openingBalance', v); toast('Salvo');
  },
  gemini(f) { Secrets.set({geminiKey:f.key.value.trim(), geminiModel:f.model.value.trim()}); toast('Salvo neste aparelho'); },
  supabase(f) {
    let url = f.url.value.trim(); const key = f.key.value.trim();
    if (url) { try { const u = new URL(url); if (u.protocol !== 'https:') throw 0; url = u.origin; } catch { return toast('URL inválida (use https://...)'); } }
    let role = ''; try { role = JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role; } catch {}
    if (key.startsWith('sb_secret_') || role === 'service_role') return toast('Essa é a chave secreta. Use a publishable.');
    const old = Secrets.get();
    if (old.sbUrl !== url) Sync.signOut();
    Secrets.set({sbUrl:url, sbKey:key}); toast('Salvo neste aparelho');
  },
  async login(f, submitter) {
    if (!Sync.cfg()) return toast('Salve primeiro a URL e a chave do Supabase');
    const email = f.email.value.trim(), pass = f.password.value;
    try {
      if (submitter?.value === 'up') { if (!await Sync.signUp(email, pass)) return toast('Confirme o e-mail recebido e depois entre.'); }
      else await Sync.signIn(email, pass);
      toast(Sync.error ? 'Entrou, mas houve falha: ' + Sync.error : 'Conectada');
    } catch (e) { toast(e.message); }
  }
};

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, modal = $('#modal');
  // fecha a janela de atalhos antes de abrir o formulário
  if (modal.open && el.closest('dialog') && !['closeModal','editMove','slide'].includes(act)) modal.close();
  const result = ACTIONS[act](el);
  if (result === false) return;
  if (result instanceof Promise) { if (await result === false) return; }
  if (!$('#modal').open) render();
});
document.addEventListener('submit', async e => {
  const f = e.target, name = f.dataset.form;
  if (!name) return;
  e.preventDefault();
  await FORMS[name](f, e.submitter);
  if (name !== 'login' || Sync.session()) render();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('span.cell')) e.target.click(); });
document.addEventListener('input', e => {
  if (e.target.dataset.filter === 'q') {
    Fin.filters.q = e.target.value; render();
    const i = $('[data-filter=q]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.state) {
    const [name, key] = t.dataset.state.split('.'), target = {Plan, Cal, Hab, BDay, Bk, Diary, Wheel}[name];
    // data ou mês apagado: mantém o valor anterior
    if (!['date','month'].includes(t.type) || t.value >= '2000') target[key] = t.value;
    else return;
  }
  else if (t.dataset.filter && t.dataset.filter !== 'q') Fin.filters[t.dataset.filter] = t.value;
  else if (t.id === 'finMonth') Fin.month = t.value || thisMonth();
  else if (t.id === 'aMonth') { Assistant.month = t.value || thisMonth(); Assistant.answer = ''; }
  else if (t.id === 'aDesc') Assistant.withDesc = t.checked;
  else if (t.id === 'importFile') {
    t.files[0]?.text().then(text => { const n = Store.restore(JSON.parse(text)); toast(`${n} registros importados`); render(); })
      .catch(err => toast(err instanceof SyntaxError ? 'Arquivo JSON inválido' : err.message));
    return;
  } else return;
  render();
});
addEventListener('hashchange', () => { document.body.classList.remove('drawer'); $('#modal').close(); render(); scrollTo(0,0); });
addEventListener('online', () => Sync.run());
document.addEventListener('visibilitychange', () => { if (!document.hidden) Sync.run(); });
// outra aba salvou: recarrega para não sobrescrever
addEventListener('storage', async e => { if (e.key === 'meu2027.db') { Store.load(); await Photos.load(); render(); } });

Store.load();
if (lsGet('meu2027.collapsed', false)) document.body.classList.add('collapsed');
render();
// sincroniza só depois que as fotos foram abertas
const ready = Photos.load().then(() => { render(); return Sync.run(); });
setInterval(() => Sync.run(), 60000);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
