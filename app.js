'use strict';
const KEY = 'dailyExpenseApp.v1';
const DEF_TYPES = [
  { id: 't1', name: 'Food & Drink', emoji: '🍛' },
  { id: 't2', name: 'Transport', emoji: '🚌' },
  { id: 't3', name: 'Bills', emoji: '💡' },
  { id: 't4', name: 'Shopping', emoji: '🛒' },
  { id: 't5', name: 'Health', emoji: '💊' },
  { id: 't6', name: 'Entertainment', emoji: '🎬' }
];
const DEF_INC_TYPES = [
  { id: 'i1', name: 'Salary', emoji: '💼' },
  { id: 'i2', name: 'Business', emoji: '🏪' },
  { id: 'i3', name: 'Gift', emoji: '🎁' },
  { id: 'i4', name: 'Other income', emoji: '💰' }
];
const DEF_ACCOUNTS = [
  { id: 'a1', name: 'Cash', emoji: '💵', opening: 0 },
  { id: 'a2', name: 'Bank', emoji: '🏦', opening: 0 }
];
const ACCENTS = [
  { id: 'indigo', name: 'Indigo', dot: 'linear-gradient(135deg,#5b5bf0,#9b5cf6)', meta: '#4f46e5' },
  { id: 'ocean', name: 'Ocean', dot: 'linear-gradient(135deg,#0b7fe8,#12b5d8)', meta: '#0b7fe8' },
  { id: 'emerald', name: 'Emerald', dot: 'linear-gradient(135deg,#0e9f6e,#2bc48a)', meta: '#0e9f6e' },
  { id: 'sunset', name: 'Sunset', dot: 'linear-gradient(135deg,#f97316,#ec4899)', meta: '#f97316' },
  { id: 'rose', name: 'Rose', dot: 'linear-gradient(135deg,#e0357a,#ff6f91)', meta: '#e0357a' },
  { id: 'mono', name: 'Black & White', dot: 'linear-gradient(135deg,#111 50%,#fff 50%)', meta: '#111111' }
];
const COL = { exp: 'expenses', inc: 'incomes', tr: 'transfers' };
const KIND_NAME = { exp: 'Expense', inc: 'Income', tr: 'Transfer' };

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayStr = () => dstr(new Date());
const money = n => 'Rs. ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = s => parseD(s).toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
const short = n => n >= 1000 ? (Math.round(n / 100) / 10).toString().replace(/\.0$/, '') + 'k' : String(Math.round(n));
const sumOf = arr => arr.reduce((a, e) => a + e.amount, 0);

/* ---------- Data ---------- */
function cleanList(arr, def) {
  return (Array.isArray(arr) ? arr : def)
    .filter(t => t && t.id && t.name)
    .map(t => ({ id: String(t.id), name: String(t.name), emoji: String(t.emoji || '🏷️') }));
}
function norm(d) {
  d = d || {};
  const okDate = e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date);
  const types = cleanList(d.types, DEF_TYPES);
  const incomeTypes = cleanList(d.incomeTypes, DEF_INC_TYPES);
  let accounts = (Array.isArray(d.accounts) ? d.accounts : [])
    .filter(a => a && a.id && a.name)
    .map(a => ({ id: String(a.id), name: String(a.name), emoji: String(a.emoji || '🏦'), opening: Number(a.opening) || 0 }));
  if (!accounts.length) accounts = DEF_ACCOUNTS.map(a => ({ ...a }));
  const base = e => ({ id: String(e.id || uid()), amount: Number(e.amount), note: String(e.note || ''), date: e.date, ts: Number(e.ts) || 0 });
  const expenses = (Array.isArray(d.expenses) ? d.expenses : [])
    .filter(e => okDate(e) && Number(e.amount) > 0)
    .map(e => ({ ...base(e), typeId: e.typeId || null, accountId: String(e.accountId || '') }));
  const incomes = (Array.isArray(d.incomes) ? d.incomes : [])
    .filter(e => okDate(e) && Number(e.amount) > 0)
    .map(e => ({ ...base(e), typeId: e.typeId || null, accountId: String(e.accountId || '') }));
  const transfers = (Array.isArray(d.transfers) ? d.transfers : [])
    .filter(e => okDate(e) && Number(e.amount) > 0 && e.fromId && e.toId)
    .map(e => ({ ...base(e), fromId: String(e.fromId), toId: String(e.toId) }));
  return {
    budget: Number(d.budget) > 0 ? Number(d.budget) : 2000,
    theme: ['auto', 'light', 'dark'].includes(d.theme) ? d.theme : 'auto',
    accent: ACCENTS.some(a => a.id === d.accent) ? d.accent : 'indigo',
    types, incomeTypes, accounts, expenses, incomes, transfers
  };
}
function load() { try { return norm(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return norm({}); } }
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save ❌'); } }

const typeOf = id => S.types.find(t => t.id === id) || { name: 'Other', emoji: '📦' };
const incTypeOf = id => S.incomeTypes.find(t => t.id === id) || { name: 'Other income', emoji: '💰' };
const accOf = id => S.accounts.find(a => a.id === id);
const accName = id => { const a = accOf(id); return a ? a.name : ''; };
const dayList = ds => S.expenses.filter(e => e.date === ds).sort((a, b) => (b.ts || 0) - (a.ts || 0));
const dayTotal = ds => sumOf(S.expenses.filter(e => e.date === ds));
function dayEntries(ds) {
  const r = [];
  S.expenses.forEach(e => { if (e.date === ds) r.push({ k: 'exp', e }); });
  S.incomes.forEach(e => { if (e.date === ds) r.push({ k: 'inc', e }); });
  S.transfers.forEach(e => { if (e.date === ds) r.push({ k: 'tr', e }); });
  return r.sort((a, b) => (b.e.ts || 0) - (a.e.ts || 0));
}

/* Account balance = opening + income - expenses - transfers out + transfers in.
   "ex" lets us ignore one entry (used while editing it). */
function balance(id, ex) {
  const skip = (k, e) => ex && ex.k === k && ex.id === e.id;
  const a = accOf(id);
  let b = a ? a.opening : 0;
  S.incomes.forEach(e => { if (e.accountId === id && !skip('inc', e)) b += e.amount; });
  S.expenses.forEach(e => { if (e.accountId === id && !skip('exp', e)) b -= e.amount; });
  S.transfers.forEach(e => {
    if (skip('tr', e)) return;
    if (e.fromId === id) b -= e.amount;
    if (e.toId === id) b += e.amount;
  });
  return Math.round(b * 100) / 100;
}
const totalBalance = () => S.accounts.reduce((a, x) => a + balance(x.id), 0);
function usageOfAccount(id) {
  return S.expenses.filter(e => e.accountId === id).length + S.incomes.filter(e => e.accountId === id).length +
    S.transfers.filter(e => e.fromId === id || e.toId === id).length;
}
async function enoughBalance(id, amount, ex) {
  const b = balance(id, ex);
  if (b - amount >= 0) return true;
  return ask('"' + accName(id) + '" has ' + money(b) + '. This will make the balance negative. Continue?', 'Continue');
}

function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const acc = ACCENTS.find(a => a.id === S.accent) || ACCENTS[0];
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.accent = acc.id;
  $('meta[name=theme-color]').content = dark ? (acc.id === 'mono' ? '#000000' : '#14142b') : acc.meta;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- Toast ---------- */
let tt;
function hideToast() { $('#toast').classList.remove('show'); }
function toast(m, label, fn) {
  const t = $('#toast');
  t.innerHTML = '';
  const s = document.createElement('span');
  s.textContent = m;
  t.appendChild(s);
  if (label) {
    const b = document.createElement('button');
    b.className = 'tact';
    b.textContent = label;
    b.onclick = () => { hideToast(); fn(); };
    t.appendChild(b);
    t.classList.add('act');
  } else t.classList.remove('act');
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(hideToast, label ? 5500 : 2400);
}

/* ---------- Glass confirm dialog ---------- */
function ask(msg, okLabel, danger) {
  return new Promise(resolve => {
    const d = $('#dlg'), y = $('#dyes'), n = $('#dno'), bk = $('#dback');
    $('#dmsg').textContent = msg;
    y.textContent = okLabel || 'OK';
    y.className = 'btn' + (danger ? ' danger' : '');
    d.classList.remove('hidden', 'out');
    const done = v => {
      y.onclick = n.onclick = bk.onclick = null;
      d.classList.add('out');
      setTimeout(() => d.classList.add('hidden'), 200);
      resolve(v);
    };
    y.onclick = () => done(true);
    n.onclick = () => done(false);
    bk.onclick = () => done(false);
  });
}

/* ---------- Speed dial (+) ---------- */
function dial(force) {
  const d = $('#dial');
  const open = force === undefined ? !d.classList.contains('on') : force;
  d.classList.toggle('on', open);
  $('#fab').classList.toggle('on', open);
  $('#dialbg').classList.toggle('on', open);
}

/* ---------- Sheet ---------- */
let closeTimer, F = null;
function openSheet(html) {
  clearTimeout(closeTimer);
  F = null;
  const p = $('#panel');
  p.className = 'panel';
  p.style.transition = '';
  p.style.transform = '';
  p.innerHTML = '<div class="grab"></div>' + html;
  p.scrollTop = 0;
  $('#sheet').classList.remove('hidden', 'closing');
}
function closeSheet() {
  const s = $('#sheet');
  if (s.classList.contains('hidden') || s.classList.contains('closing')) return;
  F = null;
  s.classList.add('closing');
  closeTimer = setTimeout(() => {
    s.classList.add('hidden');
    s.classList.remove('closing');
    $('#panel').style.transform = '';
  }, 240);
}
let drag = null;
$('#panel').addEventListener('touchstart', ev => {
  const p = $('#panel');
  if (p.scrollTop > 0) return;
  const y = ev.touches[0].clientY;
  if (y - p.getBoundingClientRect().top > 70) return;
  drag = { y, dy: 0 };
  p.style.transition = 'none';
}, { passive: true });
$('#panel').addEventListener('touchmove', ev => {
  if (!drag) return;
  const dy = ev.touches[0].clientY - drag.y;
  drag.dy = dy;
  if (dy > 0) $('#panel').style.transform = 'translateY(' + dy + 'px)';
}, { passive: true });
$('#panel').addEventListener('touchend', () => {
  if (!drag) return;
  const p = $('#panel');
  p.style.transition = 'transform .25s';
  if (drag.dy > 110) closeSheet(); else p.style.transform = '';
  drag = null;
});

/* ---------- Animated numbers ---------- */
let lastSpent = null, lastLeft = null, homeVals = null, justAdded = '', enter = true;
function countUp(el, from, to) {
  if (!el) return;
  if (from === to) { el.textContent = money(to); return; }
  const t0 = performance.now(), dur = 900;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = money(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function shakeHero() {
  const h = $('.hero');
  if (!h) return;
  h.classList.remove('shake'); void h.offsetWidth; h.classList.add('shake');
  setTimeout(() => h.classList.remove('shake'), 650);
}

/* ---------- Row template (expense / income / transfer) ---------- */
function entryRow(x) {
  const k = x.k, e = x.e;
  let ico, title, sub, amt, cls = '';
  if (k === 'exp') {
    const t = typeOf(e.typeId);
    ico = t.emoji; title = t.name; sub = [accName(e.accountId), e.note].filter(Boolean).join(' · ');
    amt = money(e.amount);
  } else if (k === 'inc') {
    const t = incTypeOf(e.typeId);
    ico = t.emoji; title = t.name; sub = [accName(e.accountId), e.note].filter(Boolean).join(' · ');
    amt = '+' + money(e.amount); cls = 'pos';
  } else {
    ico = '🔁'; title = (accName(e.fromId) || '?') + ' → ' + (accName(e.toId) || '?'); sub = e.note;
    amt = money(e.amount); cls = 'tr';
  }
  return `<div class="item ${e.id === justAdded ? 'new' : ''}" data-id="${e.id}"><div class="ico">${esc(ico)}</div><div class="mid"><b>${esc(title)}</b><small>${esc(sub) || '&nbsp;'}</small></div><div class="amt ${cls}">${amt}</div><div class="acts"><button data-act="editEntry" data-k="${k}" data-id="${e.id}" aria-label="Edit">✏️</button><button data-act="delEntry" data-k="${k}" data-id="${e.id}" aria-label="Delete">🗑️</button></div></div>`;
}

function groupByType(list) {
  const m = {};
  list.forEach(e => { m[e.typeId] = (m[e.typeId] || 0) + e.amount; });
  return Object.entries(m).map(([id, a]) => ({ t: typeOf(id), a })).sort((x, y) => y.a - x.a);
}
function breakdownCard(list, total) {
  return `<div class="card">${groupByType(list).map(g => `<div class="brk"><div class="t"><span>${esc(g.t.emoji)} ${esc(g.t.name)}</span><span>${money(g.a)}</span></div><div class="mini"><i style="width:${Math.max(4, (g.a / total) * 100)}%"></i></div></div>`).join('')}</div>`;
}

/* ---------- This week (Mon - Sun) ---------- */
function weekCard() {
  const now = new Date(), dow = (now.getDay() + 6) % 7, today = todayStr();
  const days = [];
  for (let i = 0; i < 7; i++) days.push(dstr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i)));
  const tots = days.map(dayTotal), sum = tots.reduce((a, b) => a + b, 0);
  const max = Math.max(S.budget, ...tots) * 1.1, line = (S.budget / max) * 100;
  const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return `<div class="card"><div class="dayhead"><div><b>This week</b><small>Spent: ${money(sum)}</small></div></div><div class="wk">` +
    days.map((d, i) => `<div class="wcol ${tots[i] > S.budget ? 'over' : ''} ${d === today ? 'today' : ''}"><div class="wt ${d > today ? 'fut' : ''}"><i class="ln" style="bottom:${line}%"></i>${tots[i] ? `<div class="wb" style="height:${(tots[i] / max) * 100}%;--i:${i}"></div>` : ''}</div><small>${d === today ? 'Today' : names[i]}</small></div>`).join('') +
    `</div></div>`;
}

/* ---------- Views ---------- */
function viewHome() {
  const ds = todayStr(), spent = dayTotal(ds), left = S.budget - spent;
  const ratio = (spent / S.budget) * 100, pct = Math.min(100, ratio), over = left < 0, near = !over && pct >= 80;
  const list = dayList(ds), entries = dayEntries(ds);
  const fromS = lastSpent == null ? 0 : lastSpent, fromL = lastLeft == null ? S.budget : lastLeft;
  homeVals = { spent, left: Math.abs(left) };
  const tb = totalBalance();
  const accCard = `<div class="card"><div class="dayhead"><b>Total balance</b><span class="big ${tb < 0 ? 'neg' : ''}">${money(tb)}</span></div>${S.accounts.map(a => { const b = balance(a.id); return `<div class="item"><div class="ico">${esc(a.emoji)}</div><div class="mid"><b>${esc(a.name)}</b></div><div class="amt ${b < 0 ? 'neg' : ''}">${money(b)}</div></div>`; }).join('')}</div>`;
  const breakdown = list.length >= 2 ? `<h3>Spending by category</h3>${breakdownCard(list, spent)}` : '';
  const ring = `<div class="ringbox"><svg viewBox="0 0 96 96"><circle class="bg" cx="48" cy="48" r="40" pathLength="100"/><circle class="fg" cx="48" cy="48" r="40" pathLength="100" style="--to:${100 - pct};${pct <= 0 ? 'opacity:0' : ''}"/></svg><b>${Math.round(ratio)}%</b></div>`;
  return `<div class="card hero ${over ? 'over' : ''}">
    <div class="top"><small>${fmtDate(ds)}</small><button class="link" data-act="budget" aria-label="Change budget">✏️</button></div>
    <div class="hrow"><div class="hl"><div><span>Spent today</span><strong id="nSpent">${money(fromS)}</strong></div><div><span>${over ? 'Over by' : 'Left'}</span><strong id="nLeft">${money(fromL)}</strong></div></div>${ring}</div>
    <small>Daily budget: ${money(S.budget)}</small></div>
    ${over ? `<div class="alert bad">⚠️ You have gone over today's budget by ${money(-left)}.</div>` : ''}
    ${near ? `<div class="alert warn">⚡ You have used ${Math.round(pct)}% of today's budget. Be careful!</div>` : ''}
    ${weekCard()}
    ${accCard}
    <h3>Today's activity</h3>
    <div class="card">${entries.length ? entries.map(entryRow).join('') : '<div class="empty"><span class="em">🌿</span>Nothing added today.<br>Tap + to add an expense, income or transfer</div>'}</div>
    ${breakdown}`;
}

/* ---------- Monthly history (week starts on Monday) ---------- */
let hMonth = todayStr().slice(0, 7), hDate = '';
function shiftMonth(m, n) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1);
}
const monthLabel = m => parseD(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
function setMonth(m) { hMonth = m; hDate = ''; enter = true; render(); }

function viewHistory() {
  const cur = todayStr(), curMonth = cur.slice(0, 7);
  const inM = e => e.date.slice(0, 7) === hMonth;
  const exps = S.expenses.filter(inM), incs = S.incomes.filter(inM), trs = S.transfers.filter(inM);
  const totals = {};
  exps.forEach(e => { totals[e.date] = (totals[e.date] || 0) + e.amount; });
  const spentDates = Object.keys(totals).sort();
  const total = sumOf(exps), income = sumOf(incs), net = income - total;
  const overDays = spentDates.filter(d => totals[d] > S.budget).length;
  let top = null;
  spentDates.forEach(d => { if (!top || totals[d] > totals[top]) top = d; });
  const avg = spentDates.length ? total / spentDates.length : 0;

  const [y, mo] = hMonth.split('-').map(Number);
  const dim = new Date(y, mo, 0).getDate(), first = (new Date(y, mo - 1, 1).getDay() + 6) % 7;
  let cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<div class="dow">${x}</div>`).join('');
  for (let i = 0; i < first; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= dim; d++) {
    const ds = hMonth + '-' + pad(d), t = totals[ds] || 0, lv = t ? Math.min(1, t / S.budget) : 0;
    cells += `<button class="day ${t > S.budget ? 'over' : ''} ${ds === cur ? 'today' : ''} ${ds === hDate ? 'sel' : ''}" style="--lv:${lv};--n:${first + d}" data-act="pickDay" data-d="${ds}" aria-label="${ds} ${money(t)}"><b>${d}</b><small>${t ? short(t) : ''}</small></button>`;
  }

  const header = `<div class="card"><div class="mnav"><button class="mbtn" data-act="mPrev" aria-label="Previous month">‹</button><div class="mlabel"><b>${monthLabel(hMonth)}</b><small>${hMonth === curMonth ? 'This month' : 'Swipe or use the arrows'}</small></div><button class="mbtn" data-act="mNext" aria-label="Next month">›</button></div>${hMonth !== curMonth ? '<div class="btns"><button class="btn ghost" data-act="mNow">Back to this month</button></div>' : ''}</div>`;

  const stats = `<div class="card"><div class="stats">
    <div class="stat"><span>Total spent</span><strong>${money(total)}</strong><small>${exps.length} ${exps.length === 1 ? 'expense' : 'expenses'}</small></div>
    <div class="stat"><span>Income</span><strong class="pos">${money(income)}</strong><small>${incs.length} ${incs.length === 1 ? 'entry' : 'entries'}</small></div>
    <div class="stat"><span>Net (Income − Spent)</span><strong class="${net < 0 ? 'neg' : 'pos'}">${(net < 0 ? '-' : '+') + money(Math.abs(net))}</strong><small>${trs.length} ${trs.length === 1 ? 'transfer' : 'transfers'}</small></div>
    <div class="stat"><span>Daily average</span><strong>${money(avg)}</strong><small>${spentDates.length} active ${spentDates.length === 1 ? 'day' : 'days'}</small></div>
    <div class="stat"><span>Days over budget</span><strong>${overDays}</strong><small>of ${spentDates.length} active ${spentDates.length === 1 ? 'day' : 'days'}</small></div>
    <div class="stat"><span>Highest day</span><strong>${top ? money(totals[top]) : '—'}</strong><small>${top ? parseD(top).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '&nbsp;'}</small></div>
  </div></div>`;

  const calendar = `<div class="card"><div class="dayhead"><b>Calendar</b><small>Tap a day to filter</small></div><div class="cal">${cells}</div>${hDate ? '<div class="btns"><button class="btn ghost" data-act="clearFilter">Show whole month</button></div>' : ''}</div>`;

  const breakdown = exps.length ? `<h3>Spending by category</h3>${breakdownCard(exps, total)}` : '';

  const allDates = [...new Set([...exps, ...incs, ...trs].map(e => e.date))].sort();
  const days = hDate ? allDates.filter(d => d === hDate) : allDates.slice().reverse();
  let list;
  if (!days.length) list = `<div class="empty"><span class="em">📭</span>${hDate ? 'Nothing on this day' : 'Nothing this month'}</div>`;
  else list = `<h3>${hDate ? 'Selected day' : 'All days'}</h3>` + days.map(d => {
    const tot = totals[d] || 0, inc = sumOf(incs.filter(e => e.date === d)), over = tot > S.budget;
    return `<div class="card"><div class="dayhead"><div><b>${fmtDate(d)}</b><small>Spent: ${money(tot)}${inc ? ' · Income: ' + money(inc) : ''}</small></div>${tot ? `<span class="badge ${over ? 'bad' : 'ok'}">${over ? 'Over budget' : 'Within budget'}</span>` : ''}</div>${dayEntries(d).map(entryRow).join('')}</div>`;
  }).join('');

  return header + stats + calendar + breakdown + list;
}

/* ---------- Manage (expense types / income types / accounts) ---------- */
let mg = 'exp';
function viewTypes() {
  const seg = `<div class="seg" style="margin:0 0 14px">${[['exp', 'Expense'], ['inc', 'Income'], ['acc', 'Accounts']].map(([v, l]) => `<button data-act="mg" data-v="${v}" class="${mg === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const label = mg === 'acc' ? 'account' : mg === 'inc' ? 'income type' : 'expense type';
  const add = `<button class="btn" data-act="${mg === 'acc' ? 'addAcc' : 'addType'}" data-k="${mg}">+ New ${label}</button>`;
  let rows;
  if (mg === 'acc') {
    rows = S.accounts.map(a => { const n = usageOfAccount(a.id), b = balance(a.id); return `<div class="item"><div class="ico">${esc(a.emoji)}</div><div class="mid"><b>${esc(a.name)}</b><small>${n} ${n === 1 ? 'transaction' : 'transactions'} · <span class="${b < 0 ? 'neg' : ''}">${money(b)}</span></small></div><div class="acts"><button data-act="editAcc" data-id="${a.id}" aria-label="Edit">✏️</button><button data-act="delAcc" data-id="${a.id}" aria-label="Delete">🗑️</button></div></div>`; }).join('');
  } else {
    const list = mg === 'inc' ? S.incomeTypes : S.types, src = mg === 'inc' ? S.incomes : S.expenses;
    rows = list.map(t => { const n = src.filter(e => e.typeId === t.id).length; return `<div class="item"><div class="ico">${esc(t.emoji)}</div><div class="mid"><b>${esc(t.name)}</b><small>${n} ${n === 1 ? 'entry' : 'entries'}</small></div><div class="acts"><button data-act="editType" data-k="${mg}" data-id="${t.id}" aria-label="Edit">✏️</button><button data-act="delType" data-k="${mg}" data-id="${t.id}" aria-label="Delete">🗑️</button></div></div>`; }).join('');
  }
  return seg + add + `<div class="card" style="margin-top:14px">${rows || '<div class="empty"><span class="em">🏷️</span>Nothing here yet. Add one.</div>'}</div>`;
}

function viewSettings() {
  return `<div class="card"><div class="set-row"><div><small class="muted">Daily budget</small><div class="big">${money(S.budget)}</div></div><button class="btn" style="width:auto" data-act="budget">Change</button></div></div>
  <div class="card"><b>Color theme</b><div class="swatches">${ACCENTS.map(a => `<button class="sw ${S.accent === a.id ? 'on' : ''}" data-act="accent" data-v="${a.id}"><i style="background:${a.dot}"></i><span>${a.name}</span></button>`).join('')}</div></div>
  <div class="card"><b>Appearance</b><div class="seg">${[['auto', 'Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']].map(([v, l]) => `<button data-act="theme" data-v="${v}" class="${S.theme === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="card"><b>Backup</b><div class="stack" style="margin-top:12px"><button class="btn" data-act="export">⬇️ Export (download)</button><button class="btn ghost" data-act="import">⬆️ Import (restore)</button><button class="btn danger" data-act="reset">🗑️ Delete all data</button></div>
  <small class="muted" style="display:block;margin-top:10px">Your data is stored only on this phone. Take a backup regularly. In History, "Over budget" is judged against your current daily budget.</small></div>
  <div class="credit">Designed &amp; Developed by Pawara Abey</div>`;
}

/* ---------- Router ---------- */
let tab = 'home';
const TABS = ['home', 'history', 'types', 'settings'];
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? '☀️ Good morning' : h < 17 ? '🌤️ Good afternoon' : '🌙 Good evening';
}
const TITLES = { home: greeting, history: () => '📅 History', types: () => '🗂️ Manage', settings: () => '⚙️ Settings' };
function render() {
  $('#title').textContent = TITLES[tab]();
  const v = $('#view');
  v.className = enter ? 'enter' : '';
  enter = false;
  v.innerHTML = { home: viewHome, history: viewHistory, types: viewTypes, settings: viewSettings }[tab]();
  justAdded = '';
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#nav').style.setProperty('--i', TABS.indexOf(tab));
  const showFab = !(tab === 'types' || tab === 'settings');
  $('#fab').style.display = showFab ? 'block' : 'none';
  if (!showFab) dial(false);
  if (tab === 'home' && homeVals) {
    const hv = homeVals;
    countUp($('#nSpent'), lastSpent == null ? 0 : lastSpent, hv.spent);
    countUp($('#nLeft'), lastLeft == null ? S.budget : lastLeft, hv.left);
    lastSpent = hv.spent; lastLeft = hv.left;
  }
}
function go(t) {
  dial(false);
  if (t === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  tab = t; enter = true;
  if (t === 'home') { lastSpent = null; lastLeft = null; }
  if (t === 'history') { hMonth = todayStr().slice(0, 7); hDate = ''; }
  render();
  window.scrollTo(0, 0);
}

/* ---------- Swipe to change month ---------- */
let sw = null;
$('#view').addEventListener('touchstart', ev => {
  sw = (tab === 'history' && ev.touches.length === 1) ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
}, { passive: true });
$('#view').addEventListener('touchend', ev => {
  if (!sw) return;
  const t = ev.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  sw = null;
  if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 2) setMonth(shiftMonth(hMonth, dx < 0 ? 1 : -1));
}, { passive: true });

/* ---------- Add / edit entry (Expense, Income, Transfer) ---------- */
const pick = (list, id) => list.some(x => x.id === id) ? id : (list[0] ? list[0].id : '');
function openEntry(mode, id) {
  let e = null;
  if (id) { e = S[COL[mode]].find(x => x.id === id); if (!e) return; }
  const a0 = S.accounts[0].id;
  openSheet('');
  F = {
    mode, id: id || '',
    amount: e ? String(e.amount) : '',
    typeId: pick(S.types, e && mode === 'exp' ? e.typeId : ''),
    incTypeId: pick(S.incomeTypes, e && mode === 'inc' ? e.typeId : ''),
    accId: e && e.accountId && accOf(e.accountId) ? e.accountId : a0,
    fromId: e && mode === 'tr' ? e.fromId : a0,
    toId: e && mode === 'tr' ? e.toId : (S.accounts[1] ? S.accounts[1].id : a0),
    note: e ? e.note : '',
    date: e ? e.date : todayStr()
  };
  renderForm();
  if (!id) setTimeout(() => { const a = $('#fAmt'); if (F && a) a.focus(); }, 420);
}
function syncF() {
  if (!F) return;
  const a = $('#fAmt'), n = $('#fNote'), d = $('#fDate');
  if (a) F.amount = a.value;
  if (n) F.note = n.value;
  if (d) F.date = d.value;
}
function accChips(act, selId) {
  return S.accounts.map(a => `<button class="chip ${selId === a.id ? 'on' : ''}" data-act="${act}" data-id="${a.id}">${esc(a.emoji)} ${esc(a.name)}<small class="cb">${money(balance(a.id))}</small></button>`).join('');
}
function formHtml() {
  const m = F.mode, editing = !!F.id;
  const head = editing
    ? `<h2>Edit ${KIND_NAME[m].toLowerCase()}</h2>`
    : `<div class="seg" style="margin-top:0">${['exp', 'inc', 'tr'].map(x => `<button data-act="mode" data-v="${x}" class="${m === x ? 'on' : ''}">${KIND_NAME[x]}</button>`).join('')}</div>`;
  const amountBox = `<div class="amtbox"><span>Rs.</span><input id="fAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${esc(F.amount)}"></div>`;
  let body = '';
  if (m === 'exp') {
    body = `<div class="lbl">Category</div><div class="chips">${S.types.length ? S.types.map(t => `<button class="chip ${F.typeId === t.id ? 'on' : ''}" data-act="pickType" data-id="${t.id}">${esc(t.emoji)} ${esc(t.name)}</button>`).join('') : '<div class="hint">Add an expense category in Manage first.</div>'}</div>
      <div class="lbl">Paid from</div><div class="chips">${accChips('pickAcc', F.accId)}</div>`;
  } else if (m === 'inc') {
    body = `<div class="lbl">Income type</div><div class="chips">${S.incomeTypes.length ? S.incomeTypes.map(t => `<button class="chip ${F.incTypeId === t.id ? 'on' : ''}" data-act="pickInc" data-id="${t.id}">${esc(t.emoji)} ${esc(t.name)}</button>`).join('') : '<div class="hint">Add an income type in Manage first.</div>'}</div>
      <div class="lbl">Received into</div><div class="chips">${accChips('pickAcc', F.accId)}</div>`;
  } else if (S.accounts.length < 2) {
    body = `<div class="hint">You need at least 2 accounts to make a transfer. Add one in Manage → Accounts.</div>`;
  } else {
    body = `<div class="lbl">From</div><div class="chips">${accChips('pickFrom', F.fromId)}</div>
      <div class="swaprow"><button class="chip" data-act="swap">⇅ Swap</button></div>
      <div class="lbl">To</div><div class="chips">${accChips('pickTo', F.toId)}</div>`;
  }
  const saveLabel = m === 'exp' ? 'Save expense' : m === 'inc' ? 'Save income' : 'Transfer';
  return head + amountBox + body + `
    <label>Note (optional)<input id="fNote" type="text" maxlength="80" value="${esc(F.note)}"></label>
    <label>Date<input id="fDate" type="date" max="${todayStr()}" value="${esc(F.date)}"></label>
    <div class="chips small"><button class="chip" data-act="setDate" data-v="0">Today</button><button class="chip" data-act="setDate" data-v="-1">Yesterday</button></div>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveEntry">${saveLabel}</button></div>`;
}
function renderForm() {
  if (!F) return;
  const p = $('#panel'), st = p.scrollTop;
  p.className = 'panel m-' + F.mode;
  p.innerHTML = '<div class="grab"></div>' + formHtml();
  p.scrollTop = st;
}
async function saveEntry() {
  if (!F) return;
  syncF();
  const m = F.mode, amount = Math.round(parseFloat(F.amount) * 100) / 100, date = F.date, note = F.note.trim();
  if (!(amount > 0)) { buzz([30, 40, 30]); return toast('Enter an amount greater than 0'); }
  if (!date) return toast('Pick a date');
  if (date > todayStr()) return toast("Date can't be in the future");
  const ex = F.id ? { k: m, id: F.id } : null;
  let data;
  if (m === 'exp') {
    if (!F.typeId) return toast('Add an expense category first');
    if (!(await enoughBalance(F.accId, amount, ex))) return;
    data = { amount, typeId: F.typeId, accountId: F.accId, note, date };
  } else if (m === 'inc') {
    if (!F.incTypeId) return toast('Add an income type first');
    data = { amount, typeId: F.incTypeId, accountId: F.accId, note, date };
  } else {
    if (S.accounts.length < 2) return toast('Add a second account first');
    if (F.fromId === F.toId) return toast('Choose two different accounts');
    if (!(await enoughBalance(F.fromId, amount, ex))) return;
    data = { amount, fromId: F.fromId, toId: F.toId, note, date };
  }
  if (!F) return;
  const arr = S[COL[m]];
  let nid = F.id;
  if (F.id) { const e = arr.find(x => x.id === F.id); if (e) Object.assign(e, data); }
  else { nid = uid(); arr.push({ id: nid, ts: Date.now(), ...data }); }
  justAdded = nid;
  if (tab === 'history') { hMonth = date.slice(0, 7); hDate = ''; }
  save(); closeSheet(); render();
  if (m === 'exp' && date === todayStr() && dayTotal(date) > S.budget) {
    toast('⚠️ You are over today\'s budget!'); buzz([40, 60, 40]); shakeHero();
  } else {
    toast(m === 'exp' ? 'Expense saved ✅' : m === 'inc' ? 'Income added ✅' : 'Transfer done ✅'); buzz(12);
  }
}
function delEntry(k, id) {
  const e = S[COL[k]].find(x => x.id === id);
  if (!e) return;
  const row = document.querySelector('.item[data-id="' + id + '"]');
  const finish = () => {
    S[COL[k]] = S[COL[k]].filter(x => x.id !== id);
    save(); render(); buzz(15);
    toast(KIND_NAME[k] + ' deleted', 'Undo', () => { S[COL[k]].push(e); save(); justAdded = e.id; render(); buzz(10); });
  };
  if (row) { row.classList.add('out'); setTimeout(finish, 260); } else finish();
}

/* ---------- Types (expense / income) ---------- */
function typeForm(k, id) {
  const list = k === 'inc' ? S.incomeTypes : S.types, t = id ? list.find(x => x.id === id) : null;
  openSheet(`<h2>${t ? 'Edit' : 'New'} ${k === 'inc' ? 'income type' : 'expense type'}</h2>
    <label>Name<input id="tName" type="text" maxlength="30" value="${t ? esc(t.name) : ''}"></label>
    <label>Emoji<input id="tEmoji" type="text" maxlength="4" value="${t ? esc(t.emoji) : '🏷️'}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveType" data-k="${k}" data-id="${t ? t.id : ''}">Save</button></div>`);
  setTimeout(() => { const n = $('#tName'); if (n) n.focus(); }, 400);
}
function saveType(k, id) {
  const list = k === 'inc' ? S.incomeTypes : S.types;
  const name = $('#tName').value.trim(), emoji = $('#tEmoji').value.trim() || '🏷️';
  if (!name) return toast('Enter a name');
  if (id) { const t = list.find(x => x.id === id); if (t) { t.name = name; t.emoji = emoji; } }
  else list.push({ id: uid(), name, emoji });
  save(); closeSheet(); render(); toast('Saved ✅'); buzz(12);
}
async function delType(k, id) {
  const src = k === 'inc' ? S.incomes : S.expenses;
  const n = src.filter(e => e.typeId === id).length;
  const msg = n ? `This type has ${n} ${n === 1 ? 'entry' : 'entries'}. They will be shown as "Other". Delete it?` : 'Delete this type?';
  if (!(await ask(msg, 'Delete', true))) return;
  if (k === 'inc') S.incomeTypes = S.incomeTypes.filter(t => t.id !== id);
  else S.types = S.types.filter(t => t.id !== id);
  save(); render(); toast('Deleted');
}

/* ---------- Accounts ---------- */
function accForm(id) {
  const a = id ? accOf(id) : null;
  openSheet(`<h2>${a ? 'Edit account' : 'New account'}</h2>
    <label>Name<input id="aName" type="text" maxlength="30" value="${a ? esc(a.name) : ''}"></label>
    <label>Emoji<input id="aEmoji" type="text" maxlength="4" value="${a ? esc(a.emoji) : '🏦'}"></label>
    <label>Opening balance (Rs.)<input id="aOpen" type="number" inputmode="decimal" step="0.01" value="${a ? a.opening : 0}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveAcc" data-id="${a ? a.id : ''}">Save</button></div>`);
  setTimeout(() => { const n = $('#aName'); if (n && !a) n.focus(); }, 400);
}
function saveAcc(id) {
  const name = $('#aName').value.trim(), emoji = $('#aEmoji').value.trim() || '🏦', opening = parseFloat($('#aOpen').value) || 0;
  if (!name) return toast('Enter a name');
  if (id) { const a = accOf(id); if (a) { a.name = name; a.emoji = emoji; a.opening = opening; } }
  else S.accounts.push({ id: uid(), name, emoji, opening });
  save(); closeSheet(); render(); toast('Saved ✅'); buzz(12);
}
async function delAcc(id) {
  if (S.accounts.length <= 1) return toast('Keep at least one account');
  const n = usageOfAccount(id);
  if (n) return toast('This account has ' + n + ' transactions. Edit or delete them first.');
  if (!(await ask('Delete this account?', 'Delete', true))) return;
  S.accounts = S.accounts.filter(a => a.id !== id);
  save(); render(); toast('Deleted');
}

/* ---------- Budget ---------- */
function budgetForm() {
  openSheet(`<h2>Daily budget</h2>
    <div class="amtbox"><span>Rs.</span><input id="fBud" type="number" inputmode="decimal" min="1" step="0.01" value="${S.budget}"></div>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveBudget">Save</button></div>`);
  setTimeout(() => { const b = $('#fBud'); if (b) b.select(); }, 400);
}
function saveBudget() {
  const v = parseFloat($('#fBud').value);
  if (!(v > 0)) return toast('Enter a valid amount');
  S.budget = v; save(); closeSheet(); lastSpent = null; lastLeft = null; render(); toast('Budget updated ✅'); buzz(12);
}

/* ---------- Backup ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'daily-expense', version: 2, exportedAt: new Date().toISOString(), data: S }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'expense-backup-' + todayStr() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Backup file downloaded ✅');
}
$('#file').addEventListener('change', ev => {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    let n;
    try {
      const j = JSON.parse(r.result), d = j.data || j;
      if (!d || !Array.isArray(d.expenses)) throw new Error('bad');
      n = norm(d);
    } catch (err) { toast('Invalid backup file ❌'); return; }
    const msg = 'This will replace your current data with ' + n.expenses.length + ' expenses, ' + n.incomes.length + ' incomes and ' + n.transfers.length + ' transfers from the backup. Continue?';
    if (!(await ask(msg, 'Replace', true))) return;
    S = n; save(); applyTheme(); enter = true; lastSpent = null; lastLeft = null; render(); toast('Import successful ✅');
  };
  r.readAsText(f);
});
async function resetAll() {
  if (!(await ask('This deletes all data and settings. Are you sure?', 'Delete', true))) return;
  if (!(await ask('This cannot be undone. Did you take a backup?', 'Yes, delete', true))) return;
  S = norm({}); save(); applyTheme(); enter = true; lastSpent = null; lastLeft = null; render(); toast('Everything deleted');
}

/* ---------- Touch feel: ripple + tiny vibration ---------- */
document.addEventListener('pointerdown', ev => {
  const b = ev.target.closest('button');
  if (!b || b.disabled) return;
  buzz(10);
  const host = b.classList.contains('dbtn') ? (b.querySelector('i') || b) : b;
  const r = host.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2;
  const sp = document.createElement('span');
  sp.className = 'rip';
  sp.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (ev.clientX - r.left - s / 2) + 'px;top:' + (ev.clientY - r.top - s / 2) + 'px';
  host.appendChild(sp);
  setTimeout(() => sp.remove(), 700);
}, { passive: true });

/* ---------- Events ---------- */
document.addEventListener('click', ev => {
  if (ev.target.id === 'dialbg') return dial(false);
  const el = ev.target.closest('button, .backdrop');
  if (!el) return;
  if (el.classList.contains('backdrop')) return closeSheet();
  const d = el.dataset;
  if (d.tab) return go(d.tab);
  switch (d.act) {
    case 'fab': dial(); break;
    case 'add': dial(false); openEntry(d.v || 'exp'); break;
    case 'editEntry': openEntry(d.k, d.id); break;
    case 'delEntry': delEntry(d.k, d.id); break;
    case 'saveEntry': saveEntry(); break;
    case 'mode': syncF(); F.mode = d.v; renderForm(); break;
    case 'pickType': syncF(); F.typeId = d.id; renderForm(); break;
    case 'pickInc': syncF(); F.incTypeId = d.id; renderForm(); break;
    case 'pickAcc': syncF(); F.accId = d.id; renderForm(); break;
    case 'pickFrom': syncF(); if (d.id === F.toId) F.toId = F.fromId; F.fromId = d.id; renderForm(); break;
    case 'pickTo': syncF(); if (d.id === F.fromId) F.fromId = F.toId; F.toId = d.id; renderForm(); break;
    case 'swap': syncF(); { const t = F.fromId; F.fromId = F.toId; F.toId = t; } renderForm(); break;
    case 'setDate': {
      const dt = new Date(); dt.setDate(dt.getDate() + Number(d.v));
      $('#fDate').value = dstr(dt);
      break;
    }
    case 'mg': mg = d.v; enter = true; render(); break;
    case 'addType': typeForm(d.k); break;
    case 'editType': typeForm(d.k, d.id); break;
    case 'delType': delType(d.k, d.id); break;
    case 'saveType': saveType(d.k, d.id); break;
    case 'addAcc': accForm(); break;
    case 'editAcc': accForm(d.id); break;
    case 'delAcc': delAcc(d.id); break;
    case 'saveAcc': saveAcc(d.id); break;
    case 'budget': budgetForm(); break;
    case 'saveBudget': saveBudget(); break;
    case 'close': closeSheet(); break;
    case 'mPrev': setMonth(shiftMonth(hMonth, -1)); break;
    case 'mNext': setMonth(shiftMonth(hMonth, 1)); break;
    case 'mNow': setMonth(todayStr().slice(0, 7)); break;
    case 'clearFilter': hDate = ''; render(); break;
    case 'pickDay': hDate = hDate === d.d ? '' : d.d; render(); break;
    case 'theme': S.theme = d.v; save(); applyTheme(); render(); break;
    case 'accent': {
      S.accent = d.v; save(); applyTheme(); render();
      const a = ACCENTS.find(x => x.id === d.v);
      if (a) toast(a.name + ' theme ✨');
      break;
    }
    case 'export': exportData(); break;
    case 'import': $('#file').click(); break;
    case 'reset': resetAll(); break;
  }
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { dial(false); closeSheet(); return; }
  if ($('#sheet').classList.contains('hidden')) return;
  if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { const b = $('#panel .btn:not(.ghost)'); if (b) b.click(); }
});

/* ---------- Splash ---------- */
function hideSplash() {
  const s = $('#splash');
  if (!s || s.classList.contains('hide')) return;
  s.classList.add('hide');
  enter = true; lastSpent = null; lastLeft = null;
  render();
  setTimeout(() => s.remove(), 800);
}
if ($('#splash')) {
  $('#splash').addEventListener('click', hideSplash);
  setTimeout(hideSplash, 3500);
}

applyTheme();
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));