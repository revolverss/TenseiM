# Собирает установщик из готового архива выпуска: .\setup\build.ps1 -Zip путь\TenseiM.zip -Out папка [-Test]
param([Parameter(Mandatory)][string]$Zip, [Parameter(Mandatory)][string]$Out, [switch]$Test)
$ErrorActionPreference = 'Stop'
$s = $PSScriptRoot; $r = Split-Path $s
$Zip = (Resolve-Path $Zip).Path
New-Item -ItemType Directory -Force $Out | Out-Null; $Out = (Resolve-Path $Out).Path
$tmp = Join-Path $env:TEMP "tenseim-setup-$PID"; New-Item -ItemType Directory -Force $tmp | Out-Null
try {
    # Картинки тем: JPEG, чтобы они открывались и там, где Windows не знает WebP
    Add-Type -AssemblyName PresentationCore, WindowsBase
    $res = @(); $gone = @()
    foreach ($id in 'moon', 'forest', 'lake', 'sunset', 'autumn', 'lighthouse', 'city', 'synth') {
        $src = [Windows.Media.Imaging.BitmapDecoder]::Create([Uri]"$r\ui\walls\$id.webp", 'None', 'OnLoad').Frames[0]
        foreach ($v in @('', 1440, 86), @('-t', 200, 88)) {
            $k = $v[1] / $src.PixelWidth
            $small = New-Object Windows.Media.Imaging.TransformedBitmap $src, (New-Object Windows.Media.ScaleTransform $k, $k)
            $e = New-Object Windows.Media.Imaging.JpegBitmapEncoder; $e.QualityLevel = $v[2]
            $e.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($small))
            $f = [IO.File]::Create("$tmp\$id$($v[0]).jpg"); $e.Save($f); $f.Close()
            $x = "/resource:$tmp\$id$($v[0]).jpg,$id$($v[0]).jpg"; $res += $x; if ($id -eq 'moon' -and !$v[0]) { $gone += $x }
        }
    }
    # Номер версии берём из самого браузера
    $ver = [regex]::Match([IO.File]::ReadAllText("$r\src\TenseiM.cs"), 'AssemblyVersion\("([\d.]+)"\)').Groups[1].Value
    if (!$ver) { throw 'Не нашёл номер версии' }
    $fx = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"; $w = "$fx\WPF"
    New-Item -ItemType Directory "$tmp\src" | Out-Null; Copy-Item "$s\*.cs", "$r\src\Lang.cs" "$tmp\src"; & "$r\lang\make.ps1" -Src "$tmp\src" -Cs "$tmp\cs"
    function Build($name, $title, $extra) {
        [IO.File]::WriteAllText("$tmp\ver.cs", "using System.Reflection; [assembly: AssemblyVersion(`"$ver`")] [assembly: AssemblyTitle(`"$title`")] [assembly: AssemblyProduct(`"TenseiM`")] [assembly: AssemblyCompany(`"AETHRON`")]", (New-Object Text.UTF8Encoding $false))
        $kind = if ($Test) { 'exe' } else { 'winexe' }; $def = if ($Test) { '/define:TEST' } else { '/define:SHIP' }
        & "$fx\csc.exe" /nologo "/target:$kind" $def /platform:x64 /optimize+ /codepage:65001 /utf8output /nowarn:0164 "/out:$name" "/win32icon:$r\src\icon.ico" "/win32manifest:$s\setup.manifest" `
            "/r:$w\WindowsBase.dll" "/r:$w\PresentationCore.dll" "/r:$w\PresentationFramework.dll" "/r:$fx\System.Xaml.dll" /r:System.Windows.Forms.dll /r:Microsoft.CSharp.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll `
            $extra (Get-ChildItem "$tmp\cs\*.cs" | ForEach-Object FullName) "$tmp\ver.cs"
        if ($LASTEXITCODE) { throw "Ошибка сборки $name" }
    }
    Build "$tmp\Uninstall.exe" 'Удаление TenseiM' (@('/define:GONE') + $gone)
    Build "$Out\TenseiM-Setup.exe" 'Установка TenseiM' ($res + "/resource:$Zip,app.zip" + "/resource:$tmp\Uninstall.exe,gone.exe")
    "Готово: $Out\TenseiM-Setup.exe ($ver)"
}
finally { Remove-Item -LiteralPath $tmp -Recurse -Force }