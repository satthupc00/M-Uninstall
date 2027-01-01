'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const C = require('../lib/clean'), { command } = require('../lib/uninstall');
const LM = 'HKEY_LOCAL_MACHINE\\SOFTWARE', CU = 'HKEY_CURRENT_USER\\Software';

test('khoá registry được phép', () => {
  for (const k of [CU + '\\Foo', LM + '\\WOW6432Node\\Foo\\Bar', LM + '\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{X}', LM + '\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths\\a.exe']) assert.ok(C.safeKey(k), k);
});
test('khoá registry bị chặn', () => {
  for (const k of ['', 'HKEY_LOCAL_MACHINE', LM, CU, LM + '\\', LM + '\\WOW6432Node', LM + '\\Microsoft', LM + '\\Microsoft\\Windows', LM + '\\Microsoft\\Windows\\CurrentVersion\\Uninstall', LM + '\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\',
    LM + '\\Microsoft\\Windows\\CurrentVersion\\Run', LM + '\\Microsoft\\Office', LM + '\\Classes', CU + '\\Classes\\x', LM + '\\Policies\\x', 'HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet', 'HKEY_CLASSES_ROOT\\x', LM + '\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths']) assert.ok(!C.safeKey(k), k);
});
test('đường dẫn bị chặn', async () => {
  const e = process.env;
  for (const p of ['', 'C:\\', 'C:', 'C:\\Windows', 'C:\\Windows\\System32\\x', os.homedir(), path.dirname(os.homedir()), e.APPDATA, e.LOCALAPPDATA, e.ProgramFiles, e.ProgramData, path.join(os.homedir(), 'Documents'), path.join(os.homedir(), 'Desktop'),
    e.ProgramFiles + '\\x\\..\\..\\Windows', '\\\\srv\\share\\x', 'relative\\x', path.resolve(__dirname, '..'), path.dirname(process.execPath), e.ProgramFiles + '\\*']) assert.equal(await C.safeFile(p), false, p);
});
test('đường dẫn đi qua thư mục liên kết bị chặn, thư mục thường thì được', async () => {
  const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'mu-'))); fs.mkdirSync(d + '\\real\\sub', { recursive: true }); fs.symlinkSync(d + '\\real', d + '\\link', 'junction');
  assert.equal(await C.safeFile(d + '\\real\\sub'), true); assert.equal(await C.safeFile(d + '\\link\\sub'), false); assert.equal(await C.safeFile(d + '\\link'), false);
  fs.unlinkSync(d + '\\link'); fs.rmSync(d, { recursive: true });
});
test('lệnh gỡ', () => {
  assert.deepEqual(command('"C:\\A b\\un.exe" /S /D=1'), { file: 'C:\\A b\\un.exe', args: '/S /D=1' });
  assert.deepEqual(command('C:\\A b\\un.exe /u'), { file: 'C:\\A b\\un.exe', args: '/u' });
  assert.match(command('MsiExec.exe /I{AB}').args, /^\/X\{AB\}$/); assert.equal(command(''), null);
});
test('đọc thông tin Thùng rác', () => {
  const p = 'E:\\Thử\\a b', b = Buffer.alloc(28 + (p.length + 1) * 2); b.writeBigInt64LE(2n, 0); b.writeBigInt64LE((BigInt(Date.UTC(2027, 0, 1)) + 11644473600000n) * 10000n, 16); b.writeInt32LE(p.length + 1, 24); b.write(p, 28, 'utf16le');
  assert.deepEqual(C.parseBin(b), { path: p, at: Date.UTC(2027, 0, 1) });
});
