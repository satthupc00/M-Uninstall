# Runs one program through the Windows shell (so its own admin request works). Input: JSON {file,args,admin,wait} on stdin.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$j = (New-Object IO.StreamReader ([Console]::OpenStandardInput()), ([Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
$o = @{ FilePath = $j.file; PassThru = $true }
if ($j.args) { $o.ArgumentList = $j.args }
if ($j.admin) { $o.Verb = 'RunAs'; $o.WindowStyle = 'Hidden' }
try { $p = Start-Process @o } catch { '{"ok":false}'; exit }
if ($j.wait -and $p) { try { $p.WaitForExit() } catch { '{"ok":true,"unsure":true}'; exit } }
'{"ok":true}'
