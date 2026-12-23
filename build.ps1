# Сборка TenseiM.exe встроенным в Windows компилятором C#
$ErrorActionPreference = 'Stop'
$r = $PSScriptRoot
$out = "$r\app"
New-Item -ItemType Directory -Force $out | Out-Null

# Иконка: кольцо с градиентом
Add-Type -AssemblyName System.Drawing
$pngs = foreach ($s in 16, 24, 32, 48, 64, 128, 256) {
    $b = New-Object Drawing.Bitmap $s, $s
    $g = [Drawing.Graphics]::FromImage($b); $g.SmoothingMode = 'AntiAlias'
    $w = [single]($s * 0.17); $p = [single]($s * 0.13)
    $rect = New-Object Drawing.RectangleF 0, 0, $s, $s
    $br = New-Object Drawing.Drawing2D.LinearGradientBrush $rect, ([Drawing.Color]::Black), ([Drawing.Color]::Black), 45
    $cb = New-Object Drawing.Drawing2D.ColorBlend 3
    $cb.Colors = [Drawing.Color[]]@([Drawing.ColorTranslator]::FromHtml('#ffb35c'), [Drawing.ColorTranslator]::FromHtml('#ff4f6d'), [Drawing.ColorTranslator]::FromHtml('#7a2cff'))
    $cb.Positions = [single[]]@(0, 0.5, 1); $br.InterpolationColors = $cb
    $pen = New-Object Drawing.Pen $br, $w; $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
    $g.DrawArc($pen, $p, $p, [single]($s - 2 * $p), [single]($s - 2 * $p), -50, 300)
    $g.Dispose(); $m = New-Object IO.MemoryStream; $b.Save($m, 'Png'); $b.Dispose()
    , @($s, $m.ToArray())
}
$ico = New-Object IO.MemoryStream; $bw = New-Object IO.BinaryWriter $ico
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$pngs.Count)
$off = 6 + 16 * $pngs.Count
foreach ($x in $pngs) {
    $d = [byte]($x[0] % 256); $bw.Write($d); $bw.Write($d); $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]32)
    $bw.Write([uint32]$x[1].Length); $bw.Write([uint32]$off); $off += $x[1].Length
}
foreach ($x in $pngs) { $bw.Write([byte[]]$x[1]) }
[IO.File]::WriteAllBytes("$r\src\icon.ico", $ico.ToArray())

# Если браузер открыт, старый файл переименовываем: новая версия включится после перезапуска
Get-ChildItem "$out\TenseiM.old*.exe" | Remove-Item -Force -ErrorAction SilentlyContinue
if (Test-Path "$out\TenseiM.exe") { Move-Item "$out\TenseiM.exe" "$out\TenseiM.old$(Get-Random).exe" }
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 `
    "/out:$out\TenseiM.exe" "/win32icon:$r\src\icon.ico" "/win32manifest:$r\src\app.manifest" `
    "/r:$r\lib\Microsoft.Web.WebView2.Core.dll" "/r:$r\lib\Microsoft.Web.WebView2.WinForms.dll" `
    /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Security.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "$r\src\TenseiM.cs" "$r\src\Extras.cs" "$r\src\Plus.cs" "$r\src\Marks.cs" "$r\src\Vpn.cs" "$r\src\Safe.cs" "$r\src\Crx.cs" "$r\src\Ext.cs" "$r\src\People.cs" "$r\src\Sync.cs" "$r\src\Mail.cs"
if ($LASTEXITCODE) { throw 'Ошибка сборки' }

foreach ($l in Get-ChildItem "$r\lib") { $d = "$out\$($l.Name)"; if (-not (Test-Path $d) -or (Get-FileHash $d).Hash -ne (Get-FileHash $l.FullName).Hash) { Copy-Item $l.FullName $d -Force } }
Get-ChildItem "$out\TenseiM.old*.exe" | Remove-Item -Force -ErrorAction SilentlyContinue
& "$r\shield\get.ps1"; & "$r\shield\make.ps1"; & "$r\tor\get.ps1"
if (Test-Path "$out\shield\ublock") { Remove-Item -LiteralPath "$out\shield\ublock" -Recurse -Force } # чтобы не остались файлы прежней версии
foreach ($d in 'ui', 'shield', 'tor') {
    New-Item -ItemType Directory -Force "$out\$d" | Out-Null
    Copy-Item "$r\$d\*" "$out\$d" -Recurse -Force -Exclude get.ps1
}
# В адреса скриптов и стилей добавляется версия, иначе после обновления браузер может взять старые из кэша
$v = [regex]::Match([IO.File]::ReadAllText("$r\src\TenseiM.cs"), "AssemblyVersion\(""([\d.]+)").Groups[1].Value; $page = "$out\ui\index.html"
[IO.File]::WriteAllText($page, [regex]::Replace([IO.File]::ReadAllText($page), "(?<=(href|src)="")([\w-]+\.(css|js))(?="")", ('$0?v=' + $v)))
"Готово: $out\TenseiM.exe"
