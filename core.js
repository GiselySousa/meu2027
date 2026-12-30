'use strict';
/* Utilidades, armazenamento local e sincronização com o Supabase */
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = c => (c / 100).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
function parseMoney(t) {
  let s = String(t ?? '').replace(/[^\d,.-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return s && Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
const moneyInput = c => c || c === 0 ? (c / 100).toFixed(2).replace('.', ',') : '';
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const thisMonth = () => today().slice(0, 7);
const brDate = s => s ? s.split('-').reverse().join('/') : '';
const monthName = m => new Date(+m.slice(0,4), +m.slice(5) - 1, 1).toLocaleDateString('pt-BR', {month:'long', year:'numeric'});
function addMonths(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return iso(new Date(y, m - 1 + n, Math.min(d, last)));
}
const shiftMonth = (m, n) => addMonths(m + '-01', n).slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
function lsGet(k, fallback) { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } }
function lsSet(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch { toast('Não foi possível salvar neste aparelho (armazenamento cheio ou bloqueado).'); return false; }
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

const COLLECTIONS = ['prefs','tasks','categories','limits','transactions','goalsSaving','savingMoves','debts','closings',
  'goals','events','habits','habitLogs','birthdays',
  'photos','vision','journal','bucket','achievements','wheel'];
const DEFAULT_CATS = [
  ['alimentacao','Alimentação','despesa'],['lazer','Lazer','despesa'],['autocuidado','Autocuidado','despesa'],
  ['contas','Contas','despesa'],['transporte','Transporte','despesa'],['moradia','Moradia','despesa'],
  ['outros','Outros','despesa'],['salario','Salário','receita'],['extra','Renda extra','receita']];

const Store = {
  db: {}, dirty: {},
  load() {
    const photos = this.db.photos;
    this.db = lsGet('meu2027.db', {});
    this.db.photos = photos || {};
    this.dirty = lsGet('meu2027.dirty', {});
    COLLECTIONS.forEach(c => this.db[c] ||= {});
    // updatedAt 0: categoria padrão nunca sobrescreve uma edição feita em outro aparelho
    // versão nova dos dados: baixa tudo de novo, pois a versão anterior ignorava as coleções novas
    if (lsGet('meu2027.schema', 1) < 3) { lsSet('meu2027.cursor', null); lsSet('meu2027.schema', 3); }
    DEFAULT_CATS.forEach(([id, name, type]) => this.db.categories[id] ||= {id, name, type, updatedAt:0});
  },
  persist() { lsSet('meu2027.db', {...this.db, photos:{}}); lsSet('meu2027.dirty', this.dirty); },
  all(c) { return Object.values(this.db[c]).filter(r => !r.deleted); },
  get(c, id) { const r = this.db[c][id]; return r && !r.deleted ? r : null; },
  write(c, rec) {
    const prev = this.db[c][rec.id];
    rec.updatedAt = Math.max(Date.now(), (prev?.updatedAt || 0) + 1);
    this.db[c][rec.id] = rec; this.dirty[c + '/' + rec.id] = 1;
    if (c === 'photos') Photos.save(rec);
  },
  put(c, data) {
    const rec = {...this.db[c][data.id], ...data, id: data.id || uid(), deleted:false};
    this.write(c, rec); this.persist(); Sync.later(); return rec;
  },
  del(c, id) {
    if (!this.db[c][id]) return;
    this.write(c, {id, deleted:true}); this.persist(); Sync.later();
  },
  pref(k, fallback) { return this.get('prefs', 'main')?.[k] ?? fallback; },
  setPref(k, v) { this.put('prefs', {id:'main', [k]:v}); },
  backup() { return {app:'MEU 2027', version:1, exportedAt:new Date().toISOString(), data:this.db}; },
  restore(file) {
    if (file?.app !== 'MEU 2027' || !file.data) throw new Error('Este arquivo não é um backup do MEU 2027.');
    let n = 0;
    COLLECTIONS.forEach(c => Object.values(file.data[c] || {}).forEach(r => {
      if (!r || typeof r.id !== 'string' || !/^[\w-]+$/.test(r.id)) return;
      if (r.deleted || r.updatedAt === 0) return;
      this.write(c, {...r}); n++;
    }));
    this.persist(); Sync.later(); return n;
  }
};

/* Chaves ficam separadas: nunca entram no backup nem vão para a nuvem */
const Secrets = {
  get() { return lsGet('meu2027.secrets', {}); },
  set(obj) { lsSet('meu2027.secrets', {...this.get(), ...obj}); }
};

const Sync = {
  busy:false, timer:null, error:'',
  cfg() { const s = Secrets.get(); return s.sbUrl && s.sbKey ? s : null; },
  session() { return lsGet('meu2027.session', null); },
  state() {
    if (!this.cfg()) return 'Somente neste aparelho (nuvem não configurada)';
    if (!this.session()) return 'Nuvem configurada, falta entrar';
    if (this.error) return 'Falha ao sincronizar: ' + this.error;
    const n = Object.keys(this.dirty()).length;
    const at = lsGet('meu2027.lastSync', null);
    return n ? `${n} alteração(ões) aguardando envio` : at ? 'Sincronizado em ' + new Date(at).toLocaleString('pt-BR') : 'Conectada';
  },
  dirty() { return Store.dirty; },
  async call(path, {method = 'GET', body, token, headers = {}} = {}) {
    const c = this.cfg();
    const res = await fetch(c.sbUrl + path, {method, body: body && JSON.stringify(body),
      headers:{apikey:c.sbKey, 'Content-Type':'application/json', ...(token && {Authorization:'Bearer ' + token}), ...headers}});
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
    if (!res.ok) { const e = new Error(json?.error_description || json?.msg || json?.message || 'Erro ' + res.status); e.status = res.status; throw e; }
    return json;
  },
  saveSession(r) {
    lsSet('meu2027.session', {access:r.access_token, refresh:r.refresh_token, exp:Date.now() + r.expires_in * 1000, userId:r.user.id, email:r.user.email});
  },
  async signIn(email, password) {
    this.saveSession(await this.call('/auth/v1/token?grant_type=password', {method:'POST', body:{email, password}}));
    this.error = ''; await this.run();
  },
  async signUp(email, password) {
    const r = await this.call('/auth/v1/signup', {method:'POST', body:{email, password}});
    if (r.access_token) { this.saveSession(r); await this.run(); return true; }
    return false;
  },
  signOut() { localStorage.removeItem('meu2027.session'); this.error = ''; },
  async token() {
    let s = this.session();
    if (s && Date.now() > s.exp - 60000) {
      this.saveSession(await this.call('/auth/v1/token?grant_type=refresh_token', {method:'POST', body:{refresh_token:s.refresh}}));
      s = this.session();
    }
    return s?.access;
  },
  later() { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 1500); },
  async run() {
    if (this.busy || !this.cfg() || !this.session() || !navigator.onLine) return;
    this.busy = true;
    try {
      const token = await this.token();
      const s = this.session();
      const owner = this.cfg().sbUrl + '|' + s.userId;
      if (lsGet('meu2027.owner', null) !== owner) { // conta ou projeto novo: envia tudo e baixa tudo
        COLLECTIONS.forEach(c => Object.values(Store.db[c]).forEach(r => { if (r.updatedAt) Store.dirty[c + '/' + r.id] = 1; }));
        lsSet('meu2027.cursor', null); lsSet('meu2027.owner', owner); Store.persist();
      }
      // 1) baixa primeiro; vence a alteração mais recente
      let cursor = lsGet('meu2027.cursor', null), changed = false, newest = cursor;
      const writes = []; // o marcador só avança depois que as fotos forem gravadas
      const since = cursor ? '&server_at=gte.' + encodeURIComponent(new Date(Date.parse(cursor) - 120000).toISOString()) : '';
      for (let offset = 0;; offset += 100) {
        const rows = await this.call(`/rest/v1/meu2027_records?select=collection,id,data,updated_at,server_at${since}&order=server_at.asc,collection.asc,id.asc&limit=100&offset=${offset}`, {token});
        for (const row of rows) {
          if (!Store.db[row.collection]) continue;
          const local = Store.db[row.collection][row.id];
          if (!local || row.updated_at > local.updatedAt) {
            Store.db[row.collection][row.id] = row.data; if (row.collection === 'photos') writes.push(Photos.tx('readwrite', st => st.put(row.data))); delete Store.dirty[row.collection + '/' + row.id]; changed = true;
          }
          newest = row.server_at;
        }
        if (rows.length < 100) break;
      }
      await Promise.all(writes);
      // 2) envia o que mudou aqui
      const keys = Object.keys(Store.dirty).filter(k => { const [c, id] = k.split('/'); return Store.db[c]?.[id]; });
      for (let i = 0; i < keys.length; i += 40) {
        const sent = keys.slice(i, i + 40).map(k => { const [c, id] = k.split('/'); return {k, c, r:Store.db[c][id]}; });
        await this.call('/rest/v1/meu2027_records?on_conflict=user_id,collection,id', {method:'POST', token,
          headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
          body:sent.map(x => ({user_id:s.userId, collection:x.c, id:x.r.id, data:x.r, updated_at:x.r.updatedAt}))});
        sent.forEach(x => { const [c, id] = x.k.split('/'); if (Store.db[c][id].updatedAt === x.r.updatedAt) delete Store.dirty[x.k]; });
      }
      Store.persist(); lsSet('meu2027.cursor', newest); lsSet('meu2027.lastSync', Date.now()); this.error = '';
      if (changed && !$('#modal').open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) render();
    } catch (e) {
      this.error = e.message;
    } finally { this.busy = false; }
  }
};
