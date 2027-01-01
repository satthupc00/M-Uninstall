# READ ONLY. Input on stdin: one "index|path" per line. Output: JSON array of base64 PNG (or null), same order.
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing
Add-Type -Namespace MU -Name Ico -MemberDefinition @'
[DllImport("user32.dll", CharSet=CharSet.Unicode)]
public static extern uint PrivateExtractIcons(string f, int i, int cx, int cy, IntPtr[] h, uint[] id, uint n, uint flags);
[DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
'@
$in = New-Object IO.StreamReader ([Console]::OpenStandardInput()), ([Text.Encoding]::UTF8)
$out = New-Object Collections.ArrayList
while ($null -ne ($line = $in.ReadLine())) {
  $i, $p = $line -split '\|', 2; $h = New-Object IntPtr[] 1; $id = New-Object uint32[] 1; $r = $null
  if ([MU.Ico]::PrivateExtractIcons($p, [int]$i, 48, 48, $h, $id, 1, 0) -gt 0 -and $h[0] -ne [IntPtr]::Zero) {
    $b = [Drawing.Icon]::FromHandle($h[0]).ToBitmap(); $m = New-Object IO.MemoryStream
    $b.Save($m, [Drawing.Imaging.ImageFormat]::Png); $r = [Convert]::ToBase64String($m.ToArray()); $b.Dispose(); [void][MU.Ico]::DestroyIcon($h[0])
  }
  [void]$out.Add($r)
}
ConvertTo-Json -InputObject $out -Compress
