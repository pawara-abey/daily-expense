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

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const money = n => 'Rs. ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); };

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
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]').content = dark ? '#14142b' : '#4f46e5';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }
function openSheet(html) { $('#panel').innerHTML = html; $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); }

function expRow(e) {
  const t = typeOf(e.typeId);
  return `<div class="item"><div class="ico">${esc(t.emoji)}</div><div class="mid"><b>${esc(t.name)}</b><small>${esc(e.note) || '&nbsp;'}</small></div><div class="amt">${money(e.amount)}</div><div class="acts"><button data-act="editExp" data-id="${e.id}" aria-label="Edit">✏️</button><button data-act="delExp" data-id="${e.id}" aria-label="Delete">🗑️</button></div></div>`;
}

/* ---------- Views ---------- */
function viewHome() {
  const ds = todayStr(), spent = dayTotal(ds), left = S.budget - spent;
  const pct = Math.min(100, (spent / S.budget) * 100), over = left < 0, near = !over && pct >= 80;
  const list = dayList(ds);
  return `<div class="card hero ${over ? 'over' : ''}">
    <div class="top"><small>${fmtDate(ds)}</small><button class="link" style="color:#fff" data-act="budget" aria-label="Change budget">✏️</button></div>
    <div class="row"><div><span>Spent today</span><strong>${money(spent)}</strong></div><div style="text-align:right"><span>${over ? 'Over by' : 'Left'}</span><strong>${money(Math.abs(left))}</strong></div></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <small>Daily budget: ${money(S.budget)}</small></div>
    ${over ? `<div class="alert bad">⚠️ You have gone over today's budget by ${money(-left)}.</div>` : ''}
    ${near ? `<div class="alert warn">⚡ You have used ${Math.round(pct)}% of today's budget. Be careful!</div>` : ''}
    <h3>Today's expenses</h3>
    <div class="card">${list.length ? list.map(expRow).join('') : '<div class="empty">No expenses yet today.<br>Tap + to add one</div>'}</div>`;
}

let hDate = '';
function viewHistory() {
  let days = [...new Set(S.expenses.map(e => e.date))].sort().reverse();
  if (hDate) days = days.filter(d => d === hDate);
  const filter = `<div class="card"><label style="margin:0">Pick a date<input type="date" id="hDate" value="${hDate}"></label>${hDate ? '<div class="btns"><button class="btn ghost" data-act="clearFilter">Show all</button></div>' : ''}</div>`;
  if (!days.length) return filter + `<div class="empty">${hDate ? 'No expenses on this day' : 'No expenses added yet'}</div>`;
  return filter + days.map(d => {
    const tot = dayTotal(d), over = tot > S.budget;
    return `<div class="card"><div class="dayhead"><div><b>${fmtDate(d)}</b><small>Total spent: ${money(tot)}</small></div><span class="badge ${over ? 'bad' : 'ok'}">${over ? 'Over budget' : 'Within budget'}</span></div>${dayList(d).map(expRow).join('')}</div>`;
  }).join('');
}

function viewTypes() {
  return `<button class="btn" data-act="addType">+ New type</button>
  <div class="card" style="margin-top:14px">${S.types.length ? S.types.map(t => { const n = S.expenses.filter(e => e.typeId === t.id).length; return `<div class="item"><div class="ico">${esc(t.emoji)}</div><div class="mid"><b>${esc(t.name)}</b><small>${n} ${n === 1 ? 'expense' : 'expenses'}</small></div><div class="acts"><button data-act="editType" data-id="${t.id}" aria-label="Edit">✏️</button><button data-act="delType" data-id="${t.id}" aria-label="Delete">🗑️</button></div></div>`; }).join('') : '<div class="empty">No types yet. Add one.</div>'}</div>`;
}

function viewSettings() {
  return `<div class="card"><div class="set-row"><div><small class="muted">Daily budget</small><div class="big">${money(S.budget)}</div></div><button class="btn" style="width:auto" data-act="budget">Change</button></div></div>
  <div class="card"><b>Appearance</b><div class="seg">${[['auto', 'Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']].map(([v, l]) => `<button data-act="theme" data-v="${v}" class="${S.theme === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="card"><b>Backup</b><div class="stack" style="margin-top:12px"><button class="btn" data-act="export">⬇️ Export (download)</button><button class="btn ghost" data-act="import">⬆️ Import (restore)</button><button class="btn danger" data-act="reset">🗑️ Delete all data</button></div>
  <small class="muted" style="display:block;margin-top:10px">Your data is stored only on this phone. Take a backup regularly. In History, "Over budget" is judged against your current daily budget.</small></div>`;
}

/* ---------- Router ---------- */
let tab = 'home';
const TITLES = { home: '💰 Today', history: '📅 History', types: '🏷️ Expense Types', settings: '⚙️ Settings' };
function render() {
  $('#title').textContent = TITLES[tab];
  $('#view').innerHTML = { home: viewHome, history: viewHistory, types: viewTypes, settings: viewSettings }[tab]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#fab').style.display = (tab === 'types' || tab === 'settings') ? 'none' : 'block';
}
function go(t) { tab = t; render(); window.scrollTo(0, 0); }

/* ---------- Expense ---------- */
function expenseForm(id) {
  if (!S.types.length) { toast('Add an expense type first'); go('types'); return; }
  const e = id ? S.expenses.find(x => x.id === id) : null;
  const sel = e ? e.typeId : S.types[0].id;
  openSheet(`<h2>${e ? 'Edit expense' : 'New expense'}</h2>
    <label>Amount (Rs.)<input id="fAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${e ? e.amount : ''}"></label>
    <label>Type<select id="fType">${S.types.map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.emoji)} ${esc(t.name)}</option>`).join('')}</select></label>
    <label>Note (optional)<input id="fNote" type="text" maxlength="80" value="${e ? esc(e.note) : ''}"></label>
    <label>Date<input id="fDate" type="date" value="${e ? e.date : todayStr()}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveExp" data-id="${e ? e.id : ''}">Save</button></div>`);
  setTimeout(() => $('#fAmt').focus(), 80);
}
function saveExpense(id) {
  const amount = parseFloat($('#fAmt').value), date = $('#fDate').value;
  if (!(amount > 0)) return toast('Enter a valid amount');
  if (!date) return toast('Pick a date');
  const data = { amount, typeId: $('#fType').value, note: $('#fNote').value.trim(), date };
  if (id) { const e = S.expenses.find(x => x.id === id); if (e) Object.assign(e, data); }
  else S.expenses.push({ id: uid(), ts: Date.now(), ...data });
  save(); closeSheet(); render();
  if (date === todayStr() && dayTotal(date) > S.budget) toast('⚠️ You are over today\'s budget!'); else toast('Saved ✅');
}
function delExpense(id) {
  if (!confirm('Delete this expense?')) return;
  S.expenses = S.expenses.filter(e => e.id !== id); save(); render(); toast('Deleted');
}

/* ---------- Types ---------- */
function typeForm(id) {
  const t = id ? S.types.find(x => x.id === id) : null;
  openSheet(`<h2>${t ? 'Edit type' : 'New type'}</h2>
    <label>Name<input id="tName" type="text" maxlength="30" value="${t ? esc(t.name) : ''}"></label>
    <label>Emoji<input id="tEmoji" type="text" maxlength="4" value="${t ? esc(t.emoji) : '🏷️'}"></label>
    <div class="btns"><button class="btn ghost" data-act="close">Cancel</button><button class="btn" data-act="saveType" data-id="${t ? t.id : ''}">Save</button></div>`);
  setTimeout(() => $('#tName').focus(), 80);
}
function saveType(id) {
  const name = $('#tName').value.trim(), emoji = $('#tEmoji').value.trim() || '🏷️';
  if (!name) return toast('Enter a name');
  if (id) { const t = S.types.find(x => x.id === id); if (t) { t.name = name; t.emoji = emoji; } }
  else S.types.push({ id: uid(), name, emoji });
  save(); closeSheet(); render(); toast('Saved ✅');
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
  setTimeout(() => $('#fBud').select(), 80);
}
function saveBudget() {
  const v = parseFloat($('#fBud').value);
  if (!(v > 0)) return toast('Enter a valid amount');
  S.budget = v; save(); closeSheet(); render(); toast('Budget updated ✅');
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
      S = n; save(); applyTheme(); render(); toast('Import successful ✅');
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
    case 'clearFilter': hDate = ''; render(); break;
    case 'theme': S.theme = d.v; save(); applyTheme(); render(); break;
    case 'export': exportData(); break;
    case 'import': $('#file').click(); break;
    case 'reset':
      if (confirm('This deletes all expenses and settings. Are you sure?') && confirm('This cannot be undone. Did you take a backup?')) {
        S = norm({}); save(); applyTheme(); render(); toast('Everything deleted');
      }
      break;
  }
});
document.addEventListener('change', ev => { if (ev.target.id === 'hDate') { hDate = ev.target.value; render(); } });

applyTheme();
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));