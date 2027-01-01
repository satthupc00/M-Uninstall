'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const T = require('../lib/track'), M = require('../lib/match'), store = require('../lib/store');
const inv = (o = {}) => ({ apps: [], soft: [], paths: [], run: [], svc: [], tasks: [], links: [], ...o }), CU = 'HKEY_CURRENT_USER\\Software';
const app = (id, name, pub, dir) => ({ id, key: id, name, pub, ver: '1', dir, dirSure: true });

test('so sánh chỉ giữ mục mới ngoài cùng', () => {
  const a = { files: new Set(['C:\\P', 'C:\\P\\x']), inv: inv({ soft: [{ root: CU, name: 'Old', subs: ['a'] }] }) };
  const b = { files: new Set(['C:\\P', 'C:\\P\\x', 'C:\\P\\x\\moi.dll', 'C:\\P\\App', 'C:\\P\\App\\s', 'C:\\P\\App\\s\\t.exe']), inv: inv({ soft: [{ root: CU, name: 'Old', subs: ['a', 'b'] }, { root: CU, name: 'Moi', subs: ['c'] }] }) };
  const d = T.diff(a, b); assert.deepEqual(d.files.sort(), ['C:\\P\\App', 'C:\\P\\x\\moi.dll']); assert.deepEqual(d.parts.sort(), [M.low(CU + '\\Moi'), M.low(CU + '\\Old\\b')].sort());
});
test('bản ghi bỏ đồ của app khác và thư mục hệ thống', () => {
  const me = app('1', 'Zed Tool', 'Zed', 'C:\\Program Files\\Zed Tool'), ot = app('2', 'Discord', 'Discord Inc.', 'C:\\Users\\u\\AppData\\Local\\Discord'), ch = app('3', 'Google Chrome', 'Google LLC', 'C:\\Program Files\\Google\\Chrome\\Application');
  const now = inv({ soft: [{ root: CU, name: 'QK Engine', subs: [] }, { root: CU, name: 'Discord', subs: [] }] });
  const r = M.trackedParts(me, [me, ot, ch], now, { files: ['C:\\Program Files\\QK Shared', 'C:\\Users\\u\\AppData\\Roaming\\QK Data', 'C:\\Users\\u\\AppData\\Roaming\\discord\\log.txt', 'C:\\Users\\u\\AppData\\Local\\Google\\x', 'C:\\Program Files\\Google', 'C:\\ProgramData', 'C:\\Windows\\x'], parts: [M.low(CU + '\\QK Engine'), M.low(CU + '\\Discord'), M.low(CU + '\\DaMat')] });
  assert.deepEqual(r.map(x => [x.path, !!x.sure]), [['C:\\Program Files\\QK Shared', true], ['C:\\Users\\u\\AppData\\Roaming\\QK Data', false], [CU + '\\QK Engine', false]]);
});
test('tên tài khoản trùng tên nhà phát hành thì vẫn ghi được', () => {
  const me = app('1', 'Zed Tool', 'Zed', ''), m = app('2', 'M View', 'Mondiro', 'C:\\x\\M View'), p = 'C:\\Users\\Mondiro\\AppData\\Roaming\\QK';
  assert.equal(M.trackedParts(me, [me, m], inv(), { files: [p, 'C:\\Users\\Mondiro\\AppData\\Roaming\\Mondiro\\x'], parts: [] }).map(x => x.path).join(), p);
});
test('chọn đúng app vừa cài', () => {
  const a = app('1', 'Cũ', '', ''), rt = app('2', 'Some Runtime', '', 'C:\\r'), z = app('3', 'Zed Tool 2.0', '', '');
  assert.equal(T.newApp([a], [a, rt, z], 'D:\\ZedTool-Setup.exe').id, '3'); assert.equal(T.newApp([a], [a], 'x.exe'), null); assert.equal(T.newApp([a], [{ ...a, ver: '2' }], 'x.exe').id, '1');
});
test('lưu, gộp, dọn bản ghi', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mu-')), t = store(d).track;
  t.save('k1', { files: ['a'], parts: [] }); t.save('k1', { files: ['a', 'b'], parts: ['p'] }); t.save('k2', { files: [], parts: [] });
  assert.deepEqual(t.get('k1').files, ['a', 'b']); assert.ok(t.used() > 0); t.sweep(['k1']); assert.ok(t.has('k1') && !t.has('k2')); t.wipe(); assert.equal(t.used(), 0); fs.rmSync(d, { recursive: true });
});
