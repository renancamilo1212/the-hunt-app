# Android launcher icons from build/icon.png
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile((Resolve-Path "$PSScriptRoot\..\build\icon.png"))
$res = "$PSScriptRoot\android\app\src\main\res"
foreach ($d in @{mdpi=48;hdpi=72;xhdpi=96;xxhdpi=144;xxxhdpi=192}.GetEnumerator()) {
  $dir = "$res\mipmap-$($d.Key)"; $s = $d.Value
  $bmp = New-Object System.Drawing.Bitmap $s, $s; $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($src, 0, 0, $s, $s); $g.Dispose()
  foreach ($n in 'ic_launcher.png','ic_launcher_round.png') { $bmp.Save("$dir\$n", [System.Drawing.Imaging.ImageFormat]::Png) }
  Remove-Item "$dir\ic_launcher_foreground.png" -ErrorAction SilentlyContinue; $bmp.Dispose()
}
Remove-Item "$res\mipmap-anydpi-v26" -Recurse -ErrorAction SilentlyContinue  # adaptive icon XML would override the PNGs
$src.Dispose(); "icons done"
