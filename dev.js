'use strict';
// Chỉ dùng ở bản DEV (chạy từ code), không đóng gói vào bản cài. Còn thay đổi chưa đưa lên GitHub thì
// báo trên tên cửa sổ, chặn tắt máy Windows và hỏi lại khi đóng cửa sổ.
const { dialog } = require('electron');
const { execFile, execFileSync } = require('child_process');

const BASE = 'M Uninstall DEV', WARN = 'Còn thay đổi chưa đưa lên GitHub';
const CMDS = [['status', '--porcelain'], ['log', '--branches', '--not', '--remotes', '--oneline']];
const opt = timeout => ({ cwd: __dirname, timeout, windowsHide: true, encoding: 'utf8' });
const lines = s => s.trim() ? s.trim().split('\n').length : 0;
const args = c => ['--no-optional-locks', ...c];

/** { files, commits } chưa lên GitHub, hoặc null nếu không hỏi được git */
function pendingSync() { try { const [files, commits] = CMDS.map(c => lines(execFileSync('git', args(c), opt(2000)))); return { files, commits }; } catch { return null; } }
const pending = () => Promise.all(CMDS.map(c => new Promise((ok, no) => execFile('git', args(c), opt(8000), (e, o) => e ? no(e) : ok(lines(o)))))).then(([files, commits]) => ({ files, commits }), () => null);
const dirty = p => !!p && p.files + p.commits > 0;
const why = p => [p.files && `${p.files} file đã sửa`, p.commits && `${p.commits} lần lưu chưa đẩy lên`].filter(Boolean).join(', ');

function attach(win) {
  let last = null, sure = false;
  const title = () => { if (!win.isDestroyed()) win.setTitle(dirty(last) ? `${BASE} – ${WARN}` : BASE); };
  const look = () => pending().then(p => { last = p; title(); });
  look(); const t = setInterval(look, 30000); win.on('focus', look); win.on('closed', () => clearInterval(t));
  win.on('page-title-updated', e => e.preventDefault());   // Windows hiện tên cửa sổ này khi app chặn tắt máy
  win.webContents.on('did-finish-load', () => {
    title();
    win.webContents.executeJavaScript(`(()=>{const s=document.createElement('span');s.textContent='DEV';s.title='Bản đang phát triển, chạy thẳng từ code';s.style.cssText='font-size:10.5px;line-height:1.5;font-weight:800;color:#F2B84B;background:#f2b84b24;padding:1px 7px;border-radius:20px';document.querySelector('.brand-name').append(s)})()`).catch(() => {});
  });
  // Windows chỉ chờ khoảng 5 giây, git chậm quá thì dùng kết quả lần xem gần nhất
  win.on('query-session-end', e => { last = pendingSync() || last; title(); if (dirty(last)) { e.preventDefault(); win.show(); win.flashFrame(true); } });
  win.on('close', e => {
    if (sure || e.defaultPrevented) return;
    const p = pendingSync(); if (!dirty(p)) return;
    const r = dialog.showMessageBoxSync(win, { type: 'warning', title: BASE, message: WARN, detail: `${why(p)}.\nNhắn Claude "đưa lên GitHub" trước khi tắt máy hoặc đổi máy.`, buttons: ['Quay lại', 'Vẫn đóng'], defaultId: 0, cancelId: 0, noLink: true });
    if (r === 0) e.preventDefault(); else sure = true;
  });
  return { quit() { sure = true; win.close(); } };
}
module.exports = { attach, pendingSync, dirty };
