# Перерисовать обои: .\art\render.ps1 [имя сцены ...]   Результат: ui\walls
param([string[]]$Names)
$ErrorActionPreference = 'Stop'
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$out = "$PSScriptRoot\..\ui\walls"; New-Item -ItemType Directory -Force $out | Out-Null
$js = [IO.File]::ReadAllText("$PSScriptRoot\art.js")
if (-not $Names) { $Names = [regex]::Matches($js, '(?m)^  (\w+)\(\) \{') | ForEach-Object { $_.Groups[1].Value } }
$tmp = Join-Path $env:TEMP ("tenseim-art-" + [guid]::NewGuid().ToString('n')); New-Item -ItemType Directory $tmp | Out-Null
$jobs = New-Object Collections.ArrayList
foreach ($n in $Names) {
    $html = "<meta charset=utf-8><body><pre id=o></pre><script>$js</script><script>try{const r=render('$n');o.textContent='@@'+r.full+'@@'+r.thumb+'@@'+r.blur+'@@'}catch(e){o.textContent='ERR '+e.stack}</script>"
    [IO.File]::WriteAllText("$tmp\$n.html", $html)
    [void]$jobs.Add(@{ n = $n; p = Start-Process $edge "--headless --disable-gpu --user-data-dir=`"$tmp\p-$n`" --dump-dom `"file:///$($tmp.Replace('\','/'))/$n.html`"" -RedirectStandardOutput "$tmp\$n.txt" -RedirectStandardError "$tmp\$n.err" -PassThru -WindowStyle Hidden })
    while (@($jobs | Where-Object { $_ -and -not $_.p.HasExited }).Count -ge 4) { Start-Sleep -Milliseconds 200 }
}
foreach ($j in $jobs) {
    [void]$j.p.WaitForExit(60000)
    for ($k = 0; $k -lt 20; $k++) { try { $a = [IO.File]::ReadAllText("$tmp\$($j.n).txt") -split '@@'; break } catch { Start-Sleep -Milliseconds 300 } }
    if ($a.Count -lt 4) { "$($j.n): " + $a[0].Substring(0, [Math]::Min(500, $a[0].Length)); continue }
    $i = 1; foreach ($s in '', '-s', '-b') { [IO.File]::WriteAllBytes("$out\$($j.n)$s.webp", [Convert]::FromBase64String($a[$i].Split(',')[1])); $i++ }
    "$($j.n): $([math]::Round((Get-Item "$out\$($j.n).webp").Length/1KB)) KB"
}
Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
