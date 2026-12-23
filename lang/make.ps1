# Подставляет переводы: -Ui папка интерфейса (рядом с русскими файлами появятся uk\ и en\), -Src откуда брать код C#, -Cs куда положить готовый. -Loose: не останавливаться, если перевода ещё нет
param([string]$Ui, [Parameter(Mandatory)][string]$Src, [Parameter(Mandatory)][string]$Cs, [switch]$Loose)
$ErrorActionPreference = 'Stop'
if (!('Words' -as [type])) { Add-Type -TypeDefinition ([IO.File]::ReadAllText("$PSScriptRoot\Words.cs")) -Language CSharp -ReferencedAssemblies System.Core }
$w = New-Object Words; $enc = New-Object Text.UTF8Encoding $false
Get-ChildItem "$PSScriptRoot\*.txt" | ForEach-Object { $w.Load($_.FullName) }
if ($Ui) {
    foreach ($code in 'uk', 'en') {
        if (Test-Path "$Ui\$code") { Remove-Item -LiteralPath "$Ui\$code" -Recurse -Force }
        New-Item -ItemType Directory "$Ui\$code" | Out-Null
        $page = $w.Html([IO.File]::ReadAllText("$Ui\index.html"), $code, 'index.html')
        foreach ($f in Get-ChildItem "$Ui\*.js") {
            $t = [IO.File]::ReadAllText($f.FullName); $new = $w.Js($t, $code, $f.Name)
            if ($new -cne $t) { [IO.File]::WriteAllText("$Ui\$code\$($f.Name)", $new, $enc); $page = $page.Replace("src=""$($f.Name)""", "src=""$code/$($f.Name)""") }
        }
        [IO.File]::WriteAllText("$Ui\index.$code.html", $page, $enc)
    }
}
New-Item -ItemType Directory -Force $Cs | Out-Null; Get-ChildItem "$Cs\*.cs" | Remove-Item
foreach ($f in Get-ChildItem "$Src\*.cs") { [IO.File]::WriteAllText("$Cs\$($f.Name)", $w.Cs([IO.File]::ReadAllText($f.FullName), $f.Name), $enc) }
[IO.File]::WriteAllText("$Cs\Table.g.cs", $w.CsTable(), $enc)
$w.Bad | ForEach-Object { Write-Warning $_ }
if ($w.Missing.Count) { $list = ($w.Order | ForEach-Object { "$($w.Missing[$_]): $_" }) -join "`n"; if ($Loose) { "Без перевода: $($w.Missing.Count)" } else { throw "Нет перевода ($($w.Missing.Count)):`n$list" } }
