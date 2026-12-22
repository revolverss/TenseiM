# Собирает rules.json из domains.txt и urls.txt
$ErrorActionPreference = 'Stop'
$read = { param($f) Get-Content "$PSScriptRoot\$f" -Encoding UTF8 | Where-Object { $_.Trim() -and -not $_.StartsWith('#') } }
$dom = @(& $read 'domains.txt' | ForEach-Object { $_.Trim() -split '\s+' } | Sort-Object -Unique)
$bad = @($dom | Where-Object { $_ -notmatch '^([a-z0-9-]+\.)+[a-z]{2,}$' }); if ($bad) { throw "Неверные домены: $bad" }
$types = 'sub_frame', 'script', 'image', 'stylesheet', 'object', 'xmlhttprequest', 'ping', 'media', 'websocket', 'font', 'other'
$rules = New-Object Collections.ArrayList
[void]$rules.Add(@{ id = 1; priority = 1; action = @{ type = 'block' }; condition = @{ requestDomains = $dom; resourceTypes = $types } })
$id = 2
# сеть всплывающих окон закрываем и как отдельную страницу
[void]$rules.Add(@{ id = $id++; priority = 1; action = @{ type = 'block' }; condition = @{ requestDomains = @($dom | Where-Object { $_ -match '^(pop|onclick|propeller|adsterra|highperf|highcpm|profitable|effectivecpm|exo|exdyn|realsrv|magsrv|juicyads|trafficj|trafficf|tsynd|clickad|hilltop|adcash|monetag|galaksion|evadav|rollerads)' }); resourceTypes = @('main_frame') } })
foreach ($u in & $read 'urls.txt') { [void]$rules.Add(@{ id = $id++; priority = 1; action = @{ type = 'block' }; condition = @{ urlFilter = $u.Trim(); resourceTypes = $types } }) }
# вместо самых частых скриптов отдаём пустышку, чтобы сайты не ломались
foreach ($u in '||googletagservices.com/tag/js/gpt.js', '||securepubads.g.doubleclick.net/tag/js/gpt.js', '||pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', '||google-analytics.com/analytics.js') {
    [void]$rules.Add(@{ id = $id++; priority = 5; action = @{ type = 'redirect'; redirect = @{ extensionPath = '/stub.js' } }; condition = @{ urlFilter = $u; resourceTypes = @('script') } })
}
$json = ConvertTo-Json -InputObject @($rules) -Depth 8 -Compress
[IO.File]::WriteAllText("$PSScriptRoot\rules.json", $json, (New-Object Text.UTF8Encoding $false))
"Блокировщик: доменов $($dom.Count), правил $($rules.Count)"
