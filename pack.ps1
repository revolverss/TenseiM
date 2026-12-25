# Склеивает скрипты и стили интерфейса в два файла: движок берёт их за два запроса, а не за три десятка, и окно открывается быстрее.
# Порядок берётся из самой страницы. Рабочие файлы в папке ui остаются раздельными.
param([Parameter(Mandatory)][string]$Ui)
$ErrorActionPreference = 'Stop'; $utf = New-Object Text.UTF8Encoding $false; $gone = @{}
foreach ($page in Get-ChildItem "$Ui\index*.html") {
    $h = [IO.File]::ReadAllText($page.FullName); $tail = $page.BaseName.Substring(5).Replace(".", "-") # у каждого языка свои скрипты
    foreach ($k in @(@('js', '<script src="([^"?]+\.js)"></script>\s*'), @('css', '<link rel="stylesheet" href="([^"?]+\.css)">\s*'))) {
        $all = [regex]::Matches($h, $k[1]); if ($all.Count -lt 2) { throw "Нечего склеивать: $($page.Name)" }
        $text = New-Object Text.StringBuilder
        foreach ($m in $all) { $f = "$Ui\$($m.Groups[1].Value.Replace('/', '\'))"; [void]$text.Append([IO.File]::ReadAllText($f)).Append("`n"); if ($k[0] -eq 'js') { [void]$text.Append(";`n") }; $gone[$f] = 1 }
        [IO.File]::WriteAllText("$Ui\all$tail.$($k[0])", $text.ToString(), $utf)
        $tag = if ($k[0] -eq 'js') { "<script src=""all$tail.js""></script>`n" } else { "<link rel=""stylesheet"" href=""all$tail.css"">`n" }
        $at = $all[0].Index; $h = [regex]::Replace($h, $k[1], ''); $h = $h.Insert($at, $tag)
    }
    [IO.File]::WriteAllText($page.FullName, $h, $utf)
}
foreach ($f in $gone.Keys) { Remove-Item -LiteralPath $f -Force }
