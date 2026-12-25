/* 今井園ポータル（imaien.com/portal） */
(function () {
'use strict';

/* ================= 基本 ================= */
const $root = document.getElementById('root');
const shell = document.getElementById('shell');
const DEMO = !!window.DEMO_DATA;
let D = null;            // サーバーから受け取ったデータ（加工済み）
let token = localStorage.getItem('ip_token') || '';
let ui = { prodTab: '卸売', stockLoc: 'all', stockQ: '', stockGroup: 'list', salesTab: 'w', orderChip: 'active', orderQ: '', orderView: 'list', openGroup: '', custChip: 'all', custQ: '', custBill: '', custView: 'list', showAllActions: false, sel: null, edit: false, boTab: 'o', poChip: 'active', poQ: '',
  sort: { orders: { k: '', dir: 1 }, cust: { k: '', dir: 1 }, stock: { k: '', dir: 1 }, po: { k: '', dir: 1 } } };
const mqPC = window.matchMedia('(min-width: 1024px)');
const isPC = () => mqPC.matches;
mqPC.addEventListener && mqPC.addEventListener('change', () => { if (D) render(); });

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (typeof v === 'number' ? v : parseFloat(v)) || 0;
const yen = (n) => '¥' + Math.round(n).toLocaleString('ja-JP');
const yenP = (n) => '¥' + (Math.round(num(n) * 100) / 100).toLocaleString('ja-JP', { maximumFractionDigits: 2 });
const eur = (n) => '€' + num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (n, cur) => (cur === 'EUR' ? eur(n) : yen(n));
const man = (n) => { const v = n / 10000; return (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('ja-JP') : (Math.round(v * 10) / 10).toLocaleString('ja-JP')) + '万円'; };
const truthy = (v) => v === true || v === 'TRUE' || v === 'true';
// 一覧に出さない商品・資材（アーカイブ、または取引の記録を残して削除したもの）
const hiddenItem = (x) => !!x && (truthy(x['アーカイブ']) || truthy(x['削除済み']));
const qtyFmt = (q) => (Math.round(num(q) * 1000) / 1000).toLocaleString('ja-JP');

function todayStr() { return D && D.today ? D.today : isoDate(new Date()); }
function isoDate(d) { const z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
function addDays(s, n) { const a = s.split('-'); const d = new Date(+a[0], +a[1] - 1, +a[2] + n); return isoDate(d); }
function dayDiff(s) { if (!s) return null; const a = s.split('-'), b = todayStr().split('-'); return Math.round((new Date(+a[0], +a[1] - 1, +a[2]) - new Date(+b[0], +b[1] - 1, +b[2])) / 86400000); }
function md(s) { if (!s) return ''; const a = s.split('-'); return (+a[1]) + '/' + (+a[2]); }
function ymd(s) { return s ? s.replace(/-/g, '/') : '—'; }
function due(s) {
  const d = dayDiff(s);
  if (d === null) return { cls: '', label: '—', over: false };
  if (d < 0) return { cls: 'red', label: (-d) + '日超過', over: true };
  if (d === 0) return { cls: 'amber', label: '今日', over: false };
  if (d === 1) return { cls: '', label: '明日', over: false };
  if (d === 2) return { cls: '', label: '2日後', over: false };
  return { cls: '', label: md(s), over: false };
}
// 出荷準備の期日の表示：出荷予定日を基準に、今日・明日・2日後・日付・N日超過で示す
// （準備の期日である2日前を過ぎたら黄色、出荷予定日を過ぎたら赤）
function shipDue(plan) {
  const d = dayDiff(plan);
  if (d < 0) return { cls: 'red', label: (-d) + '日超過', over: true };
  if (d === 0) return { cls: 'amber', label: '今日', over: false };
  if (d === 1) return { cls: 'amber', label: '明日', over: false };
  if (d === 2) return { cls: 'amber', label: '2日後', over: false };
  return { cls: '', label: md(plan), over: false };
}
// ネクストアクションの期日の表示（出荷準備は出荷予定日から、label があればそれを使う）
function actDue(a) { if (a.shipPlan) return shipDue(a.shipPlan); return a.label ? { cls: a.cls, label: a.label, over: a.over } : due(a['期日']); }
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
function jpDate(s) { const a = s.split('-'); const d = new Date(+a[0], +a[1] - 1, +a[2]); return (+a[1]) + '月' + (+a[2]) + '日（' + WEEK[d.getDay()] + '）'; }

const ICON = {
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  sales: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 10h6M9 14h6M9 18h4"/></svg>',
  stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
  master: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  insight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/><circle cx="20" cy="8" r="1.2" fill="currentColor"/></svg>',
  input: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  reload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
  logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></svg>'
};

/* ================= 認証 ================= */
/* ログイン用URL（imaien.com 内のユーザーのみ）で署名付きトークンを受け取り、#login= で戻ってくる */
(function takeLoginFromHash() {
  const m = /[#&]login=([\w.-]+)/.exec(location.hash);
  if (m) { token = m[1]; localStorage.setItem('ip_token', token); history.replaceState(null, '', location.pathname + '#/'); }
})();
function tokenInfo(t) {
  try {
    const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b + '==='.slice((b.length + 3) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch (e) { return null; }
}
function tokenValid() { if (DEMO) return true; const p = token && tokenInfo(token); return !!(p && p.x - Date.now() > 60000); }
function showLogin(msg) {
  shell.innerHTML = '<div class="top"><div class="top-row"><div style="display:flex;flex-direction:column;gap:2px"><span class="title">今井園ポータル</span></div></div></div>' +
    '<div class="login"><h1>ログイン</h1><p>@' + esc(CONFIG.DOMAIN) + ' のGoogleアカウントでログインします。<br>次の画面で「ポータルに戻る」を押してください。</p>' +
    '<a class="btn primary" style="min-width:240px" href="' + esc(CONFIG.LOGIN_URL) + '">Googleアカウントでログイン</a>' +
    (msg ? '<p class="err">' + esc(msg) + '</p>' : '') + '</div>';
}
function logout() {
  if (!confirm('ログアウトしますか')) return;
  token = ''; localStorage.removeItem('ip_token'); localStorage.removeItem('ip_data');
  D = null; showLogin();
}

/* ================= API ================= */
async function api(action, payload) {
  if (DEMO) return demoApi(action, payload);
  if (!tokenValid()) { showLogin('ログインの有効期限が切れました。もう一度ログインしてください'); throw new Error('auth'); }
  const r = await fetch(CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ token, action, payload: payload || {} }) });
  const j = await r.json();
  if (!j.ok) {
    if (j.auth) { token = ''; localStorage.removeItem('ip_token'); showLogin(j.error); }
    throw new Error(j.error || 'エラーが発生しました');
  }
  return j.data;
}
function demoApi(action, payload) {
  window.__lastApi = { action, payload };
  if (action !== 'bootstrap') toast('デモ表示のため保存されません');
  return Promise.resolve(JSON.parse(JSON.stringify(window.DEMO_DATA)));
}

let busyEl = null;
function busy(on, text) {
  if (on) { if (!busyEl) { busyEl = document.createElement('div'); busyEl.className = 'busy'; shell.appendChild(busyEl); } busyEl.innerHTML = '<span>' + esc(text || '保存しています…') + '</span>'; }
  else if (busyEl) { busyEl.remove(); busyEl = null; }
}
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; shell.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
async function write(action, payload, okMsg, busyText) {
  busy(true, busyText);
  try { const data = await api(action, payload); ui.lastWrite = data; setData(data); busy(false); if (data && data.warning) alert(data.warning); else if (okMsg) toast(okMsg); return true; }
  catch (e) { busy(false); if (e.message !== 'auth') alert(e.message); return false; }
}

/* ================= データ加工 ================= */
function setData(raw, silent) {
  localStorage.setItem('ip_data', JSON.stringify(raw));
  const d = raw;
  d.cMap = {}; d.customers.forEach((c) => { d.cMap[c['取引先ID']] = c; });
  d.customers.forEach((c) => { c.bill = c['帳合先'] && d.cMap[c['帳合先']] && c['帳合先'] !== c['取引先ID'] ? d.cMap[c['帳合先']] : null; });
  d.suppliers = d.suppliers || []; d.supMap = {}; d.suppliers.forEach((x) => { d.supMap[x['仕入先ID']] = x; });
  d.invoices = d.invoices || []; d.invByOrder = {};
  d.invoices.forEach((x) => { (d.invByOrder[x['受注ID']] = d.invByOrder[x['受注ID']] || []).push(x); });
  Object.keys(d.invByOrder).forEach((k) => d.invByOrder[k].sort((a, b) => num(b['版']) - num(a['版'])));
  d.pMap = {}; d.products.forEach((p) => { d.pMap[p['商品ID']] = p; });
  // 削除済み（取引の記録が残っている商品）は、一覧や選択肢から外し、過去の記録の表示用に pMap にだけ残す
  d.productsAll = d.products; d.products = d.products.filter((p) => !hiddenItem(p));
  d.aMap = {}; d.actions.forEach((a) => { d.aMap[a['参照ID']] = a; });
  const byO = {}; d.lines.forEach((l) => { (byO[l['受注ID']] = byO[l['受注ID']] || []).push(l); });
  const fx = d.eurjpy ? d.eurjpy.rate : 0;
  d.orders.forEach((o) => {
    o.c = d.cMap[o['取引先']] || { '取引先名': '（不明な取引先）', '国': '' };
    o.billTo = o.c.bill || o.c;
    o.inv = (d.invByOrder[o['受注ID']] || [])[0] || null;
    o.lines = byO[o['受注ID']] || [];
    o.total = o.lines.reduce((s, l) => s + num(l['数量']) * num(l['単価']), 0);
    const cur = o['通貨'] || 'JPY';
    const rate = cur === 'JPY' ? 1 : (num(o['為替レート']) || fx);
    o.yen = o.total * rate; o.rate = rate;
    o.exempt = orderExempt(o.c, cur);
    o.tx = taxOf(o.lines, o.exempt, null, d.pMap);
    o.gross = o.tx.gross; o.yenGross = o.gross * rate;
    o.cancel = truthy(o['キャンセル']);
    o.status = o.cancel ? 'cancel' : o['入金日'] ? 'done' : o['請求日'] ? 'unpaid' : o['出荷日'] ? 'uninvoiced' : 'unshipped';
    o.step = { unshipped: 1, uninvoiced: 2, unpaid: 3, done: 4, cancel: 0 }[o.status];
    o.act = d.aMap[o['受注ID']] || null;
    // 出荷準備の期日は出荷予定日の2日前。表示は出荷予定日までの日数にし、出荷が遅れたときだけ超過にする
    if (o.act && /^出荷準備/.test(o.act['作業'] || '') && o['出荷予定日']) o.act.shipPlan = o['出荷予定日'];
    o.no = o['受注番号'] || '';
    const first = o.lines[0];
    o.summary = first ? ((d.pMap[first['商品']] || {})['商品名'] || first['商品']) + ' ' + qtyFmt(first['数量']) + ((d.pMap[first['商品']] || {})['単位'] || '') + (o.lines.length > 1 ? ' ほか' + (o.lines.length - 1) + '件' : '') : '明細なし';
  });
  d.orders.sort((a, b) => (b['受注日'] || '').localeCompare(a['受注日'] || '') || b.no.localeCompare(a.no));
  d.tMap = {}; d.tasks.forEach((t) => { d.tMap[t['タスクID']] = t; });
  d.projects = d.projects || []; d.pjMap = {}; d.projects.forEach((x) => { d.pjMap[x['プロジェクトID']] = x; });
  d.projectLines = d.projectLines || []; d.pjLines = {}; d.projectLines.forEach((l) => { (d.pjLines[l['プロジェクト']] = d.pjLines[l['プロジェクト']] || []).push(l); });
  D = d;
  buildStock(d);
  buildPurchases(d);
  buildExpenses(d);
  buildPriceChanges(d);
  d.materials = d.materials || []; d.boms = d.boms || []; d.matMap = {}; d.materials.forEach((m) => { d.matMap[m['資材ID']] = m; }); d.materialsAll = d.materials; d.materials = d.materials.filter((m) => !hiddenItem(m));
  d.bomBy = {}; d.boms.forEach((b) => { (d.bomBy[b['商品']] = d.bomBy[b['商品']] || []).push(b); });
  d.priceTiers = d.priceTiers || []; d.tiersBy = {}; d.priceTiers.forEach((t) => { (d.tiersBy[t['商品']] = d.tiersBy[t['商品']] || []).push(t); });
  Object.keys(d.tiersBy).forEach((k) => d.tiersBy[k].sort((a, b) => num(a['最小数量']) - num(b['最小数量'])));
  d.buyTiers = d.buyTiers || []; d.buyBy = {}; d.buyTiers.forEach((t) => { (d.buyBy[t['商品']] = d.buyBy[t['商品']] || []).push(t); });
  Object.keys(d.buyBy).forEach((k) => d.buyBy[k].sort((a, b) => num(b['入り目']) - num(a['入り目'])));
  // 仕入実績：発注の明細、入庫、初期在庫、棚卸で増えた記録のどれかがある商品
  d.bought = {};
  d.purchaseLines.forEach((l) => { const po = d.poMap[l['発注ID']]; if (po && !po.cancel) { const t = l['発注日'] || po['発注日'] || ''; if (!d.bought[l['商品']] || t > d.bought[l['商品']]) d.bought[l['商品']] = t || ' '; } });
  (d.movements || []).forEach((m) => { if (m['種別'] === '入庫' || m['種別'] === '初期在庫' || (m['種別'] === '棚卸調整' && num(m['数量']) > 0)) { const t = m['日付'] || ''; if (!d.bought[m['商品']] || t > d.bought[m['商品']]) d.bought[m['商品']] = t || ' '; } });
  buildPriceActs(d);
  if (!silent) render();
}
/* 発注：発注、入荷、支払 */
function buildPurchases(d) {
  d.purchases = d.purchases || []; d.purchaseLines = d.purchaseLines || [];
  const byP = {}; d.purchaseLines.forEach((l) => { (byP[l['発注ID']] = byP[l['発注ID']] || []).push(l); });
  d.poMap = {}; d.poActs = [];
  d.purchases.forEach((x) => {
    x.sup = d.supMap[x['仕入先']] || { '仕入先名': '（不明な仕入先）' };
    x.lines = byP[x['発注ID']] || [];
    x.total = x.lines.reduce((s, l) => s + num(l['数量']) * num(l['単価']), 0);
    x.recv = x.lines.reduce((s, l) => s + num(l['入荷数量'] === '' ? l['数量'] : l['入荷数量']) * num(l['単価']), 0);
    // 消費税：入荷済みは入荷数量、入荷前は発注数量で計算する
    x.tx = taxOf(x.lines, false, x['入荷日'] ? (l) => num(l['入荷数量'] === '' ? l['数量'] : l['入荷数量']) : null, d.pMap);
    x.gross = x.tx.gross;
    x.cancel = truthy(x['キャンセル']);
    x.status = x.cancel ? 'cancel' : x['支払日'] ? 'done' : x['入荷日'] ? 'unpaid' : 'ordered';
    x.step = { ordered: 1, unpaid: 2, done: 3, cancel: 0 }[x.status];
    x.no = x['発注番号'] || '';
    const f = x.lines[0];
    x.summary = f ? ((d.pMap[f['商品']] || {})['商品名'] || f['商品']) + ' ' + qtyFmt(f['数量']) + ((d.pMap[f['商品']] || {})['単位'] || '') + (x.lines.length > 1 ? ' ほか' + (x.lines.length - 1) + '件' : '') : '明細なし';
    const label = x.sup['仕入先名'] + ' ' + x.no;
    x.act = null;
    if (x.status === 'ordered') x.act = { '作業': '入荷確認', '案件名': label, '期日': x['入荷予定日'] || addDays(x['発注日'] || d.today, 7), href: '#/po/' + encodeURIComponent(x['発注ID']) };
    if (x.status === 'unpaid') x.act = { '作業': '支払', '案件名': label, '期日': x['支払期日'] || x['入荷日'], href: '#/po/' + encodeURIComponent(x['発注ID']) };
    if (x.act) d.poActs.push(x.act);
    d.poMap[x['発注ID']] = x;
  });
  d.purchases.sort((a, b) => (b['発注日'] || '').localeCompare(a['発注日'] || '') || b.no.localeCompare(a.no));
}
/** 税込の見込み額：税率ごとに切り捨て */
function poTaxIncl(x, received) {
  const sub = { 8: 0, 10: 0 };
  x.lines.forEach((l) => { const q = received && l['入荷数量'] !== '' ? num(l['入荷数量']) : num(l['数量']); const r = num((D.pMap[l['商品']] || {})['税率']) === 10 ? 10 : 8; sub[r] += q * num(l['単価']); });
  return Math.round(sub[8] + sub[10] + Math.floor(sub[8] * 0.08) + Math.floor(sub[10] * 0.1));
}
/** 税抜の明細から消費税を計算する。税率ごとに合計してから切り捨て（請求書と同じ計算）。免税（輸出）なら消費税は0 */
function taxOf(lines, exempt, qtyOf, pMap) {
  const r = { sub8: 0, sub10: 0, tax8: 0, tax10: 0, exempt: !!exempt }; const pm = pMap || D.pMap;
  lines.forEach((l) => { const q = qtyOf ? qtyOf(l) : num(l['数量']); const amt = q * num(l['単価']); if (num((pm[l['商品']] || {})['税率']) === 10) r.sub10 += amt; else r.sub8 += amt; });
  r.sub = r.sub8 + r.sub10;
  if (!exempt) { r.tax8 = Math.floor(r.sub8 * 0.08); r.tax10 = Math.floor(r.sub10 * 0.1); }
  r.tax = r.tax8 + r.tax10; r.gross = r.sub + r.tax;
  return r;
}
function orderExempt(c, cur) { return !!((c && c['国'] && c['国'] !== 'JP') || cur === 'EUR'); }
/** 明細表の下に出す 小計・消費税・合計の行 */
function taxRows(t, fmt) {
  if (t.exempt) return '<tr><td>小計</td><td></td><td class="r">' + fmt(t.sub) + '</td></tr><tr><td class="note">消費税</td><td></td><td class="r note">輸出のため免税</td></tr><tr class="total"><td>合計</td><td></td><td class="r">' + fmt(t.gross) + '</td></tr>';
  return '<tr><td>小計（税抜）</td><td></td><td class="r">' + fmt(t.sub) + '</td></tr>' +
    (t.sub8 ? '<tr><td class="note">消費税（8%' + (t.sub10 ? '、対象 ' + fmt(t.sub8) : '') + '）</td><td></td><td class="r note">' + fmt(t.tax8) + '</td></tr>' : '') +
    (t.sub10 ? '<tr><td class="note">消費税（10%' + (t.sub8 ? '、対象 ' + fmt(t.sub10) : '') + '）</td><td></td><td class="r note">' + fmt(t.tax10) + '</td></tr>' : '') +
    '<tr class="total"><td>合計（税込）</td><td></td><td class="r">' + fmt(t.gross) + '</td></tr>';
}
function isStockItem(p) { return !!p && !(p['在庫管理'] === false || String(p['在庫管理']).toUpperCase() === 'FALSE'); }
function r3(x) { return Math.round(x * 1000) / 1000; }
function buildStock(d) {
  const S = {};
  const grp = (pid, loc) => { const k = pid + '|' + loc; return S[k] || (S[k] = { pid, loc, qty: 0, safe: 0, lots: {} }); };
  (d.movements || []).forEach((m) => {
    const g = grp(m['商品'], m['拠点']); const q = num(m['数量']); g.qty += q;
    const lk = String(m['ロット'] || ''); const l = g.lots[lk] || (g.lots[lk] = { lot: lk, exp: '', qty: 0, cost: null });
    l.qty += q; if (m['賞味期限']) l.exp = m['賞味期限'];
    if (q > 0 && m['単価'] !== '' && m['単価'] != null && !isNaN(parseFloat(m['単価']))) l.cost = num(m['単価']);
  });
  (d.safety || []).forEach((x) => { grp(x['商品'], x['拠点']).safe = num(x['安全在庫']); });
  d.stock = Object.keys(S).map((k) => {
    const g = S[k]; g.qty = r3(g.qty); g.p = d.pMap[g.pid] || { '商品名': g.pid, '単位': '' };
    g.lotList = Object.keys(g.lots).map((x) => g.lots[x]).map((l) => { l.qty = r3(l.qty); return l; }).filter((l) => l.qty !== 0)
      .sort((a, b) => (a.exp || '9999').localeCompare(b.exp || '9999'));
    g.low = g.safe > 0 && g.qty < g.safe;
    g.std = costOf(g.p); g.sup = d.supMap[g.p['仕入先']] || null;
    // ロットごとに 数量×単価。単価は入荷時の単価、なければ商品マスタの仕入単価。
    // 帳簿でマイナスのロット（在庫不足のまま出荷した分など）があるときは、その分を差し引いて実際の数量に合わせる
    let posQty = 0, raw = 0;
    g.lotList.forEach((l) => { l.src = l.cost != null ? 'lot' : (g.std ? 'std' : 'none'); l.unit = l.cost != null ? l.cost : (g.std || 0); if (l.qty > 0) { posQty += l.qty; raw += l.qty * l.unit; } });
    g.negQty = r3(g.lotList.filter((l) => l.qty < 0).reduce((s, l) => s + l.qty, 0));
    g.rawValue = raw;
    g.value = posQty > 0 && g.qty < posQty ? raw * Math.max(g.qty, 0) / posQty : raw;
    g.unit = g.qty > 0 ? g.value / g.qty : (g.std || 0);
    g.expiring = g.lotList.filter((l) => l.qty > 0 && l.exp && dayDiff(l.exp) <= 90);
    return g;
  });
  d.stock = d.stock.filter((g) => !hiddenItem(g.p));
  d.sMap = {}; d.stock.forEach((g) => { d.sMap[g.pid + '|' + g.loc] = g; });
  d.stockActs = [];
  d.stock.forEach((g) => {
    const label = (g.p['商品名'] || '') + '（' + g.loc + '）';
    if (g.low) d.stockActs.push({ '作業': '発注の検討', '案件名': label, '期日': d.today, href: '#/stock-item/' + encodeURIComponent(g.pid) });
    g.expiring.forEach((l) => { const dd = dayDiff(l.exp); d.stockActs.push({ '作業': '優先販売の検討', '案件名': label + (l.lot ? ' ' + l.lot : ''), '期日': addDays(l.exp, -90), href: '#/stock-item/' + encodeURIComponent(g.pid), label: dd < 0 ? '期限切れ' : '期限まで' + dd + '日', cls: dd <= 30 ? 'red' : 'amber', over: dd <= 30 }); });
  });
}
// 価格の基準数量（例：20g の袋で x 円）。空欄なら 1単位あたり。シートには1単位あたりの価格で保存する
function basisN(p) { const n = num(p && p['基準数量']); return n > 0 ? n : 1; }
function basisLabel(p) { return qtyFmt(basisN(p)) + ((p && p['単位']) || ''); }
function atBasis(p, k) { const v = p[k]; return v === '' || v == null || isNaN(parseFloat(v)) ? '' : Math.round(num(v) * basisN(p) * 10000) / 10000; }
// 数量別の販売単価（ロット価格）。数量が「最小数量」以上のとき、その段の単価を使う
function tiersOf(p) { return (p && D.tiersBy[p['商品ID']]) || []; }
function hasV(v) { return v !== '' && v != null && !isNaN(parseFloat(v)); }
function tierPrice(p, qty, cur) {
  const k = cur === 'EUR' ? '単価（ユーロ）' : '単価（円）';
  let hit = null; tiersOf(p).forEach((t) => { if (hasV(t[k]) && num(qty) >= num(t['最小数量'])) hit = t; });
  const base = cur === 'EUR' ? p['標準単価（ユーロ）'] : p['標準単価（円）'];
  return hit ? { price: num(hit[k]), tier: hit } : { price: hasV(base) ? num(base) : '', tier: null };
}
function tierSummary(p) {
  const u = p['単位'] || '';
  return tiersOf(p).map((t) => qtyFmt(t['最小数量']) + u + '〜 ' + [hasV(t['単価（円）']) ? yenP(num(t['単価（円）']) * basisN(p)) : '', hasV(t['単価（ユーロ）']) ? eur(num(t['単価（ユーロ）']) * basisN(p)) : ''].filter(Boolean).join('・')).join('、');
}
// 販売区分：商品は必ず「卸売」か「小売」のどちらかに分類する（空欄は卸売として扱う）
function saleCat(p) { return (p && p['販売区分']) === '小売' ? '小売' : '卸売'; }
function taxIn(p, v) { return num(v) * (1 + (num(p['税率']) === 10 ? 0.1 : 0.08)); }
function retailLabel(p) {
  const v = atBasis(p, '小売単価（円）'); if (v === '') return '';
  return yenP(v) + ' /' + esc(basisN(p) === 1 ? (p['単位'] || '') : basisLabel(p)) + '（税込 ' + yenP(taxIn(p, v)) + '）';
}
function costOf(p) { const v = p ? p['仕入単価'] : ''; return v === '' || v == null || isNaN(parseFloat(v)) ? null : num(v); }
/* 支払条件：帳合先があれば帳合先の条件。標準は請求日の翌月末払い。「日数指定」は請求日から支払サイト日数後 */
function payOf(c) { const b = (c && c.bill) || c || {}; return String(b['支払条件'] || '') === '日数指定' ? { days: num(b['支払サイト日数']) || 30 } : { eom: true }; }
function payLabel(c) { const t = payOf(c); return t.eom ? '翌月末払い' : '請求日から' + t.days + '日後'; }
function dueFrom(dateStr, c) { const t = payOf(c); if (!dateStr) return ''; if (!t.eom) return addDays(dateStr, t.days); const a = dateStr.split('-'); return isoDate(new Date(+a[0], +a[1] + 1, 0)); }
function payFields(cur, days, prefix) {
  return '<div class="two"><label>支払条件<select ' + prefix + '="支払条件" id="' + (prefix === 'data-f' ? 'cf_pay' : 'nc_pay') + '"><option value=""' + (cur !== '日数指定' ? ' selected' : '') + '>翌月末払い（請求日の翌月末）</option><option value="日数指定"' + (cur === '日数指定' ? ' selected' : '') + '>請求日から日数で決める</option></select></label>' +
    '<label>日数（日数で決める場合）<input ' + prefix + '="支払サイト日数" id="' + (prefix === 'data-f' ? 'cf_days' : 'nc_site') + '" type="number" inputmode="numeric" value="' + esc(days || 30) + '"' + (cur === '日数指定' ? '' : ' disabled') + '></label></div>';
}
function supLabel(x) { return x ? x['仕入先名'] + (x['産地'] ? '（' + x['産地'] + '）' : '') : ''; }
function supName(id) { return supLabel(D && D.supMap[id]); }
function isLow(p) { return !!p && p['利用見込み'] === '低'; }
function boughtOf(p) { return p && D.bought ? D.bought[p['商品ID']] || '' : ''; }
function buyOf(p) { return (p && D.buyBy && D.buyBy[p['商品ID']]) || []; }
/** 入り目の表示：単位が kg で 1 未満なら g で出す（0.1kg → 100g） */
function packSize(n, u) { n = num(n); if (u === 'kg' && n < 1) return qtyFmt(Math.round(n * 1000 * 100) / 100) + 'g'; return qtyFmt(n) + (u || ''); }
function packLabel(t, u) { return packSize(t['入り目'], u) + '袋'; }
const byPName = (a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja');
function pOpt(p, sel, extra) { return '<option value="' + esc(p['商品ID']) + '"' + (p['商品ID'] === sel ? ' selected' : '') + '>' + esc(p['商品名']) + (truthy(p['サンプル']) ? '（サンプル）' : '') + (extra ? esc(extra(p)) : '') + '</option>'; }
function pGroup(label, ps, sel, extra) { return ps.length ? '<optgroup label="' + esc(label) + '">' + ps.map((p) => pOpt(p, sel, extra)).join('') + '</optgroup>' : ''; }
/** 商品を仕入先ごとにまとめた選択肢（first の仕入先を先頭、仕入先が未設定のものは最後） */
function pBySupplier(ps, sel, first, extra) {
  const low = ps.filter((p) => isLow(p) && p['商品ID'] !== sel); ps = ps.filter((p) => low.indexOf(p) < 0);
  const g = {}; ps.forEach((p) => { const k = p['仕入先'] && D.supMap[p['仕入先']] ? p['仕入先'] : ''; (g[k] = g[k] || []).push(p); });
  const ks = Object.keys(g).sort((a, b) => (first && a === first ? -1 : first && b === first ? 1 : !a ? 1 : !b ? -1 : supName(a).localeCompare(supName(b), 'ja')));
  return ks.map((k) => pGroup(k ? supName(k) : '仕入先が未設定', g[k].sort(byPName), sel, extra)).join('') + pGroup('利用見込みが低い商品', low.sort(byPName), sel, (p) => (supName(p['仕入先']) ? '（' + supName(p['仕入先']) + '）' : '') + (extra ? extra(p) : ''));
}
function unitOf(pid) { return (D.pMap[pid] || {})['単位'] || ''; }
function custLabel(c) { return (c['取引先名'] || '') + (c['国'] && c['国'] !== 'JP' ? '（' + countryName(c['国']).replace(/（.*）$/, '') + '）' : ''); }
function phaseOf(c) { if (c['フェーズ']) return String(c['フェーズ']); const m = /フェーズ: ([^、\n]+)/.exec(c['メモ'] || ''); return m ? m[1].trim() : ''; }
/* 会計年度は2月から翌1月 */
const FY_START_MONTH = 2;
function fyStart() { const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7); return (m >= FY_START_MONTH ? y : y - 1) + '-' + String(FY_START_MONTH).padStart(2, '0'); }
function fyLabel() { const y = +fyStart().slice(0, 4); return y + '年度（' + y + '年2月〜' + (y + 1) + '年1月）'; }
function salesByMonth() { const r = {}; D.orders.forEach((o) => { if (!o.cancel && o['請求日']) { const k = o['請求日'].slice(0, 7); r[k] = (r[k] || 0) + o.yen; } }); return r; }
function monthsBack(n) { const t = todayStr(); let y = +t.slice(0, 4), m = +t.slice(5, 7); const out = []; for (let i = 0; i < n; i++) { out.unshift(y + '-' + String(m).padStart(2, '0')); m--; if (!m) { m = 12; y--; } } return out; }

/* ================= ルーティング ================= */
function route() { const h = (location.hash || '#/').slice(1); const [path, q] = h.split('?'); const parts = path.split('/').filter(Boolean); return { parts, q: new URLSearchParams(q || '') }; }
function go(h) { if (location.hash === h) render(); else location.hash = h; }
/* PC用の表：列の見出しを押すと並べ替え */
function sortRows(t, cols, rows) {
  const st = ui.sort[t]; const col = cols.find((c) => c.k === st.k);
  if (!col) return rows;
  const v = col.sort || col.val;
  return rows.slice().sort((a, b) => { const x = v(a), y = v(b); const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x == null ? '' : x).localeCompare(String(y == null ? '' : y), 'ja'); return r * st.dir; });
}
function tableHtml(t, cols, rows, href) {
  const st = ui.sort[t];
  const head = '<tr>' + cols.map((c) => '<th class="' + (c.r ? 'r' : '') + (st.k === c.k ? ' on' : '') + '" data-act="sort" data-t="' + t + '" data-k="' + c.k + '">' + esc(c.label) + (st.k === c.k ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr>';
  const body = sortRows(t, cols, rows).map((r) => '<tr data-act="open" data-href="' + href(r) + '"' + (r._dim ? ' class="dim"' : '') + '>' + cols.map((c) => '<td class="' + (c.r ? 'r' : '') + '">' + (c.html ? c.html(r) : esc(c.val(r))) + '</td>').join('') + '</tr>').join('');
  return '<div class="card tbl-wrap"><table class="tbl"><thead>' + head + '</thead><tbody>' + (body || '<tr><td colspan="' + cols.length + '" class="empty">該当するものはありません</td></tr>') + '</tbody></table></div>';
}
window.addEventListener('hashchange', () => { ui.edit = false; render(); const m = document.querySelector('main.view'); if (m) m.scrollTop = 0; });

function tabOf(p) {
  const k = p[0] || '';
  if (/^(order|orders|new-order|po|new-po)$/.test(k)) return 'orders';
  if (/^(sales|customer|customer-edit|project|project-edit)$/.test(k)) return 'sales';
  if (/^(stock|stock-item|stock-op|stocktake|stock-value)$/.test(k)) return 'stock';
  if (/^(masters|archive|products|product-edit|suppliers|supplier-edit|materials|material-edit|prices|price|price-edit)$/.test(k)) return 'master';
  if (/^(input|task|task-edit|expenses|expense)$/.test(k)) return 'input';
  if (k === 'insight') return 'insight';
  return 'dash';
}
function nav(active) {
  const t = [['dash', '#/', 'ダッシュボード'], ['sales', '#/sales', '営業'], ['orders', '#/orders', '受発注'], ['stock', '#/stock', '在庫'], ['insight', '#/insight', 'インサイト'], ['master', '#/masters', 'マスタ'], ['input', '#/input', '入力']];
  return '<nav class="tabs"><div class="brand">今井園ポータル</div>' + t.map((x) => '<a href="' + x[1] + '" class="' + (x[0] === active ? 'on' : '') + (x[0] === 'insight' ? ' pc-only' : '') + '">' + ICON[x[0]] + (x[0] === 'dash' ? '<span class="lg">' + x[2] + '</span><span class="sm">ホーム</span>' : '<span>' + x[2] + '</span>') + '</a>').join('') + '</nav>';
}
function top(title, opt) {
  opt = opt || {};
  const left = opt.back ? '<button class="back" data-act="back">‹ 戻る</button><span class="title">' + esc(title) + '</span>'
    : (opt.sub ? '<span class="sub">' + esc(opt.sub) + '</span>' : '') + '<span class="title">' + esc(title) + '</span>';
  const right = opt.back ? '' : '<div class="top-actions"><button class="icon-btn" data-act="reload" title="最新にする">' + ICON.reload + '</button>' + (opt.logout ? '<button class="icon-btn" data-act="logout" title="ログアウト">' + ICON.logout + '</button>' : '') + '</div>';
  return '<header class="top"><div class="top-row"><div style="display:flex;flex-direction:column;gap:2px;min-width:0">' + left + '</div>' + right + '</div>' + (opt.extra || '') + '</header>';
}

function render() {
  if (!D) return;
  ui.dirty = false;
  const r = route(); const p = r.parts;
  let html;
  switch (p[0]) {
    case 'orders': html = viewOrders(); break;
    case 'order': html = viewOrder(decodeURIComponent(p[1] || '')); break;
    case 'po': html = viewPO(decodeURIComponent(p[1] || '')); break;
    case 'new-po': html = viewPOForm(r.q); break;
    case 'new-order': html = viewOrderForm(r.q.get('c') || ''); break;
    case 'sales': html = viewSales(); break;
    case 'customer': html = viewCustomer(decodeURIComponent(p[1] || '')); break;
    case 'customer-edit': html = viewCustomerForm(decodeURIComponent(p[1] || 'new'), r.q.get('phase') || '', r.q.get('kind') || ''); break;
    case 'project': html = viewProject(decodeURIComponent(p[1] || '')); break;
    case 'project-edit': html = viewProjectForm(decodeURIComponent(p[1] || 'new')); break;
    case 'stock': html = viewStock(); break;
    case 'stock-item': html = viewStockItem(decodeURIComponent(p[1] || '')); break;
    case 'stock-op': html = viewStockOp(p[1] || 'in', r.q); break;
    case 'stock-value': html = viewStockValue(); break;
    case 'cash': html = viewCash(r.q); break;
    case 'insight': html = viewInsight(); break;
    case 'stocktake': html = viewStocktake(r.q.get('l') || CONFIG.LOCATIONS[0]); break;
    case 'masters': html = viewMasters(); break;
    case 'archive': html = viewArchive(); break;
    case 'products': html = viewProducts(); break;
    case 'product-edit': html = viewProductForm(decodeURIComponent(p[1] || 'new')); break;
    case 'suppliers': html = viewSuppliers(); break;
    case 'materials': html = viewMaterials(); break;
    case 'material-edit': html = viewMaterialForm(decodeURIComponent(p[1] || 'new')); break;
    case 'supplier-edit': html = viewSupplierForm(decodeURIComponent(p[1] || 'new')); break;
    case 'input': html = viewInput(); break;
    case 'expenses': html = viewExpenses(r.q); break;
    case 'expense': html = viewExpenseForm(decodeURIComponent(p[1] || 'new')); break;
    case 'prices': html = viewPrices(); break;
    case 'price': html = viewPrice(decodeURIComponent(p[1] || '')); break;
    case 'price-edit': html = viewPriceForm(decodeURIComponent(p[1] || 'new'), r.q); break;
    case 'task': html = viewTask(decodeURIComponent(p[1] || '')); break;
    case 'task-edit': html = viewTaskForm(); break;
    default: html = viewDash();
  }
  shell.innerHTML = html + nav(tabOf(p));
  if (p[0] === 'new-order') initOrderForm();
  if (p[0] === 'new-po') updPOForm();
  if (p[0] === 'product-edit') updBom();
  if (p[0] === 'project-edit') updPjForm();
  if (p[0] === 'stock-op') updStockOp();
  if (p[0] === 'expense') updExpForm();
  if (p[0] === 'price-edit') updPriceForm('init');
}

/* ================= ダッシュボード ================= */
function isOverseas(o) { return (o.c['国'] && o.c['国'] !== 'JP') || o['通貨'] === 'EUR'; }
function salesSplit() { const r = {}; D.orders.forEach((o) => { if (!o.cancel && o['請求日']) { const k = o['請求日'].slice(0, 7); const x = r[k] || (r[k] = { jp: 0, os: 0 }); if (isOverseas(o)) x.os += o.yen; else x.jp += o.yen; } }); return r; }
/** 未請求の受注（キャンセル以外）を、請求する見込みの月に分ける。出荷日、なければ出荷予定日、なければ受注日の月。今月より前の月のものは今月に入れる。金額は税抜の円 */
function pendingSales() {
  const cur = todayStr().slice(0, 7); const r = {};
  D.orders.forEach((o) => { if (o.cancel || o['請求日']) return; let k = String(o['出荷日'] || o['出荷予定日'] || o['受注日'] || todayStr()).slice(0, 7); if (k < cur) k = cur; const x = r[k] || (r[k] = { amt: 0, n: 0 }); x.amt += o.yen; x.n++; });
  return r;
}
function shiftMonth(k, n) { let y = +k.slice(0, 4), m = +k.slice(5, 7) + n; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + String(m).padStart(2, '0'); }
function pctLabel(cur, prev, label) { if (!prev) return '前年のデータはありません'; const p = Math.round((cur / prev - 1) * 100); return label + ' <span class="' + (p >= 0 ? 'up' : 'down') + '">' + (p >= 0 ? '+' : '') + p + '%</span>'; }
/** 産地から直接お客さまへ送る受注（在庫から減らさない）。発注の入荷先にも使い、その場合は在庫に入れない */
const DIRECT = '産地直送';
function shipFromOpts(sel) { return CONFIG.LOCATIONS.concat([DIRECT]).map((l) => '<option value="' + esc(l) + '"' + (l === sel ? ' selected' : '') + '>' + esc(l === DIRECT ? '産地直送（在庫から減らさない）' : l) + '</option>').join(''); }
function recvToOpts(sel) { return CONFIG.LOCATIONS.concat([DIRECT]).map((l) => '<option value="' + esc(l) + '"' + (l === sel ? ' selected' : '') + '>' + esc(l === DIRECT ? '産地直送（在庫に入れない）' : l) + '</option>').join(''); }
/** 品目の出荷元：品目に出荷元があればそれ、なければ受注の出荷元。over（{明細ID: 出荷元}）で画面の入力を優先する */
function lineFrom(o, l, def, over) { const v = over && over[l['明細ID']] != null ? over[l['明細ID']] : l['出荷元']; return v || def || o['出荷元']; }
/** 在庫から減らす量（商品×出荷元）。産地直送の品目は入れない */
function shipNeed(o, def, over) {
  const need = {};
  o.lines.forEach((l) => { const loc = lineFrom(o, l, def, over); if (loc === DIRECT || !isStockItem(D.pMap[l['商品']])) return; const k = l['商品'] + '|' + loc; need[k] = (need[k] || 0) + num(l['数量']); });
  return need;
}
function shortageOf(o, def, over) {
  const need = shipNeed(o, def, over);
  return Object.keys(need).filter((k) => { const g = D.sMap[k]; return (g ? g.qty : 0) < need[k]; }).map((k) => k.split('|')[0]);
}
/** 受注の出荷元の表示：品目ごとに違えば「学大＋産地直送」のようにまとめる */
function fromLabel(o) { const ls = [...new Set(o.lines.map((l) => lineFrom(o, l)))]; return ls.length ? ls.join('＋') : (o['出荷元'] || ''); }
function hasLineShip(o) { return o.lines.some((l) => (l['出荷元'] && l['出荷元'] !== o['出荷元']) || l['追跡番号']); }
function trackingsOf(o) { const t = []; if (o['追跡番号']) t.push(o['追跡番号']); o.lines.forEach((l) => { if (l['追跡番号'] && t.indexOf(l['追跡番号']) < 0) t.push(l['追跡番号']); }); return t; }
/* ---------- その月に入ってくるお金と出ていくお金 ---------- */
function eomOf(k) { const a = k.split('-'); return isoDate(new Date(+a[0], +a[1], 0)); }
/** k（YYYY-MM）の入金と出金。済は実際の日付、予定は期日で数える。金額は円・税込 */
function cashOf(k) {
  const inM = (s) => !!s && String(s).slice(0, 7) === k;
  // 今月を見るときは、前の月までに期日が来たのにまだ済んでいないものも予定に入れる（期日超過の印つき）
  const isCur = k === todayStr().slice(0, 7);
  const planM = (s) => inM(s) || (isCur && !!s && String(s).slice(0, 7) < k);
  const r = { inDone: [], inPlan: [], outDone: [], outPlan: [] };
  D.orders.forEach((o) => {
    if (o.cancel) return;
    const label = o.no + '　' + (o.c ? custLabel(o.c) : '');
    if (o['入金日']) { if (inM(o['入金日'])) r.inDone.push({ d: o['入金日'], label, amt: hasV(o['入金額']) ? num(o['入金額']) * (o.rate || 1) : o.yenGross, href: '#/order/' + encodeURIComponent(o['受注ID']) }); }
    else if (o['請求日'] && planM(o['支払期日'])) r.inPlan.push({ d: o['支払期日'], label, amt: o.yenGross, href: '#/order/' + encodeURIComponent(o['受注ID']), over: dayDiff(o['支払期日']) < 0 });
  });
  D.purchases.forEach((x) => {
    if (x.cancel) return;
    const label = x.no + '　' + (x.sup['仕入先名'] || ''); const href = '#/po/' + encodeURIComponent(x['発注ID']);
    if (x['支払日']) { if (inM(x['支払日'])) r.outDone.push({ d: x['支払日'], label, amt: hasV(x['支払額']) ? num(x['支払額']) : poTaxIncl(x, true), href, kind: '仕入' }); return; }
    // 期日がまだない発注は、入荷予定日の翌月末を支払の見込みにする
    const due = x['支払期日'] || (x['入荷予定日'] ? eomOf(shiftMonth(x['入荷予定日'].slice(0, 7), 1)) : '');
    if (planM(due)) r.outPlan.push({ d: due, label: label + (x['支払期日'] ? '' : '（支払期日は見込み）'), amt: poTaxIncl(x, !!x['入荷日']), href, kind: '仕入', over: dayDiff(due) < 0 });
  });
  D.expenses.forEach((x) => {
    const label = (x['支払先'] || '経費') + (x['勘定科目'] ? '（' + x['勘定科目'] + '）' : ''); const href = '#/expense/' + encodeURIComponent(x['経費ID']);
    if (x['支払方法'] === '個人立替') {
      if (x['精算日']) { if (inM(x['精算日'])) r.outDone.push({ d: x['精算日'], label: label + '・立替の精算', amt: x.amount, href, kind: '経費' }); }
      else if (x['日付'] && planM(eomOf(x['日付'].slice(0, 7)))) r.outPlan.push({ d: eomOf(x['日付'].slice(0, 7)), label: label + '・立替の精算', amt: x.amount, href, kind: '経費', over: dayDiff(eomOf(x['日付'].slice(0, 7))) < 0 });
    } else if (inM(x['日付'])) r.outDone.push({ d: x['日付'], label: label + (x['支払方法'] ? '・' + x['支払方法'] + '　' : ''), amt: x.amount, href, kind: '経費' });
  });
  const sum = (a) => a.reduce((t, x) => t + x.amt, 0);
  r.inDoneSum = sum(r.inDone); r.inPlanSum = sum(r.inPlan); r.outDoneSum = sum(r.outDone); r.outPlanSum = sum(r.outPlan);
  r.inSum = r.inDoneSum + r.inPlanSum; r.outSum = r.outDoneSum + r.outPlanSum; r.net = r.inSum - r.outSum;
  return r;
}
/** 受注の売上と粗利（税抜の円）。粗利は商品マスタの仕入単価で計算し、仕入単価がない明細は noCost に分けて粗利に含めない */
function marginOf(orders) {
  const r = { rev: 0, known: 0, cost: 0, noCost: 0, missing: {} };
  orders.forEach((o) => insLines(o).forEach((l) => {
    r.rev += l.rev;
    if (l.cost != null) { r.known += l.rev; r.cost += l.cost; }
    else { r.noCost += l.rev; const m = r.missing[l.pid] || (r.missing[l.pid] = { pid: l.pid, p: l.p, rev: 0 }); m.rev += l.rev; }
  }));
  r.profit = r.known - r.cost; r.missList = Object.keys(r.missing).map((k) => r.missing[k]).sort((a, b) => b.rev - a.rev);
  return r;
}
function signedYen(v) { return (v < 0 ? '−' : '') + yen(Math.abs(v)); }
/** 売上のうちの粗利と原価の内訳の棒と、仕入単価がない商品の注意（g は marginOf の結果） */
function marginBox(title, g) {
  const signed = signedYen;
  // 赤字の月や値引きの行がある月は、割合の棒では正しく表せないため金額だけを出す
  const parts = [['', '粗利', g.profit], ['cost', '原価', g.cost]].concat(g.missList.length ? [['none', '仕入単価なし', g.noCost]] : []);
  const barOk = g.rev > 0 && parts.every((x) => x[2] >= 0);
  const bar = barOk ? '<div class="mbar">' + parts.map((x) => '<i class="' + x[0] + '" style="width:' + (x[2] / g.rev * 100).toFixed(2) + '%"></i>').join('') + '</div>' : '';
  const legend = '<div class="legend mlegend">' + parts.map((x) => '<span><i class="sw ' + (x[0] || 'profit') + '"></i>' + x[1] + ' ' + signed(x[2]) + (barOk && !g.missList.length ? '（' + pctTxt(x[2], g.rev) + '）' : '') + '</span>').join('') + '</div>';
  const warn = g.missList.length ? '<div class="warnbox">仕入単価が登録されていない商品の売上 ' + signed(g.noCost) + ' は、粗利にも粗利率にも含めていません。商品マスタで仕入単価を入れると計算に入ります。<br>' + g.missList.map((m) => '<a href="#/product-edit/' + encodeURIComponent(m.pid) + '">' + esc(m.p['商品名'] || m.pid) + '</a>（' + signed(m.rev) + '）').join('、') + '</div>' : '';
  return '<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><b style="font-size:14px">' + title + '</b>' + bar + legend + '</section>' + warn;
}
/** 月別ページの「売上のうちの粗利」：内訳と、受注ごとの粗利 */
function cashMargin(sold, g) {
  if (!sold.length) return '';
  const signed = signedYen;
  const rows = sold.map((o) => { const x = marginOf([o]); const none = !x.known;
    return '<a class="row" href="#/order/' + encodeURIComponent(o['受注ID']) + '"><span class="t" style="flex:none;width:44px">' + md(o['請求日']) + '</span><span class="c">' + esc(o.no + '　' + custLabel(o.c)) + '<span class="note" style="display:block;white-space:normal">売上 ' + signed(o.yen) + (x.missList.length && !none ? '（うち仕入単価なし ' + signed(x.noCost) + '）' : '') + '</span></span>' +
      (none ? '<span class="note" style="flex:none">' + (x.missList.length ? '仕入単価なし' : '—') + '</span>' : '<span style="flex:none;text-align:right"><b' + (x.profit < 0 ? ' style="color:var(--red)"' : '') + '>' + signed(x.profit) + '</b><span class="note" style="display:block">' + pctTxt(x.profit, x.known) + '</span></span>') + '</a>'; }).join('');
  return marginBox('この月の売上のうちの粗利', g) +
    '<details class="lowbox"><summary>受注ごとの粗利を見る（この月に請求した' + sold.length + '件）</summary><div class="card list">' + rows + '</div></details>';
}
function viewCash(q) {
  const k = /^\d{4}-\d{2}$/.test(q.get('m') || '') ? q.get('m') : todayStr().slice(0, 7);
  const r = cashOf(k); const ml = (x) => x.slice(0, 4) + '年' + (+x.slice(5)) + '月';
  const rows = (a, empty) => a.length ? a.slice().sort((x, y) => (x.d || '').localeCompare(y.d || '')).map((x) => '<a class="row" href="' + x.href + '"><span class="t" style="flex:none;width:44px">' + md(x.d) + '</span><span class="c">' + esc(x.label) + (x.kind ? '<span class="tag">' + x.kind + '</span>' : '') + (x.over ? '<span class="tag" style="background:var(--red-bg);color:var(--red)">期日超過</span>' : '') + '</span><b style="flex:none">' + yen(x.amt) + '</b></a>').join('') : '<div class="empty">' + empty + '</div>';
  const sec = (title, a, total, empty) => '<div class="h2row"><p class="sec-title">' + title + '（' + a.length + '件）</p><b>' + yen(total) + '</b></div><div class="card list">' + rows(a, empty) + '</div>';
  // この月に受注したもの（受注日の月）と、この月の売上（請求日の月）。どちらも税抜
  const inK = (s) => !!s && String(s).slice(0, 7) === k;
  const got = D.orders.filter((o) => !o.cancel && inK(o['受注日'])).sort((a, b) => (a['受注日'] || '').localeCompare(b['受注日'] || '') || a.no.localeCompare(b.no));
  const gotSum = got.reduce((t, o) => t + o.yen, 0);
  const sold = D.orders.filter((o) => !o.cancel && inK(o['請求日'])).sort((a, b) => a['請求日'].localeCompare(b['請求日']) || a.no.localeCompare(b.no));
  const sales = sold.reduce((t, o) => t + o.yen, 0);
  const g = marginOf(sold); const gSub = g.missList.length ? '<small>仕入単価がわかる売上 ' + yen(g.known) + ' の分</small>' : '';
  const stColor = { unshipped: '', uninvoiced: 'amber', unpaid: 'amber', done: 'green' };
  const gotRows = got.length ? got.map((o) => '<a class="row" href="#/order/' + encodeURIComponent(o['受注ID']) + '"><span class="t" style="flex:none;width:44px">' + md(o['受注日']) + '</span><span class="c">' + esc(o.no + '　' + custLabel(o.c)) + '<span class="note" style="display:block">' + esc(o.summary) + '</span></span><span class="pill nw ' + (stColor[o.status] || '') + '" style="flex:none">' + STATUS_LABEL[o.status] + '</span><b style="flex:none">' + yen(o.yen) + '</b></a>').join('') : '<div class="empty">この月に受注したものはありません</div>';
  return top(ml(k) + 'の入金と出金', { back: true }) + '<main class="view wide" style="gap:12px">' +
    '<div class="btns"><a class="btn ghost" href="#/cash?m=' + shiftMonth(k, -1) + '">‹ ' + (+shiftMonth(k, -1).slice(5)) + '月</a><a class="btn ghost" href="#/cash?m=' + shiftMonth(k, 1) + '">' + (+shiftMonth(k, 1).slice(5)) + '月 ›</a></div>' +
    '<section class="kpis four"><div class="kpi"><span>この月の受注</span><b>' + yen(gotSum) + '</b></div><div class="kpi"><span>この月の売上（請求ベース）</span><b>' + yen(sales) + '</b></div>' +
    '<div class="kpi"><span>売上のうちの粗利</span><b' + (g.profit < 0 ? ' style="color:var(--red)"' : '') + '>' + (g.known ? (g.profit < 0 ? '−' : '') + yen(Math.abs(g.profit)) : '—') + '</b>' + gSub + '</div>' +
    '<div class="kpi"><span>粗利率</span><b>' + pctTxt(g.profit, g.known) + '</b>' + gSub + '</div></section>' + cashMargin(sold, g) +
    '<div class="h2row"><p class="sec-title">この月に受注したもの（' + got.length + '件）</p><b>' + yen(gotSum) + '</b></div><div class="card list">' + gotRows + '</div>' +
    '<div class="note">受注と売上の金額は円・税抜です。受注は受注日の月、売上は請求日の月で数えます（キャンセルは除きます）。ユーロの受注は受注の為替レートで円にしています。粗利は、売上から、商品マスタの今の仕入単価に数量を掛けた原価を引いた金額です。送料や経費は引いていません。過去の月も今の仕入単価で計算するため、当時の仕入単価が違う場合は実際の粗利とずれます。</div>' +
    '<section class="kpis"><div class="kpi"><span>入ってくるお金</span><b>' + yen(r.inSum) + '</b></div><div class="kpi"><span>出ていくお金</span><b>' + yen(r.outSum) + '</b></div><div class="kpi"><span>差し引き</span><b style="color:' + (r.net < 0 ? 'var(--red)' : 'var(--green-d)') + '">' + (r.net < 0 ? '−' : '') + yen(Math.abs(r.net)) + '</b></div></section>' +
    '<div class="note">金額は円・税込です。「済」は入金日・支払日・精算日、「予定」は支払期日で数えます。ユーロの受注は受注の為替レート（なければ最新のレート）で円にしています。今月を見ているときは、前の月までに期日が来たのにまだ入金や支払がないものも「予定」に入れ、「期日超過」の印を付けています。</div>' +
    sec('入金済み', r.inDone, r.inDoneSum, 'この月の入金はありません') + sec('入金予定（支払期日がこの月）', r.inPlan, r.inPlanSum, '入金予定はありません') +
    sec('支払済み（仕入・経費）', r.outDone, r.outDoneSum, 'この月の支払はありません') + sec('支払予定（仕入の支払期日、立替の精算）', r.outPlan, r.outPlanSum, '支払予定はありません') +
    '<div class="note">経費は、法人カードや現金なども経費の日付の月に出ていくお金として数えます（カードの引き落とし月とはずれることがあります）。個人立替は精算した月に数え、未精算のものはその月の末日を予定にしています。発注で支払期日がまだないものは、入荷予定日の翌月末を見込みにしています。</div></main>';
}
/* ===================== インサイト（取引先、商品、在庫、お金） ===================== */
const INS_TABS = [['cust', '取引先'], ['prod', '商品'], ['stock', '在庫'], ['cash', 'お金']];
const INS_PERIODS = [['fy', '今年度'], ['3m', '直近3か月'], ['12m', '直近12か月']];
const INS_REGIONS = [['all', 'すべて'], ['jp', '国内'], ['os', '海外']];
function insStart() { const cur = todayStr().slice(0, 7); const p = ui.insPeriod || 'fy'; return (p === '3m' ? shiftMonth(cur, -2) : p === '12m' ? shiftMonth(cur, -11) : fyStart()) + '-01'; }
function insPeriodLabel() { return (INS_PERIODS.find((x) => x[0] === (ui.insPeriod || 'fy')) || INS_PERIODS[0])[1]; }
function insRegionOk(o) { const r = ui.insRegion || 'all'; return r === 'all' || (r === 'os') === isOverseas(o); }
/** 期間内に請求した受注（キャンセル以外、地域の絞り込みつき） */
function insOrders() { const s = insStart(), t = todayStr(); return D.orders.filter((o) => !o.cancel && o['請求日'] && o['請求日'] >= s && o['請求日'] <= t && insRegionOk(o)); }
/** 明細ごとの売上（税抜の円）と原価（商品マスタの仕入単価。未設定なら null） */
function insLines(o) { const rate = o.rate || 1; return o.lines.map((l) => { const p = D.pMap[l['商品']] || {}; const c = costOf(p); const q = num(l['数量']); return { pid: l['商品'], p, qty: q, rev: q * num(l['単価']) * rate, cost: c == null ? null : q * c }; }); }
function pctTxt(a, b) { return b ? Math.round(a / b * 1000) / 10 + '%' : '—'; }
function insKpi(label, value, sub, cls) { return '<div class="kpi kpi-l' + (cls ? ' ' + cls : '') + '"><span>' + label + '</span><b>' + value + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
function insChips(key, list, cur) { return '<div class="chips">' + list.map((c) => '<button class="chip' + (c[0] === cur ? ' on' : '') + '" data-act="inschip" data-k="' + key + '" data-v="' + c[0] + '">' + c[1] + (c[2] != null ? ' ' + c[2] : '') + '</button>').join('') + '</div>'; }
function insBar(share, cls) { return '<span class="ibar"><i class="' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, share * 100)).toFixed(1) + '%"></i></span>'; }
function insSeg() { const t = ui.insTab || 'cust'; return '<div class="seg">' + INS_TABS.map((x) => '<button class="' + (x[0] === t ? 'on' : '') + '" data-act="instab" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>'; }

function viewInsight() {
  const t = ui.insTab || 'cust';
  const filt = t === 'stock' ? '<div class="toolbar ins-filter"><span class="note ins-fnote">在庫は今の数量、出荷は直近90日の記録で計算しています（期間と地域の絞り込みはありません）</span></div>' : '<div class="toolbar ins-filter">' + insChips('insPeriod', INS_PERIODS, ui.insPeriod || 'fy') + insChips('insRegion', INS_REGIONS, ui.insRegion || 'all') + '</div>';
  const body = t === 'prod' ? insProducts() : t === 'stock' ? insStock() : t === 'cash' ? insCash() : insCustomers();
  return top('インサイト', { extra: insSeg() }) + '<main class="view wide insight" style="gap:14px">' + filt + body + '</main>';
}

/* ---------- 取引先 ---------- */
const INS_ST = { ok: ['順調', ''], follow: ['要フォロー', 'amber'], risk: ['離脱の恐れ', 'red'], once: ['注文1回のみ', 'gray'] };
function insCustomerStats() {
  const s = insStart(); const period = insOrders(); const by = {};
  const row = (cid) => by[cid] || (by[cid] = { cid, c: D.cMap[cid] || { '取引先名': cid }, rev: 0, rk: 0, cost: 0, n: 0, dates: [] });
  D.orders.forEach((o) => { if (o.cancel || !insRegionOk(o)) return; const r = row(o['取引先']); if (o['受注日']) r.dates.push(o['受注日']); });
  period.forEach((o) => { const r = row(o['取引先']); r.n++; insLines(o).forEach((l) => { r.rev += l.rev; if (l.cost != null) { r.rk += l.rev; r.cost += l.cost; } }); });
  return Object.keys(by).map((k) => by[k]).filter((r) => r.dates.length).map((r) => {
    const ds = [...new Set(r.dates)].sort(); r.first = ds[0]; r.last = ds[ds.length - 1]; r.since = -dayDiff(r.last); r.orders = ds.length;
    const gaps = []; for (let i = 1; i < ds.length; i++) gaps.push(Math.round((new Date(ds[i]) - new Date(ds[i - 1])) / 864e5));
    gaps.sort((a, b) => a - b); r.gap = gaps.length ? Math.max(7, gaps[Math.floor(gaps.length / 2)]) : null;
    r.st = !r.gap ? 'once' : r.since <= r.gap * 1.5 ? 'ok' : r.since <= r.gap * 3 ? 'follow' : 'risk';
    r.isNew = r.first >= s; return r;
  });
}
function insCustomers() {
  const all = insCustomerStats(); const total = all.reduce((x, r) => x + r.rev, 0);
  const active = all.filter((r) => r.rev > 0).sort((a, b) => b.rev - a.rev);
  const top5 = active.slice(0, 5).reduce((x, r) => x + r.rev, 0);
  const cnt = (k) => all.filter((r) => r.st === k).length;
  const kpis = '<section class="kpis four">' + insKpi('売上（' + insPeriodLabel() + '、税抜）', man(total), '請求日で数えています') + insKpi('注文のあった取引先', active.length + '社', '新しい取引先 ' + all.filter((r) => r.isNew).length + '社') +
    insKpi('上位5社の売上の割合', pctTxt(top5, total), active.length ? '1位 ' + esc(active[0].c['取引先名']) + '（' + pctTxt(active[0].rev, total) + '）' : '') + insKpi('フォローが必要な取引先', (cnt('follow') + cnt('risk')) + '社', '要フォロー ' + cnt('follow') + '・離脱の恐れ ' + cnt('risk'), cnt('risk') ? 'warn-red' : '') + '</section>';
  const conc = '<section class="card pad"><div class="h2row"><h2>売上の集中度</h2><span class="note">取引先ごとの売上の割合</span></div><div class="ibars">' +
    active.slice(0, 8).map((r) => '<a class="ibrow" href="#/customer/' + encodeURIComponent(r.cid) + '"><span class="ibl">' + esc(custLabel(r.c)) + '</span>' + insBar(total ? r.rev / total : 0) + '<span class="ibv"><span>' + man(r.rev) + '</span><span>' + pctTxt(r.rev, total) + '</span></span></a>').join('') +
    (active.length > 8 ? '<div class="ibrow"><span class="ibl muted">その他 ' + (active.length - 8) + '社</span>' + insBar(total ? active.slice(8).reduce((x, r) => x + r.rev, 0) / total : 0, 'gray') + '<span class="ibv"><span>' + man(active.slice(8).reduce((x, r) => x + r.rev, 0)) + '</span><span>' + pctTxt(active.slice(8).reduce((x, r) => x + r.rev, 0), total) + '</span></span></div>' : '') +
    (active.length ? '' : '<div class="empty">この期間の売上はありません</div>') + '</div></section>';
  const f = ui.insCustSt || 'all';
  const list = all.filter((r) => f === 'all' || r.st === f).sort((a, b) => f === 'all' ? b.rev - a.rev || a.since - b.since : b.since - a.since);
  const chips = insChips('insCustSt', [['all', 'すべて', all.length], ['risk', '離脱の恐れ', cnt('risk')], ['follow', '要フォロー', cnt('follow')], ['ok', '順調', cnt('ok')], ['once', '注文1回のみ', cnt('once')]], f);
  const rows = list.map((r) => '<tr data-act="open" data-href="#/customer/' + encodeURIComponent(r.cid) + '"><td>' + esc(custLabel(r.c)) + '</td><td><span class="pill ' + INS_ST[r.st][1] + '">' + INS_ST[r.st][0] + '</span></td><td class="r">' + (r.rev ? man(r.rev) : '—') + '</td><td class="r">' + (r.rk ? pctTxt(r.rk - r.cost, r.rk) : '—') + '</td><td class="r">' + r.n + '</td><td class="r">' + md(r.last) + '（' + r.since + '日前）</td><td class="r">' + (r.gap ? '約' + r.gap + '日' : '—') + '</td></tr>').join('');
  const table = '<section class="card"><div class="pad h2row"><h2>取引先ごとの状態</h2><span class="note">いつもの注文間隔と比べた状態</span></div><div class="pad" style="padding-top:0">' + chips + '</div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>取引先</th><th>状態</th><th class="r">売上</th><th class="r">粗利率</th><th class="r">請求件数</th><th class="r">最後の注文</th><th class="r">いつもの間隔</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="muted">該当する取引先はありません</td></tr>') + '</tbody></table></div></section>' +
    '<div class="note">状態の決め方：いつもの間隔（これまでの注文の間隔の中央値）の1.5倍以内なら順調、3倍以内なら要フォロー、それを超えると離脱の恐れです。注文が1回だけの取引先は間隔がわからないため「注文1回のみ」にしています。売上と粗利率は選んだ期間、最後の注文といつもの間隔は全期間の受注日で計算しています。粗利率は商品マスタの仕入単価で計算し、仕入単価がない商品は除いています。</div>';
  return kpis + conc + table;
}

/* ---------- 商品 ---------- */
function insProducts() {
  const by = {};
  insOrders().forEach((o) => insLines(o).forEach((l) => { const r = by[l.pid] || (by[l.pid] = { pid: l.pid, p: l.p, rev: 0, qty: 0, cost: 0, known: true }); r.rev += l.rev; r.qty += l.qty; if (l.cost == null) r.known = false; else r.cost += l.cost; }));
  const list = Object.keys(by).map((k) => by[k]).sort((a, b) => b.rev - a.rev);
  const total = list.reduce((x, r) => x + r.rev, 0); let cum = 0;
  list.forEach((r) => { cum += r.rev; r.abc = !total || cum / total <= 0.8 || r === list[0] ? 'A' : cum / total <= 0.95 ? 'B' : 'C'; });
  const known = list.filter((r) => r.known); const kRev = known.reduce((x, r) => x + r.rev, 0), kCost = known.reduce((x, r) => x + r.cost, 0);
  const unknownRev = total - kRev;
  const nA = list.filter((r) => r.abc === 'A').length;
  const kpis = '<section class="kpis four">' + insKpi('売上（' + insPeriodLabel() + '、税抜）', man(total), list.length + '品目') + insKpi('粗利', man(kRev - kCost), '仕入単価がわかる商品の分') + insKpi('粗利率', pctTxt(kRev - kCost, kRev), '仕入単価がわかる商品の分') +
    insKpi('売上の8割を占める商品', nA + '品目', '全' + list.length + '品目のうち（Aランク）') + '</section>';
  const rows = list.map((r) => '<tr data-act="open" data-href="#/product-edit/' + encodeURIComponent(r.pid) + '"><td>' + esc(r.p['商品名'] || r.pid) + '</td><td><span class="pill abc' + r.abc + '">' + r.abc + '</span></td><td class="r">' + man(r.rev) + '</td><td class="ibcell"><span class="ibc">' + insBar(total ? r.rev / total : 0) + '<span class="ibp">' + pctTxt(r.rev, total) + '</span></span></td><td class="r">' + qtyFmt(Math.round(r.qty * 1000) / 1000) + esc(r.p['単位'] || '') + '</td><td class="r">' + (r.known ? man(r.rev - r.cost) : '—') + '</td><td class="r">' + (r.known && r.rev ? '<span class="' + ((r.rev - r.cost) / r.rev < 0.2 ? 'down' : '') + '">' + pctTxt(r.rev - r.cost, r.rev) + '</span>' : '<span class="muted">仕入単価なし</span>') + '</td></tr>').join('');
  const table = '<section class="card"><div class="pad h2row"><h2>商品ごとの売上と粗利</h2><span class="note">売上の多い順</span></div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>商品</th><th>ランク</th><th class="r">売上</th><th>割合</th><th class="r">数量</th><th class="r">粗利</th><th class="r">粗利率</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="muted">この期間の売上はありません</td></tr>') + '</tbody></table></div></section>';
  // 仕入価格の改定の影響（商品が対象のもの。適用から180日以内か、これから適用）
  const y1 = addDays(todayStr(), -365); const sold = {};
  D.orders.forEach((o) => { if (o.cancel || !o['請求日'] || o['請求日'] < y1) return; insLines(o).forEach((l) => { const x = sold[l.pid] || (sold[l.pid] = { qty: 0, rev: 0 }); x.qty += l.qty; x.rev += l.rev; }); });
  const pcs = (D.priceChanges || []).filter((c) => c['種類'] !== '資材' && D.pMap[c['対象']] && (!c['適用開始日'] || dayDiff(c['適用開始日']) >= -180)).sort((a, b) => (a['適用開始日'] || '').localeCompare(b['適用開始日'] || ''));
  const pcRows = pcs.map((c) => { const p = D.pMap[c['対象']]; const s1 = sold[c['対象']]; const avg = s1 && s1.qty ? s1.rev / s1.qty : 0; const o0 = num(c['改定前単価']), n0 = num(c['改定後単価']);
    return '<tr data-act="open" data-href="#/price/' + encodeURIComponent(c['改定ID']) + '"><td>' + esc(p['商品名']) + '<div class="note">' + esc(supName(c['仕入先'])) + '</div></td><td class="r">' + ymd(c['適用開始日']) + '</td><td class="r">' + yen(o0) + ' → ' + yen(n0) + '</td><td class="r">' + (avg ? yen(Math.round(avg)) : '—') + '</td><td class="r">' + (avg ? pctTxt(avg - o0, avg) + ' → <span class="' + ((avg - n0) / avg < (avg - o0) / avg ? 'down' : '') + '">' + pctTxt(avg - n0, avg) + '</span>' : '—') + '</td><td class="r">' + (s1 && s1.qty ? qtyFmt(Math.round(s1.qty * 100) / 100) + esc(p['単位'] || '') + '<div class="note">年間 ' + (n0 >= o0 ? '+' : '−') + yen(Math.abs(Math.round(s1.qty * (n0 - o0)))) + '</div>' : '販売なし') + '</td></tr>'; }).join('');
  const pc = '<section class="card"><div class="pad h2row"><h2>仕入価格の改定の影響</h2><span class="note">直近12か月の販売実績で計算</span></div>' +
    (pcRows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>商品</th><th class="r">適用開始日</th><th class="r">仕入単価</th><th class="r">平均販売単価</th><th class="r">粗利率（改定前→後）</th><th class="r">直近12か月の販売量</th></tr></thead><tbody>' + pcRows + '</tbody></table></div>' : '<div class="pad empty">対象になる価格改定はありません</div>') + '</section>';
  return kpis + table + pc + '<div class="note">ランクは売上の多い順に足していき、売上の累計が8割までの商品をA、9割5分までをB、残りをCにしています。売上は選んだ期間に請求した受注の明細です（税抜、ユーロは受注の為替レートで円に換算）。粗利は商品マスタの今の仕入単価で計算しているため、過去に仕入単価が違った時期の売上も今の単価で計算されます。仕入単価がない売上 ' + man(unknownRev) + ' は粗利と粗利率から除いています。</div>';
}

/* ---------- 在庫 ---------- */
function insStock() {
  const since = addDays(todayStr(), -90); const out = {}, lastOut = {};
  (D.movements || []).forEach((m) => { if (m['種別'] !== '出荷' && m['種別'] !== '出庫') return; const d = m['日付'] || ''; if (!lastOut[m['商品']] || d > lastOut[m['商品']]) lastOut[m['商品']] = d; if (d >= since) out[m['商品']] = (out[m['商品']] || 0) - num(m['数量']); });
  const by = {};
  D.stock.forEach((g) => { if (g.loc === DIRECT) return; const r = by[g.pid] || (by[g.pid] = { pid: g.pid, p: g.p, qty: 0, value: 0, locs: [], exp: [] }); r.qty += g.qty; r.value += g.value; if (g.qty) r.locs.push(g.loc + ' ' + qtyFmt(g.qty) + (g.p['単位'] || '')); g.expiring.forEach((l) => r.exp.push({ loc: g.loc, l, value: l.qty * l.unit })); });
  const list = Object.keys(by).map((k) => by[k]).filter((r) => r.qty > 0.0001).map((r) => {
    r.mon = (out[r.pid] || 0) / 3; r.months = r.mon > 0 ? r.qty / r.mon : null; r.last = lastOut[r.pid] || '';
    r.st = r.mon <= 0 ? 'idle' : r.months > 12 ? 'over' : r.months < 1 ? 'low' : 'ok'; return r;
  });
  const ST = { idle: ['90日間出荷なし', 'red'], over: ['12か月分超', 'amber'], ok: ['適正', ''], low: ['1か月分未満', 'blue'] };
  const sum = (a) => a.reduce((x, r) => x + r.value, 0);
  const expAll = []; list.forEach((r) => r.exp.forEach((e) => expAll.push(Object.assign({ r }, e)))); expAll.sort((a, b) => (a.l.exp || '').localeCompare(b.l.exp || ''));
  const kpis = '<section class="kpis four">' + insKpi('在庫金額', yen(Math.round(sum(list))), list.length + '品目（産地直送を除く）') + insKpi('90日間出荷のない在庫', yen(Math.round(sum(list.filter((r) => r.st === 'idle')))), list.filter((r) => r.st === 'idle').length + '品目', list.some((r) => r.st === 'idle') ? 'warn-red' : '') +
    insKpi('12か月分を超える在庫', yen(Math.round(sum(list.filter((r) => r.st === 'over')))), list.filter((r) => r.st === 'over').length + '品目', list.some((r) => r.st === 'over') ? 'warn-amber' : '') +
    insKpi('賞味期限90日以内', yen(Math.round(expAll.reduce((x, e) => x + e.value, 0))), expAll.length + 'ロット', expAll.length ? 'warn-amber' : '') + '</section>';
  const f = ui.insStockSt || 'all';
  const chips = insChips('insStockSt', [['all', 'すべて', list.length], ['idle', '90日間出荷なし', list.filter((r) => r.st === 'idle').length], ['over', '12か月分超', list.filter((r) => r.st === 'over').length], ['ok', '適正', list.filter((r) => r.st === 'ok').length], ['low', '1か月分未満', list.filter((r) => r.st === 'low').length]], f);
  const rows = list.filter((r) => f === 'all' || r.st === f).sort((a, b) => b.value - a.value).map((r) => '<tr data-act="open" data-href="#/stock-item/' + encodeURIComponent(r.pid) + '"><td>' + esc(r.p['商品名']) + '<div class="note">' + esc(r.locs.join('・')) + '</div></td><td><span class="pill ' + ST[r.st][1] + '">' + ST[r.st][0] + '</span></td><td class="r">' + yen(Math.round(r.value)) + '</td><td class="r">' + (r.mon > 0 ? qtyFmt(Math.round(r.mon * 100) / 100) + esc(r.p['単位'] || '') : '—') + '</td><td class="r">' + (r.months != null ? (r.months >= 100 ? '100か月以上' : (Math.round(r.months * 10) / 10) + 'か月分') : '—') + (r.st === 'low' ? '<div class="note">あと約' + Math.max(1, Math.round(r.months * 4.3)) + '週間</div>' : '') + '</td><td class="r">' + (r.last ? md(r.last) + '（' + (-dayDiff(r.last)) + '日前）' : 'なし') + '</td></tr>').join('');
  const table = '<section class="card"><div class="pad h2row"><h2>商品ごとの在庫の回り方</h2><span class="note">在庫金額の多い順</span></div><div class="pad" style="padding-top:0">' + chips + '</div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>商品</th><th>状態</th><th class="r">在庫金額</th><th class="r">月平均の出荷</th><th class="r">在庫は何か月分</th><th class="r">最後の出荷</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6" class="muted">該当する商品はありません</td></tr>') + '</tbody></table></div></section>';
  const expRows = expAll.map((e) => { const dd = dayDiff(e.l.exp); return '<tr data-act="open" data-href="#/stock-item/' + encodeURIComponent(e.r.pid) + '"><td>' + esc(e.r.p['商品名']) + '</td><td>' + esc(e.loc) + (e.l.lot ? '・' + esc(e.l.lot) : '') + '</td><td class="r">' + ymd(e.l.exp) + ' <span class="pill ' + (dd <= 30 ? 'red' : 'amber') + '">' + (dd < 0 ? '期限切れ' : 'あと' + dd + '日') + '</span></td><td class="r">' + qtyFmt(e.l.qty) + esc(e.r.p['単位'] || '') + '</td><td class="r">' + yen(Math.round(e.value)) + '</td></tr>'; }).join('');
  const exp = '<section class="card"><div class="pad h2row"><h2>賞味期限が近いロット</h2><span class="note">90日以内</span></div>' + (expRows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>商品</th><th>拠点・ロット</th><th class="r">賞味期限</th><th class="r">数量</th><th class="r">金額</th></tr></thead><tbody>' + expRows + '</tbody></table></div>' : '<div class="pad empty">賞味期限が90日以内のロットはありません</div>') + '</section>';
  return kpis + table + exp + '<div class="note">月平均の出荷は、直近90日の出荷と出庫の合計を3で割った量です。在庫は何か月分かは、今の在庫をその量で割っています。在庫金額はロットの仕入単価（なければ商品マスタの仕入単価）で計算しています。</div>';
}

/* ---------- お金 ---------- */
/** 今年度の売上、粗利、粗利率。期間の選択に関係なく年度の初めから今日までで計算する（地域の絞り込みは使う） */
function insYearMargin() {
  const s = fyStart() + '-01', t = todayStr();
  const g = marginOf(D.orders.filter((o) => !o.cancel && o['請求日'] && o['請求日'] >= s && o['請求日'] <= t && insRegionOk(o)));
  const rg = ui.insRegion && ui.insRegion !== 'all' ? '・' + INS_REGIONS.find((x) => x[0] === ui.insRegion)[1] : '';
  const sub = g.missList.length ? '仕入単価がわかる売上 ' + man(g.known) + ' の分' : '';
  return '<div class="h2row"><p class="sec-title">今年度の粗利' + rg + '</p><span class="note">' + fyLabel() + 'の今日までの請求分・税抜</span></div>' +
    '<section class="kpis">' + insKpi('売上', man(g.rev), '') + insKpi('粗利', g.known ? (g.profit < 0 ? '−' : '') + man(Math.abs(g.profit)) : '—', sub, g.profit < 0 ? 'warn-red' : '') + insKpi('粗利率', pctTxt(g.profit, g.known), sub, g.profit < 0 ? 'warn-red' : '') + '</section>' +
    (g.rev ? marginBox('今年度の売上のうちの粗利', g) : '') +
    '<div class="note">上の「直近3か月」などの期間を選んでも、ここは今年度のままです。粗利は、売上から、商品マスタの今の仕入単価に数量を掛けた原価を引いた金額です。送料や経費は引いていません。</div>';
}
function insCash() {
  const cur = todayStr().slice(0, 7); const ms = [0, 1, 2, 3].map((i) => shiftMonth(cur, i));
  // 請求前の受注は、出荷日（なければ出荷予定日、過ぎていれば今日）に請求したとして支払期日を見込む
  const proj = {};
  D.orders.forEach((o) => { if (o.cancel || o['請求日'] || !insRegionOk(o)) return; let d = o['出荷日'] || o['出荷予定日'] || todayStr(); if (d < todayStr()) d = todayStr(); let k = String(dueFrom(d, o.c) || '').slice(0, 7); if (!k) return; if (k < cur) k = cur; proj[k] = (proj[k] || 0) + o.yenGross; });
  const rowsD = ms.map((k) => { const c = cashOf(k); const p = proj[k] || 0; return { k, inB: c.inSum, inP: p, out: c.outSum, net: c.inSum + p - c.outSum }; });
  const maxV = Math.max(1, ...rowsD.map((r) => Math.max(r.inB + r.inP, r.out))) * 1.1; // 上に少し余白を残す
  const H = 160, hp = (v) => Math.round(v / maxV * H);
  const chart = '<section class="card"><div class="pad h2row"><h2>今後4か月のお金の出入り（見込み）</h2><span class="note">円・税込</span></div><div class="pad">' +
    '<div class="legend"><span><span class="sw jp"></span>入金（請求済み）</span><span><span class="sw pendsw"></span>入金（請求前の受注）</span><span><span class="sw outsw"></span>出金</span></div>' +
    '<div class="cfchart">' + rowsD.map((r) => '<a class="cfcol" href="#/cash?m=' + r.k + '"><span class="cfbars" style="height:' + H + 'px"><span class="cfin">' + (r.inP ? '<i class="pend" style="height:' + Math.max(3, hp(r.inP)) + 'px"></i>' : '') + '<i class="in" style="height:' + hp(r.inB) + 'px"></i></span><span class="cfout"><i class="out" style="height:' + hp(r.out) + 'px"></i></span></span><span class="cfl">' + (+r.k.slice(5)) + '月</span></a>').join('') + '</div></div>' +
    '<div class="tbl-wrap"><table class="tbl fixed"><colgroup><col style="width:20%"><col style="width:20%"><col style="width:22%"><col style="width:18%"><col style="width:20%"></colgroup><thead><tr><th>月</th><th class="r">入金（請求済み）</th><th class="r">入金（請求前の受注）</th><th class="r">出金</th><th class="r">差し引き</th></tr></thead><tbody>' +
    rowsD.map((r) => '<tr data-act="open" data-href="#/cash?m=' + r.k + '"><td>' + r.k.slice(0, 4) + '年' + (+r.k.slice(5)) + '月</td><td class="r">' + yen(Math.round(r.inB)) + '</td><td class="r">' + yen(Math.round(r.inP)) + '</td><td class="r">' + yen(Math.round(r.out)) + '</td><td class="r"><b class="' + (r.net < 0 ? 'down' : '') + '">' + (r.net < 0 ? '−' : '') + yen(Math.abs(Math.round(r.net))) + '</b></td></tr>').join('') + '</tbody></table></div>' +
    '<div class="pad note" style="padding-top:10px">請求済みの入金は支払期日の月、請求前の受注は出荷日（なければ出荷予定日）に請求したとして取引先の支払条件で期日を見込んでいます。今月には、期日を過ぎてまだ入金や支払がないものも含めています。出金はポータルに入っている仕入と経費だけです（家賃や給与などの固定費は入っていません）。</div></section>';
  // 回収の速さ
  const s = insStart(), t = todayStr();
  const paid = D.orders.filter((o) => !o.cancel && o['入金日'] && o['請求日'] && o['入金日'] >= s && o['入金日'] <= t && insRegionOk(o));
  const dd = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const avgDays = paid.length ? Math.round(paid.reduce((x, o) => x + dd(o['請求日'], o['入金日']), 0) / paid.length) : null;
  const late = paid.filter((o) => o['支払期日'] && o['入金日'] > o['支払期日']);
  const overdue = D.orders.filter((o) => o.status === 'unpaid' && o['支払期日'] && dayDiff(o['支払期日']) < 0 && insRegionOk(o));
  const byC = {}; paid.concat(overdue).forEach((o) => { const r = byC[o['取引先']] || (byC[o['取引先']] = { c: o.c, cid: o['取引先'], n: 0, late: 0, days: 0, over: 0, overAmt: 0 }); if (o['入金日']) { r.n++; const l = o['支払期日'] ? dd(o['支払期日'], o['入金日']) : 0; if (l > 0) { r.late++; r.days += l; } } else { r.over++; r.overAmt += o.yenGross; } });
  const slow = Object.keys(byC).map((k) => byC[k]).filter((r) => r.late || r.over).sort((a, b) => b.overAmt - a.overAmt || b.days - a.days).slice(0, 10);
  const kpis = '<section class="kpis four">' + insKpi('請求から入金までの平均', avgDays != null ? avgDays + '日' : '—', insPeriodLabel() + 'に入金した ' + paid.length + '件') + insKpi('期日より遅れた入金', late.length + '件', paid.length ? '入金した受注の ' + pctTxt(late.length, paid.length) : '') +
    insKpi('期日を過ぎた未入金', yen(Math.round(overdue.reduce((x, o) => x + o.yenGross, 0))), overdue.length + '件', overdue.length ? 'warn-red' : '') + insKpi('今月の差し引き（見込み）', (rowsD[0].net < 0 ? '−' : '') + yen(Math.abs(Math.round(rowsD[0].net))), '請求前の受注を含む', rowsD[0].net < 0 ? 'warn-red' : '') + '</section>';
  const slowT = '<section class="card"><div class="pad h2row"><h2>入金が遅れがちな取引先</h2><span class="note">期日を過ぎた未入金と、期日より遅れた入金</span></div>' + (slow.length ? '<div class="tbl-wrap"><table class="tbl fixed"><colgroup><col style="width:34%"><col style="width:26%"><col style="width:20%"><col style="width:20%"></colgroup><thead><tr><th>取引先</th><th class="r">期日を過ぎた未入金</th><th class="r">遅れた入金</th><th class="r">平均の遅れ</th></tr></thead><tbody>' +
    slow.map((r) => '<tr data-act="open" data-href="#/customer/' + encodeURIComponent(r.cid) + '"><td>' + esc(custLabel(r.c)) + '</td><td class="r">' + (r.over ? yen(Math.round(r.overAmt)) + '（' + r.over + '件）' : '—') + '</td><td class="r">' + (r.late ? r.late + '件 / ' + r.n + '件' : '—') + '</td><td class="r">' + (r.late ? Math.round(r.days / r.late) + '日' : '—') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="pad empty">遅れている取引先はありません</div>') + '</section>';
  // 売上の構成（月ごと）
  const comp = {}; insOrders().forEach((o) => { const k = o['請求日'].slice(0, 7); const r = comp[k] || (comp[k] = { jp: 0, os: 0, wh: 0, rt: 0 }); const ov = isOverseas(o); insLines(o).forEach((l) => { if (ov) r.os += l.rev; else r.jp += l.rev; if (saleCat(l.p) === '小売') r.rt += l.rev; else r.wh += l.rev; }); });
  const firstK = Object.keys(comp).sort()[0] || cur;
  const months = []; for (let k = firstK < s.slice(0, 7) ? s.slice(0, 7) : firstK; k <= cur; k = shiftMonth(k, 1)) months.push(k);
  const emptyBar = '<span class="sbar"></span><span class="note">まだ請求していません</span>';
  const compRows = months.map((k) => { const r = comp[k] || { jp: 0, os: 0, wh: 0, rt: 0 }; const tt = r.jp + r.os; return '<tr><td>' + (+k.slice(5)) + '月</td><td class="r">' + man(tt) + '</td><td class="split2">' + (tt ? '<span class="sbar"><i class="jp" style="flex:' + r.jp + '"></i><i class="os" style="flex:' + r.os + '"></i></span><span class="note">国内 ' + pctTxt(r.jp, tt) + '・海外 ' + pctTxt(r.os, tt) + '</span>' : emptyBar) + '</td><td class="split2">' + (tt ? '<span class="sbar"><i class="wh" style="flex:' + r.wh + '"></i><i class="rt" style="flex:' + r.rt + '"></i></span><span class="note">卸売 ' + pctTxt(r.wh, tt) + '・小売 ' + pctTxt(r.rt, tt) + '</span>' : emptyBar) + '</td></tr>'; }).join('');
  const compT = '<section class="card"><div class="pad h2row"><h2>売上の構成（月ごと）</h2><span class="note">税抜・請求日の月</span></div><div class="tbl-wrap"><table class="tbl comp fixed"><colgroup><col style="width:10%"><col style="width:12%"><col style="width:39%"><col style="width:39%"></colgroup><thead><tr><th>月</th><th class="r">売上</th><th>国内と海外</th><th>卸売と小売</th></tr></thead><tbody>' + compRows + '</tbody></table></div></section>';
  return insYearMargin() + kpis + chart + slowT + compT;
}

function viewDashPC() {
  const t = todayStr(); const cur = t.slice(0, 7); const sp = salesSplit(); const tot = (k) => (sp[k] ? sp[k].jp + sp[k].os : 0);
  const fy0 = fyStart(); const months = []; for (let i = 0; i < 12; i++) months.push(shiftMonth(fy0, i));
  let fyCur = 0, fyPrev = 0; months.forEach((k) => { if (k <= cur) { fyCur += tot(k); fyPrev += tot(shiftMonth(k, -12)); } });
  const unpaid = D.orders.filter((o) => o.status === 'unpaid');
  const over = unpaid.filter((o) => o['支払期日'] && dayDiff(o['支払期日']) < 0);
  const sum = (a) => a.reduce((x, o) => x + o.yenGross, 0);
  const oldest = over.reduce((m, o) => Math.max(m, -dayDiff(o['支払期日'])), 0);
  const cnt = (st) => D.orders.filter((o) => o.status === st).length;
  const kpi = (label, value, sub, cls, href) => '<a class="kpi kpi-l' + (cls ? ' ' + cls : '') + '"' + (href ? ' href="' + href + '"' : '') + '><span>' + label + '</span><b>' + value + '</b><small>' + sub + '</small></a>';
  // 今月の売上は、まだ請求していない受注（下のグラフの請求予定と同じ数え方）も足した金額にする
  const pend = pendingSales(); const pendCur = pend[cur] || { amt: 0, n: 0 }; const curAll = tot(cur) + pendCur.amt;
  const kpis = '<section class="kpis three">' +
    kpi((+cur.slice(5)) + '月の売上（税抜）', man(curAll), (pendCur.n ? 'うち未請求 ' + man(pendCur.amt) + '（' + pendCur.n + '件）・' : '') + pctLabel(curAll, tot(shiftMonth(cur, -12)), '前年同月比')) +
    kpi('今年度の累計（税抜）', man(fyCur), pctLabel(fyCur, fyPrev, '前年度の同じ時期と比べて')) +
    kpi('進行中の受注', (cnt('unshipped') + cnt('uninvoiced') + cnt('unpaid')) + '件', '出荷待ち ' + cnt('unshipped') + '・請求待ち ' + cnt('uninvoiced') + '・入金待ち ' + cnt('unpaid'), '', '#/orders" data-act="goorders" data-chip="active') + '</section>';

  // B：会計年度の月別売上（国内と海外の積み上げ、前年度の同じ月を線で表示）
  const vals = months.map((k) => ({ k, jp: sp[k] ? sp[k].jp : 0, os: sp[k] ? sp[k].os : 0, pend: pend[k] ? pend[k].amt : 0, pendN: pend[k] ? pend[k].n : 0, prev: tot(shiftMonth(k, -12)), future: k > cur }));
  const maxV = Math.max(1, ...vals.map((v) => Math.max(v.jp + v.os + v.pend, v.prev)));
  const step = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000].map((x) => x * 10000).find((x) => x * 4 >= maxV) || Math.ceil(maxV / 4);
  const top4 = step * 4, H = 200, hpx = (v) => Math.round(v / top4 * H);
  const selK = ui.fySel && months.indexOf(ui.fySel) >= 0 ? ui.fySel : (cur >= months[0] && cur <= months[11] ? cur : months[0]);
  const cols = vals.map((v) => {
    const hj = hpx(v.jp), ho = hpx(v.os), hp = v.pend > 0 ? Math.max(3, hpx(v.pend)) : 0;
    return '<button class="fycol' + (v.k === selK ? ' sel' : '') + '" data-act="fygo" data-k="' + v.k + '" aria-label="' + (+v.k.slice(5)) + '月 国内' + man(v.jp) + ' 海外' + man(v.os) + (v.pend ? ' 請求予定' + man(v.pend) : '') + '">' +
      '<span class="stack">' + (hp ? '<i class="pend" style="height:' + hp + 'px"></i>' : '') + (ho ? '<i class="os' + (hp ? ' nocap' : '') + '" style="height:' + ho + 'px"></i>' : '') + (hj ? '<i class="jp' + (ho || hp ? '' : ' cap') + '" style="height:' + hj + 'px"></i>' : '') + '</span>' +
      (v.prev ? '<em class="prev" style="bottom:' + hpx(v.prev) + 'px"></em>' : '') + '</button>';
  }).join('');
  const chart = '<section class="card pad fychart"><div class="h2row"><h2>月別の売上　' + fyStart().slice(0, 4) + '年度（2月〜翌1月）</h2><span class="note">万円・税抜・請求ベース</span></div>' +
    '<div class="legend"><span><span class="sw jp"></span>国内</span><span><span class="sw os"></span>海外</span><span><span class="sw pendsw"></span>請求予定（未請求）</span><span><span class="sw prevsw"></span>前年度の同じ月</span><span class="ro" id="fyread">' + fyReadout(vals.find((v) => v.k === selK)) + '</span></div>' +
    '<div class="chart big"><div class="yax" style="height:' + H + 'px">' + [4, 3, 2, 1, 0].map((i) => '<span>' + Math.round(step * i / 10000).toLocaleString('ja-JP') + '</span>').join('') + '</div>' +
    '<div style="flex:1;display:flex;flex-direction:column"><div class="plot" id="fyplot" style="height:' + H + 'px">' + [0, 25, 50, 75].map((p) => '<div class="grid" style="top:' + p + '%"></div>').join('') + cols + '<div class="fytip hidden" id="fytip"></div></div>' +
    '<div class="xl" style="grid-template-columns:repeat(12,minmax(0,1fr))">' + months.map((k) => '<span class="' + (k === selK ? 'sel' : '') + (k > cur ? ' muted2' : '') + '">' + (+k.slice(5)) + '月</span>').join('') + '</div></div></div>' +
    '<div class="note">今年度の国内 ' + man(vals.reduce((x, v) => x + v.jp, 0)) + '・海外 ' + man(vals.reduce((x, v) => x + v.os, 0)) + '。ユーロの売上は請求日の為替レートで円に換算しています。点線は、まだ請求していない受注（キャンセル以外）の金額です。出荷日（なければ出荷予定日）の月に置き、前の月から残っているものは今月に含めています。月を押すと、その月の入金と出金のページを開きます。</div></section>';
  ui._fyVals = vals;

  // D：入金待ちを経過日数で分ける
  const buckets = [['期日前', (d) => d >= 0, ''], ['1〜30日超過', (d) => d < 0 && d >= -30, 'amber'], ['31〜60日超過', (d) => d < -30 && d >= -60, 'red'], ['61日以上超過', (d) => d < -60, 'red']];
  const allU = sum(unpaid) || 1;
  const aging = buckets.map((b) => {
    const os = unpaid.filter((o) => b[1](o['支払期日'] ? dayDiff(o['支払期日']) : 0));
    const by = {}; os.forEach((o) => { const k = o.billTo['取引先名'] || ''; const x = by[k] || (by[k] = { name: k, yen: 0, n: 0, days: 0, id: o['受注ID'] }); x.yen += o.yenGross; x.n++; const dd = o['支払期日'] ? -dayDiff(o['支払期日']) : 0; if (dd >= x.days) { x.days = dd; x.id = o['受注ID']; } });
    const list = Object.keys(by).map((k) => by[k]).sort((a, c) => c.yen - a.yen);
    const amt = sum(os);
    return '<div class="age"><div class="age-h"><span class="pill ' + b[2] + '">' + b[0] + '</span><b>' + yen(amt) + '</b><span class="note">' + os.length + '件</span></div>' +
      '<div class="age-bar"><i class="' + b[2] + '" style="width:' + Math.round(amt / allU * 100) + '%"></i></div>' +
      (list.length ? '<div class="age-list">' + list.slice(0, 4).map((x) => '<a href="#/order/' + encodeURIComponent(x.id) + '"><span>' + esc(x.name) + (x.n > 1 ? '（' + x.n + '件）' : '') + '</span><span>' + yen(x.yen) + '</span></a>').join('') + (list.length > 4 ? '<span class="note">ほか ' + (list.length - 4) + '社</span>' : '') + '</div>' : '') + '</div>';
  }).join('');
  const agingCard = '<section class="card pad" style="display:flex;flex-direction:column;gap:12px"><div class="h2row"><h2>入金待ち（期日からの経過）</h2><a class="note" href="#/orders" data-act="goorders" data-chip="unpaid">受注を見る</a></div>' + aging + '</section>';

  // E：今週と来週の出荷予定
  const dow = (() => { const a = t.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]).getDay(); })();
  const sunday = addDays(t, (7 - dow) % 7), nextSunday = addDays(sunday, 7);
  const ship = D.orders.filter((o) => o.status === 'unshipped');
  const grp = [['予定日を過ぎた受注', (o) => o['出荷予定日'] && o['出荷予定日'] < t], ['今週（' + md(t) + '〜' + md(sunday) + '）', (o) => o['出荷予定日'] >= t && o['出荷予定日'] <= sunday], ['来週（' + md(addDays(sunday, 1)) + '〜' + md(nextSunday) + '）', (o) => o['出荷予定日'] > sunday && o['出荷予定日'] <= nextSunday], ['予定日が未設定', (o) => !o['出荷予定日']]];
  const shipRows = grp.map((g) => {
    const os = ship.filter(g[1]).sort((a, b) => (a['出荷予定日'] || '').localeCompare(b['出荷予定日'] || ''));
    if (!os.length) return '';
    return '<p class="note ship-g">' + g[0] + '　' + os.length + '件</p>' + os.map((o) => { const sh = shortageOf(o);
      return '<a class="row ship-r" href="#/order/' + encodeURIComponent(o['受注ID']) + '"><span class="t">' + (o['出荷予定日'] ? md(o['出荷予定日']) + '（' + WEEK[new Date(o['出荷予定日'].replace(/-/g, '/')).getDay()] + '）' : '—') + '</span><span class="c">' + esc(custLabel(o.c)) + '・' + esc(o.summary) + '</span><span class="pill">' + esc(fromLabel(o)) + '</span>' + (sh.length ? '<span class="pill amber" title="出荷元の在庫が足りません">在庫不足</span>' : '') + '</a>'; }).join('');
  }).join('');
  const later = ship.filter((o) => o['出荷予定日'] > nextSunday).length;
  const shipCard = '<section style="display:flex;flex-direction:column;gap:8px"><div class="h2row"><p class="sec-title">出荷の予定</p><span class="note">出荷待ち ' + ship.length + '件' + (later ? '（再来週以降 ' + later + '件）' : '') + '</span></div><div class="card list">' + (shipRows || '<div class="empty">今週と来週に出荷する受注はありません</div>') + '</div></section>';

  const acts = D.actions.concat(D.stockActs || [], D.poActs || [], D.priceActs || [], D.expActs || []).sort((a, b) => (a['期日'] || '9').localeCompare(b['期日'] || '9'));
  const showN = ui.showAllActions ? acts.length : Math.min(acts.length, 10);
  const actRows = acts.slice(0, showN).map((a) => {
    const dd = actDue(a);
    const href = a.href ? a.href : a['種類'] === '受注' ? '#/order/' + encodeURIComponent(a['参照ID']) : '#/task/' + encodeURIComponent(a['参照ID']);
    return '<a class="row' + (dd.over ? ' over' : '') + '" href="' + href + '"><span class="t">' + esc(a['作業']) + '</span><span class="c">' + esc(a['案件名']) + '</span><span class="pill ' + dd.cls + '">' + esc(dd.label) + '</span></a>';
  }).join('');
  const actCard = '<section style="display:flex;flex-direction:column;gap:8px"><div class="h2row"><p class="sec-title">ネクストアクション</p><span class="note">' + acts.length + '件・期日が近い順</span></div>' +
    '<div class="card list">' + (actRows || '<div class="empty">対応が必要な作業はありません</div>') +
    (acts.length > 10 ? '<button class="more" data-act="toggleacts">' + (ui.showAllActions ? '10件だけ表示' : 'すべて表示（' + acts.length + '件）') + '</button>' : '') + '</div></section>';

  return top('今井園ポータル', { sub: jpDate(t), logout: true }) + '<main class="view wide dashpc">' + kpis +
    '<div class="dgrid2"><div class="dcol2">' + chart + actCard + '</div><div class="dcol2">' + agingCard + shipCard + stockWarnCard() + dashProjects() + '</div></div></main>';
}
function fyReadout(v) { if (!v) return ''; const pd = v.pend ? '・請求予定 ' + man(v.pend) + '（' + v.pendN + '件）' : ''; return (+v.k.slice(5)) + '月：' + (v.future && !v.pend ? 'これから' : v.future ? '請求予定 ' + man(v.pend) + '（' + v.pendN + '件）' : '国内 ' + man(v.jp) + '・海外 ' + man(v.os) + '・計 ' + man(v.jp + v.os) + pd + '（前年度 ' + (v.prev ? man(v.prev) : 'なし') + '）'); }
function viewDash() {
  if (isPC()) return viewDashPC();
  const sm = salesByMonth(); const ms = monthsBack(6); const cur = ms[5];
  const fy = fyStart(); let fyTotal = 0; Object.keys(sm).forEach((k) => { if (k >= fy && k <= cur) fyTotal += sm[k]; });
  const mlabel = (k) => (+k.slice(5)) + '月';
  const vals = ms.map((k) => sm[k] || 0);
  const pend = pendingSales(); const pv = ms.map((k) => (pend[k] ? pend[k].amt : 0));
  const maxV = Math.max(...vals.map((v, i) => v + pv[i]), 1);
  const step = [10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000].map((x) => x * 10000).find((s) => s * 3 >= maxV) || Math.ceil(maxV / 3);
  const top3 = step * 3;
  if (ui.sel == null || ui.sel > 5) ui.sel = 5;
  const sel = ui.sel;
  const chart = '<div class="chart"><div class="yax">' + [3, 2, 1, 0].map((i) => '<span>' + Math.round(step * i / 10000) + '</span>').join('') + '</div>' +
    '<div style="flex:1;display:flex;flex-direction:column"><div class="plot"><div class="grid" style="top:0"></div><div class="grid" style="top:33.3%"></div><div class="grid" style="top:66.6%"></div>' +
    ms.map((k, i) => '<button class="col' + (i === sel ? ' sel' : '') + '" data-act="selmonth" data-i="' + i + '" data-k="' + k + '" aria-label="' + mlabel(k) + ' 売上' + man(vals[i]) + '"><span class="stk">' + (pv[i] ? '<i class="pend" style="height:' + Math.max(3, Math.round(pv[i] / top3 * 140)) + 'px"></i>' : '') + '<i' + (pv[i] ? ' class="nocap"' : '') + ' style="height:' + Math.round(vals[i] / top3 * 140) + 'px"></i></span></button>').join('') +
    '</div><div class="xl" style="grid-template-columns:repeat(6,minmax(0,1fr))">' + ms.map((k, i) => '<span class="' + (i === sel ? 'sel' : '') + '">' + mlabel(k) + '</span>').join('') + '</div></div></div>';

  const unpaid = D.orders.filter((o) => o.status === 'unpaid');
  const over = unpaid.filter((o) => o['支払期日'] && dayDiff(o['支払期日']) < 0);
  const notyet = unpaid.filter((o) => over.indexOf(o) < 0);
  const sum = (a) => a.reduce((s, o) => s + o.yenGross, 0);
  const so = sum(over), sn = sum(notyet);
  const payBar = (so + sn) > 0 ? '<div class="pay-bar">' + (so ? '<div style="flex:' + so + '"></div>' : '') + (sn ? '<div style="flex:' + sn + '"></div>' : '') + '</div>' : '';

  const acts = D.actions.concat(D.stockActs || [], D.poActs || [], D.priceActs || [], D.expActs || []).sort((a, b) => (a['期日'] || '9').localeCompare(b['期日'] || '9'));
  const showN = ui.showAllActions ? acts.length : Math.min(acts.length, 10);
  const actRows = acts.slice(0, showN).map((a) => {
    const dd = actDue(a);
    const href = a.href ? a.href : a['種類'] === '受注' ? '#/order/' + encodeURIComponent(a['参照ID']) : '#/task/' + encodeURIComponent(a['参照ID']);
    return '<a class="row' + (dd.over ? ' over' : '') + '" href="' + href + '"><span class="t">' + esc(a['作業']) + '</span><span class="c">' + esc(a['案件名']) + '</span><span class="pill ' + dd.cls + '">' + esc(dd.label) + '</span></a>';
  }).join('');

  return top('今井園ポータル', { sub: jpDate(todayStr()), logout: true }) +
    '<main class="view wide">' +
    '<section class="kpis"><div class="kpi"><span>' + mlabel(cur) + 'の売上</span><b>' + man(vals[5] + pv[5]) + '</b>' + (pv[5] ? '<small>うち未請求 <span style="white-space:nowrap">' + man(pv[5]) + '</span></small>' : '') + '</div><div class="kpi"><span>' + mlabel(ms[4]) + 'の売上</span><b>' + man(vals[4]) + '</b></div><div class="kpi" title="' + esc(fyLabel()) + '"><span>今年度の累計</span><b>' + man(fyTotal) + '</b></div></section>' +
    '<div class="dcols"><div class="dcol">' +
    '<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><div class="h2row"><h2>月別の売上</h2><span class="note">万円・税抜・請求ベース</span></div>' +
    '<div class="legend"><span><span class="sw"></span>売上</span><span><span class="sw pendsw"></span>請求予定</span><span class="ro">' + mlabel(ms[sel]) + '：' + man(vals[sel]) + (pv[sel] ? '＋予定 ' + man(pv[sel]) : '') + '</span></div>' + chart + '<div class="note">点線は、まだ請求していない受注の金額です（今月の分）。月をタップすると金額が出て、もう一度タップするとその月の入金と出金のページを開きます。</div><a class="btn ghost" href="#/insight" style="min-height:40px">インサイト（取引先・商品・在庫・お金の分析）を見る ›</a></section>' +
    cashCard(cur) +
    stockWarnCard() + '</div><div class="dcol">' +
    '<section style="display:flex;flex-direction:column;gap:8px"><div class="h2row"><p class="sec-title">ネクストアクション</p><span class="note">' + acts.length + '件・期日が近い順</span></div>' +
    '<div class="card list">' + (actRows || '<div class="empty">対応が必要な作業はありません</div>') +
    (acts.length > 10 ? '<button class="more" data-act="toggleacts">' + (ui.showAllActions ? '10件だけ表示' : 'すべて表示（' + acts.length + '件）') + '</button>' : '') + '</div></section>' +
    dashProjects() + '</div></div></main>';
}

function cashCard(k) {
  const r = cashOf(k); const m = (+k.slice(5)) + '月';
  return '<a class="card pad" href="#/cash" style="display:flex;flex-direction:column;gap:8px;text-decoration:none;color:inherit"><div class="h2row"><h2>' + m + 'のお金の出入り</h2><span class="note">税込・予定を含む ›</span></div>' +
    '<div class="h2row" style="font-size:14px"><span>入ってくるお金</span><b>' + yen(r.inSum) + '</b></div><div class="note" style="text-align:right">入金済み ' + yen(r.inDoneSum) + '・予定 ' + yen(r.inPlanSum) + '</div>' +
    '<div class="h2row" style="font-size:14px"><span>出ていくお金</span><b>' + yen(r.outSum) + '</b></div><div class="note" style="text-align:right">支払済み ' + yen(r.outDoneSum) + '・予定 ' + yen(r.outPlanSum) + '</div>' +
    '<div class="h2row" style="font-size:14px;border-top:1px solid var(--line);padding-top:8px"><span>差し引き</span><b style="color:' + (r.net < 0 ? 'var(--red)' : 'var(--green-d)') + '">' + (r.net < 0 ? '−' : '') + yen(Math.abs(r.net)) + '</b></div></a>';
}
function stockWarnCard() {
  const low = D.stock.filter((g) => g.low).length; const exp = D.stock.reduce((n, g) => n + g.expiring.length, 0);
  if (!low && !exp) return '';
  return '<a class="card pad" href="#/stock" data-act="stockwarn" style="display:flex;justify-content:space-between;align-items:center;gap:8px;text-decoration:none;color:inherit;background:var(--amber-ll)"><b style="font-size:14px;color:#6B4500">在庫の確認</b><span style="font-size:13px;color:#6B4500">' +
    (low ? '安全在庫割れ ' + low + '品目' : '') + (low && exp ? '・' : '') + (exp ? '賞味期限90日以内 ' + exp + 'ロット' : '') + ' ›</span></a>';
}
function dashProjects() {
  const list = sortedProjects().filter((x) => (x['状態'] || '進行中') === '進行中');
  if (!list.length) return '';
  return '<section style="display:flex;flex-direction:column;gap:8px"><div class="h2row"><p class="sec-title">進行中のプロジェクト</p><a class="note" href="#/sales" data-act="gopj">すべて見る</a></div>' + list.map(projectCard).join('') + '</section>';
}

/* ================= 受注 ================= */
const STEP_LABELS = ['受注', '出荷', '請求', '入金'];
function stepsHtml(o) {
  if (o.cancel) return '<div class="pill" style="align-self:flex-start">キャンセル</div>';
  return '<div class="steps" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + STEP_LABELS.map((l, i) => '<div class="' + (i < o.step ? 'done' : i === o.step ? 'cur' : '') + '"><i></i><span>' + l + '</span></div>').join('') + '</div>';
}
const ORDER_CHIPS = [['active', '進行中', (o) => ['unshipped', 'uninvoiced', 'unpaid'].indexOf(o.status) >= 0], ['unshipped', '出荷待ち', (o) => o.status === 'unshipped'], ['uninvoiced', '請求待ち', (o) => o.status === 'uninvoiced'], ['unpaid', '入金待ち', (o) => o.status === 'unpaid'], ['done', '完了', (o) => o.status === 'done'], ['all', 'すべて', () => true], ['cancel', 'キャンセル', (o) => o.cancel]];
const STATUS_LABEL = { unshipped: '出荷待ち', uninvoiced: '請求待ち', unpaid: '入金待ち', done: '完了', cancel: 'キャンセル' };
function billNote(c) { return c && c.bill ? '<span class="note billnote">帳合先 ' + esc(c.bill['取引先名']) + '</span>' : ''; }
function orderCard(o) {
  const a = o.act; const dd = a ? actDue(a) : null;
  return '<div class="ocard' + (o.cancel ? ' cancelled' : '') + '" data-act="open" data-href="#/order/' + encodeURIComponent(o['受注ID']) + '">' +
    '<div class="l1"><b>' + esc(custLabel(o.c)) + '</b><span class="note" style="flex:none">' + esc(o.no) + '・' + md(o['受注日']) + '</span></div>' + billNote(o.c) +
    '<div class="l2"><span>' + esc(o.summary) + '</span><b>' + money(o.gross, o['通貨']) + '<small class="note" style="font-weight:400"> ' + (o.exempt ? '免税' : '税込') + '</small></b></div>' + stepsHtml(o) +
    (a ? '<div class="nextline"><span class="muted">次の作業</span><span class="due-' + (dd.cls === 'red' ? 'red' : dd.cls === 'amber' ? 'amber' : 'normal') + '">' + esc(dd.label) + '</span><span>' + esc(a['作業']) + '</span></div>' : '') + '</div>';
}
function filteredOrders() {
  const chip = ORDER_CHIPS.find((c) => c[0] === ui.orderChip) || ORDER_CHIPS[0];
  const q = ui.orderQ.trim().toLowerCase();
  let list = D.orders.filter(chip[2]);
  if (q) list = list.filter((o) => (custLabel(o.c) + ' ' + (o.c.bill ? o.c.bill['取引先名'] : '') + ' ' + o.no + ' ' + o.summary + ' ' + (o.inv ? o.inv['請求番号'] : '') + ' ' + trackingsOf(o).join(' ')).toLowerCase().indexOf(q) >= 0);
  const by = ui.orderSort || 'auto';
  const byNo = (a, b) => (b['受注日'] || '').localeCompare(a['受注日'] || '') || b.no.localeCompare(a.no);
  if (by === 'new') list.sort(byNo);
  else if (by === 'old') list.sort((a, b) => byNo(b, a));
  else if (by === 'amt') list.sort((a, b) => b.yen - a.yen);
  else if (by === 'due' || ['active', 'unshipped', 'uninvoiced', 'unpaid'].indexOf(chip[0]) >= 0) list.sort((a, b) => ((a.act || {})['期日'] || '9').localeCompare((b.act || {})['期日'] || '9') || byNo(a, b));
  return list;
}
// 並べ順（携帯の一覧用）。選んだ順は次に開いたときも使う
const ORDER_SORTS = [['auto', '並べ順：おまかせ（進行中は期日順）'], ['new', '受注日が新しい順'], ['old', '受注日が古い順'], ['due', '次の作業の期日が近い順'], ['amt', '金額が大きい順']];
try { ui.orderSort = localStorage.getItem('ip_order_sort') || 'auto'; } catch (e) { ui.orderSort = 'auto'; }
function orderSortSel() {
  if (isPC() && ui.orderView === 'list') return '';
  return '<select class="search sortsel" id="order_sort" aria-label="並べ順">' + ORDER_SORTS.map((x) => '<option value="' + x[0] + '"' + (x[0] === ui.orderSort ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>';
}
// 次の作業（受注の状態から決める。色は状態と同じ）
const ORDER_NEXT = { unshipped: '出荷', uninvoiced: '請求', unpaid: '入金確認', done: '完了', cancel: 'キャンセル' };
// 受注と発注の表は、番号・日付・相手・（固有の列）・内容・金額・次の作業・期日の順にそろえる
const ORDER_COLS = [
  { k: 'no', label: '受注番号', val: (o) => o.no },
  { k: 'date', label: '受注日', val: (o) => o['受注日'] || '', html: (o) => ymd(o['受注日']) },
  { k: 'cust', label: '取引先', val: (o) => custLabel(o.c), html: (o) => '<b>' + esc(custLabel(o.c)) + '</b>' + (o.c.bill ? '<div class="note">帳合先 ' + esc(o.c.bill['取引先名']) + '</div>' : '') },
  { k: 'bill', label: '帳合先', val: (o) => (o.c.bill ? o.c.bill['取引先名'] : '') },
  { k: 'sum', label: '内容', val: (o) => o.summary },
  { k: 'amt', label: '金額（税込）', r: true, val: (o) => o.yenGross, html: (o) => money(o.gross, o['通貨']) },
  { k: 'next', label: '次の作業', val: (o) => o.step, html: (o) => '<span class="pill nw ' + ({ unshipped: '', uninvoiced: 'amber', unpaid: 'amber', done: 'green' }[o.status] || '') + '">' + ORDER_NEXT[o.status] + '</span>' },
  { k: 'due', label: '期日', val: (o) => (o.act ? o.act['期日'] : '9'), html: (o) => { if (!o.act) return ''; const dd = actDue(o.act); return '<span class="nw due-' + ({ red: 'red', amber: 'amber' }[dd.cls] || 'normal') + '">' + esc(dd.label) + '</span>'; } },
  { k: 'inv', label: '請求番号', val: (o) => (o.inv ? o.inv['請求番号'] : '') }
];
function orderGroups(list, by) {
  const G = {};
  list.forEach((o) => {
    const c = by === 'bill' ? o.billTo : o.c; const key = by === 'bill' ? (o.c.bill ? o.c['帳合先'] : o['取引先']) : o['取引先'];
    const g = G[key] || (G[key] = { key, c, orders: [], total: 0, unpaid: 0, last: '', subs: {} });
    g.orders.push(o); if (!o.cancel) { g.total += o.yen; if (o.status === 'unpaid') g.unpaid += o.yenGross; }
    if ((o['受注日'] || '') > g.last) g.last = o['受注日'] || '';
    if (by === 'bill' && o.c.bill) g.subs[o.c['取引先名']] = 1;
  });
  return Object.keys(G).map((k) => G[k]).sort((a, b) => b.last.localeCompare(a.last));
}
function orderListHtml() {
  const list = filteredOrders();
  if (ui.orderView === 'list') {
    if (isPC()) return tableHtml('orders', ORDER_COLS, list.slice(0, 300).map((o) => Object.assign(o, { _dim: o.cancel })), (o) => '#/order/' + encodeURIComponent(o['受注ID']));
    return list.slice(0, 150).map(orderCard).join('') || '<div class="empty">該当する受注はありません</div>';
  }
  const gs = orderGroups(list, ui.orderView);
  if (!gs.length) return '<div class="empty">該当する受注はありません</div>';
  return gs.map((g) => {
    const open = ui.openGroup === ui.orderView + ':' + g.key;
    const subs = Object.keys(g.subs);
    return '<div class="grp card' + (open ? ' open' : '') + '"><button class="grp-h" data-act="ogroup" data-v="' + esc(ui.orderView + ':' + g.key) + '">' +
      '<span class="grp-n"><b>' + esc(custLabel(g.c)) + '</b>' + (ui.orderView === 'cust' && g.c.bill ? '<span class="note">帳合先 ' + esc(g.c.bill['取引先名']) + '</span>' : '') + (subs.length ? '<span class="note">' + esc(subs.join('、')) + '</span>' : '') + '</span>' +
      '<span class="grp-s"><span>' + g.orders.length + '件</span><b>' + yen(g.total) + '</b>' + (g.unpaid ? '<span class="due-red">未入金 ' + yen(g.unpaid) + '</span>' : '<span class="muted">未入金なし</span>') + '</span><span class="grp-x">' + (open ? '▲' : '▼') + '</span></button>' +
      (open ? '<div class="grp-b">' + (isPC() ? tableHtml('orders', ORDER_COLS.filter((c) => c.k !== 'bill' && c.k !== 'cust' || ui.orderView === 'bill' && c.k === 'cust'), g.orders.map((o) => Object.assign(o, { _dim: o.cancel })), (o) => '#/order/' + encodeURIComponent(o['受注ID'])) : g.orders.map(orderCard).join('')) + '</div>' : '') + '</div>';
  }).join('');
}
function boSeg() { return '<div class="seg"><button class="' + (ui.boTab === 'o' ? 'on' : '') + '" data-act="botab" data-v="o">受注</button><button class="' + (ui.boTab === 'p' ? 'on' : '') + '" data-act="botab" data-v="p">発注</button></div>'; }
function viewOrders() {
  if (ui.boTab === 'p') return viewPurchases();
  const chip = ORDER_CHIPS.find((c) => c[0] === ui.orderChip) || ORDER_CHIPS[0];
  const chips = ORDER_CHIPS.map((c) => '<button class="chip' + (c[0] === chip[0] ? ' on' : '') + '" data-act="ochip" data-v="' + c[0] + '">' + c[1] + ' ' + D.orders.filter(c[2]).length + '</button>').join('');
  const views = [['list', '一覧'], ['cust', '取引先ごと'], ['bill', '帳合先ごと']];
  const seg = '<div class="seg light">' + views.map((v) => '<button class="' + (ui.orderView === v[0] ? 'on' : '') + '" data-act="oview" data-v="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>';
  return top('受発注ボード', { extra: boSeg() }) + '<main class="view wide" style="gap:12px">' +
    '<div class="chips">' + chips + '</div><div class="toolbar"><input class="search" type="search" placeholder="取引先・受注番号・商品・請求番号・追跡番号で検索" value="' + esc(ui.orderQ) + '" data-input="orderQ">' + orderSortSel() + seg + '</div>' +
    '<div id="olist" style="display:flex;flex-direction:column;gap:12px">' + orderListHtml() + '</div>' +
    '<button class="btn primary narrow-btn" data-act="open" data-href="#/new-order">＋ 受注を登録</button></main>';
}
function viewOrder(id) {
  const o = D.orders.find((x) => x['受注ID'] === id);
  if (!o) return top('受注', { back: true }) + '<main class="view"><div class="empty">受注が見つかりません</div></main>';
  const cur = o['通貨'] || 'JPY'; const overseas = o.c['国'] && o.c['国'] !== 'JP';
  const t = todayStr();
  let actionHtml = '';
  if (!o.cancel) {
    if (o.status === 'unshipped') { const split = hasLineShip(o);
      actionHtml = '<div class="inline-form form" id="shipform" data-id="' + esc(id) + '"><b style="font-size:14px">出荷を記録</b><div class="two"><label>出荷日<input type="date" id="f_date" value="' + t + '"></label><label>追跡番号（任意）<input id="f_track" value="' + esc(o['追跡番号']) + '"></label></div><label>出荷元<select id="f_from" data-id="' + esc(id) + '">' + shipFromOpts(o['出荷元']) + '</select></label>' +
        (o.lines.length > 1 || split ? '<label class="check"><input type="checkbox" id="f_split"' + (split ? ' checked' : '') + '>品目ごとに出荷元・追跡番号を分ける（一部の品目だけ産地直送など）</label><div id="f_lines" class="shiplines' + (split ? '' : ' hidden') + '">' + shipLinesHtml(o) + '</div>' : '') +
        '<div id="f_shipnote">' + shipStockNote(o) + '</div><button class="btn primary" data-act="ship" data-id="' + esc(id) + '">出荷を記録する</button></div>'; }
    if (o.status === 'uninvoiced') {
      actionHtml = '<div class="inline-form form"><b style="font-size:14px">請求を記録</b><label>請求日<input type="date" id="f_date" value="' + t + '"></label>' +
        '<div class="note">請求書PDFを' + esc(o.billTo['取引先名']) + ' 宛て（' + (overseas ? '英語' : '日本語') + '）で作り、Googleドライブに保存します。支払条件は' + esc(payLabel(o.c)) + (o.c.bill ? '（帳合先の条件）' : '') + 'で、今日付けで請求すると支払期日は' + ymd(dueFrom(t, o.c)) + 'になります。' + (cur === 'EUR' ? '為替レートは請求日時点のEUR/JPYを自動で記録します。' : '') + '</div>' +
        '<button class="btn primary" data-act="invoice" data-id="' + esc(id) + '">請求を記録する</button></div>';
    }
    if (o.status === 'unpaid') actionHtml = '<div class="inline-form form"><b style="font-size:14px">入金を記録</b><div class="two"><label>入金日<input type="date" id="f_date" value="' + t + '"></label><label>入金額（' + cur + '）<input type="number" step="any" inputmode="decimal" id="f_amount" value="' + (Math.round(o.gross * 100) / 100) + '"></label></div><button class="btn primary" data-act="pay" data-id="' + esc(id) + '">入金を記録する</button></div>';
  }
  const undoStep = { uninvoiced: 'ship', unpaid: 'invoice', done: 'payment' }[o.status];
  const kv = [['取引先', '<a href="#/customer/' + encodeURIComponent(o['取引先']) + '">' + esc(custLabel(o.c)) + '</a>']].concat(o.c.bill ? [['帳合先（請求書の宛先）', '<a href="#/customer/' + encodeURIComponent(o.c['帳合先']) + '">' + esc(o.c.bill['取引先名']) + '</a>']] : []).concat([ ['受注日', ymd(o['受注日'])], ['出荷元', esc(fromLabel(o)) + (hasLineShip(o) ? '<span class="note" style="display:block">品目ごとの出荷元は明細に表示</span>' : '')], ['出荷予定日', ymd(o['出荷予定日'])], ['出荷日', ymd(o['出荷日'])], ['追跡番号', trackingsOf(o).length ? trackingsOf(o).map(esc).join('<br>') : '—'], ['請求日', ymd(o['請求日'])]]);
  if (cur === 'EUR') kv.push(['為替レート', o['為替レート'] ? esc(o['為替レート']) + ' 円/ユーロ' : '—']);
  kv.push(['支払期日', ymd(o['支払期日'])], ['入金日', ymd(o['入金日'])], ['入金額', o['入金額'] !== '' && o['入金額'] != null ? money(o['入金額'], cur) : '—'], ['登録者', esc(o['登録者'] || '—')]);
  const split = hasLineShip(o);
  const lines = o.lines.map((l) => { const p = D.pMap[l['商品']] || {}; const tr = l['追跡番号'] || (o['出荷日'] ? o['追跡番号'] : '');
    return '<tr><td>' + esc(p['商品名'] || l['商品']) + (split ? '<div class="note">' + esc(lineFrom(o, l)) + (tr ? '・追跡 ' + esc(tr) : '') + '</div>' : '') + '</td><td class="r">' + qtyFmt(l['数量']) + esc(p['単位'] || '') + ' × ' + money(l['単価'], cur) + '</td><td class="r">' + money(num(l['数量']) * num(l['単価']), cur) + '</td></tr>'; }).join('');
  ui.editOrderId = ui.edit ? id : null;
  const editForm = ui.edit ? orderLinesEditor(o) + '<section class="card pad form"><b style="font-size:14px">日付・出荷元・メモ</b><div class="two"><label>出荷予定日<input type="date" id="e_plan" value="' + esc(o['出荷予定日']) + '"></label><label>出荷元<select id="e_from">' + shipFromOpts(o['出荷元']) + '</select></label></div>' +
    '<div class="two"><label>追跡番号<input id="e_track" value="' + esc(o['追跡番号']) + '"></label><label>支払期日<input type="date" id="e_due" value="' + esc(o['支払期日']) + '"></label></div><label>メモ<textarea id="e_memo">' + esc(o['メモ']) + '</textarea></label>' +
    '<div class="btns"><button class="btn ghost" data-act="editoff">やめる</button><button class="btn primary" data-act="saveorder" data-id="' + esc(id) + '">保存する</button></div></section>' : '';
  return top(o.no + '　' + (o.c['取引先名'] || ''), { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><div class="h2row"><b>' + esc(custLabel(o.c)) + '</b><b style="font-size:17px">' + money(o.gross, cur) + '<small class="note" style="font-weight:400"> ' + (o.exempt ? '免税' : '税込') + '</small></b></div>' +
    (cur !== 'JPY' ? '<div class="note" style="text-align:right">円換算 ' + yen(o.yenGross) + (o['為替レート'] ? '' : '（最新レートで概算）') + '</div>' : '') + stepsHtml(o) +
    (o.act ? '<div class="nextline"><span class="muted">次の作業</span><span class="due-' + ({ red: 'red', amber: 'amber' }[actDue(o.act).cls] || 'normal') + '">' + esc(actDue(o.act).label) + '</span><span>' + esc(o.act['作業']) + '</span></div>' : '') + '</section>' +
    (actionHtml ? '<section class="card">' + actionHtml + '</section>' : '') + editForm +
    (ui.edit ? '' : '<section class="card"><table class="lines">' + lines + taxRows(o.tx, (v) => money(v, cur)) + '</table></section>') +
    invMismatch(o) + invoiceCard(o) +
    '<section class="card kv">' + kv.map((x) => '<div><span>' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') + '</section>' +
    (o['メモ'] ? '<section class="card memo">' + esc(o['メモ']) + '</section>' : '') +
    '<div class="btns">' + (ui.edit ? '' : '<button class="btn ghost" data-act="editon">内容を編集</button>') + (undoStep && !o.cancel ? '<button class="btn ghost" data-act="undo" data-id="' + esc(id) + '" data-step="' + undoStep + '">直前の工程を取り消す</button>' : '') +
    '<button class="btn danger" data-act="cancel" data-id="' + esc(id) + '" data-v="' + (o.cancel ? '0' : '1') + '">' + (o.cancel ? 'キャンセルを取り消す' : 'キャンセルにする') + '</button>' +
    '<button class="btn danger" data-act="delorder" data-id="' + esc(id) + '">受注を削除</button></div>' +
    '</main>';
}

function invoiceCard(o) {
  if (!o['請求日'] || o.cancel && !o.inv) return '';
  const invs = D.invByOrder[o['受注ID']] || [];
  if (!invs.length) return '<section class="card pad form" style="gap:10px"><div class="h2row"><b style="font-size:14px">請求書</b><span class="note">まだ作っていません</span></div>' +
    '<div class="note">宛先：' + esc(o.billTo['取引先名']) + '（' + (o.c['国'] && o.c['国'] !== 'JP' ? '英語' : '日本語') + '）</div>' +
    '<button class="btn primary" data-act="invissue" data-id="' + esc(o['受注ID']) + '">請求書PDFを作る</button></section>';
  const v = invs[0]; const cur = v['通貨'] || 'JPY';
  const old = invs.slice(1).map((x) => '<button class="linkbtn" data-act="invpdf" data-id="' + esc(x['請求書ID']) + '">第' + esc(x['版']) + '版（' + esc(x['作成日時']) + '）</button>').join('、');
  return '<section class="card pad form" style="gap:10px"><div class="h2row"><b style="font-size:14px">請求書 ' + esc(v['請求番号']) + (num(v['版']) > 1 ? '（第' + esc(v['版']) + '版）' : '') + '</b><b>' + money(v['合計'], cur) + '</b></div>' +
    '<div class="note">宛先 ' + esc(v['宛先']) + '・' + (v['言語'] === 'en' ? '英語' : '日本語') + '・作成 ' + esc(v['作成日時']) + (v['作成者'] ? '（' + esc(v['作成者']) + '）' : '') + '</div>' +
    (v['言語'] !== 'en' ? '<div class="note">小計 8% ' + yen(v['小計8']) + '・10% ' + yen(v['小計10']) + '／消費税 8% ' + yen(v['消費税8']) + '・10% ' + yen(v['消費税10']) + '</div>' : '') +
    '<div class="btns"><button class="btn primary" data-act="invpdf" data-id="' + esc(v['請求書ID']) + '">PDFを開く</button><button class="btn" data-act="invmail" data-id="' + esc(v['請求書ID']) + '">Gmailの下書きを作る</button></div>' +
    '<button class="btn ghost" data-act="invissue" data-id="' + esc(o['受注ID']) + '" data-re="1">内容を直して作り直す（第' + (num(v['版']) + 1) + '版）</button>' +
    (old ? '<div class="note">以前の版：' + old + '</div>' : '') + '</section>';
}
async function openInvoicePdf(id) {
  // iPhone では await の後に新しいタブを開けないため、先に空のタブを開いておく
  const w = window.open('', '_blank');
  if (w) w.document.write('<p style="font-family:sans-serif;padding:24px">請求書を読み込んでいます…</p>');
  busy(true, '請求書を読み込んでいます…');
  try {
    const r = await api('getInvoicePdf', { id });
    const bin = atob(r.base64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    busy(false);
    if (w) w.location.href = url;
    else { const a = document.createElement('a'); a.href = url; a.download = r.name || 'invoice.pdf'; document.body.appendChild(a); a.click(); a.remove(); }
  } catch (e) { busy(false); if (w) w.close(); if (e.message !== 'auth') alert(e.message); }
}
async function draftInvoiceMail(id) {
  if (!confirm('この請求書を添付したGmailの下書きを作ります（送信はしません）')) return;
  busy(true, '下書きを作っています…');
  try {
    const r = await api('draftInvoiceMail', { id }); busy(false);
    alert('Gmailの下書きを作りました。' + (r.to ? '宛先：' + r.to : '取引先のメールアドレスが未登録のため、宛先は空です。') + '\nポータルの管理アカウントのGmailで、内容を確認してから送信してください。');
  } catch (e) { busy(false); if (e.message !== 'auth') alert(e.message); }
}
function shipStockNote(o, def, over) {
  const need = shipNeed(o, def, over); const ks = Object.keys(need);
  const direct = o.lines.filter((l) => lineFrom(o, l, def, over) === DIRECT && isStockItem(D.pMap[l['商品']]));
  if (!ks.length) return direct.length ? '<div class="note">' + (direct.length === o.lines.length ? 'すべての品目が産地直送です。' : '産地直送の品目は') + '出荷を記録しても在庫は減りません。</div>' : '';
  const locs = [...new Set(ks.map((k) => k.split('|')[1]))];
  const short = ks.filter((k) => { const g = D.sMap[k]; return (g ? g.qty : 0) < need[k]; });
  return '<div class="note">出荷すると、' + esc(locs.join('、')) + ' の在庫から自動で差し引きます。' + (direct.length ? '産地直送の品目（' + direct.map((l) => esc((D.pMap[l['商品']] || {})['商品名'])).join('、') + '）は減りません。' : '') + '</div>' +
    (short.length ? '<div class="warnbox">' + short.map((k) => { const [pid, loc] = k.split('|'); const g = D.sMap[k]; return esc((D.pMap[pid] || {})['商品名']) + '：' + esc(loc) + 'の在庫 ' + qtyFmt(g ? g.qty : 0) + unitOf(pid) + '（必要 ' + qtyFmt(need[k]) + unitOf(pid) + '）'; }).join('<br>') + '<br>在庫が足りません。このまま出荷を記録すると、足りない分は「ロットなし」の在庫がマイナスになります。産地から直接送った品目は、出荷元を「産地直送」にしてから記録してください。</div>' : '');
}
/** 品目ごとの出荷元の選択肢（空欄＝受注の出荷元と同じ） */
function lineFromOpts(sel) { return '<option value="">受注と同じ</option>' + CONFIG.LOCATIONS.concat([DIRECT]).map((l) => '<option value="' + esc(l) + '"' + (l === sel ? ' selected' : '') + '>' + esc(l) + '</option>').join(''); }
/** 出荷の記録：品目ごとの出荷元と追跡番号 */
function shipLinesHtml(o) {
  return o.lines.map((l) => { const p = D.pMap[l['商品']] || {};
    return '<div class="shipline" data-lid="' + esc(l['明細ID']) + '"><b>' + esc(p['商品名'] || l['商品']) + ' <span class="note">' + qtyFmt(l['数量']) + esc(p['単位'] || '') + '</span></b>' +
      '<div class="two"><label>出荷元<select class="sl_from">' + lineFromOpts(l['出荷元'] && l['出荷元'] !== o['出荷元'] ? l['出荷元'] : '') + '</select></label><label>追跡番号<input class="sl_track" value="' + esc(l['追跡番号']) + '" placeholder="空欄なら共通の番号"></label></div></div>'; }).join('');
}
function shipOver() { const over = {}; document.querySelectorAll('#f_lines .shipline').forEach((el) => { over[el.dataset.lid] = el.querySelector('.sl_from').value; }); return document.getElementById('f_split') && document.getElementById('f_split').checked ? over : null; }

/* ---------- 受注の明細の編集 ---------- */
function lineHtmlV(i, l) {
  let h = lineHtml(i).replace('<div class="line-item" data-line="' + i + '">', '<div class="line-item" data-line="' + i + '" data-auto="0">');
  const pid = l['商品'];
  if (h.indexOf('value="' + esc(pid) + '">') >= 0) h = h.replace('value="' + esc(pid) + '">', 'value="' + esc(pid) + '" selected>');
  else h = h.replace('<option value="">選択</option>', '<option value="">選択</option><option value="' + esc(pid) + '" selected>' + esc((D.pMap[pid] || {})['商品名'] || pid) + '</option>');
  h = h.replace('<select class="l_from">' + lineFromOpts('') + '</select>', '<select class="l_from">' + lineFromOpts(l['出荷元'] || '') + '</select>').replace('class="l_track"', 'class="l_track" value="' + esc(l['追跡番号'] || '') + '"');
  return h.replace('class="l_q"', 'class="l_q" value="' + esc(l['数量']) + '"').replace('class="l_u"', 'class="l_u" value="' + esc(l['単価']) + '"');
}
function orderLinesEditor(o) {
  const warn = [];
  if (o['出荷日']) warn.push('出荷済みです。明細や出荷元を変えて保存すると、在庫の差し引きも新しい内容でやり直します。');
  if (o['請求日']) warn.push('請求書は自動では変わりません。保存したあとに、請求書を新しい明細で作り直すか聞きます。');
  if (o['入金日']) warn.push('入金済みの受注です。入金額は変わりません。');
  return '<section class="card pad form" id="oe_form"><b style="font-size:14px">明細（単価は税抜）</b>' + (warn.length ? '<div class="warnbox">' + warn.join('<br>') + '</div>' : '') +
    '<label class="check"><input type="checkbox" class="splitchk" data-for="oe_lines"' + (hasLineShip(o) ? ' checked' : '') + '>品目ごとに出荷元・追跡番号を分ける（一部の品目だけ産地直送など）</label>' +
    '<div id="oe_lines" class="edit' + (hasLineShip(o) ? ' split' : '') + '" style="display:flex;flex-direction:column;gap:10px">' + (o.lines.length ? o.lines.map((l, i) => lineHtmlV(i, l)).join('') : lineHtml(0)) + '</div>' +
    '<button class="btn ghost" data-act="addline" style="min-height:40px">＋ 商品を追加（配送料など）</button>' +
    '<div class="sumbox"><span class="note" id="oe_note">合計</span><b id="oe_total"></b></div></section>';
}
function updOrderEdit() {
  const o = D.orders.find((x) => x['受注ID'] === ui.editOrderId); if (!o) return;
  const cur = o['通貨'] || 'JPY';
  document.querySelectorAll('#oe_lines .line-item').forEach((el) => { const p = D.pMap[el.querySelector('.l_p').value]; el.querySelector('.l_q').placeholder = p ? (p['単位'] || '') : ''; el.querySelector('.l_u').placeholder = cur === 'EUR' ? '€' : '¥'; el.querySelector('.l_unit').textContent = ''; });
  const t = taxOf(formLines('#oe_lines'), o.exempt);
  document.getElementById('oe_total').textContent = money(t.gross, cur);
  document.getElementById('oe_note').innerHTML = t.exempt ? '合計（' + cur + '、輸出のため免税）' : '合計（税込）<span style="display:block">税抜 ' + money(t.sub, cur) + '＋消費税 ' + money(t.tax, cur) + '</span>' + (Math.abs(t.gross - o.gross) >= 0.005 ? '<span style="display:block;color:var(--amber)">変更前 ' + money(o.gross, cur) + '</span>' : '');
}
function invMismatch(o) {
  if (!o.inv || o.cancel || ui.edit) return '';
  const cur = o.inv['通貨'] || o['通貨'] || 'JPY';
  if (Math.abs(num(o.inv['合計']) - o.gross) < (cur === 'EUR' ? 0.005 : 1)) return '';
  return '<div class="warnbox">請求書 ' + esc(o.inv['請求番号']) + '（第' + esc(o.inv['版']) + '版）の合計 ' + money(o.inv['合計'], cur) + ' と、今の明細の合計 ' + money(o.gross, cur) + ' が違います。明細を直したときは、下の「内容を直して作り直す」で請求書を作り直してください。</div>';
}
async function saveOrderEdit(id) {
  const o = D.orders.find((x) => x['受注ID'] === id); if (!o) return;
  const fields = { '出荷予定日': val('e_plan'), '出荷元': val('e_from'), '追跡番号': val('e_track'), '支払期日': val('e_due'), 'メモ': val('e_memo') };
  const split = document.getElementById('oe_lines').classList.contains('split');
  const lines = [...document.querySelectorAll('#oe_lines .line-item')].map((el) => ({ productId: el.querySelector('.l_p').value, qty: el.querySelector('.l_q').value, price: el.querySelector('.l_u').value || 0, from: split ? el.querySelector('.l_from').value : '', tracking: split ? el.querySelector('.l_track').value.trim() : '' })).filter((l) => l.productId || num(l.qty));
  if (lines.some((l) => !l.productId || !(num(l.qty) > 0))) { alert('商品と数量が入っていない行があります。不要な行は × で消してください'); return; }
  if (!lines.length) { alert('明細を1行以上入れてください'); return; }
  const key = (a) => a.map((l) => [l.productId, num(l.qty), num(l.price), l.from || '', l.tracking || ''].join('|')).join(';');
  const linesChanged = key(lines) !== key(o.lines.map((l) => ({ productId: l['商品'], qty: l['数量'], price: l['単価'], from: l['出荷元'] || '', tracking: l['追跡番号'] || '' })));
  const amountsChanged = lines.map((l) => [l.productId, num(l.qty), num(l.price)].join('|')).join(';') !== o.lines.map((l) => [l['商品'], num(l['数量']), num(l['単価'])].join('|')).join(';');
  const shipChanged = o['出荷日'] && fields['出荷元'] !== o['出荷元'];
  if (!linesChanged && !shipChanged) { if (await write('updateOrder', { id, fields }, '保存しました')) { ui.edit = false; render(); } return; }
  busy(true);
  try {
    const data = await api('saveOrder', { id, fields, lines: linesChanged ? lines : null });
    ui.lastWrite = data; setData(data, true); busy(false); ui.edit = false; render(); toast('保存しました');
    const n = D.orders.find((x) => x['受注ID'] === id);
    if (amountsChanged && n && n.inv && !n.cancel && confirm('明細を変えたので、請求書（' + n.inv['請求番号'] + '）を新しい明細で作り直しますか（第' + (num(n.inv['版']) + 1) + '版を作ります）')) await write('issueInvoice', { id }, '請求書を作り直しました', '請求書を作り直しています…');
  } catch (e) {
    busy(false);
    if (/不明な操作/.test(e.message)) alert('明細の変更を保存する機能は、サーバー側の更新がまだ済んでいません。明細は元のままです。日付・出荷元・メモだけを保存する場合は、明細を元に戻してから保存してください。');
    else if (e.message !== 'auth') alert(e.message);
  }
}

/* ---------- 受注フォーム ---------- */
function viewOrderForm(cid) {
  const cs = D.customers.slice().sort((a, b) => (a['取引先名'] || '').localeCompare(b['取引先名'] || '', 'ja'));
  const opts = '<option value="">選んでください</option><option value="__new">＋ 新しい取引先を登録</option>' + cs.map((c) => '<option value="' + esc(c['取引先ID']) + '"' + (c['取引先ID'] === cid ? ' selected' : '') + '>' + esc(custLabel(c)) + '</option>').join('');
  return top('受注を登録', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="oform">' +
    '<label>取引先<input class="search" style="height:40px" placeholder="取引先名で絞り込み" id="of_cq"><select id="of_c">' + opts + '</select></label>' +
    '<div class="subform hidden" id="of_newc"><b>新しい取引先（取引先マスタにも登録されます）</b><label>取引先名<input id="nc_name" placeholder="例：Cafe Graz"></label>' +
    '<div class="two"><label>国<select id="nc_country">' + countryOpts('JP') + '</select></label><label>通貨<select id="nc_cur"><option>JPY</option><option>EUR</option></select></label></div>' +
    '<div class="two"><label>区分<select id="nc_kind">' + ['', 'カフェ', '卸', '小売', '個人', 'その他'].map((x) => '<option value="' + x + '">' + (x || '未設定') + '</option>').join('') + '</select></label><span></span></div>' + payFields('', 30, 'data-n') +
    '<label>先方の担当者・メール（任意）<input id="nc_contact" placeholder="例：山田さん yamada@example.com"></label></div>' +
    '<div id="of_lines" style="display:flex;flex-direction:column;gap:10px"></div><button class="btn ghost" data-act="addline" style="min-height:40px">＋ 商品を追加</button>' +
    '<div class="sumbox"><span class="note" id="of_curnote">合計（税込）</span><b id="of_total">¥0</b></div><div class="note">単価は税抜で入れてください。消費税は商品マスタの税率で計算します（海外の取引先は免税）。</div>' +
    '<div class="two"><label>出荷予定日<input type="date" id="of_plan" value="' + addDays(todayStr(), 3) + '"></label><label>出荷元<select id="of_from">' + shipFromOpts(CONFIG.LOCATIONS[0]) + '</select></label></div>' +
    '<label class="check"><input type="checkbox" class="splitchk" data-for="of_lines">品目ごとに出荷元を分ける（一部の品目だけ産地直送など）</label>' +
    '<label>メモ（任意）<textarea id="of_memo" placeholder="納品先、条件など"></textarea></label></section>' +
    '<div class="infobox" id="of_preview"></div><button class="btn primary" data-act="createorder">登録する</button></main>';
}
/** 受注の商品の選択肢：取引先を選んでいるときは、その取引先が前に注文した商品を先頭に出す */
function orderProdOpts(cid, pid) {
  const ps = D.products.filter((p) => truthy(p['販売中']) || p['販売中'] === '' || p['商品ID'] === pid).sort(byPName);
  const last = {};
  if (cid) D.orders.forEach((o) => { if (o['取引先'] !== cid || o.cancel || o['受注ID'] === ui.editOrderId) return; (o.lines || []).forEach((l) => { if (!last[l['商品']] || o['受注日'] > last[l['商品']]) last[l['商品']] = o['受注日'] || ' '; }); });
  const past = ps.filter((p) => last[p['商品ID']]).sort((a, b) => last[b['商品ID']].localeCompare(last[a['商品ID']]) || byPName(a, b));
  const rest = ps.filter((p) => !last[p['商品ID']] && (!isLow(p) || p['商品ID'] === pid)), low = ps.filter((p) => !last[p['商品ID']] && isLow(p) && p['商品ID'] !== pid);
  return '<option value="">選択</option>' + (past.length ? pGroup('この取引先が前に注文した商品', past, pid) + pGroup('ほかの商品', rest, pid) : rest.map((p) => pOpt(p, pid)).join('')) + pGroup('利用見込みが低い商品', low, pid);
}
function formCustId() { const s = document.getElementById('of_c'); if (s) return s.value && s.value !== '__new' ? s.value : ''; const o = ui.editOrderId && D.orders.find((x) => x['受注ID'] === ui.editOrderId); return o ? o['取引先'] : ''; }
function lineHtml(i, cur) {
  return '<div class="line-item" data-line="' + i + '"><label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">商品<select class="l_p">' + orderProdOpts(formCustId(), '') + '</select></label>' +
    '<label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">数量<input class="l_q" type="number" step="any" inputmode="decimal"></label>' +
    '<label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">単価<input class="l_u" type="number" step="any" inputmode="decimal"><span class="l_unit"></span></label><button class="x" data-act="rmline" aria-label="削除">×</button>' +
    '<div class="l_shipw"><label>この品目の出荷元<select class="l_from">' + lineFromOpts('') + '</select></label><label class="l_trackw">この品目の追跡番号<input class="l_track"></label></div></div>';
}
/* 取引先の絞り込み：iPhone は option の hidden が効かないため、候補を作り直す */
function filterCustSelect(text) {
  const q = text.trim().toLowerCase(); const sel = document.getElementById('of_c'); const prev = sel.value;
  const cs = D.customers.slice().sort((a, b) => (a['取引先名'] || '').localeCompare(b['取引先名'] || '', 'ja'));
  const hit = q ? cs.filter((c) => custLabel(c).toLowerCase().indexOf(q) >= 0) : cs;
  sel.innerHTML = '<option value="">' + (q ? (hit.length ? '候補 ' + hit.length + '件' : '該当する取引先がありません') : '選んでください') + '</option><option value="__new">＋ 新しい取引先を登録</option>' +
    hit.map((c) => '<option value="' + esc(c['取引先ID']) + '">' + esc(custLabel(c)) + '</option>').join('');
  if (prev === '__new') sel.value = '__new';
  else if (hit.some((c) => c['取引先ID'] === prev)) sel.value = prev;
  else sel.value = q && hit.length ? hit[0]['取引先ID'] : '';
  if (sel.value !== prev) onCustChange();
}
function isNewCust() { const s = document.getElementById('of_c'); return !!s && s.value === '__new'; }
function formCust() {
  if (!document.getElementById('of_c')) { const o = ui.editOrderId && D.orders.find((x) => x['受注ID'] === ui.editOrderId); return o ? Object.assign({}, o.c, { '通貨': o['通貨'] || o.c['通貨'] }) : null; }
  if (isNewCust()) return { '取引先名': val('nc_name'), '国': val('nc_country'), '通貨': val('nc_cur'), '支払条件': val('nc_pay'), '支払サイト日数': val('nc_site') || 30 };
  return D.cMap[document.getElementById('of_c').value] || null;
}
function formCur() { const c = formCust(); return c ? (c['通貨'] || 'JPY') : 'JPY'; }
function initOrderForm() {
  const wrap = document.getElementById('of_lines'); wrap.innerHTML = lineHtml(0); onCustChange(true); updOrderForm();
}
function onCustChange(initial) {
  document.getElementById('of_newc').classList.toggle('hidden', !isNewCust());
  const c = formCust();
  if (c) document.getElementById('of_from').value = (c['国'] && c['国'] !== 'JP') ? 'Graz' : '学大';
  const cid = formCustId();
  document.querySelectorAll('#of_lines .l_p').forEach((el) => { const v = el.value; el.innerHTML = orderProdOpts(cid, v); el.value = v; });
  if (!initial) document.querySelectorAll('#of_lines .line-item').forEach((el) => setLinePrice(el));
  updOrderForm();
}
function setLinePrice(el) {
  const p = D.pMap[el.querySelector('.l_p').value]; if (!p) return;
  const c = formCust(); const cur = formCur();
  if (isPerson(c) && cur !== 'EUR' && hasV(p['小売単価（円）'])) { el.querySelector('.l_u').value = Math.round(num(p['小売単価（円）']) * 10000) / 10000; el.dataset.auto = '1'; el.dataset.retail = '1'; return; }
  el.dataset.retail = '';
  const r = tierPrice(p, el.querySelector('.l_q').value, cur);
  el.querySelector('.l_u').value = r.price === '' ? '' : Math.round(r.price * 10000) / 10000;
  el.dataset.auto = '1';
}
function formLines(sel) { return [...document.querySelectorAll(sel + ' .line-item')].map((el) => ({ '商品': el.querySelector('.l_p').value, '数量': el.querySelector('.l_q').value, '単価': el.querySelector('.l_u').value })).filter((l) => l['商品']); }
function updOrderForm() {
  if (document.getElementById('oe_lines')) { updOrderEdit(); return; }
  const cur = formCur(); let total = 0;
  document.querySelectorAll('#of_lines .line-item').forEach((el) => {
    const p = D.pMap[el.querySelector('.l_p').value];
    const tr = p ? tierPrice(p, el.querySelector('.l_q').value, cur) : null;
    el.querySelector('.l_unit').textContent = !p ? '' : el.dataset.auto === '0' ? ((tiersOf(p).length || hasV(p['小売単価（円）'])) ? '手入力' : '') : el.dataset.retail === '1' ? '小売価格' : tiersOf(p).length ? (tr.tier ? qtyFmt(tr.tier['最小数量']) + (p['単位'] || '') + '以上の価格' : '卸売の標準価格') : '';
    el.querySelector('.l_unit').title = p && tiersOf(p).length ? 'ロット価格：' + tierSummary(p) : '';
    el.querySelector('.l_q').placeholder = p ? (p['単位'] || '') : '';
    el.querySelector('.l_u').placeholder = cur === 'EUR' ? '€' : '¥';
    total += num(el.querySelector('.l_q').value) * num(el.querySelector('.l_u').value);
  });
  const c = formCust();
  const t = taxOf(formLines('#of_lines'), orderExempt(c, cur));
  document.getElementById('of_total').textContent = money(t.gross, cur);
  document.getElementById('of_curnote').innerHTML = t.exempt ? '合計（' + cur + '、輸出のため免税）' : '合計（税込）<span style="display:block">税抜 ' + money(t.sub, cur) + '＋消費税 ' + money(t.tax, cur) + '</span>';
  const plan = document.getElementById('of_plan').value;
  const overseas = c && c['国'] && c['国'] !== 'JP';
  const dueS = plan ? addDays(plan, -2) : '';
  document.getElementById('of_preview').innerHTML = '<b>登録するとネクストアクションに表示されます</b><span>' + (overseas ? '出荷準備・書類チェック' : '出荷準備') + '　期日 ' + (dueS ? md(dueS) + (dayDiff(dueS) <= 0 ? '（今日）' : '') : '—') + '</span>' + (c ? '<span class="note">通貨 ' + esc(c['通貨'] || 'JPY') + '・' + esc(payLabel(c)) + '・請求書は' + (overseas ? '英語' : '日本語') + '</span>' : '');
}
async function createOrder() {
  const sel = document.getElementById('of_c').value; const cid = sel === '__new' ? '' : sel;
  const split = document.getElementById('of_lines').classList.contains('split');
  const lines = [...document.querySelectorAll('#of_lines .line-item')].map((el) => ({ productId: el.querySelector('.l_p').value, qty: el.querySelector('.l_q').value, price: el.querySelector('.l_u').value || 0, from: split ? el.querySelector('.l_from').value : '' }));
  let newCustomer = null;
  if (sel === '__new') {
    if (!val('nc_name').trim()) { alert('新しい取引先の名前を入力してください'); return; }
    const ct = val('nc_contact').trim(); const em = (ct.match(/[^\s]+@[^\s]+/) || [''])[0];
    newCustomer = { '取引先名': val('nc_name').trim(), '国': val('nc_country'), '通貨': val('nc_cur'), '区分': val('nc_kind'), '支払条件': val('nc_pay'), '支払サイト日数': Number(val('nc_site')) || 30, '担当者名': ct.replace(em, '').trim(), 'メール': em, 'フェーズ': '取引中' };
  }
  const payload = { customerId: cid, newCustomer, currency: formCur(), shipFrom: document.getElementById('of_from').value, plannedShip: document.getElementById('of_plan').value, memo: document.getElementById('of_memo').value, lines };
  if (!cid && !newCustomer) { alert('取引先を選んでください'); return; }
  if (!lines.some((l) => l.productId && num(l.qty) > 0)) { alert('商品と数量を入力してください'); return; }
  const before = new Set(D.orders.map((o) => o['受注ID']));
  if (await write('createOrder', payload, '受注を登録しました')) {
    const n = D.orders.find((o) => !before.has(o['受注ID']));
    go(n ? '#/order/' + encodeURIComponent(n['受注ID']) : '#/orders');
  }
}

/* ================= 発注 ================= */
const PO_STEPS = ['発注', '入荷', '支払'];
const PO_STATUS = { ordered: '入荷待ち', unpaid: '支払待ち', done: '完了', cancel: 'キャンセル' };
const PO_CHIPS = [['active', '進行中', (x) => x.status === 'ordered' || x.status === 'unpaid'], ['ordered', '入荷待ち', (x) => x.status === 'ordered'], ['unpaid', '支払待ち', (x) => x.status === 'unpaid'], ['done', '完了', (x) => x.status === 'done'], ['all', 'すべて', () => true], ['cancel', 'キャンセル', (x) => x.cancel]];
function poSteps(x) {
  if (x.cancel) return '<div class="pill" style="align-self:flex-start">キャンセル</div>';
  return '<div class="steps" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + PO_STEPS.map((l, i) => '<div class="' + (i < x.step ? 'done' : i === x.step ? 'cur' : '') + '"><i></i><span>' + l + '</span></div>').join('') + '</div>';
}
function poNext(x) {
  if (!x.act) return '';
  const dd = due(x.act['期日']);
  return '<div class="nextline"><span class="muted">次の作業</span><span class="due-' + ({ red: 'red', amber: 'amber' }[dd.cls] || 'normal') + '">' + esc(dd.label) + '</span><span>' + esc(x.act['作業']) + '</span></div>';
}
function poCard(x) {
  return '<div class="ocard' + (x.cancel ? ' cancelled' : '') + '" data-act="open" data-href="#/po/' + encodeURIComponent(x['発注ID']) + '">' +
    '<div class="l1"><b>' + esc(x.sup['仕入先名']) + '</b><span class="note" style="flex:none">' + esc(x.no) + '・' + md(x['発注日']) + '</span></div>' +
    '<div class="l2"><span>' + esc(x.summary) + '</span><b>' + yen(x.gross) + '<small class="note" style="font-weight:400"> 税込</small></b></div>' + poSteps(x) + poNext(x) + '</div>';
}
// 次の作業（発注の状態から決める。色は状態と同じ）
const PO_NEXT = { ordered: '入荷確認', unpaid: '支払', done: '完了', cancel: 'キャンセル' };
const PO_COLS = [
  { k: 'no', label: '発注番号', val: (x) => x.no },
  { k: 'date', label: '発注日', val: (x) => x['発注日'] || '', html: (x) => ymd(x['発注日']) },
  { k: 'sup', label: '仕入先', val: (x) => x.sup['仕入先名'], html: (x) => '<b>' + esc(x.sup['仕入先名']) + '</b>' },
  { k: 'loc', label: '入荷先', val: (x) => x['入荷先'] || '' },
  { k: 'sum', label: '内容', val: (x) => x.summary },
  { k: 'amt', label: '金額（税込）', r: true, val: (x) => x.gross, html: (x) => yen(x.gross) },
  { k: 'next', label: '次の作業', val: (x) => x.step, html: (x) => '<span class="pill nw ' + ({ ordered: '', unpaid: 'amber', done: 'green' }[x.status] || '') + '">' + PO_NEXT[x.status] + '</span>' },
  { k: 'due', label: '期日', val: (x) => (x.act ? x.act['期日'] : '9'), html: (x) => { if (!x.act) return ''; const dd = actDue(x.act); return '<span class="nw due-' + ({ red: 'red', amber: 'amber' }[dd.cls] || 'normal') + '">' + esc(dd.label) + '</span>'; } },
  { k: 'arr', label: '入荷予定・入荷日', val: (x) => x['入荷日'] || x['入荷予定日'] || '', html: (x) => (x['入荷日'] ? '入荷 ' + ymd(x['入荷日']) : x['入荷予定日'] ? '予定 ' + ymd(x['入荷予定日']) : '—') }
];
function poListHtml() {
  const chip = PO_CHIPS.find((c) => c[0] === ui.poChip) || PO_CHIPS[0];
  const q = ui.poQ.trim().toLowerCase();
  let list = D.purchases.filter(chip[2]);
  if (q) list = list.filter((x) => (x.sup['仕入先名'] + ' ' + x.no + ' ' + x.summary).toLowerCase().indexOf(q) >= 0);
  if (chip[0] === 'active' || chip[0] === 'ordered' || chip[0] === 'unpaid') list.sort((a, b) => ((a.act || {})['期日'] || '9').localeCompare((b.act || {})['期日'] || '9'));
  if (isPC()) return tableHtml('po', PO_COLS, list.map((x) => Object.assign(x, { _dim: x.cancel })), (x) => '#/po/' + encodeURIComponent(x['発注ID']));
  return list.map(poCard).join('') || '<div class="empty">該当する発注はありません</div>';
}
function viewPurchases() {
  const chip = PO_CHIPS.find((c) => c[0] === ui.poChip) || PO_CHIPS[0];
  const chips = PO_CHIPS.map((c) => '<button class="chip' + (c[0] === chip[0] ? ' on' : '') + '" data-act="pochip" data-v="' + c[0] + '">' + c[1] + ' ' + D.purchases.filter(c[2]).length + '</button>').join('');
  return top('受発注ボード', { extra: boSeg() }) + '<main class="view wide" style="gap:12px">' +
    '<div class="chips">' + chips + '</div><div class="toolbar"><input class="search" type="search" placeholder="仕入先・発注番号・商品で検索" value="' + esc(ui.poQ) + '" data-input="poQ"></div>' +
    '<div id="plist" style="display:flex;flex-direction:column;gap:12px">' + poListHtml() + '</div>' +
    '<button class="btn primary narrow-btn" data-act="open" data-href="#/new-po">＋ 発注を登録</button></main>';
}
function viewPO(id) {
  const x = D.poMap[id];
  if (!x) return top('発注', { back: true }) + '<main class="view"><div class="empty">発注が見つかりません</div></main>';
  const t = todayStr(); const locOpts = (v) => CONFIG.LOCATIONS.map((l) => '<option' + (l === v ? ' selected' : '') + '>' + l + '</option>').join('');
  let actionHtml = '';
  if (!x.cancel && x.status === 'ordered') {
    const rows = x.lines.map((l) => { const p = D.pMap[l['商品']] || {}; const st = isStockItem(p);
      return '<div class="recv-row" data-line="' + esc(l['明細ID']) + '"><div><b>' + esc(p['商品名'] || l['商品']) + '</b><div class="note">発注 ' + qtyFmt(l['数量']) + esc(p['単位'] || '') + (st ? '' : '・在庫管理しない商品') + '</div></div>' +
        '<label>入荷数量<input class="r_q" type="number" step="any" inputmode="decimal" value="' + num(l['数量']) + '"></label>' +
        (st ? '<label>ロット（任意）<input class="r_lot" placeholder="例：2612-A"></label><label>賞味期限（任意）<input class="r_exp" type="date"></label>' : '<span></span><span></span>') + '</div>'; }).join('');
    actionHtml = '<div class="inline-form form"><b style="font-size:14px">入荷を記録（検品）</b><div class="two"><label>入荷日<input type="date" id="f_date" value="' + t + '"></label><label>入荷先<select id="f_loc">' + recvToOpts(x['入荷先'] || CONFIG.LOCATIONS[0]) + '</select></label></div>' +
      '<div class="note">届いた数量を数え、発注と違うときは入荷数量を書き換えてください。在庫管理する商品は、入荷先の在庫に仕入単価つきで入庫します（入荷先が「産地直送」のときは在庫に入れません）。支払期日は入荷日の翌月末になります（あとで変更できます）。</div>' +
      '<div class="recv">' + rows + '</div><button class="btn primary" data-act="poreceive" data-id="' + esc(id) + '">入荷を記録する</button></div>';
  }
  if (!x.cancel && x.status === 'unpaid') actionHtml = '<div class="inline-form form"><b style="font-size:14px">支払を記録</b><div class="two"><label>支払日<input type="date" id="f_date" value="' + t + '"></label><label>支払額（円、税込）<input type="number" step="any" inputmode="decimal" id="f_amount" value="' + poTaxIncl(x, true) + '"></label></div>' +
    '<div class="note">支払額の初期値は、入荷数量×仕入単価に消費税（税率ごとに切り捨て）を足した見込み額です。請求書の金額に合わせて直してください。' + (x.sup['支払条件'] ? '仕入先の支払条件：' + esc(x.sup['支払条件']) : '') + '</div>' +
    '<button class="btn primary" data-act="popay" data-id="' + esc(id) + '">支払を記録する</button></div>';
  const recvd = !!x['入荷日'];
  const lines = x.lines.map((l) => { const p = D.pMap[l['商品']] || {}; const u = p['単位'] || '';
    const rq = recvd && l['入荷数量'] !== '' ? num(l['入荷数量']) : null;
    return '<tr><td>' + esc(p['商品名'] || l['商品']) + (l['荷姿'] ? '<div class="note">' + esc(l['荷姿']) + '</div>' : '') + (recvd ? '<div class="note">入荷 ' + qtyFmt(rq) + u + (rq !== num(l['数量']) ? '（発注と差あり）' : '') + (l['ロット'] ? '・ロット ' + esc(l['ロット']) : '') + (l['賞味期限'] ? '・賞味期限 ' + ymd(l['賞味期限']) : '') + '</div>' : '') + '</td><td class="r">' + qtyFmt(l['数量']) + esc(u) + ' × ' + yen(l['単価']) + '</td><td class="r">' + yen(num(l['数量']) * num(l['単価'])) + '</td></tr>'; }).join('');
  const undo = { unpaid: 'receive', done: 'payment' }[x.status];
  const kv = [['仕入先', '<a href="#/supplier-edit/' + encodeURIComponent(x['仕入先']) + '">' + esc(x.sup['仕入先名']) + '</a>'], ['発注日', ymd(x['発注日'])], ['入荷先', esc(x['入荷先'] || '—')], ['入荷予定日', ymd(x['入荷予定日'])], ['入荷日', ymd(x['入荷日'])], ['支払期日', ymd(x['支払期日'])], ['支払日', ymd(x['支払日'])], ['支払額', x['支払額'] !== '' && x['支払額'] != null ? yen(x['支払額']) : '—'], ['登録者', esc(x['登録者'] || '—')]];
  const editForm = ui.edit ? '<section class="card pad form"><b style="font-size:14px">内容を編集</b><div class="two"><label>入荷予定日<input type="date" id="e_plan" value="' + esc(x['入荷予定日']) + '"></label><label>入荷先<select id="e_loc">' + recvToOpts(x['入荷先']) + '</select></label></div>' +
    '<label>支払期日<input type="date" id="e_due" value="' + esc(x['支払期日']) + '"></label><label>メモ<textarea id="e_memo">' + esc(x['メモ']) + '</textarea></label>' +
    '<div class="btns"><button class="btn ghost" data-act="editoff">やめる</button><button class="btn primary" data-act="savepo" data-id="' + esc(id) + '">保存する</button></div></section>' : '';
  return top(x.no + '　' + x.sup['仕入先名'], { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><div class="h2row"><b>' + esc(x.sup['仕入先名']) + '</b><b style="font-size:17px">' + yen(x.gross) + '<span class="note">（税込）</span></b></div>' + poSteps(x) + poNext(x) + '</section>' +
    (actionHtml ? '<section class="card">' + actionHtml + '</section>' : '') + editForm +
    '<section class="card"><table class="lines">' + lines + taxRows(x.tx, yen) + '</table></section>' + (x['入荷日'] ? '<div class="note">入荷数量で計算しています。</div>' : '') +
    '<section class="card kv">' + kv.map((r) => '<div><span>' + r[0] + '</span><span>' + r[1] + '</span></div>').join('') + '</section>' +
    (x['メモ'] ? '<section class="card memo">' + esc(x['メモ']) + '</section>' : '') +
    '<div class="btns">' + (ui.edit ? '' : '<button class="btn ghost" data-act="editon">内容を編集</button>') + (undo && !x.cancel ? '<button class="btn ghost" data-act="poundo" data-id="' + esc(id) + '" data-step="' + undo + '">直前の工程を取り消す</button>' : '') +
    (x.status === 'ordered' || x.cancel ? '<button class="btn danger" data-act="pocancel" data-id="' + esc(id) + '" data-v="' + (x.cancel ? '0' : '1') + '">' + (x.cancel ? 'キャンセルを取り消す' : 'キャンセルにする') + '</button>' : '') +
    '<button class="btn danger" data-act="delpo" data-id="' + esc(id) + '">発注を削除</button></div></main>';
}
/* ---------- 発注フォーム ---------- */
/** 発注の商品の選択肢：仕入先を選んでいるときは、その仕入先の商品だけを出す */
function poProdOpts(sid, pid, all) {
  const ps = D.products.filter((p) => truthy(p['販売中']) || p['販売中'] === '' || isStockItem(p) || p['商品ID'] === pid);
  let h = '<option value="">選択</option>';
  if (!sid || all) return h + pBySupplier(ps, pid, sid);
  const mineAll = ps.filter((p) => p['仕入先'] === sid).sort(byPName);
  const mine = mineAll.filter((p) => !isLow(p) || p['商品ID'] === pid), mineLow = mineAll.filter((p) => mine.indexOf(p) < 0);
  const none = ps.filter((p) => !(p['仕入先'] && D.supMap[p['仕入先']]) && (!isLow(p) || p['商品ID'] === pid)).sort(byPName);
  const cur = pid && D.pMap[pid] && mineAll.indexOf(D.pMap[pid]) < 0 && none.indexOf(D.pMap[pid]) < 0 ? [D.pMap[pid]] : [];
  h += mineAll.length ? pGroup(supName(sid) + 'の商品', mine, pid) : '<option value="" disabled>（この仕入先の商品は、商品マスタで未設定です）</option>';
  h += pGroup('選んでいる商品（ほかの仕入先）', cur, pid) + pGroup('仕入先が未設定の商品', none, pid) + pGroup(supName(sid) + 'の商品（利用見込みが低い）', mineLow, pid);
  return h + '<option value="__all">＋ ほかの仕入先の商品も表示する</option>';
}
/** 荷姿の選択肢（仕入単価表がある商品だけ） */
function packOpts(p, sel) {
  const ts = buyOf(p); if (!ts.length) return '';
  const u = p['単位'] || '';
  return '<option value="">荷姿を指定しない（標準の仕入単価）</option>' + ts.map((t) => '<option value="' + esc(t['単価表ID']) + '"' + (t['単価表ID'] === sel ? ' selected' : '') + '>' + esc(packLabel(t, u)) + '　' + yenP(t['単価']) + '/' + esc(u) + (num(t['最低個数']) ? '（' + qtyFmt(t['最低個数']) + '個から）' : '') + '</option>').join('');
}
/** 数量に合う荷姿：数量が入り目のちょうど何倍かになる中で、いちばん大きい袋（単価がいちばん安い）。最低個数に届かないときは画面に注意を出す */
function autoPack(p, qty) {
  const ts = buyOf(p); qty = num(qty); if (!ts.length || !(qty > 0)) return null;
  const n = (t) => qty / num(t['入り目']); const whole = (t) => Math.abs(n(t) - Math.round(n(t))) < 1e-6 && Math.round(n(t)) >= 1;
  return ts.find(whole) || null;
}
function poLineHtml(pid, sid) {
  const p = D.pMap[pid];
  return '<div class="line-item po-line"><label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">商品<select class="pl_p">' + poProdOpts(sid, pid) + '</select></label>' +
    '<label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">数量<input class="pl_q" type="number" step="any" inputmode="decimal"></label>' +
    '<label style="font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">仕入単価<input class="pl_u" type="number" step="any" inputmode="decimal"' + (pid && costOf(D.pMap[pid]) != null ? ' value="' + costOf(D.pMap[pid]) + '"' : '') + '></label><button class="x" data-act="rmpoline" aria-label="削除">×</button>' +
    '<label class="pl_packw' + (p && buyOf(p).length ? '' : ' hidden') + '" style="grid-column:1/-1;font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px">荷姿（見積書の単価表）<select class="pl_pack" data-auto="1">' + (p ? packOpts(p, '') : '') + '</select><span class="note pl_packnote"></span></label></div>';
}
function viewPOForm(q) {
  const pid = q.get('p') || ''; const sid = q.get('s') || (pid && D.pMap[pid] ? D.pMap[pid]['仕入先'] : '') || '';
  const sups = D.suppliers.slice().sort((a, b) => (a['仕入先名'] || '').localeCompare(b['仕入先名'] || '', 'ja'));
  const loc = q.get('l') || (ui.stockLoc !== 'all' ? ui.stockLoc : CONFIG.LOCATIONS[0]);
  return top('発注を登録', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="poform">' +
    '<label>仕入先<select id="po_s"><option value="">選んでください</option>' + sups.map((x) => '<option value="' + esc(x['仕入先ID']) + '"' + (x['仕入先ID'] === sid ? ' selected' : '') + '>' + esc(supLabel(x)) + '</option>').join('') + '</select></label>' +
    '<div id="po_lines" style="display:flex;flex-direction:column;gap:10px">' + poLineHtml(pid, sid) + '</div><button class="btn ghost" data-act="addpoline" style="min-height:40px">＋ 商品を追加</button>' +
    '<div class="sumbox"><span class="note" id="po_note">合計（税込）</span><b id="po_total">¥0</b></div><div class="note">単価は税抜で入れてください。消費税は商品マスタの税率で計算します。</div>' +
    '<div class="two"><label>入荷予定日<input type="date" id="po_plan" value="' + addDays(todayStr(), 7) + '"></label><label>入荷先<select id="po_loc">' + recvToOpts(loc) + '</select></label></div>' +
    '<label>メモ（任意）<textarea id="po_memo" placeholder="発注の方法（電話、メール）、条件など"></textarea></label></section>' +
    '<div class="infobox" id="po_info"></div><button class="btn primary" data-act="createpo">登録する</button></main>';
}
function poPackOf(line) { const s = line.querySelector('.pl_pack'); return s && s.value ? D.buyTiers.find((t) => t['単価表ID'] === s.value) || null : null; }
/** 荷姿を自分で選んでいなければ、数量に合う荷姿と単価を入れる */
function poPackAuto(line) {
  const s = line.querySelector('.pl_pack'); const p = D.pMap[line.querySelector('.pl_p').value]; if (!s || !p || !buyOf(p).length || s.dataset.auto !== '1') return;
  const t = autoPack(p, line.querySelector('.pl_q').value); s.value = t ? t['単価表ID'] : '';
  line.querySelector('.pl_u').value = t ? num(t['単価']) : (costOf(p) != null ? costOf(p) : '');
}
function refreshPOLines() {
  const sid = val('po_s');
  document.querySelectorAll('#po_lines .pl_p').forEach((el) => { const v = el.value === '__all' ? '' : el.value; el.innerHTML = poProdOpts(sid, v); el.value = v; });
}
function updPOForm() {
  const f = document.getElementById('poform'); if (!f) return;
  const sid = val('po_s'); let total = 0;
  document.querySelectorAll('#po_lines .po-line').forEach((el) => {
    const p = D.pMap[el.querySelector('.pl_p').value];
    el.querySelector('.pl_q').placeholder = p ? (p['単位'] || '') : '';
    const pn = el.querySelector('.pl_packnote'); const t = poPackOf(el);
    if (pn) { if (!t) pn.textContent = ''; else { const q = num(el.querySelector('.pl_q').value); const n = q / num(t['入り目']); const whole = Math.abs(n - Math.round(n)) < 1e-6; const mn = num(t['最低個数']);
      pn.innerHTML = !(q > 0) ? '' : (whole ? esc(packLabel(t, p['単位'])) + ' × ' + Math.round(n) + '個' : '<span style="color:var(--amber);font-weight:700">数量が ' + esc(packLabel(t, p['単位'])) + ' のちょうど何個分になっていません</span>') + (whole && mn && Math.round(n) < mn ? '<span style="color:var(--amber);font-weight:700">　最低個数（' + qtyFmt(mn) + '個）未満のため、別途送料がかかります</span>' : '') + (t['メモ'] ? '<span style="display:block">' + esc(t['メモ']) + '</span>' : ''); } }
    total += num(el.querySelector('.pl_q').value) * num(el.querySelector('.pl_u').value);
  });
  const tt = taxOf([...document.querySelectorAll('#po_lines .po-line')].map((el) => ({ '商品': el.querySelector('.pl_p').value, '数量': el.querySelector('.pl_q').value, '単価': el.querySelector('.pl_u').value })), false);
  document.getElementById('po_total').textContent = yen(tt.gross);
  document.getElementById('po_note').innerHTML = '合計（税込）<span style="display:block">税抜 ' + yen(tt.sub) + '＋消費税 ' + yen(tt.tax) + '</span>';
  const other = sid ? [...document.querySelectorAll('#po_lines .pl_p')].map((el) => D.pMap[el.value]).filter((p) => p && p['仕入先'] && D.supMap[p['仕入先']] && p['仕入先'] !== sid) : [];
  const otherHtml = other.map((p) => '<span style="color:var(--amber);font-weight:700">' + esc(p['商品名']) + ' は、商品マスタでは ' + esc(supName(p['仕入先'])) + ' の商品です。</span>').join('');
  const plan = val('po_plan');
  const sup = sid ? D.supMap[sid] : null; const lim = sup ? num(sup['送料無料の下限']) : 0;
  const ship = lim ? (total >= lim ? '<span>税抜 ' + yen(lim) + ' 以上のため、送料は無料の条件を満たしています。</span>' : '<span style="color:var(--amber);font-weight:700">あと ' + yen(lim - total) + ' で送料無料です（税抜 ' + yen(lim) + ' 以上）。</span>') : (sup && sup['送料条件'] ? '<span>送料：' + esc(sup['送料条件']) + '</span>' : '');
  const soon = sid ? D.priceChanges.filter((c) => c['仕入先'] === sid && c.future).map((c) => '<span style="color:var(--amber);font-weight:700">' + md(c['適用開始日']) + '以降の' + esc(String(c['判定基準'] || '発注日').replace(/日$/, '')) + '分から、' + esc(pcTitle(c)) + ' が ' + yenP(c.oldV * pcBasis(c)) + ' → ' + yenP(c.newV * pcBasis(c)) + '/' + esc(pcUnitLabel(c)) + ' に変わります。</span>').join('') : '';
  document.getElementById('po_info').innerHTML = '<b>登録するとネクストアクションに表示されます</b><span>入荷確認　期日 ' + (plan ? md(plan) : '—') + '</span>' + ship + soon + otherHtml;
}
async function createPO() {
  const lines = [...document.querySelectorAll('#po_lines .po-line')].map((el) => { const t = poPackOf(el); const p = D.pMap[el.querySelector('.pl_p').value]; const n = t ? num(el.querySelector('.pl_q').value) / num(t['入り目']) : 0;
    return { productId: el.querySelector('.pl_p').value, qty: el.querySelector('.pl_q').value, price: el.querySelector('.pl_u').value, pack: t ? packLabel(t, p['単位']) + (Math.abs(n - Math.round(n)) < 1e-6 ? '×' + Math.round(n) : '') : '' }; });
  const payload = { supplierId: val('po_s'), location: val('po_loc'), planned: val('po_plan'), memo: val('po_memo'), lines };
  if (!payload.supplierId) { alert('仕入先を選んでください'); return; }
  if (!lines.some((l) => l.productId && num(l.qty) > 0)) { alert('商品と数量を入力してください'); return; }
  const before = new Set(D.purchases.map((x) => x['発注ID']));
  if (await write('createPurchase', payload, '発注を登録しました')) { const n = D.purchases.find((x) => !before.has(x['発注ID'])); ui.boTab = 'p'; go(n ? '#/po/' + encodeURIComponent(n['発注ID']) : '#/orders'); }
}
async function receivePO(id) {
  const lines = [...document.querySelectorAll('.recv-row')].map((r) => ({ lineId: r.dataset.line, qty: r.querySelector('.r_q').value, lot: r.querySelector('.r_lot') ? r.querySelector('.r_lot').value.trim() : '', expiry: r.querySelector('.r_exp') ? r.querySelector('.r_exp').value : '' }));
  const x = D.poMap[id]; const diff = lines.filter((l) => { const o = x.lines.find((y) => y['明細ID'] === l.lineId); return o && num(l.qty) !== num(o['数量']); });
  if (diff.length && !confirm(diff.length + '件の商品で、入荷数量が発注数量と違います。このまま記録しますか')) return;
  await write('receivePurchase', { id, date: val('f_date'), location: val('f_loc'), lines }, '入荷を記録し、在庫に入庫しました');
}

/* ================= 営業（取引先） ================= */
function custStats(c) {
  const fy = fyStart(); const os = D.orders.filter((o) => o['取引先'] === c['取引先ID'] && !o.cancel);
  return { fy: os.filter((o) => o['請求日'] && o['請求日'].slice(0, 7) >= fy).reduce((s, o) => s + o.yen, 0), unpaid: os.filter((o) => o.status === 'unpaid').reduce((s, o) => s + o.yenGross, 0), last: os.reduce((m, o) => (o['受注日'] > m ? o['受注日'] : m), ''), n: os.length };
}
function billParents() { const ids = {}; D.customers.forEach((c) => { if (c.bill) ids[c['帳合先']] = 1; }); return Object.keys(ids).map((k) => D.cMap[k]).sort((a, b) => (a['取引先名'] || '').localeCompare(b['取引先名'] || '', 'ja')); }
function filteredCustomers() {
  const q = ui.custQ.trim().toLowerCase();
  let list = D.customers.filter((c) => !isPerson(c) && (ui.custChip === 'all' || (phaseOf(c) || 'その他') === ui.custChip));
  if (ui.custBill === '__none') list = list.filter((c) => !c.bill);
  else if (ui.custBill === '__has') list = list.filter((c) => c.bill);
  else if (ui.custBill) list = list.filter((c) => c['帳合先'] === ui.custBill || c['取引先ID'] === ui.custBill);
  if (q) list = list.filter((c) => ((c['取引先名'] || '') + ' ' + (c.bill ? c.bill['取引先名'] : '') + ' ' + (c['国'] || '') + ' ' + (COUNTRY_JA[c['国']] || '') + ' ' + (c['メモ'] || '')).toLowerCase().indexOf(q) >= 0);
  return list.map((c) => ({ c, s: custStats(c) })).sort((a, b) => (b.s.last || '').localeCompare(a.s.last || '') || (a.c['取引先名'] || '').localeCompare(b.c['取引先名'] || '', 'ja'));
}
function custCard(c, s) {
  const ph = phaseOf(c); const m = /現状: ([^\n]+)/.exec(c['メモ'] || '');
  return '<div class="ocard" data-act="open" data-href="#/customer/' + encodeURIComponent(c['取引先ID']) + '"><div class="l1"><b>' + esc(custLabel(c)) + '</b>' + (ph ? '<span class="badge">' + esc(ph) + '</span>' : '') + '</div>' + billNote(c) +
    (m ? '<span class="note" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(m[1]) + '</span>' : '') +
    '<div class="stat"><span>今年度 <b>' + man(s.fy) + '</b></span>' + (s.unpaid ? '<span>入金待ち <b style="color:var(--red)">' + yen(s.unpaid) + '</b></span>' : '') + (s.last ? '<span>最終受注 <b>' + md(s.last) + '</b></span>' : '') + '</div></div>';
}
const CUST_COLS = [
  { k: 'name', label: '取引先名', val: (x) => x.c['取引先名'] || '', html: (x) => '<b>' + esc(custLabel(x.c)) + '</b>' },
  { k: 'bill', label: '帳合先', val: (x) => (x.c.bill ? x.c.bill['取引先名'] : '') },
  { k: 'phase', label: 'フェーズ', val: (x) => phaseOf(x.c) },
  { k: 'kind', label: '区分', val: (x) => x.c['区分'] || '' },
  { k: 'fy', label: '今年度の売上', r: true, val: (x) => x.s.fy, html: (x) => (x.s.fy ? yen(x.s.fy) : '—') },
  { k: 'unpaid', label: '入金待ち', r: true, val: (x) => x.s.unpaid, html: (x) => (x.s.unpaid ? '<span class="due-red">' + yen(x.s.unpaid) + '</span>' : '—') },
  { k: 'n', label: '受注', r: true, val: (x) => x.s.n, html: (x) => x.s.n + '件' },
  { k: 'last', label: '最終受注', val: (x) => x.s.last || '', html: (x) => ymd(x.s.last) }
];
function custListHtml() {
  const list = filteredCustomers();
  const href = (x) => '#/customer/' + encodeURIComponent(x.c['取引先ID']);
  if (ui.custView === 'bill') {
    // 帳合先ごと：帳合先の下に、その帳合先を通す取引先を並べる
    const byParent = {}; const roots = [];
    list.forEach((x) => { if (x.c.bill) (byParent[x.c['帳合先']] = byParent[x.c['帳合先']] || []).push(x); else roots.push(x); });
    Object.keys(byParent).forEach((pid) => { if (!roots.some((x) => x.c['取引先ID'] === pid)) roots.push({ c: D.cMap[pid], s: custStats(D.cMap[pid]), _ghost: true }); });
    const parents = roots.filter((x) => byParent[x.c['取引先ID']]).sort((a, b) => (a.c['取引先名'] || '').localeCompare(b.c['取引先名'] || '', 'ja'));
    const singles = roots.filter((x) => !byParent[x.c['取引先ID']] && !x._ghost);
    const block = (x) => { const kids = byParent[x.c['取引先ID']]; const tot = kids.reduce((s, k) => s + k.s.fy, x.s.fy);
      return '<div class="grp card open"><a class="grp-h" href="' + href(x) + '"><span class="grp-n"><span class="note">帳合先</span><b>' + esc(custLabel(x.c)) + '</b></span><span class="grp-s"><span>' + kids.length + '店舗</span><b>今年度 ' + man(tot) + '</b></span></a>' +
        '<div class="grp-b">' + (isPC() ? tableHtml('cust', CUST_COLS.filter((c) => c.k !== 'bill'), kids, href) : kids.map((k) => custCard(k.c, k.s)).join('')) + '</div></div>'; };
    return parents.map(block).join('') + (singles.length ? '<p class="sec-title" style="margin-top:4px">帳合先のない取引先</p>' + (isPC() ? tableHtml('cust', CUST_COLS.filter((c) => c.k !== 'bill'), singles, href) : singles.map((x) => custCard(x.c, x.s)).join('')) : '') || '<div class="empty">該当する取引先はありません</div>';
  }
  if (isPC()) return tableHtml('cust', CUST_COLS, list, href);
  return list.map((x) => custCard(x.c, x.s)).join('') || '<div class="empty">該当する取引先はありません</div>';
}
const PHASES = ['取引中', '商談中', 'パイプライン', '失注'];
function salesSeg() {
  return '<div class="seg"><button class="' + (ui.salesTab === 'w' ? 'on' : '') + '" data-act="stab" data-v="w">卸売り営業</button><button class="' + (ui.salesTab === 'i' ? 'on' : '') + '" data-act="stab" data-v="i">個人</button><button class="' + (ui.salesTab === 'p' ? 'on' : '') + '" data-act="stab" data-v="p">プロジェクト</button></div>';
}
function viewSales() {
  if (ui.salesTab === 'p') return viewProjects();
  if (ui.salesTab === 'i') return viewPersons();
  const phases = {}; D.customers.filter((c) => !isPerson(c)).forEach((c) => { const p = phaseOf(c) || 'その他'; phases[p] = (phases[p] || 0) + 1; });
  const order = PHASES.concat(['その他']);
  const chipDefs = [['all', 'すべて', D.customers.filter((c) => !isPerson(c)).length]].concat(order.filter((p) => phases[p]).map((p) => [p, p, phases[p]]));
  return top('営業ボード', { extra: salesSeg() }) + '<main class="view wide" style="gap:12px"><div class="chips">' + chipDefs.map((x) => '<button class="chip' + (ui.custChip === x[0] ? ' on' : '') + '" data-act="cchip" data-v="' + esc(x[0]) + '">' + esc(x[1]) + ' ' + x[2] + '</button>').join('') + '</div>' +
    '<div class="toolbar"><input class="search" type="search" placeholder="取引先名・帳合先・国・メモで検索" value="' + esc(ui.custQ) + '" data-input="custQ">' +
    '<select class="search" id="cust_bill" aria-label="帳合先で絞り込み"><option value="">帳合先：すべて</option><option value="__has"' + (ui.custBill === '__has' ? ' selected' : '') + '>帳合先あり</option><option value="__none"' + (ui.custBill === '__none' ? ' selected' : '') + '>帳合先なし</option>' +
    billParents().map((b) => '<option value="' + esc(b['取引先ID']) + '"' + (ui.custBill === b['取引先ID'] ? ' selected' : '') + '>' + esc(b['取引先名']) + ' の取引先</option>').join('') + '</select>' +
    '<div class="seg light"><button class="' + (ui.custView === 'list' ? 'on' : '') + '" data-act="cview" data-v="list">一覧</button><button class="' + (ui.custView === 'bill' ? 'on' : '') + '" data-act="cview" data-v="bill">帳合先ごと</button></div></div>' +
    '<div id="clist" style="display:flex;flex-direction:column;gap:12px">' + custListHtml() + '</div>' +
    '<button class="btn primary narrow-btn" data-act="open" data-href="#/customer-edit/new">＋ 取引先・リードを追加</button></main>';
}

/* ---------- 個人のお客さま（区分「個人」） ---------- */
function isPerson(c) { return (c && c['区分']) === '個人'; }
function personList() {
  const q = (ui.perQ || '').trim().toLowerCase();
  let list = D.customers.filter(isPerson).map((c) => ({ c, s: custStats(c) }));
  if (q) list = list.filter((x) => ((x.c['取引先名'] || '') + ' ' + (x.c['メモ'] || '')).toLowerCase().indexOf(q) >= 0);
  list.sort((a, b) => (b.s.last || '').localeCompare(a.s.last || '') || (a.c['取引先名'] || '').localeCompare(b.c['取引先名'] || '', 'ja'));
  const tot = list.reduce((x, y) => x + y.s.fy, 0);
  const href = (x) => '#/customer/' + encodeURIComponent(x.c['取引先ID']);
  const cols = CUST_COLS.filter((c) => ['bill', 'phase', 'kind'].indexOf(c.k) < 0);
  return { list, tot, html: (isPC() ? tableHtml('cust', cols, list, href) : list.map((x) => custCard(x.c, x.s)).join('')) || '<div class="empty">該当する人はいません</div>' };
}
function viewPersons() {
  const r = personList(); const list = r.list, tot = r.tot, body = r.html;
  return top('営業ボード', { extra: salesSeg() }) + '<main class="view wide" style="gap:12px">' +
    '<div class="note">取引先の区分が「個人」のお客さまです。卸売り営業の一覧には出しません。今年度の売上 ' + man(tot) + '・' + list.length + '人</div>' +
    '<div class="toolbar"><input class="search" type="search" placeholder="名前・メモで検索" value="' + esc(ui.perQ || '') + '" data-input="perQ"></div>' +
    '<div id="perlist" style="display:flex;flex-direction:column;gap:12px">' + body + '</div>' +
    '<button class="btn primary narrow-btn" data-act="open" data-href="#/customer-edit/new?kind=' + encodeURIComponent('個人') + '">＋ 個人のお客さまを追加</button></main>';
}

/* ---------- プロジェクト ---------- */
const PJ_ITEMS = {
  '収入': ['カード（Square）', '現金', 'PayPay', '銀行振込', '協賛・助成', 'その他'],
  '費用': ['スタッフ参加費', '仕入・買い出し', '原料（事前仕入）', '備品', '交通・ガソリン', '会場（出店料・電源・ゴミ）', '決済手数料', '印刷', '宿泊', 'その他']
};
const yenS = (n) => (n < 0 ? '−' : '') + yen(Math.abs(n));
const yenD = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + yen(Math.abs(n));
const has = (v) => v !== '' && v != null;
function pjLines(id) { return D.pjLines[id] || []; }
function pjCalc(x) {
  const ex = (D.expByPj && D.expByPj[x['プロジェクトID']]) || { sum: 0, list: [] };
  const income = num(x['収入']), cost = num(x['費用']) + ex.sum;
  const r = { income, cost, expSum: ex.sum, expList: ex.list, result: income - cost, budget: num(x['予算']), salesPlan: num(x['売上計画']) };
  r.hasPlan = has(x['売上計画']) && has(x['予算']);
  r.planResult = r.hasPlan ? r.salesPlan - r.budget : null;
  r.diff = r.hasPlan ? r.result - r.planResult : null;
  r.limit = has(x['許容赤字']) && num(x['許容赤字']) ? -Math.abs(num(x['許容赤字'])) : null;
  r.inLimit = r.limit == null ? null : r.result >= r.limit;
  return r;
}
function pjPeriod(x) {
  if (x['開始日'] && x['期日'] && x['開始日'] !== x['期日']) return ymd(x['開始日']) + '〜' + (x['開始日'].slice(0, 4) === x['期日'].slice(0, 4) ? md(x['期日']) : ymd(x['期日']));
  return x['期日'] ? ymd(x['期日']) : x['開始日'] ? ymd(x['開始日']) + '〜' : '未設定';
}
function projectCard(x) {
  const st = x['状態'] || '進行中';
  const c = pjCalc(x);
  const dd = x['期日'] ? due(x['期日']) : null;
  let body;
  if (st === '進行中') {
    const pct = c.budget ? Math.round(c.cost / c.budget * 100) : 0;
    const warn = c.budget && pct >= 80;
    body = '<div class="stat"><span>期日 <b' + (dd && dd.over ? ' style="color:var(--red)"' : '') + '>' + pjPeriod(x) + '</b></span>' + (c.income ? '<span>収入 <b>' + yen(c.income) + '</b></span>' : '') + '</div>' +
      (c.budget ? '<div class="pbar"><i class="' + (warn ? 'warn' : '') + '" style="width:' + Math.min(pct, 100) + '%"></i></div><span class="note"' + (warn ? ' style="color:var(--amber);font-weight:700"' : '') + '>費用 ' + yen(c.cost) + '／予算 ' + yen(c.budget) + '（' + pct + '%）' + (warn ? '・予算の8割を超えました' : '') + '</span>'
        : '<span class="note">予算は未設定です</span>');
  } else {
    const any = c.income || c.cost;
    body = '<div class="stat"><span>期間 <b>' + pjPeriod(x) + '</b></span>' + (any ? '<span>収支 <b style="color:var(--' + (c.result < 0 ? 'red' : 'green') + ')">' + yenS(c.result) + '</b></span>' : '') + '</div>' +
      (any ? '<span class="note">収入 ' + yen(c.income) + '・費用 ' + yen(c.cost) +
        (c.diff != null ? '・計画より ' + yenD(c.diff) : '') +
        (c.inLimit != null ? '・許容ライン（' + yenS(c.limit) + '）' + (c.inLimit ? 'の内側' : 'を超えました') : '') + '</span>' : '<span class="note">収支は未入力です</span>');
  }
  const text = st === '進行中' ? x['メモ'] : (x['振り返り'] || x['メモ']);
  return '<div class="ocard" data-act="open" data-href="#/project/' + encodeURIComponent(x['プロジェクトID']) + '"' + (st !== '進行中' ? ' style="opacity:.75"' : '') + '>' +
    '<div class="l1"><b style="font-size:15px">' + esc(x['プロジェクト名']) + '</b><span class="badge">' + esc(st) + '</span></div>' + body +
    (text ? '<span class="note" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(String(text).split('\n')[0]) + '</span>' : '') + '</div>';
}
function sortedProjects() {
  const rank = { '進行中': 0, '完了': 1, '中止': 2 };
  return D.projects.slice().sort((a, b) => (rank[a['状態'] || '進行中'] - rank[b['状態'] || '進行中']) ||
    ((a['状態'] || '進行中') === '進行中' ? (a['期日'] || '9').localeCompare(b['期日'] || '9') : (b['期日'] || '').localeCompare(a['期日'] || '')));
}
function viewProjects() {
  const list = sortedProjects();
  return top('営業ボード', { extra: salesSeg() }) + '<main class="view" style="gap:12px">' +
    (list.map(projectCard).join('') || '<div class="empty">プロジェクトはまだありません</div>') +
    '<button class="btn primary" data-act="open" data-href="#/project-edit/new">＋ プロジェクトを追加</button></main>';
}
function pjBreakdown(id, kind, total) {
  const ls = pjLines(id).filter((l) => l['区分'] === kind).sort((a, b) => num(b['金額']) - num(a['金額']));
  if (!ls.length) return '';
  return '<p class="sec-title">' + kind + 'の内訳</p><div class="card list">' + ls.map((l) => {
    const raw = total ? num(l['金額']) / total * 100 : 0; const pct = raw >= 1 ? Math.round(raw) : Math.round(raw * 10) / 10;
    return '<div class="pj-brk"><div class="h2row"><span>' + esc(l['費目'] || '（費目なし）') + (l['メモ'] ? '<span class="note" style="display:block">' + esc(l['メモ']) + '</span>' : '') + '</span><span style="flex:none;text-align:right"><b>' + yen(num(l['金額'])) + '</b><span class="note" style="display:block">' + pct + '%</span></span></div>' +
      '<div class="pbar thin"><i class="' + (kind === '費用' ? 'cost' : '') + '" style="width:' + pct + '%"></i></div></div>';
  }).join('') + '</div>';
}
function viewProject(id) {
  const x = D.pjMap[id];
  if (!x) return top('プロジェクト', { back: true }) + '<main class="view"><div class="empty">プロジェクトが見つかりません</div></main>';
  const c = pjCalc(x); const st = x['状態'] || '進行中';
  const res = '<b style="color:var(--' + (c.result < 0 ? 'red' : 'green') + ')">' + yenS(c.result) + '</b>';
  const plan = c.hasPlan ? '<p class="sec-title">計画と実績</p><section class="card"><table class="pjtbl"><thead><tr><th></th><th>計画</th><th>実績</th><th>差</th></tr></thead><tbody>' +
      '<tr><th>売上（収入）</th><td>' + yen(c.salesPlan) + '</td><td>' + yen(c.income) + '</td><td>' + yenD(c.income - c.salesPlan) + (c.salesPlan ? '<small>' + Math.round(c.income / c.salesPlan * 100) + '%</small>' : '') + '</td></tr>' +
      '<tr><th>費用</th><td>' + yen(c.budget) + '</td><td>' + yen(c.cost) + '</td><td>' + yenD(c.cost - c.budget) + (c.budget ? '<small>' + Math.round(c.cost / c.budget * 100) + '%</small>' : '') + '</td></tr>' +
      '<tr class="sum"><th>収支</th><td>' + yenS(c.planResult) + '</td><td>' + yenS(c.result) + '</td><td style="color:var(--' + (c.diff < 0 ? 'red' : 'green') + ')">' + yenD(c.diff) + '</td></tr></tbody></table>' +
      (c.limit != null ? '<div class="note pad-s">許容できる赤字は ' + yenS(c.limit) + ' までです。実績の収支は' + (c.inLimit ? 'その内側に収まりました（余裕 ' + yen(c.result - c.limit) + '）。' : 'それを ' + yen(c.limit - c.result) + ' 超えました。') + '</div>' : '') + '</section>'
    : (c.limit != null ? '<div class="note">許容できる赤字は ' + yenS(c.limit) + ' までです。実績の収支は' + (c.inLimit ? 'その内側です。' : 'それを超えています。') + '</div>' : '');
  const lines = pjLines(id);
  return top(x['プロジェクト名'] || 'プロジェクト', { back: true }) + '<main class="view" style="gap:12px">' +
    '<div class="note"><span class="badge">' + esc(st) + '</span>　期間 ' + pjPeriod(x) + '</div>' +
    '<section class="kpis"><div class="kpi"><span>収入</span><b>' + yen(c.income) + '</b></div><div class="kpi"><span>費用</span><b>' + yen(c.cost) + '</b></div><div class="kpi"><span>収支</span>' + res + '</div></section>' +
    plan +
    (lines.length ? '<div class="pjcols">' + '<div class="pjcol">' + pjBreakdown(id, '収入', c.income) + '</div><div class="pjcol">' + pjBreakdown(id, '費用', c.cost) + '</div></div>'
      : '<div class="note">収支の明細はまだありません。編集画面で、収入と費用を費目ごとに追加できます。</div>') +
    (c.expList.length ? '<p class="sec-title">経費（領収書）から加えた費用　' + yen(c.expSum) + '</p><div class="card list">' + c.expList.map(expRow).join('') + '</div>' : '') +
    (x['振り返り'] ? '<p class="sec-title">振り返り</p><section class="card memo">' + esc(x['振り返り']) + '</section>' : '') +
    (x['資料URL'] ? '<a class="btn ghost" href="' + esc(x['資料URL']) + '" target="_blank" rel="noopener">資料を開く</a>' : '') +
    (x['メモ'] ? '<p class="sec-title">メモ</p><section class="card memo">' + esc(x['メモ']) + '</section>' : '') +
    '<button class="btn primary" data-act="open" data-href="#/project-edit/' + encodeURIComponent(id) + '">編集する</button></main>';
}
function pjRowHtml(kind, item, amount, memo) {
  return '<div class="pj-row" data-kind="' + kind + '"><span class="bk ' + (kind === '収入' ? 'in' : 'out') + '">' + kind + '</span>' +
    '<input class="j_item" list="pjitems_' + (kind === '収入' ? 'in' : 'out') + '" placeholder="費目" value="' + esc(item) + '">' +
    '<input class="j_amt" type="number" inputmode="numeric" placeholder="金額（円）" value="' + esc(amount) + '">' +
    '<input class="j_memo" placeholder="メモ（任意）" value="' + esc(memo) + '">' +
    '<button class="x" data-act="rmpjl" aria-label="削除">×</button></div>';
}
function pjRows() {
  return [...document.querySelectorAll('#pj_rows .pj-row')].map((r) => ({ kind: r.dataset.kind, item: r.querySelector('.j_item').value.trim(), amount: r.querySelector('.j_amt').value, memo: r.querySelector('.j_memo').value.trim() }));
}
function updPjForm() {
  const sec = document.getElementById('pjlsec'); if (!sec) return;
  const rows = pjRows().filter((r) => num(r.amount));
  const inc = rows.filter((r) => r.kind === '収入').reduce((s, r) => s + num(r.amount), 0);
  const cost = rows.filter((r) => r.kind === '費用').reduce((s, r) => s + num(r.amount), 0);
  const ii = document.querySelector('#pjform [data-f="収入"]'), ci = document.querySelector('#pjform [data-f="費用"]');
  [ii, ci].forEach((e) => { if (e) e.disabled = rows.length > 0; });
  if (rows.length) { ii.value = inc; ci.value = cost; }
  const ri = num(ii.value), rc = num(ci.value);
  const pid = (location.hash.split('/')[2] || '').split('?')[0]; const ex = D.expByPj && D.expByPj[decodeURIComponent(pid)]; const es = ex ? ex.sum : 0;
  document.getElementById('pj_sum').innerHTML = '<span class="note">' + (rows.length ? '明細の合計' : '手入力の値') + '：収入 ' + yen(ri) + '・費用 ' + yen(rc) + (es ? '（このほか経費の領収書から ' + yen(es) + ' が費用に加わります）' : '') + '</span><b style="color:var(--' + (ri - rc - es < 0 ? 'red' : 'green') + ')">収支 ' + yenS(ri - rc - es) + '</b>';
}
function viewProjectForm(id) {
  const x = id === 'new' ? { '状態': '進行中' } : (D.pjMap[id] || {});
  const f = (k, label, type, ph) => '<label>' + label + '<input data-f="' + k + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' inputmode="numeric"' : '') + (ph ? ' placeholder="' + ph + '"' : '') + ' value="' + esc(x[k]) + '"></label>';
  const lines = id === 'new' ? [] : pjLines(id);
  const items = (kind) => { const s = new Set(PJ_ITEMS[kind]); D.projectLines.forEach((l) => { if (l['区分'] === kind && l['費目']) s.add(l['費目']); }); return [...s].map((v) => '<option value="' + esc(v) + '">').join(''); };
  const past = id === 'new' ? D.projects.filter((p) => (p['状態'] || '進行中') !== '進行中' && p['振り返り']).sort((a, b) => (b['期日'] || '').localeCompare(a['期日'] || '')) : [];
  return top(id === 'new' ? 'プロジェクトを追加' : 'プロジェクトを編集', { back: true }) + '<main class="view" style="gap:12px"><div id="pjform" style="display:flex;flex-direction:column;gap:12px">' +
    (past.length ? '<section class="card pad"><b style="font-size:14px">過去のプロジェクトの振り返り</b><div class="note">計画を立てる前に確認してください。</div>' + past.map((p) => '<details class="pjpast"><summary>' + esc(p['プロジェクト名']) + '（' + pjPeriod(p) + '・収支 ' + yenS(pjCalc(p).result) + '）</summary><div class="memo">' + esc(p['振り返り']) + '</div></details>').join('') + '</section>' : '') +
    '<section class="card pad form">' + f('プロジェクト名', 'プロジェクト名', 'text', '例：Sawakai 冬イベント') +
    '<label>状態<select data-f="状態">' + ['進行中', '完了', '中止'].map((v) => '<option' + (v === x['状態'] ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label>' +
    '<div class="two">' + f('開始日', '開始日', 'date') + f('期日', '期日（終了日）', 'date') + '</div></section>' +
    '<section class="card pad form"><b style="font-size:14px">計画</b>' +
    '<div class="two">' + f('売上計画', '売上の計画（円）', 'number') + f('予算', '費用の計画・予算（円）', 'number') + '</div>' +
    f('許容赤字', '許容できる赤字（円）', 'number', '例：78000') + '<div class="note">赤字をいくらまで受け入れるかを、正の数で入力します。完了後に、収支がこの範囲に収まったかを表示します。</div></section>' +
    '<section class="card pad form" id="pjlsec"><b style="font-size:14px">収支の明細</b>' +
    '<div class="note">収入と費用を費目ごとに入力すると、合計を自動で計算します。明細がないときは、下の収入と費用を手で入力します。</div>' +
    '<datalist id="pjitems_in">' + items('収入') + '</datalist><datalist id="pjitems_out">' + items('費用') + '</datalist>' +
    '<div id="pj_rows" style="display:flex;flex-direction:column;gap:8px">' + lines.map((l) => pjRowHtml(l['区分'], l['費目'], l['金額'], l['メモ'])).join('') + '</div>' +
    '<div class="btns"><button class="btn ghost" data-act="addpjl" data-kind="収入">＋ 収入を追加</button><button class="btn ghost" data-act="addpjl" data-kind="費用">＋ 費用を追加</button></div>' +
    '<div class="two">' + f('収入', '収入の合計（円）', 'number') + f('費用', '費用の合計（円）', 'number') + '</div>' +
    '<div class="sumbox" id="pj_sum"></div></section>' +
    '<section class="card pad form"><label>振り返り<textarea data-f="振り返り" rows="8" placeholder="結果から言えること、次回に向けて変えること">' + esc(x['振り返り']) + '</textarea></label>' +
    f('資料URL', '資料のURL（OneDrive、Google ドライブなど）', 'url', 'https://') +
    '<label>メモ<textarea data-f="メモ">' + esc(x['メモ']) + '</textarea></label></section></div>' +
    '<button class="btn primary" data-act="saveproj" data-id="' + esc(id) + '">保存する</button>' + (id !== 'new' ? '<button class="btn danger" data-act="delproj" data-id="' + esc(id) + '">このプロジェクトを削除</button>' : '') + '</main>';
}
function viewCustomer(id) {
  const c = D.cMap[id];
  if (!c) return top('取引先', { back: true }) + '<main class="view"><div class="empty">取引先が見つかりません</div></main>';
  const s = custStats(c); const os = D.orders.filter((o) => o['取引先'] === id);
  const kids = D.customers.filter((x) => x['帳合先'] === id && x.bill);
  const kv = [['帳合先', c.bill ? '<a href="#/customer/' + encodeURIComponent(c['帳合先']) + '">' + esc(c.bill['取引先名']) + '</a>' : ''], ['請求書の宛先', c.bill ? c.bill['取引先名'] + '（帳合先）' : ''], ['国', countryName(c['国'])], ['区分', c['区分']], ['担当者', c['担当者名']], ['メール', c['メール'] ? '<a href="mailto:' + esc(c['メール']) + '">' + esc(c['メール']) + '</a>' : ''], ['電話', c['電話'] ? '<a href="tel:' + esc(c['電話']) + '">' + esc(c['電話']) + '</a>' : ''], ['住所', c['住所']], ['通貨', c['通貨']], ['支払条件', payLabel(c) + (c.bill ? '（帳合先の条件）' : '')], ['請求書', c['国'] && c['国'] !== 'JP' ? '英語' : '日本語']];
  return top(c['取引先名'] || '取引先', { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="kpis"><div class="kpi"><span>今年度の売上</span><b>' + man(s.fy) + '</b></div><div class="kpi"><span>入金待ち</span><b' + (s.unpaid ? ' style="color:var(--red)"' : '') + '>' + yen(s.unpaid) + '</b></div><div class="kpi"><span>受注件数</span><b>' + s.n + '件</b></div></section>' +
    '<div class="btns"><button class="btn primary" data-act="open" data-href="#/new-order?c=' + encodeURIComponent(id) + '">受注を登録</button><button class="btn" data-act="open" data-href="#/customer-edit/' + encodeURIComponent(id) + '">情報を編集</button></div>' +
    '<section class="card kv">' + kv.filter((x) => x[1]).map((x) => '<div><span>' + x[0] + '</span><span>' + (String(x[1]).indexOf('<a ') === 0 ? x[1] : esc(x[1])) + '</span></div>').join('') + '</section>' +
    (c['メモ'] ? '<section class="card memo">' + esc(c['メモ']) + '</section>' : '') +
    (kids.length ? '<p class="sec-title">この取引先を帳合先にしている取引先（' + kids.length + '件）</p><div class="card list">' + kids.map((k) => '<a class="row" href="#/customer/' + encodeURIComponent(k['取引先ID']) + '"><span class="c" style="color:var(--ink)">' + esc(custLabel(k)) + '</span><span class="note" style="flex:none">今年度 ' + man(custStats(k).fy) + '</span></a>').join('') + '</div>' : '') +
    '<p class="sec-title">受注（' + os.length + '件）</p>' + (os.slice(0, 50).map(orderCard).join('') || '<div class="empty">まだ受注はありません</div>') +
    (os.length ? '<details class="card pad movebox"><summary>この取引先の受注を、別の取引先に移す</summary><div class="form" style="margin-top:10px">' +
      '<div class="note">同じ相手が別の名前で登録されているときに使います。受注 ' + os.length + '件の取引先を書き換え、受注のメモに元の取引先名を残します。</div>' +
      '<label>移す先の取引先<select id="mv_to"><option value="">選んでください</option>' + D.customers.filter((x) => x['取引先ID'] !== id).sort((a, b) => (a['取引先名'] || '').localeCompare(b['取引先名'] || '', 'ja')).map((x) => '<option value="' + esc(x['取引先ID']) + '">' + esc(custLabel(x)) + '</option>').join('') + '</select></label>' +
      '<label class="check"><input type="checkbox" id="mv_del" checked>移したあと、この取引先を削除する</label>' +
      '<button class="btn" data-act="moveorders" data-id="' + esc(id) + '">受注を移す</button></div></details>' : '') +
    (os.length ? '<div class="note">受注がある取引先は削除できません。先に受注を削除してください。</div>' : kids.length ? '<div class="note">帳合先として使われている取引先は削除できません。</div>' : '<button class="btn danger" data-act="delcust" data-id="' + esc(id) + '">この取引先を削除</button>') + '</main>';
}
const COUNTRIES = ['JP', 'AT', 'DE', 'NL', 'BE', 'IT', 'FR', 'ES', 'CZ', 'SK', 'SI', 'HU', 'PL', 'SE', 'DK', 'CH', 'GB', 'US', 'CA', 'AE', 'SA', 'QA', 'SG', 'HK', 'TW', 'KR', 'CN', 'TH', 'AU', 'DO'];
const COUNTRY_JA = { JP: '日本', AT: 'オーストリア', DE: 'ドイツ', NL: 'オランダ', BE: 'ベルギー', IT: 'イタリア', FR: 'フランス', ES: 'スペイン', CZ: 'チェコ', SK: 'スロバキア', SI: 'スロベニア', HU: 'ハンガリー', PL: 'ポーランド', SE: 'スウェーデン', DK: 'デンマーク', CH: 'スイス', GB: 'イギリス', US: 'アメリカ', CA: 'カナダ', AE: 'アラブ首長国連邦（UAE）', SA: 'サウジアラビア', QA: 'カタール', SG: 'シンガポール', HK: '香港', TW: '台湾', KR: '韓国', CN: '中国', TH: 'タイ', AU: 'オーストラリア', DO: 'ドミニカ共和国' };
/** 国名（画面の表示用）。データは2文字のコードのまま持つ */
function countryName(code) { return code ? (COUNTRY_JA[code] || code) : ''; }
/** 国の選択肢。値は2文字のコード、表示は国名。日本を先頭に、ほかは五十音順 */
function countryOpts(sel) {
  const list = (sel && COUNTRIES.indexOf(sel) < 0 ? COUNTRIES.concat([sel]) : COUNTRIES).filter((x) => x !== 'JP').sort((a, b) => countryName(a).localeCompare(countryName(b), 'ja'));
  return ['JP'].concat(list).map((x) => '<option value="' + esc(x) + '"' + (x === sel ? ' selected' : '') + '>' + esc(countryName(x)) + '</option>').join('');
}
/** 取引先の画面の中で、新しい帳合先を取引先マスタに登録するための入力欄（帳合先で「＋ 新しい帳合先を登録」を選んだときに出す） */
function newBillForm(c) {
  const g = (id, label, type, ph) => '<label>' + label + '<input id="' + id + '" type="' + (type || 'text') + '"' + (ph ? ' placeholder="' + ph + '"' : '') + '></label>';
  return '<div class="subform hidden" id="cf_newbill"><b>新しい帳合先（取引先マスタにも登録されます）</b>' +
    '<div class="note">この取引先の受注の請求書は、帳合先の宛名で出します。支払期日も帳合先の支払条件で決まります。</div>' +
    g('nb_name', '帳合先の名前', 'text', '例：Bonchi') +
    '<div class="two"><label>国<select id="nb_country">' + countryOpts(c['国'] || 'JP') + '</select></label><label>通貨<select id="nb_cur">' + ['JPY', 'EUR'].map((x) => '<option' + (x === (c['通貨'] || 'JPY') ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label></div>' +
    '<div class="two"><label>区分<select id="nb_kind">' + ['卸', 'カフェ', '小売', 'その他', ''].map((x) => '<option value="' + x + '">' + (x || '未設定') + '</option>').join('') + '</select></label><span></span></div>' +
    '<div class="two"><label>支払条件<select id="nb_pay"><option value="">翌月末払い（請求日の翌月末）</option><option value="日数指定">請求日から日数で決める</option></select></label><label>日数（日数で決める場合）<input id="nb_days" type="number" inputmode="numeric" value="30" disabled></label></div>' +
    g('nb_contact', '先方の担当者') + '<div class="two">' + g('nb_mail', 'メール（請求書の送り先）', 'email') + g('nb_tel', '電話', 'tel') + '</div>' + g('nb_addr', '住所（請求書の宛先）') + '</div>';
}
async function saveCustomerForm(id) {
  const v = formVals('#cform');
  if (!v['取引先名']) { alert('取引先名を入力してください'); return; }
  if (id !== 'new') v['取引先ID'] = id;
  if (v['帳合先'] === '__new') {
    const name = val('nb_name').trim();
    if (!name) { alert('新しい帳合先の名前を入力してください'); return; }
    if (D.customers.some((c) => (c['取引先名'] || '').trim() === name) && !confirm('「' + name + '」という取引先はすでにあります。別の取引先として新しく登録しますか（既存の取引先を使う場合は「キャンセル」を押して、帳合先の一覧から選んでください）')) return;
    const nb = { '取引先名': name, '国': val('nb_country'), '通貨': val('nb_cur'), '区分': val('nb_kind'), '支払条件': val('nb_pay'), '支払サイト日数': Number(val('nb_days')) || 30, '担当者名': val('nb_contact').trim(), 'メール': val('nb_mail').trim(), '電話': val('nb_tel').trim(), '住所': val('nb_addr').trim(), 'フェーズ': '取引中', 'メモ': '帳合先として「' + v['取引先名'] + '」の画面から登録' };
    const before0 = new Set(D.customers.map((c) => c['取引先ID']));
    if (!(await write('saveCustomer', nb, null, '帳合先を登録しています…'))) return;
    const created = D.customers.find((c) => !before0.has(c['取引先ID']));
    if (!created) { alert('帳合先を登録しましたが、見つけられませんでした。帳合先の一覧から選び直して保存してください'); render(); return; }
    v['帳合先'] = created['取引先ID'];
  }
  const before = new Set(D.customers.map((c) => c['取引先ID']));
  if (await write('saveCustomer', v, '保存しました')) {
    const n = id !== 'new' ? D.cMap[id] : D.customers.find((c) => !before.has(c['取引先ID']));
    go(n ? '#/customer/' + encodeURIComponent(n['取引先ID']) : '#/sales');
  }
}
function viewCustomerForm(id, phase, kind) {
  const c = id === 'new' ? { '国': 'JP', '通貨': 'JPY', '支払サイト日数': 30, 'フェーズ': phase || '', '区分': kind || '' } : Object.assign({}, D.cMap[id] || {}, { 'フェーズ': phaseOf(D.cMap[id] || {}) });
  const f = (k, label, type) => '<label>' + label + '<input data-f="' + k + '" type="' + (type || 'text') + '" value="' + esc(c[k]) + '"></label>';
  return top(id === 'new' ? '取引先を追加' : '取引先を編集', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="cform">' + f('取引先名', '取引先名') +
    '<div class="two"><label>国<select data-f="国" id="cf_country">' + countryOpts(c['国']) + '</select></label><label>通貨<select data-f="通貨" id="cf_cur">' + ['JPY', 'EUR'].map((x) => '<option' + (x === c['通貨'] ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label></div>' +
    '<label>帳合先（請求書の宛先。ない場合は空欄）<select data-f="帳合先" id="cf_bill"><option value="">なし（この取引先に直接請求）</option><option value="__new">＋ 新しい帳合先を登録</option>' +
    D.customers.filter((x) => x['取引先ID'] !== id && !x.bill).sort((a, b) => (a['取引先名'] || '').localeCompare(b['取引先名'] || '', 'ja')).map((x) => '<option value="' + esc(x['取引先ID']) + '"' + (x['取引先ID'] === (c['帳合先'] || '') ? ' selected' : '') + '>' + esc(custLabel(x)) + '</option>').join('') + '</select></label>' +
    newBillForm(c) +
    '<label>営業のフェーズ<select data-f="フェーズ">' + [''].concat(PHASES).map((x) => '<option value="' + x + '"' + (x === (c['フェーズ'] || '') ? ' selected' : '') + '>' + (x || '未設定') + '</option>').join('') + '</select></label>' +
    '<div class="two"><label>区分<select data-f="区分">' + ['', 'カフェ', '卸', '小売', '個人', 'その他'].map((x) => '<option value="' + x + '"' + (x === (c['区分'] || '') ? ' selected' : '') + '>' + (x || '未設定') + '</option>').join('') + '</select></label><span></span></div>' + payFields(c['支払条件'] || '', c['支払サイト日数'], 'data-f') +
    f('担当者名', '先方の担当者') + '<div class="two">' + f('メール', 'メール', 'email') + f('電話', '電話', 'tel') + '</div>' + f('住所', '住所') +
    '<label>メモ<textarea data-f="メモ">' + esc(c['メモ']) + '</textarea></label></section><button class="btn primary" data-act="savecust" data-id="' + esc(id) + '">保存する</button></main>';
}

/* ================= 在庫（商品） ================= */
function priceLabel(p) {
  const a = [];
  if (atBasis(p, '標準単価（円）') !== '') a.push(yenP(atBasis(p, '標準単価（円）')));
  if (atBasis(p, '標準単価（ユーロ）') !== '') a.push(eur(atBasis(p, '標準単価（ユーロ）')));
  return a.length ? a.join('・') + (p['単位'] ? ' /' + esc(basisN(p) === 1 ? p['単位'] : basisLabel(p)) : '') : '未設定';
}
function lotText(l) { return (l.lot ? 'ロット ' + l.lot : 'ロットなし') + (l.exp ? '・賞味期限 ' + ymd(l.exp) : ''); }
function costLine(g) {
  const u = g.p['単位'] || '';
  return (g.sup ? esc(g.sup['仕入先名']) : '仕入先未設定') + '・' + (g.unit ? '単価 ' + yenP(g.unit) + (u ? '/' + esc(u) : '') : '単価未設定') + (g.value ? '・在庫金額 ' + yen(g.value) : '');
}
function stockCard(g, showLoc) {
  const u = g.p['単位'] || '';
  const alerts = [];
  if (g.low) alerts.push('<span class="alert amber">安全在庫 ' + qtyFmt(g.safe) + u + ' を下回っています・発注の検討</span>');
  g.expiring.forEach((l) => { const dd = dayDiff(l.exp); alerts.push('<span class="alert red">' + (l.lot ? 'ロット ' + esc(l.lot) + '：' : '') + (dd < 0 ? '賞味期限切れ' : '賞味期限まで' + dd + '日') + '・優先販売の検討</span>'); });
  return '<div class="ocard" data-act="open" data-href="#/stock-item/' + encodeURIComponent(g.pid) + '">' +
    '<div class="l1"><b>' + esc(g.p['商品名']) + '</b><b style="font-size:18px' + (g.qty <= 0 ? ';color:var(--red)' : '') + '">' + qtyFmt(g.qty) + ' ' + esc(u) + '</b></div>' +
    '<div class="note">' + (showLoc ? esc(g.loc) + (g.lotList.length ? '・' : '') : '') + g.lotList.map((l) => esc(lotText(l)) + (g.lotList.length > 1 ? '（' + qtyFmt(l.qty) + u + '）' : '')).join('、') + '</div>' +
    '<div class="note">' + costLine(g) + '</div>' + alerts.join('') + '</div>';
}
function filteredStock() {
  const q = ui.stockQ.trim().toLowerCase();
  let gs = D.stock.filter((g) => (ui.stockLoc === 'all' || g.loc === ui.stockLoc) && (g.qty !== 0 || g.safe > 0));
  if (q) gs = gs.filter((g) => ((g.p['商品名'] || '') + ' ' + (g.sup ? g.sup['仕入先名'] : '')).toLowerCase().indexOf(q) >= 0);
  gs.sort((a, b) => ((b.low || b.expiring.length ? 1 : 0) - (a.low || a.expiring.length ? 1 : 0)) || (a.p['商品名'] || '').localeCompare(b.p['商品名'] || '', 'ja') || a.loc.localeCompare(b.loc));
  return gs;
}
const STOCK_COLS = [
  { k: 'name', label: '商品', val: (g) => g.p['商品名'] || '', html: (g) => '<b>' + esc(g.p['商品名']) + '</b>' },
  { k: 'loc', label: '拠点', val: (g) => g.loc },
  { k: 'sup', label: '仕入先', val: (g) => (g.sup ? g.sup['仕入先名'] : '') },
  { k: 'qty', label: '数量', r: true, val: (g) => g.qty, html: (g) => '<b' + (g.qty <= 0 ? ' class="due-red"' : '') + '>' + qtyFmt(g.qty) + '</b> ' + esc(g.p['単位'] || '') },
  { k: 'unit', label: '仕入単価', r: true, val: (g) => g.unit || 0, html: (g) => (g.unit ? yen(g.unit) : '—') },
  { k: 'value', label: '在庫金額', r: true, val: (g) => g.value, html: (g) => (g.value ? yen(g.value) : '—') },
  { k: 'lots', label: 'ロット・賞味期限', val: (g) => (g.lotList[0] || {}).exp || '9', html: (g) => g.lotList.map((l) => esc(lotText(l)) + (g.lotList.length > 1 ? '（' + qtyFmt(l.qty) + '）' : '')).join('<br>') },
  { k: 'alert', label: '確認', val: (g) => (g.low ? 0 : 1) + (g.expiring.length ? 0 : 1), html: (g) => (g.low ? '<span class="pill amber">安全在庫割れ</span> ' : '') + (g.expiring.length ? '<span class="pill red">期限90日以内</span>' : '') }
];
function stockListHtml() {
  const gs = filteredStock(); const href = (g) => '#/stock-item/' + encodeURIComponent(g.pid);
  if (ui.stockGroup === 'sup') {
    const G = {};
    gs.forEach((g) => { const k = g.sup ? g.sup['仕入先ID'] : ''; (G[k] = G[k] || { sup: g.sup, list: [], value: 0 }).list.push(g); G[k].value += g.value; });
    const keys = Object.keys(G).sort((a, b) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0) || G[b].value - G[a].value);
    return keys.map((k) => { const x = G[k];
      return '<div class="grp card open"><div class="grp-h"><span class="grp-n"><b>' + (x.sup ? esc(supLabel(x.sup)) : '仕入先が未設定の商品') + '</b>' + (x.sup && x.sup['支払条件'] ? '<span class="note">支払条件 ' + esc(x.sup['支払条件']) + '</span>' : '') + '</span><span class="grp-s"><span>' + x.list.length + '件</span><b>在庫金額 ' + yen(x.value) + '</b></span></div>' +
        '<div class="grp-b">' + (isPC() ? tableHtml('stock', STOCK_COLS.filter((c) => c.k !== 'sup'), x.list, href) : x.list.map((g) => stockCard(g, ui.stockLoc === 'all')).join('')) + '</div></div>'; }).join('') || '<div class="empty">在庫はありません</div>';
  }
  if (isPC()) return tableHtml('stock', STOCK_COLS, gs, href);
  return gs.map((g) => stockCard(g, ui.stockLoc === 'all')).join('') || '<div class="empty">在庫はありません</div>';
}
function viewStock() {
  const locs = ['all'].concat(CONFIG.LOCATIONS);
  const seg = '<div class="seg">' + locs.map((l) => '<button class="' + (ui.stockLoc === l ? 'on' : '') + '" data-act="sloc" data-v="' + esc(l) + '">' + (l === 'all' ? '全拠点' : esc(l)) + '</button>').join('') + '</div>';
  const inLoc = D.stock.filter((g) => ui.stockLoc === 'all' || g.loc === ui.stockLoc);
  const low = inLoc.filter((g) => g.low).length, exp = inLoc.reduce((n, g) => n + g.expiring.length, 0);
  const value = inLoc.reduce((s, g) => s + g.value, 0);
  const noCost = inLoc.filter((g) => g.qty > 0 && !g.unit).length;
  return top('在庫管理', { extra: seg }) + '<main class="view wide" style="gap:12px">' +
    '<div class="kpis"><a class="kpi" href="#/stock-value" style="text-decoration:none;color:inherit"><span>在庫金額（仕入単価、税抜）</span><b>' + yen(value) + '</b><span class="note">内訳を見る ›</span></a><div class="kpi" style="background:var(--amber-ll)"><span>安全在庫を下回る</span><b style="color:var(--amber)">' + low + '品目</b></div><div class="kpi" style="background:var(--red-bg)"><span>賞味期限90日以内</span><b style="color:var(--red)">' + exp + 'ロット</b></div></div>' +
    (noCost ? '<div class="note">仕入単価が未設定の在庫が ' + noCost + '件あり、在庫金額に含まれていません。商品マスタで設定できます。</div>' : '') +
    '<div class="tiles four"><button class="tile" data-act="open" data-href="#/stock-op/in">入庫</button><button class="tile" data-act="open" data-href="#/stock-op/out">出庫</button><button class="tile" data-act="open" data-href="#/stock-op/move">在庫移動</button><button class="tile" data-act="open" data-href="#/stocktake' + (ui.stockLoc !== 'all' ? '?l=' + encodeURIComponent(ui.stockLoc) : '') + '">棚卸</button></div>' +
    '<div class="toolbar"><input class="search" type="search" placeholder="商品名・仕入先で検索" value="' + esc(ui.stockQ) + '" data-input="stockQ">' +
    '<div class="seg light"><button class="' + (ui.stockGroup === 'list' ? 'on' : '') + '" data-act="sgroup" data-v="list">一覧</button><button class="' + (ui.stockGroup === 'sup' ? 'on' : '') + '" data-act="sgroup" data-v="sup">仕入先ごと</button></div></div>' +
    '<div id="slist" style="display:flex;flex-direction:column;gap:12px">' + stockListHtml() + '</div>' +
    '</main>';
}
/** 在庫金額の内訳：どの在庫を、どの単価で数えたか */
function viewStockValue() {
  const gs = D.stock.filter((g) => g.qty !== 0 || g.lotList.length);
  const total = gs.reduce((s, g) => s + g.value, 0), rawTotal = gs.reduce((s, g) => s + g.rawValue, 0);
  const srcOf = (g) => { const pos = g.lotList.filter((l) => l.qty > 0); const k = new Set(pos.map((l) => l.src)); return k.size ? [...k] : ['none']; };
  const SRC = { lot: '入荷時の単価', std: '商品マスタの仕入単価', none: '単価なし（0円で計算）' };
  const byStd = gs.filter((g) => g.qty > 0 && srcOf(g).indexOf('std') >= 0), noCost = gs.filter((g) => g.qty > 0 && srcOf(g).indexOf('none') >= 0), neg = gs.filter((g) => g.negQty < 0), minus = gs.filter((g) => g.qty < 0);
  const rows = gs.slice().sort((a, b) => b.value - a.value).map((g) => {
    const u = g.p['単位'] || '';
    const lots = g.lotList.map((l) => '<div class="note">' + esc(lotText(l)) + '：' + qtyFmt(l.qty) + esc(u) + (l.qty > 0 ? ' × ' + yenP(l.unit) + '（' + SRC[l.src] + '）' : '') + '</div>').join('');
    const warn = [];
    if (g.negQty < 0) warn.push('帳簿でマイナスのロット ' + qtyFmt(g.negQty) + u + ' を差し引き');
    if (g.qty < 0) warn.push('在庫がマイナス（0円で計算）');
    if (g.qty > 0 && srcOf(g).indexOf('none') >= 0) warn.push('単価がないため 0円');
    return '<tr data-act="open" data-href="#/stock-item/' + encodeURIComponent(g.pid) + '"><td>' + esc(g.p['商品名']) + '<span class="note" style="display:block">' + esc(g.loc) + (g.sup ? '・' + esc(g.sup['仕入先名']) : '') + '</span>' + lots + (warn.length ? '<div style="color:var(--amber);font-size:12px;font-weight:700">' + warn.join('、') + '</div>' : '') + '</td><td class="r">' + qtyFmt(g.qty) + esc(u) + '</td><td class="r"><b>' + yen(g.value) + '</b></td></tr>';
  }).join('');
  const box = (t, list, tip) => list.length ? '<li>' + t + '：' + list.length + '件' + (tip ? '。' + tip : '') + '</li>' : '';
  return top('在庫金額の内訳', { back: true }) + '<main class="view wide" style="gap:12px">' +
    '<div class="kpis"><div class="kpi"><span>在庫金額（税抜）</span><b>' + yen(total) + '</b></div><div class="kpi"><span>品目・拠点</span><b>' + gs.filter((g) => g.qty > 0).length + '件</b></div></div>' +
    '<section class="card pad"><b style="font-size:14px">計算のしかた</b><ul class="note" style="margin:6px 0 0;padding-left:18px;line-height:1.8"><li>拠点ごと、ロットごとに「数量 × 単価」を足しています。単価は、発注の入荷で記録した単価を使い、ない場合は商品マスタの仕入単価を使います。</li><li>帳簿でマイナスになっているロットがあると、その分を差し引いて、実際の数量に合わせています。' + (Math.abs(rawTotal - total) >= 1 ? '差し引く前の合計は ' + yen(rawTotal) + ' です。' : '') + '</li><li>産地直送の受注と仕入れは在庫に入らないので、含みません。アーカイブした商品も含みません。</li></ul></section>' +
    ((byStd.length || noCost.length || neg.length || minus.length) ? '<section class="card pad warnbox" style="display:block"><b>金額がずれる可能性のある在庫</b><ul style="margin:6px 0 0;padding-left:18px;line-height:1.8">' +
      box('商品マスタの仕入単価で数えた在庫', byStd, '入荷の記録がない初期在庫などです。マスタの単価が古いと、金額もずれます') + box('単価がなく 0円で数えた在庫', noCost, '商品マスタで仕入単価を入れると含まれます') + box('マイナスのロットを差し引いた在庫', neg, '在庫が足りないまま出荷した分です。棚卸で実際の数量に直すと消えます') + box('在庫そのものがマイナスの品目', minus, '棚卸で直してください') + '</ul></section>' : '') +
    '<div class="card tbl-wrap"><table class="tbl"><thead><tr><th>商品・拠点・ロット</th><th class="r">数量</th><th class="r">金額</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3" class="empty">在庫はありません</td></tr>') + '</tbody></table></div></main>';
}
function viewMasters() {
  const cnt = (c) => D.products.filter((p) => saleCat(p) === c).length;
  const row = (href, name, sub, n) => '<a class="row" href="' + href + '"><span class="c" style="color:var(--ink);font-weight:500">' + name + '<span class="note" style="display:block;font-weight:400">' + sub + '</span></span><span style="flex:none;color:var(--muted)">' + n + '件 ›</span></a>';
  return top('マスタ', { sub: '商品・仕入先・資材・仕入価格の登録' }) + '<main class="view" style="gap:12px"><div class="card list">' +
    row('#/products', '商品マスタ', '販売する商品、卸売と小売の価格、ロット価格、原価の内訳（卸売 ' + cnt('卸売') + '件・小売 ' + cnt('小売') + '件）', D.products.length) +
    row('#/suppliers', '仕入先マスタ', '問屋と産地、連絡先、支払条件', D.suppliers.length) +
    row('#/materials', '資材マスタ', '箱、袋、シールなど、原価の内訳に使う資材と単価', D.materials.length) +
    row('#/prices', '仕入価格の改定', '仕入先からの値上げや値下げの記録。適用開始日に仕入単価を自動で切り替え（これから適用 ' + D.priceChanges.filter((x) => !x.applied).length + '件）', D.priceChanges.length) +
    '</div><a class="note" href="#/archive" style="align-self:flex-end;color:var(--muted)">アーカイブ・削除済み（' + (D.productsAll.filter(hiddenItem).length + D.materialsAll.filter(hiddenItem).length) + '件）›</a></main>';
}
function viewStockItem(pid) {
  const p = D.pMap[pid];
  if (!p) return top('在庫', { back: true }) + '<main class="view"><div class="empty">商品が見つかりません</div></main>';
  const u = p['単位'] || '';
  const total = r3(D.stock.filter((g) => g.pid === pid).reduce((s, g) => s + g.qty, 0));
  const locCards = CONFIG.LOCATIONS.map((loc) => {
    const g = D.sMap[pid + '|' + loc] || { qty: 0, safe: 0, lotList: [], low: false, expiring: [] };
    return '<section class="card pad" style="display:flex;flex-direction:column;gap:8px"><div class="h2row"><b>' + esc(loc) + '</b><b style="font-size:17px' + (g.low ? ';color:var(--amber)' : '') + '">' + qtyFmt(g.qty) + ' ' + esc(u) + '</b></div>' +
      (g.lotList.length ? g.lotList.map((l) => '<div class="h2row note"><span>' + esc(lotText(l)) + (l.cost != null ? '・単価 ' + yen(l.cost) : '') + '</span><span>' + qtyFmt(l.qty) + u + '</span></div>').join('') : '') +
      '<div class="form" style="gap:6px"><div class="safe-row"><span class="note">安全在庫</span><input type="number" step="any" inputmode="decimal" id="safe_' + esc(loc) + '" value="' + (g.safe || '') + '" placeholder="未設定"><span class="note">' + esc(u) + '</span><button class="btn ghost" style="min-height:40px" data-act="savesafe" data-id="' + esc(pid) + '" data-loc="' + esc(loc) + '">保存</button></div></div></section>';
  }).join('');
  const hist = D.movements.filter((m) => m['商品'] === pid).slice().sort((a, b) => (b['日付'] || '').localeCompare(a['日付'] || '') || String(b['移動ID']).localeCompare(String(a['移動ID']))).slice(0, 40);
  const histRows = hist.map((m) => { const q = num(m['数量']); return '<div class="hist"><div><b>' + esc(m['種別']) + '</b>　' + esc(m['拠点']) + (m['ロット'] ? '・' + esc(m['ロット']) : '') + '<div class="note">' + md(m['日付']) + (m['メモ'] ? '　' + esc(m['メモ']) : '') + '</div></div><span class="' + (q < 0 ? 'neg' : 'pos') + '">' + (q > 0 ? '+' : '') + qtyFmt(q) + u + '</span><button class="x" data-act="delmove" data-id="' + esc(m['移動ID']) + '" aria-label="この記録を削除">×</button></div>'; }).join('');
  const q = '?p=' + encodeURIComponent(pid);
  return top(p['商品名'], { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="kpis"><div class="kpi"><span>全拠点の合計</span><b>' + qtyFmt(total) + ' ' + esc(u) + '</b></div><div class="kpi"><span>在庫金額</span><b>' + yen(D.stock.filter((g) => g.pid === pid).reduce((s, g) => s + g.value, 0)) + '</b></div><div class="kpi"><span>標準の仕入単価</span><b>' + (costOf(p) != null ? yen(costOf(p)) : '未設定') + '</b></div></section>' +
    '<div class="note">仕入先：' + (supName(p['仕入先']) ? '<a href="#/supplier-edit/' + encodeURIComponent(p['仕入先']) + '">' + esc(supName(p['仕入先'])) + '</a>' : '未設定') + '。入庫のときに入れた単価はロットごとに記録し、在庫金額はその単価で計算します（単価がないロットは標準の仕入単価で計算）。</div>' +
    '<div class="tiles"><button class="tile" data-act="open" data-href="#/stock-op/in' + q + '">入庫</button><button class="tile" data-act="open" data-href="#/stock-op/out' + q + '">出庫</button><button class="tile" data-act="open" data-href="#/stock-op/move' + q + '">在庫移動</button><button class="tile" data-act="open" data-href="#/product-edit/' + encodeURIComponent(pid) + '">商品の情報</button><button class="tile" data-act="open" data-href="#/new-po?p=' + encodeURIComponent(pid) + '">この商品を発注</button></div>' +
    locCards + '<p class="sec-title">入出庫の記録</p><div class="card">' + (histRows || '<div class="empty">記録はありません</div>') + '</div>' +
    '<div class="note">間違えて登録した記録は × で削除できます。在庫移動は、移動元と移動先の両方の記録が消えます。</div></main>';
}
const OP = { in: '入庫', out: '出庫', move: '在庫移動' };
function stockProducts() { return D.products.filter((x) => isStockItem(x)).sort((a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja')); }
function viewStockOp(kind, q) {
  if (!OP[kind]) kind = 'in';
  const pid = q.get('p') || ''; const loc = q.get('l') || (ui.stockLoc !== 'all' ? ui.stockLoc : CONFIG.LOCATIONS[0]);
  const prodSel = '<label>商品<select id="so_p">' + stockOpProdOpts(kind, loc, pid) + '</select></label>';
  const locSel = (id, label, v) => '<label>' + label + '<select id="' + id + '">' + CONFIG.LOCATIONS.map((l) => '<option' + (l === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';
  let body = prodSel;
  if (kind === 'in') body += '<div class="two">' + locSel('so_loc', '入庫先', loc) + '<label>数量<input id="so_qty" type="number" step="any" inputmode="decimal"></label></div>' +
    '<div class="two"><label>ロット（任意）<input id="so_lot" placeholder="例：2611-A"></label><label>賞味期限（任意）<input id="so_exp" type="date"></label></div>' +
    '<div class="two"><label>仕入単価（円、税抜）<input id="so_cost" type="number" step="any" inputmode="decimal" placeholder="標準の仕入単価"></label><label>入庫日<input id="so_date" type="date" value="' + todayStr() + '"></label></div><label>メモ（任意）<input id="so_memo" placeholder="例：堀口園から仕入"></label>';
  if (kind === 'out') body += '<div class="two">' + locSel('so_loc', '出庫元', loc) + '<label>数量<input id="so_qty" type="number" step="any" inputmode="decimal"></label></div>' +
    '<label>ロット<select id="so_lot"></select></label><label>理由・メモ<input id="so_memo" placeholder="例：サンプル送付、自店で使用"></label>';
  if (kind === 'move') body += '<div class="two">' + locSel('so_loc', '移動元', loc) + locSel('so_to', '移動先', CONFIG.LOCATIONS.find((l) => l !== loc)) + '</div>' +
    '<div class="two"><label>数量<input id="so_qty" type="number" step="any" inputmode="decimal"></label><label>ロット<select id="so_lot"></select></label></div><label>メモ（任意）<input id="so_memo"></label>';
  return top(OP[kind] + 'を記録', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="soform" data-kind="' + kind + '">' + body + '</section>' +
    '<div class="infobox" id="so_info"></div>' + (kind !== 'in' ? '<div class="note">ロットを「自動」にすると、賞味期限が近いロットから順に差し引きます。受注の出荷を記録したときも、同じ順で自動的に差し引かれます。</div>' : '') +
    '<button class="btn primary" data-act="saveop" data-v="' + kind + '">記録する</button></main>';
}
/** 入庫は仕入先ごと。出庫と在庫移動は、選んだ拠点に在庫がある商品を先に出す */
function stockOpProdOpts(kind, loc, pid) {
  const ps = stockProducts(); const h = '<option value="">選んでください</option>';
  if (kind === 'in') return h + pBySupplier(ps, pid);
  const has = ps.filter((p) => { const g = D.sMap[p['商品ID'] + '|' + loc]; return g && g.qty > 0; });
  const q = (p) => { const g = D.sMap[p['商品ID'] + '|' + loc]; return '（' + qtyFmt(g ? g.qty : 0) + (p['単位'] || '') + '）'; };
  return h + pGroup(loc + 'に在庫がある商品', has, pid, q) + pGroup('在庫がない商品', ps.filter((p) => has.indexOf(p) < 0), pid);
}
function updStockOp(changed) {
  const f = document.getElementById('soform'); if (!f) return;
  if (changed === 'so_loc' && f.dataset.kind !== 'in') { const s = document.getElementById('so_p'); const v = s.value; s.innerHTML = stockOpProdOpts(f.dataset.kind, val('so_loc'), v); s.value = v; }
  const kind = f.dataset.kind; const pid = val('so_p'); const loc = val('so_loc'); const u = unitOf(pid);
  const g = D.sMap[pid + '|' + loc];
  const lotSel = document.getElementById('so_lot');
  if (lotSel && lotSel.tagName === 'SELECT') {
    const had = lotSel.options.length > 0; const cur = lotSel.value;
    lotSel.innerHTML = '<option value="__auto">自動（賞味期限が近い順）</option>' + (g ? g.lotList.filter((l) => l.qty > 0).map((l) => '<option value="' + esc(l.lot) + '">' + esc(lotText(l)) + '（' + qtyFmt(l.qty) + u + '）</option>').join('') : '');
    if (had && [...lotSel.options].some((o) => o.value === cur)) lotSel.value = cur;
  }
  document.querySelectorAll('#so_qty').forEach((e) => { e.placeholder = u; });
  const ce = document.getElementById('so_cost');
  if (ce && (ce.value === '' || ce.dataset.auto === '1')) { const c = costOf(D.pMap[pid]); ce.value = c != null ? c : ''; ce.dataset.auto = '1'; }
  const info = document.getElementById('so_info');
  if (!pid) { info.innerHTML = '<span>商品を選ぶと、今の在庫が表示されます。</span>'; return; }
  const line = (l) => { const x = D.sMap[pid + '|' + l]; return esc(l) + '　' + qtyFmt(x ? x.qty : 0) + u + (x && x.safe ? '（安全在庫 ' + qtyFmt(x.safe) + u + '）' : ''); };
  info.innerHTML = '<b>今の在庫</b>' + CONFIG.LOCATIONS.map((l) => '<span>' + line(l) + '</span>').join('');
}
async function saveStockOp(kind) {
  const base = { productId: val('so_p'), qty: val('so_qty'), memo: val('so_memo') };
  if (!base.productId || !(num(base.qty) > 0)) { alert('商品と数量を入力してください'); return; }
  let action, payload;
  if (kind === 'in') { action = 'stockIn'; payload = Object.assign(base, { location: val('so_loc'), lot: val('so_lot').trim(), expiry: val('so_exp'), date: val('so_date'), cost: val('so_cost') }); }
  if (kind === 'out') { action = 'stockOut'; payload = Object.assign(base, { location: val('so_loc'), lot: val('so_lot') }); }
  if (kind === 'move') {
    if (val('so_loc') === val('so_to')) { alert('移動元と移動先が同じです'); return; }
    action = 'stockMove'; payload = Object.assign(base, { from: val('so_loc'), to: val('so_to'), lot: val('so_lot') });
  }
  if (kind !== 'in') { const g = D.sMap[base.productId + '|' + (payload.location || payload.from)]; if ((g ? g.qty : 0) < num(base.qty) && !confirm('在庫（' + qtyFmt(g ? g.qty : 0) + unitOf(base.productId) + '）より多い数量です。このまま記録しますか')) return; }
  if (await write(action, payload, OP[kind] + 'を記録しました')) go('#/stock-item/' + encodeURIComponent(base.productId));
}
function viewStocktake(loc) {
  const gs = D.stock.filter((g) => g.loc === loc && (g.qty !== 0 || g.safe > 0)).sort((a, b) => (a.p['商品名'] || '').localeCompare(b.p['商品名'] || '', 'ja'));
  const rows = [];
  gs.forEach((g) => { const lots = g.lotList.length ? g.lotList : [{ lot: '', exp: '', qty: 0 }]; lots.forEach((l) => rows.push({ g, l })); });
  // 仕入先ごとにまとめる（原価の内訳がある自社の加工品と、仕入先が未設定のものは最後）
  const grpOf = (p) => p['仕入先'] && D.supMap[p['仕入先']] ? supName(p['仕入先']) : (D.bomBy[p['商品ID']] ? '自社で加工した商品' : '仕入先未設定');
  const order = (k) => (k === '仕入先未設定' ? '3' : k === '自社で加工した商品' ? '2' : '1') + k;
  const byGrp = {}; rows.forEach((x) => (byGrp[grpOf(x.g.p)] = byGrp[grpOf(x.g.p)] || []).push(x));
  const rowHtml = Object.keys(byGrp).sort((a, b) => order(a).localeCompare(order(b), 'ja')).map((k) => '<div class="take-grp">' + esc(k) + '<span>' + byGrp[k].length + '件</span></div>' + byGrp[k].map((x) => '<div class="take-row" data-pid="' + esc(x.g.pid) + '" data-lot="' + esc(x.l.lot) + '" data-cur="' + x.l.qty + '"><div><b>' + esc(x.g.p['商品名']) + '</b><div class="note">' + esc(lotText(x.l)) + '・帳簿 ' + qtyFmt(x.l.qty) + esc(x.g.p['単位'] || '') + '</div></div>' + tkInput(x.g.p, x.l.qty) + '</div>').join('')).join('');
  return top('棚卸', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form"><label>拠点<select id="tk_loc">' + CONFIG.LOCATIONS.map((l) => '<option' + (l === loc ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
    '<div class="note">実際に数えた数量に書き換えてください。数量は、入力欄の右に出ている単位（商品マスタの単位）で入れます。例：単位が kg の抹茶が 500g あるなら 0.5 です。帳簿と違うものだけ「棚卸調整」として記録します。</div></section>' +
    '<section class="card" id="tk_rows">' + (rowHtml || '<div class="empty" id="tk_empty">この拠点の在庫はありません</div>') + '</section>' +
    '<section class="card pad form" id="tk_new"><b style="font-size:13px">一覧にない商品を追加</b><div class="note">商品を選んで「一覧に追加」を押すと、上の一覧の「追加した商品」に入ります。何件でも続けて追加できます。記録されるのは、最後に「棚卸を記録する」を押したときです。</div>' +
    '<label>商品<select id="tkn_p"><option value="">選択</option>' + pBySupplier(stockProducts().filter((p) => !gs.some((g) => g.pid === p['商品ID'])), '') + pGroup('一覧にある商品（別のロットを足すとき）', gs.map((g) => g.p).sort(byPName), '') + '</select></label>' +
    '<div class="two"><label>数えた数量<span class="tk-in"><input id="tkn_q" type="number" step="any" inputmode="decimal"><span class="u" id="tkn_u"></span></span></label><span></span></div><div class="note" id="tkn_hint"></div>' +
    '<div class="two"><label>ロット（任意）<input id="tkn_lot"></label><label>賞味期限（任意）<input id="tkn_exp" type="date"></label></div>' +
    '<button class="btn ghost" data-act="tkadd">＋ 一覧に追加</button></section>' +
    '<button class="btn primary" data-act="savetake">棚卸を記録する</button></main>';
}
function tkUnit(p) { return (p && p['単位']) || '単位未設定'; }
function tkInput(p, v) { return '<span class="tk-in"><input type="number" step="any" inputmode="decimal" value="' + esc(v) + '" aria-label="実際の数量（' + esc(tkUnit(p)) + '）"><span class="u">' + esc(tkUnit(p)) + '</span></span>'; }
/** 一覧にない商品の入力欄：単位と、数量の入れ方の例を出す */
function updTakeNew() {
  const p = D.pMap[val('tkn_p')]; const u = document.getElementById('tkn_u'), h = document.getElementById('tkn_hint'); if (!u) return;
  u.textContent = p ? tkUnit(p) : '';
  if (!p) { h.innerHTML = ''; return; }
  if (!p['単位']) { h.innerHTML = '<span style="color:var(--red);font-weight:700">この商品は単位が未設定です。</span><a href="#/product-edit/' + encodeURIComponent(p['商品ID']) + '">商品マスタで単位を入れてください ›</a>'; return; }
  h.textContent = '数量は ' + p['単位'] + ' で入れます。' + (p['単位'] === 'kg' ? '例：500g なら 0.5' : p['単位'] === 'g' ? '例：1kg なら 1000' : '例：3' + p['単位'] + ' なら 3');
}
function addTakeRow() {
  const pid = val('tkn_p'), q = val('tkn_q'), lot = val('tkn_lot').trim(), exp = val('tkn_exp');
  const p = D.pMap[pid];
  if (!p) { alert('商品を選んでください'); return; }
  if (q === '' || num(q) < 0) { alert('数えた数量を入れてください（' + tkUnit(p) + '）'); return; }
  const same = [...document.querySelectorAll('#tk_rows .take-row')].find((r) => r.dataset.pid === pid && (r.dataset.lot || '') === lot);
  if (same) { if (!confirm(p['商品名'] + (lot ? '（ロット ' + lot + '）' : '') + ' は一覧にあります。一覧の数量を ' + q + tkUnit(p) + ' に書き換えますか')) return; same.querySelector('input').value = q; same.scrollIntoView({ block: 'center' }); }
  else {
    const box = document.getElementById('tk_rows'); const empty = document.getElementById('tk_empty'); if (empty) empty.remove();
    let grp = document.getElementById('tk_added');
    if (!grp) { box.insertAdjacentHTML('afterbegin', '<div class="take-grp" id="tk_added">追加した商品（まだ記録していません）<span></span></div>'); grp = document.getElementById('tk_added'); }
    const sup = p['仕入先'] && D.supMap[p['仕入先']] ? D.supMap[p['仕入先']]['仕入先名'] + '・' : '';
    let last = grp; while (last.nextElementSibling && last.nextElementSibling.dataset.new === '1') last = last.nextElementSibling;
    last.insertAdjacentHTML('afterend', '<div class="take-row new" data-new="1" data-pid="' + esc(pid) + '" data-lot="' + esc(lot) + '" data-exp="' + esc(exp) + '" data-cur="0"><div><b>' + esc(p['商品名']) + '</b><div class="note">' + esc(sup + (lot ? 'ロット ' + lot : 'ロットなし') + (exp ? '・賞味期限 ' + ymd(exp) : '') + '・帳簿 0' + (p['単位'] || '')) + '</div></div>' + tkInput(p, q) + '<button class="x" data-act="tkrm" aria-label="一覧から外す">×</button></div>');
  }
  updTakeAdded();
  ['tkn_q', 'tkn_lot', 'tkn_exp'].forEach((k) => { document.getElementById(k).value = ''; });
  document.getElementById('tkn_p').value = ''; updTakeNew();
  toast('一覧に追加しました（まだ記録していません）');
}
function updTakeAdded() { const g = document.getElementById('tk_added'); if (!g) return; const n = document.querySelectorAll('#tk_rows .take-row.new').length; if (!n) { g.remove(); return; } g.querySelector('span').textContent = n + '件'; }
async function saveStocktake() {
  const loc = val('tk_loc'); const items = [];
  document.querySelectorAll('#tk_rows .take-row').forEach((r) => { const v = r.querySelector('input').value; if (v !== '' && num(v) !== num(r.dataset.cur)) items.push(Object.assign({ productId: r.dataset.pid, lot: r.dataset.lot, actual: num(v) }, r.dataset.exp ? { expiry: r.dataset.exp } : {})); });
  if (val('tkn_p') && val('tkn_q') !== '' && !confirm('「一覧にない商品を追加」に入力途中の商品があります。「一覧に追加」を押していないので、この商品は記録されません。このまま記録しますか')) return;
  if (!items.length) { alert('帳簿と違う数量がありません'); return; }
  if (!confirm(items.length + '件の差を棚卸調整として記録します')) return;
  if (await write('stocktake', { location: loc, items }, '棚卸を記録しました')) { ui.stockLoc = loc; go('#/stock'); }
}
function viewProducts() {
  const all = D.products.slice().sort((a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja'));
  const tab = ui.prodTab === '小売' ? '小売' : '卸売';
  const bf = ui.prodBought || 'all';
  const ps = all.filter((p) => saleCat(p) === tab && (bf === 'all' || (bf === 'yes' ? !!boughtOf(p) : !boughtOf(p) && !D.bomBy[p['商品ID']] && isStockItem(p))));
  const cnt = (c) => all.filter((p) => saleCat(p) === c).length;
  const sub = (t) => '<span class="note" style="display:block;font-weight:400">' + t + '</span>';
  const rowOf = (p) => {
    const rv = atBasis(p, '小売単価（円）');
    const main = tab === '小売' ? (rv !== '' ? yenP(rv) + ' /' + esc(basisN(p) === 1 ? (p['単位'] || '') : basisLabel(p)) + sub('税込 ' + yenP(taxIn(p, rv))) : '小売価格 未設定') : priceLabel(p);
    const other = tab === '小売' ? (priceLabel(p) !== '未設定' ? sub('卸売 ' + priceLabel(p)) : '') : (retailLabel(p) ? sub('小売 ' + retailLabel(p)) : '');
    return '<a class="row prow" href="#/product-edit/' + encodeURIComponent(p['商品ID']) + '"' + (truthy(p['販売中']) ? '' : ' style="opacity:.5"') + '><span class="c" style="color:var(--ink);font-weight:500">' + esc(p['商品名']) +
      (p['栽培区分'] ? '<span class="tag' + (p['栽培区分'] === '有機' ? ' org' : '') + '">' + esc(p['栽培区分']) + '</span>' : '') + (truthy(p['サンプル']) ? '<span class="tag smp">サンプル</span>' : '') + (!boughtOf(p) && !D.bomBy[p['商品ID']] && p['仕入先'] ? '<span class="tag new">仕入実績なし</span>' : '') +
      sub((D.bomBy[p['商品ID']] ? '原価 ' + yenP(atBasis(p, '仕入単価')) + (basisN(p) !== 1 ? '/' + esc(basisLabel(p)) : '') + '（内訳から計算）' : (supName(p['仕入先']) ? esc(supName(p['仕入先'])) : '仕入先未設定') + (costOf(p) != null ? '・仕入 ' + yenP(atBasis(p, '仕入単価')) + (basisN(p) !== 1 ? '/' + esc(basisLabel(p)) : '') : '')) + '・税率' + (num(p['税率']) === 10 ? '10%' : '8%')) +
      '</span><span style="text-align:right;flex:none;max-width:55%">' + main + other + (tiersOf(p).length ? sub('ロット価格 ' + tiersOf(p).length + '段階') : '') + (buyOf(p).length ? sub('仕入単価表 ' + buyOf(p).length + '種類') : '') + '</span></a>';
  };
  const rows = ps.filter((p) => !isLow(p)).map(rowOf).join('');
  const lows = ps.filter(isLow);
  const bsel = '<select class="search sortsel" id="prod_bought" aria-label="仕入実績で絞り込み">' + [['all', '仕入実績：すべて'], ['yes', '仕入実績あり'], ['no', '仕入実績なし']].map((x) => '<option value="' + x[0] + '"' + (x[0] === bf ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>';
  const seg = '<div class="seg"><button class="' + (tab === '卸売' ? 'on' : '') + '" data-act="ptab" data-v="卸売">卸売（' + cnt('卸売') + '）</button><button class="' + (tab === '小売' ? 'on' : '') + '" data-act="ptab" data-v="小売">小売（' + cnt('小売') + '）</button></div>';
  return top('商品マスタ', { back: true, extra: seg }) + '<main class="view" style="gap:12px">' +
    '<div class="h2row"><p class="sec-title">' + tab + 'の商品（' + (ps.length - lows.length) + '件）</p>' + bsel + '</div><div class="note">右側は' + (tab === '小売' ? '小売の販売単価（税抜）' : '卸売の販売単価（税抜）') + 'です。「仕入実績なし」は、発注・入庫・初期在庫の記録がまだない仕入商品です（自社の加工品や配送料などは除く）。</div><div class="card list">' + (rows || '<div class="empty">' + (bf === 'all' ? tab + 'の商品はまだありません。商品の編集画面で販売区分を選べます。' : '該当する商品はありません') + '</div>') + '</div>' +
    (lows.length ? '<details class="lowbox"' + (ui.prodLowOpen ? ' open' : '') + '><summary>利用見込みが低い商品（' + lows.length + '件）</summary><div class="note">マスタには残していますが、ふだんは使わない商品です。発注や受注の商品の選択肢でも、いちばん下にまとめています。</div><div class="card list">' + lows.map(rowOf).join('') + '</div></details>' : '') +
    '<div class="btns"><button class="btn primary" data-act="open" data-href="#/product-edit/new">＋ 商品を追加</button><a class="btn ghost" href="#/materials">資材マスタ（' + D.materials.length + '件）</a></div></main>';
}
function viewProductForm(id) {
  const p = id === 'new' ? { '単位': 'kg', '販売中': true, '税率': 8, '販売区分': ui.prodTab === '小売' ? '小売' : '卸売' } : (D.pMap[id] || {});
  const PRICE_KEYS = ['標準単価（円）', '標準単価（ユーロ）', '仕入単価', '小売単価（円）'];
  const f = (k, label, type) => '<label>' + label + '<input data-f="' + k + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' step="any" inputmode="decimal"' : '') + ' value="' + esc(PRICE_KEYS.indexOf(k) >= 0 ? atBasis(p, k) : p[k]) + '"></label>';
  const sups = D.suppliers.slice().sort((a, b) => (a['仕入先名'] || '').localeCompare(b['仕入先名'] || '', 'ja'));
  return top(id === 'new' ? '商品を追加' : '商品を編集', { back: true }) + '<main class="view" style="gap:12px">' + archBanner(p) + '<section class="card pad form" id="pform">' + f('商品名', '商品名') + f('英語の商品名', '英語の商品名（英語の請求書用）') +
    '<div class="two"><label>単位<select data-f="単位">' + ['kg', 'g', '個', '袋'].concat(p['単位'] && ['kg', 'g', '個', '袋'].indexOf(p['単位']) < 0 ? [p['単位']] : []).map((x) => '<option' + (x === p['単位'] ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
    '<label>数量（任意）<input data-f="基準数量" type="number" step="any" min="0" inputmode="decimal" placeholder="1" value="' + esc(p['基準数量']) + '"></label></div>' +
    '<div class="note" id="pbasis"></div>' +
    '<label>消費税率<select data-f="税率"><option value="8"' + (num(p['税率']) !== 10 ? ' selected' : '') + '>8%（軽減税率・飲食料品）</option><option value="10"' + (num(p['税率']) === 10 ? ' selected' : '') + '>10%（サービス・配送料など）</option></select></label>' +
    '<label>販売区分（必須）<select data-f="販売区分">' + ['卸売', '小売'].map((x) => '<option' + (x === saleCat(p) ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>' +
    '<div class="note">商品マスタの一覧を分けるための区分です。両方で売る商品は、主な売り方を選び、もう一方の価格も入れてください。</div>' +
    '<div class="two">' + f('標準単価（円）', '卸売の販売単価（円、税抜）', 'number') + f('標準単価（ユーロ）', '卸売の販売単価（ユーロ）', 'number') + '</div>' +
    '<div class="two">' + f('小売単価（円）', '小売の販売単価（円、税抜）', 'number') + '<div class="note" id="p_retail" style="align-self:end;padding-bottom:12px"></div></div>' +
    '<div class="two"><label>仕入先<select data-f="仕入先"><option value="">未設定</option>' + sups.map((x) => '<option value="' + esc(x['仕入先ID']) + '"' + (x['仕入先ID'] === p['仕入先'] ? ' selected' : '') + '>' + esc(supLabel(x)) + '</option>').join('') + '</select></label>' + f('仕入単価', '標準の仕入単価（円、税抜）', 'number') + '</div>' +
    '<label>栽培区分<select data-f="栽培区分">' + [['', '未設定（資材やサービスなど）'], ['有機', '有機'], ['慣行', '慣行']].map((x) => '<option value="' + x[0] + '"' + (x[0] === (p['栽培区分'] || '') ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label>' +
    '<label class="check"><input type="checkbox" data-f="サンプル"' + (truthy(p['サンプル']) ? ' checked' : '') + '>サンプル（問屋から取り寄せた試供品、お客さまに渡す見本など）</label>' +
    '<label class="check"><input type="checkbox" data-f="販売中"' + (truthy(p['販売中']) ? ' checked' : '') + '>販売中</label>' +
    '<label>利用見込み<select data-f="利用見込み"><option value=""' + (isLow(p) ? '' : ' selected') + '>ふだん使う</option><option value="低"' + (isLow(p) ? ' selected' : '') + '>低い（マスタには残すが、一覧や選択肢では下にまとめる）</option></select></label>' +
    (id !== 'new' ? '<div class="note">仕入実績：' + (boughtOf(p) ? 'あり（最後の記録 ' + (boughtOf(p).trim() ? ymd(boughtOf(p)) : '日付なし') + '）' : 'なし（発注・入庫・初期在庫の記録がありません）') + '</div>' : '') +
    '<label class="check"><input type="checkbox" data-f="在庫管理"' + (id === 'new' || isStockItem(p) ? ' checked' : '') + '>在庫を管理する（サービスや配送料は外す）</label></section>' +
    tierSection(id, p) + buySection(id, p) + bomSection(id) +
    (id !== 'new' ? pcListFor((c) => c['種類'] !== '資材' && c['対象'] === id, '仕入価格の改定') + '<a class="note" href="#/price-edit/new?p=' + encodeURIComponent(id) + '" style="align-self:flex-start">＋ この商品の仕入価格の改定を登録</a>' : '') +
    '<div class="note">輸出（海外の取引先）の請求書は免税になるため、税率の設定は国内の請求書だけに使います。</div><button class="btn primary" data-act="saveprod" data-id="' + esc(id) + '">保存する</button>' +
    (id !== 'new' ? archBtn('prod', id, p) + '<button class="btn ghost" data-act="p2m" data-id="' + esc(id) + '">資材マスタに移す</button><button class="btn danger" data-act="delprod" data-id="' + esc(id) + '">この商品を削除</button><div id="delbox_slot"></div>' : '') + '</main>';
}
/* ---------- 数量別の販売単価（ロット価格） ---------- */
function tierRowHtml(min, jpy, eurv, memo) {
  return '<div class="tier-row"><label>数量（以上）<input class="t_min" type="number" step="any" min="0" inputmode="decimal" value="' + esc(min) + '"></label>' +
    '<label>単価（円）<input class="t_jpy" type="number" step="any" inputmode="decimal" value="' + esc(jpy) + '"></label>' +
    '<label>単価（ユーロ）<input class="t_eur" type="number" step="any" inputmode="decimal" value="' + esc(eurv) + '"></label>' +
    '<button class="x" data-act="rmtier" aria-label="削除">×</button>' +
    '<input class="t_memo" placeholder="メモ（任意）例：Bonchi向け、2027年2月まで" value="' + esc(memo) + '"><span class="note t_sub"></span></div>';
}
function tierSection(id, p) {
  const n = basisN(p);
  const rows = (id === 'new' ? [] : tiersOf(p)).map((t) => tierRowHtml(t['最小数量'], hasV(t['単価（円）']) ? Math.round(num(t['単価（円）']) * n * 10000) / 10000 : '', hasV(t['単価（ユーロ）']) ? Math.round(num(t['単価（ユーロ）']) * n * 10000) / 10000 : '', t['メモ'])).join('');
  return '<section class="card pad form" id="tiersec"><div class="h2row"><b style="font-size:14px">数量別の販売単価（ロット価格）</b><span class="note">任意</span></div>' +
    '<div class="note">注文の数量が「数量（以上）」に達したときの単価を入れます。例：抹茶 10kg以上は 18,000円、20kg以上は 16,500円。単価は上の販売単価と同じ量あたりの金額です。受注の入力で数量を入れると、当てはまる単価が自動で入ります。</div>' +
    '<div id="tier_rows" style="display:flex;flex-direction:column;gap:10px">' + rows + '</div>' +
    '<div class="btns"><button class="btn ghost" data-act="addtier">＋ 価格の段を追加</button></div></section>';
}
/* ---------- 仕入単価表（見積書の荷姿ごとの仕入単価） ---------- */
function buyRowHtml(u, size, price, min, memo) {
  const kg = u === 'kg' || u === 'g';
  let su = u, sv = size;
  if (u === 'kg' && size !== '' && num(size) < 1) { su = 'g'; sv = Math.round(num(size) * 1000 * 100) / 100; }
  return '<div class="buy-row"><label>入り目（1袋の量）<span class="tk-in"><input class="b2_size" type="number" step="any" min="0" inputmode="decimal" value="' + esc(sv) + '">' +
    (kg ? '<select class="b2_su">' + ['kg', 'g'].map((x) => '<option' + (x === su ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>' : '<span class="u">' + esc(u || '') + '</span>') + '</span></label>' +
    '<label>仕入単価（円/' + esc(u || '単位') + '、税抜）<input class="b2_price" type="number" step="any" inputmode="decimal" value="' + esc(price) + '"></label>' +
    '<label>最低個数<input class="b2_min" type="number" step="1" min="0" inputmode="numeric" value="' + esc(min) + '"></label>' +
    '<button class="x" data-act="rmbuy" aria-label="削除">×</button>' +
    '<input class="b2_memo" placeholder="メモ（任意）例：2026年10月15日の見積、有効期限6か月" value="' + esc(memo) + '"><span class="note b2_sub"></span></div>';
}
function buySection(id, p) {
  const u = p['単位'] || '';
  const rows = (id === 'new' ? [] : buyOf(p)).map((t) => buyRowHtml(u, t['入り目'], t['単価'], t['最低個数'], t['メモ'])).join('');
  return '<section class="card pad form" id="buysec"><div class="h2row"><b style="font-size:14px">仕入単価表（荷姿ごと）</b><span class="note">任意</span></div>' +
    '<div class="note">問屋の見積書で、袋の大きさによって仕入単価が変わるときに入れます。例：20kg袋 15,000円/kg、1kg袋 15,500円/kg（10個から）。発注の入力で数量を入れると、数量がちょうど割り切れる中でいちばん大きい袋を選び、その単価を自動で入れます。最低個数に届かないときは、別途送料の注意を出します。荷姿は発注の画面で選び直せます。</div>' +
    '<div id="buy_rows" style="display:flex;flex-direction:column;gap:10px">' + rows + '</div>' +
    '<div class="btns"><button class="btn ghost" data-act="addbuy">＋ 荷姿を追加</button></div></section>';
}
function buyRows() {
  const u = val2('#pform [data-f="単位"]') || '';
  return [...document.querySelectorAll('#buy_rows .buy-row')].map((r) => { const su = r.querySelector('.b2_su'); let size = r.querySelector('.b2_size').value; if (size !== '' && su && su.value !== u) size = u === 'kg' ? num(size) / 1000 : num(size) * 1000;
    return { size: size === '' ? '' : num(size), price: r.querySelector('.b2_price').value, min: r.querySelector('.b2_min').value, memo: r.querySelector('.b2_memo').value.trim() }; });
}
function updBuy() {
  const u = val2('#pform [data-f="単位"]') || '';
  const bs = buyRows();
  document.querySelectorAll('#buy_rows .buy-row').forEach((r, i) => { const b = bs[i]; r.querySelector('.b2_sub').textContent = b.size > 0 && b.price !== '' ? '1袋 ' + yenP(b.size * num(b.price)) + '（税抜）' : ''; });
}
function tierRows() {
  return [...document.querySelectorAll('#tier_rows .tier-row')].map((r) => ({ min: r.querySelector('.t_min').value, jpy: r.querySelector('.t_jpy').value, eur: r.querySelector('.t_eur').value, memo: r.querySelector('.t_memo').value.trim() }));
}
function updTiers() {
  const unit = val2('#pform [data-f="単位"]') || ''; const bn = num(val2('#pform [data-f="基準数量"]')) > 0 ? num(val2('#pform [data-f="基準数量"]')) : 1;
  document.querySelectorAll('#tier_rows .tier-row').forEach((r) => {
    r.querySelector('.t_min').previousSibling.textContent = '数量（' + (unit || '単位') + '以上）';
    const m = num(r.querySelector('.t_min').value), j = num(r.querySelector('.t_jpy').value), e = num(r.querySelector('.t_eur').value);
    const a = []; if (m && j) a.push(yenP(m / bn * j)); if (m && e) a.push(eur(m / bn * e));
    r.querySelector('.t_sub').textContent = a.length ? qtyFmt(m) + unit + 'で ' + a.join('・') + '（税抜）' : '';
  });
}
/* ---------- 原価の内訳（商品＝原料、資材＝箱・袋・シールなど） ---------- */
function partOf(kind, id) { return kind === '資材' ? D.matMap[id] : D.pMap[id]; }
function partCost(kind, id) { const x = partOf(kind, id); if (!x) return 0; return kind === '資材' ? num(x['単価']) : (costOf(x) || 0); }
function partUnit(kind, id) { const x = partOf(kind, id); return x ? (x['単位'] || '') : ''; }
// 原料が kg 単位なら g で入力する
function inGrams(kind, id) { return kind !== '資材' && partUnit(kind, id) === 'kg'; }
function bomRowHtml(kind, partId, qty, self) {
  const opts = kind === '資材'
    ? D.materials.concat(partId && D.matMap[partId] && D.materials.indexOf(D.matMap[partId]) < 0 ? [D.matMap[partId]] : []).sort((a, b) => (a['資材名'] || '').localeCompare(b['資材名'] || '', 'ja')).map((m) => '<option value="' + esc(m['資材ID']) + '"' + (m['資材ID'] === partId ? ' selected' : '') + '>' + esc(m['資材名']) + '（' + yen(m['単価']) + '/' + esc(m['単位'] || '') + '）</option>').join('')
    : D.products.concat(partId && D.pMap[partId] && D.products.indexOf(D.pMap[partId]) < 0 ? [D.pMap[partId]] : []).filter((p) => p['商品ID'] !== self).sort((a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja')).map((p) => '<option value="' + esc(p['商品ID']) + '"' + (p['商品ID'] === partId ? ' selected' : '') + '>' + esc(p['商品名']) + (costOf(p) != null ? '（' + yen(costOf(p)) + '/' + esc(p['単位'] || '') + '）' : '（原価未設定）') + '</option>').join('');
  const g = partId && inGrams(kind, partId);
  const shown = qty === '' || qty == null ? '' : (g ? Math.round(num(qty) * 1000 * 100) / 100 : num(qty));
  return '<div class="bom-row" data-kind="' + kind + '"><span class="bk">' + (kind === '資材' ? '資材' : '原料') + '</span><select class="b_part"><option value="">' + (kind === '資材' ? '資材を選ぶ' : '原料の商品を選ぶ') + '</option>' + opts + '</select>' +
    '<label class="bq"><input class="b_qty" type="number" step="any" inputmode="decimal" value="' + shown + '"><span class="b_u">' + (partId ? (g ? 'g' : esc(partUnit(kind, partId))) : '') + '</span></label><span class="b_amt note"></span><button class="x" data-act="rmbom" aria-label="削除">×</button></div>';
}
function bomUnit(row) { const kind = row.dataset.kind, id = row.querySelector('.b_part').value; row.querySelector('.b_u').textContent = id ? (inGrams(kind, id) ? 'g' : partUnit(kind, id)) : ''; }
function bomRows() {
  return [...document.querySelectorAll('#bom_rows .bom-row')].map((r) => { const kind = r.dataset.kind, id = r.querySelector('.b_part').value; let q = num(r.querySelector('.b_qty').value); if (id && inGrams(kind, id)) q = q / 1000; return { kind, partId: id, qty: q }; }).filter((b) => b.partId && b.qty > 0);
}
function bomSection(id) {
  const rows = (D.bomBy[id] || []).map((b) => bomRowHtml(b['種類'], b['部品'], b['数量'], id)).join('');
  return '<section class="card pad form" id="bomsec"><div class="h2row"><b style="font-size:14px">原価の内訳（小売商品など）</b><span class="note">任意</span></div>' +
    '<div class="note">原料の商品（例：ゆたかみどり 25g）と資材（例：箱、アルミ袋、シール）を組み合わせると、上の単位と数量あたり（数量が空欄なら1単位あたり）の原価を自動で計算し、標準の仕入単価として保存します。原料の原価は商品マスタの仕入単価、資材の原価は資材マスタの単価を使います。g 単位の原料は g で入力します。</div>' +
    '<div id="bom_rows" style="display:flex;flex-direction:column;gap:8px">' + rows + '</div>' +
    '<div class="btns"><button class="btn ghost" data-act="addbom" data-kind="商品" data-id="' + esc(id) + '">＋ 原料を追加</button><button class="btn ghost" data-act="addbom" data-kind="資材" data-id="' + esc(id) + '">＋ 資材を追加</button></div>' +
    '<div class="sumbox" id="bom_sum"></div></section>';
}
function val2(sel) { const e = document.querySelector(sel); return e ? e.value : ''; }
function updBom() {
  updTiers(); updBuy();
  { const pr = document.getElementById('p_retail'); if (pr) { const v = num(val2('#pform [data-f="小売単価（円）"]')); pr.textContent = v ? '税込 ' + yenP(v * (val2('#pform [data-f="税率"]') === '10' ? 1.1 : 1.08)) : '店頭やイベントで売る価格。個人のお客さまの受注で使います。'; } }
  const sec = document.getElementById('bomsec'); if (!sec) return;
  let total = 0; let n = 0;
  sec.querySelectorAll('.bom-row').forEach((r) => {
    const kind = r.dataset.kind, id = r.querySelector('.b_part').value; let q = num(r.querySelector('.b_qty').value);
    if (id && inGrams(kind, id)) q = q / 1000;
    const a = id && q > 0 ? q * partCost(kind, id) : 0; if (a) n++;
    total += a; r.querySelector('.b_amt').textContent = a ? yen(Math.round(a * 100) / 100) : '';
  });
  const costIn = document.querySelector('#pform [data-f="仕入単価"]');
  if (costIn) { costIn.disabled = n > 0; if (n > 0) costIn.value = Math.round(total * 100) / 100; }
  const price = num(val2('#pform [data-f="標準単価（円）"]')); const unit = val2('#pform [data-f="単位"]') || '単位';
  const bn = num(val2('#pform [data-f="基準数量"]')) > 0 ? num(val2('#pform [data-f="基準数量"]')) : 1; const basis = qtyFmt(bn) + unit;
  const pb = document.getElementById('pbasis'); if (pb) { const cost = num(val2('#pform [data-f="仕入単価"]')); const per = []; if (price) per.push('販売 ' + yenP(price / bn)); if (cost) per.push('仕入 ' + yenP(cost / bn)); pb.innerHTML = bn !== 1 ? '販売単価と仕入単価は <b>' + esc(basis) + 'あたり</b>の金額を入力します。' + (per.length ? '1' + esc(unit) + 'あたりに直すと、' + per.join('、') + 'です。' : '') + '受注や在庫の数量は ' + esc(unit) + ' で数えます。' : '数量が空欄のため、販売単価と仕入単価は <b>1' + esc(unit) + 'あたり</b>の金額です。サンプルの小袋などは、数量に袋の中身の量（例：単位 g、数量 20）を入れます。'; }
  document.getElementById('bom_sum').innerHTML = n ? '<span class="note">原価（' + esc(basis) + 'あたり）</span><b>' + yen(Math.round(total * 100) / 100) + '</b>' + (price ? '<span class="note" style="flex-basis:100%">販売単価 ' + yen(price) + ' に対する原価率 ' + Math.round(total / price * 1000) / 10 + '%・粗利 ' + yen(Math.round((price - total) * 100) / 100) + '</span>' : '') : '<span class="note">内訳がないときは、上の「標準の仕入単価」をそのまま使います。</span>';
}
/* ---------- アーカイブ（一覧から隠す。マスタの「アーカイブ・削除済み」から戻せる） ---------- */
function archBtn(kind, id, x) {
  return hiddenItem(x) ? '<button class="btn primary" data-act="unarch" data-kind="' + kind + '" data-id="' + esc(id) + '">一覧に戻す</button>'
    : '<button class="btn ghost" data-act="arch" data-kind="' + kind + '" data-id="' + esc(id) + '">アーカイブする</button>';
}
function archBanner(x) {
  if (!hiddenItem(x)) return '';
  return '<div class="banner-amber">' + (truthy(x['削除済み']) ? '削除済みです（取引の記録があるため残しています）。' : 'アーカイブ中です。') + '一覧や選択肢には出ません。下の「一覧に戻す」で戻せます。</div>';
}
function viewArchive() {
  const row = (kind, x) => {
    const id = kind === 'prod' ? x['商品ID'] : x['資材ID'];
    const name = kind === 'prod' ? x['商品名'] : x['資材名'];
    const href = (kind === 'prod' ? '#/product-edit/' : '#/material-edit/') + encodeURIComponent(id);
    const sub = kind === 'prod' ? '商品・' + saleCat(x) + (supName(x['仕入先']) ? '・' + esc(supName(x['仕入先'])) : '') : '資材・' + (supName(x['仕入先']) ? esc(supName(x['仕入先'])) + '・' : '') + '単価 ' + (hasV(x['単価']) ? yenP(x['単価']) + '/' + esc(x['単位'] || '') : '未設定');
    return '<div class="row"><a class="c" href="' + href + '" style="color:var(--ink);font-weight:500;text-decoration:none;flex:1;min-width:0">' + esc(name) + '<span class="note" style="display:block;font-weight:400">' + sub + '</span></a><button class="btn ghost" style="flex:none;width:auto;padding:8px 14px;font-size:13px" data-act="unarch" data-kind="' + kind + '" data-id="' + esc(id) + '">一覧に戻す</button></div>';
  };
  const sec = (title, note, items) => '<p class="sec-title">' + title + '（' + items.length + '件）</p>' + (note ? '<div class="note">' + note + '</div>' : '') + '<div class="card list">' + (items.map((x) => row(x[0], x[1])).join('') || '<div class="empty">ありません</div>') + '</div>';
  const pa = D.productsAll.filter((p) => truthy(p['アーカイブ']) && !truthy(p['削除済み'])).map((p) => ['prod', p]);
  const ma = D.materialsAll.filter((m) => truthy(m['アーカイブ']) && !truthy(m['削除済み'])).map((m) => ['mat', m]);
  const del = D.productsAll.filter((p) => truthy(p['削除済み'])).map((p) => ['prod', p]).concat(D.materialsAll.filter((m) => truthy(m['削除済み'])).map((m) => ['mat', m]));
  return top('アーカイブ・削除済み', { back: true }) + '<main class="view" style="gap:12px">' +
    '<div class="note">ここにある商品と資材は、マスタの一覧、受注や発注の選択肢、在庫の一覧に出ません。過去の受注や在庫の記録には、名前がそのまま表示されます。「一覧に戻す」で元に戻せます。</div>' +
    sec('アーカイブした商品', '', pa) + sec('アーカイブした資材', '', ma) +
    sec('削除済み', '取引の記録があるため、削除したときに行を残したものです。', del) + '</main>';
}
/* ---------- 削除の確認（取引の記録がある商品と資材） ---------- */
function prodRefs(id) {
  const orders = new Set(D.lines.filter((l) => l['商品'] === id).map((l) => l['受注ID']));
  const moves = D.movements.filter((m) => m['商品'] === id);
  const stockQty = r3(D.stock.filter((g) => g.pid === id).reduce((a, g) => a + g.qty, 0));
  const pos = new Set((D.purchaseLines || []).filter((l) => l['商品'] === id).map((l) => l['発注ID']));
  const users = D.boms.filter((b) => b['種類'] !== '資材' && b['部品'] === id).map((b) => (D.pMap[b['商品']] || {})['商品名'] || b['商品']);
  const u = (D.pMap[id] || {})['単位'] || '';
  const a = [];
  if (orders.size) a.push('受注 ' + orders.size + '件');
  if (pos.size) a.push('発注 ' + pos.size + '件');
  if (moves.length) a.push('在庫の記録 ' + moves.length + '件（現在の在庫 ' + qtyFmt(stockQty) + u + '）');
  if (users.length) a.push('原価の内訳で使っている商品 ' + users.length + '件（' + users.map(esc).join('、') + '）');
  return a;
}
function matRefs(id) {
  const users = D.boms.filter((b) => b['種類'] === '資材' && b['部品'] === id).map((b) => (D.pMap[b['商品']] || {})['商品名'] || b['商品']);
  return users.length ? ['原価の内訳で使っている商品 ' + users.length + '件（' + users.map(esc).join('、') + '）'] : [];
}
function showDelBox(kind, id, refs) {
  const what = kind === 'prod' ? 'この商品' : 'この資材';
  const after = kind === 'prod'
    ? '削除すると、商品マスタ、受注や発注の商品の選択肢、在庫の一覧から消えます。過去の受注、発注、在庫の記録はそのまま残り、商品名も表示されます。原価の内訳で使っている商品の原価は変わりません。'
    : '削除すると、資材マスタと原価の内訳の選択肢から消えます。すでに使っている商品の原価の内訳には残り、原価も変わりません。';
  document.getElementById('delbox_slot').innerHTML = '<section class="card pad form delbox"><b style="color:var(--red)">' + what + 'にはまだ取引の記録があります</b>' +
    '<ul class="note" style="margin:0;padding-left:18px">' + refs.map((r) => '<li>' + r + '</li>').join('') + '</ul><div class="note">' + after + '</div>' +
    '<label class="check"><input type="checkbox" id="del_ok">取引があることを確認したうえで、' + what + 'を削除する</label>' +
    '<button class="btn danger" id="del_go" data-act="delforce" data-kind="' + kind + '" data-id="' + esc(id) + '" disabled>削除する</button></section>';
  document.getElementById('delbox_slot').scrollIntoView({ block: 'center' });
}
function viewMaterials() {
  const used = {}; D.boms.forEach((b) => { if (b['種類'] === '資材') used[b['部品']] = (used[b['部品']] || 0) + 1; });
  const rows = D.materials.slice().sort((a, b) => (a['資材名'] || '').localeCompare(b['資材名'] || '', 'ja')).map((m) => '<a class="row" href="#/material-edit/' + encodeURIComponent(m['資材ID']) + '"><span class="c" style="color:var(--ink);font-weight:500">' + esc(m['資材名']) +
    '<span class="note" style="display:block;font-weight:400">' + (supName(m['仕入先']) ? esc(supName(m['仕入先'])) + '・' : '') + '使っている商品 ' + (used[m['資材ID']] || 0) + '件</span></span><span class="note" style="flex:none">' + yen(m['単価']) + '/' + esc(m['単位'] || '') + '</span></a>').join('');
  return top('資材マスタ', { back: true }) + '<main class="view" style="gap:12px"><div class="note">箱、袋、シールなど、商品を作るときに使う資材です。商品マスタの「原価の内訳」で使います。</div><div class="card list">' + (rows || '<div class="empty">資材はまだありません</div>') + '</div>' +
    '<button class="btn primary" data-act="open" data-href="#/material-edit/new">＋ 資材を追加</button></main>';
}
function viewMaterialForm(id) {
  const m = id === 'new' ? { '単位': '枚' } : (D.matMap[id] || {});
  const sups = D.suppliers.slice().sort((a, b) => (a['仕入先名'] || '').localeCompare(b['仕入先名'] || '', 'ja'));
  const ps = D.boms.filter((b) => b['種類'] === '資材' && b['部品'] === id).map((b) => D.pMap[b['商品']]).filter(Boolean);
  return top(id === 'new' ? '資材を追加' : '資材を編集', { back: true }) + '<main class="view" style="gap:12px">' + archBanner(m) + '<section class="card pad form" id="matform">' +
    '<label>資材名<input data-f="資材名" value="' + esc(m['資材名']) + '" placeholder="例：Mood Tea Breeze is Nice 箱"></label>' +
    '<div class="two"><label>単価（円、税抜）<input data-f="単価" type="number" step="any" inputmode="decimal" value="' + esc(m['単価']) + '"></label><label>単位<select data-f="単位">' + ['枚', '個', '袋', '箱', '本', '巻', 'm', 'g'].concat(m['単位'] && ['枚', '個', '袋', '箱', '本', '巻', 'm', 'g'].indexOf(m['単位']) < 0 ? [m['単位']] : []).map((x) => '<option' + (x === m['単位'] ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label></div>' +
    '<label>仕入先（任意）<select data-f="仕入先"><option value="">未設定</option>' + sups.map((x) => '<option value="' + esc(x['仕入先ID']) + '"' + (x['仕入先ID'] === m['仕入先'] ? ' selected' : '') + '>' + esc(supLabel(x)) + '</option>').join('') + '</select></label>' +
    '<label>メモ<textarea data-f="メモ" placeholder="例：100枚単位で発注、ロット価格など">' + esc(m['メモ']) + '</textarea></label></section>' +
    '<div class="note">単価を変えても、使っている商品の原価は自動では変わりません。商品マスタで商品を開いて保存し直すと、新しい単価で計算し直します。</div>' +
    '<button class="btn primary" data-act="savemat" data-id="' + esc(id) + '">保存する</button>' +
    (id !== 'new' ? '<p class="sec-title">この資材を使う商品（' + ps.length + '件）</p><div class="card list">' + (ps.map((p) => '<a class="row" href="#/product-edit/' + encodeURIComponent(p['商品ID']) + '"><span class="c" style="color:var(--ink)">' + esc(p['商品名']) + '</span><span class="note" style="flex:none">原価 ' + yen(costOf(p)) + '</span></a>').join('') || '<div class="empty">まだありません</div>') + '</div>' +
      archBtn('mat', id, m) + '<button class="btn danger" data-act="delmat" data-id="' + esc(id) + '">この資材を削除</button><div id="delbox_slot"></div>' : '') + '</main>';
}
function viewSuppliers() {
  const val2 = {}; D.stock.forEach((g) => { const k = g.p['仕入先'] || ''; val2[k] = (val2[k] || 0) + g.value; });
  const cnt = {}; D.products.forEach((p) => { const k = p['仕入先'] || ''; cnt[k] = (cnt[k] || 0) + 1; });
  const rows = D.suppliers.slice().sort((a, b) => (a['仕入先名'] || '').localeCompare(b['仕入先名'] || '', 'ja')).map((x) => '<a class="row" href="#/supplier-edit/' + encodeURIComponent(x['仕入先ID']) + '"><span class="c" style="color:var(--ink);font-weight:500">' + esc(x['仕入先名']) + '<span class="sup-origin' + (x['産地'] ? '' : ' empty') + '">' + (x['産地'] ? esc(x['産地']) : '産地 未入力') + '</span>' +
    '<span class="note" style="display:block;font-weight:400">商品 ' + (cnt[x['仕入先ID']] || 0) + '件' + (x['支払条件'] ? '・' + esc(x['支払条件']) : '') + (x['担当者名'] ? '・' + esc(x['担当者名']) : '') + '</span></span><span class="note" style="flex:none">在庫金額 ' + yen(val2[x['仕入先ID']] || 0) + '</span></a>').join('');
  return top('仕入先マスタ', { back: true }) + '<main class="view" style="gap:12px"><div class="card list">' + (rows || '<div class="empty">仕入先はまだありません</div>') + '</div>' +
    '<button class="btn primary" data-act="open" data-href="#/supplier-edit/new">＋ 仕入先を追加</button></main>';
}
function viewSupplierForm(id) {
  const x = id === 'new' ? {} : (D.supMap[id] || {});
  const f = (k, label, type) => '<label>' + label + '<input data-f="' + k + '" type="' + (type || 'text') + '" value="' + esc(x[k]) + '"></label>';
  const ps = D.products.filter((p) => p['仕入先'] === id);
  return top(id === 'new' ? '仕入先を追加' : '仕入先を編集', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="supform"><div class="two">' + f('仕入先名', '仕入先名（例：八万寿茶園）') + f('産地', '産地（例：屋久島）') + '</div>' + f('担当者名', '担当者') +
    '<div class="two">' + f('電話', '電話', 'tel') + f('メール', 'メール', 'email') + '</div>' + f('住所', '住所') + f('支払条件', '支払条件（例：月末締め翌月末払い）') +
    '<div class="two">' + f('送料条件', '送料の条件（例：税抜3万円以上で無料）') + f('送料無料の下限', '送料無料になる注文額（税抜、円）', 'number') + '</div><div class="note">送料無料になる注文額を入れると、発注の画面であと何円で無料になるかを表示します。</div>' +
    '<label>メモ<textarea data-f="メモ">' + esc(x['メモ']) + '</textarea></label></section><button class="btn primary" data-act="savesup" data-id="' + esc(id) + '">保存する</button>' + (id !== 'new' ? '<button class="btn" data-act="open" data-href="#/new-po?s=' + encodeURIComponent(id) + '">この仕入先に発注する</button><button class="btn ghost" data-act="open" data-href="#/price-edit/new?s=' + encodeURIComponent(id) + '">この仕入先の価格改定を登録</button>' + pcListFor((c) => c['仕入先'] === id, '価格改定の記録') : '') +
    (id !== 'new' ? '<p class="sec-title">この仕入先の商品（' + ps.length + '件）</p><div class="card list">' + (ps.map((p) => '<a class="row" href="#/product-edit/' + encodeURIComponent(p['商品ID']) + '"><span class="c" style="color:var(--ink)">' + esc(p['商品名']) + '</span><span class="note" style="flex:none">' + (costOf(p) != null ? '仕入 ' + yen(costOf(p)) : '仕入単価未設定') + '</span></a>').join('') || '<div class="empty">まだありません</div>') + '</div>' +
      (ps.length ? '<div class="note">商品がある仕入先は削除できません。</div>' : '<button class="btn danger" data-act="delsup" data-id="' + esc(id) + '">この仕入先を削除</button>') : '') + '</main>';
}

/* ================= 入力 ================= */
function viewInput() {
  const cnt = (s) => D.orders.filter((o) => o.status === s).length;
  const recent = D.orders.slice(0, 6).map((o) => '<a class="row" href="#/order/' + encodeURIComponent(o['受注ID']) + '"><span class="c" style="color:var(--ink)">' + esc(o.c['取引先名']) + '　' + esc(o.no) + '</span><span class="note" style="flex:none">' + md(o['受注日']) + '</span></a>').join('');
  const tasks = D.tasks.filter((t) => !truthy(t['完了'])).length;
  return top('入力') + '<main class="view">' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">受注</p><div class="tiles">' +
    '<button class="tile primary" data-act="open" data-href="#/new-order">受注を登録</button>' +
    '<button class="tile" data-act="goorders" data-chip="unshipped">出荷を記録<small>出荷待ち ' + cnt('unshipped') + '件</small></button>' +
    '<button class="tile" data-act="goorders" data-chip="uninvoiced">請求を記録<small>請求待ち ' + cnt('uninvoiced') + '件</small></button>' +
    '<button class="tile" data-act="goorders" data-chip="unpaid">入金を記録<small>入金待ち ' + cnt('unpaid') + '件</small></button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">発注（仕入）</p><div class="tiles">' +
    '<button class="tile" data-act="open" data-href="#/new-po">発注を登録</button>' +
    '<button class="tile" data-act="gopo" data-chip="ordered">入荷を記録<small>入荷待ち ' + D.purchases.filter((x) => x.status === 'ordered').length + '件</small></button>' +
    '<button class="tile" data-act="gopo" data-chip="unpaid">支払を記録<small>支払待ち ' + D.purchases.filter((x) => x.status === 'unpaid').length + '件</small></button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">経費</p><div class="tiles">' +
    '<button class="tile primary" data-act="newexp">領収書を登録<small>撮影すると自動で読み取り</small></button>' +
    '<button class="tile" data-act="open" data-href="#/expenses">経費の一覧<small>' + D.expenses.length + '件' + (D.expenses.filter((x) => x.unsettled).length ? '・立替の未精算 ' + D.expenses.filter((x) => x.unsettled).length + '件' : '') + '</small></button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">営業</p><div class="tiles">' +
    '<button class="tile" data-act="open" data-href="#/customer-edit/new?phase=' + encodeURIComponent('パイプライン') + '">リードを追加<small>営業先の候補</small></button>' +
    '<button class="tile" data-act="open" data-href="#/project-edit/new">プロジェクトを追加<small>進行中 ' + D.projects.filter((x) => (x['状態'] || '進行中') === '進行中').length + '件</small></button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">在庫</p><div class="tiles">' +
    '<button class="tile" data-act="open" data-href="#/stock-op/in">入庫</button><button class="tile" data-act="open" data-href="#/stock-op/out">出庫</button>' +
    '<button class="tile" data-act="open" data-href="#/stock-op/move">在庫移動</button><button class="tile" data-act="open" data-href="#/stocktake">棚卸</button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">マスタ</p><div class="tiles">' +
    '<button class="tile" data-act="open" data-href="#/customer-edit/new">取引先を追加</button><button class="tile" data-act="open" data-href="#/product-edit/new">商品を追加</button><button class="tile" data-act="open" data-href="#/supplier-edit/new">仕入先を追加</button><button class="tile" data-act="open" data-href="#/suppliers">仕入先マスタ</button><button class="tile" data-act="open" data-href="#/materials">資材マスタ</button><button class="tile" data-act="open" data-href="#/price-edit/new">仕入価格の改定を登録</button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">その他</p><div class="tiles">' +
    '<button class="tile" data-act="open" data-href="#/task-edit/new">タスクを追加<small>未完了 ' + tasks + '件</small></button></div></section>' +
    '<section style="display:flex;flex-direction:column;gap:8px"><p class="note" style="margin:0">最近の受注</p><div class="card list">' + recent + '</div></section></main>';
}
function viewTask(id) {
  const t = D.tMap[id];
  if (!t) return top('タスク', { back: true }) + '<main class="view"><div class="empty">タスクが見つかりません</div></main>';
  const dd = due(t['期日']);
  return top('タスク', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad" style="display:flex;flex-direction:column;gap:8px"><b style="font-size:17px">' + esc(t['作業']) + '</b><span>' + esc(t['案件名']) + '</span>' +
    '<div><span class="pill ' + dd.cls + '">期日 ' + ymd(t['期日']) + '（' + esc(dd.label) + '）</span></div></section>' +
    '<section class="card kv"><div><span>担当者</span><span>' + esc(t['担当者']) + '</span></div><div><span>状態</span><span>' + (truthy(t['完了']) ? '完了' : '未完了') + '</span></div></section>' +
    (t['メモ'] ? '<section class="card memo">' + esc(t['メモ']) + '</section>' : '') +
    (truthy(t['完了']) ? '' : '<button class="btn primary" data-act="donetask" data-id="' + esc(id) + '">完了にする</button>') + '</main>';
}
function viewTaskForm() {
  return top('タスクを追加', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="tform">' +
    '<label>作業<input data-f="作業" placeholder="例：説明会申込"></label><label>案件名<input data-f="案件名" placeholder="例：目黒区補助金"></label>' +
    '<label>期日<input type="date" data-f="期日" value="' + addDays(todayStr(), 1) + '"></label><label>メモ（任意）<textarea data-f="メモ"></textarea></label></section>' +
    '<div class="note">ルールで自動表示されない用事だけを登録します。受注の工程は登録しなくても自動で表示されます。</div><button class="btn primary" data-act="savetask">登録する</button></main>';
}

/* ---------- 領収書の文字（OCR）から項目を取り出す ---------- */
const ACCOUNTS = ['荷造運賃', '通信費', '旅費交通費', '会議費', '接待交際費', '消耗品費', '仕入高', '外注費', '広告宣伝費', '支払手数料', '地代家賃', '水道光熱費', '新聞図書費', '研修費', '租税公課', '雑費'];
const PAY_METHODS = ['個人立替', '法人カード', '現金（会社）', '銀行振込', 'その他'];
const VENDOR_RULES = [
  [/佐川急便/, '佐川急便', '荷造運賃'], [/ヤマト運輸|クロネコ/, 'ヤマト運輸', '荷造運賃'], [/日本郵便|郵便局/, '日本郵便', '荷造運賃'], [/西濃運輸|福山通運/, '', '荷造運賃'], [/DHL|FedEx|フェデックス/i, '', '荷造運賃'],
  [/タクシー|交通[（(]株|自動車[（(]株|日の丸|帝都|国際自動車|メータ運賃|迎車/, '', '旅費交通費'], [/ガソリン|ハイオク|軽油|ENEOS|エネオス|出光|apollo|コスモ石油|昭和シェル/i, '', '旅費交通費'], [/JR|鉄道|乗車券|特急券|高速道路|NEXCO|駐車/, '', '旅費交通費'],
  [/セブン.?イレブン/, 'セブン-イレブン', '消耗品費'], [/ローソン/, 'ローソン', '消耗品費'], [/ファミリーマート/, 'ファミリーマート', '消耗品費'], [/ドン・?キホーテ/, 'ドン・キホーテ', '消耗品費'], [/ヨドバシ|ビックカメラ|ダイソー|無印良品|東急ハンズ|ハンズ|ロフト|アスクル|モノタロウ/, '', '消耗品費'],
  [/ご飲食|飲食代|料理|食堂|レストラン|BAR\b|居酒屋|カフェ|珈琲|コーヒー|ドリンク|ワイン/i, '', '会議費'],
  [/印紙|収入印紙/, '', '租税公課'], [/書店|ブックス|紀伊國屋|丸善/, '', '新聞図書費']
];
function zen2han(s) { return String(s || '').replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[，]/g, ',').replace(/[．]/g, '.').replace(/[￥]/g, '¥').replace(/[：]/g, ':').replace(/[－ー―‐−]/g, (c, i, s2) => (/\d/.test(s2[i - 1] || '') && /\d/.test(s2[i + 1] || '') ? '-' : c)).replace(/％/g, '%').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/\u3000/g, ' '); }
function amt(s) { const m = /([0-9]{1,3}(?:[,.][0-9]{3})+|[0-9]+)/.exec(String(s).replace(/\s/g, '')); return m ? Number(m[1].replace(/[,.]/g, '')) : null; }
function parseReceipt(raw, history, today) {
  const text = zen2han(raw);
  const lines = text.replace(/合\s+計/g, '合計').replace(/領\s*収\s*(書|証)/g, '領収$1').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const flat = lines.join('\n');
  const r = { found: [] };
  today = today || new Date().toISOString().slice(0, 10);
  const ty = +today.slice(0, 4);
  // 日付
  const cand = [];
  const push = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; if (m < 1 || m > 12 || d < 1 || d > 31) return; const s = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); if (y >= ty - 2 && s <= addDays(today, 1)) cand.push(s); };
  let m; const reDate = /(20\d{2}|['’`]\s?\d{2})\s*[年\/.\-]\s*(\d{1,2})\s*[月\/.\-]\s*(\d{1,2})/g;
  while ((m = reDate.exec(flat))) push(m[1].replace(/['’`\s]/g, ''), m[2], m[3]);
  const reR = /(?:令和|R)\s*(\d{1,2})\s*[年.\/]\s*(\d{1,2})\s*[月.\/]\s*(\d{1,2})/g;
  while ((m = reR.exec(flat))) push(2018 + +m[1], m[2], m[3]);
  if (!cand.length) { const reS = /(?:日付|発行日)\s*:?\s*(\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})/g; while ((m = reS.exec(flat))) push(m[1], m[2], m[3]); }
  if (cand.length) { r.date = cand[0]; r.found.push('日付'); }
  // 登録番号（T＋13桁。読み取りで数字の間に空白が入ることがある）
  m = /T\s*[-:]?\s*((?:\d[\s\-]*){13})/.exec(flat.replace(/登録番号\s*:?\s*/g, ''));
  if (m) { const d = m[1].replace(/\D/g, '').slice(0, 13); if (d.length === 13) { r.regNo = 'T' + d; r.found.push('登録番号'); } }
  // 合計
  const totalKey = /(合計金額|ご請求額|領収金額|お買上計|お買上げ|総合計|合計|運賃料金計|お支払い?金額|ご利用金額|金額)/;
  const skip = /(内消費税|消費税|税額|お預り|お預かり|お釣り|釣銭|対象|小計|値引|ポイント)/;
  const yenOf = (s) => { const mm = /[¥\\]\s*([0-9][0-9,\.]*)|([0-9][0-9,]*)\s*円/.exec(s.replace(/\s(?=[0-9,])/g, '')); return mm ? amt(mm[1] || mm[2]) : null; };
  let total = null;
  for (let i = 0; i < lines.length && total == null; i++) {
    const l = lines[i];
    if (!totalKey.test(l) || /上記|但し/.test(l) || skip.test(l.replace(totalKey, ''))) continue;
    let v = yenOf(l); if (v == null) v = amt(l.replace(totalKey, '').replace(/[^0-9,\.]/g, ' ')) || null;
    if (v == null && lines[i + 1]) v = yenOf(lines[i + 1]) || (/^[¥\\]?\s*[0-9][0-9,]*\s*(円|-)?\s*(\(税込\))?$/.test(lines[i + 1]) ? amt(lines[i + 1]) : null);
    if (v) total = v;
  }
  if (total == null) { // 「¥」がついた金額のうち最大のもの
    let mx = 0; lines.forEach((l) => { if (skip.test(l)) return; const v = yenOf(l); if (v && v > mx && v < 10000000) mx = v; }); if (mx) total = mx;
  }
  if (total) { r.total = total; r.found.push('合計'); }
  // 税率ごとの金額と消費税
  const rateAmt = (rate) => { const re = new RegExp(rate + '\\s*%\\s*(?:対象(?:商品)?|標準)?\\s*[¥\\\\]?\\s*([0-9][0-9,]*)'); const mm = re.exec(flat.replace(/税率\s*/g, '')); return mm ? amt(mm[1]) : null; };
  const taxRe = /(?:内消費税(?:等)?|消費税(?:等)?|税額|\(税)\s*(?:\d+\s*%\s*(?:対象)?)?\s*[¥\\]?\s*([0-9][0-9,]*)/g;
  const taxes = []; while ((m = taxRe.exec(flat))) { const v = amt(m[1]); if (v != null && v !== 8 && v !== 10) taxes.push(v); }
  const has8 = /8\s*%|軽減/.test(flat), has10 = /10\s*%/.test(flat);
  if (total) {
    if (has8 && has10) {
      const a8 = rateAmt(8), a10 = rateAmt(10);
      if (a8 != null && a10 != null) {
        // 税抜の金額が書かれている場合は、税込に直して合計と合うほうを使う
        const inc = a8 + a10 === total, exc = Math.round(a8 * 1.08) + Math.round(a10 * 1.1);
        r.amt8 = inc ? a8 : Math.floor(a8 * 1.08); r.amt10 = inc ? a10 : total - r.amt8;
        if (!inc && Math.abs(exc - total) > 3) { r.amt10 = total - a8; r.amt8 = a8; }
      } else if (a8 != null) { r.amt8 = a8; r.amt10 = total - a8; } else if (a10 != null) { r.amt10 = a10; r.amt8 = total - a10; }
    } else if (has8 && !has10) r.amt8 = total;
    else r.amt10 = total;
    r.amt8 = r.amt8 || 0; r.amt10 = r.amt10 || 0;
    const t10 = Math.floor(r.amt10 * 10 / 110), t8 = Math.floor(r.amt8 * 8 / 108);
    // 書かれている消費税が計算と近ければ、書かれている額を使う
    const near = (calc) => taxes.find((v) => Math.abs(v - calc) <= 1);
    r.tax10 = r.amt10 ? (near(t10) != null ? near(t10) : t10) : 0;
    r.tax8 = r.amt8 ? (near(t8) != null ? near(t8) : t8) : 0;
    r.found.push('税率ごとの金額');
  }
  // 送り状番号、品目
  m = /送り状\s*No\.?\s*:?\s*\n?\s*([0-9]{4}[\s\-]?[0-9]{4}[\s\-]?[0-9]{4})/.exec(flat);
  if (m) r.item = '送料（送り状 ' + m[1].replace(/\s/g, '-') + '）';
  else if ((m = /(レギュラー|ハイオク|軽油)[^\n]*?([0-9]+\.[0-9]+)\s*[LＬℓ]/.exec(flat))) r.item = (m[1] === 'レギュラー' ? 'レギュラーガソリン' : m[1]) + ' ' + m[2] + 'L';
  else if (/ご飲食|飲食代/.test(flat)) r.item = '飲食代';
  else if (/メータ運賃|迎車|タクシー/.test(flat)) r.item = 'タクシー代';
  // 支払先と勘定科目：登録番号が過去の経費にあれば、その支払先と勘定科目を使う
  const prev = r.regNo ? (history || []).filter((x) => x['登録番号'] === r.regNo).sort((a, b) => String(b['日付']).localeCompare(String(a['日付'])))[0] : null;
  if (prev) { r.vendor = prev['支払先']; r.account = prev['勘定科目']; r.payMethod = prev['支払方法']; if (!r.item && prev['品目'] && !/送り状/.test(prev['品目'])) r.item = prev['品目']; r.fromHistory = true; }
  const rule = VENDOR_RULES.find((x) => x[0].test(flat));
  if (!r.account && rule) r.account = rule[2];
  if (!r.vendor) {
    const corp = lines.find((l) => /(株式会社|有限会社|合同会社|\(株\)|\(有\)|㈱|㈲|LTD\.?|Inc\.?|Co\.,)/i.test(l) && !/保険|取扱|代理店|引受/.test(l) && l.length <= 40);
    const shop = lines.find((l) => /(店|営業所|本店|支店)\s*$/.test(l) && l.length <= 30 && !/販売店|代理店/.test(l));
    let v = '';
    if (rule && rule[1]) v = rule[1] + (shop && shop.indexOf(rule[1]) < 0 && /店|営業所/.test(shop) ? ' ' + shop : '');
    else if (corp && shop && corp !== shop) v = corp.replace(/\s+/g, ' ') + ' ' + shop;
    else v = corp || shop || '';
    if (!v) v = lines.find((l) => l.length >= 2 && l.length <= 30 && !/(領収|レシート|日付|No\.?|TEL|電話|〒|登録番号|様|但し|上記|合計|^[0-9¥\\\-\s:\/年月日()]+$|[0-9]{2,}-[0-9]{2,})/i.test(l)) || '';
    r.vendor = v.replace(/\s+/g, ' ').trim();
  }
  if (r.vendor) r.found.push('支払先');
  if (r.account) r.found.push('勘定科目');
  return r;
}

/* ================= 経費（領収書） ================= */
function buildExpenses(d) {
  d.expenses = d.expenses || []; d.expMap = {}; d.expByPj = {}; d.expActs = [];
  const eom = (s) => { const a = s.split('-'); const x = new Date(+a[0], +a[1] + 1, 0); return isoDate(x); };
  const byPerson = {};
  d.expenses.forEach((x) => {
    d.expMap[x['経費ID']] = x;
    x.amount = num(x['合計']);
    x.unsettled = x['支払方法'] === '個人立替' && !x['精算日'];
    x.freee = truthy(x['freee登録済み']);
    if (x['プロジェクト']) { const g = d.expByPj[x['プロジェクト']] || (d.expByPj[x['プロジェクト']] = { sum: 0, list: [] }); g.sum += x.amount; g.list.push(x); }
    if (x.unsettled && x['日付']) { const k = x['立替者'] || '（立替者未入力）'; const g = byPerson[k] || (byPerson[k] = { n: 0, sum: 0, due: '9' }); g.n++; g.sum += x.amount; const dd = eom(x['日付']); if (dd < g.due) g.due = dd; }
  });
  Object.keys(byPerson).forEach((k) => { const g = byPerson[k]; d.expActs.push({ '作業': '立替精算', '案件名': String(k).replace(/@.*$/, '') + ' ' + g.n + '件 ' + yen(g.sum), '期日': g.due, href: '#/expenses?f=unsettled' }); });
  d.expenses.sort((a, b) => (b['日付'] || '').localeCompare(a['日付'] || '') || (b['登録日'] || '').localeCompare(a['登録日'] || ''));
}
const EXP_CHIPS = [['all', 'すべて', () => true], ['unsettled', '立替の未精算', (x) => x.unsettled], ['nofreee', 'freee未登録', (x) => !x.freee]];
function filteredExpenses() {
  const chip = EXP_CHIPS.find((c) => c[0] === ui.expChip) || EXP_CHIPS[0];
  const q = (ui.expQ || '').trim().toLowerCase();
  return D.expenses.filter(chip[2]).filter((x) => !q || [x['支払先'], x['勘定科目'], x['品目'], x['メモ'], x['登録番号'], x['合計']].join(' ').toLowerCase().indexOf(q) >= 0);
}
function expRow(x) {
  const pj = x['プロジェクト'] && D.pjMap[x['プロジェクト']];
  return '<a class="row" href="#/expense/' + encodeURIComponent(x['経費ID']) + '"><span class="t" style="flex:none;width:44px">' + md(x['日付']) + '</span><span class="c" style="color:var(--ink)">' + esc(x['支払先'] || '（支払先未入力）') +
    '<span class="note" style="display:block">' + esc([x['勘定科目'], x['品目'], pj ? pj['プロジェクト名'] : ''].filter(Boolean).join('・')) + '</span></span>' +
    (x.unsettled ? '<span class="pill amber">未精算</span>' : '') + '<b style="flex:none;font-size:14px">' + yen(x.amount) + '</b></a>';
}
function expListHtml() {
  const list = filteredExpenses();
  if (!list.length) return '<div class="card"><div class="empty">該当する経費はありません</div></div>';
  const by = {}; list.forEach((x) => { const k = (x['日付'] || '').slice(0, 7) || '日付なし'; (by[k] = by[k] || []).push(x); });
  return Object.keys(by).sort().reverse().map((k) => '<div class="h2row" style="margin-top:4px"><p class="sec-title">' + (k === '日付なし' ? k : k.slice(0, 4) + '年' + (+k.slice(5)) + '月') + '</p><span class="note">' + by[k].length + '件・' + yen(by[k].reduce((s, x) => s + x.amount, 0)) + '</span></div><div class="card list">' + by[k].map(expRow).join('') + '</div>').join('');
}
function viewExpenses(q) {
  if (q && q.get('f')) ui.expChip = q.get('f');
  const list = filteredExpenses();
  const bulk = ui.expChip === 'unsettled' && list.length ? '<button class="btn ghost" data-act="expsettle">表示中の ' + list.length + '件（' + yen(list.reduce((s, x) => s + x.amount, 0)) + '）を精算済みにする</button>'
    : ui.expChip === 'nofreee' && list.length ? '<button class="btn ghost" data-act="expfreee">表示中の ' + list.length + '件を freee 登録済みにする</button>' : '';
  return top('経費', { sub: '領収書の記録' }) + '<main class="view" style="gap:10px">' +
    '<button class="btn primary" data-act="newexp">＋ 領収書を登録</button>' +
    '<div class="chips">' + EXP_CHIPS.map((c) => '<button class="chip' + ((ui.expChip || 'all') === c[0] ? ' on' : '') + '" data-act="expchip" data-v="' + c[0] + '">' + c[1] + '（' + D.expenses.filter(c[2]).length + '）</button>').join('') + '</div>' +
    '<input class="search" data-input="expQ" placeholder="支払先、勘定科目、金額で探す" value="' + esc(ui.expQ || '') + '">' + bulk +
    '<div id="exlist" style="display:flex;flex-direction:column;gap:8px">' + expListHtml() + '</div></main>';
}
function expAccounts(cur) { const s = new Set(ACCOUNTS); D.expenses.forEach((x) => { if (x['勘定科目']) s.add(x['勘定科目']); }); if (cur) s.add(cur); return [...s]; }
function viewExpenseForm(id) {
  const isNew = id === 'new';
  const rec = isNew ? {} : (D.expMap[id] || null);
  if (!rec) return top('経費', { back: true }) + '<main class="view"><div class="empty">経費が見つかりません</div></main>';
  const dr = ui.expDraft && ui.expDraft.id === id ? ui.expDraft : null;
  const v = Object.assign({ '日付': isNew ? todayStr() : '', '支払方法': (function () { try { return localStorage.getItem('ip_paymethod') || '個人立替'; } catch (e) { return '個人立替'; } })(), '立替者': D.me && D.me.email || '' }, rec, dr ? dr.vals : {});
  const auto = dr ? dr.auto || [] : [];
  const ac = (k) => auto.indexOf(k) >= 0 ? ' class="auto"' : '';
  const f = (k, label, type, ph) => '<label>' + label + '<input data-f="' + k + '"' + ac(k) + ' type="' + (type || 'text') + '"' + (type === 'number' ? ' inputmode="numeric"' : '') + (ph ? ' placeholder="' + ph + '"' : '') + ' value="' + esc(v[k]) + '"></label>';
  const pjs = sortedProjects();
  const img = dr && dr.preview ? (dr.isPdf ? '<div class="note">PDF：' + esc(dr.fileName || '') + '</div>' : '<img class="rcpt" src="' + dr.preview + '" alt="領収書">')
    : (v['画像ID'] ? '<button class="btn ghost" data-act="expimg" data-id="' + esc(v['画像ID']) + '">領収書の画像を見る</button>' : '');
  const status = dr && dr.status ? '<div class="infobox' + (dr.statusWarn ? ' warnbox' : '') + '">' + dr.status + '</div>' : '';
  const reg = String(v['登録番号'] || '').replace(/\D/g, '');
  return top(isNew ? '領収書を登録' : '経費を編集', { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="card pad" style="display:flex;flex-direction:column;gap:10px;align-items:stretch">' + img +
    '<label class="btn ' + (img ? 'ghost' : 'primary') + '" style="text-align:center">' + (img ? '別の画像を選び直す' : '領収書を撮影・選ぶ') + '<input type="file" id="ex_file" accept="image/*,application/pdf" style="display:none"></label>' +
    (img ? '' : '<div class="note">撮影するか、写真やPDFを選ぶと、日付、金額、登録番号などを読み取って下の欄に入れます。読み取った欄は緑色になります。</div>') + '</section>' + status +
    '<section class="card pad form" id="exform">' +
    '<div class="two">' + f('日付', '日付', 'date') + f('合計', '合計（税込、円）', 'number') + '</div>' +
    f('支払先', '支払先', 'text', '例：佐川急便 渋谷営業所') +
    '<label>登録番号（インボイス）<input data-f="登録番号"' + ac('登録番号') + ' placeholder="T＋13桁（書かれていなければ空欄）" value="' + esc(v['登録番号']) + '"></label>' +
    (reg.length === 13 ? '<a class="note" href="https://www.invoice-kohyo.nta.go.jp/regno-search/detail?selRegNo=' + reg + '" target="_blank" rel="noopener">国税庁の公表サイトで登録番号を確かめる ›</a>' : '') +
    '<div class="two">' + f('10%対象', '10%対象（税込）', 'number') + f('消費税10', 'うち消費税（10%）', 'number') + '</div>' +
    '<div class="two">' + f('8%対象', '8%対象（税込）', 'number') + f('消費税8', 'うち消費税（8%）', 'number') + '</div>' +
    '<div class="note" id="ex_check"></div>' +
    '<label>勘定科目<select data-f="勘定科目"' + ac('勘定科目') + '><option value="">選んでください</option>' + expAccounts(v['勘定科目']).map((a) => '<option' + (a === v['勘定科目'] ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></label>' +
    f('品目', '品目・内容', 'text', '例：宅配便 送料、打ち合わせの飲食代') +
    '<label>支払方法<select data-f="支払方法" id="ex_pay">' + PAY_METHODS.concat(v['支払方法'] && PAY_METHODS.indexOf(v['支払方法']) < 0 ? [v['支払方法']] : []).map((a) => '<option' + (a === v['支払方法'] ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></label>' +
    '<div class="two" id="ex_tate"' + (v['支払方法'] === '個人立替' ? '' : ' style="display:none"') + '>' + f('立替者', '立て替えた人') + f('精算日', '精算日（精算したら入れる）', 'date') + '</div>' +
    '<label>プロジェクト（任意）<select data-f="プロジェクト"><option value="">なし</option>' + pjs.map((p) => '<option value="' + esc(p['プロジェクトID']) + '"' + (p['プロジェクトID'] === v['プロジェクト'] ? ' selected' : '') + '>' + esc(p['プロジェクト名']) + '（' + esc(p['状態'] || '進行中') + '）</option>').join('') + '</select></label>' +
    '<div class="note">プロジェクトを選ぶと、そのプロジェクトの費用に加わります。</div>' +
    '<label>メモ<textarea data-f="メモ">' + esc(v['メモ']) + '</textarea></label>' +
    '<label class="check"><input type="checkbox" data-f="freee登録済み"' + (truthy(v['freee登録済み']) ? ' checked' : '') + '>freee に登録済み</label></section>' +
    '<div class="note">紙の領収書は捨てずに保管してください。ポータルの画像は管理用の控えです。</div>' +
    '<button class="btn primary" data-act="saveexp" data-id="' + esc(id) + '">保存する</button>' +
    (isNew ? '' : '<button class="btn danger" data-act="delexp" data-id="' + esc(id) + '">この経費を削除</button>') + '</main>';
}
function updExpForm() {
  const f = document.getElementById('exform'); if (!f) return;
  const g = (k) => { const e = f.querySelector('[data-f="' + k + '"]'); return e ? e.value : ''; };
  const t = num(g('合計')), a10 = num(g('10%対象')), a8 = num(g('8%対象'));
  const el = document.getElementById('ex_check');
  if (!t) { el.textContent = ''; return; }
  if (a10 + a8 !== t) { el.innerHTML = '<span style="color:var(--red);font-weight:700">税率ごとの金額の合計（' + yen(a10 + a8) + '）が、合計（' + yen(t) + '）と合いません。領収書を見て直してください。</span>'; return; }
  const c10 = Math.floor(a10 * 10 / 110), c8 = Math.floor(a8 * 8 / 108);
  const off = (Math.abs(num(g('消費税10')) - c10) > 1 && a10) || (Math.abs(num(g('消費税8')) - c8) > 1 && a8);
  el.innerHTML = off ? '<span style="color:var(--amber);font-weight:700">消費税の額が計算（10%：' + yen(c10) + '、8%：' + yen(c8) + '）と1円以上ずれています。領収書の記載を確かめてください。</span>' : '金額の内訳は合計と合っています。';
}
function fileToB64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('ファイルを読み込めませんでした')); r.readAsDataURL(file); }); }
/** 写真を JPEG に直して縮める（iPhone の HEIC もブラウザが表示できれば JPEG になる） */
function imageToJpeg(file, maxSide) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => { const s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85)); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('この画像の形式は読み込めませんでした。iPhone の写真は、カメラの設定で「互換性優先」にするか、スクリーンショットにしてから選んでください')); };
    im.src = url;
  });
}
async function onReceiptFile(input, id) {
  const file = input.files && input.files[0]; if (!file) return;
  const cur = formVals('#exform');
  const prev = ui.expDraft && ui.expDraft.id === id ? ui.expDraft : { id, vals: {}, auto: [] };
  let preview, base64, mime;
  try {
    if (file.type === 'application/pdf') { base64 = await fileToB64(file); mime = 'application/pdf'; preview = 'pdf'; }
    else { preview = await imageToJpeg(file, 1800); base64 = preview.split(',')[1]; mime = 'image/jpeg'; }
  } catch (e) { alert(e.message); return; }
  busy(true, '領収書を読み取っています…');
  let r;
  try { r = await api('ocrReceipt', { base64, mime, name: file.name }); } catch (e) { busy(false); if (e.message !== 'auth') alert(e.message); return; }
  busy(false);
  const p = parseReceipt(r.text || '', D.expenses, todayStr());
  const vals = Object.assign({}, cur, { '画像ID': r.fileId, '画像名': r.fileName, '読み取り結果': String(r.text || '').slice(0, 3000) });
  const auto = [];
  const put = (k, val) => { if (val === undefined || val === null || val === '') return; vals[k] = val; auto.push(k); };
  put('日付', p.date); put('合計', p.total); put('登録番号', p.regNo); put('支払先', p.vendor); put('勘定科目', p.account); put('品目', p.item);
  if (p.total) { put('10%対象', p.amt10); put('8%対象', p.amt8); put('消費税10', p.tax10); put('消費税8', p.tax8); }
  if (p.payMethod) put('支払方法', p.payMethod);
  const miss = ['日付', '合計', '支払先', '勘定科目'].filter((k) => auto.indexOf(k) < 0);
  const status = !r.text ? '<b>文字を読み取れませんでした</b><span>' + esc(r.warning || '画像が暗いか、ぼやけている可能性があります。') + '項目は手で入力してください。画像は保存してあります。</span>'
    : '<b>読み取った項目を緑色で示しています。領収書と見比べてから保存してください</b>' + (p.fromHistory ? '<span>支払先と勘定科目は、同じ登録番号の過去の経費から入れました。</span>' : '') + (miss.length ? '<span>読み取れなかった項目：' + miss.join('、') + '</span>' : '');
  ui.expDraft = { id, vals, auto, preview: preview === 'pdf' ? 'pdf' : preview, isPdf: preview === 'pdf', fileName: file.name, status, statusWarn: !r.text || miss.length > 0 };
  if (prev && prev.vals && prev.vals['画像ID'] && prev.vals['画像ID'] !== r.fileId) ui.expDraft.vals['旧画像ID'] = prev.vals['画像ID'];
  render(); updExpForm();
}
async function saveExpense(id) {
  const v = formVals('#exform');
  const dr = ui.expDraft && ui.expDraft.id === id ? ui.expDraft : null;
  if (dr) { ['画像ID', '画像名', '読み取り結果'].forEach((k) => { if (dr.vals[k] !== undefined) v[k] = dr.vals[k]; }); }
  if (dr && dr.vals['旧画像ID']) v.discardImage = dr.vals['旧画像ID'];
  if (!v['日付'] || !(num(v['合計']) > 0)) { alert('日付と合計金額を入力してください'); return; }
  if (!v['勘定科目']) { alert('勘定科目を選んでください'); return; }
  if (num(v['10%対象']) + num(v['8%対象']) !== num(v['合計']) && !confirm('税率ごとの金額の合計が、合計金額と合っていません。このまま保存しますか')) return;
  if (v['支払方法'] !== '個人立替') { v['立替者'] = ''; v['精算日'] = ''; }
  if (id !== 'new') v['経費ID'] = id;
  try { localStorage.setItem('ip_paymethod', v['支払方法']); } catch (e) {}
  if (await write('saveExpense', v, '保存しました')) { ui.expDraft = null; go('#/expenses'); }
}
async function openPortalFile(fileId, label) {
  const w = window.open('', '_blank');
  if (w) w.document.write('<p style="font-family:sans-serif;padding:24px">' + esc(label || 'ファイル') + 'を読み込んでいます…</p>');
  busy(true, '読み込んでいます…');
  try {
    const r = await api('getFile', { id: fileId });
    const bin = atob(r.base64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: r.mime || 'application/octet-stream' }));
    busy(false);
    if (w) w.location.href = url; else { const a = document.createElement('a'); a.href = url; a.download = r.name || 'file'; document.body.appendChild(a); a.click(); a.remove(); }
  } catch (e) { busy(false); if (w) w.close(); if (e.message !== 'auth') alert(e.message); }
}

/* ================= 仕入価格の改定 ================= */
function pcTarget(x) { return x['種類'] === '資材' ? D.matMap[x['対象']] : D.pMap[x['対象']]; }
function pcBasis(x) { return x['種類'] === '資材' ? 1 : basisN(pcTarget(x)); }
function pcUnitLabel(x) { const t = pcTarget(x); if (!t) return x['単位'] || ''; return x['種類'] === '資材' ? (t['単位'] || '') : basisLabel(t); }
function buildPriceChanges(d) {
  d.priceChanges = d.priceChanges || []; d.pcMap = {}; d.priceActs = [];
  d.priceChanges.forEach((x) => {
    d.pcMap[x['改定ID']] = x;
    x.applied = truthy(x['適用済み']);
    x.future = !x.applied && (x['適用開始日'] || '') > d.today;
    x.oldV = num(x['改定前単価']); x.newV = num(x['改定後単価']);
    x.pct = x.oldV ? (x.newV / x.oldV - 1) : null;
  });
  d.priceChanges.sort((a, b) => (b['適用開始日'] || '').localeCompare(a['適用開始日'] || ''));
}
function buildPriceActs(d) {
  d.priceActs = [];
  d.priceChanges.forEach((x) => {
    const t = pcTarget(x); const nm = (t ? t[x['種類'] === '資材' ? '資材名' : '商品名'] : '（対象不明）');
    const label = supName(x['仕入先']) + ' ' + nm;
    const href = '#/price/' + encodeURIComponent(x['改定ID']);
    if (x.future && !truthy(x['発注検討済み']) && x.newV > x.oldV) d.priceActs.push({ '作業': '値上げ前の発注を検討', '案件名': label + '（' + md(x['適用開始日']) + 'から）', '期日': addDays(x['適用開始日'], -14), href });
    if (!truthy(x['販売価格見直し済み']) && pcImpact(x).some((r) => r.sale)) d.priceActs.push({ '作業': '販売価格の見直し', '案件名': label + 'の仕入価格の改定', '期日': x['適用開始日'], href });
  });
}
/** 改定で原価が変わる商品と、粗利率の変化（1単位あたりで計算し、表示は商品の数量あたり） */
function pcCurrent(x) { const t = pcTarget(x); if (!t) return null; const v = x['種類'] === '資材' ? t['単価'] : t['仕入単価']; return v === '' || v == null || isNaN(parseFloat(v)) ? null : num(v); }
function pcImpact(x) {
  // 適用前は「今の仕入単価 → 改定後の単価」、適用後は通知書の「改定前 → 改定後」で差を出す
  const cur = pcCurrent(x);
  const diff = x.applied || cur == null ? x.newV - x.oldV : x.newV - cur; const out = [];
  const add = (q, dUnit) => {
    const cost = costOf(q); if (cost == null && !dUnit) return;
    const n = basisN(q); const before = x.applied ? (cost || 0) - dUnit : (cost || 0); const after = before + dUnit;
    const sale = num(q['標準単価（円）']) || num(q['小売単価（円）']) || 0;
    out.push({ p: q, n, before: before * n, after: after * n, sale: sale * n, retail: !num(q['標準単価（円）']) && !!num(q['小売単価（円）']), mBefore: sale ? (sale - before) / sale : null, mAfter: sale ? (sale - after) / sale : null });
  };
  if (x['種類'] !== '資材' && D.pMap[x['対象']]) add(D.pMap[x['対象']], diff);
  D.boms.forEach((b) => { if (b['部品'] === x['対象'] && ((b['種類'] === '資材') === (x['種類'] === '資材'))) { const q = D.pMap[b['商品']]; if (q && !hiddenItem(q)) add(q, num(b['数量']) * diff / basisN(q)); } });
  return out;
}
function pcImpactHtml(x) {
  const rows = pcImpact(x);
  if (!rows.length) return '<div class="note">この改定で原価が変わる商品はありません。</div>';
  const pc = (v) => v == null ? '—' : Math.round(v * 1000) / 10 + '%';
  return '<div class="card tbl-wrap"><table class="tbl impact"><thead><tr><th>商品</th><th class="r">原価（前 → 後）</th><th class="r">販売単価</th><th class="r">粗利率（前 → 後）</th></tr></thead><tbody>' + rows.map((r) =>
    '<tr data-act="open" data-href="#/product-edit/' + encodeURIComponent(r.p['商品ID']) + '"><td>' + esc(r.p['商品名']) + '<span class="note" style="display:block">' + esc(basisLabel(r.p)) + 'あたり</span></td><td class="r">' + yenP(r.before) + ' → <b>' + yenP(r.after) + '</b></td><td class="r">' + (r.sale ? yenP(r.sale) + (r.retail ? '<span class="note" style="display:block">小売</span>' : '') : '—') + '</td><td class="r">' + pc(r.mBefore) + ' → <b' + (r.mAfter != null && r.mAfter < r.mBefore ? ' style="color:var(--red)"' : '') + '>' + pc(r.mAfter) + '</b></td></tr>').join('') + '</tbody></table></div>';
}
function pcTitle(x) { const t = pcTarget(x); return t ? t[x['種類'] === '資材' ? '資材名' : '商品名'] : '（対象が見つかりません）'; }
function pcCard(x) {
  const n = pcBasis(x); const u = pcUnitLabel(x);
  const st = x.applied ? '<span class="pill green">適用済み</span>' : x.future ? '<span class="pill amber">' + md(x['適用開始日']) + 'から</span>' : '<span class="pill">適用待ち</span>';
  return '<a class="row" href="#/price/' + encodeURIComponent(x['改定ID']) + '"><span class="c" style="color:var(--ink);font-weight:500">' + esc(pcTitle(x)) + '<span class="note" style="display:block;font-weight:400">' + esc(supName(x['仕入先'])) + '・' + ymd(x['適用開始日']) + '（' + esc(x['判定基準'] || '発注日') + '）</span></span>' +
    '<span style="flex:none;text-align:right;font-size:13px">' + yenP(x.oldV * n) + ' → <b>' + yenP(x.newV * n) + '</b><span class="note" style="display:block">/' + esc(u) + (x.pct != null ? '・' + (x.pct >= 0 ? '+' : '') + Math.round(x.pct * 1000) / 10 + '%' : '') + '</span></span>' + st + '</a>';
}
function viewPrices() {
  const up = D.priceChanges.filter((x) => !x.applied), done = D.priceChanges.filter((x) => x.applied);
  return top('仕入価格の改定', { back: true }) + '<main class="view" style="gap:12px">' +
    '<div class="note">仕入先から届いた価格改定の記録です。適用開始日になると、商品マスタの仕入単価（資材は単価）が新しい価格に自動で切り替わり、原価の内訳を使う商品の原価も計算し直します。</div>' +
    '<button class="btn primary" data-act="open" data-href="#/price-edit/new">＋ 価格改定を登録</button>' +
    (up.length ? '<p class="sec-title">これから適用</p><div class="card list">' + up.map(pcCard).join('') + '</div>' : '') +
    '<p class="sec-title">適用済み</p><div class="card list">' + (done.map(pcCard).join('') || '<div class="empty">まだありません</div>') + '</div></main>';
}
function viewPrice(id) {
  const x = D.pcMap[id];
  if (!x) return top('仕入価格の改定', { back: true }) + '<main class="view"><div class="empty">記録が見つかりません</div></main>';
  const n = pcBasis(x), u = pcUnitLabel(x);
  const diff = (x.newV - x.oldV) * n;
  const st = x.applied ? '適用済み（' + ymd(x['適用日']) + 'に仕入単価を切り替えました）' : x.future ? ymd(x['適用開始日']) + 'に仕入単価を自動で切り替えます' : '次にポータルを開いたときに切り替えます';
  const t = pcTarget(x);
  return top('仕入価格の改定', { back: true }) + '<main class="view" style="gap:12px">' +
    '<section class="card pad" style="display:flex;flex-direction:column;gap:6px"><span class="note">' + esc(supName(x['仕入先'])) + '</span><b style="font-size:17px">' + esc(pcTitle(x)) + '</b>' +
    '<div style="font-size:15px">' + yenP(x.oldV * n) + ' → <b style="font-size:18px">' + yenP(x.newV * n) + '</b> /' + esc(u) + '（税抜）</div>' +
    '<span class="note">' + (diff >= 0 ? '+' : '−') + yenP(Math.abs(diff)) + (x.pct != null ? '（' + (x.pct >= 0 ? '+' : '') + Math.round(x.pct * 1000) / 10 + '%）' : '') + '</span></section>' +
    '<section class="card kv"><div><span>適用開始日</span><span>' + ymd(x['適用開始日']) + '（' + esc(x['判定基準'] || '発注日') + 'で判定）</span></div><div><span>状態</span><span>' + st + '</span></div>' +
    (x['条件'] ? '<div><span>条件</span><span>' + esc(x['条件']) + '</span></div>' : '') + (x['理由'] ? '<div><span>理由</span><span>' + esc(x['理由']) + '</span></div>' : '') +
    '<div><span>登録</span><span>' + ymd(x['登録日']) + '</span></div></section>' +
    (x['通知書ID'] ? '<button class="btn ghost" data-act="pcfile" data-id="' + esc(x['通知書ID']) + '">通知書を開く（' + esc(x['通知書名'] || '') + '）</button>' : '') +
    (x['メモ'] ? '<section class="card memo">' + esc(x['メモ']) + '</section>' : '') +
    (!x.applied && pcCurrent(x) != null && Math.abs(pcCurrent(x) - x.oldV) > 0.001 ? '<div class="warnbox">商品マスタの今の仕入単価は ' + yenP(pcCurrent(x) * n) + '/' + esc(u) + ' で、通知書の改定前の単価（' + yenP(x.oldV * n) + '）と違います。' + md(x['適用開始日']) + 'には ' + yenP(x.newV * n) + ' に切り替わります。今の単価が古い場合は、商品マスタで直してください。</div>' : '') +
    '<p class="sec-title">原価と粗利への影響</p>' + pcImpactHtml(x) +
    '<div class="note">販売単価は商品マスタの卸売の単価（なければ小売の単価）です。ロット価格は含めていません。</div>' +
    '<p class="sec-title">対応</p><section class="card pad form">' +
    (x.future && x.newV > x.oldV ? '<label class="check"><input type="checkbox" data-act2="pcflag" data-k="発注検討済み" data-id="' + esc(id) + '"' + (truthy(x['発注検討済み']) ? ' checked' : '') + '>値上げ前の発注を検討した（ネクストアクションから外す）</label>' : '') +
    '<label class="check"><input type="checkbox" data-act2="pcflag" data-k="販売価格見直し済み" data-id="' + esc(id) + '"' + (truthy(x['販売価格見直し済み']) ? ' checked' : '') + '>販売価格を見直した（ネクストアクションから外す）</label></section>' +
    (x.future ? '<button class="btn" data-act="open" data-href="#/new-po?s=' + encodeURIComponent(x['仕入先']) + (t && x['種類'] !== '資材' ? '&p=' + encodeURIComponent(x['対象']) : '') + '">今の価格で発注する</button>' : '') +
    '<button class="btn primary" data-act="open" data-href="#/price-edit/' + encodeURIComponent(id) + '">編集する</button>' +
    '<button class="btn danger" data-act="delpc" data-id="' + esc(id) + '">この記録を削除</button></main>';
}
function pcTargetOptions(sid, sel) {
  const ps = D.products.filter((p) => !sid || p['仕入先'] === sid).sort((a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja'));
  const ms = D.materials.filter((m) => !sid || m['仕入先'] === sid).sort((a, b) => (a['資材名'] || '').localeCompare(b['資材名'] || '', 'ja'));
  const others = sid ? D.products.filter((p) => p['仕入先'] !== sid).sort((a, b) => (a['商品名'] || '').localeCompare(b['商品名'] || '', 'ja')) : [];
  const o = (v, label) => '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(label) + '</option>';
  return '<option value="">選んでください</option>' + (ps.length ? '<optgroup label="' + (sid ? 'この仕入先の商品' : '商品') + '">' + ps.map((p) => o('商品:' + p['商品ID'], p['商品名'] + '（' + basisLabel(p) + '）')).join('') + '</optgroup>' : '') +
    (ms.length ? '<optgroup label="' + (sid ? 'この仕入先の資材' : '資材') + '">' + ms.map((m) => o('資材:' + m['資材ID'], m['資材名'] + '（' + (m['単位'] || '') + '）')).join('') + '</optgroup>' : '') +
    (others.length ? '<optgroup label="ほかの商品">' + others.map((p) => o('商品:' + p['商品ID'], p['商品名'] + '（' + basisLabel(p) + '）')).join('') + '</optgroup>' : '');
}
function viewPriceForm(id, q) {
  const x = id === 'new' ? { '判定基準': '発注日', '種類': '商品', '対象': q.get('p') || '', '仕入先': q.get('s') || (q.get('p') && D.pMap[q.get('p')] ? D.pMap[q.get('p')]['仕入先'] : '') } : (D.pcMap[id] || {});
  const sel = x['対象'] ? (x['種類'] === '資材' ? '資材:' : '商品:') + x['対象'] : '';
  const n = x['対象'] ? pcBasis(x) : 1;
  const sups = D.suppliers.slice().sort((a, b) => (a['仕入先名'] || '').localeCompare(b['仕入先名'] || '', 'ja'));
  const pv = (v) => v === '' || v == null ? '' : Math.round(num(v) * n * 10000) / 10000;
  return top(id === 'new' ? '価格改定を登録' : '価格改定を編集', { back: true }) + '<main class="view" style="gap:12px"><section class="card pad form" id="pcform">' +
    '<label>仕入先<select id="pc_s"><option value="">選んでください</option>' + sups.map((s) => '<option value="' + esc(s['仕入先ID']) + '"' + (s['仕入先ID'] === x['仕入先'] ? ' selected' : '') + '>' + esc(supLabel(s)) + '</option>').join('') + '</select></label>' +
    '<label>対象の商品・資材<select id="pc_t">' + pcTargetOptions(x['仕入先'], sel) + '</select></label>' +
    '<div class="two"><label>改定前の単価（円、税抜）<input id="pc_old" type="number" step="any" inputmode="decimal" value="' + esc(pv(x['改定前単価'])) + '"' + (id === 'new' ? '' : ' data-touched="1"') + '></label><label>改定後の単価（円、税抜）<input id="pc_new" type="number" step="any" inputmode="decimal" value="' + esc(pv(x['改定後単価'])) + '"></label></div>' +
    '<div class="note" id="pc_unit"></div>' +
    '<div class="two"><label>適用開始日<input id="pc_date" type="date" value="' + esc(x['適用開始日'] || '') + '"></label><label>何の日付で判定するか<select id="pc_basis">' + ['発注日', '出荷日', '納品日'].map((b) => '<option' + (b === (x['判定基準'] || '発注日') ? ' selected' : '') + '>' + b + '</option>').join('') + '</select></label></div>' +
    '<label>条件（任意）<input id="pc_cond" value="' + esc(x['条件'] || '') + '" placeholder="例：送料は税抜3万円以上の注文で無料"></label>' +
    '<label>理由（任意）<input id="pc_reason" value="' + esc(x['理由'] || '') + '" placeholder="例：収量の減少と生産コストの上昇"></label>' +
    '<label>通知書（PDFや写真、任意）<input id="pc_file" type="file" accept="application/pdf,image/*"></label>' + (x['通知書ID'] ? '<div class="note">登録済み：' + esc(x['通知書名'] || '') + '（選び直すと置き換わります）</div>' : '') +
    '<label>メモ<textarea id="pc_memo">' + esc(x['メモ'] || '') + '</textarea></label></section>' +
    '<div class="infobox" id="pc_info"></div><div id="pc_impact"></div>' +
    '<button class="btn primary" data-act="savepc" data-id="' + esc(id) + '">保存する</button></main>';
}
function pcFormTarget() { const v = val('pc_t'); if (!v) return null; const i = v.indexOf(':'); return { kind: v.slice(0, i), id: v.slice(i + 1) }; }
function updPriceForm(changed) {
  const f = document.getElementById('pcform'); if (!f) return;
  if (changed === 'pc_s') { document.getElementById('pc_t').innerHTML = pcTargetOptions(val('pc_s'), ''); }
  if (changed === 'pc_t' && !val('pc_s')) { const tg0 = pcFormTarget(); const t0 = tg0 && pcTarget({ '種類': tg0.kind, '対象': tg0.id }); if (t0 && t0['仕入先'] && D.supMap[t0['仕入先']]) { const v = val('pc_t'); document.getElementById('pc_s').value = t0['仕入先']; document.getElementById('pc_t').innerHTML = pcTargetOptions(t0['仕入先'], v); } }
  const tg = pcFormTarget();
  const fake = tg ? { '種類': tg.kind, '対象': tg.id } : null;
  const n = fake ? pcBasis(fake) : 1, u = fake ? pcUnitLabel(fake) : '';
  const oldIn = document.getElementById('pc_old');
  if (tg && (changed === 'pc_t' || changed === 'pc_s' || (changed === 'init' && oldIn.value === '')) && !oldIn.dataset.touched) { const t = pcTarget(fake); const cur = tg.kind === '資材' ? num(t && t['単価']) : costOf(t); oldIn.value = cur != null && cur !== '' ? Math.round(cur * n * 10000) / 10000 : ''; }
  document.getElementById('pc_unit').textContent = tg ? '単価は ' + u + ' あたりの金額です（商品マスタの仕入単価と同じ単位）。' : '';
  const o = num(oldIn.value), nw = num(val('pc_new')), d = val('pc_date');
  const info = document.getElementById('pc_info');
  if (!tg || !nw) { info.innerHTML = '<b>対象と改定後の単価を入れると、原価と粗利への影響を表示します</b>'; document.getElementById('pc_impact').innerHTML = ''; return; }
  const x = { '種類': tg.kind, '対象': tg.id, oldV: o / n, newV: nw / n, applied: false };
  const fut = d && d > todayStr();
  info.innerHTML = '<b>' + (o ? (nw >= o ? '+' : '−') + yenP(Math.abs(nw - o)) + '/' + esc(u) + '（' + (nw >= o ? '+' : '') + Math.round((nw / o - 1) * 1000) / 10 + '%）' : '改定前の単価が未入力です') + '</b>' +
    (d ? '<span>' + (fut ? ymd(d) + 'に、商品マスタの仕入単価を ' + yenP(nw) + ' に自動で切り替えます。それまでの発注は今の単価のままです。' : '適用開始日を過ぎているため、保存するとすぐに仕入単価を切り替えます。') + '</span>' : '<span>適用開始日を入れてください。</span>') +
    (fut && nw > o ? '<span>ネクストアクションに「値上げ前の発注を検討」（' + md(addDays(d, -14)) + '）を出します。</span>' : '');
  document.getElementById('pc_impact').innerHTML = '<p class="sec-title">原価と粗利への影響</p>' + pcImpactHtml(x);
}
async function savePriceChange(id) {
  const tg = pcFormTarget();
  if (!val('pc_s') || !tg) { alert('仕入先と対象を選んでください'); return; }
  const fake = { '種類': tg.kind, '対象': tg.id }; const n = pcBasis(fake);
  if (!(num(val('pc_new')) > 0)) { alert('改定後の単価を入力してください'); return; }
  if (!val('pc_date')) { alert('適用開始日を入力してください'); return; }
  const v = { '仕入先': val('pc_s'), '種類': tg.kind, '対象': tg.id, '改定前単価': val('pc_old') === '' ? '' : num(val('pc_old')) / n, '改定後単価': num(val('pc_new')) / n, '単位': tg.kind === '資材' ? ((D.matMap[tg.id] || {})['単位'] || '') : ((D.pMap[tg.id] || {})['単位'] || ''),
    '適用開始日': val('pc_date'), '判定基準': val('pc_basis'), '条件': val('pc_cond'), '理由': val('pc_reason'), 'メモ': val('pc_memo') };
  if (id !== 'new') v['改定ID'] = id;
  const fi = document.getElementById('pc_file');
  if (fi && fi.files && fi.files[0]) { const file = fi.files[0]; if (file.size > 15 * 1024 * 1024) { alert('ファイルが大きすぎます（15MBまで）'); return; } v.file = { base64: await fileToB64(file), mime: file.type || 'application/pdf', name: file.name }; }
  if (await write('savePriceChange', v, '保存しました')) { const nid = id !== 'new' ? id : (ui.lastWrite && ui.lastWrite.savedId); if (nid) location.replace('#/price/' + encodeURIComponent(nid)); else go('#/prices'); }
}
function pcListFor(filter, title) {
  const list = D.priceChanges.filter(filter);
  if (!list.length) return '';
  return '<p class="sec-title">' + title + '（' + list.length + '件）</p><div class="card list">' + list.map(pcCard).join('') + '</div>';
}

/* ================= イベント ================= */
function formVals(sel) { const o = {}; document.querySelectorAll(sel + ' [data-f]').forEach((el) => { o[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; }); return o; }
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act; const id = el.dataset.id;
  switch (a) {
    case 'back': if (history.length > 1) history.back(); else go('#/'); break;
    case 'open': go(el.dataset.href); break;
    case 'reload': await refresh(true); break;
    case 'logout': logout(); break;
    case 'selmonth': if (ui.sel === +el.dataset.i && el.dataset.k) { go('#/cash?m=' + el.dataset.k); break; } ui.sel = +el.dataset.i; render(); break;
    case 'fygo': ui.fySel = el.dataset.k; go('#/cash?m=' + el.dataset.k); break;
    case 'fymonth': ui.fySel = el.dataset.k; render(); break;
    case 'instab': ui.insTab = el.dataset.v; render(); break;
    case 'inschip': ui[el.dataset.k] = el.dataset.v; render(); break;
    case 'toggleacts': ui.showAllActions = !ui.showAllActions; render(); break;
    case 'goorders': ui.orderChip = el.dataset.chip; ui.orderQ = ''; ui.boTab = 'o'; go('#/orders'); break;
    case 'gopo': ui.poChip = el.dataset.chip; ui.poQ = ''; ui.boTab = 'p'; go('#/orders'); break;
    case 'ochip': ui.orderChip = el.dataset.v; render(); break;
    case 'cchip': ui.custChip = el.dataset.v; render(); break;
    case 'gopj': ev.preventDefault(); ui.salesTab = 'p'; go('#/sales'); break;
    case 'stab': ui.salesTab = el.dataset.v; render(); break;
    case 'ptab': ui.prodTab = el.dataset.v; render(); break;
    case 'sloc': ui.stockLoc = el.dataset.v; render(); break;
    case 'stockwarn': ev.preventDefault(); ui.stockLoc = 'all'; go('#/stock'); break;
    case 'saveop': await saveStockOp(el.dataset.v); break;
    case 'savetake': await saveStocktake(); break;
    case 'tkadd': addTakeRow(); break;
    case 'tkrm': el.closest('.take-row').remove(); updTakeAdded(); break;
    case 'savesafe': { const v = val('safe_' + el.dataset.loc); await write('saveSafety', { productId: id, location: el.dataset.loc, value: v }, '安全在庫を保存しました'); break; }
    case 'delmove': if (confirm('この記録を削除しますか（在庫数が元に戻ります）')) await write('deleteMove', { id }, '削除しました'); break;
    case 'delorder': if (confirm('この受注を削除しますか。明細と、出荷で差し引いた在庫の記録も消えます。元に戻せません')) { if (await write('deleteOrder', { id }, '受注を削除しました')) go('#/orders'); } break;
    case 'delcust': if (confirm('この取引先を削除しますか。元に戻せません')) { if (await write('deleteCustomer', { id }, '取引先を削除しました')) go('#/sales'); } break;
    case 'delproj': if (confirm('このプロジェクトを削除しますか。元に戻せません')) { if (await write('deleteProject', { id }, '削除しました')) { ui.salesTab = 'p'; go('#/sales'); } } break;
    case 'delprod': { const refs = prodRefs(id); if (refs.length) { showDelBox('prod', id, refs); break; } if (confirm('この商品を削除しますか。元に戻せません')) { if (await write('deleteProduct', { id }, '削除しました')) go('#/products'); } break; }
    case 'arch': {
      const k = el.dataset.kind; const x = k === 'prod' ? D.pMap[id] : D.matMap[id];
      const st = k === 'prod' ? r3(D.stock.filter((g) => g.pid === id).reduce((a, g) => a + g.qty, 0)) : 0;
      if (!confirm('「' + ((x || {})[k === 'prod' ? '商品名' : '資材名'] || '') + '」をアーカイブします。\n\n' + (k === 'prod' ? '商品マスタ、受注や発注の選択肢、在庫の一覧から外れます。' : '資材マスタと原価の内訳の選択肢から外れます。すでに使っている商品の原価は変わりません。') + (st ? '\n在庫が ' + qtyFmt(st) + ((x || {})['単位'] || '') + ' 残っています。在庫金額からも外れます。' : '') + '\nマスタの「アーカイブ・削除済み」からいつでも戻せます。')) break;
      if (await write('setArchive', { kind: k, id, archive: true }, 'アーカイブしました')) go(k === 'prod' ? '#/products' : '#/materials');
      break;
    }
    case 'unarch': { const k = el.dataset.kind; if (await write('setArchive', { kind: k, id, archive: false }, '一覧に戻しました')) render(); break; }
    case 'delforce': { const k = el.dataset.kind; if (!document.getElementById('del_ok').checked) break; if (await write(k === 'prod' ? 'deleteProduct' : 'deleteMaterial', { id, force: true }, '削除しました')) go(k === 'prod' ? '#/products' : '#/materials'); break; }
    case 'p2m': {
      const pr = D.pMap[id] || {}; const own = (D.bomBy[id] || []).length; const recs = prodRefs(id).filter((r) => !/^原価の内訳/.test(r));
      const msg = '「' + (pr['商品名'] || '') + '」を資材マスタに移します。\n\n・資材名、単位、単価（仕入単価）、仕入先を引き継ぎます。' + (pr['単位'] === 'kg' ? '単位は g に直します。' : '') +
        '\n・原価の内訳でこの商品を使っている商品は、資材として付け替えます（原価は変わりません）。' +
        (own ? '\n・この商品自身の原価の内訳（' + own + '行）は、資材には持てないため消えます。' : '') +
        (tiersOf(pr).length || hasV(pr['小売単価（円）']) || hasV(pr['標準単価（円）']) ? '\n・販売単価とロット価格は資材にはないため引き継ぎません。' : '') +
        (recs.length ? '\n・' + recs.join('、') + 'があるため、商品は削除済みとして残し、過去の記録はそのまま表示します。' : '\n・商品マスタからは削除します。') + '\n\n移しますか。';
      if (!confirm(msg)) break;
      if (await write('productToMaterial', { id }, '資材マスタに移しました')) { const nid = ui.lastWrite && ui.lastWrite.savedId; if (nid) location.replace('#/material-edit/' + encodeURIComponent(nid)); else go('#/materials'); }
      break;
    }
    case 'saveproj': {
      const v = formVals('#pjform'); if (!v['プロジェクト名']) { alert('プロジェクト名を入力してください'); break; }
      const rows = pjRows().filter((r) => r.item || r.amount || r.memo);
      if (rows.some((r) => !r.item || !num(r.amount))) { alert('明細の費目と金額を入力してください。使わない行は × で消してください'); break; }
      v.lines = rows.map((r) => ({ kind: r.kind, item: r.item, amount: num(r.amount), memo: r.memo }));
      if (id !== 'new') v['プロジェクトID'] = id;
      if (await write('saveProject', v, '保存しました')) {
        const nid = id !== 'new' ? id : (ui.lastWrite && ui.lastWrite.savedId);
        if (id !== 'new') { if (history.length > 1) history.back(); else go('#/project/' + encodeURIComponent(id)); }
        else if (nid) location.replace('#/project/' + encodeURIComponent(nid)); else { ui.salesTab = 'p'; go('#/sales'); }
      }
      break;
    }
    case 'editon': ui.edit = true; render(); break;
    case 'editoff': ui.edit = false; render(); break;
    case 'ship': {
      const so = D.orders.find((x) => x['受注ID'] === id); if (!so) break;
      const from = val('f_from') || so['出荷元'];
      const date = val('f_date'), tracking = val('f_track'); // 出荷元を先に保存すると画面が描き直されるので、先に読んでおく
      const over = shipOver();
      // 品目ごとに分けるときは全品目の値を送る。分けないときは品目の出荷元を受注の出荷元に戻し、品目の追跡番号を消す
      const lines = so.lines.map((l) => { const el = document.querySelector('#f_lines .shipline[data-lid="' + l['明細ID'] + '"]');
        return over && el ? { lineId: l['明細ID'], from: el.querySelector('.sl_from').value, tracking: el.querySelector('.sl_track').value.trim() } : { lineId: l['明細ID'], from: '', tracking: '' }; });
      const sh = shortageOf(so, from, over || Object.fromEntries(so.lines.map((l) => [l['明細ID'], ''])));
      if (sh.length && !confirm('出荷元の在庫が足りない商品があります（' + sh.map((pid) => (D.pMap[pid] || {})['商品名']).join('、') + '）。このまま出荷を記録すると、在庫がマイナスになります。記録しますか（産地から直接送った品目があるときは「キャンセル」を押し、その品目の出荷元を「産地直送」にしてください）')) break;
      if (from !== so['出荷元'] && !(await write('updateOrder', { id, fields: { '出荷元': from } }, null, '出荷元を変えています…'))) break;
      const allDirect = so.lines.every((l) => (over && over[l['明細ID']] ? over[l['明細ID']] : from) === DIRECT);
      const someDirect = so.lines.some((l) => (over && over[l['明細ID']] ? over[l['明細ID']] : from) === DIRECT);
      await write('recordShip', { id, date, tracking, lines }, allDirect ? '出荷を記録しました（産地直送のため在庫は減っていません）' : someDirect ? '出荷を記録しました（産地直送の品目は在庫から減らしていません）' : '出荷を記録しました'); break;
    }
    case 'invoice': await write('recordInvoice', { id, date: val('f_date') }, '請求を記録し、請求書PDFを作りました', '請求書を作っています…'); break;
    case 'invissue': if (!el.dataset.re || confirm('今の受注の内容で請求書を作り直します。請求番号は同じで、版が1つ上がります')) await write('issueInvoice', { id }, '請求書PDFを作りました', '請求書を作っています…'); break;
    case 'invpdf': await openInvoicePdf(id); break;
    case 'invmail': await draftInvoiceMail(id); break;
    case 'moveorders': { const to = val('mv_to'); if (!to) { alert('移す先の取引先を選んでください'); break; } const del = document.getElementById('mv_del').checked;
      if (!confirm('この取引先の受注を「' + custLabel(D.cMap[to]) + '」に移します。' + (del ? 'そのあと、この取引先を削除します。' : ''))) break;
      if (await write('moveOrders', { from: id, to, deleteFrom: del }, '受注を移しました')) go('#/customer/' + encodeURIComponent(to)); break; }
    case 'cview': ui.custView = el.dataset.v; render(); break;
    case 'sgroup': ui.stockGroup = el.dataset.v; render(); break;
    case 'botab': ui.boTab = el.dataset.v; ui.edit = false; render(); break;
    case 'pochip': ui.poChip = el.dataset.v; render(); break;
    case 'addpoline': { const w = document.getElementById('po_lines'); w.insertAdjacentHTML('beforeend', poLineHtml('', val('po_s'))); updPOForm(); break; }
    case 'rmpoline': { const w = document.getElementById('po_lines'); if (w.children.length > 1) el.closest('.po-line').remove(); updPOForm(); break; }
    case 'createpo': await createPO(); break;
    case 'poreceive': await receivePO(id); break;
    case 'popay': await write('payPurchase', { id, date: val('f_date'), amount: val('f_amount') }, '支払を記録しました'); break;
    case 'poundo': if (confirm(el.dataset.step === 'receive' ? '入荷の記録を取り消しますか。入荷で追加した在庫の記録も消えます' : '支払の記録を取り消しますか')) await write('undoPurchase', { id, step: el.dataset.step }, '取り消しました'); break;
    case 'pocancel': if (confirm(el.dataset.v === '1' ? 'この発注をキャンセルにしますか' : 'キャンセルを取り消しますか')) await write('updatePurchase', { id, fields: { 'キャンセル': el.dataset.v === '1' } }, '更新しました'); break;
    case 'delpo': if (confirm('この発注を削除しますか。明細と、入荷で追加した在庫の記録も消えます。元に戻せません')) { if (await write('deletePurchase', { id }, '発注を削除しました')) { ui.boTab = 'p'; go('#/orders'); } } break;
    case 'savepo': if (await write('updatePurchase', { id, fields: { '入荷予定日': val('e_plan'), '入荷先': val('e_loc'), '支払期日': val('e_due'), 'メモ': val('e_memo') } }, '保存しました')) { ui.edit = false; render(); } break;
    case 'oview': ui.orderView = el.dataset.v; ui.openGroup = ''; render(); break;
    case 'ogroup': ui.openGroup = ui.openGroup === el.dataset.v ? '' : el.dataset.v; document.getElementById('olist').innerHTML = orderListHtml(); break;
    case 'sort': { const st = ui.sort[el.dataset.t]; if (st.k === el.dataset.k) st.dir = -st.dir; else { st.k = el.dataset.k; st.dir = 1; } render(); break; }
    case 'pay': await write('recordPayment', { id, date: val('f_date'), amount: val('f_amount') }, '入金を記録しました'); break;
    case 'undo': if (confirm('直前の工程の記録を取り消しますか')) await write('undoStep', { id, step: el.dataset.step }, '取り消しました'); break;
    case 'cancel': if (confirm(el.dataset.v === '1' ? 'この受注をキャンセルにしますか' : 'キャンセルを取り消しますか')) await write('updateOrder', { id, fields: { 'キャンセル': el.dataset.v === '1' } }, '更新しました'); break;
    case 'saveorder': await saveOrderEdit(id); break;
    case 'addline': { const w = document.getElementById('oe_lines') || document.getElementById('of_lines'); w.insertAdjacentHTML('beforeend', lineHtml(w.children.length)); updOrderForm(); break; }
    case 'rmline': { const w = el.closest('#oe_lines, #of_lines'); if (w && w.children.length > 1) el.closest('.line-item').remove(); updOrderForm(); break; }
    case 'createorder': await createOrder(); break;
    case 'savecust': await saveCustomerForm(id); break;
    case 'savesup': { const v = formVals('#supform'); if (!v['仕入先名']) { alert('仕入先名を入力してください'); break; } if (id !== 'new') v['仕入先ID'] = id; if (await write('saveSupplier', v, '保存しました')) go('#/suppliers'); break; }
    case 'delsup': if (confirm('この仕入先を削除しますか。元に戻せません')) { if (await write('deleteSupplier', { id }, '削除しました')) go('#/suppliers'); } break;
    case 'saveprod': { const v = formVals('#pform'); if (!v['商品名']) { alert('商品名を入力してください'); break; } if (id !== 'new') v['商品ID'] = id; { const n = num(v['基準数量']) > 0 ? num(v['基準数量']) : 1; if (v['基準数量'] !== '' && !(num(v['基準数量']) > 0)) { alert('数量は0より大きい数を入力してください'); break; } ['標準単価（円）', '標準単価（ユーロ）', '仕入単価', '小売単価（円）'].forEach((k) => { if (v[k] !== '' && v[k] != null) v[k] = num(v[k]) / n; }); const tr = tierRows().filter((t) => t.min !== '' || t.jpy !== '' || t.eur !== ''); if (tr.some((t) => !(num(t.min) > 0) || (t.jpy === '' && t.eur === ''))) { alert('ロット価格の段には、数量と単価（円かユーロ）を入れてください。使わない段は × で消してください'); break; } v.tiers = tr.map((t) => ({ min: num(t.min), jpy: t.jpy === '' ? '' : num(t.jpy) / n, eur: t.eur === '' ? '' : num(t.eur) / n, memo: t.memo })); } const br = buyRows().filter((b) => b.size !== '' || b.price !== '' || b.min !== '' || b.memo); if (br.some((b) => !(b.size > 0) || b.price === '')) { alert('仕入単価表の荷姿には、入り目と仕入単価を入れてください。使わない行は × で消してください'); break; } v.buyTiers = br; v.bom = bomRows(); if (v.bom.length) delete v['仕入単価']; if (await write('saveProduct', v, '保存しました')) go('#/products'); break; }
    case 'addbom': document.getElementById('bom_rows').insertAdjacentHTML('beforeend', bomRowHtml(el.dataset.kind, '', '', el.dataset.id)); updBom(); break;
    case 'rmbom': el.closest('.bom-row').remove(); updBom(); break;
    case 'addtier': document.getElementById('tier_rows').insertAdjacentHTML('beforeend', tierRowHtml('', '', '', '')); updTiers(); markDirty(el); break;
    case 'rmtier': el.closest('.tier-row').remove(); updTiers(); markDirty(el); break;
    case 'addbuy': document.getElementById('buy_rows').insertAdjacentHTML('beforeend', buyRowHtml(val2('#pform [data-f="単位"]') || '', '', '', '', '')); updBuy(); markDirty(el); break;
    case 'rmbuy': el.closest('.buy-row').remove(); updBuy(); markDirty(el); break;
    case 'addpjl': document.getElementById('pj_rows').insertAdjacentHTML('beforeend', pjRowHtml(el.dataset.kind, '', '', '')); updPjForm(); markDirty(el); { const r = document.querySelectorAll('#pj_rows .pj-row'); r[r.length - 1].querySelector('.j_item').focus(); } break;
    case 'rmpjl': el.closest('.pj-row').remove(); updPjForm(); markDirty(el); break;
    case 'savemat': { const v = formVals('#matform'); if (!v['資材名']) { alert('資材名を入力してください'); break; } if (id !== 'new') v['資材ID'] = id; if (await write('saveMaterial', v, '保存しました')) go('#/materials'); break; }
    case 'delmat': { const refs = matRefs(id); if (refs.length) { showDelBox('mat', id, refs); break; } if (confirm('この資材を削除しますか。元に戻せません')) { if (await write('deleteMaterial', { id }, '削除しました')) go('#/materials'); } break; }
    case 'savetask': { const v = formVals('#tform'); if (!v['作業'] || !v['期日']) { alert('作業と期日を入力してください'); break; } if (await write('saveTask', v, 'タスクを登録しました')) go('#/'); break; }
    case 'newexp': ui.expDraft = null; go('#/expense/new'); break;
    case 'expchip': ui.expChip = el.dataset.v; if (location.hash.indexOf('?') >= 0) location.replace('#/expenses'); else render(); break;
    case 'saveexp': await saveExpense(id); break;
    case 'delexp': if (confirm('この経費を削除しますか。領収書の画像もドライブのゴミ箱に移ります')) { if (await write('deleteExpense', { id }, '削除しました')) { ui.expDraft = null; go('#/expenses'); } } break;
    case 'expimg': await openPortalFile(id, '領収書'); break;
    case 'expsettle': { const ids = filteredExpenses().map((x) => x['経費ID']); const d = prompt('精算日を入れてください（YYYY-MM-DD）', todayStr()); if (!d) break; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert('日付は 2026-12-07 の形で入れてください'); break; } await write('settleExpenses', { ids, date: d }, ids.length + '件を精算済みにしました'); break; }
    case 'expfreee': { const ids = filteredExpenses().map((x) => x['経費ID']); if (confirm(ids.length + '件を freee 登録済みにしますか')) await write('markExpensesFreee', { ids }, '更新しました'); break; }
    case 'savepc': await savePriceChange(id); break;
    case 'delpc': if (confirm('この価格改定の記録を削除しますか。すでに切り替えた仕入単価は元に戻りません。通知書はドライブのゴミ箱に移ります')) { if (await write('deletePriceChange', { id }, '削除しました')) go('#/prices'); } break;
    case 'pcfile': await openPortalFile(id, '通知書'); break;
    case 'donetask': if (await write('completeTask', { id }, '完了にしました')) go('#/'); break;
  }
});
function val(id) { const e = document.getElementById(id); return e ? e.value : ''; }
document.addEventListener('mouseover', (ev) => {
  const c = ev.target.closest && ev.target.closest('.fycol'); const r = document.getElementById('fyread');
  if (!c || !r || !ui._fyVals) return;
  const v = ui._fyVals.find((x) => x.k === c.dataset.k);
  r.textContent = fyReadout(v);
  const tip = document.getElementById('fytip'), plot = document.getElementById('fyplot');
  if (tip && plot && v) {
    const ln = (a, b, cls) => '<div class="' + (cls || '') + '"><span>' + a + '</span><b>' + b + '</b></div>';
    tip.innerHTML = '<div class="tt">' + v.k.slice(0, 4) + '年' + (+v.k.slice(5)) + '月</div>' + ln('国内', man(v.jp)) + ln('海外', man(v.os)) + ln('計', man(v.jp + v.os), 'sum') +
      (v.pend ? ln('請求予定', man(v.pend) + '（' + v.pendN + '件）') : '') + ln('前年度の同じ月', v.prev ? man(v.prev) : 'なし', 'prev') + '<div class="go">クリックで入金と出金を見る</div>';
    tip.classList.remove('hidden');
    // 棒が隠れないように、グラフの右半分の月は棒の左側、左半分の月は棒の右側に出す
    const w = tip.offsetWidth, right = c.offsetLeft + c.offsetWidth / 2 > plot.clientWidth / 2;
    const x = right ? c.offsetLeft - w - 6 : c.offsetLeft + c.offsetWidth + 6;
    tip.style.left = Math.max(0, Math.min(plot.clientWidth - w, x)) + 'px';
  }
});
document.addEventListener('mouseout', (ev) => {
  const c = ev.target.closest && ev.target.closest('.fychart'); const r = document.getElementById('fyread');
  if (!c || !r || !ui._fyVals || (ev.relatedTarget && c.contains(ev.relatedTarget))) return;
  const sel = document.querySelector('.fycol.sel'); r.textContent = fyReadout(ui._fyVals.find((v) => sel && v.k === sel.dataset.k));
  const tip = document.getElementById('fytip'); if (tip) tip.classList.add('hidden');
});
function markDirty(t) { if (t && t.closest && t.closest('main.view') && !t.classList.contains('search') && !t.dataset.input) ui.dirty = true; }
document.addEventListener('input', (ev) => {
  markDirty(ev.target);
  const t = ev.target;
  if (t.dataset && t.dataset.input) {
    ui[t.dataset.input] = t.value;
    if (t.dataset.input === 'orderQ') document.getElementById('olist').innerHTML = orderListHtml();
    if (t.dataset.input === 'custQ') document.getElementById('clist').innerHTML = custListHtml();
    if (t.dataset.input === 'perQ') document.getElementById('perlist').innerHTML = personList().html;
    if (t.dataset.input === 'poQ') document.getElementById('plist').innerHTML = poListHtml();
    if (t.dataset.input === 'stockQ') document.getElementById('slist').innerHTML = stockListHtml();
    if (t.dataset.input === 'expQ') document.getElementById('exlist').innerHTML = expListHtml();
    return;
  }
  if (t.id === 'of_cq') {
    filterCustSelect(t.value);
    return;
  }
  if (t.classList && t.classList.contains('l_q')) { const li = t.closest('.line-item'); if (li && li.dataset.auto !== '0') setLinePrice(li); }
  if (t.classList && t.classList.contains('l_u')) { const li = t.closest('.line-item'); if (li) li.dataset.auto = '0'; }
  if (t.closest && (t.closest('#oform') || t.closest('#oe_lines'))) updOrderForm();
  if (t.classList && t.classList.contains('pl_q')) poPackAuto(t.closest('.po-line'));
  if (t.closest && t.closest('#poform')) updPOForm();
  if (t.closest && t.closest('#buysec')) updBuy();
  if (t.closest && (t.closest('#bomsec') || t.closest('#pform') || t.closest('#tiersec'))) updBom();
  if (t.closest && t.closest('#pjform')) updPjForm();
  if (t.closest && t.closest('#exform')) updExpForm();
  if (t.id === 'pc_old') t.dataset.touched = '1';
  if (t.closest && t.closest('#pcform')) updPriceForm(t.id);
});
document.addEventListener('toggle', (ev) => { if (ev.target.classList && ev.target.classList.contains('lowbox')) ui.prodLowOpen = ev.target.open; }, true);
document.addEventListener('change', (ev) => {
  const t = ev.target;
  markDirty(t);
  if (t.id === 'del_ok') { document.getElementById('del_go').disabled = !t.checked; return; }
  if (t.id === 'ex_file') { const m = /#\/expense\/([^?]*)/.exec(location.hash); onReceiptFile(t, decodeURIComponent(m ? m[1] : 'new')); return; }
  if (t.id === 'ex_pay') { const b = document.getElementById('ex_tate'); if (b) b.style.display = t.value === '個人立替' ? '' : 'none'; }
  if (t.dataset && t.dataset.act2 === 'pcflag') { write('flagPriceChange', { id: t.dataset.id, k: t.dataset.k, v: t.checked }, '更新しました'); return; }
  if (t.closest && t.closest('#pcform')) { updPriceForm(t.id); return; }
  if (t.id === 'so_cost') { t.dataset.auto = '0'; return; }
  if (t.id === 'so_p' || t.id === 'so_loc') { updStockOp(t.id); return; }
  if (t.classList && t.classList.contains('pl_p')) {
    if (t.value === '__all') { t.innerHTML = poProdOpts(val('po_s'), '', true); t.value = ''; t.focus(); return; }
    const p = D.pMap[t.value]; const line = t.closest('.po-line'); const u = line.querySelector('.pl_u'); if (p && costOf(p) != null) u.value = costOf(p);
    const pk = line.querySelector('.pl_pack'); pk.innerHTML = p ? packOpts(p, '') : ''; pk.dataset.auto = '1'; line.querySelector('.pl_packw').classList.toggle('hidden', !(p && buyOf(p).length)); poPackAuto(line);
    // 仕入先をまだ選んでいなければ、商品マスタの仕入先を入れる
    if (p && !val('po_s') && p['仕入先'] && D.supMap[p['仕入先']]) { document.getElementById('po_s').value = p['仕入先']; refreshPOLines(); }
    updPOForm(); return;
  }
  if (t.classList && t.classList.contains('pl_pack')) { const line = t.closest('.po-line'); t.dataset.auto = '0'; const bt = poPackOf(line); const p = D.pMap[line.querySelector('.pl_p').value]; line.querySelector('.pl_u').value = bt ? num(bt['単価']) : (costOf(p) != null ? costOf(p) : ''); updPOForm(); return; }
  if (t.id === 'po_s') { refreshPOLines(); updPOForm(); return; }
  if (t.id === 'po_plan') { updPOForm(); return; }
  if (t.closest && t.closest('#bomsec')) { if (t.classList.contains('b_part')) bomUnit(t.closest('.bom-row')); updBom(); return; }
  if (t.closest && t.closest('#pform')) updBom();
  if (t.id === 'order_sort') { ui.orderSort = t.value; try { localStorage.setItem('ip_order_sort', t.value); } catch (e) {} document.getElementById('olist').innerHTML = orderListHtml(); return; }
  if (t.id === 'prod_bought') { ui.prodBought = t.value; render(); return; }
  if (t.classList && (t.classList.contains('b2_su'))) { updBuy(); return; }
  if (t.id === 'cust_bill') { ui.custBill = t.value; document.getElementById('clist').innerHTML = custListHtml(); return; }
  if (t.id === 'tk_loc') { if (document.querySelector('#tk_rows .take-row.new') && !confirm('追加した商品はまだ記録していません。拠点を変えると消えます。変えますか')) { t.value = (/[?&]l=([^&]*)/.exec(location.hash) || [])[1] ? decodeURIComponent(/[?&]l=([^&]*)/.exec(location.hash)[1]) : CONFIG.LOCATIONS[0]; return; } go('#/stocktake?l=' + encodeURIComponent(t.value)); return; }
  if (t.id === 'tkn_p') { updTakeNew(); return; }
  if (t.classList && t.classList.contains('splitchk')) { const w = document.getElementById(t.dataset.for); if (w) w.classList.toggle('split', t.checked); return; }
  if (t.id === 'f_split') document.getElementById('f_lines').classList.toggle('hidden', !t.checked);
  if (t.id === 'f_from' || t.id === 'f_split' || (t.classList && t.classList.contains('sl_from'))) { const f = document.getElementById('shipform'); const so = f && D.orders.find((x) => x['受注ID'] === f.dataset.id); const n = document.getElementById('f_shipnote'); if (so && n) n.innerHTML = shipStockNote(so, val('f_from'), shipOver() || Object.fromEntries(so.lines.map((l) => [l['明細ID'], '']))); return; }
  if (t.id === 'cf_bill') { document.getElementById('cf_newbill').classList.toggle('hidden', t.value !== '__new'); if (t.value === '__new') { const nm = document.getElementById('nb_name'); if (nm) nm.focus(); } return; }
  if (t.id === 'nb_pay') { document.getElementById('nb_days').disabled = t.value !== '日数指定'; return; }
  if (t.id === 'nb_country') { document.getElementById('nb_cur').value = t.value === 'JP' ? 'JPY' : 'EUR'; return; }
  if (t.id === 'of_c') onCustChange();
  else if (t.classList && t.classList.contains('l_p')) { setLinePrice(t.closest('.line-item')); updOrderForm(); }
  else if (t.id === 'of_plan') updOrderForm();
  else if (t.id === 'nc_country') { document.getElementById('nc_cur').value = t.value === 'JP' ? 'JPY' : 'EUR'; onCustChange(); }
  else if (t.id === 'nc_cur') { document.querySelectorAll('#of_lines .line-item').forEach((el) => setLinePrice(el)); updOrderForm(); }
  else if (t.id === 'cf_pay' || t.id === 'nc_pay') { const d = document.getElementById(t.id === 'cf_pay' ? 'cf_days' : 'nc_site'); if (d) d.disabled = t.value !== '日数指定'; if (t.id === 'nc_pay') updOrderForm(); }
  else if (t.id === 'cf_country') { const c = document.getElementById('cf_cur'); if (c) c.value = t.value === 'JP' ? 'JPY' : 'EUR'; }
});

/* ================= 起動 ================= */
async function refresh(manual) {
  const btn = document.querySelector('[data-act="reload"]'); if (btn) btn.classList.add('spin');
  // 入力の途中なら、画面を描き直さずにデータだけ新しくする（入力した内容が消えないように）
  try { const data = await api('bootstrap'); const keep = !manual && ui.dirty; setData(data, keep); if (keep && btn) btn.classList.remove('spin'); if (manual) toast('最新の状態にしました'); }
  catch (e) { if (e.message !== 'auth') toast('読み込めませんでした：' + e.message); }
}
function start() {
  const cached = localStorage.getItem('ip_data');
  if (cached && !DEMO) { try { setData(JSON.parse(cached)); } catch (e) {} }
  if (!D) shell.innerHTML = '<div class="login"><p>読み込んでいます…</p></div>';
  refresh(false);
}
/* 新しい版が公開されていたら、入力中でないときに読み込み直す（ブラウザが古い画面を覚えていても最新になるように） */
const APP_V = (document.querySelector('script[src*="app.js"]') || { src: '' }).src.replace(/.*[?&]v=([^&]+).*/, '$1');
async function checkVersion() {
  try {
    const html = await fetch('index.html?t=' + Date.now(), { cache: 'no-store' }).then((r) => r.text());
    const m = /app\.js\?v=([^"'&]+)/.exec(html);
    // 新しい版だけを対象にし、同じ版での読み込み直しは1回まで（繰り返しを防ぐ）
    if (m && APP_V && Number(m[1]) > Number(APP_V) && !ui.dirty && sessionStorage.getItem('ip_reloaded') !== m[1]) { sessionStorage.setItem('ip_reloaded', m[1]); location.reload(); }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && D && tokenValid()) { refresh(false); checkVersion(); } });
setTimeout(checkVersion, 1500);

if (tokenValid()) start(); else showLogin();
})();
