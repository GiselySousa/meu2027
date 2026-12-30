'use strict';
/* Hábitos e Aniversários */
const WEEKDAYS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const Hab = {date:today(), view:'dia'};
const Habits = {
  all() { return Store.all('habits').sort((a,b) => a.name.localeCompare(b.name)); },
  done(h, date) { return !!Store.get('habitLogs', h.id + '_' + date)?.done; },
  /* "vezes por semana" pode ser feito em qualquer dia */
  scheduled(h, date) { return date >= h.start && (h.freq !== 'dias' || h.days.includes(String(toDate(date).getDay()))); },
  weekCount(h, date) { const s = weekStart(date); return Array.from({length:7}, (_, i) => addDays(s,i)).filter(d => this.done(h,d)).length; },
  /* sequência atual e recorde; hoje (ou a semana atual) ainda em aberto não quebra */
  streak(h) {
    const logs = Store.all('habitLogs').filter(l => l.habitId === h.id && l.done).map(l => l.date).sort();
    const from = logs[0] && logs[0] < h.start ? logs[0] : h.start;
    let run = 0, best = 0;
    const now = today();
    if (h.freq === 'semana') {
      for (let w = weekStart(from); w <= now; w = addDays(w, 7)) {
        if (this.weekCount(h, w) >= h.times) run++; else if (w !== weekStart(now)) run = 0;
        best = Math.max(best, run);
      }
    } else {
      for (let d = from; d <= now; d = addDays(d, 1)) {
        if (h.freq === 'dias' && !h.days.includes(String(toDate(d).getDay()))) continue;
        if (this.done(h, d)) run++; else if (d !== now) run = 0;
        best = Math.max(best, run);
      }
    }
    return {now:run, best, unit:h.freq === 'semana' ? 'semana(s)' : 'dia(s)'};
  },
  /* % cumprido do esperado entre duas datas (nunca conta o futuro) */
  consistency(h, from, to) {
    let expected = 0, done = 0, days = 0;
    for (let d = from > h.start ? from : h.start; d <= to && d <= today(); d = addDays(d, 1)) {
      days++;
      if (h.freq !== 'semana' && !this.scheduled(h, d)) continue;
      expected++; if (this.done(h, d)) done++;
    }
    if (h.freq === 'semana') expected = days * h.times / 7;
    return expected ? Math.min(100, Math.round(done / expected * 100)) : null;
  },
  forDay(date) { return this.all().filter(h => this.scheduled(h, date)); },
  label(h) { return h.freq === 'dias' ? h.days.map(d => WEEKDAYS[d]).join(', ') : h.freq === 'semana' ? `${h.times}x por semana` : 'Todos os dias'; }
};
function habitList(list, date) {
  return `<ul class="list">${list.map(h => { const ok = Habits.done(h, date), s = Habits.streak(h); return `<li class="${ok ? 'done' : ''}"><button class="check" data-act="toggleHabit" data-id="${h.id}" data-date="${date}" ${date > today() ? 'disabled' : ''} aria-label="Marcar ${esc(h.name)}">${ok ? '✓' : ''}</button>
    <span class="grow"><b>${esc(h.name)}</b><br><span class="small muted">${Habits.label(h)} · sequência ${s.now} ${s.unit}${h.freq === 'semana' ? ` · ${Habits.weekCount(h,date)}/${h.times} na semana` : ''}</span></span>
    <button class="btn ghost sm" data-act="editHabit" data-id="${h.id}">Editar</button></li>`; }).join('')}</ul>`;
}
function habitsPage() {
  const all = Habits.all(), d = Hab.date, m = d.slice(0,7);
  let body;
  if (!all.length) body = `<div class="card">${emptyState('Seu primeiro ritual', 'Cadastre um hábito e marque os dias cumpridos.', 'editHabit', 'Novo hábito')}</div>`;
  else if (Hab.view === 'dia') {
    const list = Habits.forDay(d);
    body = `<div class="card"><h2>${brDate(d)}</h2>${list.length ? habitList(list, d) : emptyState('Nada previsto', 'Nenhum hábito para este dia. Hábitos começam a contar na data de início.')}</div>`;
  } else if (Hab.view === 'semana') {
    const days = Array.from({length:7}, (_, i) => addDays(weekStart(d), i));
    body = `<div class="card"><h2>${brDate(days[0])} a ${brDate(days[6])}</h2>${all.map(h => `<div style="margin-bottom:16px"><b>${esc(h.name)}</b><div class="week">${days.map(x => `<button class="cell-day ${Habits.done(h,x) ? 'on' : ''} ${Habits.scheduled(h,x) ? '' : 'na'}" data-act="toggleHabit" data-id="${h.id}" data-date="${x}" ${x > today() ? 'disabled' : ''}><span>${WEEKDAYS[toDate(x).getDay()]}</span>${+x.slice(8)}</button>`).join('')}</div></div>`).join('')}</div>`;
  } else {
    const last = addDays(shiftMonth(m,1) + '-01', -1), lead = toDate(m + '-01').getDay();
    body = `<div class="grid two">${all.map(h => { const c = Habits.consistency(h, m + '-01', last); return `<div class="card"><h2>${esc(h.name)}</h2><p class="small muted">${monthName(m)} · ${c === null ? 'sem dias previstos' : c + '% de consistência'}</p>
      <div class="week">${'<span></span>'.repeat(lead)}${Array.from({length:+last.slice(8)}, (_, i) => { const x = m + '-' + pad(i+1); return `<button class="cell-day ${Habits.done(h,x) ? 'on' : ''} ${Habits.scheduled(h,x) ? '' : 'na'}" data-act="toggleHabit" data-id="${h.id}" data-date="${x}" ${x > today() ? 'disabled' : ''} aria-label="${brDate(x)}">${i+1}</button>`; }).join('')}</div></div>`; }).join('')}</div>`;
  }
  const stats = all.length ? `<div class="card"><h2>Consistência e histórico</h2><div class="tablewrap"><table><thead><tr><th>Hábito</th><th class="num">Atual</th><th class="num">Recorde</th><th class="num">30 dias</th></tr></thead><tbody>
    ${all.map(h => { const s = Habits.streak(h), c = Habits.consistency(h, addDays(today(), -29), today()); return `<tr><td>${esc(h.name)}</td><td class="num">${s.now}</td><td class="num">${s.best}</td><td class="num">${c === null ? '–' : c + '%'}</td></tr>`; }).join('')}</tbody></table></div></div>` : '';
  return `<div class="head"><div><h1>Hábitos</h1><p class="sub">Constância com gentileza.</p></div><button class="btn" data-act="editHabit">+ Novo hábito</button></div>
    <div class="tabs">${[['dia','Diário'],['semana','Semanal'],['mes','Mensal']].map(([k,l]) => `<button class="${Hab.view === k ? 'on' : ''}" data-act="habView" data-view="${k}">${l}</button>`).join('')}</div>
    <div class="row" style="margin-bottom:16px"><button class="icon" data-act="habMove" data-n="-1" aria-label="Anterior">‹</button><input type="date" data-state="Hab.date" value="${d}" style="width:auto" aria-label="Data"><button class="icon" data-act="habMove" data-n="1" aria-label="Próximo">›</button></div>${body}${stats}`;
}

/* ---------- Aniversários ---------- */
const REMIND = [30,15,7,3,1];
const BDay = {month:'', range:''};
const Birthdays = {
  /* quem nasceu em 29/02 comemora em 28/02 nos anos não bissextos */
  inYear(b, y) {
    const md = b.birth.slice(5);
    return md === '02-29' && new Date(y,1,29).getMonth() !== 1 ? `${y}-02-28` : `${y}-${md}`;
  },
  onDate(b, date) { return date.slice(0,4) >= b.birth.slice(0,4) && this.inYear(b, +date.slice(0,4)) === date; },
  next(b) {
    const y = +today().slice(0,4);
    let date = this.inYear(b, y);
    if (date < today()) date = this.inYear(b, y + 1);
    return {date, days:Math.round((toDate(date) - toDate(today())) / 86400000), age:+date.slice(0,4) - +b.birth.slice(0,4)};
  },
  list() { return Store.all('birthdays').map(b => ({...b, ...this.next(b)})).sort((a,b) => a.days - b.days); },
  reminding() { return this.list().filter(b => b.days > 0 && b.reminders.length && b.days <= Math.max(...b.reminders.map(Number))); }
};
const countdown = n => n === 0 ? 'é hoje! ♡' : n === 1 ? 'amanhã' : `em ${n} dias`;
const avatar = b => String(b.photo || '').startsWith('data:image/') ? `<img class="avatar" src="${esc(b.photo)}" alt="">` : `<span class="avatar">${esc(b.name.slice(0,1).toUpperCase())}</span>`;
function birthdayPage() {
  const all = Birthdays.list();
  const list = all.filter(b => (!BDay.month || b.date.slice(5,7) === BDay.month) && (!BDay.range || b.days <= +BDay.range));
  const todays = all.filter(b => b.days === 0);
  return `<div class="head"><div><h1>Aniversários</h1><p class="sub">Datas especiais, lembradas com carinho.</p></div><button class="btn" data-act="editBirthday">+ Aniversário</button></div>
    ${todays.length ? `<div class="note"><b>Hoje é aniversário de ${todays.map(b => esc(b.name)).join(', ')} ♡</b></div>` : ''}
    <div class="filters"><select data-state="BDay.month" aria-label="Mês">${option('','Todos os meses',BDay.month)}${MONTHS.map(m => option(m.slice(5), monthName(m).split(' ')[0], BDay.month)).join('')}</select>
    <select data-state="BDay.range" aria-label="Proximidade">${option('','Qualquer data',BDay.range)}${[[0,'Hoje'],[7,'Próximos 7 dias'],[30,'Próximos 30 dias'],[90,'Próximos 90 dias']].map(([v,l]) => option(String(v),l,BDay.range)).join('')}</select></div>
    ${list.length ? `<div class="grid two">${list.map(b => `<div class="card"><div class="row" style="flex-wrap:nowrap">${avatar(b)}<div><h2 style="margin:0">${esc(b.name)}</h2><span class="small muted">${esc(b.relation)}</span></div></div>
      <p style="margin-top:10px">${brDate(b.date)} · <b>${countdown(b.days)}</b><br><span class="small muted">completa ${b.age} ano(s)</span></p>
      ${b.gifts ? `<div class="note"><b>Presentes:</b> ${esc(b.gifts)}</div>` : ''}${b.notes ? `<p class="small muted">${esc(b.notes)}</p>` : ''}
      <button class="btn ghost sm" data-act="editBirthday" data-id="${b.id}">Editar</button></div>`).join('')}</div>`
      : `<div class="card">${emptyState('Ninguém por aqui', 'Cadastre quem você quer lembrar, ou ajuste os filtros.', 'editBirthday', 'Novo aniversário')}</div>`}
    ${all.length ? `<div class="card"><h2>Calendário anual</h2><div class="grid" style="margin:0">${MONTHS.map(m => { const l = all.filter(b => b.birth.slice(5,7) === m.slice(5)).sort((a,b) => a.birth.slice(8).localeCompare(b.birth.slice(8))); return `<div><div class="label">${monthName(m).split(' ')[0]}</div>${l.map(b => `<button class="chip aniversario" data-act="editBirthday" data-id="${b.id}">${+b.birth.slice(8)} · ${esc(b.name)}</button>`).join('') || '<p class="small muted">–</p>'}</div>`; }).join('')}</div></div>
    <div class="card"><h2>Avisos no iPhone</h2><p class="small muted">Os lembretes aparecem dentro do app. Para receber avisos com o app fechado, exporte o arquivo e importe no calendário do aparelho. Exporte novamente só depois de mudanças.</p><button class="btn ghost" style="margin-top:10px" data-act="exportIcs">Exportar para o calendário (.ics)</button></div>` : ''}`;
}
function shrinkPhoto(file) {
  return new Promise((ok, fail) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = 200, c = document.createElement('canvas'), side = Math.min(img.width, img.height);
      c.width = c.height = s;
      c.getContext('2d').drawImage(img, (img.width - side)/2, (img.height - side)/2, side, side, 0, 0, s, s);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .75));
    };
    img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('Não consegui ler essa imagem.')); };
    img.src = url;
  });
}
function toICS(list) {
  const t = s => String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  const events = list.map(b => ['BEGIN:VEVENT', `UID:${b.id}@meu2027`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${b.date.replace(/-/g,'')}`,
    b.birth.endsWith('02-29') ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY', `SUMMARY:${t('Aniversário de ' + b.name)}`,
    ...b.reminders.flatMap(n => ['BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${t(`Aniversário de ${b.name} em ${n} dia(s)`)}`,`TRIGGER:-P${+n}D`,'END:VALARM']), 'END:VEVENT']).flat();
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MEU 2027//PT-BR',...events,'END:VCALENDAR'].join('\r\n');
}
const LifeActions = {
  habView: el => { Hab.view = el.dataset.view; },
  habMove: el => { const n = +el.dataset.n; Hab.date = Hab.view === 'mes' ? addMonths(Hab.date, n) : addDays(Hab.date, Hab.view === 'semana' ? 7*n : n); },
  toggleHabit(el) {
    const {id, date} = el.dataset, h = Store.get('habits', id);
    const done = !Habits.done(h, date);
    Store.put('habitLogs', {id:id + '_' + date, habitId:id, date, done});
    // marcar um dia anterior ao início antecipa o começo do hábito
    if (done && date < h.start) Store.put('habits', {id, start:date});
  },
  editHabit(el) {
    const h = el.dataset.id ? Store.get('habits', el.dataset.id) : {};
    openForm({title:h.id ? 'Editar hábito' : 'Novo hábito', fields:[
      {n:'name', l:'Hábito', v:h.name, req:true},
      {n:'freq', l:'Frequência', t:'select', opts:[['diario','Todos os dias'],['dias','Dias específicos'],['semana','Algumas vezes por semana']], v:h.freq},
      {n:'days', l:'Quais dias? (para "dias específicos")', t:'checks', opts:WEEKDAYS.map((l,i) => [String(i), l]), v:h.days || ['1','2','3','4','5']},
      {n:'times', l:'Vezes por semana (para "algumas vezes")', t:'number', v:h.times || 3},
      {n:'start', l:'Começa em', t:'date', v:h.start || today(), req:true}],
      onSave(d) {
        if (d.freq === 'dias' && !d.days.length) return 'Escolha pelo menos um dia.';
        d.times = Math.max(1, Math.min(7, parseInt(d.times) || 1));
        Store.put('habits', {...d, id:h.id});
      },
      onDelete:h.id && (() => { Store.all('habitLogs').filter(l => l.habitId === h.id).forEach(l => Store.del('habitLogs', l.id)); Store.del('habits', h.id); })});
  },
  editBirthday(el) {
    const b = el.dataset.id ? Store.get('birthdays', el.dataset.id) : {};
    let photo = b.photo || '', loading = false;
    openForm({title:b.id ? 'Editar aniversário' : 'Novo aniversário', fields:[
      {n:'name', l:'Nome', v:b.name, req:true}, {n:'birth', l:'Data de nascimento', t:'date', v:b.birth, req:true},
      {n:'relation', l:'Parentesco ou proximidade', v:b.relation}, {n:'gifts', l:'Ideias de presente', t:'textarea', v:b.gifts},
      {n:'notes', l:'Observações', t:'textarea', v:b.notes},
      {n:'reminders', l:'Lembrar com antecedência de (dias)', t:'checks', opts:REMIND.map(n => [String(n), String(n)]), v:b.reminders || ['7','1']}],
      onReady(form) {
        $('#formError', form).insertAdjacentHTML('beforebegin', `<label class="f">Foto (opcional)<input type="file" accept="image/*" id="photo"></label>${photo ? '<label class="row f"><input type="checkbox" id="noPhoto"> Remover foto atual</label>' : ''}`);
        $('#photo', form).onchange = async e => {
          const file = e.target.files[0]; if (!file) return;
          loading = true;
          try { photo = await shrinkPhoto(file); } catch (err) { toast(err.message); }
          loading = false;
        };
      },
      onSave(d) {
        if (loading) return 'Aguarde a foto carregar.';
        if (d.birth > today()) return 'A data de nascimento não pode ser no futuro.';
        Store.put('birthdays', {...d, id:b.id, photo:$('#noPhoto')?.checked ? '' : photo});
      },
      onDelete:b.id && (() => Store.del('birthdays', b.id))});
  },
  exportIcs: () => { download('meu2027-aniversarios.ics', toICS(Birthdays.list()), 'text/calendar;charset=utf-8'); return false; }
};
