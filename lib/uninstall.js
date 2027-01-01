'use strict';
// Chạy trình gỡ có sẵn của app và chờ tới khi app biến khỏi danh sách của Windows.
const fs = require('fs'), path = require('path').win32;
const M = require('./match'), C = require('./clean'), S = require('./scan');

/** Tách chuỗi gỡ thành file và tham số. MSI luôn dùng /X để gỡ thay vì mở trang sửa chữa. */
function command(un) {
  const s = String(un || '').trim(), file = M.exeOf(s); if (!file) return null;
  let args = (s.startsWith('"') ? s.slice(s.indexOf('"', 1) + 1) : s.slice(file.length)).trim();
  if (/^msiexec(\.exe)?$/i.test(path.basename(file))) { args = args.replace(/\/I\s*(?=\{)/i, '/X'); return { file: path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\msiexec.exe'), args }; }
  return { file, args };
}
const hasKey = key => C.run('reg.exe', ['query', key]).then(r => r.ok);
const wait = ms => new Promise(r => setTimeout(r, ms));

async function uninstall(a, stop) {
  const c = command(a.un); if (!c) return { gone: false, error: 'App này không có trình gỡ' };
  let started = null; S.runPs('launch.ps1', JSON.stringify({ ...c, wait: false })).then(r => { started = r.ok; }, () => { started = false; });
  for (;;) {
    await wait(700);
    if (!await hasKey(a.key)) break;
    if (started === false) return { gone: false, error: 'Không mở được trình gỡ, hoặc bạn đã từ chối quyền Admin' };
    if (stop()) return { gone: false };
  }
  // App đã biến khỏi Windows, chờ trình gỡ dọn nốt file
  for (let i = 0, old = -1; i < 16 && a.dir && fs.existsSync(a.dir); i++) { await wait(500); let n = 0; try { n = fs.readdirSync(a.dir).length; } catch { /* vừa bị xoá */ } if (n === old && i > 4) break; old = n; }
  return { gone: true };
}
/** App nào đang chạy từ thư mục cài */
async function running(list) {
  const ds = list.map(a => a.dir).filter(Boolean); if (!ds.length) return [];
  const procs = await S.runPs('procs.ps1').catch(() => []);
  return [...new Set(procs.filter(p => ds.some(d => M.inside(p, d))).map(p => path.basename(p)))];
}
module.exports = { command, uninstall, running };
