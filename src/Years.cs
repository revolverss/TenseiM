// Работа на годы вперёд: запуск после сбоев, свежие списки рекламы и расширения, место на диске, запасные копии по месяцам.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace TenseiM
{
    class Unfit : Exception { public Unfit(string s) : base(s) { } } // новая версия блокировщика нам не подходит, подробности только в отчёте
    // Общее для всех обращений в интернет самого браузера
    static class Web
    {
        // Версию шифрования выбирает Windows: когда сайты перейдут на новую, браузер подхватит её без обновления
        // Без переключателей .NET считает программу старой и с таким выбором не соединяется вовсе, поэтому сначала спрашиваем у него самого
        static readonly bool modern = Modern();
        static bool Modern()
        {
            try
            {
                Switches(); var p = typeof(ServicePointManager).GetProperty("DisableSystemDefaultTlsVersions", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static);
                return p != null && false.Equals(p.GetValue(null, null));
            }
            catch { return false; }
        }
        static void Switches() { AppContext.SetSwitch("Switch.System.Net.DontEnableSystemDefaultTlsVersions", false); AppContext.SetSwitch("Switch.System.Net.DontEnableSchUseStrongCrypto", false); }
        public static void Tls() { if (modern) ServicePointManager.SecurityProtocol = 0; else ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12; }

        public static volatile bool Timed; // часы уже сверяли
        public static volatile int Skew; // на сколько минут часы компьютера расходятся с часами GitHub
        public static HttpWebRequest Ask(string url)
        {
            Tls(); HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.UserAgent = "TenseiM"; q.Timeout = 15000; q.ReadWriteTimeout = 30000; return q;
        }

        // Ответ GitHub и время по его часам: часы компьютера могут врать
        public static object Json(string url, out DateTime now)
        {
            HttpWebRequest q = Ask(url); q.Accept = "application/vnd.github+json"; now = DateTime.UtcNow; string text;
            using (WebResponse r = q.GetResponse())
            {
                if (r.ResponseUri.Scheme != "https" && !r.ResponseUri.IsLoopback) throw new Exception("ответ пришёл без защиты");
                DateTime at; if (DateTime.TryParse(r.Headers["Date"], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out at)) { Skew = (int)(DateTime.UtcNow - at).TotalMinutes; Timed = true; now = at; }
                using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream()) { byte[] b = new byte[32768]; int n; while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > 8 << 20) throw new Exception("слишком большой ответ"); } text = Encoding.UTF8.GetString(m.ToArray()); }
            }
            return new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.DeserializeObject(text);
        }

        // Архив принимается, только если совпали и размер, и отпечаток
        public static byte[] Load(string url, long size, string sha, Action<int> step)
        {
            byte[] zip;
            using (WebResponse r = Ask(url).GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream())
            {
                byte[] b = new byte[65536]; int n, last = -1;
                while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > size) break; int p = (int)(m.Length * 100 / size); if (p != last) step(last = p); }
                zip = m.ToArray();
            }
            using (SHA256 h = SHA256.Create()) if (BitConverter.ToString(h.ComputeHash(zip)).Replace("-", "").ToLowerInvariant() != sha) throw new Exception("архив повреждён, отпечаток не совпал");
            return zip;
        }

        // Почему не вышло, понятными словами
        public static string Why(Exception ex)
        {
            WebException w = ex as WebException; if (w == null) return ex.Message;
            HttpWebResponse r = w.Response as HttpWebResponse; int code = r == null ? 0 : (int)r.StatusCode;
            if (w.Status == WebExceptionStatus.TrustFailure || w.Status == WebExceptionStatus.SecureChannelFailure) return "не вышло установить защищённое соединение. Проверь, верные ли дата и время на компьютере";
            if (code == 403 || code == 429) return "GitHub просит немного подождать. Попробуй через час";
            if (code == 404) return "на GitHub сейчас нет этой страницы. Попробуй позже";
            if (code >= 500) return "GitHub сейчас не работает. Попробуй позже";
            return "нет связи с GitHub. Проверь интернет";
        }

        public static long Free(string path) { try { return new DriveInfo(Path.GetPathRoot(Path.GetFullPath(path))).AvailableFreeSpace; } catch { return long.MaxValue; } }
        public static bool Full(Exception ex) { int h = Marshal.GetHRForException(ex) & 0xFFFF; return ex is IOException && (h == 0x70 || h == 0x27); }
    }

    // Счётчик неудачных запусков. Если браузер несколько раз подряд не дожил до минуты, следующий запуск лечит причину:
    // после двух сбоев чистит кэш рисования, после трёх включается без видеокарты, после пяти предлагает начать с чистой папкой движка.
    static class Boots
    {
        static string file, engine; static long since; static bool open;
        public static int Failed; public static bool NoGpu;

        public static void Begin(string dir, string ver)
        {
            file = Path.Combine(dir, "boot.txt"); engine = ver; since = DateTime.UtcNow.Ticks; Failed = 0; open = true;
            try
            {
                string[] a = File.Exists(file) ? File.ReadAllText(file).Split('|') : new string[0]; int n; long at;
                // Движок обновился или прошла неделя: пробуем заново как обычно
                if (a.Length == 3 && a[1] == ver && int.TryParse(a[0], out n) && long.TryParse(a[2], out at) && Math.Abs((DateTime.UtcNow.Ticks - at) / TimeSpan.TicksPerDay) < 7) { Failed = Math.Max(0, Math.Min(9, n)); since = at; }
            }
            catch { }
            NoGpu = Failed >= 3; Put(Failed + 1);
        }
        static void Put(int n) { try { File.WriteAllText(file, n + "|" + engine + "|" + since); } catch { } }
        // Запуск удался. Без видеокарты пока так и живём: обычный запуск на этом движке падал
        public static void Good() { if (!open) return; open = false; if (NoGpu) Put(3); else try { File.Delete(file); } catch { } }

        public static void Heal(string dir)
        {
            if (Failed != 2 && Failed < 4) return; string web = Path.Combine(dir, "engine", "EBWebView");
            // Только то, что движок сам нарисует заново. Входов, истории и настроек здесь нет.
            var all = new[] { "ShaderCache", "GrShaderCache", "GraphiteDawnCache", "GPUPersistentCache" }.Select(x => Path.Combine(web, x))
                .Concat(new[] { "Default", "WV2Profile_ui" }.SelectMany(who => new[] { "GPUCache", "DawnWebGPUCache", "DawnGraphiteCache", "DawnCache", "Code Cache" }.Select(x => Path.Combine(web, who, x))));
            foreach (string x in all) try { if (Directory.Exists(x)) Directory.Delete(x, true); } catch { }
        }
        // Прежнюю папку не удаляем, а откладываем рядом
        public static bool Fresh(string dir) { try { Directory.Move(Path.Combine(dir, "engine"), Path.Combine(dir, "engine-old-" + Stamp)); Failed = 0; NoGpu = false; Put(1); return true; } catch { return false; } }
        public static string Stamp { get { return DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture); } }
    }

    // Свежие списки рекламы: тот же uBlock Origin Lite, что лежит в самом браузере, только новее.
    // Берётся с GitHub проекта, проверяется отпечаток и права, лежит в профиле. Встроенная копия остаётся на случай, если новая не заработает.
    static class Lists
    {
        const string Mod = "1", Mark = "tenseim.txt"; // Mod меняется вместе с $mod в shield/get.ps1
        static string Api
        {
            get
            {
#if TEST
                string t = Environment.GetEnvironmentVariable("TENSEIM_LISTS"); if (t != null) return t;
#endif
                return "https://api.github.com/repositories/543141833/releases?per_page=12"; // номер, а не имя: переименование проекта ничего не сломает
            }
        }
        static string Folder(string dir) { return Path.Combine(dir, "ublock"); }
        public static string Own(string root) { return Path.Combine(root, "shield", "ublock"); }

        public static Version VerOf(string from)
        {
            try { Match m = Regex.Match(File.ReadAllText(Path.Combine(from, Mark)), @"^(\d{4}\.\d{1,4}\.\d{1,4})-(\d+)\r?\n"); return m.Success && m.Groups[2].Value == Mod ? new Version(m.Groups[1].Value) : null; } catch { return null; }
        }
        static bool Fine(Version v, string bad) { Version b; return !Version.TryParse(bad, out b) || v > b; } // подвела одна версия: ждём ту, что новее её
        static IEnumerable<string> All(string dir) { try { return Directory.Exists(Folder(dir)) ? Directory.GetDirectories(Folder(dir)) : new string[0]; } catch { return new string[0]; } }
        public static string Best(string root, string dir, string bad)
        {
            string best = Own(root); Version top = VerOf(best) ?? new Version(0, 0);
            foreach (string x in All(dir)) { if (x.EndsWith(".tmp")) continue; Version v = VerOf(x); if (v != null && v > top && v.ToString() != bad) { best = x; top = v; } }
            return best;
        }
        public static void Clean(string dir, string keep) { foreach (string x in All(dir)) if (x != keep) try { Directory.Delete(x, true); } catch { } }

        // Возвращает номер новой версии или null, если свежее ничего нет
        public static string Fetch(string root, string dir, string bad, string engine, Action<int> step)
        {
            string own = Own(root); Version have = VerOf(Best(root, dir, bad)); if (have == null) return null;
            DateTime now; object all = Web.Json(Api, out now); Dictionary<string, object> pick = null; Version top = have;
            foreach (var r in News.L(all).OfType<Dictionary<string, object>>())
            {
                string tag = Str(r, "tag_name"); DateTime at; object o; Version v;
                if (!Regex.IsMatch(tag, @"^\d{4}\.\d{1,4}\.\d{1,4}$") || r.TryGetValue("prerelease", out o) && true.Equals(o) || r.TryGetValue("draft", out o) && true.Equals(o)) continue;
                if (!DateTime.TryParse(Str(r, "published_at"), CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out at) || (now - at).TotalDays < 3) continue; // три дня отстоялась: неудачные выпуски за это время отзывают
                v = new Version(tag); if (v > top && Fine(v, bad)) { top = v; pick = r; }
            }
            if (pick == null) return null;
            string name = "uBOLite_" + Str(pick, "tag_name") + ".edge.zip"; var a = News.L(pick.ContainsKey("assets") ? pick["assets"] : null).OfType<Dictionary<string, object>>().FirstOrDefault(x => Str(x, "name") == name);
            if (a == null) throw new Exception("в выпуске нет архива");
            DateTime laid; if (!DateTime.TryParse(Str(a, "updated_at"), CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out laid) || (now - laid).TotalDays < 3) return null; // файл в старом выпуске могли заменить недавно
            string sha = Str(a, "digest"), url = Str(a, "browser_download_url"); long size = Convert.ToInt64(a["size"]); bool okUrl = Regex.IsMatch(url, @"^https://github\.com/[\w.-]+/[\w.-]+/releases/download/[\w./-]+$");
#if TEST
            okUrl = okUrl || url.StartsWith("http://127.0.0.1:");
#endif
            if (!Regex.IsMatch(sha, "^sha256:[0-9a-f]{64}$") || !okUrl) throw new Exception("у архива нет отпечатка для проверки");
            if (size < 1 << 20 || size > 60 << 20) throw new Unfit("архив странного размера");
            if (Web.Free(dir) < 300L << 20) throw new Exception("на диске мало места");
            byte[] zip = Web.Load(url, size, sha.Substring(7), step);

            string to = Path.Combine(Folder(dir), top.ToString()), tmp = to + ".tmp";
            foreach (string x in new[] { tmp, to }) if (Directory.Exists(x)) Directory.Delete(x, true);
            Directory.CreateDirectory(tmp);
            try { Unpack(zip, tmp); Check(own, tmp, engine, top); Adapt(own, tmp, top.ToString()); Directory.Move(tmp, to); }
            catch { try { Directory.Delete(tmp, true); } catch { } throw; }
            return top.ToString();
        }

        static void Unpack(byte[] zip, string to)
        {
            string full = Path.GetFullPath(to) + "\\"; long size = 0; int count = 0;
            using (ZipArchive z = new ZipArchive(new MemoryStream(zip)))
                foreach (ZipArchiveEntry e in z.Entries)
                {
                    string rel = e.FullName.Replace('/', '\\'); if (rel.EndsWith("\\") || rel.StartsWith("_metadata\\")) continue;
                    if (rel.IndexOf(':') >= 0 || ++count > 8000) throw new Exception("неожиданный файл в архиве");
                    string f = Path.GetFullPath(Path.Combine(to, rel)); if (!f.StartsWith(full, StringComparison.OrdinalIgnoreCase)) throw new Exception("неожиданный файл в архиве");
                    Directory.CreateDirectory(Path.GetDirectoryName(f));
                    using (Stream s = e.Open()) using (var w = new FileStream(f, FileMode.Create, FileAccess.Write)) { byte[] b = new byte[65536]; int n; while ((n = s.Read(b, 0, b.Length)) > 0) { size += n; if (size > 200L << 20) throw new Unfit("архив странного размера"); w.Write(b, 0, n); } }
                }
        }

        static Dictionary<string, object> Manifest(string dir) { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(dir, "manifest.json"))); }
        static string Str(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? o as string ?? "" : ""; }
        static string[] Set(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? News.L(o).Select(x => x + "").ToArray() : new string[0]; }

        // Новая версия не должна просить больше, чем та, что проверена и лежит в браузере
        static void Check(string own, string fresh, string engine, Version ver)
        {
            var was = Manifest(own); var m = Manifest(fresh); var js = new JavaScriptSerializer();
            object three; if (!m.TryGetValue("manifest_version", out three) || !(three is int) || (int)three != 3 || m.ContainsKey("key") || m.ContainsKey("update_url")) throw new Unfit("описание блокировщика изменилось");
            Version said; if (!Version.TryParse(Str(m, "version"), out said) || said != ver) throw new Exception("в архиве другая версия");
            if (m.Keys.Except(was.Keys).Any()) throw new Unfit("описание блокировщика изменилось"); // незнакомый раздел может значить новую власть над сайтами
            foreach (string k in new[] { "permissions", "optional_permissions", "host_permissions", "optional_host_permissions" }) if (Set(m, k).Except(Set(was, k)).Any()) throw new Unfit("новому блокировщику нужны новые права");
            foreach (string k in new[] { "externally_connectable", "content_security_policy", "content_scripts", "background", "web_accessible_resources" })
            {
                object a, b; was.TryGetValue(k, out a); m.TryGetValue(k, out b); if (js.Serialize(a) != js.Serialize(b)) throw new Unfit("описание блокировщика изменилось");
            }
            object net, list; if (m.TryGetValue("declarative_net_request", out net) && net is Dictionary<string, object> && ((Dictionary<string, object>)net).TryGetValue("rule_resources", out list))
                foreach (var x in News.L(list).OfType<Dictionary<string, object>>()) if (!Regex.IsMatch(Str(x, "path"), @"^/?[\w./-]+\.json$") || Str(x, "path").Contains("..")) throw new Unfit("описание блокировщика изменилось");
            Version need, now; string min = Str(m, "minimum_chrome_version"); if (min != "" && Version.TryParse(min.Contains(".") ? min : min + ".0", out need) && Version.TryParse(engine, out now) && need > now) throw new Unfit("новому блокировщику нужен движок посвежее");
        }

        // Те же правки, что делает shield/get.ps1 при сборке
        static void Adapt(string own, string to, string ver)
        {
            var m = Manifest(to); m["key"] = Str(Manifest(own), "key"); File.WriteAllText(Path.Combine(to, "manifest.json"), new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Serialize(m)); // тот же код расширения, что у встроенного
            Edit(to, @"js\config.js", "showBlockedCount: true,", "showBlockedCount: false,");
            Edit(to, @"js\config.js", "strictBlockMode: webextFlavor !== 'safari',", "strictBlockMode: false,");
            Edit(to, @"js\config.js", "popupBlockMode: true,", "popupBlockMode: false,");
            foreach (var x in new[] { new[] { "background.js", "const isFullyInitialized = " }, new[] { "mode-manager.js", "export async function getFilteringModeDetails(" }, new[] { "mode-manager.js", "export async function setFilteringModeDetails(" }, new[] { "scripting-manager.js", "export async function registerContentScripts(" } })
                if (!File.ReadAllText(Path.Combine(to, "js", x[0])).Contains(x[1])) throw new Unfit("блокировщик устроен по-новому");
            string bridge = Path.Combine(own, "js", "tenseim.js"), back = Path.Combine(to, "js", "background.js"); File.Copy(bridge, Path.Combine(to, "js", "tenseim.js"), true);
            File.WriteAllText(back, File.ReadAllText(back).TrimEnd() + "\n\n// TenseiM\nimport { bridge } from './tenseim.js';\nbridge(isFullyInitialized);\n");
            File.WriteAllText(Path.Combine(to, Mark), ver + "-" + Mod + "\nuBlock Origin Lite, GPL-3.0: https://github.com/uBlockOrigin/uBOL-home/releases/tag/" + ver + "\n");
        }
        static void Edit(string to, string file, string was, string now)
        {
            string f = Path.Combine(to, file), t = File.ReadAllText(f); int i = t.IndexOf(was, StringComparison.Ordinal);
            if (i < 0 || t.IndexOf(was, i + 1, StringComparison.Ordinal) >= 0) throw new Unfit("блокировщик устроен по-новому");
            File.WriteAllText(f, t.Substring(0, i) + now + t.Substring(i + was.Length));
        }
    }

    partial class Shell
    {
        // ---------- забота о себе ----------
        Dictionary<string, object> care = new Dictionary<string, object>(); // когда что проверяли в последний раз
        DateTime born = DateTime.UtcNow; DateTime spaceAt, spaceSaid; bool caring, listBusy, listReady, engineNew, engineSaid; string listSay = "", listVer = "";

        // Часы могли перевести: запись из будущего ничего не значит
        bool Due(string what, double days) { double at = Num(care, what, 0), now = Now(); return at > now + 36e5 || now - at >= days * 864e5; }
        void Did(string what, double days, bool ok) { care[what] = ok ? Now() : Now() - days * 864e5 + 6 * 36e5; KeepCare(); } // не вышло: повторим часов через шесть
        void KeepCare() { Save("care.json", new Dictionary<string, object>(care)); }

        DateTime tickAt;
        async void CareTick(DateTime now)
        {
            if (now < tickAt) { foreach (Tab t in tabs) t.Last = now; born += now - tickAt; syncHistAt = syncWrote = 0; } tickAt = now; // часы перевели назад: отсчитываем сон вкладок и отправку заново
            if (caring || !uiReady || (now - born).TotalSeconds < 60) return; caring = true; Boots.Good();
            try
            {
                if ((now - spaceAt).TotalHours >= 1 || now < spaceAt) { spaceAt = now; CheckSpace(now); if (!Leapt()) RingTrim(); }
                if (engineNew && !engineSaid && (now - born).TotalDays >= 3) { engineSaid = true; Toast("Движок обновился. Перезапусти TenseiM, когда будет удобно, вкладки вернутся"); }
                if (listReady && away) { listReady = false; if (adTask != null) await adTask; adTask = SetupAd(); await adTask; }
                if ((now - born).TotalMinutes < 3) return;
                if (!favsThin) { favsThin = true; ThinFavs(); }
                if (Bool(settings, "updates", true) && Due("upd", 1)) { Did("upd", 1, true); CheckUpdate(true); }
                if (Bool(settings, "lists", true) && Bool(settings, "shield", true) && adBlock != null && Due("lists", 7)) await FreshLists(false);
                if (Bool(settings, "extAuto", true) && exts.Count > 0 && Due("exts", 7)) Did("exts", 7, await ExtQuiet());
            }
            catch (Exception ex) { Fault("Забота: " + ex.Message); }
            finally { caring = false; }
        }

        // Значки сайтов, где не были больше года и которых нет ни в закладках, ни в истории
        bool favsThin;
        void ThinFavs()
        {
            var need = new HashSet<string>(bookmarks.Concat(history).Concat(closed).Concat(series).Select(x => Host(Str(x, "u", Str(x, "url", "")))).Concat(tabs.Select(x => Host(x.Url)))); string folder = Path.Combine(dir, "fav");
            Task.Run(() =>
            {
                var gone = new List<string>(); DateTime old = DateTime.UtcNow.AddDays(-400);
                try { foreach (string f in Directory.GetFiles(folder, "_*.png")) { string h = Path.GetFileNameWithoutExtension(f).Substring(1); if (!need.Contains(h) && File.GetLastWriteTimeUtc(f) < old) try { File.Delete(f); gone.Add(h); } catch { } } } catch { }
                if (gone.Count > 0) try { BeginInvoke((Action)(() => { foreach (string h in gone) favHosts.Remove(h); })); } catch { }
            });
        }

        void CheckSpace(DateTime now)
        {
            long free = Math.Min(Web.Free(dir), Web.Free(root)); if (free > 400L << 20 || (now - spaceSaid).TotalHours < 20) return; spaceSaid = now;
            Toast("На диске почти не осталось места: " + Math.Max(0, free >> 20) + " МБ. Освободи немного, иначе закладки и вкладки могут не сохраниться");
        }

        // ---------- списки рекламы ----------
        bool adFail;
        void PostLists() { Post(new { t = "lists", ver = listVer, busy = listBusy, say = listSay, fail = adFail }); }
        async Task FreshLists(bool asked)
        {
            if (listBusy) return; listBusy = true; listSay = ""; PostLists(); bool ok = false;
            try
            {
                string bad = Str(care, "listBad", ""), ver = EngineVer; int last = -1;
                string got = await Task.Run(() => Lists.Fetch(root, dir, bad, ver, p => { if (p / 5 != last) { last = p / 5; try { BeginInvoke((Action)(() => { if (listBusy) { listSay = p + "%"; PostLists(); } })); } catch { } } }));
                ok = true; listSay = "";
                if (got == null) { if (asked) Toast("Списки рекламы и так свежие"); }
                else if (!asked) listReady = true; // подменим, когда человек отойдёт или при следующем запуске
                else { if (adTask != null) await adTask; adTask = SetupAd(); await adTask; if (Lists.VerOf(adFrom) != null && Lists.VerOf(adFrom).ToString() == got) Toast("Списки рекламы обновлены. Обнови открытые страницы, чтобы они там заработали"); else Toast("Новые списки не заработали, поэтому остались прежние. Реклама блокируется как раньше"); }
            }
            catch (Exception ex) { listSay = ""; Fault("Списки: " + ex.Message); if (asked) Toast(ex is Unfit ? "Списки не обновились: новая версия пока не подходит. Работают прежние" : "Списки не обновились: " + Web.Why(ex)); }
            finally { listBusy = false; }
            Did("lists", 7, ok); PostLists();
        }

        string adFrom = "";
        // Второй слой: uBlock Origin Lite с большими списками. Свой блокировщик уже работает, поэтому вкладки его не ждут.
        async Task SetupAd()
        {
            string own = Lists.Own(root); if (!File.Exists(Path.Combine(own, "tenseim.txt"))) return;
            string stampFile = Path.Combine(dir, "ublock.txt"), from = Lists.Best(root, dir, Str(care, "listBad", "")), ver = from == own ? "" : Lists.VerOf(from).ToString();
            // В прошлый раз браузер закрылся, не успев проверить эту версию: больше не рискуем
            if (from != own && Str(care, "listTry", "") == ver) { care["listBad"] = ver; care["listTry"] = ""; KeepCare(); from = Lists.Best(root, dir, ver); ver = from == own ? "" : Lists.VerOf(from).ToString(); }
            bool done = false; try { await PutAd(from, from == own, stampFile, ver); done = true; } catch (Exception ex) { Fault("uBlock " + ver + ": " + ex.Message); }
            if (!done && from != own)
            {
                care["listBad"] = ver; care["listTry"] = ""; KeepCare(); string was = Lists.Best(root, dir, ver); // сначала прежние скачанные, потом те, что пришли с браузером
                if (was != own && was != from) try { await PutAd(was, false, stampFile, Lists.VerOf(was).ToString()); from = was; done = true; } catch (Exception ex) { Fault("uBlock: " + ex.Message); }
            }
            if (!done && from != own)
            {
                care["listTry"] = ""; KeepCare(); from = own;
                try { await PutAd(own, true, stampFile, ""); done = true; } catch (Exception ex) { Fault("uBlock: " + ex.Message); }
            }
            adFail = !done; if (!done) { listVer = ""; PostLists(); return; }
            adFrom = from; Version v = Lists.VerOf(from); listVer = v == null ? "" : v.ToString(); PostLists();
            string keep = from; if (!listBusy) { var clean = Task.Run(() => Lists.Clean(dir, keep)); }
            var again = ShieldOff(Strs(settings, "shieldOff")); // список сайтов без блокировки мог измениться, пока блокировщик был выключен
        }

        async Task PutAd(string from, bool own, string stampFile, string ver)
        {
            string stamp = from + "|" + File.ReadAllText(Path.Combine(from, "tenseim.txt")); var prof = (await Keep()).Profile;
            var had = (await prof.GetBrowserExtensionsAsync()).FirstOrDefault(x => x.Id == AdId); bool fresh = had == null || !File.Exists(stampFile) || File.ReadAllText(stampFile) != stamp;
            if (fresh)
            {
                if (!own) { care["listTry"] = ver; KeepCare(); }
                if (had != null) { adBlock = null; await had.RemoveAsync(); }
                had = null;
                for (int i = 0; had == null; i++) // на занятом компьютере движок иногда отказывает с первого раза
                {
                    try { had = await prof.AddBrowserExtensionAsync(from); } catch (Exception) { if (i >= 2) throw; }
                    if (had == null) await Task.Delay(3000);
                }
                if (had.Id != AdId) { await had.RemoveAsync(); throw new Exception("не тот код"); }
                if (!own) { int say = await AdAnswers(); if (say == 0) throw new Exception("новые списки не ответили"); care["listTry"] = ""; KeepCare(); if (say < 0) stamp = "?"; } // проверить не вышло: при следующем запуске поставим и спросим снова
                File.WriteAllText(stampFile, stamp);
            }
            bool want = Bool(settings, "shield", true); if (had.IsEnabled != want) await had.EnableAsync(want); adBlock = had;
        }
        // Новая версия обязана ответить нашему мостику: значит, она запустилась и фильтры приняты
        // 1 ответила, 0 молчит, -1 спросить не получилось: молчит сама служебная страница, а не списки
        async Task<int> AdAnswers()
        {
            if (vpnSetup != null) await vpnSetup; string ask = "chrome.runtime.sendMessage('" + AdId + "'," + js.Serialize(new { off = Strs(settings, "shieldOff") }) + ")";
            for (int i = 0; i < 5; i++) { await Task.Delay(i == 0 ? 1500 : 2500); try { if (true.Equals(await OnKeep(ask))) return 1; } catch { } }
            try { return 2.Equals(await OnKeep("1+1")) ? 0 : -1; } catch { return -1; }
        }

        // ---------- расширения ----------
        bool Wants(Crx c, ExtItem x) { return Crx.Grown(Path.Combine(ExtDir, x.Folder), c.Folder) || c.AllSites && !x.All || !x.All && c.Sites.Except(x.Sites).Any() || c.Can.Except(x.Can).Any() || c.Net && !x.Net; }
        // Раз в неделю, тихо. Версии, которым нужны новые права, ждут, пока человек сам нажмёт «Проверить обновления»
        async Task<bool> ExtQuiet()
        {
            bool ok = true; var wait = new List<string>();
            foreach (ExtItem x in exts.ToArray())
            {
                if (extBusy || extNew != null || extOpen != "") return false; Crx c = null; bool held = false; // held: заняли мы сами, а не человек
                try
                {
                    string ver = EngineVer, id = x.Id, mine = x.Ver, next = await Task.Run(() => Crx.Next(id, mine, ver)); if (next == null || !Newer(next, x.Ver)) continue;
                    if (extBusy || extNew != null || extOpen != "" || !exts.Contains(x)) return false; extBusy = held = true;
                    c = await ExtFetch(x.Id, p => { }); if (!exts.Contains(x)) { Wipe(c.Folder); continue; } // пока качали, расширение удалили
                    if (!Newer(c.Ver, x.Ver)) { Wipe(c.Folder); continue; }
                    if (Wants(c, x)) { Wipe(c.Folder); wait.Add("«" + x.Name + "»"); continue; }
                    await ExtPut(c);
                }
                catch (Exception ex) { ok = false; if (c != null && !exts.Any(y => y.Folder == Path.GetFileName(c.Folder))) Wipe(c.Folder); Fault("Расширение не обновилось: " + ex.Message); }
                finally { if (held) extBusy = false; }
            }
            if (wait.Count > 0) extSay = "Новой версии " + string.Join(", ", wait) + " нужны новые права. Нажми «Проверить обновления», и TenseiM спросит.";
            PostExt(); return ok;
        }

        async void SoftToast() { await Task.WhenAny(greetedTask.Task, Task.Delay(8000)); await Task.Delay(1500); if (!IsDisposed) Toast("TenseiM несколько раз не смог запуститься, поэтому пока работает без видеокарты. Через неделю попробует снова"); }

        // ---------- часы и отчёт ----------
        // Дата прыгнула вперёд больше чем на неделю: человек долго не открывал браузер или сбились часы. Сутки ничего не удаляем по сроку. То же в самый первый запуск: сравнить ещё не с чем
        bool Leapt()
        {
            double now = Now(), seen = Num(care, "day", 0), at = Num(care, "leap", 0);
            if (seen == 0 || now - seen > 7 * 864e5) care["leap"] = at = now; else if (now < at) care["leap"] = at = 0.0;
            if (Math.Abs(now - seen) > 36e5) { care["day"] = now; KeepCare(); }
            return at > 0 && now - at < 864e5;
        }
        // Со сбитой датой не открываются сайты, обновления и VPN, а причину никто не называет
        DateTime clockSaid = DateTime.MinValue; readonly HashSet<string> expired = new HashSet<string>(); DateTime expiredAt; bool clockBad;
        void CertDate(string host, CoreWebView2ServerCertificateErrorDetectedEventArgs a)
        {
            if (a.ErrorStatus != CoreWebView2WebErrorStatus.CertificateExpired) return; if ((DateTime.UtcNow - expiredAt).Duration().TotalMinutes > 10) expired.Clear(); expiredAt = DateTime.UtcNow; expired.Add(host);
            if (Web.Timed && Math.Abs(Web.Skew) < 1440) { clockBad = false; return; } // часы сверены и верны: сертификат и правда просрочен
            bool early = false; try { early = a.ServerCertificate.ValidFrom.ToUniversalTime() > DateTime.UtcNow.AddHours(1); } catch { }
            if (early || expired.Count >= 3) { clockBad = true; ClockToast(); }
        }
        void ClockToast()
        {
            if (clockSaid != DateTime.MinValue && (DateTime.UtcNow - clockSaid).Duration().TotalMinutes < 30) return; clockSaid = DateTime.UtcNow; Fault("Похоже, сбились часы компьютера");
            Toast("Похоже, на компьютере сбилась дата, и сайты могут не открываться. Открой в Windows «Параметры» → «Время и язык» → «Дата и время» и включи автоматическую установку времени");
        }
        // Полтора месяца не удаётся даже спросить о новой версии: человек должен об этом знать. Напоминаем раз в две недели
        void UpdStale()
        {
            double ok = Num(care, "updOk", 0), said = Num(care, "updAsk", 0), now = Now(); if (ok == 0) { care["updOk"] = now; KeepCare(); return; }
            if (now - ok < 45 * 864e5 || Math.Abs(now - said) < 14 * 864e5) return; care["updAsk"] = now; KeepCare();
            Toast("TenseiM давно не может проверить обновления. Открой «Настройки» → «О браузере» и нажми «Проверить обновления»");
        }
        static string When(double ms) { return ms <= 0 ? "ещё не было" : new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(ms).ToLocalTime().ToString("dd.MM.yyyy", CultureInfo.InvariantCulture); }
        string[] ReportMore()
        {
            int copies = 0; string last = "нет"; try { if (Directory.Exists(CopyDir)) { string[] l = Copies("bookmarks", Stamp, true); copies = l.Length; if (copies > 0) last = CopyAt(l[0]); } } catch { }
            return new[] {
                "Работает " + Math.Round((DateTime.UtcNow - born).TotalHours, 1).ToString(CultureInfo.InvariantCulture) + " ч, неудачных запусков подряд " + Boots.Failed + (Boots.NoGpu ? ", без видеокарты" : "") + (engineNew ? ", движок ждёт перезапуска" : ""),
                "Свободно на диске " + (Math.Min(Web.Free(dir), Web.Free(root)) >> 20) + " МБ, часы расходятся на " + Web.Skew + " мин, сайтов с просроченным сертификатом " + expired.Count,
                "Закладок " + bookmarks.Count + ", копий " + copies + ", последняя " + last + ", записей истории " + history.Count + ", паролей " + (vault.Broken ? "список не открылся" : vault.Rows.Count + ""),
                "Свой щит " + (shieldReady ? "работает" : "не запустился") + ", uBlock " + (adBlock == null ? "не запустился" : listVer) + ", свежие списки проверены " + When(Num(care, "lists", 0)) + (Str(care, "listBad", "") == "" ? "" : ", не подошла " + Str(care, "listBad", "")),
                "Обновления проверены " + When(Num(care, "updOk", 0)) + ", расширения " + When(Num(care, "exts", 0)) + (torAge == "" ? "" : ", Tor " + torAge) };
        }

        // ---------- движок ----------
        // Папку с данными движка меняем, только если человек согласился: на сайтах придётся войти заново
        bool AskFresh()
        {
            const string text = "TenseiM уже несколько раз не смог открыться. Похоже, испортилась папка движка.\n\nНачать с новой? Закладки, история и настройки останутся, но на сайтах придётся войти заново. Прежнюю папку TenseiM не удалит, а положит рядом.";
#if TEST
            return Environment.GetEnvironmentVariable("TENSEIM_ASK") == "yes" && text != "";
#else
            return MessageBox.Show(this, text, "TenseiM", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
#endif
        }
        void NoEngine(Exception ex)
        {
            const string site = "https://developer.microsoft.com/microsoft-edge/webview2/";
            if (ex is WebView2RuntimeNotFoundException)
            {
                if (MessageBox.Show(this, "В Windows не нашёлся движок WebView2, без него TenseiM не откроется. Обычно он уже есть, но его могли удалить.\n\nОткрыть сайт Microsoft, чтобы поставить его заново? Там нужен «Evergreen Bootstrapper». Закладки и вкладки на месте.", "TenseiM", MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes)
                    try { Process.Start(new ProcessStartInfo((WinLink.IsDefault() ? "microsoft-edge:" : "") + site) { UseShellExecute = true }); } catch { MessageBox.Show(this, "Открой этот адрес в любом браузере:\n" + site, "TenseiM"); }
                return;
            }
            string ver = ""; try { ver = CoreWebView2Environment.GetAvailableBrowserVersionString(); } catch { }
            MessageBox.Show(this, "Движок WebView2 не запустился. Перезагрузи компьютер и открой TenseiM снова. Если не поможет, обнови Windows. Закладки и вкладки на месте.\n\nДля поддержки: " + ex.Message + (ver == "" ? "" : "\nДвижок " + ver), "TenseiM", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
