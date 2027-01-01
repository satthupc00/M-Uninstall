# Tao app gia "MU Test App". -Admin: phan nam trong Program Files va HKLM
param([switch]$Admin)
$un='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MUTestApp'
if($Admin){
 $d="$env:ProgramFiles\MU Test App"; md $d -Force|Out-Null; 'x'*5000|Set-Content "$d\data.bin"
 New-Item 'HKLM:\SOFTWARE\MU Test App' -Force|Out-Null; Set-ItemProperty 'HKLM:\SOFTWARE\MU Test App' v 'may'
 $a=New-ScheduledTaskAction -Execute "$env:LOCALAPPDATA\Programs\MU Test App\app.exe"; Register-ScheduledTask 'MU Test App Updater' -Action $a -Force|Out-Null
 New-Service 'MUTestSvc' -BinaryPathName "`"$env:LOCALAPPDATA\Programs\MU Test App\app.exe`" -svc" -StartupType Manual|Out-Null
 exit }
$d="$env:LOCALAPPDATA\Programs\MU Test App"; md $d -Force|Out-Null
Copy-Item "$env:SystemRoot\System32\where.exe" "$d\app.exe"
# trinh go gia: chi xoa muc Uninstall va app.exe, co y de sot phan con lai
"@echo off`r`nping -n 3 127.0.0.1 >nul`r`ndel `"%~dp0app.exe`"`r`nreg delete HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\MUTestApp /f"|Set-Content "$d\uninstall.cmd" -Encoding ascii
md "$env:APPDATA\MU Test App\sub" -Force|Out-Null; 'cai dat'|Set-Content "$env:APPDATA\MU Test App\sub\set.txt"
New-Item $un -Force|Out-Null; Set-ItemProperty $un DisplayName 'MU Test App'; Set-ItemProperty $un DisplayVersion '1.0'; Set-ItemProperty $un Publisher 'MU Test Pub'; Set-ItemProperty $un InstallLocation $d; Set-ItemProperty $un UninstallString "`"$d\uninstall.cmd`""
New-Item 'HKCU:\Software\MU Test App\Sub' -Force|Out-Null; Set-ItemProperty 'HKCU:\Software\MU Test App\Sub' v 'nguoi dung'
Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' 'MU Test App' "`"$d\app.exe`" -tray"
$l="$env:APPDATA\Microsoft\Windows\Start Menu\Programs\MU Test App"; md $l -Force|Out-Null
$s=(New-Object -ComObject WScript.Shell).CreateShortcut("$l\MU Test App.lnk"); $s.TargetPath="$d\app.exe"; $s.Save()
