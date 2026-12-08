# Status-bar notification icon: white Diremaw silhouette (Android tints it), from build/icon.png
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path "$PSScriptRoot\..\build\icon.png"))
foreach ($d in @{mdpi=24;hdpi=36;xhdpi=48;xxhdpi=72;xxxhdpi=96}.GetEnumerator()) {
  $s = $d.Value; $bmp = New-Object System.Drawing.Bitmap $s, $s; $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($src, 0, 0, $s, $s); $g.Dispose()
  for ($y = 0; $y -lt $s; $y++) { for ($x = 0; $x -lt $s; $x++) { $a = $bmp.GetPixel($x, $y).A; $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($(if ($a -gt 60) { 255 } else { 0 }), 255, 255, 255)) } }
  $dir = "$PSScriptRoot\android\app\src\main\res\drawable-$($d.Key)"; New-Item -ItemType Directory -Force $dir | Out-Null
  $bmp.Save("$dir\ic_stat_hdm.png", [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
}
$src.Dispose(); "status icons done"
