'use strict';
/* Módulo financeiro: cálculos, telas, formulários, gráficos e CSV */
const Fin = {
  month: thisMonth(), tab:'geral', filters:{type:'', cat:'', status:'', q:''}, sort:{key:'date', dir:-1},
  txs(m) { return Store.all('transactions').filter(t => !m || t.date.startsWith(m)); },
  cats(type) { return Store.all('categories').filter(c => !type || c.type === type).sort((a,b) => a.name.localeCompare(b.name)); },
  catName(id) { return Store.get('categories', id)?.name || 'Sem categoria'; },
  sum(list) { return list.reduce((s, t) => s + t.amount, 0); },
  summary(m) {
    const t = this.txs(m), inc = t.filter(x => x.type === 'receita'), out = t.filter(x => x.type === 'despesa');
    const saved = this.sum(Store.all('savingMoves').filter(x => x.date.startsWith(m)));
    return {income:this.sum(inc), expense:this.sum(out), result:this.sum(inc) - this.sum(out), saved,
      toPay:this.sum(out.filter(x => x.status === 'pendente')), toReceive:this.sum(inc.filter(x => x.status === 'pendente'))};
  },
  /* Saldo disponível: saldo inicial + recebido - pago - guardado nas economias */
  balance(upTo) {
    const ok = x => !upTo || x.date.slice(0,7) <= upTo;
    const flow = this.txs().filter(x => x.status === 'pago' && ok(x)).reduce((s,x) => s + (x.type === 'receita' ? x.amount : -x.amount), 0);
    return Store.pref('openingBalance', 0) + flow - this.sum(Store.all('savingMoves').filter(ok));
  },
  limitFor(catId, m) {
    return Store.all('limits').filter(l => l.categoryId === catId && l.month <= m).sort((a,b) => b.month.localeCompare(a.month))[0]?.amount || 0;
  },
  budget(m) {
    const out = this.txs(m).filter(t => t.type === 'despesa');
    return this.cats('despesa').map(c => {
      const spent = this.sum(out.filter(t => t.categoryId === c.id)), limit = this.limitFor(c.id, m);
      const pct = limit ? spent / limit * 100 : 0;
      return {...c, spent, limit, pct, level: pct >= 100 ? 'over' : pct > 75 ? 'warn' : 'ok'};
    });
  },
  alerts(m) { return this.budget(m).filter(b => b.limit && b.pct >= 100); },
  byCategory(m) {
    const map = {};
    this.txs(m).filter(t => t.type === 'despesa').forEach(t => map[t.categoryId] = (map[t.categoryId] || 0) + t.amount);
    return Object.entries(map).map(([id, value]) => ({id, name:this.catName(id), value})).sort((a,b) => b.value - a.value);
  },
  debtPaid(id) { return this.sum(this.txs().filter(t => t.debtId === id && t.status === 'pago')); },
  goalSaved(id) { return this.sum(Store.all('savingMoves').filter(x => x.goalId === id)); }
};

/* ---------- gráficos em SVG ---------- */
const PALETTE = ['#C99A92','#D8C3B0','#A89088','#E3B7B0','#B7A58F','#9DB39F','#C9A66B','#DCCFC6','#8C7A74'];
function donut(items) {
  const total = items.reduce((s,i) => s + i.value, 0);
  if (!total) return emptyState('Sem despesas neste mês', 'O gráfico aparece assim que você lançar um gasto.');
  let off = 0;
  const arcs = items.map((it, i) => {
    const p = it.value / total * 100;
    const c = `<circle r="15.915" cx="21" cy="21" fill="none" stroke="${PALETTE[i % PALETTE.length]}" stroke-width="6" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${25 - off}"/>`;
    off += p; return c;
  }).join('');
  return `<svg class="chart" viewBox="0 0 42 42" style="max-width:190px;margin:auto" role="img" aria-label="Distribuição dos gastos">${arcs}</svg>
    <div class="legend">${items.map((it,i) => `<span><i style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(it.name)} · ${money(it.value)} (${Math.round(it.value / total * 100)}%)</span>`).join('')}</div>`;
}
function monthsAround(m) { return Array.from({length:6}, (_, i) => shiftMonth(m, i - 5)); }
const shortMonth = m => monthName(m).slice(0,3);
function barsChart(months) {
  const data = months.map(m => ({m, ...Fin.summary(m)}));
  const max = Math.max(1, ...data.flatMap(d => [d.income, d.expense]));
  return `<svg class="chart" viewBox="0 0 360 170" role="img" aria-label="Receitas e despesas">${data.map((d,i) => {
    const x = i * 60 + 10, h = v => v / max * 130;
    return `<rect x="${x+6}" y="${145-h(d.income)}" width="18" height="${h(d.income)}" rx="5" fill="#9DB39F"><title>Receitas ${money(d.income)}</title></rect>
      <rect x="${x+27}" y="${145-h(d.expense)}" width="18" height="${h(d.expense)}" rx="5" fill="#C99A92"><title>Despesas ${money(d.expense)}</title></rect>
      <text x="${x+25}" y="163" text-anchor="middle">${shortMonth(d.m)}</text>`;
  }).join('')}</svg><div class="legend"><span><i style="background:#9DB39F"></i>Receitas</span><span><i style="background:#C99A92"></i>Despesas</span></div>`;
}
function lineChart(months) {
  const v = months.map(m => Fin.balance(m));
  const min = Math.min(0, ...v), max = Math.max(1, ...v), y = n => 130 - (n - min) / (max - min) * 110;
  return `<svg class="chart" viewBox="0 0 360 170" role="img" aria-label="Evolução do saldo">
    <line x1="10" x2="350" y1="${y(0)}" y2="${y(0)}" stroke="#EAE2DC"/>
    <polyline fill="none" stroke="#C99A92" stroke-width="2.5" points="${v.map((n,i) => `${i*60+35},${y(n)}`).join(' ')}"/>
    ${v.map((n,i) => `<circle cx="${i*60+35}" cy="${y(n)}" r="4" fill="#A9786F"><title>${money(n)}</title></circle><text x="${i*60+35}" y="163" text-anchor="middle">${shortMonth(months[i])}</text>`).join('')}
  </svg><div class="small muted">Saldo ao fim de cada mês. Atual: ${money(Fin.balance())}</div>`;
}

/* ---------- telas ---------- */
const stat = (label, value, cls = '') => `<div class="card"><div class="label">${label}</div><div class="big ${cls}">${value}</div></div>`;
function budgetBars(list) {
  return list.map(b => `<div style="margin-bottom:14px"><div class="row" style="justify-content:space-between">
    <span><b>${esc(b.name)}</b></span>
    <span class="row"><span class="small muted">${b.limit ? `${money(b.spent)} de ${money(b.limit)} · ${Math.floor(b.pct)}%` : `${money(b.spent)} · sem teto`}</span>
    <button class="btn ghost sm" data-act="setLimit" data-id="${b.id}">${b.limit ? 'Editar teto' : 'Definir teto'}</button></span></div>
    <div class="bar"><i class="${b.level}" style="width:${Math.min(100, b.pct)}%"></i></div></div>`).join('');
}
function alertBox(m) {
  const a = Fin.alerts(m);
  return a.length ? `<div class="alert"><b>Limite atingido ou estourado em ${monthName(m)}:</b><br>${a.map(b => `${esc(b.name)}: ${money(b.spent)} de ${money(b.limit)}${b.spent > b.limit ? ` (${money(b.spent - b.limit)} acima)` : ''}`).join('<br>')}</div>` : '';
}

const FinViews = {
  geral() {
    const m = Fin.month, s = Fin.summary(m);
    const due = Fin.txs().filter(t => t.status === 'pendente' && t.type === 'despesa').sort((a,b) => a.date.localeCompare(b.date)).slice(0,6);
    return `${alertBox(m)}<div class="grid stats">
      ${stat('Saldo disponível', money(Fin.balance()), Fin.balance() < 0 ? 'neg' : '')}
      ${stat('Receitas do mês', money(s.income), 'pos')}${stat('Despesas do mês', money(s.expense), 'neg')}
      ${stat('Resultado do mês', money(s.result))}${stat('A pagar no mês', money(s.toPay))}${stat('A receber no mês', money(s.toReceive))}</div>
      <div class="grid two"><div class="card"><h2>Próximas contas a pagar</h2>${due.length ? `<ul class="list">${due.map(t => `<li><button class="check" data-act="togglePaid" data-id="${t.id}" aria-label="Marcar como paga"></button>
        <span class="grow"><b>${esc(t.desc)}</b><br><span class="small ${t.date < today() ? 'neg' : 'muted'}">${t.date < today() ? 'Vencida em ' : 'Vence em '}${brDate(t.date)}</span></span>${money(t.amount)}</li>`).join('')}</ul>`
        : emptyState('Nenhuma conta pendente', 'Lance uma despesa como "pendente" para acompanhar o vencimento.')}</div>
      <div class="card"><h2>Distribuição dos gastos</h2>${donut(Fin.byCategory(m))}</div>
      <div class="card"><h2>Receitas x despesas</h2>${barsChart(monthsAround(m))}</div>
      <div class="card"><h2>Evolução do saldo</h2>${lineChart(monthsAround(m))}</div></div>`;
  },
  planilha() {
    const f = Fin.filters, {key, dir} = Fin.sort;
    let rows = Fin.txs(Fin.month).filter(t => (!f.type || t.type === f.type) && (!f.cat || t.categoryId === f.cat) &&
      (!f.status || t.status === f.status) && (!f.q || t.desc.toLowerCase().includes(f.q.toLowerCase())));
    const val = t => key === 'cat' ? Fin.catName(t.categoryId) : t[key];
    rows.sort((a,b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * dir);
    const inc = Fin.sum(rows.filter(t => t.type === 'receita')), out = Fin.sum(rows.filter(t => t.type === 'despesa'));
    const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
    const th = (k, l, cls='') => `<th class="${cls}"><button data-act="sort" data-key="${k}">${l}${key === k ? (dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
    return `<div class="card"><div class="filters">
      <input type="search" placeholder="Buscar descrição" value="${esc(f.q)}" data-filter="q" aria-label="Buscar">
      <select data-filter="type" aria-label="Tipo">${opt('','Todos os tipos',f.type)}${opt('receita','Receitas',f.type)}${opt('despesa','Despesas',f.type)}</select>
      <select data-filter="cat" aria-label="Categoria">${opt('','Todas as categorias',f.cat)}${Fin.cats().map(c => opt(c.id,c.name,f.cat)).join('')}</select>
      <select data-filter="status" aria-label="Situação">${opt('','Pagas e pendentes',f.status)}${opt('pago','Pagas / recebidas',f.status)}${opt('pendente','Pendentes',f.status)}</select></div>
      <div class="row" style="margin-bottom:8px"><button class="btn ghost sm" data-act="csvMonth">Exportar mês (CSV/Excel)</button><button class="btn ghost sm" data-act="csvAll">Exportar tudo</button></div>
      ${rows.length ? `<p class="small muted">Toque na descrição, no valor ou na data para editar direto na célula.</p><div class="tablewrap"><table class="sheet"><thead><tr>${th('date','Data')}${th('desc','Descrição')}${th('cat','Categoria')}${th('status','Situação')}${th('amount','Valor','num')}<th></th></tr></thead><tbody>
      ${rows.map(t => `<tr><td><span class="cell" tabindex="0" data-act="cell" data-field="date" data-id="${t.id}">${brDate(t.date)}</span></td>
        <td class="num" style="order:-1"><span class="cell ${t.type === 'receita' ? 'pos' : 'neg'}" tabindex="0" data-act="cell" data-field="amount" data-id="${t.id}">${t.type === 'receita' ? '+' : '−'} ${money(t.amount)}</span></td>
        <td style="order:-2"><span class="cell" tabindex="0" data-act="cell" data-field="desc" data-id="${t.id}">${esc(t.desc)}</span></td>
        <td class="small">${esc(Fin.catName(t.categoryId))}</td>
        <td><button class="tag ${t.status}" data-act="togglePaid" data-id="${t.id}">${t.status === 'pago' ? (t.type === 'receita' ? 'Recebida' : 'Paga') : 'Pendente'}</button></td>
        <td class="num"><button class="btn ghost sm" data-act="editTx" data-id="${t.id}">Editar</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><td><b>Totais</b></td><td class="pos">+ ${money(inc)}</td><td class="neg">− ${money(out)}</td><td></td><td class="num"><b>${money(inc - out)}</b></td><td></td></tr></tfoot></table></div>`
      : emptyState('Nenhuma movimentação aqui', 'Registre sua primeira receita ou despesa, ou ajuste os filtros.', 'newTx', 'Novo lançamento')}</div>`;
  },
  tetos() {
    const inc = Fin.cats('receita');
    return `${alertBox(Fin.month)}<div class="card"><h2>Tetos de gastos</h2>
      <p class="small muted">Contam as despesas pagas e pendentes do mês. O teto vale do mês escolhido em diante. Verde: até 75%. Dourado: acima de 75% e abaixo de 100%. Terracota: 100% ou mais.</p><br>${budgetBars(Fin.budget(Fin.month))}</div>
      <div class="card"><div class="head"><h2>Categorias</h2><button class="btn sm" data-act="editCat">Nova categoria</button></div>
      <ul class="list">${[...Fin.cats('despesa'), ...inc].map(c => `<li><span class="grow"><b>${esc(c.name)}</b></span><span class="tag">${c.type}</span><button class="btn ghost sm" data-act="editCat" data-id="${c.id}">Editar</button></li>`).join('')}</ul></div>`;
  },
  metas() {
    const goals = Store.all('goalsSaving'), debts = Store.all('debts');
    return `<div class="grid two"><div class="card"><div class="head"><h2>Economias e metas</h2><button class="btn sm" data-act="editGoal">Nova meta</button></div>
      ${goals.length ? goals.map(g => { const s = Fin.goalSaved(g.id), p = g.target ? s / g.target * 100 : 0; return `<div style="margin-bottom:18px"><b>${esc(g.name)}</b> <span class="small muted">${g.due ? 'até ' + brDate(g.due) : ''}</span>
        <div class="bar"><i style="width:${Math.max(0, Math.min(100,p))}%"></i></div><div class="small">${money(s)} de ${money(g.target)} (${Math.floor(p)}%)</div>
        <div class="row"><button class="btn sm" data-act="moveGoal" data-id="${g.id}">Guardar ou retirar</button><button class="btn ghost sm" data-act="historyGoal" data-id="${g.id}">Histórico</button><button class="btn ghost sm" data-act="editGoal" data-id="${g.id}">Editar</button></div></div>`; }).join('')
      : emptyState('Seu primeiro sonho guardado', 'Crie uma meta (reserva, viagem, compra) e registre o que for guardando.')}</div>
      <div class="card"><div class="head"><h2>Dívidas</h2><button class="btn sm" data-act="editDebt">Nova dívida</button></div>
      ${debts.length ? debts.map(d => { const p = Fin.debtPaid(d.id), pct = d.total ? p / d.total * 100 : 0; return `<div style="margin-bottom:18px"><b>${esc(d.name)}</b>
        <div class="bar"><i class="ok" style="width:${Math.min(100,pct)}%"></i></div><div class="small">Pago ${money(p)} de ${money(d.total)} · falta ${money(Math.max(0, d.total - p))}</div>
        <div class="row"><button class="btn sm" data-act="payDebt" data-id="${d.id}">Registrar pagamento</button><button class="btn ghost sm" data-act="editDebt" data-id="${d.id}">Editar</button></div></div>`; }).join('')
      : emptyState('Nenhuma dívida cadastrada', 'Se houver parcelamentos ou empréstimos, acompanhe a quitação aqui.')}</div></div>`;
  },
  fechamento() {
    const m = Fin.month, prev = shiftMonth(m, -1), a = Fin.summary(m), b = Fin.summary(prev), closed = Store.get('closings', m);
    const line = (l, x, y) => `<tr><td>${l}</td><td class="num">${money(x)}</td><td class="num">${money(y)}</td><td class="num">${x - y > 0 ? '+' : ''}${money(x - y)}</td></tr>`;
    const cats = [...new Set([...Fin.byCategory(m), ...Fin.byCategory(prev)].map(c => c.id))];
    const get = (mm, id) => Fin.byCategory(mm).find(c => c.id === id)?.value || 0;
    return `${alertBox(m) || '<div class="note">Nenhuma categoria atingiu o teto neste mês.</div>'}<div class="card"><h2>Comparação com o mês anterior</h2><div class="tablewrap"><table>
      <thead><tr><th>Item</th><th class="num">${shortMonth(m)}</th><th class="num">${shortMonth(prev)}</th><th class="num">Diferença</th></tr></thead><tbody>
      ${line('Receitas', a.income, b.income)}${line('Despesas', a.expense, b.expense)}${line('Resultado', a.result, b.result)}${line('Guardado', a.saved, b.saved)}
      ${cats.map(id => line('↳ ' + esc(Fin.catName(id)), get(m,id), get(prev,id))).join('')}</tbody></table></div></div>
      <div class="card"><h2>Fechamento de ${monthName(m)}</h2>
      ${closed ? `<p>Fechado em ${brDate(closed.date)} com receitas de <b>${money(closed.income)}</b>, despesas de <b>${money(closed.expense)}</b> e saldo de <b>${money(closed.balance)}</b>.</p>${closed.note ? `<div class="note">${esc(closed.note)}</div>` : ''}` : '<p class="muted">Este mês ainda não foi fechado. O fechamento guarda um retrato dos números e suas observações.</p>'}
      <br><div class="row"><button class="btn" data-act="closeMonth">${closed ? 'Atualizar fechamento' : 'Fechar mês'}</button>${closed ? '<button class="btn ghost" data-act="reopenMonth">Reabrir</button>' : ''}</div></div>`;
  }
};

function financePage() {
  const tabs = [['geral','Visão geral'],['planilha','Planilha'],['tetos','Tetos e categorias'],['metas','Economias e dívidas'],['fechamento','Fechamento']];
  return `<div class="head"><div><h1>Financeiro</h1><p class="sub">Cuide do seu dinheiro com leveza.</p></div><button class="btn" data-act="newTx">+ Novo lançamento</button></div>
    <div class="row" style="margin-bottom:16px"><button class="icon" data-act="month" data-n="-1" aria-label="Mês anterior">‹</button>
    <input type="month" id="finMonth" value="${Fin.month}" style="width:auto" aria-label="Mês"><button class="icon" data-act="month" data-n="1" aria-label="Próximo mês">›</button></div>
    <div class="tabs">${tabs.map(([k,l]) => `<button class="${Fin.tab === k ? 'on' : ''}" data-act="finTab" data-tab="${k}">${l}</button>`).join('')}</div>${FinViews[Fin.tab]()}`;
}

/* ---------- formulários e ações ---------- */
function txForm(t = {}) {
  const type = t.type || 'despesa';
  const catOpts = ty => Fin.cats(ty).map(c => [c.id, c.name]);
  openForm({
    title: t.id ? 'Editar lançamento' : 'Novo lançamento',
    fields:[
      {n:'type', l:'Tipo', t:'select', opts:[['despesa','Despesa'],['receita','Receita']], v:type},
      {n:'desc', l:'Descrição', v:t.desc, req:true},
      {n:'amount', l:'Valor (R$)', t:'money', v:t.amount, req:true},
      {n:'date', l:'Data ou vencimento', t:'date', v:t.date || (Fin.month === thisMonth() ? today() : Fin.month + '-01'), req:true},
      {n:'categoryId', l:'Categoria', t:'select', opts:catOpts(type), v:t.categoryId},
      {n:'status', l:'Situação', t:'select', opts:[['pago','Paga / recebida'],['pendente','Pendente']], v:t.status || 'pago'},
      ...(t.id ? [] : [{n:'times', l:'Repetir por quantos meses? (1 = não repete)', t:'number', v:1}])
    ],
    onReady(form) { form.type.onchange = () => form.categoryId.innerHTML = catOpts(form.type.value).map(([v,l]) => `<option value="${v}">${esc(l)}</option>`).join(''); },
    onSave({times, ...d}) {
      if (d.amount <= 0) return 'Informe um valor maior que zero.';
      const n = Math.min(60, Math.max(1, parseInt(times) || 1));
      for (let i = 0; i < n; i++) Store.put('transactions', {...d, id:i === 0 ? t.id : undefined, debtId:t.debtId,
        date:addMonths(d.date, i), status:i === 0 ? d.status : 'pendente'});
      Fin.month = d.date.slice(0,7);
    },
    onDelete: t.id && (() => Store.del('transactions', t.id))
  });
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function toCSV(list) {
  const q = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const rows = [...list].sort((a,b) => a.date.localeCompare(b.date)).map(t =>
    [q(brDate(t.date)), q(t.type), q(t.desc), q(Fin.catName(t.categoryId)), q(t.status), (t.type === 'despesa' ? '-' : '') + moneyInput(t.amount)].join(';'));
  return '\uFEFF' + ['Data;Tipo;Descrição;Categoria;Situação;Valor', ...rows].join('\r\n');
}

const FinActions = {
  finTab: el => { Fin.tab = el.dataset.tab; },
  month: el => { Fin.month = shiftMonth(Fin.month, +el.dataset.n); },
  sort: el => { const k = el.dataset.key; Fin.sort = {key:k, dir: Fin.sort.key === k ? -Fin.sort.dir : 1}; },
  newTx: () => txForm(),
  editTx: el => txForm(Store.get('transactions', el.dataset.id)),
  togglePaid: el => { const t = Store.get('transactions', el.dataset.id); Store.put('transactions', {id:t.id, status:t.status === 'pago' ? 'pendente' : 'pago'}); },
  cell(el) {
    const {id, field} = el.dataset, t = Store.get('transactions', id);
    const input = document.createElement('input');
    input.type = field === 'date' ? 'date' : 'text';
    if (field === 'amount') input.inputMode = 'decimal';
    input.value = field === 'amount' ? moneyInput(t.amount) : t[field];
    input.setAttribute('aria-label', 'Editar célula');
    let finished = false;
    const end = save => {
      if (finished) return; finished = true;
      if (save) {
        const v = field === 'amount' ? parseMoney(input.value) : input.value.trim();
        if (field === 'amount' ? v > 0 : v) Store.put('transactions', {id, [field]:v});
        else toast('Valor inválido, nada foi alterado.');
      }
      setTimeout(render, 0);
    };
    input.onblur = () => end(true);
    input.onkeydown = e => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); };
    el.replaceWith(input); input.focus();
    return false;
  },
  csvMonth: () => download(`meu2027-${Fin.month}.csv`, toCSV(Fin.txs(Fin.month)), 'text/csv;charset=utf-8'),
  csvAll: () => download('meu2027-financeiro.csv', toCSV(Fin.txs()), 'text/csv;charset=utf-8'),
  setLimit(el) {
    const id = el.dataset.id;
    openForm({title:'Teto de ' + Fin.catName(id), fields:[{n:'amount', l:`Limite mensal a partir de ${monthName(Fin.month)} (0 remove)`, t:'money', v:Fin.limitFor(id, Fin.month), req:true}],
      onSave: d => { if (d.amount < 0) return 'O teto não pode ser negativo.'; Store.put('limits', {id:`${id}_${Fin.month}`, categoryId:id, month:Fin.month, amount:d.amount}); }});
  },
  editCat(el) {
    const c = el.dataset.id ? Store.get('categories', el.dataset.id) : {};
    openForm({title:c.id ? 'Editar categoria' : 'Nova categoria',
      fields:[{n:'name', l:'Nome', v:c.name, req:true}, ...(c.id ? [] : [{n:'type', l:'Tipo', t:'select', opts:[['despesa','Despesa'],['receita','Receita']]}])],
      onSave: d => { Store.put('categories', {...d, id:c.id}); },
      onDelete: c.id && (() => Store.del('categories', c.id))});
  },
  editGoal(el) {
    const g = el.dataset.id ? Store.get('goalsSaving', el.dataset.id) : {};
    openForm({title:g.id ? 'Editar meta' : 'Nova meta de economia',
      fields:[{n:'name', l:'Nome', v:g.name, req:true}, {n:'target', l:'Quanto quer juntar (R$)', t:'money', v:g.target, req:true}, {n:'due', l:'Prazo (opcional)', t:'date', v:g.due}],
      onSave: d => { if (d.target <= 0) return 'Informe um valor maior que zero.'; Store.put('goalsSaving', {...d, id:g.id}); },
      onDelete: g.id && (() => { Store.all('savingMoves').filter(x => x.goalId === g.id).forEach(x => Store.del('savingMoves', x.id)); Store.del('goalsSaving', g.id); })});
  },
  moveGoal(el) { moveForm({goalId:el.dataset.id}); },
  historyGoal(el) {
    const id = el.dataset.id, list = Store.all('savingMoves').filter(x => x.goalId === id).sort((a,b) => b.date.localeCompare(a.date));
    openInfo('Histórico da meta', list.length ? `<ul class="list">${list.map(x => `<li><span class="grow">${brDate(x.date)}</span>${money(x.amount)}<button type="button" class="btn ghost sm" data-act="editMove" data-id="${x.id}">Editar</button></li>`).join('')}</ul>` : '<p class="muted">Nada registrado ainda.</p>');
    return false;
  },
  editMove(el) { moveForm(Store.get('savingMoves', el.dataset.id)); return false; },
  editDebt(el) {
    const d = el.dataset.id ? Store.get('debts', el.dataset.id) : {};
    openForm({title:d.id ? 'Editar dívida' : 'Nova dívida', fields:[{n:'name', l:'Nome', v:d.name, req:true}, {n:'total', l:'Valor total (R$)', t:'money', v:d.total, req:true}],
      onSave: x => { if (x.total <= 0) return 'Informe um valor maior que zero.'; Store.put('debts', {...x, id:d.id}); },
      onDelete: d.id && (() => Store.del('debts', d.id))});
  },
  payDebt(el) {
    const d = Store.get('debts', el.dataset.id);
    txForm({desc:'Pagamento: ' + d.name, type:'despesa', categoryId:'contas', debtId:d.id, date:today()});
  },
  closeMonth() {
    const m = Fin.month, s = Fin.summary(m);
    openForm({title:'Fechamento de ' + monthName(m), fields:[{n:'note', l:'Observações do mês', t:'textarea', v:Store.get('closings', m)?.note}],
      onSave: d => { Store.put('closings', {id:m, note:d.note, date:today(), income:s.income, expense:s.expense, balance:Fin.balance(m)}); }});
  },
  reopenMonth: () => Store.del('closings', Fin.month)
};
function moveForm(x) {
  openForm({title:x.id ? 'Editar registro' : 'Guardar ou retirar', fields:[
    {n:'kind', l:'O que aconteceu?', t:'select', opts:[['in','Guardei dinheiro'],['out','Retirei dinheiro']], v:x.amount < 0 ? 'out' : 'in'},
    {n:'amount', l:'Valor (R$)', t:'money', v:x.amount && Math.abs(x.amount), req:true},
    {n:'date', l:'Data', t:'date', v:x.date || today(), req:true}],
    onSave({kind, amount, date}) {
      if (amount <= 0) return 'Informe um valor maior que zero.';
      const others = Fin.goalSaved(x.goalId) - (x.id ? x.amount : 0);
      if (kind === 'out' && amount > others) return 'A retirada é maior do que o valor guardado nesta meta.';
      Store.put('savingMoves', {id:x.id, goalId:x.goalId, date, amount:kind === 'out' ? -amount : amount});
    },
    onDelete: x.id && (() => Store.del('savingMoves', x.id))});
}
