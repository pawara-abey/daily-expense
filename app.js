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
const ACCENTS = [
  { id: 'indigo', name: 'Indigo', dot: 'linear-gradient(135deg,#5b5bf0,#9b5cf6)', meta: '#4f46e5' },
  { id: 'ocean', name: 'Ocean', dot: 'linear-gradient(135deg,#0b7fe8,#12b5d8)', meta: '#0b7fe8' },
  { id: 'emerald', name: 'Emerald', dot: 'linear-gradient(135deg,#0e9f6e,#2bc48a)', meta: '#0e9f6e' },
  { id: 'sunset', name: 'Sunset', dot: 'linear-gradient(135deg,#f97316,#ec4899)', meta: '#f97316' },
  { id: 'rose', name: 'Rose', dot: 'linear-gradient(135deg,#e0357a,#ff6f91)', meta: '#e0357a' },
  { id: 'mono', name: 'Black & White', dot: 'linear-gradient(135deg,#111 50%,#fff 50%)', meta: '#111111' }
];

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

function norm(d) {
  d = d || {};
  const types = (Array.isArray(d.types) ? d.types : DEF_TYPES)
    .filter(t => t && t.id && t.name)
    .map(t => ({ id: String(t.id), name: String(t.name), emoji: String(t.emoji || '🏷️') }));
  const expenses = (Array.isArray(d.expenses) ? d.expenses : [])
    .filter(e => e && Number(e.amount) > 0 && /^\d{4}-\d{2}-\d{2}$/.test(e.date))
    .map(e => ({ id: String(e.id || uid()), amount: Number(e.amount), typeId: e.typeId || null, note: String(e.note || ''), date: e.date, ts: Number(e.ts) || 0 }));
  return {
    budget: Number(d.budget) > 0 ? Number(d.budget) : 2000,
    theme: ['auto', 'light', 'dark'].includes(d.theme) ? d.theme : 'auto',
    accent: ACCENTS.some(a => a.id === d.accent) ? d.accent : 'indigo',
    types, expenses
  };
}
function load() { try { return norm(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return norm({}); } }
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save ❌'); } }

const typeOf = id => S.types.find(t => t.id === id) || { name: 'Other', emoji: '📦' };
const dayList = ds => S.expenses.filter(e => e.date === ds).sort((a, b) => (b.ts || 0) - (a.ts || 0));
const dayTotal = ds => S.expenses.filter(e => e.date === ds).reduce((a, e) => a + e.amount, 0);

function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const acc = ACCENTS.find(a => a.id === S.accent) || ACCENTS[0];
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.accent = acc.id;
  $('meta[name=theme-color]').content = dark ? (acc.id === 'mono' ? '#000000' : '#14142b') : acc.meta;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

/* ---------- Toast (with optional action button) ---------- */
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

/* ---------- Sheet ---------- */
let closeTimer;
function openSheet(html) {
  clearTimeout(closeTimer);
  const p = $('#panel');
  p.style.transition = '';
  p.style.transform = '';
  p.innerHTML = '<div class="grab"></div>' + html;
  p.scrollTop = 0;
  $('#sheet').classList.remove('hidden', 'closing');
}
function closeSheet() {
  const s = $('#sheet');
  if (s.classList.contains('hidden') || s.classList.contains('closing')) return;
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
let lastSpent = null, lastLeft = null, lastPct = 0, homeVals = null, justAdded = '', enter = true;
function countUp(el, from, to) {
  if (!el) return;
  if (from === to) { el.textContent = money(to); return; }
  const t0 = performance.now(), dur = 800;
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

/* ---------- Row template ---------- */
function expRow(e) {
  const t = typeOf(e.typeId);
  return `<div class="item ${e.id === justAdded ? 'new' : ''}" data-id="${e.id}"><div class="ico">${esc(t.emoji)}</div><div class="mid"><b>${esc(t.name)}</b><small>${esc(e.note) || '&nbsp;'}</small></div><div class="amt">${money(e.amount)}</div><div class="acts"><button data-act="editExp" data-id="${e.id}" aria-label="Edit">✏️</button><button data-act="delExp" data-id="${e.id}" aria-label="Delete">🗑️</button></div></div>`;
}

function groupByType(list) {
  const m = {};
  list.forEach(e => { m[e.typeId] = (m[e.typeId] || 0) + e.amount; });
  return Object.entries(m).map(([id, a]) => ({ t: typeOf(id), a })).sort((x, y) => y.a - x.a);
}
function breakdownCard(list, total) {
  return `<div class="card">${groupByType(list).map(g => `<div class="brk"><div class="t"><span>${esc(g.t.emoji)} ${esc(g.t.name)}</span><span>${money(g.a)}</span></div><div class="mini"><i style="width:${Math.max(4, (g.a / total) * 100)}%"></i></div></div>`).join('')}</div>`;
}

/* ---------- Views ---------- */
function viewHome() {
  const ds = todayStr(), spent = dayTotal(ds), left = S.budget - spent;
  const pct = Math.min(100, (spent / S.budget) * 100), over = left < 0, near = !over && pct >= 80;
  const list = dayList(ds);
  const fromS = lastSpent == null ? 0 : lastSpent, fromL = lastLeft == null ? S.budget : lastLeft;
  homeVals = { spent, left: Math.abs(left), pct };
  const breakdown = list.length >= 2 ? `<h3>By type</h3>${breakdownCard(list, spent)}` : '';
  return `<div class="card hero ${over ? 'over' : ''}">
    <div class="top"><small>${fmtDate(ds)}</small><button class="link" data-act="budget" aria-label="Change budget">✏️</button></div>
    <div class="row"><div><span>Spent today</span><strong id="nSpent">${money(fromS)}</strong></div><div style="text-align:right"><span>${over ? 'Over by' : 'Left'}</span><strong id="nLeft">${money(fromL)}</strong></div></div>
    <div class="bar"><i id="bar" style="width:${lastPct}%"></i></div>
    <small>Daily budget: ${money(S.budget)}</small></div>
    ${over ? `<div class="alert bad">⚠️ You have gone over today's budget by ${money(-left)}.</div>` : ''}
    ${near ? `<div class="alert warn">⚡ You have used ${Math.round(pct)}% of today's budget. Be careful!</div>` : ''}
    <h3>Today's expenses</h3>
    <div class="card">${list.length ? list.map(expRow).join('') : '<div class="empty"><span class="em">🌿</span>No expenses yet today.<br>Tap + to add one</div>'}</div>
    ${breakdown}`;
}

/* ---------- Monthly history ---------- */
let hMonth = todayStr().slice(0, 7), hDate = '';
function shiftMonth(m, n) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1);
}
const monthLabel = m => parseD(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
function setMonth(m) { hMonth = m; hDate = ''; enter = true; buzz(8); render(); }

function viewHistory() {
  const cur = todayStr(), curMonth = cur.slice(0, 7);
  const exps = S.expenses.filter(e => e.date.slice(0, 7) === hMonth);
  const totals = {};
  exps.forEach(e => { totals[e.date] = (totals[e.date] || 0) + e.amount; });
  const dates = Object.keys(totals).sort();
  const total = exps.reduce((a, e) => a + e.amount, 0);
  const overDays = dates.filter(d => totals[d] > S.budget).length;
  let top = null;
  dates.forEach(d => { if (!top || totals[d] > totals[top]) top = d; });
  const avg = dates.length ? total / dates.length : 0;

  const [y, mo] = hMonth.split('-').map(Number);
  const dim = new Date(y, mo, 0).getDate(), first = new Date(y, mo - 1, 1).getDay();
  let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(x => `<div class="dow">${x}</div>`).join('');
  for (let i = 0; i < first; i++) cells += '<div class="day blank"></div>';
  for (let d = 1; d <= dim; d++) {
    const ds = hMonth + '-' + pad(d), t = totals[ds] || 0, lv = t ? Math.min(1, t / S.budget) : 0;
    cells += `<button class="day ${t > S.budget ? 'over' : ''} ${ds === cur ? 'today' : ''} ${ds === hDate ? 'sel' : ''}" style="--lv:${lv};--n:${first + d}" data-act="pickDay" data-d="${ds}" aria-label="${ds} ${money(t)}"><b>${d}</b><small>${t ? short(t) : ''}</small></button>`;
  }

  const header = `<div class="card"><div class="mnav"><button class="mbtn" data-act="mPrev" aria-label="Previous month">‹</button><div class="mlabel"><b>${monthLabel(hMonth)}</b><small>${hMonth === curMonth ? 'This month' : 'Swipe or use the arrows'}</small></div><button class="mbtn" data-act="mNext" aria-label="Next month">›</button></div>${hMonth !== curMonth ? '<div class="btns"><button class="btn ghost" data-act="mNow">Back to this month</button></div>' : ''}</div>`;

  const stats = `<div class="card"><div class="stats">
    <div class="stat"><span>Total spent</span><strong>${money(total)}</strong><small>${exps.length} ${exps.length === 1 ? 'expense' : 'expenses'}</small></div>
    <div class="stat"><span>Daily average</span><strong>${money(avg)}</strong><small>${dates.length} active ${dates.length === 1 ? 'day' : 'days'}</small></div>
    <div class="stat"><span>Days over budget</span><strong>${overDays}</strong><small>of ${dates.length} active ${dates.length === 1 ? 'day' : 'days'}</small></div>
    <div class="stat"><span>Highest day</span><strong>${top ? money(totals[top]) : '—'}</strong><small>${top ? parseD(top).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '&nbsp;'}</small></div>
  </div></div>`;

  const calendar = `<div class="card"><div class="dayhead"><b>Calendar</b><small>Tap a day to filter</small></div><div class="cal">${cells}</div>${hDate ? '<div class="btns"><button class="btn ghost" data-act="clearFilter">Show whole month</button></div>' : ''}</div>`;

  const breakdown = exps.length ? `<h3>By type</h3>${breakdownCard(exps, total)}` : '';

  const days = hDate ? dates.filter(d => d === hDate) : dates.slice().reverse();
  let list;
  if (!days.length) list = `<div class="empty"><span class="em">📭</span>${hDate ? 'No expenses on this day' : 'No expenses this month'}</div>`;
  else list = `<h3>${hDate ? 'Selected day' : 'All days'}</h3>` + days.map(d => {
    const tot = totals[d], over = tot > S.budget;
    return `<div class="card"><div class="dayhead"><div><b>${fmtDate(d)}</b><small>Total spent: ${money(tot)}</small></div><span class="badge ${over ? 'bad' : 'ok'}">${over ? 'Over budget' : 'Within budget'}</span></div>${dayList(d).map(expRow).join('')}</div>`;
  }).join('');

  return header + stats + calendar + breakdown + list;
}

function viewTypes() {
  return `<button class="btn" data-act="addType">+ New type</button>
  <div class="card" style="margin-top:14px">${S.types.length ? S.types.map(t => { const n = S.expenses.filter(e => e.typeId === t.id).length; return `<div class="item"><div class="ico">${esc(t.emoji)}</div><div class="mid"><b>${esc(t.name)}</b><small>${n} ${n === 1 ? 'expense' : 'expenses'}</small></div><div class="acts"><button data-act="editType" data-id="${t.id}" aria-label="Edit">✏️</button><button data-act="delType" data-id="${t.id}" aria-label="Delete">🗑️</button></div></div>`; }).join('') : '<div class="empty"><span class="em">🏷️</span>No types yet. Add one.</div>'}</div>`;
}

function viewSettings() {
  return `<div class="card"><div class="set-row"><div><small class="muted">Daily budget</small><div class="big">${money(S.budget)}</div></div><button class="btn" style="width:auto" data-act="budget">Change</button></div></div>
  <div class="card"><b>Color theme</b><div class="swatches">${ACCENTS.map(a => `<button class="sw ${S.accent === a.id ? 'on' : ''}" data-act="accent" data-v="${a.id}"><i style="background:${a.dot}"></i><span>${a.name}</span></button>`).join('')}</div></div>
  <div class="card"><b>Appearance</b><div class="seg">${[['auto', 'Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']].map(([v, l]) => `<button data-act="theme" data-v="${v}" class="${S.theme === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="card"><b>Backup</b><div class="stack" style="margin-top:12px"><button class="btn" data-act="export">⬇️ Export (download)</button><button class="btn ghost" data-act="import">⬆️ Import (restore)</button><button class="btn danger" data-act="reset">🗑️ Delete all data</button></div>
  <small class="muted" style="display:block;margin-top:10px">Your data is stored only on this phone. Take a backup regularly. In History, "Over budget" is judged against your current daily budget.</small></div>`;
}

/* ---------- Router ---------- */
let tab = 'home';
const TABS = ['home', 'history', 'types', 'settings'];
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? '☀️ Good morning' : h < 17 ? '🌤️ Good afternoon' : '🌙 Good evening';
}
const TITLES = { home: greeting, history: () => '📅 History', types: () => '🏷️ Expense Types', settings: () => '⚙️ Settings' };
function render() {
  $('#title').textContent = TITLES[tab]();
  const v = $('#view');
  v.className = enter ? 'enter' : '';
  enter = false;
  v.innerHTML = { home: viewHome, history: viewHistory, types: viewTypes, settings: viewSettings }[tab]();
  justAdded = '';
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#nav').style.setProperty('--i', TABS.indexOf(tab));
  $('#fab').style.display = (tab === 'types' || tab === 'settings') ? 'none' : 'block';
  if (tab === 'home' && homeVals) {
    const hv = homeVals;
    countUp($('#nSpent'), lastSpent == null ? 0 : lastSpent, hv.spent);
    countUp($('#nLeft'), lastLeft == null ? S.budget : lastLeft, hv.left);
    const bar = $('#bar');
    requestAnimationFrame(() => requestAnimationFrame(() => { if (bar) bar.style.width = hv.pct + '%'; }));
    lastSpent = hv.spent; lastLeft = hv.left; lastPct = hv.pct;
  }
}
function go(t) {
  if (t === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  tab = t; enter = true;
  if (t === 'home') { lastSpent = null; lastLeft = null; lastPct = 0; }
  if (t === 'history') { hMonth = todayStr().slice(0, 7); hDate = ''; }
  buzz(8);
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

/* ---------- Expense ---------- */
function expenseForm(id) {
  if (!S.types.length) { toast('Add an expense type first'); go('types'); return; }
  const e = id ? S.expenses.find(x => x.id === id) : null;
  const sel = e && S.types.some(t => t.id === e.typeId) ? e.typeId : S.types[0].id;
  openSheet(`<h2>${e ? 'Edit expense' : 'New expense'}</h2>
    <label>Amount (Rs.)<input id="fAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${e ? e.amount : ''}"></label>
    <div class="chips small">
      <button class="chip" data-act="addAmt" data-v="100">+100</button>
      <button class="chip" data-act="addAmt" data-v="500">+500</button>
      <button class="chip" data-act="addAmt" data-v="1000">+1000</button>
      <button class="chip" data-act="addAmt" data-v="0">Clear</button>
    </div>
    <div class="lbl">Type</div>
    <input type="hidden" id="fType" value="${sel}">
    <div class="chips">${S.types.map(t => `<button class="chip ${sel === t.id ? 'on' : ''}" data-act="pickType" data-id="${t.id}">${esc(t.emoji)} ${esc(t.name)}</button>`).join('')}</div>
    <label>Note (optional)<input id="fNote" type="text" maxlength="80" value="${e ? esc(e.note) : ''}"></label>
    <label>Date<input id="fDate" type="date" value="${e ? e.date : todayStr()}"></label>
    <div class="chips small">
      <button class="chip" data-act="setDate" data-v="0">Today</button>
      <button class="chip" data-act="setDate" data-v="-1">Yesterday</button>
    </div>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveExp" data-id="${e ? e.id : ''}">Save</button></div>`);
  setTimeout(() => { const a = $('#fAmt'); if (a && !e) a.focus(); }, 380);
}
function saveExpense(id) {
  const amount = parseFloat($('#fAmt').value), date = $('#fDate').value;
  if (!(amount > 0)) { buzz([30, 40, 30]); return toast('Enter a valid amount'); }
  if (!date) return toast('Pick a date');
  const data = { amount, typeId: $('#fType').value, note: $('#fNote').value.trim(), date };
  if (id) { const e = S.expenses.find(x => x.id === id); if (e) Object.assign(e, data); justAdded = id; }
  else { const nid = uid(); S.expenses.push({ id: nid, ts: Date.now(), ...data }); justAdded = nid; }
  if (tab === 'history') { hMonth = date.slice(0, 7); hDate = ''; }
  save(); closeSheet(); render();
  if (date === todayStr() && dayTotal(date) > S.budget) {
    toast('⚠️ You are over today\'s budget!'); buzz([40, 60, 40]); shakeHero();
  } else { toast('Saved ✅'); buzz(12); }
}
function delExpense(id) {
  const e = S.expenses.find(x => x.id === id);
  if (!e) return;
  const row = document.querySelector('.item[data-id="' + id + '"]');
  const finish = () => {
    S.expenses = S.expenses.filter(x => x.id !== id);
    save(); render(); buzz(15);
    toast('Expense deleted', 'Undo', () => { S.expenses.push(e); save(); justAdded = e.id; render(); buzz(10); });
  };
  if (row) { row.classList.add('out'); setTimeout(finish, 260); } else finish();
}

/* ---------- Types ---------- */
function typeForm(id) {
  const t = id ? S.types.find(x => x.id === id) : null;
  openSheet(`<h2>${t ? 'Edit type' : 'New type'}</h2>
    <label>Name<input id="tName" type="text" maxlength="30" value="${t ? esc(t.name) : ''}"></label>
    <label>Emoji<input id="tEmoji" type="text" maxlength="4" value="${t ? esc(t.emoji) : '🏷️'}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveType" data-id="${t ? t.id : ''}">Save</button></div>`);
  setTimeout(() => { const n = $('#tName'); if (n) n.focus(); }, 380);
}
function saveType(id) {
  const name = $('#tName').value.trim(), emoji = $('#tEmoji').value.trim() || '🏷️';
  if (!name) return toast('Enter a name');
  if (id) { const t = S.types.find(x => x.id === id); if (t) { t.name = name; t.emoji = emoji; } }
  else S.types.push({ id: uid(), name, emoji });
  save(); closeSheet(); render(); toast('Saved ✅'); buzz(12);
}
function delType(id) {
  const n = S.expenses.filter(e => e.typeId === id).length;
  if (!confirm(n ? `This type has ${n} ${n === 1 ? 'expense' : 'expenses'}. They will be shown as "Other". Delete it?` : 'Delete this type?')) return;
  S.types = S.types.filter(t => t.id !== id); save(); render(); toast('Deleted');
}

/* ---------- Budget ---------- */
function budgetForm() {
  openSheet(`<h2>Daily budget</h2>
    <label>Per day (Rs.)<input id="fBud" type="number" inputmode="decimal" min="1" step="0.01" value="${S.budget}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveBudget">Save</button></div>`);
  setTimeout(() => { const b = $('#fBud'); if (b) b.select(); }, 380);
}
function saveBudget() {
  const v = parseFloat($('#fBud').value);
  if (!(v > 0)) return toast('Enter a valid amount');
  S.budget = v; save(); closeSheet(); render(); toast('Budget updated ✅'); buzz(12);
}

/* ---------- Backup ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'daily-expense', version: 1, exportedAt: new Date().toISOString(), data: S }, null, 2)], { type: 'application/json' });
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
  r.onload = () => {
    try {
      const j = JSON.parse(r.result), d = j.data || j;
      if (!d || !Array.isArray(d.expenses)) throw new Error('bad');
      const n = norm(d);
      if (!confirm('This will replace your current data with ' + n.expenses.length + ' expenses from the backup. Continue?')) return;
      S = n; save(); applyTheme(); enter = true; lastSpent = null; lastLeft = null; lastPct = 0; render(); toast('Import successful ✅');
    } catch (err) { toast('Invalid backup file ❌'); }
  };
  r.readAsText(f);
});

/* ---------- Events ---------- */
document.addEventListener('click', ev => {
  const el = ev.target.closest('button, .backdrop');
  if (!el) return;
  if (el.classList.contains('backdrop')) return closeSheet();
  const d = el.dataset;
  if (d.tab) return go(d.tab);
  switch (d.act) {
    case 'addExp': expenseForm(); break;
    case 'editExp': expenseForm(d.id); break;
    case 'delExp': delExpense(d.id); break;
    case 'saveExp': saveExpense(d.id); break;
    case 'addType': typeForm(); break;
    case 'editType': typeForm(d.id); break;
    case 'delType': delType(d.id); break;
    case 'saveType': saveType(d.id); break;
    case 'budget': budgetForm(); break;
    case 'saveBudget': saveBudget(); break;
    case 'close': closeSheet(); break;
    case 'mPrev': setMonth(shiftMonth(hMonth, -1)); break;
    case 'mNext': setMonth(shiftMonth(hMonth, 1)); break;
    case 'mNow': setMonth(todayStr().slice(0, 7)); break;
    case 'clearFilter': hDate = ''; render(); break;
    case 'pickDay': hDate = hDate === d.d ? '' : d.d; buzz(8); render(); break;
    case 'pickType':
      $('#fType').value = d.id;
      document.querySelectorAll('.chip[data-act=pickType]').forEach(c => c.classList.toggle('on', c.dataset.id === d.id));
      buzz(8);
      break;
    case 'addAmt': {
      const i = $('#fAmt');
      i.value = d.v === '0' ? '' : Math.round(((parseFloat(i.value) || 0) + Number(d.v)) * 100) / 100;
      buzz(8);
      break;
    }
    case 'setDate': {
      const dt = new Date(); dt.setDate(dt.getDate() + Number(d.v));
      $('#fDate').value = dstr(dt);
      buzz(8);
      break;
    }
    case 'theme': S.theme = d.v; save(); applyTheme(); render(); break;
    case 'accent': {
      S.accent = d.v; save(); applyTheme(); render(); buzz(10);
      const a = ACCENTS.find(x => x.id === d.v);
      if (a) toast(a.name + ' theme ✨');
      break;
    }
    case 'export': exportData(); break;
    case 'import': $('#file').click(); break;
    case 'reset':
      if (confirm('This deletes all expenses and settings. Are you sure?') && confirm('This cannot be undone. Did you take a backup?')) {
        S = norm({}); save(); applyTheme(); enter = true; lastSpent = null; lastLeft = null; lastPct = 0; render(); toast('Everything deleted');
      }
      break;
  }
});
document.addEventListener('keydown', ev => {
  if ($('#sheet').classList.contains('hidden')) return;
  if (ev.key === 'Escape') closeSheet();
  else if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { const b = $('#panel .btn:not(.ghost)'); if (b) b.click(); }
});

applyTheme();
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));