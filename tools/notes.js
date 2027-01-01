'use strict';
// In mô tả GitHub Release từ release-notes.json
const w = require('../release-notes.json'), o = [`## M Uninstall v${w.version} · ${w.date.split('-').reverse().join('/')}`, ''];
for (const [k, t] of [['new', 'Mới'], ['improved', 'Cải thiện'], ['fixed', 'Sửa lỗi']]) if (w[k]?.length) o.push('### ' + t, ...w[k].map(x => '- ' + x), '');
o.push('### Cài đặt', `Tải file **M-Uninstall-Setup-${w.version}.exe** bên dưới và chạy. Nếu đã cài bản trước, bấm nút kiểm tra cập nhật trong app.`);
console.log(o.join('\n'));
