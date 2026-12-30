'use strict';
/* Metas, Plano anual e Plano mensal. As "ações" do plano mensal são tarefas ligadas a uma meta. */
const GOAL_CATS = ['Saúde','Finanças','Autocuidado','Vida social','Organização pessoal','Desenvolvimento pessoal','Carreira','Relacionamentos','Lazer'];
const PRIORITIES = [['alta','Alta'],['media','Média'],['baixa','Baixa']];
const RANK = {alta:0, media:1, baixa:2};
const MONTHS = Array.from({length:12}, (_, i) => '2027-' + pad(i + 1));
const Plan = {month: thisMonth() < '2027-01' ? '2027-01' : thisMonth(), cat:'', priority:'', status:'andamento'};

const Goals = {
  all() { return Store.all('goals').sort((a,b) => RANK[a.priority] - RANK[b.priority] || (a.due || '9').localeCompare(b.due || '9')); },
  actions(id) { return Store.all('tasks').filter(t => t.goalId === id); },
  progress(g) {
    if (g.done) return 100;
    const a = this.actions(g.id);
    return a.length ? Math.round(a.filter(t => t.done).length / a.length * 100) : g.progress || 0;
  },
  complete(g) { return this.progress(g) >= 100; },
  overall() { const l = Store.all('goals'); return l.length ? Math.round(l.reduce((s,g) => s + this.progress(g), 0) / l.length) : null; }
};
const monthOf = t => t.date ? t.date.slice(0,7) : t.month || '';
const option = (v, label, current) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(label)}</option>`;

function goalCard(g) {
  const p = Goals.progress(g), acts = Goals.actions(g.id), late = g.due && g.due < today() && p < 100;
  return `<div class="card"><div class="row" style="justify-content:space-between"><span class="tag">${esc(g.category)}</span><span class="tag prio-${g.priority}">Prioridade ${PRIORITIES.find(x => x[0] === g.priority)?.[1] || ''}</span></div>
    <h2 style="margin:10px 0 2px">${esc(g.title)}</h2>${g.desc ? `<p class="small muted">${esc(g.desc)}</p>` : ''}
    <div class="bar"><i class="${p >= 100 ? 'ok' : ''}" style="width:${p}%"></i></div>
    <div class="small">${p}% ${g.due ? `· <span class="${late ? 'neg' : 'muted'}">${late ? 'atrasada, ' : ''}prazo ${brDate(g.due)}</span>` : ''} ${acts.length ? `· ${acts.filter(t => t.done).length}/${acts.length} ações` : ''}</div>
    <div class="row" style="margin-top:12px"><button class="btn sm" data-act="newAction" data-goal="${g.id}">+ Ação</button>
    <button class="btn ghost sm" data-act="editObjective" data-id="${g.id}">Editar</button></div></div>`;
}
function goalsPage() {
  const list = Goals.all().filter(g => (!Plan.cat || g.category === Plan.cat) && (!Plan.priority || g.priority === Plan.priority) &&
    (!Plan.status || (Plan.status === 'feitas') === Goals.complete(g)));
  const all = Goals.overall();
  return `<div class="head"><div><h1>Metas</h1><p class="sub">Sonhos com data e caminho.</p></div><button class="btn" data-act="editObjective">+ Nova meta</button></div>
    ${all === null ? '' : `<div class="card"><div class="label">Andamento geral</div><div class="bar"><i style="width:${all}%"></i></div><b>${all}%</b></div>`}
    <div class="filters"><select data-state="Plan.cat" aria-label="Categoria">${option('','Todas as categorias',Plan.cat)}${GOAL_CATS.map(c => option(c,c,Plan.cat)).join('')}</select>
    <select data-state="Plan.priority" aria-label="Prioridade">${option('','Todas as prioridades',Plan.priority)}${PRIORITIES.map(([v,l]) => option(v,l,Plan.priority)).join('')}</select>
    <select data-state="Plan.status" aria-label="Situação">${option('andamento','Em andamento',Plan.status)}${option('feitas','Concluídas',Plan.status)}${option('','Todas',Plan.status)}</select></div>
    ${list.length ? `<div class="grid two">${list.map(goalCard).join('')}</div>` : `<div class="card">${emptyState('Nenhuma meta por aqui', 'Crie um objetivo e divida em pequenas ações, ou ajuste os filtros.', 'editObjective', 'Nova meta')}</div>`}`;
}
function annualPage() {
  const goals = Goals.all(), top = goals.filter(g => g.priority === 'alta' && !Goals.complete(g));
  const other = goals.filter(g => g.due && !g.due.startsWith('2027') || !g.due);
  return `<div class="head"><div><h1>Plano anual 2027</h1><p class="sub">O ano inteiro em um olhar.</p></div><button class="btn" data-act="editObjective">+ Novo objetivo</button></div>
    <div class="grid two"><div class="card"><h2>Palavra ou intenção do ano</h2><p>${esc(Store.get('prefs','focus_2027')?.text) || '<span class="muted">Ainda não definida.</span>'}</p><button class="btn ghost sm" data-act="editFocus" data-id="focus_2027">Editar</button></div>
    <div class="card"><h2>Merece atenção agora</h2>${top.length ? `<ul class="list">${top.slice(0,5).map(g => `<li><span class="grow"><b>${esc(g.title)}</b></span><span class="small">${Goals.progress(g)}%</span></li>`).join('')}</ul>` : emptyState('Sem prioridades altas', 'Marque um objetivo como prioridade alta para destacá-lo.')}</div></div>
    <div class="grid">${MONTHS.map(m => {
      const due = goals.filter(g => g.due?.startsWith(m)), acts = Store.all('tasks').filter(t => t.goalId && monthOf(t) === m);
      return `<div class="card"><h2 class="cap">${monthName(m).split(' ')[0]}</h2>
        ${due.map(g => `<button class="chip meta" data-act="editObjective" data-id="${g.id}">${esc(g.title)} · ${Goals.progress(g)}%</button>`).join('') || '<p class="small muted">Nenhum prazo neste mês.</p>'}
        <p class="small muted">${acts.length ? `${acts.filter(t => t.done).length} de ${acts.length} ações concluídas` : 'Sem ações planejadas'}</p>
        <button class="btn ghost sm" data-act="openMonth" data-month="${m}">Planejar mês</button></div>`;
    }).join('')}</div>
    ${other.length ? `<div class="card"><h2>Sem prazo em 2027</h2>${other.map(g => `<button class="chip meta" data-act="editObjective" data-id="${g.id}">${esc(g.title)}</button>`).join('')}</div>` : ''}`;
}
function monthlyPage() {
  const m = Plan.month, list = sortedTasks().filter(t => monthOf(t) === m), done = list.filter(t => t.done).length;
  const pri = list.filter(t => t.priority && !t.done);
  const goals = Goals.all().filter(g => !Goals.complete(g));
  return `<div class="head"><div><h1>Plano mensal</h1><p class="sub">Grandes objetivos, pequenos passos.</p></div><button class="btn" data-act="newAction">+ Nova ação</button></div>
    <div class="row" style="margin-bottom:16px"><button class="icon" data-act="planMonth" data-n="-1" aria-label="Mês anterior">‹</button><input type="month" data-state="Plan.month" value="${m}" style="width:auto" aria-label="Mês"><button class="icon" data-act="planMonth" data-n="1" aria-label="Próximo mês">›</button></div>
    <div class="card"><div class="label">Progresso do mês</div><div class="bar"><i style="width:${list.length ? done / list.length * 100 : 0}%"></i></div><span class="small">${done} de ${list.length} ações e tarefas</span></div>
    <div class="grid two"><div class="card"><h2>Foco do mês</h2><p>${esc(Store.get('prefs','focus_' + m)?.text) || '<span class="muted">O que você quer cuidar neste mês?</span>'}</p><button class="btn ghost sm" data-act="editFocus" data-id="focus_${m}">Editar</button></div>
    <div class="card"><h2>Prioridades</h2>${pri.length ? taskList(pri) : emptyState('Nada marcado', 'Marque ações como prioridade.')}</div></div>
    <div class="card"><h2>Ações e tarefas</h2>${list.length ? taskList(list) : emptyState('Mês em branco', 'Adicione a primeira ação.', 'newAction', 'Nova ação')}</div>
    <div class="card"><h2>Ligadas às metas do ano</h2>${goals.length ? `<ul class="list">${goals.map(g => `<li><span class="grow"><b>${esc(g.title)}</b><br><span class="small muted">${list.filter(t => t.goalId === g.id).length} ação(ões) neste mês</span></span><button class="btn sm" data-act="newAction" data-goal="${g.id}">+ Ação</button></li>`).join('')}</ul>` : emptyState('Sem metas em andamento', 'Crie metas para dividi-las por mês.', 'editObjective', 'Nova meta')}</div>`;
}
const PlanActions = {
  editObjective(el) {
    const g = el.dataset.id ? Store.get('goals', el.dataset.id) : {};
    const linked = g.id && Goals.actions(g.id).length;
    openForm({title:g.id ? 'Editar meta' : 'Nova meta', fields:[
      {n:'title', l:'Objetivo', v:g.title, req:true}, {n:'desc', l:'Por que isso importa? (opcional)', t:'textarea', v:g.desc},
      {n:'category', l:'Categoria', t:'select', opts:GOAL_CATS.map(c => [c,c]), v:g.category},
      {n:'priority', l:'Prioridade', t:'select', opts:PRIORITIES, v:g.priority || 'media'},
      {n:'due', l:'Prazo', t:'date', v:g.id ? g.due : '2027-12-31'},
      ...(linked ? [] : [{n:'progress', l:'Progresso (0 a 100%)', t:'number', v:g.progress || 0}]),
      {n:'done', l:'Meta concluída', t:'checkbox', v:g.done}],
      onSave(d) {
        if ('progress' in d) d.progress = Math.max(0, Math.min(100, Math.round(+d.progress) || 0));
        Store.put('goals', {...d, id:g.id});
      },
      onDelete:g.id && (() => { Goals.actions(g.id).forEach(t => Store.put('tasks', {id:t.id, goalId:''})); Store.del('goals', g.id); })});
  },
  newAction: el => taskForm({goalId:el.dataset.goal || '', month:Plan.month, date:''}),
  openMonth(el) { Plan.month = el.dataset.month; location.hash = 'mensal'; return false; },
  planMonth: el => { Plan.month = shiftMonth(Plan.month, +el.dataset.n); },
  editFocus(el) {
    const id = el.dataset.id;
    openForm({title:'Foco e intenção', fields:[{n:'text', l:'Escreva com suas palavras', t:'textarea', v:Store.get('prefs', id)?.text}],
      onSave: d => { Store.put('prefs', {id, text:d.text}); }});
  }
};
