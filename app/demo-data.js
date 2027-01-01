// Dữ liệu mẫu cho bản xem thử. Bản thật sẽ thay file này bằng danh sách đọc từ máy.
window.DEMO = (() => {
  const A = (name, pub, ver, mb, date, color, extra = {}) =>
    ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, pub, ver, mb, date, color, ...extra });
  const apps = [
    A('7-Zip', 'Igor Pavlov', '24.09', 6, '2026-03-11', '#5B6470'),
    A('Audacity', 'Muse Group', '3.7.1', 142, '2026-08-02', '#2D6BD8'),
    A('Blender', 'Blender Foundation', '5.0', 1180, '2026-11-20', '#E87D0D', { tracked: true }),
    A('Cocos Creator', 'Cocos', '2.1.3', 1460, '2025-06-14', '#2FA4C7'),
    A('Discord', 'Discord Inc.', '1.0.9210', 486, '2026-09-08', '#5865F2'),
    A('Epic Games Launcher', 'Epic Games', '1.3.128', 1020, '2026-05-30', '#4A4D55'),
    A('Git', 'The Git Development Community', '2.52.0', 338, '2026-10-01', '#DE4C36'),
    A('HandBrake', 'HandBrake Team', '1.9.0', 96, '2026-07-19', '#C2402F'),
    A('Krita', 'Krita Foundation', '5.2.9', 612, '2026-12-22', '#B2489E', { tracked: true }),
    A('Notepad++', 'Notepad++ Team', '8.8.2', 17, '2026-04-04', '#5E9E3A'),
    A('OBS Studio', 'OBS Project', '31.0', 412, '2026-10-17', '#454A57'),
    A('Old Screen Recorder Professional Trial Edition', 'SRP Soft', '4.2.0.1187', 228, '2024-02-09', '#8A5A2B', { broken: true }),
    A('PureRef', 'Idyllic Pixel', '2.0.3', 74, '2026-12-28', '#3C8D7B', { tracked: true }),
    A('Spine', 'Esoteric Software', '3.7.94', 205, '2025-06-14', '#E0452F'),
    A('Steam', 'Valve Corporation', '2.10.91', 890, '2026-01-25', '#2A567C'),
    A('Unity Hub', 'Unity Technologies', '3.12.0', 540, '2026-08-27', '#50545E'),
    A('VLC media player', 'VideoLAN', '3.0.21', 182, '2026-02-13', '#EE7F1B'),
    A('Adobe After Effects 2024', 'Adobe', '1.0.0', 20, '2026-01-01', '#3B5BA9'),
    A('Adobe Media Encoder 2020', 'Adobe', '2.1.3', 417, '2026-02-06', '#7A4FB5'),
    A('Adobe Photoshop 2024', 'Adobe', '3.2.6', 814, '2026-03-11', '#2F7F86'),
    A('Adobe Substance 3D Painter', 'Adobe', '4.3.9', 1211, '2026-04-16', '#A8642A'),
    A('Autodesk 3ds Max 2022', 'Autodesk', '5.4.2', 1608, '2026-05-21', '#4C6B3C'),
    A('Autodesk Maya 2022', 'Autodesk', '6.5.5', 2005, '2026-06-26', '#8C3F62'),
    A('Autodesk Advanced Material Library Base Resolution', 'Autodesk', '7.6.8', 2402, '2026-07-04', '#50545E'),
    A('Autodesk Material Library 2022', 'Autodesk', '8.0.1', 2799, '2026-08-09', '#3B5BA9'),
    A('Bandicam', 'Bandicam Company', '9.1.4', 296, '2026-09-14', '#7A4FB5'),
    A('Bifrost Extension 2.2.1.0', 'Autodesk', '1.2.7', 693, '2026-10-19', '#2F7F86'),
    A('CPUID CPU-Z', 'CPUID', '2.3.0', 1090, '2026-01-24', '#A8642A'),
    A('CPUID HWMonitor', 'CPUID', '3.4.3', 1487, '2026-02-02', '#4C6B3C'),
    A('Eclipse Temurin JDK 17', 'Eclipse Adoptium', '4.5.6', 1884, '2026-03-07', '#8C3F62'),
    A('EmberGen', 'JangaFX', '5.6.9', 2281, '2026-12-19', '#50545E'),
    A('Everything', 'voidtools', '6.0.2', 2678, '2026-05-17', '#3B5BA9'),
    A('Figma', 'Figma Inc', '7.1.5', 175, '2026-06-22', '#7A4FB5'),
    A('FileZilla', 'Tim Kosse', '8.2.8', 572, '2026-07-27', '#2F7F86'),
    A('GitHub CLI', 'GitHub', '9.3.1', 969, '2026-12-27', '#A8642A'),
    A('GitHub Desktop', 'GitHub', '1.4.4', 1366, '2026-09-10', '#4C6B3C'),
    A('Google Chrome', 'Google', '2.5.7', 1763, '2026-10-15', '#8C3F62'),
    A('Google Drive', 'Google', '3.6.0', 2160, '2026-01-20', '#50545E'),
    A('Houdini 20.5', 'SideFX', '4.0.3', 2557, '2026-02-25', '#3B5BA9'),
    A('ImgBurn', 'LIGHTNING UK', '5.1.6', 54, '2026-03-03', '#7A4FB5'),
    A('Inkscape', 'Inkscape Project', '6.2.9', 451, '2026-04-08', '#2F7F86'),
    A('LiquiGen', 'JangaFX', '7.3.2', 848, '2026-05-13', '#A8642A'),
    A('Marmoset Toolbag', 'Marmoset', '8.4.5', 1245, '2026-06-18', '#4C6B3C'),
    A('Node.js', 'OpenJS Foundation', '9.5.8', 1642, '2026-12-30', '#8C3F62'),
    A('NVIDIA App', 'NVIDIA', '1.6.1', 2039, '2026-08-01', '#50545E'),
    A('Paint.NET', 'dotPDN', '2.0.4', 2436, '2026-09-06', '#3B5BA9'),
    A('PowerToys', 'Microsoft', '3.1.7', 2833, '2026-10-11', '#7A4FB5'),
    A('Python 3.13', 'Python Software Foundation', '4.2.0', 330, '2026-01-16', '#2F7F86'),
    A('qBittorrent', 'qBittorrent Project', '5.3.3', 727, '2026-02-21', '#A8642A'),
    A('Rainmeter', 'Rainmeter', '6.4.6', 1124, '2026-03-26', '#4C6B3C'),
    A('ShareX', 'ShareX Team', '7.5.9', 1521, '2026-12-11', '#8C3F62'),
    A('Telegram Desktop', 'Telegram', '8.6.2', 1918, '2026-05-09', '#50545E'),
    A('TreeSize Free', 'JAM Software', '9.0.5', 2315, '2026-06-14', '#3B5BA9'),
    A('Visual Studio Code', 'Microsoft', '1.1.8', 2712, '2026-07-19', '#7A4FB5'),
    A('Wacom Tablet', 'Wacom', '2.2.1', 209, '2026-08-24', '#2F7F86'),
    A('ZBrush', 'Maxon', '3.3.4', 606, '2026-09-02', '#A8642A'),
    A('Zalo', 'VNG Corp.', '25.12.1', 655, '2026-12-15', '#1877E0'),
  ];
  // Rác còn sót sau khi trình gỡ của app chạy xong. sure=false: nghi ngờ, không tick sẵn.
  const leftovers = a => {
    const n = a.name, w = a.pub.replace(/[.,]/g, ''), p = w.split(' ')[0] === n ? w : w.split(' ')[0];
    const g = [
      { key: 'file', label: 'File và thư mục', icon: 'i-folder', items: [
        [`C:\\Users\\Mondiro\\AppData\\Roaming\\${n}`, a.mb * .12, true],
        [`C:\\Users\\Mondiro\\AppData\\Local\\${n}\\Cache`, a.mb * .21, true],
        [`C:\\ProgramData\\${n}`, a.mb * .03, true],
        [`C:\\Users\\Mondiro\\Documents\\${n}`, a.mb * .05, false]] },
      { key: 'reg', label: 'Registry', icon: 'i-reg', items: [
        [`HKEY_CURRENT_USER\\Software\\${n}`, 0, true],
        [`HKEY_LOCAL_MACHINE\\SOFTWARE\\${p}\\${n}`, 0, true],
        [`HKEY_CURRENT_USER\\Software\\${p}`, 0, false]] },
      { key: 'run', label: 'Chạy ngầm và khởi động cùng Windows', icon: 'i-bolt', items: [
        [`Tác vụ hẹn giờ: ${n} Updater`, 0, true],
        [`Khởi động cùng Windows: ${n}`, 0, true]] },
      { key: 'link', label: 'Shortcut', icon: 'i-link', items: [
        [`Start Menu\\Programs\\${n}.lnk`, 0, true]] },
    ];
    return g.map(x => ({ ...x, items: x.items.map(([path, mb, sure]) => ({ path, mb, sure, on: sure })) }));
  };
  const history = [
    { name: 'Driver Booster', date: '2026-12-30', mb: 318, n: 42 },
    { name: 'WinRAR', date: '2026-12-18', mb: 12, n: 9 },
  ];
  return { apps, leftovers, history };
})();
