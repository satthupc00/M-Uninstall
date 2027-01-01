'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ico = (id, cls = '') => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const MU = window.mu;   // có khi chạy app thật, không có khi xem preview
const size = mb => mb >= 1000 ? (mb / 1024).toFixed(1).replace('.', ',') + ' GB' : mb >= 1 ? Math.round(mb) + ' MB' : mb > 0 ? Math.max(1, Math.round(mb * 1024)) + ' KB' : '';
const day = d => d ? d.split('-').reverse().join('/') : 'Không rõ';
if (/Electron/.test(navigator.userAgent)) document.documentElement.classList.add('electron');

const S = {
  ver: '1.0.0',
  apps: MU ? [] : DEMO.apps.slice(), history: MU ? [] : DEMO.history.slice(), loading: !!MU, error: '',
  view: 'all', q: '', sort: 'name', sel: null, picked: new Set(),
  set: { bin: true, reg: true, keep: '30', logMb: MU ? 0 : 4.2 },
};
const byId = id => S.apps.find(a => a.id === id);

/* ---------- danh sách ---------- */
const isNew = a => Date.now() - new Date(a.date) < 30 * 864e5;
const VIEWS = [
  ['all', 'Tất cả app', 'i-grid', () => true],
  ['new', 'Mới cài gần đây', '', a => isNew(a)],
  ['big', 'Trên 500 MB', 'i-disk', a => a.mb > 500],
  ['tracked', 'Có theo dõi', 'i-eye', a => a.tracked],
  ['broken', 'Mất trình gỡ', 'i-warn', a => a.broken],
];
function drawSide() {
  $('#side').innerHTML = VIEWS.map(([k, t, i, f]) =>
    `<button class="nav ${S.view === k ? 'on' : ''}" data-view="${k}" title="${k === 'new' ? 'Cài trong 30 ngày qua, tên có nền đỏ' : t}">${i ? ico(i) : '<span class="swatch"></span>'}${t}<b>${S.apps.filter(f).length}</b></button>`).join('') +
    `<span class="gap"></span><button class="nav ${S.view === 'history' ? 'on' : ''}" data-view="history" title="Lịch sử gỡ và khôi phục">${ico('i-history')}Lịch sử gỡ<b>${S.history.length}</b></button>`;
}
function shown() {
  const f = (VIEWS.find(v => v[0] === S.view) || VIEWS[0])[3], q = S.q.trim().toLowerCase();
  return S.apps.filter(a => f(a) && (!q || (a.name + ' ' + a.pub).toLowerCase().includes(q)))
    .sort((a, b) => S.sort === 'size' ? b.mb - a.mb : S.sort === 'date' ? b.date.localeCompare(a.date) : a.name.localeCompare(b.name));
}
const tile = a => a.icon ? `<img class="ic" src="${a.icon}" alt="">` : `<div class="ic" style="background:${a.color}">${esc(a.name[0])}</div>`;
function drawList() {
  const L = $('#list');
  if (S.view === 'history') {
    L.innerHTML = S.history.length ? S.history.map((h, i) => `<div class="hist"><div class="nm"><div class="t"><span>${esc(h.name)}</span></div>
      <div class="p">Gỡ ngày ${day(h.date)}, ${h.n ? `dọn ${h.n} mục` : 'không dọn rác'}${h.mb ? ', ' + size(h.mb) : ''}</div></div>
      ${(MU ? h.can : h.n) ? `<button class="btn" data-restore="${i}" title="Khôi phục registry và file đã xoá">Khôi phục</button>` : ''}</div>`).join('')
      : `<div class="empty"><h3>Chưa gỡ app nào</h3>App đã gỡ sẽ nằm ở đây để bạn khôi phục khi cần.</div>`;
  } else {
    const r = shown();
    L.innerHTML = S.loading ? `<div class="empty"><h3>Đang đọc danh sách app</h3>Chờ vài giây nhé.</div>`
      : S.error ? `<div class="empty"><h3>Không đọc được danh sách app</h3>${esc(S.error)}<button class="btn" data-act="reload">Thử lại</button></div>`
      : r.length ? r.map(a => `<div class="row ${S.sel === a.id ? 'on' : ''} ${isNew(a) ? 'new' : ''}" data-id="${a.id}" tabindex="0" title="${esc(a.name)}">
      <input type="checkbox" ${S.picked.has(a.id) ? 'checked' : ''} aria-label="Chọn ${esc(a.name)}" title="Chọn để gỡ nhiều app">${tile(a)}<span class="n">${esc(a.name)}</span>
      ${a.tracked ? `<span class="tag" title="Đã theo dõi lúc cài">${ico('i-eye')}</span>` : ''}${a.broken ? `<span class="tag bad" title="Mất trình gỡ">${ico('i-warn')}</span>` : ''}
      ${S.sort === 'name' ? '' : `<span class="num">${S.sort === 'size' ? size(a.mb) : day(a.date)}</span>`}</div>`).join('')
      : `<div class="empty"><h3>Không có app nào</h3>${S.q ? 'Thử từ khoá khác.' : 'Mục này đang trống.'}</div>`;
  }
  L.classList.toggle('plain', !$('.row', L));
  $('#shell').classList.toggle('history', S.view === 'history');
  drawFoot();
}
function drawFootText() {
  $('#status').textContent = `${S.apps.length} app, ${size(S.apps.reduce((s, a) => s + a.mb, 0))}`;
}
function drawFoot() { drawFootText(); drawDetail(); }
function drawDetail() {
  const a = S.sel && byId(S.sel), p = [...S.picked].map(byId), n = p.length, off = n || a ? '' : 'disabled';
  $('#info').innerHTML = n ? `<h2>Đã chọn ${n} app</h2><p>${size(p.reduce((s, x) => s + x.mb, 0))}</p><p>${p.map(x => esc(x.name)).join(', ')}</p>`
    : a ? `<div class="head">${tile(a)}<h2 title="${esc(a.name)}">${esc(a.name)}</h2></div>
      <dl><dt>Ngày cài</dt><dd>${day(a.date)}</dd><dt>Dung lượng</dt><dd>${size(a.mb) || 'Không rõ'}</dd><dt>Phiên bản</dt><dd title="${esc(a.ver)}">${esc(a.ver || 'Không rõ')}</dd></dl>${a.broken ? '<p class="maybe">App này mất trình gỡ</p>' : ''}`
    : `<h2>Chưa chọn app</h2><p>Bấm vào một app trong danh sách để xem thông tin và gỡ.</p>`;
  const track = `<button class="btn track" data-act="track" title="Cài app có theo dõi (Ctrl+O)">${ico('i-add')}Cài có theo dõi</button>`;
  const force = !n && a && a.broken;
  $('#dock').innerHTML = `<button class="btn pri" data-act="${n ? 'multi' : 'deep'}" ${off} title="${force ? 'Quét và xoá trực tiếp thành phần của app' : 'Gỡ và dọn sạch rác còn sót'} (Delete)">${ico('i-trash')}${force ? 'Gỡ ép' : n ? `Gỡ sâu ${n} app` : 'Gỡ sâu'}</button>
    <button class="btn" data-act="${n ? 'multiNormal' : 'normal'}" ${force ? 'disabled' : off} title="${force ? 'App này mất trình gỡ nên không gỡ thường được' : 'Chỉ chạy trình gỡ có sẵn của app'}">Gỡ thường</button>
    ${n ? '<button class="btn" data-act="unpick" title="Bỏ chọn tất cả (Esc)">Bỏ chọn</button>' : `<button class="btn" data-act="folder" ${MU && !(a && a.hasDir) ? 'disabled' : off} title="${MU && a && !a.hasDir ? 'App này không ghi lại thư mục cài' : 'Mở thư mục cài đặt'}">${ico('i-folder')}Mở thư mục</button>`}${track}`;
}
function draw() { drawSide(); drawList(); }

/* ---------- hộp thoại ---------- */
let lock = false, timers = [], opener = null;
const later = (f, ms) => timers.push(setTimeout(f, ms));
function dialog(title, body, foot = '', { small = false, locked = false, back = '' } = {}) {
  timers.forEach(clearTimeout); timers = []; lock = locked;
  if (!$('#veil').classList.contains('show')) opener = document.activeElement;
  const d = $('#dlg'); d.className = 'dlg' + (small ? ' small' : ''); d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dh">${back ? `<button class="ibtn" data-act="${back}" title="Quay lại Cài đặt" aria-label="Quay lại Cài đặt">${ico('i-back')}</button>` : ''}<h2>${esc(title)}</h2>
    ${locked ? '' : `<button class="ibtn" data-act="close" title="Đóng (Esc)" aria-label="Đóng">${ico('i-x')}</button>`}</div><div class="db">${body}</div>${foot ? `<div class="df">${foot}</div>` : ''}`;
  $('#veil').classList.add('show'); $('#shell').inert = true;
  ($('.df .pri', d) || $('button', d))?.focus({ preventScroll: true });
}
function closeDlg() {
  if (lock) return;
  timers.forEach(clearTimeout); timers = [];
  $('#veil').classList.remove('show'); $('#shell').inert = false;
  if (opener?.isConnected) opener.focus({ preventScroll: true });
}
let tt;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2600); }

/* ---------- gỡ ---------- */
let job = null;
function askRemove(ids, mode = 'deep') {
  const list = ids.map(byId).filter(Boolean); if (!list.length) return;
  job = { list, mode, forced: list.length === 1 && list[0].broken };
  const one = list.length === 1;
  const card = (k, i, t, d) => `<button class="btn mode ${job.mode === k ? 'on' : ''}" data-mode="${k}" aria-pressed="${job.mode === k}" style="height:auto;justify-content:flex-start;font-weight:400">${ico(i)}<span><b>${t}</b><span>${d}</span></span></button>`;
  dialog(one ? `Gỡ ${list[0].name}` : `Gỡ ${list.length} app`,
    (one ? '' : `<p class="muted" style="margin:0 0 12px">${list.map(a => esc(a.name)).join(', ')}</p>`) +
    `<div class="modes">${job.forced ? card('deep', 'i-trash', 'Gỡ ép', 'Bỏ qua trình gỡ đã mất, quét và xoá trực tiếp thành phần của app.')
      : card('deep', 'i-trash', 'Gỡ sâu', 'Chạy trình gỡ, rồi quét file, registry, shortcut và tác vụ ngầm còn sót.') + card('normal', 'i-x', 'Gỡ thường', 'Chỉ chạy trình gỡ có sẵn, giống phần gỡ của Windows.')}</div>`,
    `<span class="sum"></span><button class="btn" data-act="close">Huỷ</button><button class="btn pri" data-act="start">Bắt đầu gỡ</button>`, { small: true });
}
function steps(title, names, done) {
  dialog(title, `<div class="prog"><i></i></div><ul class="steps">${names.map(n => `<li><span class="dot">${ico('i-check')}</span>${n}</li>`).join('')}</ul>`, '', { small: true, locked: true });
  const li = $$('.steps li'), bar = $('.prog i');
  const go = i => {
    li.forEach((e, k) => e.className = k < i ? 'done' : k === i ? 'now' : '');
    bar.style.transform = `scaleX(${i / li.length})`;
    later(() => i < li.length ? go(i + 1) : (lock = false, done()), i < li.length ? 750 : 350);
  };
  later(() => go(0), 60);
}
function startRemove() {
  if (MU) return realRemove();
  const deep = job.mode === 'deep', s = [];
  if (deep && S.set.reg) s.push('Sao lưu registry');
  if (!job.forced) s.push(job.list.length > 1 ? 'Chạy trình gỡ của từng app' : 'Chạy trình gỡ của app');
  if (deep) s.push('Quét file và thư mục còn sót', 'Quét registry, shortcut và tác vụ ngầm');
  steps('Đang gỡ', s, () => deep ? showLeft() : finish(0, 0));
}
/* ---------- gỡ thật ---------- */
const msg = e => String(e?.message || e).replace(/^.*Error: /, '');
const fail = (t, d) => { lock = false; dialog(t, `<p style="margin:0">${d}</p>`, `<span class="sum"></span><button class="btn pri" data-act="close">Đóng</button>`, { small: true }); };
const waiting = (t, d, foot = '') => dialog(t, `<div class="prog wait"><i></i></div><p class="note">${d}</p>`, foot, { small: true, locked: true });
async function realRemove(skipCheck) {
  const J = job, ids = J.list.map(a => a.id);
  J.gone = []; J.forcedIds = []; J.bad = []; J.stop = false;
  if (!skipCheck) {
    waiting('Đang kiểm tra', 'Xem app có đang chạy không.');
    const open = await MU.running(ids).catch(() => []);
    if (open.length) { lock = false; return dialog('App đang chạy', `<p style="margin:0">Hãy lưu việc đang làm rồi đóng: <b>${open.map(esc).join(', ')}</b></p>`,
      `<span class="sum"></span><button class="btn" data-act="force" title="Gỡ dù app đang chạy, có thể còn sót file">Vẫn gỡ</button><button class="btn pri" data-act="start">Kiểm tra lại</button>`, { small: true }); }
  }
  for (const [i, a] of J.list.entries()) {
    if (J.stop) break;
    if (a.broken) { J.mode === 'deep' ? J.forcedIds.push(a.id) : J.bad.push([a, 'App này mất trình gỡ']); continue; }
    waiting(J.list.length > 1 ? `Đang gỡ ${i + 1}/${J.list.length}` : 'Đang gỡ', `Trình gỡ của <b>${esc(a.name)}</b> đang chạy. Hãy làm theo cửa sổ của nó, xong thì M Uninstall tự đi tiếp.`,
      `<span class="sum"></span><button class="btn" data-act="stopWait" title="Dùng khi bạn đã huỷ trình gỡ">Dừng chờ</button>`);
    const r = await MU.uninstall(a.id).catch(e => ({ gone: false, error: msg(e) }));
    r.gone ? J.gone.push(a.id) : J.bad.push([a, r.error || 'Bạn đã dừng, app vẫn còn trên máy']);
  }
  const todo = [...J.gone, ...J.forcedIds];
  if (!todo.length) return fail('Chưa gỡ được', J.bad.map(([a, w]) => `<b>${esc(a.name)}</b>: ${esc(w)}`).join('<br>') || 'Chưa có app nào được gỡ.');
  if (J.mode !== 'deep') { await MU.finish(todo).catch(() => {}); return realDone({ n: 0, mb: 0, fail: [] }); }
  waiting('Đang tìm rác còn sót', 'Đang quét file, registry, shortcut và tác vụ ngầm.');
  try { const r = await MU.leftovers(todo, J.forcedIds); J.token = r.token; J.groups = r.groups; }
  catch (e) { await MU.finish(J.gone).catch(() => {}); removeRows(new Set(J.gone)); return fail('Không quét được rác', esc(msg(e))); }
  if (!J.groups.length) { await MU.finish(todo).catch(() => {}); return realDone({ n: 0, mb: 0, fail: [], none: true }); }
  leftDialog(J.forcedIds.length && !J.gone.length ? 'Thành phần của app' : 'Rác còn sót');
}
async function realClean() {
  const ids = chosen().map(x => x.id);
  waiting('Đang dọn rác', 'Đang sao lưu và xoá. Windows có thể hỏi quyền Admin.');
  try { realDone(await MU.clean(job.token, ids)); } catch (e) { fail('Không dọn được', esc(msg(e))); load(); }
}
async function realSkip() { await MU.finish(job.gone).catch(() => {}); realDone({ n: 0, mb: 0, fail: [] }); }
async function realDone(r) {
  const J = job, out = J.list.filter(a => J.gone.includes(a.id) || (J.forcedIds.includes(a.id) && r.n)); lock = false;
  S.history = await MU.history().catch(() => S.history);
  const t = !out.length ? 'Chưa xoá gì' : out.length > 1 ? `Đã gỡ ${out.length} app` : `Đã gỡ ${out[0].name}`;
  const bad = [...J.bad.map(([a, w]) => [a.name, w]), ...r.fail.map(x => [x.path, x.why])];
  dialog(bad.length ? 'Xong, còn vài mục chưa được' : 'Hoàn tất', `<div class="result"><div class="badge">${ico('i-check')}</div><h3>${esc(t)}</h3>
    <div class="muted">${r.n ? `Đã dọn ${r.n} mục${r.mb ? ', ' + size(r.mb) : ''}.` : r.none ? 'Không còn rác nào.' : ''}</div>
    ${r.n ? `<p class="note">${S.set.bin ? 'File nằm trong Thùng rác. ' : ''}${S.set.reg ? 'Registry có bản sao lưu. Khôi phục trong Lịch sử gỡ.' : ''}</p>` : ''}</div>
    ${bad.length ? `<div class="grp"><div class="gl">${bad.map(([p, w]) => `<div class="left bad" title="${esc(p)}"><span class="path">${esc(p)}</span><span class="maybe">${esc(w)}</span></div>`).join('')}</div></div>` : ''}`,
    `<span class="sum"></span><button class="btn pri" data-act="close">Xong</button>`, { small: !bad.length });
  removeRows(new Set(J.gone)); if (J.forcedIds.length) load();
}
async function realRestore(h) {
  waiting('Đang khôi phục', `Đang đưa lại dữ liệu của <b>${esc(h.name)}</b>. Windows có thể hỏi quyền Admin.`);
  try {
    const r = await MU.restore(h.id); lock = false; S.history = await MU.history();
    if (r.fail.length) fail(`Khôi phục được ${r.n} mục`, 'Chưa khôi phục được:<br>' + r.fail.map(x => `${esc(x.path || '')}: ${esc(x.why)}`).join('<br>'));
    else { closeDlg(); toast(`Đã khôi phục ${r.n} mục${r.reboot ? ', hãy khởi động lại máy' : ''}`); }
  } catch (e) { fail('Không khôi phục được', esc(msg(e))); }
  load();
}
function showLeft() {
  const g = {};
  job.list.forEach(a => DEMO.leftovers(a).forEach(x => { (g[x.key] ||= { ...x, items: [] }).items.push(...x.items); }));
  job.groups = Object.values(g); leftDialog('Rác còn sót');
}
function leftDialog(title) {
  dialog(title, `<p class="muted" style="margin:0">Mục <span class="maybe">Nghi ngờ</span> có thể chứa dữ liệu của bạn hoặc dùng chung với app khác, nên chưa được tick.</p>` + groupsHtml(),
    `<span class="sum" id="sum"></span><button class="btn" data-act="skip" title="Giữ lại toàn bộ rác">Giữ lại hết</button><button class="btn pri" data-act="clean" title="Xoá các mục đã tick">Xoá</button>`, { locked: true });
  syncLeft();
}
const groupsHtml = () => job.groups.map((x, i) => `<section class="grp" data-g="${i}"><div class="gh"><input type="checkbox" data-all aria-label="Chọn hết ${x.label}"><button data-fold aria-expanded="true" title="Thu gọn hoặc mở rộng">${ico(x.icon)}<span>${x.label}</span><span class="n">${x.items.length}</span>${ico('i-chev', 'chev')}</button></div>
      <div class="gl">${x.items.map((t, k) => `<label class="left" title="${esc(t.why || '')}"><input type="checkbox" data-k="${k}"><span class="path" title="${esc(t.path + (t.why ? "\n" + t.why : ""))}">${esc(t.path)}</span><span class="${t.sure ? 'sure' : 'maybe'}">${t.sure ? 'Chắc chắn' : 'Nghi ngờ'}</span><span class="num">${size(t.mb)}</span></label>`).join('')}</div></section>`).join('');
const chosen = () => job.groups.flatMap(g => g.items).filter(t => t.on);
function syncLeft() {
  $$('.grp').forEach(el => {
    const it = job.groups[el.dataset.g].items; $$('[data-k]', el).forEach(c => c.checked = it[c.dataset.k].on);
    const all = $('[data-all]', el); all.checked = it.every(t => t.on); all.indeterminate = !all.checked && it.some(t => t.on);
  });
  const c = chosen(), b = $('[data-act=clean]');
  $('#sum').textContent = `Đã tick ${c.length} mục, ${size(c.reduce((s, t) => s + t.mb, 0)) || '0 MB'}`;
  if (b) { b.textContent = `Xoá ${c.length} mục`; b.disabled = !c.length; }
}
function finish(n, mb) {
  lock = false;
  const names = job.list, total = names.reduce((s, a) => s + a.mb, 0) + mb;
  const title = names.length > 1 ? `Đã gỡ ${names.length} app` : `Đã gỡ ${names[0].name}`;
  names.forEach(a => S.history.unshift({ name: a.name, date: new Date().toLocaleDateString('sv'), mb: a.mb, n: Math.round(n / names.length) }));
  const ids = new Set(names.map(a => a.id));
  dialog('Hoàn tất', `<div class="result"><div class="badge">${ico('i-check')}</div><h3>${esc(title)}</h3><div class="muted">Giải phóng ${size(total)}${n ? `, dọn ${n} mục rác` : ''}.</div>
    ${n ? `<p class="note">${S.set.bin ? 'File nằm trong Thùng rác. ' : ''}${S.set.reg ? 'Registry có bản sao lưu trong Lịch sử gỡ.' : ''}</p>` : ''}</div>`,
    `<span class="sum"></span><button class="btn pri" data-act="close">Xong</button>`, { small: true });
  removeRows(ids);
}
function removeRows(ids) {
  const L = $('#list'), before = new Map($$('.row', L).map(r => [r.dataset.id, r.getBoundingClientRect()]));
  S.apps = S.apps.filter(a => !ids.has(a.id)); ids.forEach(i => S.picked.delete(i)); if (ids.has(S.sel)) S.sel = null;
  draw();
  $$('.row', L).forEach(r => {
    const a = before.get(r.dataset.id), b = r.getBoundingClientRect(); if (!a) return;
    const x = a.left - b.left, y = a.top - b.top; if (!x && !y) return;
    r.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 220, easing: 'cubic-bezier(.22,1,.36,1)' });
  });
}

/* ---------- cài có theo dõi ---------- */
function openTrack() {
  dialog('Cài có theo dõi', `<div class="drop" id="drop">${ico('i-add', 'hero')}<b style="font-size:15px" id="dropText">Kéo file cài đặt vào đây</b><span class="muted">Nhận file .exe và .msi</span><button class="btn pri" data-act="pick">Chọn file cài đặt</button></div>
    <p class="note" style="margin-top:12px">M Uninstall ghi lại những gì app thêm vào máy trong lúc cài, rồi dừng hẳn khi cài xong. Gỡ app xong thì bản ghi cũng tự xoá.</p>`, '', { small: true });
}
async function realTrack(file) {
  if (!file) return toast('Không đọc được đường dẫn file này');
  const name = file.split('\\').pop(), foot = `<span class="sum"></span><button class="btn" data-act="trackCancel" title="Trình cài vẫn chạy bình thường, chỉ ngừng theo dõi">Ngừng theo dõi</button><button class="btn pri" data-act="trackDone" title="Dùng khi trình cài đã đóng mà M Uninstall vẫn chờ">Tôi đã cài xong</button>`;
  try {
    waiting('Đang chuẩn bị', 'Đang ghi lại máy trước khi cài.');
    await MU.trackStart(file);
    for (let again = false; ; again = true) {
      waiting('Đang theo dõi', again ? `Chưa thấy app mới. Nếu <b>${esc(name)}</b> còn đang cài thì cứ chờ, cài xong hãy bấm nút bên dưới.` : `<b>${esc(name)}</b> đang chạy. Hãy cài như bình thường, xong thì M Uninstall tự đi tiếp.`, foot);
      const r = await MU.trackWait();
      if (r === 'cancel') return;
      if (r === 'fail') { MU.trackCancel(); return fail('Không mở được file cài', 'File bị lỗi, hoặc bạn đã từ chối quyền Admin.'); }
      waiting('Đang so sánh', 'Đang tìm những gì app vừa thêm vào máy.');
      if (r === 'unsure') continue;
      const d = await MU.trackEnd(); if (!d) continue;
      S.view = 'all'; S.q = $('#q').value = ''; S.sel = d.id; lock = false; load();
      return dialog('Đã ghi lại', `<div class="result"><div class="badge">${ico('i-check')}</div><h3>${esc(d.name)}</h3></div><div class="counts"><div><b>${d.file}</b>File, thư mục</div><div><b>${d.reg}</b>Registry</div><div><b>${d.link}</b>Shortcut</div><div><b>${d.run}</b>Chạy ngầm</div></div>`,
        `<span class="sum">Gỡ sâu sẽ dùng bản ghi này</span><button class="btn pri" data-act="close">Xong</button>`, { small: true });
    }
  } catch (e) { MU.trackCancel(); fail('Không theo dõi được', esc(msg(e))); }
}
function runTrack(file) {
  const name = file.replace(/\.(exe|msi)$/i, '').replace(/[-_ ]*(setup|installer|x64|win)[-_ ]*/gi, ' ').trim() || 'App mới';
  steps(`Đang theo dõi ${file}`, ['Ghi lại máy trước khi cài', 'Chờ bạn cài xong', 'So sánh thay đổi'], () => {
    let id = 'track-' + Date.now();
    S.apps.push({ id, name, pub: 'Cài qua M Uninstall', ver: '1.0', mb: 164, date: new Date().toLocaleDateString('sv'), color: '#B4413F', tracked: true });
    S.set.logMb += .3; S.view = 'all'; S.q = $('#q').value = ''; S.sel = id; draw();
    $(`[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    dialog('Đã ghi lại', `<div class="result"><div class="badge">${ico('i-check')}</div><h3>${esc(name)}</h3></div><div class="counts"><div><b>418</b>File</div><div><b>37</b>Registry</div><div><b>2</b>Shortcut</div><div><b>1</b>Tác vụ</div></div>`,
      `<span class="sum">Bản ghi nặng 300 KB</span><button class="btn pri" data-act="close">Xong</button>`, { small: true });
  });
}

/* ---------- cài đặt ---------- */
async function openSettings() {
  if (MU) S.set.logMb = await MU.trackUsed().catch(() => 0);
  const t = S.set;
  dialog('Cài đặt', `<div class="set"><h3>Gỡ sâu</h3>
    <label class="opt"><input type="checkbox" data-set="bin" ${t.bin ? 'checked' : ''}>Đưa file vào Thùng rác thay vì xoá hẳn</label>
    <label class="opt"><input type="checkbox" data-set="reg" ${t.reg ? 'checked' : ''}>Sao lưu registry trước khi gỡ</label>
    <div class="line"><span>Giữ bản sao lưu</span><select data-set="keep" aria-label="Giữ bản sao lưu">${[['7', '7 ngày'], ['30', '30 ngày'], ['90', '90 ngày']].map(([v, l]) => `<option value="${v}" ${t.keep === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <h3>Dữ liệu theo dõi</h3>
    <div class="line"><span>Đang dùng ${size(t.logMb) || '0 MB'} trên tối đa 100 MB</span><button class="btn" data-act="wipe" ${t.logMb ? '' : 'disabled'} title="Xoá hết bản ghi theo dõi, không ảnh hưởng app đã cài">Xoá hết</button></div>
    <div class="prog" style="margin:4px 0 0"><i style="transform:scaleX(${t.logMb / 100})"></i></div>
    <h3>Khác</h3><button class="btn" data-act="keys" title="Xem danh sách phím tắt">${ico('i-key')}Phím tắt</button>
    <h3>Phiên bản</h3><div class="line"><span>M Uninstall ${S.ver}</span><button class="btn" data-act="update">${ico('i-refresh')}Kiểm tra cập nhật</button></div></div>`, '', { small: true });
}
function openKeys() {
  const k = [['Ctrl + F', 'Tìm app'], ['Ctrl + O', 'Cài app có theo dõi'], ['Ctrl + ,', 'Mở Cài đặt'], ['↑ ↓ ← →', 'Chuyển app trong danh sách'], ['Space', 'Tick chọn app'], ['Delete', 'Gỡ app đang chọn'], ...(MU ? [['F5', 'Đọc lại danh sách']] : []), ['Esc', 'Đóng hộp thoại hoặc bỏ chọn']];
  dialog('Phím tắt', `<div class="keys">${k.map(([a, b]) => `<span><kbd>${a}</kbd></span><span>${b}</span>`).join('')}</div>`, '', { small: true, back: 'settings' });
}
async function realUpdate(b) {
  b.classList.remove('ok'); b.classList.add('busy');
  try {
    const r = await MU.updCheck();
    if (r.dev) return toast('Bản DEV không tự cập nhật');
    b.classList.add('ok');
    if (!r.fresh) { b.title = 'Kiểm tra cập nhật · Đã là bản mới nhất'; $('#latest').innerHTML = '<span class="latest">latest</span>'; return toast('Đã là bản mới nhất'); }
    b.title = `Có bản mới v${r.version}`;
    dialog('Có bản mới', `<p style="margin:0">Đã có M Uninstall <b>v${esc(r.version)}</b>. App sẽ tự mở lại sau khi cập nhật.</p>`, `<span class="sum"></span><button class="btn" data-act="close">Để sau</button><button class="btn pri" data-act="updGet">Cập nhật</button>`, { small: true });
  } catch { toast('Không kiểm tra được, hãy xem lại mạng'); }
  finally { b.classList.remove('busy'); }
}
async function getUpdate() {
  dialog('Đang cập nhật', '<div class="prog"><i style="transform:scaleX(0)"></i></div><p class="note" id="pct">Đang tải 0%</p>', '', { small: true, locked: true });
  const t = setInterval(async () => { const p = await MU.updProgress(); if ($('#pct')) { $('.prog i').style.transform = `scaleX(${p / 100})`; $('#pct').textContent = `Đang tải ${Math.round(p)}%`; } }, 300);
  try { await MU.updGet(); $('#pct').textContent = 'Đang cài, app sẽ tự mở lại'; } catch { fail('Không tải được bản mới', 'Hãy xem lại mạng rồi thử lại.'); } finally { clearInterval(t); }
}
function checkUpdate() {
  const b = $('#btnUpdate'); if (b.classList.contains('busy')) return;
  if (MU) return realUpdate(b);
  b.classList.remove('ok'); b.classList.add('busy');
  setTimeout(() => { b.classList.remove('busy'); b.classList.add('ok'); b.title = 'Kiểm tra cập nhật · Đã là bản mới nhất'; $('#latest').innerHTML = '<span class="latest">latest</span>'; toast('Đã là bản mới nhất'); }, 900);
}

/* ---------- sự kiện ---------- */
function select(id) {
  S.sel = id; $$('.row').forEach(r => r.classList.toggle('on', r.dataset.id === id)); drawDetail();
}
function pick(id) {
  S.picked.has(id) ? S.picked.delete(id) : S.picked.add(id);
  const c = $(`.row[data-id="${id}"] input`); if (c) c.checked = S.picked.has(id); drawFoot();
}
const unpick = () => { S.picked.clear(); $$('.row input').forEach(c => c.checked = false); drawFoot(); };
const ACT = {
  close: closeDlg, updGet: getUpdate, settings: openSettings, keys: openKeys, update: checkUpdate, unpick,
  deep: () => askRemove([S.sel]), normal: () => askRemove([S.sel], 'normal'), multi: () => askRemove([...S.picked]), multiNormal: () => askRemove([...S.picked], 'normal'), track: openTrack,
  folder: async () => { if (!MU) toast('Bản thật sẽ mở thư mục của app'); else if (!await MU.folder(S.sel)) toast('Không mở được thư mục'); }, reload: load, start: startRemove, pick: async () => { if (!MU) return runTrack('SampleApp-Setup.exe'); const f = await MU.trackPick(); if (f) realTrack(f); },
  trackDone: () => MU.trackDone(), trackCancel: () => { MU.trackCancel(); lock = false; closeDlg(); },
  force: () => realRemove(true), stopWait: () => { job.stop = true; MU.stopWait(); },
  skip: () => MU ? realSkip() : finish(0, 0), clean: () => { if (MU) return realClean(); const c = chosen(); steps('Đang dọn rác', ['Xoá file và thư mục', 'Xoá registry và tác vụ ngầm'], () => finish(c.length, c.reduce((s, t) => s + t.mb, 0))); },
  wipe: async () => { if (MU) await MU.trackWipe(); S.set.logMb = 0; S.apps.forEach(a => a.tracked = false); draw(); openSettings(); toast('Đã xoá dữ liệu theo dõi'); },
};
document.addEventListener('click', e => {
  const t = e.target, b = t.closest('button');
  if (t.id === 'veil') return closeDlg();
  if (b) {
    if (b.dataset.act) return ACT[b.dataset.act]();
    if (b.dataset.view) { S.view = b.dataset.view; $('#list').scrollTo(0, 0); drawSide(); drawList(); $(`[data-view=${S.view}]`).focus({ preventScroll: true }); return; }
    if (b.dataset.mode) { job.mode = b.dataset.mode; $$('[data-mode]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if ('fold' in b.dataset) { b.setAttribute('aria-expanded', !b.closest('.grp').classList.toggle('shut')); return; }
    if (b.dataset.restore) { if (MU) return realRestore(S.history[b.dataset.restore]); const [h] = S.history.splice(b.dataset.restore, 1); drawSide(); drawList(); toast(`Đã khôi phục dữ liệu của ${h.name}`); return; }
  }
  const r = t.closest('.row');
  if (r) t.matches('input') ? pick(r.dataset.id) : select(r.dataset.id);
});
document.addEventListener('change', e => {
  const t = e.target, g = t.closest('.grp');
  if (g) { const it = job.groups[g.dataset.g].items; 'all' in t.dataset ? it.forEach(x => x.on = t.checked) : it[t.dataset.k].on = t.checked; syncLeft(); }
  else if (t.dataset.set) { const k = t.dataset.set, v = t.type === 'checkbox' ? t.checked : t.value; S.set[k] = v; if (MU) MU.setSetting(k, v).catch(() => toast('Không lưu được cài đặt')); }
});
$('#btnSettings').onclick = openSettings; $('#btnUpdate').onclick = checkUpdate;
// Lăn chuột dọc thì danh sách chạy ngang
$('#list').addEventListener('wheel', e => { const L = $('#list'); if (!L.classList.contains('plain') && !e.deltaX) { e.preventDefault(); L.scrollLeft += e.deltaY; } }, { passive: false });
$('#q').oninput = e => { S.q = e.target.value; drawList(); };
$('#sort').onchange = e => { S.sort = e.target.value; drawList(); };
document.addEventListener('keydown', e => {
  const open = $('#veil').classList.contains('show');
  if (e.key === 'Escape') { if (open) closeDlg(); else if (S.picked.size) unpick(); else if (S.q) { S.q = $('#q').value = ''; drawList(); } return; }
  if (open) return;
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#q').focus(); $('#q').select(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); openTrack(); return; }
  if (MU && e.key === 'F5') { e.preventDefault(); load(); return; }
  if (e.ctrlKey && e.key === ',') { e.preventDefault(); openSettings(); return; }
  if (e.target.matches('input[type=text],select')) return;
  if (e.key === 'Delete' && S.view !== 'history') { if (S.picked.size) askRemove([...S.picked]); else if (S.sel) askRemove([S.sel]); return; }
  const r = e.target.closest?.('.row');
  const col = Math.max(1, $$('.row').findIndex((x, i, l) => i && x.offsetLeft !== l[0].offsetLeft));
  const move = { ArrowDown: 1, ArrowUp: -1, ArrowRight: col, ArrowLeft: -col }[e.key];
  if (move) {
    const all = $$('.row'); if (!all.length) return; e.preventDefault();
    const i = all.findIndex(x => x.dataset.id === S.sel), n = all[i < 0 ? 0 : Math.max(0, Math.min(all.length - 1, i + move))];
    select(n.dataset.id); n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } else if (r && e.target === r && e.key === ' ') { e.preventDefault(); pick(r.dataset.id); }
  else if (r && e.target === r && e.key === 'Enter') select(r.dataset.id);
});

// Kéo thả file cài: thả ngoài khung không làm gì, rút file ra thì khung trở lại bình thường
const over = on => { const d = $('#drop'); if (d) { d.classList.toggle('over', on); $('#dropText').textContent = on ? 'Thả để mở' : 'Kéo file cài đặt vào đây'; } };
addEventListener('dragover', e => { e.preventDefault(); if (!$('#veil').classList.contains('show')) openTrack(); over(!!e.target.closest?.('#drop')); });
addEventListener('dragleave', e => { if (!e.relatedTarget) over(false); });
addEventListener('drop', e => {
  e.preventDefault(); const hit = e.target.closest?.('#drop'); over(false); if (!hit) return;
  const f = e.dataTransfer.files[0]; if (!f) return;
  /\.(exe|msi)$/i.test(f.name) ? (MU ? realTrack(MU.filePath(f)) : runTrack(f.name)) : toast('Chỉ nhận file .exe và .msi');
});

const COLORS = ['#3B5BA9', '#7A4FB5', '#2F7F86', '#A8642A', '#4C6B3C', '#8C3F62', '#50545E'];
let round = 0;
async function load() {
  const me = ++round; S.loading = true; S.error = ''; draw();
  try {
    const old = S.sel, list = await MU.apps(); if (me !== round) return;
    S.apps = list.map(a => ({ ...a, color: COLORS[[...a.name].reduce((s, c) => s + c.codePointAt(0), 0) % COLORS.length] }));
    S.picked = new Set([...S.picked].filter(byId)); S.sel = byId(old) ? old : shown()[0]?.id || null;
  } catch (e) { if (me !== round) return; S.apps = []; S.picked.clear(); S.error = 'Bấm Thử lại, nếu vẫn lỗi thì báo Claude.'; }
  S.loading = false; draw();
  const icons = await MU.icons().catch(() => ({})); if (me !== round) return;
  for (const a of S.apps) if (icons[a.id]) { a.icon = icons[a.id]; paint(a); }
  for (const a of S.apps.filter(x => !x.mb && x.hasDir)) { if (me !== round) return; a.mb = await MU.size(a.id).catch(() => 0); if (a.id === S.sel) drawDetail(); }
  if (me === round) { drawSide(); drawFootText(); if (S.sort === 'size') drawList(); }
}
// Thay icon tại chỗ, không vẽ lại cả danh sách
function paint(a) {
  const old = $(`.row[data-id="${a.id}"] .ic`); if (old) old.outerHTML = tile(a);
  if (a.id === S.sel && !S.picked.size) drawDetail();
}
if (MU) { $('#demo').textContent = ''; MU.version().then(v => { S.ver = v; }); MU.settings().then(v => Object.assign(S.set, v)); MU.history().then(h => { S.history = h; drawSide(); if (S.view === 'history') drawList(); }); load(); }
else { S.sel = S.apps[0].id; draw(); }
