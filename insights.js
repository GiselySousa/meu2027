'use strict';
/* Roda da Vida e Retrospectiva 2027 */
const Wheel = {month:thisMonth(), compare:''};
const AREAS = GOAL_CATS;
const wheelAll = () => Store.all('wheel').sort((a,b) => a.id.localeCompare(b.id));
const wheelAvg = w => AREAS.reduce((s,a) => s + (w.scores[a] || 0), 0) / AREAS.length;
const num1 = n => n.toFixed(1).replace('.', ',');
function radar(current, other) {
  const pt = (i, v) => { const a = i / AREAS.length * 2 * Math.PI - Math.PI / 2; return [210 + Math.cos(a) * v * 10.5, 160 + Math.sin(a) * v * 10.5]; };
  const poly = (scores, color, fill) => `<polygon points="${AREAS.map((a,i) => pt(i, scores[a] || 0).join(',')).join(' ')}" fill="${fill}" stroke="${color}" stroke-width="2"/>`;
  return `<svg class="chart radar" viewBox="-35 0 490 320" role="img" aria-label="Gráfico radar da Roda da Vida">
    ${[2,4,6,8,10].map(v => `<polygon points="${AREAS.map((_,i) => pt(i,v).join(',')).join(' ')}" fill="none" stroke="#EAE2DC"/>`).join('')}
    ${AREAS.map((a,i) => { const [x,y] = pt(i,10), [tx,ty] = pt(i,11.7), words = a.split(' ');
      return `<line x1="210" y1="160" x2="${x}" y2="${y}" stroke="#EAE2DC"/><text x="${tx}" y="${ty}" text-anchor="${tx > 225 ? 'start' : tx < 195 ? 'end' : 'middle'}">${words.map((w,n) => `<tspan x="${tx}" dy="${n ? 12 : 0}">${w}</tspan>`).join('')}</text>`; }).join('')}
    ${other ? poly(other.scores, '#9DB39F', 'rgba(157,179,159,.2)') : ''}${current ? poly(current.scores, '#C99A92', 'rgba(201,154,146,.3)') : ''}</svg>`;
}
const capMonth = m => { const s = monthName(m); return s[0].toUpperCase() + s.slice(1); };
function wheelPage() {
  const all = wheelAll(), w = Store.get('wheel', Wheel.month), others = all.filter(x => x.id !== Wheel.month);
  const prev = [...others].reverse().find(x => x.id < Wheel.month);
  const cmp = Wheel.compare === 'none' ? null : Store.get('wheel', Wheel.compare !== Wheel.month && Wheel.compare) || prev;
  return `<div class="head"><div><h1>Roda da Vida</h1><p class="sub">Um retrato gentil de cada área.</p></div><button class="btn" data-act="editWheel">${w ? 'Editar avaliação' : 'Avaliar este mês'}</button></div>
    <div class="filters"><label class="f">Mês<input type="month" data-state="Wheel.month" value="${Wheel.month}"></label>
    <label class="f">Comparar com<select data-state="Wheel.compare">${option('','Avaliação anterior',Wheel.compare)}${option('none','Não comparar',Wheel.compare)}${others.map(x => option(x.id, capMonth(x.id), Wheel.compare)).join('')}</select></label></div>
    ${w ? `<div class="grid two"><div class="card">${radar(w, cmp)}<div class="legend"><span><i style="background:#C99A92"></i>${capMonth(w.id)} · média ${num1(wheelAvg(w))}</span>${cmp ? `<span><i style="background:#9DB39F"></i>${capMonth(cmp.id)} · média ${num1(wheelAvg(cmp))}</span>` : ''}</div></div>
      <div class="card"><h2>Notas</h2><div class="tablewrap"><table><thead><tr><th>Área</th><th class="num">Nota</th>${cmp ? '<th class="num">Diferença</th>' : ''}</tr></thead><tbody>${AREAS.map(a => { const d = cmp ? w.scores[a] - cmp.scores[a] : 0; return `<tr><td>${a}</td><td class="num">${w.scores[a]}</td>${cmp ? `<td class="num ${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' : ''}${d}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>
      ${w.reflection ? `<div class="label" style="margin-top:14px">Reflexão</div><p class="pre">${esc(w.reflection)}</p>` : ''}</div></div>`
      : `<div class="card">${emptyState('Sem avaliação neste mês', 'Dê notas de 0 a 10 para cada área e veja sua roda ganhar forma.', 'editWheel', 'Avaliar este mês')}</div>`}
    ${all.length > 1 ? `<div class="card"><h2>Evolução entre os meses</h2><div class="tablewrap"><table><thead><tr><th>Área</th>${all.slice(-12).map(x => `<th class="num">${shortMonth(x.id)}/${x.id.slice(2,4)}</th>`).join('')}</tr></thead><tbody>
      ${AREAS.map(a => `<tr><td>${a}</td>${all.slice(-12).map(x => `<td class="num">${x.scores[a]}</td>`).join('')}</tr>`).join('')}
      <tr><td><b>Média</b></td>${all.slice(-12).map(x => `<td class="num"><b>${num1(wheelAvg(x))}</b></td>`).join('')}</tr></tbody></table></div></div>` : ''}`;
}

/* ---------- Retrospectiva ---------- */
const Retro = {year:'2027', slide:0};
const QUESTIONS = ['O que conquistei?','O que mudou na minha vida?','Do que mais me orgulho?','O que deixei para trás?','O que aprendi?','O que quero levar para 2028?'];
function retroData(y = Retro.year) {
  const within = d => !!d && d.startsWith(y);
  const months = Array.from({length:12}, (_,i) => y + '-' + pad(i+1));
  const tx = Fin.txs().filter(t => within(t.date) && t.date <= today());
  const moves = Store.all('savingMoves').filter(x => within(x.date));
  const journal = byDateDesc('journal').filter(j => within(j.date)).reverse();
  const achievements = byDateDesc('achievements').filter(a => within(a.date)).reverse();
  const lived = Store.all('bucket').filter(b => b.done && within(b.doneDate));
  const goals = Goals.all().filter(g => Goals.complete(g) && (!g.due || within(g.due)));
  const habits = Habits.all().map(h => ({name:h.name, pct:Habits.consistency(h, y + '-01-01', y + '-12-31'), best:Habits.streak(h).best})).filter(h => h.pct !== null);
  const wheels = wheelAll().filter(w => within(w.id));
  const photos = [...achievements, ...lived, ...journal].map(x => x.photoId).filter(photoSrc);
  return {y, months, tx, income:Fin.sum(tx.filter(t => t.type === 'receita' && t.status === 'pago')), expense:Fin.sum(tx.filter(t => t.type === 'despesa' && t.status === 'pago')),
    saved:Fin.sum(moves), journal, achievements, lived, goals, habits, wheels, photos};
}
const items = (list, fn, empty) => list.length ? `<ul class="list">${list.map(x => `<li><span class="grow">${fn(x)}</span></li>`).join('')}</ul>` : `<p class="muted small">${empty}</p>`;
function retroSections() {
  const d = retroData(), first = d.wheels[0], last = d.wheels[d.wheels.length - 1];
  const notes = key => d.journal.filter(j => j[key]);
  const note = key => j => `<span class="small muted">${brDate(j.date)}</span><br>${esc(j[key])}`;
  return [
    ['Seu ano em números', `<div class="grid stats">${[['Metas concluídas', d.goals.length], ['Conquistas', d.achievements.length], ['Experiências vividas', d.lived.length], ['Dias no diário', new Set(d.journal.map(j => j.date)).size], ['Guardado', money(d.saved)], ['Resultado do ano', money(d.income - d.expense)]].map(([l,v]) => stat(l,v)).join('')}</div>`],
    ['Evolução financeira', d.tx.length ? `<p>Recebido <b class="pos">${money(d.income)}</b> · Pago <b class="neg">${money(d.expense)}</b></p><div class="grid two"><div>${barsChart(d.months.slice(0,6))}</div><div>${barsChart(d.months.slice(6))}</div></div>` : `<p class="muted small">Ainda não há movimentações em ${d.y}.</p>`],
    ['Metas concluídas', items(d.goals, g => `<b>${esc(g.title)}</b> <span class="small muted">${esc(g.category)}</span>`, 'As metas concluídas aparecem aqui.')],
    ['Hábitos', items(d.habits, h => `<b>${esc(h.name)}</b> <span class="small muted">${h.pct}% de consistência · recorde ${h.best}</span><div class="bar"><i class="ok" style="width:${h.pct}%"></i></div>`, `Sem registros de hábitos em ${d.y}.`)],
    ['Roda da Vida', first ? `${radar(last, d.wheels.length > 1 ? first : null)}<div class="legend"><span><i style="background:#C99A92"></i>${capMonth(last.id)} · ${num1(wheelAvg(last))}</span>${d.wheels.length > 1 ? `<span><i style="background:#9DB39F"></i>${capMonth(first.id)} · ${num1(wheelAvg(first))}</span>` : ''}</div>` : '<p class="muted small">Sem avaliações no ano.</p>'],
    ['Fotografias', d.photos.length ? `<div class="gallery">${d.photos.slice(0,30).map(id => photoImg(id)).join('')}</div>` : '<p class="muted small">Fotos do diário, da bucket list e das conquistas aparecem aqui.</p>'],
    ['Conquistas e experiências', items([...d.achievements.map(a => ({t:a.title, d:a.date})), ...d.lived.map(b => ({t:b.title, d:b.doneDate}))].sort((a,b) => a.d.localeCompare(b.d)), x => `<span class="small muted">${brDate(x.d)}</span> ${esc(x.t)}`, 'Nada registrado ainda.')],
    ['Momentos importantes', items(notes('highlight'), note('highlight'), 'Preencha "Acontecimento importante" no diário.')],
    ['Aprendizados', items(notes('learning'), note('learning'), 'Preencha "O que aprendi" no diário.')],
    ['Reflexões', items([...notes('reflection').map(j => ({d:j.date, t:j.reflection})), ...d.wheels.filter(w => w.reflection).map(w => ({d:w.id + '-01', t:w.reflection}))].sort((a,b) => a.d.localeCompare(b.d)), x => `<span class="small muted">${brDate(x.d)}</span><br>${esc(x.t)}`, 'Suas reflexões do diário e da roda aparecem aqui.')]
  ];
}
const retroAnswers = () => Store.get('prefs', 'retro_' + Retro.year)?.answers || [];
function retroPage() {
  const answers = retroAnswers();
  return `<div class="head"><div><h1>Retrospectiva ${Retro.year}</h1><p class="sub">A história do seu ano.</p></div><button class="btn" data-act="present">Ver apresentação</button></div>
    <div class="tabs">${['2027','2026'].map(y => `<button class="${Retro.year === y ? 'on' : ''}" data-act="retroYear" data-year="${y}">${y}</button>`).join('')}</div>
    ${retroSections().map(([t,h]) => `<section class="card"><h2>${t}</h2>${h}</section>`).join('')}
    <section class="card"><div class="head"><h2>Encerramento do ano</h2><button class="btn sm" data-act="editRetro">${answers.some(Boolean) ? 'Editar respostas' : 'Responder'}</button></div>
    ${QUESTIONS.map((q,i) => `<div class="label" style="margin-top:14px">${q}</div><p class="pre">${esc(answers[i]) || '<span class="muted">Ainda sem resposta.</span>'}</p>`).join('')}</section>`;
}
function showSlide() {
  const answers = retroAnswers();
  const slides = [...retroSections(), ...QUESTIONS.map((q,i) => answers[i] ? [q, `<p class="phrase pre">${esc(answers[i])}</p>`] : null).filter(Boolean)];
  Retro.slide = Math.max(0, Math.min(slides.length - 1, Retro.slide));
  const [title, html] = slides[Retro.slide], d = $('#modal');
  d.className = 'slides';
  d.innerHTML = `<div class="slide"><div class="label">Meu ${Retro.year} · ${Retro.slide + 1} de ${slides.length}</div><h1>${title}</h1><div class="slide-body">${html}</div>
    <div class="row" style="justify-content:space-between"><button class="btn ghost" data-act="slide" data-n="-1" ${Retro.slide ? '' : 'disabled'}>‹ Voltar</button><button class="btn ghost" data-act="closeModal">Fechar</button><button class="btn" data-act="slide" data-n="1" ${Retro.slide === slides.length - 1 ? 'disabled' : ''}>Avançar ›</button></div></div>`;
  if (!d.open) d.showModal();
}
const InsightActions = {
  editWheel() {
    const w = Store.get('wheel', Wheel.month);
    openForm({title:'Roda da Vida · ' + monthName(Wheel.month), fields:[
      ...AREAS.map((a,i) => ({n:'a' + i, l:a, t:'range', v:w?.scores[a] ?? 5})), {n:'reflection', l:'Reflexões sobre este mês', t:'textarea', v:w?.reflection}],
      onSave: d => { Store.put('wheel', {id:Wheel.month, scores:Object.fromEntries(AREAS.map((a,i) => [a, +d['a' + i]])), reflection:d.reflection}); },
      onDelete:w && (() => Store.del('wheel', Wheel.month))});
  },
  retroYear: el => { Retro.year = el.dataset.year; },
  editRetro() {
    const answers = retroAnswers();
    openForm({title:'Encerramento de ' + Retro.year, fields:QUESTIONS.map((q,i) => ({n:'q' + i, l:q, t:'textarea', v:answers[i]})),
      onSave: d => { Store.put('prefs', {id:'retro_' + Retro.year, answers:QUESTIONS.map((_,i) => d['q' + i])}); }});
  },
  present: () => { Retro.slide = 0; showSlide(); return false; },
  slide: el => { Retro.slide += +el.dataset.n; showSlide(); return false; }
};
