'use strict';
/* Calendário: reúne compromissos, lembretes, tarefas, contas, aniversários e prazos de metas */
const Cal = {view:'mes', date:today()};
const toDate = s => new Date(+s.slice(0,4), +s.slice(5,7) - 1, +s.slice(8,10));
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
const weekStart = s => addDays(s, -toDate(s).getDay());
const KIND = {compromisso:['Compromisso','editEvent'], lembrete:['Lembrete','editEvent'], tarefa:['Tarefa','editTask'], conta:['Conta','editTx'], aniversario:['Aniversário','editBirthday'], meta:['Prazo de meta','editObjective']};

function itemsOn(date) {
  const out = [];
  Store.all('events').filter(e => e.date === date).forEach(e => out.push({kind:e.type, id:e.id, title:e.title, time:e.time, done:e.done, check:'toggleEvent'}));
  Store.all('tasks').filter(t => t.date === date).forEach(t => out.push({kind:'tarefa', id:t.id, title:t.title, time:t.time, done:t.done, check:'toggleTask'}));
  Fin.txs().filter(t => t.date === date && t.status === 'pendente' && t.type === 'despesa').forEach(t => out.push({kind:'conta', id:t.id, title:t.desc}));
  Store.all('birthdays').filter(b => Birthdays.onDate(b, date)).forEach(b => out.push({kind:'aniversario', id:b.id, title:b.name}));
  Store.all('goals').filter(g => g.due === date).forEach(g => out.push({kind:'meta', id:g.id, title:g.title, done:Goals.complete(g)}));
  return out.sort((a,b) => (a.time || '99').localeCompare(b.time || '99'));
}
const chip = i => `<button class="chip ${i.kind} ${i.done ? 'off' : ''}" data-act="${KIND[i.kind][1]}" data-id="${i.id}">${i.time ? esc(i.time) + ' ' : ''}${esc(i.title)}</button>`;
function dayList(date) {
  const list = itemsOn(date);
  if (!list.length) return emptyState('Dia livre', 'Nada marcado para este dia.');
  return `<ul class="list">${list.map(i => `<li class="${i.done ? 'done' : ''}">${i.check ? `<button class="check" data-act="${i.check}" data-id="${i.id}" aria-label="Concluir">${i.done ? '✓' : ''}</button>` : ''}
    <span class="grow"><b>${esc(i.title)}</b><br><span class="small muted">${i.time ? esc(i.time) + ' · ' : ''}${KIND[i.kind][0]}${i.kind === 'compromisso' || i.kind === 'lembrete' ? (Store.get('events', i.id).desc ? ' · ' + esc(Store.get('events', i.id).desc) : '') : ''}</span></span>
    <button class="btn ghost sm" data-act="${KIND[i.kind][1]}" data-id="${i.id}">Editar</button></li>`).join('')}</ul>`;
}
function calendarPage() {
  const d = Cal.date;
  let title, body;
  if (Cal.view === 'mes') {
    const m = d.slice(0,7), first = weekStart(m + '-01');
    const cells = Array.from({length:42}, (_, i) => addDays(first, i));
    title = monthName(m);
    body = `<div class="card cal-card"><div class="cal">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x => `<div class="label">${x}</div>`).join('')}
      ${cells.map(c => { const it = itemsOn(c); return `<div class="day ${c.startsWith(m) ? '' : 'out'} ${c === today() ? 'now' : ''} ${c === d ? 'sel' : ''}">
        <button class="num" data-act="pickDay" data-date="${c}" aria-label="${brDate(c)}, ${it.length} item(ns)">${+c.slice(8)}</button>
        <div class="chips">${it.slice(0,3).map(chip).join('')}${it.length > 3 ? `<span class="small muted">+${it.length - 3}</span>` : ''}</div>
        ${it.length ? '<i class="dot"></i>' : ''}</div>`; }).join('')}</div></div>
      <div class="card"><h2>${brDate(d)}</h2>${dayList(d)}</div>`;
  } else if (Cal.view === 'semana') {
    const s = weekStart(d);
    title = `${brDate(s)} a ${brDate(addDays(s,6))}`;
    body = Array.from({length:7}, (_, i) => addDays(s, i)).map(c => `<div class="card"><h2 class="cap">${toDate(c).toLocaleDateString('pt-BR', {weekday:'long', day:'2-digit', month:'short'})}</h2>${dayList(c)}</div>`).join('');
  } else {
    title = toDate(d).toLocaleDateString('pt-BR', {weekday:'long', day:'2-digit', month:'long', year:'numeric'});
    body = `<div class="card">${dayList(d)}</div>`;
  }
  return `<div class="head"><div><h1>Calendário</h1><p class="sub">Sua vida organizada em dias leves.</p></div>
    <div class="row"><button class="btn" data-act="newEvent">+ Compromisso</button><button class="btn ghost" data-act="newReminder">+ Lembrete</button><button class="btn ghost" data-act="newDayTask">+ Tarefa</button></div></div>
    <div class="tabs">${[['mes','Mês'],['semana','Semana'],['dia','Dia']].map(([k,l]) => `<button class="${Cal.view === k ? 'on' : ''}" data-act="calView" data-view="${k}">${l}</button>`).join('')}</div>
    <div class="row" style="margin-bottom:16px"><button class="icon" data-act="calMove" data-n="-1" aria-label="Anterior">‹</button><button class="btn ghost sm" data-act="calToday">Hoje</button><button class="icon" data-act="calMove" data-n="1" aria-label="Próximo">›</button>
    <input type="date" data-state="Cal.date" value="${d}" style="width:auto" aria-label="Ir para a data"></div><h2 class="cap">${title}</h2>${body}`;
}
function eventForm(e = {}, type = 'compromisso') {
  openForm({title:e.id ? 'Editar' : type === 'lembrete' ? 'Novo lembrete' : 'Novo compromisso', fields:[
    {n:'type', l:'Tipo', t:'select', opts:[['compromisso','Compromisso'],['lembrete','Lembrete']], v:e.type || type},
    {n:'title', l:'Título', v:e.title, req:true}, {n:'date', l:'Data', t:'date', v:e.date || Cal.date, req:true},
    {n:'time', l:'Horário (opcional)', t:'time', v:e.time}, {n:'desc', l:'Descrição', t:'textarea', v:e.desc},
    {n:'done', l:'Concluído', t:'checkbox', v:e.done}],
    onSave: d => { Store.put('events', {...d, id:e.id}); Cal.date = d.date; },
    onDelete:e.id && (() => Store.del('events', e.id))});
}
const CalActions = {
  newEvent: () => eventForm(), newReminder: () => eventForm({}, 'lembrete'),
  newDayTask: () => taskForm({date:Cal.date}),
  editEvent: el => eventForm(Store.get('events', el.dataset.id)),
  toggleEvent: el => { const e = Store.get('events', el.dataset.id); Store.put('events', {id:e.id, done:!e.done}); },
  calView: el => { Cal.view = el.dataset.view; },
  calToday: () => { Cal.date = today(); },
  pickDay: el => { Cal.date = el.dataset.date; },
  calMove: el => {
    const n = +el.dataset.n;
    Cal.date = Cal.view === 'mes' ? addMonths(Cal.date, n) : addDays(Cal.date, Cal.view === 'semana' ? 7 * n : n);
  }
};
