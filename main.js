'use strict';
const { app, BrowserWindow, ipcMain, shell, Menu, screen, dialog } = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const S = require('./lib/scan'), C = require('./lib/clean'), U = require('./lib/uninstall'), M = require('./lib/match'), T = require('./lib/track');

// Bản phụ chạy bằng quyền Admin: không có cửa sổ, chỉ làm đúng một việc trong file được giao rồi tắt
const wi = process.argv.indexOf('--mu-worker');
if (wi > 0) worker(process.argv[wi + 1], process.argv[wi + 2]); else main();

function worker(file, hash) {
  app.disableHardwareAcceleration();
  app.setPath('userData', path.join(app.getPath('temp'), 'm-uninstall-worker-' + process.pid));
  app.whenReady().then(async () => {
    try {
      const raw = fs.readFileSync(file);
      if (crypto.createHash('sha256').update(raw).digest('hex') !== hash) throw new Error('File việc đã bị đổi');
      const j = JSON.parse(raw);
      fs.writeFileSync(file + '.out', JSON.stringify(await C.batch(j.kind, j.list, { dir: j.dir, bin: j.bin, reg: j.reg, trash: p => shell.trashItem(p) }, null)));
    } catch (e) { fs.writeFileSync(file + '.err', String(e)); }
    app.exit(0);
  });
}

function main() {
  // Bản đang phát triển giữ dữ liệu ngay trong thư mục dự án
  if (!app.isPackaged) app.setPath('userData', process.env.MU_DATA || path.join(__dirname, 'dev-data'));
  const DB = require('./lib/store')(app.getPath('userData'));
  const stateFile = path.join(app.getPath('userData'), 'window.json');
  let win, inv = null, apps = [], left = null, stopWait = false, busy = false, tr = null, dev = null;

  function createWindow() {
    let st = {}; try { st = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { /* lần đầu mở */ }
    const seen = Number.isFinite(st.x) && screen.getAllDisplays().some(({ workArea: w }) => st.x < w.x + w.width - 80 && st.x + st.width > w.x + 80 && st.y >= w.y - 10 && st.y < w.y + w.height - 60);
    win = new BrowserWindow({
      title: 'M Uninstall', width: st.width || 1180, height: st.height || 760, ...(seen ? { x: st.x, y: st.y } : {}), minWidth: 900, minHeight: 600,
      backgroundColor: '#1F2126', titleBarStyle: 'hidden', titleBarOverlay: { color: '#1F2126', symbolColor: '#FFFFFF', height: 58 }, autoHideMenuBar: true,
      icon: path.join(__dirname, 'build', 'icon.ico'), show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    if (st.max) win.maximize();
    win.once('ready-to-show', () => win.show());
    win.on('close', e => {
      if (busy) { e.preventDefault(); return; }   // đang xoá dở thì không cho tắt
      try { fs.writeFileSync(stateFile, JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { /* không lưu được thì thôi */ }
    });
    if (!app.isPackaged) dev = require('./dev').attach(win);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
  }

  const find = id => apps.find(a => a.id === id), pick = ids => (Array.isArray(ids) ? ids : []).map(find).filter(Boolean);
  const view = ({ id, key, name, pub, ver, mb, date, broken, dirExists }) => ({ id, name, pub, ver, mb, date, broken, hasDir: dirExists, tracked: DB.track.has(key) });
  const hview = h => ({ id: h.id, name: h.name, date: h.date, mb: h.mb, n: h.n, can: h.undo?.length || 0 });
  const handle = (ch, f) => ipcMain.handle(ch, (e, ...a) => { if (e.sender !== win?.webContents) throw new Error('Từ chối'); return f(...a); });
  const alone = f => async (...a) => { if (busy) throw new Error('Đang bận'); busy = true; try { return await f(...a); } finally { busy = false; } };

  async function elevate(job) {
    const dir = path.join(app.getPath('userData'), 'jobs'), file = path.join(dir, crypto.randomUUID() + '.json'), raw = JSON.stringify(job);
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, raw);
    const args = [...(app.isPackaged ? [] : [app.getAppPath()]), '--mu-worker', file, crypto.createHash('sha256').update(raw).digest('hex')].map(x => `"${x}"`).join(' ');
    try { await S.runPs('launch.ps1', JSON.stringify({ file: process.execPath, args, admin: true, wait: true }), 15 * 60000); return JSON.parse(fs.readFileSync(file + '.out', 'utf8')); } catch { return null; }
    finally { for (const x of ['', '.out', '.err']) fs.rmSync(file + x, { force: true }); }
  }

  handle('apps', async () => { inv = await S.inventory(); apps = S.toApps(inv); if (inv.apps.length) DB.track.sweep(inv.apps.map(a => a.key)); return apps.filter(a => !(app.isPackaged && a.name.startsWith('M Uninstall'))).map(view); });
  handle('icons', () => inv ? S.icons(apps, inv) : {});
  // App không ghi sẵn dung lượng thì tự đo thư mục cài
  handle('size', async id => { const a = find(id); if (!a || a.mb || !a.dirExists) return a ? a.mb : 0; return (a.mb = await S.sizeOf(a.dir, Date.now() + 8000) / 1048576); });
  handle('folder', async id => { const a = find(id); return !!a && a.dirExists && !(await shell.openPath(a.dir)); });
  handle('scan', ids => { const t = pick(ids); if (!t.length || !inv) throw new Error('Không tìm thấy app'); return S.scan(t, apps, inv); });

  handle('running', ids => U.running(pick(ids)));
  handle('uninstall', alone(async id => { const a = find(id); if (!a) throw new Error('Không tìm thấy app'); stopWait = false; return U.uninstall(a, () => stopWait); }));
  handle('stopWait', () => { stopWait = true; });
  // Quét lại sau khi trình gỡ chạy xong. Danh sách xoá nằm ở đây, giao diện chỉ được gửi về số thứ tự đã tick.
  handle('leftovers', async (ids, forced) => {
    const t = pick(ids); if (!t.length) throw new Error('Không tìm thấy app');
    const now = await S.inventory(), alive = new Set(now.apps.map(a => a.key));
    const force = new Set(Array.isArray(forced) ? forced : []);
    const safe = t.filter(a => !alive.has(a.key) || (a.broken && force.has(a.id))); if (!safe.length) throw new Error('App vẫn còn cài trên máy');
    for (const a of safe) a.track = DB.track.get(a.key);
    const groups = await S.scan(safe, [...S.toApps(now).filter(a => !safe.some(x => x.id === a.id)), ...safe], now);
    let n = 0; const items = []; for (const g of groups) for (const x of g.items) { x.id = n++; items.push(x); }
    left = { token: crypto.randomUUID(), apps: safe, items };
    return { token: left.token, groups: groups.map(g => ({ ...g, items: g.items.map(({ act, app: _, ...x }) => x) })) };
  });
  const today = () => new Date().toLocaleDateString('sv');
  handle('clean', alone(async (token, ids) => {
    if (!left || left.token !== token) throw new Error('Danh sách đã cũ, hãy quét lại');
    const L = left, want = new Set(ids), set = DB.settings(), job = crypto.randomUUID(); left = null;
    let list = L.items.filter(x => want.has(x.id));
    // Mục con nằm trong mục cha đã chọn thì đi theo cha
    const loc = x => x.act.path || (x.act.t === 'key' ? x.act.key : ''), under = (x, y) => x !== y && loc(x) && loc(y) && loc(x).length > loc(y).length && M.inside(loc(x), loc(y));
    const top = list.filter(x => !list.some(y => under(x, y)));
    const res = top.length ? await C.batch('remove', top.map(({ id, act }) => ({ id, act })), { dir: DB.backupDir(job), bin: set.bin, reg: set.reg, trash: p => shell.trashItem(p) }, elevate) : {};
    const done = top.filter(x => res[x.id]?.ok), fail = top.filter(x => !res[x.id]?.ok).map(x => ({ path: x.path, why: res[x.id]?.why || 'Lỗi không rõ' }));
    DB.addHistory(L.apps.filter(a => !a.broken || done.some(x => x.app === a.id)).map(a => { const d = done.filter(x => x.app === a.id); return { id: crypto.randomUUID(), job, name: a.name, date: today(), at: Date.now(), n: d.length, mb: d.reduce((s, x) => s + (x.mb || 0), 0), undo: d.map(x => res[x.id].undo).filter(Boolean) }; }));
    dropTracks(L.apps.filter(a => !a.broken || done.some(x => x.path === a.key)));
    return { n: done.length, mb: done.reduce((s, x) => s + (x.mb || 0), 0), fail };
  }));
  const dropTracks = list => list.forEach(a => DB.track.drop(a.key));
  handle('finish', ids => { left = null; dropTracks(pick(ids).filter(a => !a.broken)); DB.addHistory(pick(ids).map(a => ({ id: crypto.randomUUID(), job: '', name: a.name, date: today(), at: Date.now(), n: 0, mb: a.mb, undo: [] }))); });

  // Cài có theo dõi: bản chụp chỉ nằm trong bộ nhớ, cài xong mới ghi phần khác nhau
  const setup = p => typeof p === 'string' && path.win32.isAbsolute(p) && /\.(exe|msi)$/i.test(p) && fs.existsSync(p);
  handle('trackPick', async () => { const r = await dialog.showOpenDialog(win, { title: 'Chọn file cài đặt', properties: ['openFile'], filters: [{ name: 'File cài đặt', extensions: ['exe', 'msi'] }] }); return r.canceled ? '' : r.filePaths[0]; });
  handle('trackStart', async file => {
    if (!setup(file)) throw new Error('Chỉ nhận file .exe và .msi');
    const t = tr = { file, stop: null }; t.stopped = new Promise(r => { t.stop = r; });
    t.before = await T.snapshot(); if (tr !== t) return;
    const msi = /\.msi$/i.test(file), cmd = msi ? { file: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\msiexec.exe'), args: `/i "${file}"` } : { file };
    t.exit = S.runPs('launch.ps1', JSON.stringify({ ...cmd, wait: true }), 6 * 3600000).then(r => !r.ok ? 'fail' : r.unsure ? 'unsure' : 'exit', () => 'unsure');
  });
  handle('trackWait', async () => { const t = tr; if (!t) return 'cancel'; const r = await Promise.race([t.exit, t.stopped]); if (r === 'unsure') t.exit = new Promise(() => {}); return r; });
  handle('trackDone', () => { tr?.stop('done'); });
  handle('trackCancel', () => { tr?.stop('cancel'); tr = null; });
  handle('trackEnd', async () => {
    const t = tr; if (!t) throw new Error('Chưa theo dõi app nào');
    await new Promise(r => setTimeout(r, 1500));
    const after = await T.snapshot(), list = S.toApps(after.inv), a = T.newApp(S.toApps(t.before.inv), list, t.file); if (tr !== t) return null;
    if (!a) { t.stopped = new Promise(r => { t.stop = r; }); t.exit = new Promise(() => {}); return null; }   // vẫn giữ bản chụp, chờ người dùng báo cài xong
    const d = T.diff(t.before, after), p = M.trackedParts(a, list, after.inv, d), n = g => p.filter(x => x.g === g).length; tr = null;
    DB.track.save(a.key, { files: p.filter(x => x.g === 'file').map(x => x.path), parts: p.filter(x => x.g !== 'file').map(x => M.low(x.path)) });
    return { id: a.id, name: a.name, file: n('file'), reg: n('reg'), link: n('link'), run: n('run') };
  });
  handle('trackUsed', () => DB.track.used() / 1048576);
  handle('trackWipe', () => DB.track.wipe());

  // Cập nhật: chỉ chạy khi người dùng bấm nút, không tự kiểm tra
  let upd = null, pct = 0;
  const updater = () => { if (!upd) { upd = require('electron-updater').autoUpdater; upd.autoDownload = false; upd.autoInstallOnAppQuit = false; upd.on('download-progress', p => { pct = p.percent; }); upd.on('error', () => {}); } return upd; };
  handle('version', () => app.getVersion());
  handle('updCheck', async () => { if (!app.isPackaged) return { dev: true }; const r = await updater().checkForUpdates(); return { version: r.updateInfo.version, fresh: !!r.isUpdateAvailable }; });
  handle('updProgress', () => pct);
  handle('updGet', alone(async () => { pct = 0; await updater().downloadUpdate(); setTimeout(() => updater().quitAndInstall(true, true), 300); }));

  handle('history', () => DB.history().map(hview));
  handle('restore', alone(async id => {
    const h = DB.history().find(x => x.id === id); if (!h?.undo?.length) throw new Error('Không còn gì để khôi phục');
    const list = h.undo.map((undo, i) => ({ id: i, undo })), res = await C.batch('restore', list, { dir: DB.backupDir(h.job) }, elevate);
    const bad = list.filter(x => !res[x.id]?.ok); DB.updateHistory(id, bad.map(x => x.undo)); DB.dropBackupIfUnused(h.job);
    return { n: list.length - bad.length, fail: bad.map(x => ({ path: x.undo.path || x.undo.key || x.undo.name, why: res[x.id]?.why || '' })), reboot: list.some(x => res[x.id]?.reboot) };
  }));
  handle('settings', () => DB.settings());
  handle('setSetting', (k, v) => DB.setSetting(k, v));

  if (!app.requestSingleInstanceLock()) return app.quit();
  if (!app.isPackaged && process.argv.includes('--quit')) return app.quit();   // không có bản DEV nào đang mở
  app.on('second-instance', (_, argv) => { if (dev && argv.includes('--quit')) return dev.quit(); if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.setAppUserModelId('com.mondiro.muninstall');
  app.whenReady().then(() => { Menu.setApplicationMenu(null); try { DB.purge(); } catch { /* lần đầu mở */ } createWindow(); });
  app.on('window-all-closed', () => app.quit());
}

// Mất shortcut trong Start Menu thì tạo lại khi mở app, để gõ tên trong Start là tìm ra.
// (Bộ cài không tạo lại shortcut khi cập nhật.) Chỉ chạy với bản đã cài, bỏ qua bản DEV / portable.
require('electron').app.whenReady().then(() => {
  const { app, shell } = require('electron'), fs = require('fs'), path = require('path');
  if (process.platform !== 'win32' || !app.isPackaged || process.argv.includes('--mu-worker')) return;
  try {
    const dir = path.dirname(process.execPath), name = 'M Uninstall.lnk';
    if (!fs.readdirSync(dir).some(f => /^uninstall .*\.exe$/i.test(f))) return;
    const menus = [app.getPath('appData'), process.env.ProgramData || 'C:\\ProgramData']
      .map(d => path.join(d, 'Microsoft', 'Windows', 'Start Menu', 'Programs'));
    const has = (d, deep) => {
      try { return fs.readdirSync(d, { withFileTypes: true }).some(e => e.isDirectory() ? deep && has(path.join(d, e.name), false) : e.name.toLowerCase() === name.toLowerCase()); } catch { return false; }
    };
    if (menus.some(d => has(d, true))) return;
    fs.mkdirSync(menus[0], { recursive: true });
    shell.writeShortcutLink(path.join(menus[0], name), 'create', { target: process.execPath, cwd: dir, appUserModelId: 'com.mondiro.muninstall' });
  } catch (e) { console.error('start menu shortcut:', e); }
});
