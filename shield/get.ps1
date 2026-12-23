# Берёт официальный uBlock Origin Lite (GPL-3.0, github.com/uBlockOrigin/uBOL-home). Архив принимается, только если совпала контрольная сумма.
# Что меняем: постоянный код расширения, значения по умолчанию и мостик js\tenseim.js, через который щит в адресной строке отключает его на сайте.
param([string]$From)
$ErrorActionPreference = 'Stop'
$ver = '2026.1218.1630'; $sha = 'a309133ae67686373ce61c915c6d17dc915b56874191d707bc57824518afadf6'; $name = "uBOLite_$ver.edge.zip"; $mod = '1'
$to = "$PSScriptRoot\ublock"; if ((Test-Path "$to\tenseim.txt") -and ([IO.File]::ReadAllText("$to\tenseim.txt")).StartsWith("$ver-$mod`n")) { return }
$tmp = Join-Path $env:TEMP "tenseim-ubol-$PID"; New-Item -ItemType Directory -Force $tmp | Out-Null
try {
    if ($From) { Copy-Item $From "$tmp\u.zip" } else { [Net.ServicePointManager]::SecurityProtocol = 'Tls12'; (New-Object Net.WebClient).DownloadFile("https://github.com/uBlockOrigin/uBOL-home/releases/download/$ver/$name", "$tmp\u.zip") }
    if ((Get-FileHash "$tmp\u.zip").Hash -ne $sha) { throw 'Контрольная сумма uBlock Origin Lite не совпала' }
    if (Test-Path $to) { Remove-Item -LiteralPath $to -Recurse -Force }
    Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::ExtractToDirectory("$tmp\u.zip", $to)
    $utf8 = New-Object Text.UTF8Encoding $false
    function Edit($file, $was, $now) { $t = [IO.File]::ReadAllText("$to\$file"); $i = $t.IndexOf($was); if ($i -lt 0 -or $t.IndexOf($was, $i + 1) -ge 0) { throw "В $file изменилось место для правки" }; [IO.File]::WriteAllText("$to\$file", $t.Replace($was, $now), $utf8) }
    Edit 'manifest.json' "{`n  `"action`": {" "{`n  `"key`": `"MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzOEDQP2giqIM6ntCe0Y7eq0S0GLg57EgDSozQy1g9A4sqDNm/Zb911nMepG4O0ujNjkO0Zz5s9bjbbvyC/0iyoo2fYf8FzNlMrcPMZrBd3DDCUFcaSh7XDXeVKqeeivJXul1ZFLflKEVb/sCvQBMqGrgMkYLIJQewFDL/3I3MlAkSvwjErZisR19BT9zSEVaSi2aedg83BEFsIFQzsbRJxakS6ZWrryg/31lksIruEyTmfOI0hYD7L94lmibHiY5yII3FDdLkhYn5w9pAXcY9sTBCXzIb8ZHF9e8EdkGbM9Nc7lOqut6xw3XPjeX/6qpB72WKVG9Hyw8TiPG+qLqcQIDAQAB`",`n  `"action`": {"
    Edit 'js\config.js' 'showBlockedCount: true,' 'showBlockedCount: false,'
    Edit 'js\config.js' "strictBlockMode: webextFlavor !== 'safari'," 'strictBlockMode: false,'
    Edit 'js\config.js' 'popupBlockMode: true,' 'popupBlockMode: false,'
    $t = [IO.File]::ReadAllText("$to\js\background.js"); [IO.File]::WriteAllText("$to\js\background.js", $t.TrimEnd() + "`n`n// TenseiM`nimport { bridge } from './tenseim.js';`nbridge(isFullyInitialized);`n", $utf8)
    [IO.File]::WriteAllText("$to\js\tenseim.js", @'
// Добавлено в TenseiM. Лицензия та же, GPL-3.0.
// Список сайтов без блокировки приходит только от служебного расширения самого браузера.
import { getFilteringModeDetails, setFilteringModeDetails } from './mode-manager.js';
import { registerContentScripts } from './scripting-manager.js';

const FROM = 'ojagicgijihialjocbdnmcihoaboockp';
let queue = Promise.resolve();

export const bridge = ready => {
    chrome.runtime.onMessageExternal.addListener((m, sender, reply) => {
        if ( sender.id !== FROM || !m || !Array.isArray(m.off) ) { return; }
        const off = [ ...new Set(m.off) ].filter(h => typeof h === 'string' && /^[a-z0-9.-]+$/i.test(h)).slice(0, 500);
        queue = queue.then(() => ready).then(async () => {
            const now = await getFilteringModeDetails();
            const was = [ ...now.none ].sort().join(), next = [ ...off ].sort().join();
            if ( was !== next ) { now.none = new Set(off); await setFilteringModeDetails(now); await registerContentScripts(); }
            reply(true);
        }).catch(e => { console.error(e); reply(false); });
        return true;
    });
};
'@.Replace("`r`n", "`n"), $utf8)
    [IO.File]::WriteAllText("$to\tenseim.txt", "$ver-$mod`nuBlock Origin Lite, Raymond Hill и участники проекта, GPL-3.0 (LICENSE.txt).`nИсходный код: https://github.com/uBlockOrigin/uBOL-home/releases/tag/$ver`nИзменения TenseiM: shield/get.ps1 в https://github.com/revolverss/TenseiM`n", $utf8)
    "uBlock Origin Lite $ver готов"
}
finally { Remove-Item -LiteralPath $tmp -Recurse -Force }
