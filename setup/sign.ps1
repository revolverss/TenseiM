# Подписывает архив выпуска: .\setup\sign.ps1 -Zip путь\TenseiM.zip -Key путь\tenseim-update.key
# Рядом с архивом появится TenseiM.zip.sig, его выкладывают в тот же выпуск. Без него браузер обновление не примет.
param([Parameter(Mandatory)][string]$Zip, [Parameter(Mandatory)][string]$Key)
$ErrorActionPreference = 'Stop'; $r = Split-Path $PSScriptRoot
$Zip = (Resolve-Path $Zip).Path; $tmp = Join-Path $env:TEMP "tenseim-sign-$PID.exe"
Add-Type -AssemblyName System.IO.Compression.FileSystem
# Номер берём из самого архива, чтобы не подписать одну версию под видом другой
$a = [IO.Compression.ZipFile]::OpenRead($Zip)
try { $e = $a.GetEntry('TenseiM/TenseiM.exe'); if (!$e) { throw 'В архиве нет TenseiM.exe' }; [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $tmp, $true); $ver = [Reflection.AssemblyName]::GetAssemblyName($tmp).Version.ToString(3) } finally { $a.Dispose(); if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp } }
$sha = (Get-FileHash $Zip -Algorithm SHA256).Hash.ToLowerInvariant(); $size = (Get-Item $Zip).Length
$text = [Text.Encoding]::UTF8.GetBytes("TenseiM update`n$ver`n$sha`n$size")
$rsa = New-Object Security.Cryptography.RSACryptoServiceProvider; $rsa.PersistKeyInCsp = $false
try {
    $rsa.FromXmlString([IO.File]::ReadAllText($Key)); if ($rsa.PublicOnly) { throw 'Это открытая часть ключа, нужен файл .key' }
    $pub = [regex]::Match([IO.File]::ReadAllText("$r\src\Extras.cs"), 'const string Pub = "([^"]+)"').Groups[1].Value
    if ([Convert]::ToBase64String($rsa.ExportParameters($false).Modulus) -ne $pub) { throw 'Ключ не тот, который знает браузер' }
    $sign = $rsa.SignData($text, 'SHA256'); if (!$rsa.VerifyData($text, 'SHA256', $sign)) { throw 'Подпись не сошлась' }
} finally { $rsa.Dispose() }
[IO.File]::WriteAllText("$Zip.sig", [Convert]::ToBase64String($sign))
"Подписано: версия $ver, $size байт"
