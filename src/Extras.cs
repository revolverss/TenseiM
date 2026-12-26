// Перенос данных из Chrome, Edge и Firefox, обновление через GitHub.
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace TenseiM
{
    // Чужие файлы только читаем: копируем во временную папку и разбираем копию.
    static class Importer
    {
        public class Item { public string U, T; public double D; }
        public class Result { public List<Item> Marks = new List<Item>(), History = new List<Item>(); public string Error; }
        public class Source { public string Id, Kind, Browser, Name, Dir; public double At; }

        static string Base(string env, Environment.SpecialFolder f)
        {
#if TEST
            return Environment.GetEnvironmentVariable(env) ?? "Z:\\нет"; // проверка идёт на искусственных данных
#else
            return Environment.GetFolderPath(f);
#endif
        }

        static JavaScriptSerializer Json() { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 500 }; }
        static double Used(params string[] files)
        {
            DateTime at = DateTime.MinValue; foreach (string f in files) if (File.Exists(f)) { DateTime x = File.GetLastWriteTimeUtc(f); if (x > at) at = x; }
            return at == DateTime.MinValue ? 0 : Math.Floor((at - new DateTime(1970, 1, 1)).TotalMilliseconds);
        }

        // Chrome и Edge устроены одинаково: имена профилей записаны в общем файле, сами данные в папках Default, Profile 1, Profile 2…
        static void Chromium(List<Source> to, string kind, string browser, string folder)
        {
            string b = Path.Combine(Base("TENSEIM_LOCAL", Environment.SpecialFolder.LocalApplicationData), folder); if (!Directory.Exists(b)) return;
            var names = new Dictionary<string, string>();
            try
            {
                var o = Json().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(Bytes(Path.Combine(b, "Local State")))); object p, c, n;
                if (o.TryGetValue("profile", out p) && ((Dictionary<string, object>)p).TryGetValue("info_cache", out c))
                    foreach (var x in (Dictionary<string, object>)c) names[x.Key] = ((Dictionary<string, object>)x.Value).TryGetValue("name", out n) ? n as string : null;
            }
            catch { }
            foreach (string d in Directory.GetDirectories(b))
            {
                string f = Path.GetFileName(d), name; if (!names.TryGetValue(f, out name) && !Regex.IsMatch(f, @"^(Default|Profile \d+)$")) continue;
                double at = Used(Path.Combine(d, "History"), Path.Combine(d, "Bookmarks")); if (at == 0) continue;
                to.Add(new Source { Id = kind + "|" + f, Kind = kind, Browser = browser, Name = string.IsNullOrWhiteSpace(name) ? (f == "Default" ? "Основной" : f) : name, Dir = d, At = at });
            }
        }

        static void Firefox(List<Source> to)
        {
            string b = Path.Combine(Base("TENSEIM_ROAM", Environment.SpecialFolder.ApplicationData), @"Mozilla\Firefox"); if (!Directory.Exists(b)) return;
            var names = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); string name = null, path = null; bool near = true;
            Action flush = () => { if (path != null) try { string d = Path.GetFullPath(near ? Path.Combine(b, path.Replace('/', '\\')) : path); if (!Safe.Remote(d)) names[d] = name; } catch { } name = path = null; near = true; };
            try
            {
                foreach (string line in Encoding.UTF8.GetString(Bytes(Path.Combine(b, "profiles.ini"))).Split('\n').Select(x => x.Trim()))
                {
                    if (line.StartsWith("[")) flush();
                    else if (line.StartsWith("Name=")) name = line.Substring(5); else if (line.StartsWith("Path=")) path = line.Substring(5); else if (line.StartsWith("IsRelative=")) near = line.Substring(11) != "0";
                }
                flush();
            }
            catch { }
            // Новые профили Firefox (с картинками) записаны отдельно
            string groups = Path.Combine(b, "Profile Groups"), tmp = Path.Combine(Path.GetTempPath(), "TenseiM-" + Guid.NewGuid().ToString("N"));
            if (Directory.Exists(groups))
                try { foreach (string g in Directory.GetFiles(groups, "*.sqlite")) { Directory.CreateDirectory(tmp); foreach (Item x in Query(Copy(groups, Path.GetFileName(g), tmp), "SELECT path,name,0 FROM Profiles")) try { string d = Path.GetFullPath(Path.IsPathRooted(x.U) ? x.U : Path.Combine(b, x.U.Replace('/', '\\'))); if (!Safe.Remote(d)) names[d] = x.T; } catch { } } }
                catch { }
                finally { try { if (Directory.Exists(tmp)) Directory.Delete(tmp, true); } catch { } }
            string all = Path.Combine(b, "Profiles"); if (Directory.Exists(all)) foreach (string d in Directory.GetDirectories(all)) if (!names.ContainsKey(d)) names[d] = null;
            foreach (var x in names)
            {
                double at = Used(Path.Combine(x.Key, "places.sqlite"), Path.Combine(x.Key, "places.sqlite-wal")); if (at == 0) continue;
                string f = Path.GetFileName(x.Key); to.Add(new Source { Id = "firefox|" + f, Kind = "firefox", Browser = "Mozilla Firefox", Name = string.IsNullOrWhiteSpace(x.Value) ? Regex.Replace(f, @"^[a-z0-9]{8}\.", "") : x.Value, Dir = x.Key, At = at });
            }
        }

        public static List<Source> Find()
        {
            var l = new List<Source>();
            foreach (Action a in new Action[] { () => Chromium(l, "chrome", "Google Chrome", @"Google\Chrome\User Data"), () => Firefox(l), () => Chromium(l, "edge", "Microsoft Edge", @"Microsoft\Edge\User Data") }) try { a(); } catch { }
            return l.GroupBy(x => x.Kind).SelectMany(g => g.OrderByDescending(x => x.At)).ToList();
        }

        public static Result Load(Source s, bool marks, bool history)
        {
            Result r = new Result(); string tmp = Path.Combine(Path.GetTempPath(), "TenseiM-" + Guid.NewGuid().ToString("N"));
            try
            {
                Directory.CreateDirectory(tmp); string p = s.Dir;
                if (s.Kind != "firefox")
                {
                    string bm = Path.Combine(p, "Bookmarks");
                    if (marks && File.Exists(bm)) Walk(Json().DeserializeObject(Encoding.UTF8.GetString(Bytes(bm))), r.Marks);
                    if (history && File.Exists(Path.Combine(p, "History"))) r.History = Query(Copy(p, "History", tmp), "SELECT url,title,last_visit_time/1000-11644473600000 FROM urls WHERE hidden=0 AND last_visit_time>0 AND url LIKE 'http%' ORDER BY last_visit_time DESC LIMIT 5000");
                }
                else
                {
                    string db = Copy(p, "places.sqlite", tmp);
                    if (marks) r.Marks = Query(db, "SELECT p.url,b.title,0 FROM moz_bookmarks b JOIN moz_places p ON b.fk=p.id WHERE b.type=1 AND p.url LIKE 'http%' ORDER BY b.dateAdded");
                    if (history) r.History = Query(db, "SELECT url,title,last_visit_date/1000 FROM moz_places WHERE hidden=0 AND last_visit_date>0 AND url LIKE 'http%' ORDER BY last_visit_date DESC LIMIT 5000");
                }
            }
            catch (IOException) { r.Error = "Файлы заняты. Закрой " + s.Browser + " и попробуй ещё раз"; }
            catch (Exception ex) { r.Error = "Не получилось прочитать данные: " + ex.Message; }
            finally { try { Directory.Delete(tmp, true); } catch { } }
            return r;
        }

        static void Walk(object o, List<Item> to)
        {
            var d = o as Dictionary<string, object>;
            if (d == null) { var a = o as IEnumerable; if (a != null && !(o is string)) foreach (object x in a) Walk(x, to); return; }
            object u, t;
            if (d.TryGetValue("url", out u) && u is string) { if (((string)u).StartsWith("http")) to.Add(new Item { U = (string)u, T = d.TryGetValue("name", out t) ? t as string : "" }); return; }
            foreach (var k in d) if (k.Value is Dictionary<string, object> || k.Value is object[]) Walk(k.Value, to);
        }

        static byte[] Bytes(string f)
        {
            using (FileStream s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (MemoryStream m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); }
        }
        static string Copy(string dir, string name, string tmp)
        {
            foreach (string x in new[] { "", "-wal" }) { string f = Path.Combine(dir, name + x); if (File.Exists(f)) using (FileStream s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (FileStream o = File.Create(Path.Combine(tmp, name + x))) s.CopyTo(o); }
            return Path.Combine(tmp, name);
        }

        // SQLite уже есть в Windows 10 и 11, отдельная библиотека не нужна.
        static List<Item> Query(string file, string sql)
        {
            var list = new List<Item>(); IntPtr db, st, tail;
            if (sqlite3_open16(file, out db) != 0) { sqlite3_close(db); throw new Exception("база не открылась"); }
            try
            {
                if (sqlite3_prepare16_v2(db, sql, -1, out st, out tail) != 0) throw new Exception(Marshal.PtrToStringUni(sqlite3_errmsg16(db)));
                while (sqlite3_step(st) == 100)
                {
                    string u = Marshal.PtrToStringUni(sqlite3_column_text16(st, 0)), t = Marshal.PtrToStringUni(sqlite3_column_text16(st, 1));
                    if (u != null && u.Length < 2000) list.Add(new Item { U = u, T = string.IsNullOrEmpty(t) ? u : t, D = sqlite3_column_int64(st, 2) });
                }
                sqlite3_finalize(st);
            }
            finally { sqlite3_close(db); }
            return list;
        }
        [DllImport("winsqlite3.dll", CharSet = CharSet.Unicode)] static extern int sqlite3_open16(string f, out IntPtr db);
        [DllImport("winsqlite3.dll", CharSet = CharSet.Unicode)] static extern int sqlite3_prepare16_v2(IntPtr db, string sql, int n, out IntPtr st, out IntPtr tail);
        [DllImport("winsqlite3.dll")] static extern int sqlite3_step(IntPtr st);
        [DllImport("winsqlite3.dll")] static extern IntPtr sqlite3_column_text16(IntPtr st, int i);
        [DllImport("winsqlite3.dll")] static extern long sqlite3_column_int64(IntPtr st, int i);
        [DllImport("winsqlite3.dll")] static extern int sqlite3_finalize(IntPtr st);
        [DllImport("winsqlite3.dll")] static extern int sqlite3_close(IntPtr db);
        [DllImport("winsqlite3.dll")] static extern IntPtr sqlite3_errmsg16(IntPtr db);
    }

    // Новая версия берётся только из официального репозитория и ставится, лишь если её отпечаток совпал с указанным на GitHub.
    static class Updater
    {
        // Номер репозитория, а не имя: после переименования номер остаётся прежним, а освободившееся имя мог бы занять кто угодно
        const string Repo = "1506346324", Tail = ".old~";
        // С третьей версии номер всегда из трёх чисел: большое обновление меняет среднее, маленькое последнее
        public static string Say(Version v) { return v.Major > 2 || v.Build > 0 ? v.ToString(3) : v.ToString(2); }
        public class Found { public string Ver, Url, Sha, Sign; public long Size; }

        // Открытая часть ключа, которым подписаны выпуски. Секретная хранится у автора, в проекте её нет: взлом страницы на GitHub не даст подсунуть чужое обновление
        const string Pub = "5M7SgIcxDJUspETWOGEUnt/Oh1mRNsJISRHdY1UfgFP0mitdIx1kxVkfPGTTEjZdt393VmMekQF/n3KJS4MF+IwLzzTmvgdJO1Yjtz7pFa+CyzFVWgNtvFvU9tqJ5mtOF60yqkO0ntOFZcfAX3aFmF5pso+B+BCmT9ew/viEMZJmoQWP8AhESfYEriaUVfiTZSzNC5qdFuDTA11mq+BYmzfuMs98di2Wjfn7XHCIAkFEs7EYQtT8oS/aHhk9rTpLrctjsfRy558UF/62uWlHWbIlL2/0zhjKXSTmimAq5I+kkBsJ3Ab7uTPZtXwjp6CI6rhrv7Bu21j/HJ8nDeLEciji9vqyXI5cVDbzgFdJUC1wtgL8tuCLP+qQyFBOvunw5voLLPeTioOXwr+MeS/bwwW0VZP7uWNpE1OZLcolo1MaMK2knOET7geSPgI3fUA47mKOU9Jg7zBn8Rq9usuy+QxjEEw1tDTCF8CcVx9R8Ld3tTenUcjCsUXA4lK0fDkN";
        public class Forged : Exception { public Forged() : base("у обновления неверная подпись. TenseiM его не поставит, и вручную сейчас лучше не скачивай. Попробуй позже") { } }
        // В подписи и номер, и отпечаток: старый подписанный выпуск не выдать за новый. То же самое пишет setup\sign.ps1
        public static bool Signed(string ver, string sha, long size, string sign)
        {
            try
            {
                string pub = Pub;
#if TEST
                pub = Environment.GetEnvironmentVariable("TENSEIM_PUB") ?? Pub;
#endif
                using (var rsa = new RSACryptoServiceProvider())
                {
                    rsa.PersistKeyInCsp = false; rsa.ImportParameters(new RSAParameters { Modulus = Convert.FromBase64String(pub), Exponent = new byte[] { 1, 0, 1 } });
                    return rsa.VerifyData(Encoding.UTF8.GetBytes("TenseiM update\n" + ver + "\n" + sha + "\n" + size), "SHA256", Convert.FromBase64String(sign.Trim()));
                }
            }
            catch { return false; }
        }
        static string Home
        {
            get
            {
#if TEST
                string t = Environment.GetEnvironmentVariable("TENSEIM_FEED"); if (t != null) return t;
#endif
                return "https://api.github.com/repositories/" + Repo + "/releases/latest";
            }
        }
        // Адрес и отпечаток файла из выпуска
        static Found Part(Dictionary<string, object> d, string name)
        {
            foreach (Dictionary<string, object> a in ((IEnumerable)d["assets"]).OfType<Dictionary<string, object>>())
            {
                if ((string)a["name"] != name) continue;
                object h; string sha = a.TryGetValue("digest", out h) ? h as string ?? "" : "", url = (string)a["browser_download_url"]; bool ok = Regex.IsMatch(url, @"^https://github\.com/[\w.-]+/[\w.-]+/releases/download/[\w.-]+/" + Regex.Escape(name) + "$");
#if TEST
                ok = ok || Environment.GetEnvironmentVariable("TENSEIM_FEED") != null;
#endif
                if (!Regex.IsMatch(sha, "^sha256:[0-9a-f]{64}$") || !ok) throw new Exception("у архива нет отпечатка для проверки");
                return new Found { Url = url, Sha = sha.Substring(7), Size = Convert.ToInt64(a["size"]) };
            }
            return null;
        }

        public static Version Mine
        {
            get
            {
#if TEST
                string v = Environment.GetEnvironmentVariable("TENSEIM_VER"); if (v != null) return new Version(v);
#endif
                Version a = Assembly.GetExecutingAssembly().GetName().Version; return new Version(a.Major, a.Minor, a.Build);
            }
        }

        // null: стоит последняя версия
        public static Found Check()
        {
            DateTime now; var d = (Dictionary<string, object>)Web.Json(Home, out now);
            Match m = Regex.Match((string)d["tag_name"], @"^v?(\d+)\.(\d+)(?:\.(\d+))?$");
            if (!m.Success) throw new Exception("непонятный номер версии");
            Version v = new Version(int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), m.Groups[3].Success ? int.Parse(m.Groups[3].Value) : 0);
            if (v <= Mine) return null;
            Found f = Part(d, "TenseiM.zip"), s = Part(d, "TenseiM.zip.sig"); if (f == null) throw new Exception("в выпуске нет архива");
            f.Ver = Say(v); if (s == null || s.Size > 4096) throw new Forged();
            f.Sign = Encoding.ASCII.GetString(Web.Load(s.Url, s.Size, s.Sha, p => { })); if (!Signed(f.Ver, f.Sha, f.Size, f.Sign)) throw new Forged();
            return f;
        }

        public static void Install(Found f, string root, string work, Action<int> step)
        {
            if (f.Size > 200L << 20) throw new Exception("архив слишком большой"); if (!Signed(f.Ver, f.Sha, f.Size, f.Sign)) throw new Forged();
            long need = f.Size * 6 + (100L << 20), free = Math.Min(Web.Free(root), Web.Free(work)); // архив, распакованные файлы и прежние рядом с ними
            if (free < need) throw new Exception("на диске мало места, освободи ещё " + ((need - free >> 20) + 1) + " МБ");
            if (Directory.Exists(work)) Directory.Delete(work, true);
            Directory.CreateDirectory(work);
            try { Put(Web.Load(f.Url, f.Size, f.Sha, step), root, work, f.Ver); } finally { try { Directory.Delete(work, true); } catch { } }
        }
        static void Put(byte[] zip, string root, string work, string ver)
        {
            string fresh = Path.Combine(work, "new"); var files = new List<string>();
            using (ZipArchive a = new ZipArchive(new MemoryStream(zip)))
                foreach (ZipArchiveEntry e in a.Entries)
                {
                    string rel = e.FullName.Replace('/', '\\');
                    if (rel.EndsWith("\\")) continue;
                    if (!rel.StartsWith("TenseiM\\")) throw new Exception("неожиданный файл в архиве");
                    rel = rel.Substring(8);
                    string to = Path.GetFullPath(Path.Combine(fresh, rel));
                    if (!to.StartsWith(fresh + "\\") || rel.StartsWith("profile", StringComparison.OrdinalIgnoreCase)) throw new Exception("неожиданный файл в архиве");
                    rel = to.Substring(fresh.Length + 1); if (rel.StartsWith("profile", StringComparison.OrdinalIgnoreCase)) throw new Exception("неожиданный файл в архиве");
                    Directory.CreateDirectory(Path.GetDirectoryName(to)); e.ExtractToFile(to, true); files.Add(rel);
                }
            if (!files.Contains("TenseiM.exe") || !files.Contains("ui\\index.html")) throw new Exception("архив неполный");
            Version got = AssemblyName.GetAssemblyName(Path.Combine(fresh, "TenseiM.exe")).Version; if (Say(new Version(got.Major, got.Minor, got.Build)) != ver) throw new Exception("в архиве другая версия");
            // Сразу на диск: иначе после отключения питания новые файлы могут оказаться пустыми
            Parallel.ForEach(files, new ParallelOptions { MaxDegreeOfParallelism = 8 }, x => { using (var s = new FileStream(Path.Combine(fresh, x), FileMode.Open, FileAccess.Write)) s.Flush(true); });

            // Работающие файлы нельзя перезаписать, но можно переименовать. Если что-то сорвётся, вернём всё как было.
            var moved = new List<string>(); var added = new List<string>();
            // Сама программа меняется последней: прерванная замена оставит прежний номер, и обновление предложат ещё раз
            files = files.OrderBy(x => x == "TenseiM.exe" ? 1 : 0).ToList();
            using (Mutex one = new Mutex(false, Gate(root)))
            {
                bool mine = false; try { mine = one.WaitOne(0); } catch (AbandonedMutexException) { mine = true; }
                if (!mine) throw new Exception("обновление уже ставит другой профиль");
                Swapping = true;
                try
                {
                    if (File.Exists(Path.Combine(root, "TenseiM.exe" + Tail))) File.Delete(Path.Combine(root, "TenseiM.exe" + Tail));
                    Note(root, files, "."); // если питание пропадёт посреди замены, следующий запуск вернёт прежние файлы по этому списку
                    foreach (string rel in files)
                    {
                        string to = Path.Combine(root, rel); Directory.CreateDirectory(Path.GetDirectoryName(to));
                        // Программу меняем одним действием: иначе в этот миг на диске не было бы ни старой, ни новой
                        if (rel == "TenseiM.exe" && File.Exists(to)) try { File.Replace(Path.Combine(fresh, rel), to, to + Tail, true); moved.Add(to); continue; } catch (IOException) { if (!File.Exists(to) && File.Exists(to + Tail)) moved.Add(to); }
                        if (File.Exists(to)) { if (File.Exists(to + Tail)) File.Delete(to + Tail); File.Move(to, to + Tail); moved.Add(to); } else added.Add(to);
                        File.Move(Path.Combine(fresh, rel), to);
                    }
                    bool clean = true; try { Note(root, files, "ok"); } catch { }
                    foreach (string x in moved) try { File.Delete(x + Tail); } catch { clean = false; } // занятые уберёт следующий запуск
                    if (clean) try { File.Delete(Path.Combine(root, Log)); } catch { }
                }
                catch
                {
                    foreach (string x in added) try { File.Delete(x); } catch { }
                    foreach (string x in moved) try { if (File.Exists(x + Tail)) { if (File.Exists(x)) File.Delete(x); File.Move(x + Tail, x); } } catch { }
                    try { File.Delete(Path.Combine(root, Log)); } catch { }
                    throw;
                }
                finally { Swapping = false; one.ReleaseMutex(); }
            }
        }
        const string Log = "swap.txt";
        static void Note(string root, List<string> files, string end)
        {
            byte[] b = Encoding.UTF8.GetBytes(string.Join("\n", files.Select(x => (File.Exists(Path.Combine(root, x)) ? "=" : "+") + x)) + "\n" + end);
            using (var s = new FileStream(Path.Combine(root, Log), FileMode.Create, FileAccess.Write)) { s.Write(b, 0, b.Length); s.Flush(true); }
        }
        // Замена оборвалась. Программа меняется последней: если новая уже на месте, осталось убрать прежние файлы, иначе возвращаем всё как было
        static bool Finish(string root)
        {
            string log = Path.Combine(root, Log); if (!File.Exists(log)) return true;
            string[] l = File.ReadAllLines(log); if (l.Length > 1 && (l[l.Length - 1] == "." || l[l.Length - 1] == "ok"))
            {
                string exe = Path.Combine(root, "TenseiM.exe"); bool done = l[l.Length - 1] == "ok" || File.Exists(exe + Tail) && File.Exists(exe), left = false;
                foreach (string x in l.Take(l.Length - 1).Where(x => x.Length > 1 && !x.Contains("..") && x.IndexOf(':') < 0 && x[1] != '\\'))
                    try
                    {
                        string to = Path.Combine(root, x.Substring(1)), was = to + Tail;
                        if (done) { if (File.Exists(was)) File.Delete(was); }
                        else if (File.Exists(was)) { if (File.Exists(to)) File.Delete(to); File.Move(was, to); }
                        else if (x[0] == '+' && File.Exists(to)) File.Delete(to);
                    }
                    catch { left = true; }
                if (left && !done) return false; // что-то занято: доделаем при следующем запуске
            }
            File.Delete(log); return true;
        }
        public static volatile bool Swapping; // идёт замена файлов: окно не закрываем
        static string Gate(string root) { return "TenseiM-update-" + root.TrimEnd('\\').ToLowerInvariant().GetHashCode().ToString("x"); }

        public static void Clean(string root)
        {
            Mutex busy; try { if (Mutex.TryOpenExisting(Gate(root), out busy)) { busy.Dispose(); return; } } catch { } // другой профиль сейчас обновляется, прежние файлы ему ещё нужны
            try { if (!Finish(root)) return; } catch { return; } // прежние файлы ещё понадобятся
            // Компьютер выключился посреди замены: если нового файла ещё нет, прежний возвращаем на место, а не удаляем
            try { foreach (string x in new[] { root, Path.Combine(root, "ui"), Path.Combine(root, "shield"), Path.Combine(root, "tor", "bin"), Path.Combine(root, "tor", "ext") }.Where(Directory.Exists).SelectMany(d => Directory.GetFiles(d, "*" + Tail))) try { string to = x.Substring(0, x.Length - Tail.Length); if (File.Exists(to)) File.Delete(x); else File.Move(x, to); } catch { } } catch { } }
    }
}
