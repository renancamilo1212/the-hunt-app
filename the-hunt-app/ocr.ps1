# Reads text from a screenshot with the Windows built-in OCR engine. Prints JSON lines with word boxes.
# Inputs come from environment variables so nothing is spliced into the script: HDM_IMG (path), HDM_SCALE (upscale factor).
$ErrorActionPreference = 'Stop'
$src = $env:HDM_IMG; $scale = [double]($env:HDM_SCALE); if (-not $scale) { $scale = 2 }
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
[void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
[void][Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]

# upscale: Tibia's 10 px pixel font is too small for the OCR engine at 1x
$img = [System.Drawing.Image]::FromFile($src)
$w = [int]($img.Width * $scale); $h = [int]($img.Height * $scale)
$big = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($big)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($img, 0, 0, $w, $h); $g.Dispose(); $img.Dispose()
$tmp = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), 'hdm-ocr-' + [guid]::NewGuid().ToString('N') + '.png')
$big.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png); $big.Dispose()
try {
  $file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($tmp)) ([Windows.Storage.StorageFile])
  $stream = Wait-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dec = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bmp = Wait-Op ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $en = New-Object Windows.Globalization.Language 'en-US'
  $eng = if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($en)) { [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($en) } else { [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  $res = Wait-Op ($eng.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
  $stream.Dispose()
  $lines = foreach ($l in $res.Lines) {
    $ws = foreach ($wd in $l.Words) { $r = $wd.BoundingRect; @{ t = $wd.Text; x = [int]($r.X / $scale); y = [int]($r.Y / $scale); w = [int]($r.Width / $scale); h = [int]($r.Height / $scale) } }
    @{ t = $l.Text; words = @($ws) }
  }
  @{ w = [int]($w / $scale); h = [int]($h / $scale); lines = @($lines) } | ConvertTo-Json -Depth 6 -Compress
} finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
