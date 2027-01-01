# Chi don dung cac muc "MU Test App" do fake.ps1 tao
param([switch]$Admin)
$ErrorActionPreference='SilentlyContinue'
if($Admin){ Remove-Item "$env:ProgramFiles\MU Test App" -Recurse -Force; Remove-Item 'HKLM:\SOFTWARE\MU Test App' -Recurse; Unregister-ScheduledTask 'MU Test App Updater' -Confirm:$false; sc.exe delete MUTestSvc; exit }
Remove-Item "$env:LOCALAPPDATA\Programs\MU Test App","$env:APPDATA\MU Test App","$env:APPDATA\Microsoft\Windows\Start Menu\Programs\MU Test App" -Recurse -Force
Remove-Item 'HKCU:\Software\MU Test App','HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\MUTestApp' -Recurse; Remove-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' 'MU Test App'
