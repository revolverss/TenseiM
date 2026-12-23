// Язык интерфейса. Русский текст стоит прямо в коде, переводы добавляет сборка (lang\*.txt).
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace TenseiM
{
    static partial class Lang
    {
        public static readonly string[] All = { "ru", "uk", "en" };
        public static string Code = "ru"; static Dictionary<string, string> words;
        public static string T(string s) { string x; return words != null && words.TryGetValue(s, out x) ? x : s; }
        public static void Set(string code) { Code = All.Contains(code) ? code : "ru"; words = Code == "uk" ? Uk() : Code == "en" ? En() : null; }
        public static string Page { get { return Code == "ru" ? "index.html" : "index." + Code + ".html"; } }

        // Новый профиль открывается на языке Windows. Windows на английском, а печатают по-русски или по-украински: берём язык региона или первой раскладки.
        public static string Guess()
        {
            try
            {
                var l = new List<string> { CultureInfo.InstalledUICulture.TwoLetterISOLanguageName, CultureInfo.CurrentUICulture.TwoLetterISOLanguageName, CultureInfo.CurrentCulture.TwoLetterISOLanguageName };
                foreach (InputLanguage x in InputLanguage.InstalledInputLanguages) l.Add(x.Culture.TwoLetterISOLanguageName);
                string near = l.FirstOrDefault(x => x == "ru" || x == "uk" || x == "be"); return near == null ? "en" : near == "be" ? "ru" : near;
            }
            catch { return "en"; }
        }

        // Язык нужен раньше окна: читаем только его, настройки целиком прочтёт само окно
        public static void Read(string dir)
        {
            string code = null; bool known = false;
            foreach (string f in new[] { "settings.json", "settings.json.bak" })
                try { string p = Path.Combine(dir, f); if (!File.Exists(p)) continue; known = true; Match m = Regex.Match(File.ReadAllText(p), "\"lang\":\"(ru|uk|en)\""); if (m.Success) { code = m.Groups[1].Value; break; } } catch { known = true; }
            if (!known) try { code = File.ReadAllText(Path.Combine(dir, "lang.txt")).Trim(); } catch { }
            Set(code ?? (known ? "ru" : Guess())); // до версии 2.18 браузер был только на русском
        }
    }
}
