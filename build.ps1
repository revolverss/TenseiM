# Сборка TenseiM.exe встроенным в Windows компилятором C#
$ErrorActionPreference = 'Stop'
$r = $PSScriptRoot
$out = "$r\app"
New-Item -ItemType Directory -Force $out | Out-Null

# Русские строки в коде заменяются на перевод по выбранному языку, готовый код лежит во временной папке
$cs = Join-Path $env:TEMP "tenseim-cs-$PID"; & "$r\lang\make.ps1" -Src "$r\src" -Cs $cs
# Если браузер открыт, старый файл переименовываем: новая версия включится после перезапуска
Get-ChildItem "$out\TenseiM.old*.exe" | Remove-Item -Force -ErrorAction SilentlyContinue
if (Test-Path "$out\TenseiM.exe") { Move-Item "$out\TenseiM.exe" "$out\TenseiM.old$(Get-Random).exe" }
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"; $md = "$env:WINDIR\System32\WinMetadata" # описания возможностей Windows: панель музыки
& "$fw\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 `
    "/out:$out\TenseiM.exe" "/win32icon:$r\src\icon.ico" "/win32manifest:$r\src\app.manifest" `
    "/r:$r\lib\Microsoft.Web.WebView2.Core.dll" "/r:$r\lib\Microsoft.Web.WebView2.WinForms.dll" `
    /r:System.Runtime.dll "/r:$fw\System.Runtime.InteropServices.WindowsRuntime.dll" "/r:$fw\System.Runtime.WindowsRuntime.dll" "/r:$md\Windows.Foundation.winmd" "/r:$md\Windows.Media.winmd" "/r:$md\Windows.Storage.winmd" `
    /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Security.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll (Get-ChildItem "$cs\*.cs" | ForEach-Object FullName)
$bad = $LASTEXITCODE; Remove-Item -LiteralPath $cs -Recurse -Force; if ($bad) { throw 'Ошибка сборки' }

foreach ($l in Get-ChildItem "$r\lib") { $d = "$out\$($l.Name)"; if (-not (Test-Path $d) -or (Get-FileHash $d).Hash -ne (Get-FileHash $l.FullName).Hash) { Copy-Item $l.FullName $d -Force } }
Get-ChildItem "$out\TenseiM.old*.exe" | Remove-Item -Force -ErrorAction SilentlyContinue
& "$r\shield\get.ps1"; & "$r\shield\make.ps1"; & "$r\tor\get.ps1"
if (Test-Path "$out\shield\ublock") { Remove-Item -LiteralPath "$out\shield\ublock" -Recurse -Force } # чтобы не остались файлы прежней версии
foreach ($d in 'ui', 'shield', 'tor') {
    New-Item -ItemType Directory -Force "$out\$d" | Out-Null
    Copy-Item "$r\$d\*" "$out\$d" -Recurse -Force -Exclude get.ps1
}
Remove-Item "$out\ui\all*.js", "$out\ui\all*.css" -ErrorAction SilentlyContinue # склеенные файлы прошлой сборки
& "$r\lang\make.ps1" -Ui "$out\ui" -Src "$r\src" -Cs $cs; Remove-Item -LiteralPath $cs -Recurse -Force
& "$r\pack.ps1" -Ui "$out\ui"
# В адреса скриптов и стилей добавляется версия, иначе после обновления браузер может взять старые из кэша
$v = [regex]::Match([IO.File]::ReadAllText("$r\src\TenseiM.cs"), "AssemblyVersion\(""([\d.]+)").Groups[1].Value
foreach ($page in Get-ChildItem "$out\ui\index*.html" | ForEach-Object FullName) {
    [IO.File]::WriteAllText($page, [regex]::Replace([IO.File]::ReadAllText($page), "(?<=(href|src)="")((?:\w+/)?[\w-]+\.(css|js))(?="")", ('$0?v=' + $v)))
}
"Готово: $out\TenseiM.exe"
