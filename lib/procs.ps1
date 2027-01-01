# READ ONLY. Lists full paths of running programs as a JSON array.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
ConvertTo-Json -InputObject @(Get-Process | ForEach-Object { $_.Path } | Where-Object { $_ } | Sort-Object -Unique | ForEach-Object { [string]$_ }) -Compress
