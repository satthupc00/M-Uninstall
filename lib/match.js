'use strict';
// Quyết định thứ gì thuộc về app nào. File này chỉ tính toán trên dữ liệu đã đọc, không đụng tới ổ đĩa hay registry.
const path = require('path').win32;

const norm = s => String(s || '').replace(/[™®©]/g, '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const low = p => path.normalize(String(p || '')).replace(/[\\/]+$/, '').toLowerCase();
const inside = (p, dir) => { const a = low(p), b = low(dir); return !!b && b !== '.' && (a === b || a.startsWith(b + '\\')); };

// Tên quá chung, không đủ để kết luận thư mục thuộc về một app
const GENERIC = new Set(('app apps application bin program programs update updater updates uninstall uninstaller setup install installer common commonfiles data cache temp tmp launcher ' +
  'microsoft windows google adobe autodesk intel nvidia amd apple mozilla oracle java node npm python games game tools tool service services client desktop x64 x86 win64 win32 release current packages local roaming ' +
  'package user users public system drivers driver support shared resources default documents software editor plugin plugins applicationplugins addons extensions content the').split(' '));
const CORP = /\b(inc|llc|ltd|limited|corp|corporation|company|co|gmbh|s\.?a|team|foundation|software|technologies|technology|project|community|development|developers?|contributors|studios?)\b\.?/gi;

/** Bỏ số phiên bản, kiến trúc, phần trong ngoặc: "Blender version 5.0 (x64)" thành "Blender" */
function cleanName(name) {
  return String(name).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\b(version|ver\.?)\b.*$/i, ' ')
    .replace(/\b(x64|x86|64-?bit|32-?bit|win64|win32|en-us)\b/gi, ' ').replace(/(^|\s)v?\d+(\.\d+)+\S*/gi, ' ').replace(/[\s\-–_,]+$/, '').replace(/\s+/g, ' ').trim();
}

/** Lấy đường dẫn exe ở đầu một dòng lệnh */
function exeOf(cmd) {
  const s = String(cmd || '').trim().replace(/^\\\?\?\\/, '');
  const q = s.match(/^"([^"]+)"/); if (q) return q[1];
  const m = s.match(/^(.+?\.(?:exe|cmd|bat|msi|dll|sys))(?=[\s,"]|$)/i); return m ? m[1] : s;
}

function badDir(dir) {
  const d = low(dir); if (!/^[a-z]:\\./.test(d)) return true;                       // gốc ổ đĩa, đường dẫn mạng, rỗng
  if (/^[a-z]:\\(windows|users|programdata|program files|program files \(x86\)|\$recycle\.bin|system volume information|recovery)$/.test(d)) return true;
  if (/^[a-z]:\\windows\\/.test(d)) return true;
  if (/^[a-z]:\\users\\[^\\]+(\\(appdata(\\(local|roaming|locallow)(\\(programs|temp|packages|microsoft))?)?|documents|desktop|downloads|pictures|music|videos|onedrive))?$/.test(d)) return true;
  return /\\(package cache|installshield installation information|common files)(\\|$)/.test(d) || /\\(steamapps|common)$/.test(d);
}

/** Thư mục cài của app. sure=false khi chỉ suy ra từ icon hoặc trình gỡ. */
function installDir(a) {
  let loc = String(a.loc || '').replace(/"/g, '').trim();
  if (/\.(exe|ico)$/i.test(loc)) loc = path.dirname(loc);
  if (loc) loc = path.normalize(loc).replace(/\\+$/, '');
  if (/\\bin$/i.test(loc) && !badDir(path.dirname(loc))) loc = path.dirname(loc);
  if (loc && !badDir(loc)) return { dir: loc, sure: !GENERIC.has(norm(path.basename(loc))) };
  const un = exeOf(a.un);
  for (const f of [exeOf(String(a.icon || '').replace(/,\s*-?\d+\s*$/, '')), /unins|uninst|remove/i.test(path.basename(un)) ? un : '']) {
    if (/\.(exe|ico)$/i.test(f) && path.isAbsolute(f) && !badDir(path.dirname(f))) return { dir: path.dirname(path.normalize(f)), sure: false };
  }
  return { dir: '', sure: false };
}

/** Thư mục chỉ suy đoán mà nằm trong app khác (vd icon game nằm trong Steam) thì bỏ, trừ khi trùng tên app */
function dropBorrowed(apps) {
  return apps.map(a => {
    if (!a.dir || a.dirSure) return a;
    const own = [...keysOf({ ...a, dir: '' }).strong].some(k => norm(path.basename(a.dir)).includes(k));
    return !own && (/\\steam\\/i.test(a.dir) || apps.some(o => o !== a && o.dir && low(o.dir) !== low(a.dir) && inside(a.dir, o.dir))) ? { ...a, dir: '' } : a;
  });
}

function keysOf(a) {
  const words = String(a.pub || '').replace(CORP, ' ').replace(/[.,]/g, ' ').trim().split(/\s+/).filter(w => !/^the$/i.test(w));
  const pubs = new Set([norm(a.pub), norm(words.join('')), norm(words[0])].filter(x => x.length >= 2));
  const c = cleanName(a.name), strong = new Set(), inPub = new Set(), weak = new Set();
  const add = (set, s) => { const k = norm(s); if (k.length >= 3 && !GENERIC.has(k)) set.add(k); };
  add(strong, c); add(strong, a.name);
  const first = c.split(' ')[0], rest = c.slice(first.length).trim();
  if (rest && pubs.has(norm(first))) { add(inPub, rest); add(weak, rest); }
  add(weak, c.replace(/\s+(19|20)\d\d$/, ''));
  if (a.dir) { const leaf = path.basename(a.dir); if (!pubs.has(norm(leaf)) && !/^v?[\d.]+$/.test(leaf)) { add(inPub, leaf); add(weak, leaf); } }
  for (const k of strong) inPub.add(k);
  return { strong, inPub, weak, pubs };
}

/** Mọi mục registry, tác vụ và shortcut trên máy, khoá là đường dẫn viết thường. Bản ghi theo dõi chỉ lưu các khoá này. */
function parts(inv) {
  const m = new Map(), put = (g, p, act, cmd = '') => m.set(low(p), { g, path: p, act, cmd }), key = (p, cmd) => put('reg', p, { t: 'key', key: p }, cmd);
  for (const s of inv.soft) { key(`${s.root}\\${s.name}`); for (const x of s.subs || []) key(`${s.root}\\${s.name}\\${x}`); }
  for (const x of inv.paths) key(x.key, x.cmd);
  for (const x of inv.run) put('run', `Khởi động cùng Windows: ${x.name}`, { t: 'val', key: x.key, name: x.name, kind: x.kind, raw: x.raw }, x.cmd);
  for (const x of inv.svc) put('run', `Dịch vụ: ${x.name}`, { t: 'svc', name: x.name }, x.cmd);
  for (const x of inv.tasks) put('run', `Tác vụ hẹn giờ: ${x.name}`, { t: 'task', name: x.name }, x.cmd);
  for (const x of inv.links) put('link', x.path, { t: 'file', path: x.path }, x.cmd);
  return m;
}
// Phần đầu đường dẫn không nói lên app nào. Tên tài khoản Windows có thể trùng tên nhà phát hành.
const BASE = /^([a-z]:\\users\\[^\\]+\\(appdata\\(local|locallow|roaming)\\)?|[a-z]:\\|hkey_[a-z_]+\\software\\)/i;
/** Bỏ khỏi bản ghi những gì thuộc app khác đang chạy cùng lúc (vd Chrome, Discord tự ghi file) */
function trackedParts(app, apps, inv, track) {
  const K = keysOf(app), others = apps.filter(o => o !== app && o.id !== app.id), dirs = others.map(o => o.dir).filter(Boolean), names = new Set();
  for (const o of others) { const k = keysOf(o); for (const x of [...k.strong, ...k.pubs]) if (!K.strong.has(x) && !K.pubs.has(x)) names.add(x); }
  const foreign = p => dirs.some(d => inside(d, p) || (inside(p, d) && !(app.dir && inside(app.dir, d)))) || p.replace(BASE, '').split('\\').some(s => names.has(norm(s.replace(/\.[a-z]{2,4}$/i, ''))));
  const mine = (track.files || []).filter(p => !badDir(p) && !foreign(p)), pf = /^[a-z]:\\program files( \(x86\))?\\[^\\]+$/i, out = mine.map(p => ({ g: 'file', path: p, sure: pf.test(p), act: { t: 'file', path: p } })), now = parts(inv);
  for (const k of track.parts || []) {
    const x = now.get(k); if (!x) continue;
    const e = exeOf(x.cmd), abs = path.isAbsolute(e); if (foreign(x.path) || (abs && foreign(e))) continue;
    out.push({ g: x.g, path: x.path, act: x.act, sure: abs && mine.some(d => inside(e, d)) });
  }
  return out;
}

/**
 * @param app   app cần quét (đã có dir, dirSure)
 * @param apps  mọi app trên máy, để không nhận nhầm đồ của app khác
 * @param inv   dữ liệu từ inventory.ps1
 * @param tree  [{ root, kind, name, subs: [tên thư mục con] }]
 */
function findParts(app, apps, inv, tree) {
  const K = keysOf(app), others = apps.filter(o => o !== app && o.id !== app.id);
  const otherDirs = others.map(o => o.dir).filter(Boolean);
  const otherNames = new Set(others.flatMap(o => [...keysOf(o).strong]));
  // Cùng nhà phát hành mà trùng tên con (hai bản Unity đều có "Editor") cũng là dùng chung
  const mates = new Set(others.map(keysOf).filter(o => [...o.pubs].some(p => K.pubs.has(p))).flatMap(o => [...o.inPub]));
  const sharedName = k => otherNames.has(k), sharedSub = k => otherNames.has(k) || mates.has(k);
  // App khác không khai báo thư mục cài nhưng có thư mục trùng tên (vd Epic Online Services nằm trong Epic Games)
  for (const t of tree) for (const s of t.subs || []) { const k = norm(s); if (otherNames.has(k) && !K.inPub.has(k)) otherDirs.push(path.join(t.root, t.name, s)); }
  const holdsOther = p => otherDirs.some(d => inside(d, p));
  const out = { file: new Map(), reg: new Map(), run: new Map(), link: new Map() };
  const put = (g, p, sure, why, act = g === 'reg' ? { t: 'key', key: p } : { t: 'file', path: p }) => { const k = low(p), old = out[g].get(k); if (!old || (sure && !old.sure)) out[g].set(k, { path: p, sure, why, act, app: app.id }); };

  // File và thư mục
  if (app.dir) {
    const related = [...K.strong, ...K.weak].some(k => norm(app.dir).includes(k));
    const shallow = app.dir.split('\\').length < 3;
    // Thư mục đang chứa app khác thì không bao giờ đưa vào danh sách
    if (!holdsOther(app.dir)) put('file', app.dir, !shallow && (app.dirSure || related), 'Thư mục cài của app');
  }
  for (const t of tree) {
    const p = path.join(t.root, t.name), n = norm(t.name.replace(/^\./, '')), bare = norm(t.name.replace(/[-_ ]updater$/i, ''));
    if (badDir(p)) continue;
    const full = holdsOther(p);
    const docs = t.kind === 'docs';
    if (!full && (K.strong.has(n) || K.strong.has(bare))) {
      const clash = sharedName(n);
      put('file', p, !docs && !clash, docs ? 'Trùng tên app, có thể là file bạn tự lưu' : clash ? 'Trùng tên nhưng có app khác dùng chung' : 'Trùng tên app');
    } else if (K.weak.has(n) && !K.pubs.has(n) && !GENERIC.has(n) && !full) put('file', p, false, 'Tên gần giống app');
    if (K.pubs.has(n)) {
      for (const s of t.subs || []) {
        const sp = path.join(p, s), sn = norm(s);
        if (K.inPub.has(sn) && !holdsOther(sp)) { const clash = sharedSub(sn); put('file', sp, !docs && !clash, docs ? 'Có thể là file bạn tự lưu' : 'Nằm trong thư mục của nhà phát hành'); }
      }
      if (!full && !GENERIC.has(n) && !K.strong.has(n) && (t.subs || []).length && t.subs.every(s => K.inPub.has(norm(s)) && !sharedSub(norm(s)))) put('file', p, false, 'Thư mục nhà phát hành, chỉ chứa app này');
    }
  }
  const tracked = app.track ? trackedParts(app, apps, inv, app.track) : [];
  for (const x of tracked) put(x.g, x.path, x.sure, 'Xuất hiện trong lúc cài app này', x.act);

  // Bỏ mục con đã nằm trong một mục cha chắc chắn
  for (const [k, v] of [...out.file]) if ([...out.file.values()].some(o => o !== v && o.sure && inside(v.path, o.path) && low(o.path) !== k)) out.file.delete(k);

  // Registry
  put('reg', app.key, true, 'Mục đăng ký gỡ cài đặt');
  for (const s of inv.soft) {
    const p = `${s.root}\\${s.name}`, n = norm(s.name);
    const mine = (s.subs || []).filter(x => K.inPub.has(norm(x)));
    if (K.strong.has(n)) put('reg', p, !sharedName(n), sharedName(n) ? 'Trùng tên với app khác' : 'Trùng tên app');
    else if (K.pubs.has(n)) {
      for (const x of mine) put('reg', `${p}\\${x}`, !sharedSub(norm(x)), 'Nằm trong khoá của nhà phát hành');
      if (!GENERIC.has(n) && mine.length && mine.length === s.subs.length && !s.vals && !mine.some(x => sharedSub(norm(x)))) put('reg', p, false, 'Khoá nhà phát hành, chỉ chứa app này');
    } else if (K.weak.has(n) && !GENERIC.has(n)) put('reg', p, false, 'Tên gần giống app');
  }
  // Các mục trỏ thẳng vào thư mục cài
  const owns = cmd => { const e = exeOf(cmd); if (!app.dir || !path.isAbsolute(e) || !inside(e, app.dir)) return false; return !otherDirs.some(d => inside(d, app.dir) && inside(e, d)); };
  const firm = app.dirSure || [...K.strong].some(k => norm(app.dir).includes(k));
  for (const x of inv.paths) if (owns(x.cmd)) put('reg', x.key, firm, 'Trỏ vào thư mục cài');
  for (const x of inv.run) if (owns(x.cmd)) put('run', `Khởi động cùng Windows: ${x.name}`, firm, x.key, { t: 'val', key: x.key, name: x.name, kind: x.kind, raw: x.raw });
  for (const x of inv.svc) if (owns(x.cmd)) put('run', `Dịch vụ: ${x.name}`, firm, exeOf(x.cmd), { t: 'svc', name: x.name });
  for (const x of inv.tasks) if (owns(x.cmd)) put('run', `Tác vụ hẹn giờ: ${x.name}`, firm, exeOf(x.cmd), { t: 'task', name: x.name });
  for (const x of inv.links) if (owns(x.cmd)) put('link', x.path, firm, 'Trỏ tới ' + x.cmd);
  return Object.fromEntries(Object.entries(out).map(([k, m]) => [k, [...m.values()].sort((a, b) => b.sure - a.sure)]));
}

/** Ngày cài: ưu tiên InstallDate, không có thì lấy lúc khoá registry được ghi */
function dateOf(a) {
  const d = String(a.date || '').trim(), t = d.match(/^(\d{4})[-/]?(\d\d)[-/]?(\d\d)/);
  return t && +t[2] >= 1 && +t[2] <= 12 && +t[3] >= 1 && +t[3] <= 31 ? `${t[1]}-${t[2]}-${t[3]}` : a.stamp || '';
}

const listed = a => a.sys !== '1' && !a.parent && !/update|hotfix/i.test(a.rel || '') && !/^KB\d{6,}|\(KB\d{6,}\)/.test(a.name);

module.exports = { norm, low, inside, cleanName, exeOf, badDir, installDir, dropBorrowed, keysOf, findParts, parts, trackedParts, dateOf, listed };
