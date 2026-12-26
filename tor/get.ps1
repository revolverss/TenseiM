# Берёт официальный Tor с сайта проекта. Файл принимается, только если совпала контрольная сумма.
param([string]$From)
$ErrorActionPreference = 'Stop'
$ver = '16.0.4'; $sha = 'a604c095282582fb7a466a47c945715f0ea148cbe8bbfe71a070970c702dbbd9'; $name = "tor-expert-bundle-windows-x86_64-$ver.tar.gz"
$bin = "$PSScriptRoot\bin"; if ((Test-Path "$bin\version.txt") -and ([IO.File]::ReadAllText("$bin\version.txt")) -eq $ver) { return }
$tmp = Join-Path $env:TEMP "tenseim-tor-$PID"; New-Item -ItemType Directory -Force "$tmp\x", $bin | Out-Null
try {
    if ($From) { Copy-Item $From "$tmp\t.tar.gz" } else { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; $w = New-Object Net.WebClient; try { $w.DownloadFile("https://dist.torproject.org/torbrowser/$ver/$name", "$tmp\t.tar.gz") } catch { $w.DownloadFile("https://archive.torproject.org/tor-package-archive/torbrowser/$ver/$name", "$tmp\t.tar.gz") } } # на dist лежит только последняя версия, прежние в архиве проекта
    if ((Get-FileHash "$tmp\t.tar.gz").Hash -ne $sha) { throw 'Контрольная сумма Tor не совпала' }
    & "$env:SystemRoot\System32\tar.exe" -xzf "$tmp\t.tar.gz" -C "$tmp\x"; if ($LASTEXITCODE) { throw 'Архив Tor не распаковался' }
    Copy-Item "$tmp\x\tor\tor.exe", "$tmp\x\tor\pluggable_transports\lyrebird.exe", "$tmp\x\data\geoip" $bin -Force
    $utf8 = New-Object Text.UTF8Encoding $false
    # Запасные пути для сетей, где Tor закрыт: список самого проекта Tor
    $pt = [IO.File]::ReadAllText("$tmp\x\tor\pluggable_transports\pt_config.json") | ConvertFrom-Json
    [IO.File]::WriteAllLines("$bin\bridges.txt", [string[]](@($pt.bridges.obfs4) + @($pt.bridges.snowflake)), $utf8)
    $lic = foreach ($f in Get-ChildItem "$tmp\x\docs\*.txt" -Exclude conjure.txt) { "===== $($f.BaseName) ====="; [IO.File]::ReadAllText($f.FullName) }
    [IO.File]::WriteAllText("$bin\LICENSES.txt", ($lic -join "`n"), $utf8)
    [IO.File]::WriteAllText("$bin\version.txt", $ver, $utf8)
}
finally { Remove-Item -LiteralPath $tmp -Recurse -Force }