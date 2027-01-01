# READ ONLY. Collects raw data about installed apps and prints one JSON object.
# Keep this file ASCII: Windows PowerShell 5.1 misreads UTF-8 without BOM.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
Add-Type -Namespace MU -Name Reg -MemberDefinition @'
[DllImport("advapi32.dll", CharSet=CharSet.Unicode)]
public static extern int RegQueryInfoKey(Microsoft.Win32.SafeHandles.SafeRegistryHandle h, IntPtr a, IntPtr b, IntPtr c, IntPtr d, IntPtr e, IntPtr f, IntPtr g, IntPtr i, IntPtr j, IntPtr k, out long t);
'@
function Get-Stamp($k) {
  $t = [long]0
  if ([MU.Reg]::RegQueryInfoKey($k.Handle, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [ref]$t) -eq 0 -and $t -gt 0) { return [DateTime]::FromFileTime($t).ToString('yyyy-MM-dd') }
  return ''
}
$H = [Microsoft.Win32.RegistryHive]; $V = [Microsoft.Win32.RegistryView]
$lm64 = [Microsoft.Win32.RegistryKey]::OpenBaseKey($H::LocalMachine, $V::Registry64)
$lm32 = [Microsoft.Win32.RegistryKey]::OpenBaseKey($H::LocalMachine, $V::Registry32)
$cu = [Microsoft.Win32.RegistryKey]::OpenBaseKey($H::CurrentUser, $V::Registry64)
$roots = @(
  @{ k = $lm64; n = 'HKEY_LOCAL_MACHINE\SOFTWARE' },
  @{ k = $lm32; n = 'HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node' },
  @{ k = $cu; n = 'HKEY_CURRENT_USER\Software' })

$apps = New-Object Collections.ArrayList; $soft = New-Object Collections.ArrayList
$run = New-Object Collections.ArrayList; $paths = New-Object Collections.ArrayList
$skip = 'Classes', 'Microsoft', 'Policies', 'WOW6432Node', 'Clients', 'RegisteredApplications', 'ODBC', 'Windows'
foreach ($r in $roots) {
  $base = 'SOFTWARE\Microsoft\Windows\CurrentVersion'
  $u = $r.k.OpenSubKey("$base\Uninstall")
  if ($u) {
    foreach ($n in $u.GetSubKeyNames()) {
      $k = $u.OpenSubKey($n); if (-not $k) { continue }
      $name = [string]$k.GetValue('DisplayName')
      if ($name) {
        [void]$apps.Add(@{ key = "$($r.n)\Microsoft\Windows\CurrentVersion\Uninstall\$n"; name = $name; pub = [string]$k.GetValue('Publisher'); ver = [string]$k.GetValue('DisplayVersion')
          kb = [string]$k.GetValue('EstimatedSize'); date = [string]$k.GetValue('InstallDate'); stamp = (Get-Stamp $k); loc = [string]$k.GetValue('InstallLocation')
          un = [string]$k.GetValue('UninstallString'); icon = [string]$k.GetValue('DisplayIcon'); sys = [string]$k.GetValue('SystemComponent'); parent = [string]$k.GetValue('ParentKeyName')
          rel = [string]$k.GetValue('ReleaseType'); msi = [string]$k.GetValue('WindowsInstaller') })
      }
      $k.Close()
    }
  }
  foreach ($rn in 'Run', 'RunOnce') {
    $k = $r.k.OpenSubKey("$base\$rn")
    if ($k) { foreach ($n in $k.GetValueNames()) { [void]$run.Add(@{ key = "$($r.n)\Microsoft\Windows\CurrentVersion\$rn"; name = $n; cmd = [string]$k.GetValue($n); raw = [string]$k.GetValue($n, '', 'DoNotExpandEnvironmentNames'); kind = [string]$k.GetValueKind($n) }) } }
  }
  $k = $r.k.OpenSubKey("$base\App Paths")
  if ($k) { foreach ($n in $k.GetSubKeyNames()) { $s = $k.OpenSubKey($n); if ($s) { [void]$paths.Add(@{ key = "$($r.n)\Microsoft\Windows\CurrentVersion\App Paths\$n"; cmd = [string]$s.GetValue('') }) } } }
  $k = $r.k.OpenSubKey('SOFTWARE')
  if ($k) {
    foreach ($n in $k.GetSubKeyNames()) {
      if ($skip -contains $n) { continue }
      $s = $k.OpenSubKey($n); if (-not $s) { continue }
      [void]$soft.Add(@{ root = $r.n; name = $n; subs = @($s.GetSubKeyNames() | Select-Object -First 300); vals = $s.ValueCount }); $s.Close()
    }
  }
}

$svc = New-Object Collections.ArrayList
$k = $lm64.OpenSubKey('SYSTEM\CurrentControlSet\Services')
if ($k) {
  foreach ($n in $k.GetSubKeyNames()) {
    $s = $k.OpenSubKey($n); if (-not $s) { continue }
    $i = [string]$s.GetValue('ImagePath'); $s.Close()
    if ($i -match '^"?(\\\?\?\\)?[a-zA-Z]:\\' -and $i -notmatch '^"?(\\\?\?\\)?[a-zA-Z]:\\Windows\\') { [void]$svc.Add(@{ name = $n; cmd = $i }) }
  }
}

$tasks = New-Object Collections.ArrayList
function Read-TaskFolder($f) {
  foreach ($t in $f.GetTasks(1)) { foreach ($a in $t.Definition.Actions) { if ($a.Type -eq 0) { [void]$tasks.Add(@{ name = $t.Path; cmd = [Environment]::ExpandEnvironmentVariables([string]$a.Path) }) } } }
  foreach ($d in $f.GetFolders(0)) { if ($d.Path -ne '\Microsoft') { Read-TaskFolder $d } }
}
$ts = New-Object -ComObject Schedule.Service
if ($ts) { $ts.Connect(); Read-TaskFolder $ts.GetFolder('\') }

$links = New-Object Collections.ArrayList
$sh = New-Object -ComObject WScript.Shell
foreach ($d in 'StartMenu', 'CommonStartMenu', 'DesktopDirectory', 'CommonDesktopDirectory') {
  $p = [Environment]::GetFolderPath($d); if (-not $p) { continue }
  foreach ($f in Get-ChildItem -LiteralPath $p -Filter *.lnk -Recurse -Force) { [void]$links.Add(@{ path = $f.FullName; cmd = [string]$sh.CreateShortcut($f.FullName).TargetPath }) }
}
@{ apps = $apps; soft = $soft; run = $run; paths = $paths; svc = $svc; tasks = $tasks; links = $links; docs = [Environment]::GetFolderPath('MyDocuments') } | ConvertTo-Json -Depth 5 -Compress
