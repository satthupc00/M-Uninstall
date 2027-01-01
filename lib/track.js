'use strict';
// Cài có theo dõi: chụp danh sách đường dẫn trước và sau khi cài rồi so sánh. CHỈ ĐỌC, không chạy ngầm.
const fsp = require('fs').promises, path = require('path').win32, os = require('os');
const M = require('./match'), S = require('./scan');

const SKIP = /\\(temp|packages|microsoft|windowsapps|package cache|[^\\]*cache[^\\]*|crashdumps|m[- ]uninstall(-updater)?)$/i, DEEP = 5;
const roots = () => { const e = process.env, h = os.homedir(); return [e.ProgramFiles, e['ProgramFiles(x86)'], e.ProgramData, e.APPDATA, e.LOCALAPPDATA, path.join(h, 'AppData\\LocalLow')].filter(Boolean); };

async function walk(from = roots()) {
  const out = new Set(), todo = from.map(r => [r, 1]);
  while (todo.length) await Promise.all(todo.splice(0, 64).map(async ([d, l]) => {
    let list; try { list = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const f of list) {
      const p = path.join(d, f.name); if (SKIP.test(p)) continue;
      out.add(p); if (l < DEEP && f.isDirectory() && !f.isSymbolicLink()) todo.push([p, l + 1]);
    }
  }));
  return out;
}
async function snapshot() { const [inv, files] = await Promise.all([S.inventory(), walk()]); return { inv, files }; }

/** So hai bản chụp: chỉ giữ mục mới nằm ngoài cùng, không ghi từng file con */
function diff(a, b) {
  const old = new Set([...a.files].map(M.low)), files = [];
  for (const p of b.files) if (!old.has(M.low(p))) { const up = path.dirname(p); if (!b.files.has(up) || old.has(M.low(up))) files.push(p); }
  const was = M.parts(a.inv), now = M.parts(b.inv), rest = [...now.keys()].filter(k => !was.has(k));
  const fresh = new Set(rest);
  return { files, parts: rest.filter(k => !fresh.has(k.slice(0, k.lastIndexOf('\\')))) };
}
/** App vừa cài: mục mới trong danh sách của Windows, hoặc app cũ vừa đổi phiên bản */
function newApp(before, after, file) {
  const old = new Map(before.map(a => [a.key, a.ver])), fresh = after.filter(a => !old.has(a.key));
  const list = fresh.length ? fresh : after.filter(a => old.get(a.key) !== a.ver); if (!list.length) return null;
  const f = M.norm(path.basename(file)), hit = a => { const n = M.norm(M.cleanName(a.name)); return n.length > 2 && f.includes(n) ? 2 : a.dir ? 1 : 0; };
  return [...list].sort((a, b) => hit(b) - hit(a))[0];
}
module.exports = { walk, snapshot, diff, newApp };
