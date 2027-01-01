'use strict';
// Nơi DUY NHẤT trong app được xoá và khôi phục. Mỗi mục đều qua lớp kiểm tra an toàn ngay trước khi xoá.
const fs = require('fs'), fsp = fs.promises, path = require('path').win32, os = require('os');
const { execFile } = require('child_process');
const M = require('./match');

const SYS = process.env.SystemRoot || 'C:\\Windows', sys32 = f => path.join(SYS, 'System32', f);
const run = (exe, args) => new Promise(ok => execFile(sys32(exe), args, { windowsHide: true, timeout: 30000 }, (e, out) => ok({ ok: !e, out: String(out || '') })));
const exists = p => fsp.lstat(p).then(() => true, () => false);
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- lớp kiểm tra an toàn ---------- */
const PROTECTED = new Set(('microsoft classes policies wow6432node clients registeredapplications odbc windows windowsnt khronos openssh').split(' '));
function safeKey(k) {
  const p = String(k).split('\\'); if (p.some(s => !s || /[\0-\x1f*?]/.test(s))) return false;
  if (!/^HKEY_(LOCAL_MACHINE|CURRENT_USER)$/.test(p[0]) || !/^software$/i.test(p[1] || '')) return false;
  const r = p.slice(/^wow6432node$/i.test(p[2] || '') ? 3 : 2); if (!r.length) return false;
  // Trong nhánh Microsoft chỉ được đụng đúng một mục con của Uninstall và App Paths
  if (/^microsoft$/i.test(r[0])) return r.length === 5 && /^windows\\currentversion\\(uninstall|app paths)$/i.test(r.slice(1, 4).join('\\'));
  return !PROTECTED.has(M.norm(r[0]));
}
const safeRun = k => /^HKEY_(LOCAL_MACHINE|CURRENT_USER)\\software\\(wow6432node\\)?microsoft\\windows\\currentversion\\run(once)?$/i.test(k);
const safeName = n => typeof n === 'string' && n.length > 0 && n.length < 260 && !/[\0-\x1f]/.test(n);
async function safeFile(p) {
  if (typeof p !== 'string' || !/^[a-z]:\\/i.test(p) || /[\0-\x1f*?"<>|]/.test(p) || path.normalize(p).replace(/\\+$/, '') !== p || M.badDir(p)) return false;
  // Không bao giờ xoá thư mục đang chứa hồ sơ người dùng, Windows hoặc chính M Uninstall
  if ([os.homedir(), SYS, process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.ProgramData, process.execPath, __dirname].some(x => x && M.inside(x, p))) return false;
  // Đường dẫn đi vòng qua thư mục liên kết thì từ chối
  try { return M.low(await fsp.realpath(path.dirname(p))) === M.low(path.dirname(p)) && !(await fsp.lstat(p)).isSymbolicLink(); } catch { return false; }
}

/* ---------- xoá ---------- */
// act: { t:'file', path } { t:'key', key } { t:'val', key, name, kind, raw } { t:'svc', name } { t:'task', name }
const ORDER = { val: 0, svc: 1, task: 2, key: 3, file: 4 };
const NO = why => ({ ok: false, why });
/** o: { dir: nơi để bản sao lưu, bin: dùng Thùng rác, reg: sao lưu registry, trash: hàm đưa vào Thùng rác } */
async function removeOne(a, o, n) {
  if (a.t === 'file') {
    if (!await exists(a.path)) return { ok: true };
    if (!await safeFile(a.path)) return NO('Bị chặn vì không an toàn');
    try { o.bin ? await o.trash(a.path) : await fsp.rm(a.path, { recursive: true, force: true, maxRetries: 2, retryDelay: 300 }); } catch { /* kiểm tra lại bên dưới */ }
    if (await exists(a.path)) return NO(o.bin ? 'Đang được dùng, thiếu quyền hoặc Thùng rác không đủ chỗ' : 'Đang được dùng hoặc thiếu quyền');
    // Dọn thư mục Start Menu vừa trống. rmdir chỉ xoá được thư mục rỗng.
    const up = path.dirname(a.path); if (/\.lnk$/i.test(a.path) && /\\start menu\\programs\\[^\\]+/i.test(up) && !/\\startup$/i.test(up)) await fsp.rmdir(up).catch(() => {});
    return { ok: true, undo: o.bin ? { t: 'bin', path: a.path, at: Date.now() } : null };
  }
  await fsp.mkdir(o.dir, { recursive: true });
  const file = path.join(o.dir, `${n}.${a.t === 'task' ? 'xml' : 'reg'}`);
  if (a.t === 'key') {
    if (!safeKey(a.key)) return NO('Bị chặn vì không an toàn');
    if (!(await run('reg.exe', ['query', a.key])).ok) return { ok: true };
    if (o.reg && !((await run('reg.exe', ['export', a.key, file, '/y'])).ok && await exists(file))) return NO('Không sao lưu được nên giữ nguyên');
    return (await run('reg.exe', ['delete', a.key, '/f'])).ok ? { ok: true, undo: o.reg ? { t: 'reg', file, key: a.key } : null } : NO('Thiếu quyền');
  }
  if (a.t === 'val') {
    if (!safeRun(a.key) || !safeName(a.name)) return NO('Bị chặn vì không an toàn');
    if (!(await run('reg.exe', ['query', a.key, '/v', a.name])).ok) return { ok: true };
    return (await run('reg.exe', ['delete', a.key, '/v', a.name, '/f'])).ok ? { ok: true, undo: o.reg ? { t: 'val', key: a.key, name: a.name, kind: a.kind, raw: a.raw } : null } : NO('Thiếu quyền');
  }
  if (a.t === 'svc') {
    if (!safeName(a.name) || /[\\/]/.test(a.name)) return NO('Bị chặn vì không an toàn');
    const key = 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Services\\' + a.name, q = await run('reg.exe', ['query', key, '/v', 'ImagePath']);
    if (!q.ok) return { ok: true };
    if (/\\windows\\|systemroot|\s+system32\\/i.test(q.out)) return NO('Dịch vụ của Windows');
    if (!((await run('reg.exe', ['export', key, file, '/y'])).ok && await exists(file))) return NO('Không sao lưu được nên giữ nguyên');
    await run('sc.exe', ['stop', a.name]);
    for (let i = 0; i < 20 && !/STATE\s*:\s*1\b/.test((await run('sc.exe', ['query', a.name])).out); i++) await wait(300);
    let gone = await run('sc.exe', ['delete', a.name]);
    if (/1060/.test(gone.out)) gone = await run('reg.exe', ['delete', key, '/f']);   // vừa khôi phục, Windows chưa nạp lại
    return gone.ok ? { ok: true, undo: { t: 'svc', file, name: a.name } } : NO('Thiếu quyền');
  }
  if (a.t === 'task') {
    if (!safeName(a.name) || !a.name.startsWith('\\') || /^\\microsoft\\/i.test(a.name) || a.name.includes('..')) return NO('Bị chặn vì không an toàn');
    if (!(await run('schtasks.exe', ['/query', '/tn', a.name])).ok) return { ok: true };
    try { await fsp.copyFile(path.join(SYS, 'System32', 'Tasks', a.name), file); } catch { return NO('Không sao lưu được nên giữ nguyên'); }
    return (await run('schtasks.exe', ['/delete', '/tn', a.name, '/f'])).ok ? { ok: true, undo: { t: 'task', file, name: a.name } } : NO('Thiếu quyền');
  }
  return NO('Không rõ loại mục');
}

/* ---------- khôi phục ---------- */
/** Đọc file $I trong Thùng rác: { path, size, at } */
function parseBin(b) {
  if (b.length < 28) return null;
  const v = Number(b.readBigInt64LE(0)); if (v !== 1 && v !== 2) return null;
  const raw = v === 2 ? b.subarray(28, 28 + b.readInt32LE(24) * 2) : b.subarray(24);
  return { path: raw.toString('utf16le').replace(/\0.*$/s, ''), at: Number(b.readBigInt64LE(16) / 10000n) - 11644473600000 };
}
async function unbin(u) {
  if (await exists(u.path)) return NO('Chỗ cũ đang có file trùng tên');
  const root = u.path.slice(0, 3) + '$Recycle.Bin'; let best = null;
  for (const sid of await fsp.readdir(root).catch(() => [])) {
    for (const f of await fsp.readdir(path.join(root, sid)).catch(() => [])) {
      if (!f.startsWith('$I')) continue;
      const i = path.join(root, sid, f), r = path.join(root, sid, '$R' + f.slice(2));
      try { const x = parseBin(await fsp.readFile(i)); if (x && M.low(x.path) === M.low(u.path) && Math.abs(x.at - u.at) < 15 * 60000 && await exists(r) && (!best || Math.abs(x.at - u.at) < Math.abs(best.at - u.at))) best = { i, r, at: x.at }; } catch { /* file của người dùng khác */ }
    }
  }
  if (!best) return NO('Không còn trong Thùng rác');
  try { await fsp.mkdir(path.dirname(u.path), { recursive: true }); await fsp.rename(best.r, u.path); } catch { return NO('Thiếu quyền'); }
  await fsp.unlink(best.i).catch(() => {});
  return { ok: true };
}
const KIND = { String: 'REG_SZ', ExpandString: 'REG_EXPAND_SZ' };
async function restoreOne(u) {
  if (u.t === 'bin') return unbin(u);
  if (u.t === 'val') return safeRun(u.key) && (await run('reg.exe', ['add', u.key, '/v', u.name, '/t', KIND[u.kind] || 'REG_SZ', '/d', u.raw, '/f'])).ok ? { ok: true } : NO('Thiếu quyền');
  if (!await exists(u.file)) return NO('Bản sao lưu không còn');
  if (u.t === 'reg' || u.t === 'svc') return (await run('reg.exe', ['import', u.file])).ok ? { ok: true, reboot: u.t === 'svc' } : NO('Thiếu quyền');
  if (u.t === 'task') return (await run('schtasks.exe', ['/create', '/tn', u.name, '/xml', u.file, '/f'])).ok ? { ok: true } : NO('Thiếu quyền');
  return NO('Không rõ loại mục');
}

/* ---------- chia việc thường và việc cần quyền Admin ---------- */
const admin = () => run('reg.exe', ['query', 'HKU\\S-1-5-19']).then(r => r.ok);
const inHome = p => M.inside(p, os.homedir());
const needsAdmin = x => x.t === 'svc' || x.t === 'task' || /^HKEY_LOCAL_MACHINE/i.test(x.key || '') || !!(x.path && [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].some(r => r && M.inside(x.path, r)));
/** list: [{ id, act }] hoặc [{ id, undo }]. elevate(job) chạy phần còn lại bằng quyền Admin, trả null nếu không được cấp. */
async function batch(kind, list, o, elevate) {
  const res = new Map(), later = [], root = await admin();
  const one = (x, i) => kind === 'remove' ? removeOne(x.act, o, `${Date.now()}-${i}`) : restoreOne(x.undo);
  const target = x => x.act || x.undo, sorted = kind === 'remove' ? [...list].sort((a, b) => ORDER[a.act.t] - ORDER[b.act.t]) : list;
  let i = 0;
  for (const x of sorted) {
    const t = target(x);
    if (!root && elevate && needsAdmin(t)) { later.push(x); continue; }
    const r = await one(x, i++).catch(() => NO('Lỗi không rõ')); res.set(x.id, r);
    if (!r.ok && !root && elevate && /quyền|dùng/.test(r.why) && !(t.path && inHome(t.path)) && !/^HKEY_CURRENT_USER/i.test(t.key || '')) later.push(x);
  }
  if (later.length) {
    const r = await elevate({ kind, list: later, dir: o.dir, bin: o.bin, reg: o.reg });
    for (const x of later) res.set(x.id, r?.[x.id] || NO('Chưa có quyền Admin'));
  }
  return Object.fromEntries(res);
}

module.exports = { safeKey, safeFile, safeRun, parseBin, removeOne, restoreOne, batch, needsAdmin, run, exists };
