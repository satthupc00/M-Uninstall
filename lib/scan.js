'use strict';
// Đọc máy thật. CHỈ ĐỌC: mọi lệnh xoá nằm trong clean.js.
const fs = require('fs'), fsp = fs.promises, path = require('path'), os = require('os'), crypto = require('crypto');
const { execFile } = require('child_process');
const M = require('./match');

function runPs(name, input = '', timeout = 90000) {
  const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  const script = path.join(__dirname, name).replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
  return new Promise((ok, no) => { const c = execFile(ps, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
    { maxBuffer: 64 << 20, windowsHide: true, timeout }, (e, out) => {
      if (e) return no(e);
      try { ok(JSON.parse(out)); } catch { no(new Error('Không đọc được dữ liệu từ Windows')); }
    }); c.stdin.on('error', () => {}); c.stdin.end(input); });
}
const inventory = () => runPs('inventory.ps1');

/** Chọn file chứa icon: DisplayIcon, rồi shortcut của app, rồi exe trong thư mục cài */
function iconFile(a, inv) {
  const ok = f => f && path.win32.isAbsolute(f) && fs.existsSync(f);
  if (ok(a.icon)) return [a.icon, a.iconIdx];
  const name = M.norm(M.cleanName(a.name));
  const l = inv.links.find(x => /\.exe$/i.test(x.cmd) && !/unins/i.test(x.path + x.cmd) && M.norm(path.win32.basename(x.path, '.lnk')) === name && ok(x.cmd))
    || (a.dir && inv.links.find(x => /\.exe$/i.test(x.cmd) && !/unins/i.test(x.path + x.cmd) && M.inside(x.cmd, a.dir) && ok(x.cmd)));
  if (l) return [l.cmd, 0];
  try { const e = fs.readdirSync(a.dir).filter(f => /\.exe$/i.test(f) && !/unins|setup|crash|update|handler/i.test(f)); const f = e.find(x => name.includes(M.norm(x.slice(0, -4)))) || e[0]; return f ? [path.join(a.dir, f), 0] : null; } catch { return null; }
}
async function icons(apps, inv) {
  const want = apps.map(a => [a.id, iconFile(a, inv)]).filter(x => x[1]);
  const png = await runPs('icons.ps1', want.map(([, [f, i]]) => `${i}|${f}`).join('\n') + '\n');
  return Object.fromEntries(want.map(([id], i) => [id, png[i] ? 'data:image/png;base64,' + png[i] : '']).filter(x => x[1]));
}

const expand = s => String(s || '').replace(/%([^%]+)%/g, (m, v) => process.env[v] || m);

function toApps(inv) {
  const seen = new Set(), apps = [];
  for (const r of inv.apps) {
    if (!M.listed(r)) continue;
    for (const k in r) if (typeof r[k] === 'string') r[k] = r[k].replace(/[\0-\x1f\x7f]/g, '').trim();
    if (!r.name) continue;
    for (const k of ['loc', 'un', 'icon']) r[k] = expand(r[k]);
    const dup = [r.name, r.ver, r.un].join('|').toLowerCase(); if (seen.has(dup)) continue; seen.add(dup);
    const { dir, sure } = M.installDir(r), un = M.exeOf(r.un);
    const gone = !r.un ? true : path.win32.isAbsolute(un) && !fs.existsSync(un);
    apps.push({ id: 'a' + crypto.createHash('sha1').update(r.key).digest('hex').slice(0, 12), key: r.key, name: r.name.trim(), pub: r.pub.trim(), ver: r.ver.trim(),
      mb: (+r.kb || 0) / 1024, date: M.dateOf(r), dir, dirSure: sure, dirExists: !!dir && fs.existsSync(dir), broken: gone, iconIdx: +(r.icon.match(/,\s*(-?\d+)\s*$/)?.[1] || 0), icon: r.icon.replace(/"/g, '').replace(/,\s*-?\d+\s*$/, '').trim(), un: r.un });
  }
  return M.dropBorrowed(apps).map(a => a.dir ? a : { ...a, dirExists: false });
}

const dirs = async p => { try { return (await fsp.readdir(p, { withFileTypes: true })).filter(d => d.isDirectory() && !d.isSymbolicLink()).map(d => d.name); } catch { return []; } };
async function folderTree(docs) {
  const e = process.env, home = os.homedir(), local = e.LOCALAPPDATA || path.join(home, 'AppData\\Local');
  const roots = [[e.ProgramFiles], [e['ProgramFiles(x86)']], [e.ProgramData], [e.APPDATA], [local], [path.join(local, 'Programs')], [path.join(home, 'AppData\\LocalLow')],
    [e.CommonProgramFiles, 'common'], [e['CommonProgramFiles(x86)'], 'common'], [docs || path.join(home, 'Documents'), 'docs'], [path.join(home, 'Saved Games'), 'docs']];
  const out = [];
  await Promise.all(roots.filter(r => r[0]).map(async ([root, kind]) => {
    for (const name of await dirs(root)) out.push({ root, kind, name });
  }));
  for (const name of await dirs(home)) if (name.startsWith('.')) out.push({ root: home, name });
  return out;
}

/** Dung lượng thư mục, dừng khi quá giờ để không treo ở thư mục khổng lồ */
async function sizeOf(p, until) {
  let bytes = 0, todo = [p];
  try { const s = await fsp.lstat(p); if (!s.isDirectory()) return s.size; } catch { return 0; }
  while (todo.length && Date.now() < until) {
    const batch = todo.splice(0, 16);
    await Promise.all(batch.map(async d => {
      let list; try { list = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
      const files = [];
      for (const f of list) { if (f.isSymbolicLink()) continue; const q = path.join(d, f.name); f.isDirectory() ? todo.push(q) : files.push(q); }
      for (let i = 0; i < files.length; i += 64) for (const s of await Promise.all(files.slice(i, i + 64).map(f => fsp.lstat(f).catch(() => null)))) if (s) bytes += s.size;
    }));
  }
  return bytes;
}

const GROUPS = [['file', 'File và thư mục', 'i-folder'], ['reg', 'Registry', 'i-reg'], ['run', 'Chạy ngầm và khởi động cùng Windows', 'i-bolt'], ['link', 'Shortcut', 'i-link']];
async function scan(targets, apps, inv) {
  const tree = await folderTree(inv.docs), merged = { file: [], reg: [], run: [], link: [] };
  for (const a of targets) {
    const pubs = M.keysOf(a).pubs;
    for (const t of tree) if (!t.subs && pubs.has(M.norm(t.name))) t.subs = await dirs(path.join(t.root, t.name));
    const r = M.findParts(a, apps, inv, tree);
    for (const k in r) for (const x of r[k]) if (!merged[k].some(y => M.low(y.path) === M.low(x.path))) merged[k].push(x);
  }
  const keys = new Set(inv.apps.map(a => a.key));
  merged.reg = merged.reg.filter(x => !targets.some(a => a.key === x.path) || keys.has(x.path));   // trình gỡ đã tự xoá khoá này thì thôi
  merged.file = merged.file.filter(x => fs.existsSync(x.path));
  const until = Date.now() + 15000;
  await Promise.all(merged.file.map(async x => { x.mb = await sizeOf(x.path, until) / 1048576;
    // Dữ liệu rất nặng nằm ngoài thư mục cài thường là đồ người dùng tải về (vd VaultCache của Epic)
    if (x.sure && x.mb > 2048 && !targets.some(a => a.dir && M.inside(x.path, a.dir))) Object.assign(x, { sure: false, why: 'Rất nặng, có thể chứa đồ bạn đã tải về' });
  }));
  return GROUPS.filter(g => merged[g[0]].length).map(([key, label, icon]) => ({ key, label, icon, items: merged[key].map(x => ({ ...x, mb: x.mb || 0, on: x.sure })) }));
}

module.exports = { runPs, inventory, icons, toApps, folderTree, sizeOf, scan };
