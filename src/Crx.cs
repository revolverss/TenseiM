// Расширения из магазина Chrome: загрузка, проверка подписи, проверка прав, распаковка.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace TenseiM
{
    class Crx
    {
        public string Id, Name, Ver, About, Popup, Options, Icon = "", Folder;
        public string Warn = "", Side = ""; public bool AllSites, Net; public string[] Sites = new string[0], Can = new string[0];

        // Ссылка на страницу расширения в магазине или сам код из 32 букв
        public static string IdFrom(string s)
        {
            s = (s ?? "").Trim(); if (Regex.IsMatch(s, "^[a-p]{32}$")) return s;
            Match m = Regex.Match(s, @"^(?:https?://)?(?:chromewebstore\.google\.com|chrome\.google\.com/webstore)/(?:[^?#]*/)?([a-p]{32})(?:[/?#]|$)", RegexOptions.IgnoreCase);
            return m.Success ? m.Groups[1].Value.ToLowerInvariant() : null;
        }

        static JavaScriptSerializer Js { get { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 200 }; } }

        const long Max = 80L << 20;
        public static byte[] Load(string id, string engine, Action<int> step)
        {
            Web.Tls();
            var q = (HttpWebRequest)WebRequest.Create("https://clients2.google.com/service/update2/crx?response=redirect&os=win&arch=x64&prod=chromiumcrx&prodchannel=&prodversion=" + Uri.EscapeDataString(engine) + "&acceptformat=crx3&x=id%3D" + id + "%26uc");
            q.UserAgent = "TenseiM"; q.Timeout = 20000; q.ReadWriteTimeout = 30000;
            try
            {
                using (var a = (HttpWebResponse)q.GetResponse())
                {
                    if (a.StatusCode == HttpStatusCode.NoContent) throw new Exception("в магазине нет такого расширения, или оно не подходит этому движку");
                    if (a.ResponseUri.Scheme != "https" || !Regex.IsMatch(a.ResponseUri.Host, @"(^|\.)(google|googleusercontent)\.com$")) throw new Exception("магазин отправил на чужой адрес");
                    long all = a.ContentLength; if (all > Max) throw new Exception("расширение слишком большое");
                    using (Stream s = a.GetResponseStream()) using (var m = new MemoryStream())
                    {
                        byte[] b = new byte[65536]; int n, last = -1;
                        while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > Max) throw new Exception("расширение слишком большое"); int p = all > 0 ? (int)(m.Length * 100 / all) : 0; if (p != last) step(last = p); }
                        return m.ToArray();
                    }
                }
            }
            catch (WebException ex)
            {
                var a = ex.Response as HttpWebResponse; if (a != null && a.StatusCode == HttpStatusCode.NotFound) throw new Exception("в магазине нет такого расширения");
                throw new Exception("магазин Chrome не отвечает");
            }
        }

        // Номер новой версии в магазине или null, если её нет. Само расширение при этом не скачивается
        public static string Next(string id, string mine, string engine)
        {
            var q = Web.Ask("https://clients2.google.com/service/update2/crx?response=updatecheck&os=win&arch=x64&prod=chromiumcrx&prodchannel=&prodversion=" + Uri.EscapeDataString(engine) + "&acceptformat=crx3&x=id%3D" + id + "%26v%3D" + Uri.EscapeDataString(mine) + "%26uc");
            string text; using (WebResponse a = q.GetResponse()) using (var s = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) { char[] c = new char[65536]; text = new string(c, 0, s.ReadBlock(c, 0, c.Length)); }
            Match m = Regex.Match(text, "<updatecheck [^>]*?\\bversion=\"([\\d.]{1,40})\""); return m.Success ? m.Groups[1].Value : null;
        }

        // Стало ли у новой версии больше власти. Сравниваем сами описания, а не их пересказ: о незнакомом праве тоже надо спросить
        static readonly HashSet<string> Quiet = new HashSet<string> { "alarms", "storage", "unlimitedStorage", "offscreen", "contextMenus", "sidePanel", "idle" };
        public static bool Grown(string old, string fresh)
        {
            try
            {
                Func<string, Dictionary<string, object>> read = d => Js.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(d, "manifest.json"))); var a = read(old); var b = read(fresh);
                foreach (string k in new[] { "permissions", "optional_permissions" }) if (List(b, k).Except(List(a, "permissions")).Except(List(a, k)).Any(x => !Quiet.Contains(x))) return true;
                if (Hosts(b).Concat(List(b, "optional_host_permissions")).Except(Hosts(a)).Except(List(a, "optional_host_permissions")).Any()) return true;
                foreach (string k in new[] { "externally_connectable", "chrome_url_overrides", "chrome_settings_overrides", "devtools_page" }) { object x, y; a.TryGetValue(k, out x); b.TryGetValue(k, out y); if (y != null && Js.Serialize(x) != Js.Serialize(y)) return true; }
                return false;
            }
            catch { return true; }
        }

        // ---------- подпись ----------
        // Код расширения это отпечаток ключа автора. Если файл подписан ключом с тем же кодом, его выпустил именно автор и по дороге никто не подменил.
        static IEnumerable<KeyValuePair<int, byte[]>> Fields(byte[] b)
        {
            int i = 0;
            while (i < b.Length)
            {
                ulong tag = Num(b, ref i); int kind = (int)(tag & 7);
                if (kind == 0) { Num(b, ref i); continue; }
                if (kind != 2) throw new Exception("непонятный заголовок");
                ulong n = Num(b, ref i); if (n > (ulong)(b.Length - i)) throw new Exception("непонятный заголовок");
                byte[] v = new byte[n]; Buffer.BlockCopy(b, i, v, 0, (int)n); i += (int)n; yield return new KeyValuePair<int, byte[]>((int)(tag >> 3), v);
            }
        }
        static ulong Num(byte[] b, ref int i) { ulong v = 0; for (int s = 0; s < 64; s += 7) { if (i >= b.Length) break; byte x = b[i++]; v |= (ulong)(x & 127) << s; if (x < 128) return v; } throw new Exception("непонятный заголовок"); }
        static byte[] One(byte[] b, int f) { return Fields(b).Where(x => x.Key == f).Select(x => x.Value).FirstOrDefault() ?? new byte[0]; }
        public static string IdOf(byte[] key) { using (SHA256 h = SHA256.Create()) return Letters(h.ComputeHash(key)); }
        static string Letters(byte[] h) { return string.Concat(h.Take(16).Select(x => "" + (char)('a' + (x >> 4)) + (char)('a' + (x & 15)))); }

        static byte[] Der(byte[] b, ref int i, byte tag)
        {
            if (i + 2 > b.Length || b[i++] != tag) throw new Exception("непонятный ключ");
            int n = b[i++]; if (n > 127) { int k = n & 127; n = 0; if (k > 3 || i + k > b.Length) throw new Exception("непонятный ключ"); while (k-- > 0) n = n << 8 | b[i++]; }
            if (n > b.Length - i) throw new Exception("непонятный ключ"); byte[] v = new byte[n]; Buffer.BlockCopy(b, i, v, 0, n); i += n; return v;
        }
        static RSAParameters Rsa(byte[] spki)
        {
            int i = 0; byte[] all = Der(spki, ref i, 0x30); i = 0; Der(all, ref i, 0x30); byte[] bits = Der(all, ref i, 3).Skip(1).ToArray();
            i = 0; byte[] k = Der(bits, ref i, 0x30); i = 0; byte[] m = Der(k, ref i, 2), e = Der(k, ref i, 2);
            return new RSAParameters { Modulus = m.SkipWhile(x => x == 0).ToArray(), Exponent = e.SkipWhile(x => x == 0).ToArray() };
        }

        // Возвращает ключ автора и начало архива
        static byte[] Signed(byte[] b, string id, out int zip)
        {
            if (b.Length < 16 || Encoding.ASCII.GetString(b, 0, 4) != "Cr24" || BitConverter.ToUInt32(b, 4) != 3) throw new Exception("это не расширение Chrome");
            uint n = BitConverter.ToUInt32(b, 8); if (n > 1 << 20 || 12 + n > b.Length) throw new Exception("файл повреждён");
            byte[] head = b.Skip(12).Take((int)n).ToArray(), data = One(head, 10000); zip = 12 + (int)n;
            if (Letters(One(data, 1).Concat(new byte[16]).ToArray()) != id) throw new Exception("пришло другое расширение");
            byte[] sum;
            using (SHA256 h = SHA256.Create())
            {
                byte[] pre = Encoding.ASCII.GetBytes("CRX3 SignedData\0").Concat(BitConverter.GetBytes((uint)data.Length)).Concat(data).ToArray();
                h.TransformBlock(pre, 0, pre.Length, null, 0); h.TransformFinalBlock(b, zip, b.Length - zip); sum = h.Hash;
            }
            foreach (byte[] proof in Fields(head).Where(x => x.Key == 2).Select(x => x.Value))
            {
                byte[] key = One(proof, 1); if (IdOf(key) != id) continue;
                using (var rsa = new RSACryptoServiceProvider()) { rsa.PersistKeyInCsp = false; rsa.ImportParameters(Rsa(key)); if (rsa.VerifyHash(sum, CryptoConfig.MapNameToOID("SHA256"), One(proof, 2))) return key; }
            }
            throw new Exception("подпись автора не совпала, файл подменён или повреждён");
        }

        // ---------- права ----------
        // Самые сильные права. Ставить можно, но о каждом говорим первым и простыми словами
        static Dictionary<string, string> StrongWords() { return new Dictionary<string, string> {
            { "proxy", "управлять подключением к интернету" }, { "vpnProvider", "управлять подключением к интернету" }, { "privacy", "менять настройки приватности, на которых держится VPN" },
            { "management", "отключать другие расширения, в том числе блокировщик и VPN" }, { "debugger", "полностью управлять вкладками" }, { "browsingData", "стирать данные браузера" }, { "contentSettings", "менять разрешения сайтов" } }; } // собираются заново: язык могли сменить
        static string[][] Said { get { return new[] {
            new[] { "cookies", "Читать cookie, по которым сайты узнают твой вход" }, new[] { "history", "Видеть историю посещений" }, new[] { "tabs", "Видеть адреса открытых вкладок" },
            new[] { "webNavigation", "Видеть, какие страницы ты открываешь" }, new[] { "webRequest", "Видеть запросы сайтов" }, new[] { "nativeMessaging", "Общаться с программами на этом компьютере" }, new[] { "downloads", "Управлять загрузками" },
            new[] { "clipboardRead", "Читать буфер обмена" }, new[] { "clipboardWrite", "Менять буфер обмена" }, new[] { "geolocation", "Узнавать, где ты находишься" }, new[] { "notifications", "Показывать уведомления" },
            new[] { "desktopCapture", "Снимать экран" }, new[] { "tabCapture", "Записывать картинку и звук вкладки" }, new[] { "userScripts", "Запускать на сайтах любые скрипты" }, new[] { "identity", "Узнавать твой аккаунт" } }; } }

        static string[] List(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) && o is IEnumerable && !(o is string) ? ((IEnumerable)o).OfType<string>().ToArray() : new string[0]; }
        static string Text(Dictionary<string, object> d, string k) { object o; return d != null && d.TryGetValue(k, out o) ? o as string ?? "" : ""; }
        static Dictionary<string, object> Sub(Dictionary<string, object> d, string k) { object o; return d != null && d.TryGetValue(k, out o) ? o as Dictionary<string, object> : null; }

        static List<string> Hosts(Dictionary<string, object> m)
        {
            object o; var l = List(m, "host_permissions").Concat(List(m, "permissions").Where(x => x.Contains("://") && !x.StartsWith("chrome:") || x == "<all_urls>")).ToList();
            if (m.TryGetValue("content_scripts", out o) && o is IEnumerable) foreach (var x in ((IEnumerable)o).OfType<Dictionary<string, object>>()) l.AddRange(List(x, "matches"));
            return l;
        }
        // Права словами, на языке интерфейса
        static void Say(Dictionary<string, object> m, out string[] can, out string warn)
        {
            var Strong = StrongWords(); string[] perms = List(m, "permissions"), bad = perms.Where(Strong.ContainsKey).ToArray(), later = List(m, "optional_permissions").Where(x => Strong.ContainsKey(x) && !bad.Contains(x)).ToArray(); warn = "";
            Func<string, string> big = s => char.ToUpper(s[0]) + s.Substring(1);
            can = bad.Select(x => big(Strong[x])).Concat(later.Select(x => "Позже попросить: " + Strong[x])).Distinct().Concat(Said.Where(x => perms.Contains(x[0])).Select(x => x[1])).ToArray();
            if (perms.Contains("userScripts")) warn = "Скрипты в нём работать не будут: движок браузера не даёт их включить. Tampermonkey и похожие расширения здесь, к сожалению, бесполезны.";
            else if (perms.Contains("activeTab") && !Hosts(m).Any()) warn = "Ему нужно заглядывать на страницу, когда нажимаешь на значок. Движок браузера так не умеет, поэтому расширение может не заработать.";
            if (bad.Length > 0) warn = ("Просит много власти над браузером: " + string.Join("; ", bad.Select(x => Strong[x]).Distinct()) + ". Ставь, только если доверяешь автору. " + warn).Trim();
        }
        public static void Retell(string folder, ref string[] can, ref string warn)
        {
            try { string[] c; string w; Say(Js.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(folder, "manifest.json"))), out c, out w); can = c; warn = w; } catch { }
        }

        // Проверяет файл и раскладывает его в папку. Ничего ещё не включает.
        public static Crx Open(byte[] b, string id, string to)
        {
            int at; byte[] key = Signed(b, id, out at); var c = new Crx { Id = id, Folder = to };
            if (Directory.Exists(to)) Directory.Delete(to, true);
            Directory.CreateDirectory(to); string full = Path.GetFullPath(to) + "\\"; long size = 0; int count = 0;
            using (var z = new ZipArchive(new MemoryStream(b, at, b.Length - at)))
                foreach (ZipArchiveEntry e in z.Entries)
                {
                    string rel = e.FullName.Replace('/', '\\'); if (rel.EndsWith("\\") || rel.StartsWith("_metadata\\")) continue; // служебная папка магазина, движок с ней не ставит
                    size += e.Length; if (rel.IndexOf(':') >= 0 || size > 400L << 20 || ++count > 20000) throw new Exception("неожиданный файл в архиве");
                    string f = Path.GetFullPath(Path.Combine(to, rel)); if (!f.StartsWith(full, StringComparison.OrdinalIgnoreCase)) throw new Exception("неожиданный файл в архиве");
                    Directory.CreateDirectory(Path.GetDirectoryName(f)); e.ExtractToFile(f, true);
                }
            string mf = Path.Combine(to, "manifest.json"); if (!File.Exists(mf)) throw new Exception("в архиве нет описания расширения");
            Dictionary<string, object> m; object o;
            try { m = Js.Deserialize<Dictionary<string, object>>(File.ReadAllText(mf)); } catch { throw new Exception("описание расширения не читается"); }
            if (!m.TryGetValue("manifest_version", out o) || !(o is int) || (int)o < 3) throw new Exception("расширение устарело, новый движок такие не запускает");
            if (m.ContainsKey("app") || m.ContainsKey("theme")) throw new Exception("это тема или приложение, а не расширение");
            string[] perms = List(m, "permissions"), all = perms.Concat(List(m, "optional_permissions")).ToArray();
            c.Net = all.Any(x => x == "proxy" || x == "vpnProvider" || x == "privacy" || x == "management"); // такие могли бы увести сайты мимо встроенного VPN, поэтому при нём спят
            Calm(m); m.Remove("update_url"); m["key"] = Convert.ToBase64String(key); // с ключом автора код расширения остаётся тем же, что в магазине
            File.WriteAllText(mf, Js.Serialize(m));

            var hosts = Hosts(m);
            c.AllSites = hosts.Any(x => x == "<all_urls>" || Regex.IsMatch(x, @"^[^:]+://\*?/"));
            c.Sites = hosts.Where(x => x != "<all_urls>").Select(x => Regex.Match(x, @"^[^:]+://(?:\*\.)?([^/*]+)").Groups[1].Value).Where(x => x != "").Distinct().ToArray();
            Say(m, out c.Can, out c.Warn);
            string lang = Text(m, "default_locale"); c.Name = Cut(Word(to, lang, Text(m, "name")), 60); c.About = Cut(Word(to, lang, Text(m, "description")), 200); c.Ver = Cut(Text(m, "version"), 32); if (c.Name == "") c.Name = id;
            c.Side = Inside(Text(Sub(m, "side_panel"), "default_path")); c.Popup = Inside(Text(Sub(m, "action"), "default_popup")); c.Options = Inside(Text(m, "options_page")); if (c.Options == "") c.Options = Inside(Text(Sub(m, "options_ui"), "page"));
            var ic = Sub(m, "icons"); int px = 0, sz;
            if (ic != null) foreach (var x in ic) { string p = x.Value as string; if (p != null && int.TryParse(x.Key, out sz) && (px == 0 || (sz >= 48 ? px < 48 || sz < px : sz > px && px < 48))) { px = sz; c.Icon = p.TrimStart('/').Replace('/', '\\'); } }
            return c;
        }
        // Право «background» оставляет движок работать после закрытия браузера и вешает в трее его собственный значок. Остальным правам расширения это не мешает.
        static bool Calm(Dictionary<string, object> m)
        {
            bool cut = false;
            foreach (string k in new[] { "permissions", "optional_permissions" }) { string[] l = List(m, k); if (!l.Contains("background")) continue; m[k] = ((System.Collections.IEnumerable)m[k]).Cast<object>().Where(x => !"background".Equals(x)).ToArray(); cut = true; }
            return cut;
        }
        // Расширения, поставленные до версии 2.24
        public static bool Calm(string folder)
        {
            try { string f = Path.Combine(folder, "manifest.json"); var m = Js.Deserialize<Dictionary<string, object>>(File.ReadAllText(f)); if (!Calm(m)) return false; File.WriteAllText(f, Js.Serialize(m)); return true; } catch { return false; }
        }
        static string Cut(string s, int n) { s = Regex.Replace(s ?? "", @"[\p{C}\s]+", " ").Trim(); return s.Length > n ? s.Substring(0, n - 1) + "…" : s; }
        static string Inside(string p) { p = (p ?? "").TrimStart('/'); return Regex.IsMatch(p, @"^\w[\w./?=&#%+-]*$") && !p.Contains("..") ? p : ""; }

        // Название часто лежит в файле перевода
        static string Word(string dir, string lang, string s)
        {
            Match m = Regex.Match(s, "^__MSG_(.+)__$"); if (!m.Success) return s;
            foreach (string l in new[] { Lang.Code, lang, "en" }.Where(x => Regex.IsMatch(x ?? "", "^[A-Za-z_]+$")))
                try
                {
                    string f = Path.Combine(dir, "_locales", l, "messages.json"); if (!File.Exists(f)) continue;
                    foreach (var x in Js.Deserialize<Dictionary<string, object>>(File.ReadAllText(f))) if (string.Equals(x.Key, m.Groups[1].Value, StringComparison.OrdinalIgnoreCase)) return Text(x.Value as Dictionary<string, object>, "message");
                }
                catch { }
            return "";
        }
    }
}
