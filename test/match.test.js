'use strict';
const test = require('node:test'), assert = require('node:assert');
const M = require('../lib/match');
const PF = 'C:\\Program Files', RO = 'C:\\Users\\T\\AppData\\Roaming', DOC = 'C:\\Users\\T\\Documents';
const mk = (id, name, pub, loc, x = {}) => { const a = { id, key: 'HKLM\\U\\' + id, name, pub, loc, un: '', icon: '', ...x }; const d = M.installDir(a); return { ...a, dir: d.dir, dirSure: d.sure }; };
const inv = x => ({ soft: [], run: [], paths: [], svc: [], tasks: [], links: [], ...x });
const get = (r, g, p) => r[g].find(x => M.low(x.path) === M.low(p));

test('làm sạch tên', () => {
  assert.equal(M.cleanName('Blender version 5.0 (x64)'), 'Blender');
  assert.equal(M.cleanName('CPUID CPU-Z 2.09'), 'CPUID CPU-Z');
  assert.equal(M.cleanName('Autodesk Maya 2022'), 'Autodesk Maya 2022');
});
test('tách exe', () => {
  assert.equal(M.exeOf('"C:\\A b\\u.exe" /S'), 'C:\\A b\\u.exe');
  assert.equal(M.exeOf('C:\\A b\\u.exe /S'), 'C:\\A b\\u.exe');
  assert.equal(M.exeOf('MsiExec.exe /X{1}'), 'MsiExec.exe');
});
test('không bao giờ nhận thư mục hệ thống', () => {
  for (const d of ['C:\\', 'D:', '', 'C:\\Windows', 'C:\\Windows\\System32', PF, 'C:\\Program Files (x86)\\', 'C:\\ProgramData', 'C:\\Users\\T', 'C:\\Users\\T\\AppData\\Local', DOC, 'C:\\Users\\T\\Desktop', PF + '\\Common Files', '\\\\nas\\x', 'D:\\Steam\\steamapps\\common'])
    assert.ok(M.badDir(d), d);
  assert.equal(mk('a', 'X', '', PF).dir, '');
});
test('thư mục trùng tên là chắc chắn, trong Documents là nghi ngờ', () => {
  const a = mk('a', 'Blender', 'Blender Foundation', PF + '\\Blender');
  const r = M.findParts(a, [a], inv(), [{ root: RO, name: 'Blender' }, { root: DOC, kind: 'docs', name: 'Blender' }, { root: RO, name: 'Blend' }]);
  assert.equal(get(r, 'file', RO + '\\Blender').sure, true);
  assert.equal(get(r, 'file', DOC + '\\Blender').sure, false);
  assert.equal(get(r, 'file', RO + '\\Blend'), undefined);
});
test('không lấy thư mục nhà phát hành khi còn app khác', () => {
  const c = mk('c', 'Google Chrome', 'Google LLC', PF + '\\Google\\Chrome\\Application'), d = mk('d', 'Google Drive', 'Google LLC', PF + '\\Google\\Drive File Stream');
  const r = M.findParts(c, [c, d], inv({ soft: [{ root: 'HKCU', name: 'Google', subs: ['Chrome', 'DriveFS'], vals: 0 }] }), [{ root: PF, name: 'Google', subs: ['Chrome', 'Drive File Stream'] }]);
  assert.equal(get(r, 'file', PF + '\\Google'), undefined);
  assert.ok(get(r, 'file', PF + '\\Google\\Chrome').sure);
  assert.equal(get(r, 'file', PF + '\\Google\\Drive File Stream'), undefined);
  assert.equal(get(r, 'reg', 'HKCU\\Google'), undefined);
  assert.ok(get(r, 'reg', 'HKCU\\Google\\Chrome').sure);
});
test('thư mục chứa app khác thì không đưa vào danh sách', () => {
  const s = mk('s', 'Steam', 'Valve', 'D:\\Games\\Steam'), g = mk('g', 'Game X', 'Dev', 'D:\\Games\\Steam\\steamapps\\common\\Game X');
  assert.equal(M.findParts(s, [s, g], inv(), [{ root: 'D:\\Games', name: 'Steam' }]).file.length, 0);
  const r = M.findParts(g, [s, g], inv({ links: [{ path: 'C:\\s.lnk', cmd: 'D:\\Games\\Steam\\steam.exe' }] }), []);
  assert.equal(r.link.length, 0); assert.equal(get(r, 'file', g.dir).sure, true);
});
test('game Steam không có thư mục cài thì không nhận nhầm Steam', () => {
  const g = mk('g', 'Game X', 'Dev', '', { un: '"D:\\Steam\\steam.exe" steam://uninstall/1' });
  assert.equal(g.dir, '');
});
test('hai bản cùng app: phần dùng chung chỉ nghi ngờ hoặc bỏ', () => {
  const u = v => mk(v, 'Unity ' + v, 'Unity Technologies', `${PF}\\Unity\\Hub\\Editor\\${v}\\Editor`), a = u('6000.0.48f1'), b = u('6000.0.59f2');
  const r = M.findParts(a, [a, b], inv(), [{ root: PF, name: 'Unity', subs: ['Hub'] }, { root: RO, name: 'Unity', subs: ['Editor'] }]);
  assert.ok(!r.file.some(x => x.path === PF + '\\Unity'));
  assert.ok(r.file.filter(x => x.path.startsWith(RO)).every(x => !x.sure));
});
test('thư mục plugin dùng chung không phải chắc chắn', () => {
  const a = mk('a', 'Retopology Tools', 'Autodesk, Inc.', 'C:\\ProgramData\\Autodesk\\ApplicationPlugins');
  assert.ok(M.findParts(a, [a], inv(), []).file.every(x => !x.sure));
});
test('icon nằm trong Steam không biến thư mục Steam thành của game', () => {
  const g = mk('g', 'FINAL GAME', 'SE', '', { icon: 'C:\\Program Files (x86)\\Steam\\steam\\games\\x.ico' });
  assert.equal(M.dropBorrowed([g])[0].dir, '');
});
test('thư mục cài chứa app khác không khai báo chỗ cài', () => {
  const l = mk('l', 'Epic Games Launcher', 'Epic Games, Inc.', PF + '\\Epic Games'), e = mk('e', 'Epic Online Services', 'Epic Games, Inc.', '');
  const r = M.findParts(l, [l, e], inv({ svc: [{ name: 'EOS', cmd: PF + '\\Epic Games\\Epic Online Services\\s.exe' }] }), [{ root: PF, name: 'Epic Games', subs: ['Launcher', 'Epic Online Services'] }]);
  assert.ok(!r.file.some(x => x.path === PF + '\\Epic Games')); assert.equal(r.run.length, 0);
});
test('dịch vụ, tác vụ, shortcut theo thư mục cài', () => {
  const a = mk('a', 'Foo Tool', 'Foo', PF + '\\Foo Tool');
  const r = M.findParts(a, [a], inv({ svc: [{ name: 'FooSvc', cmd: '"C:\\Program Files\\Foo Tool\\svc.exe" -k' }, { name: 'Z', cmd: 'C:\\Program Files\\Foo Tool 2\\z.exe' }], tasks: [{ name: '\\Foo', cmd: PF + '\\Foo Tool\\u.exe' }], run: [{ key: 'k', name: 'Foo', cmd: '"' + PF + '\\Foo Tool\\f.exe"' }] }), []);
  assert.equal(r.run.length, 3); assert.ok(r.run.every(x => x.sure));
});
test('tên quá chung không được dùng để dò', () => {
  const a = mk('a', 'Launcher', 'Games', '');
  assert.equal(M.findParts(a, [a], inv(), [{ root: RO, name: 'Launcher' }, { root: RO, name: 'Games', subs: ['x'] }]).file.length, 0);
});
test('ngày cài', () => {
  assert.equal(M.dateOf({ date: '20261227' }), '2026-12-27');
  assert.equal(M.dateOf({ date: '12/27/2026', stamp: '2026-12-28' }), '2026-12-28');
});
