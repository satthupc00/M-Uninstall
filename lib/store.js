'use strict';
// Cài đặt, lịch sử gỡ và bản sao lưu, nằm trong thư mục dữ liệu của app.
const fs = require('fs'), path = require('path'), crypto = require('crypto');

module.exports = function store(root) {
  const f = n => path.join(root, n);
  const read = (n, d) => { try { return JSON.parse(fs.readFileSync(f(n), 'utf8')); } catch { return d; } };
  const write = (n, v) => { fs.mkdirSync(root, { recursive: true }); fs.writeFileSync(f(n) + '.tmp', JSON.stringify(v)); fs.renameSync(f(n) + '.tmp', f(n)); };
  const DEF = { bin: true, reg: true, keep: '30' };
  const settings = () => ({ ...DEF, ...read('settings.json', {}) });
  const history = () => { const h = read('history.json', []); return Array.isArray(h) ? h : []; };
  const backupDir = id => path.join(root, 'backups', id);
  const dropBackup = id => { if (/^[a-z0-9-]{6,40}$/i.test(id)) fs.rmSync(backupDir(id), { recursive: true, force: true }); };
  const LIMIT = 100 * 1048576, tdir = f('tracks'), tfile = key => path.join(tdir, crypto.createHash('sha1').update(key).digest('hex') + '.json');
  const tlist = () => { try { return fs.readdirSync(tdir).filter(n => /^[0-9a-f]{40}\.json$/.test(n)).map(n => { const p = path.join(tdir, n), s = fs.statSync(p); return { p, size: s.size, at: s.mtimeMs }; }); } catch { return []; } };
  const track = {
    get(key) { try { return JSON.parse(fs.readFileSync(tfile(key), 'utf8')); } catch { return null; } },
    has: key => fs.existsSync(tfile(key)),
    used: () => tlist().reduce((s, x) => s + x.size, 0),
    drop(key) { fs.rmSync(tfile(key), { force: true }); },
    wipe() { for (const x of tlist()) fs.rmSync(x.p, { force: true }); },
    /** Cài đè lên bản cũ thì gộp thêm. Quá 100 MB thì bỏ bản ghi cũ nhất. */
    save(key, t) {
      const o = track.get(key) || {}, join = k => [...new Set([...(o[k] || []), ...t[k]])];
      fs.mkdirSync(tdir, { recursive: true }); fs.writeFileSync(tfile(key), JSON.stringify({ key, files: join('files'), parts: join('parts') }));
      let sum = track.used(); for (const x of tlist().sort((a, b) => a.at - b.at)) { if (sum <= LIMIT) break; fs.rmSync(x.p, { force: true }); sum -= x.size; }
    },
    /** Bản ghi của app không còn trên máy thì xoá */
    sweep(keys) { const keep = new Set([...keys].map(tfile)); for (const x of tlist()) if (!keep.has(x.p)) fs.rmSync(x.p, { force: true }); },
  };
  return {
    track, settings, history, backupDir,
    setSetting(k, v) {
      const ok = k === 'keep' ? ['7', '30', '90'].includes(v) : (k === 'bin' || k === 'reg') && typeof v === 'boolean';
      if (ok) write('settings.json', { ...settings(), [k]: v });
      return settings();
    },
    addHistory(list) { write('history.json', [...list, ...history()].slice(0, 300)); },
    updateHistory(id, undo) { write('history.json', history().map(h => h.id === id ? { ...h, undo } : h)); },
    dropBackupIfUnused(job) { if (job && !history().some(h => h.job === job && h.undo?.length)) dropBackup(job); },
    /** Bản sao lưu quá hạn thì xoá, dòng lịch sử vẫn giữ */
    purge(now = Date.now()) {
      const max = +settings().keep * 864e5, h = history();
      write('history.json', h.map(x => now - x.at > max ? { ...x, undo: [] } : x));
      for (const j of new Set(h.map(x => x.job))) this.dropBackupIfUnused(j);
    },
  };
};
