// Синхронизация через свою облачную папку. Каждое устройство пишет туда один зашифрованный файл и читает файлы остальных.
// Ключ получается из секретной фразы или из почты и пароля и никуда не отправляется: облако видит только шифр.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

namespace TenseiM
{
    // Файл: метка, число повторов, соль, вектор, проверочный код, шифр. Сначала проверяется код, и только потом файл расшифровывается.
    static class Vault
    {
        public const int Rounds = 600000; const int Head = 6 + 4 + 16 + 16 + 32;
        static readonly byte[] Mark = Encoding.ASCII.GetBytes("TSYNC1");

        public static byte[] Rnd(int n) { byte[] b = new byte[n]; using (var r = RandomNumberGenerator.Create()) r.GetBytes(b); return b; }
        public static string NewPhrase()
        {
            const string abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 знака без похожих друг на друга
            byte[] b = Rnd(20); var s = new StringBuilder(); for (int i = 0; i < 20; i++) { if (i > 0 && i % 4 == 0) s.Append('-'); s.Append(abc[b[i] & 31]); } return s.ToString();
        }
        // Пробелы, чёрточки и размер букв в фразе не важны. У пары «почта и пароль» важно всё.
        public static string Norm(string s)
        {
            s = s ?? ""; try { s = s.Normalize(NormalizationForm.FormKC); } catch { }
            return s.StartsWith("acc:") ? s : Regex.Replace(s.ToUpperInvariant(), @"[\s\-‐-―]+", "");
        }
        public static byte[] Key(string phrase, byte[] salt, int rounds)
        {
            byte[] p = Encoding.UTF8.GetBytes(Norm(phrase)), k = new byte[64]; IntPtr a;
            if (BCryptOpenAlgorithmProvider(out a, "SHA256", null, 8) != 0) throw new CryptographicException("шифрование недоступно");
            try { if (BCryptDeriveKeyPBKDF2(a, p, p.Length, salt, salt.Length, (ulong)rounds, k, k.Length, 0) != 0) throw new CryptographicException("ключ не создан"); } finally { BCryptCloseAlgorithmProvider(a, 0); }
            return k;
        }
        [DllImport("bcrypt.dll", CharSet = CharSet.Unicode)] static extern int BCryptOpenAlgorithmProvider(out IntPtr a, string id, string impl, int flags);
        [DllImport("bcrypt.dll")] static extern int BCryptDeriveKeyPBKDF2(IntPtr a, byte[] p, int pn, byte[] s, int sn, ulong c, byte[] k, int kn, int f);
        [DllImport("bcrypt.dll")] static extern int BCryptCloseAlgorithmProvider(IntPtr a, int f);

        static byte[] Mac(byte[] key, byte[] f) { using (var h = new HMACSHA256(key.Skip(32).ToArray())) { h.TransformBlock(f, 0, Head - 32, f, 0); h.TransformFinalBlock(f, Head, f.Length - Head); return h.Hash; } }
        static Aes Cipher(byte[] key, byte[] iv) { Aes a = Aes.Create(); a.Mode = CipherMode.CBC; a.Padding = PaddingMode.PKCS7; a.Key = key.Take(32).ToArray(); a.IV = iv; return a; }

        public static byte[] Seal(string text, byte[] key, byte[] salt, int rounds)
        {
            byte[] raw = Encoding.UTF8.GetBytes(text), iv = Rnd(16), body;
            using (var m = new MemoryStream()) { using (var z = new GZipStream(m, CompressionLevel.Optimal, true)) z.Write(raw, 0, raw.Length); raw = m.ToArray(); }
            using (Aes a = Cipher(key, iv)) using (var e = a.CreateEncryptor()) body = e.TransformFinalBlock(raw, 0, raw.Length);
            byte[] f = new byte[Head + body.Length]; Mark.CopyTo(f, 0); BitConverter.GetBytes(rounds).CopyTo(f, 6); salt.CopyTo(f, 10); iv.CopyTo(f, 26); body.CopyTo(f, Head); Mac(key, f).CopyTo(f, 42);
            return f;
        }
        public static bool Peek(byte[] f, out byte[] salt, out int rounds)
        {
            salt = null; rounds = 0; if (f == null || f.Length < Head + 16 || !f.Take(6).SequenceEqual(Mark)) return false;
            rounds = BitConverter.ToInt32(f, 6); salt = f.Skip(10).Take(16).ToArray(); return rounds >= 100000 && rounds <= 3000000;
        }
        // null: ключ не подошёл или файл изменён
        public static string Open(byte[] f, byte[] key)
        {
            byte[] mac = Mac(key, f); int bad = 0; for (int i = 0; i < 32; i++) bad |= mac[i] ^ f[42 + i]; if (bad != 0) return null;
            byte[] raw; using (Aes a = Cipher(key, f.Skip(26).Take(16).ToArray())) using (var d = a.CreateDecryptor()) raw = d.TransformFinalBlock(f, Head, f.Length - Head);
            using (var z = new GZipStream(new MemoryStream(raw), CompressionMode.Decompress)) using (var m = new MemoryStream())
            {
                byte[] b = new byte[65536]; int n; while ((n = z.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > 80 << 20) throw new InvalidDataException("файл слишком большой"); }
                return Encoding.UTF8.GetString(m.ToArray());
            }
        }

        // На диске фраза лежит под защитой Windows: другая учётная запись и другой компьютер её не прочитают
        static readonly byte[] Pepper = Encoding.ASCII.GetBytes("TenseiM sync");
        public static string Hide(string s) { return Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(s), Pepper, DataProtectionScope.CurrentUser)); }
        public static string Show(string s) { try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(s), Pepper, DataProtectionScope.CurrentUser)); } catch { return null; } }
    }

    // Что и когда менялось. При расхождении побеждает более поздняя правка, удаление тоже считается правкой.
    class Ledger
    {
        public class Mark { public double M; public Dictionary<string, object> V; public string C = ""; } // V пуст: закладка удалена
        public class Reg { public double M; public object V; public string C, L; }
        public Dictionary<string, Mark> Marks = new Dictionary<string, Mark>(); public List<string> Order = new List<string>(); public double OrderM, Cleared, Max;
        public Dictionary<string, Reg> Set = new Dictionary<string, Reg>(); public Dictionary<string, double> Gone = new Dictionary<string, double>();

        // Относится к этому компьютеру: своя картинка, размеры, память
        static readonly HashSet<string> Mine = new HashSet<string> { "own", "worlds", "rankSeen", "yearSeen", "yearSaid", "wx", "accentNow", "v", "base", "boot", "seen", "lives", "looks", "memLimit", "saver", "warm", "gameGuard", "scale", "sideW", "dockW", "dockLast", "updates", "tray", "savePw", "askPw", "fillPw", "lang", "trOk", "lists", "extAuto" };
        static readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };

        public double Tick(double now) { return Max = Math.Max(Max + 1, now); }
        // Одинаковые данные всегда дают одинаковую строку
        public static string Canon(object o)
        {
            var d = o as IDictionary<string, object>; if (d != null) return "{" + string.Join(",", d.OrderBy(x => x.Key, StringComparer.Ordinal).Select(x => js.Serialize(x.Key) + ":" + Canon(x.Value))) + "}";
            var a = o as IEnumerable; if (a != null && !(o is string)) return "[" + string.Join(",", a.Cast<object>().Select(Canon)) + "]";
            if (o is int || o is long || o is double || o is decimal) return Convert.ToDouble(o).ToString("R", System.Globalization.CultureInfo.InvariantCulture);
            return js.Serialize(o);
        }
        static bool Later(double m, string c, double m2, string c2) { return m > m2 || m == m2 && string.CompareOrdinal(c, c2) > 0; }

        // join: устройство только присоединяется. Его закладки добавятся к общим, а оформление уступит общему.
        public bool ReadMarks(List<Dictionary<string, object>> now, double at, bool join)
        {
            bool ch = false; var have = new HashSet<string>(); var order = new List<string>();
            foreach (var b in now)
            {
                object uo; string u = b.TryGetValue("u", out uo) ? uo as string : null; if (string.IsNullOrEmpty(u) || !have.Add(u)) continue; order.Add(u);
                string c = Canon(b); Mark m; bool known = Marks.TryGetValue(u, out m); if (known && m.V != null && m.C == c) continue;
                Marks[u] = new Mark { M = join ? 1 : Tick(at), V = new Dictionary<string, object>(b), C = c }; ch = true;
            }
            foreach (string u in Marks.Where(x => x.Value.V != null && !have.Contains(x.Key)).Select(x => x.Key).ToList()) { Marks[u] = new Mark { M = Tick(at) }; ch = true; }
            if (!Order.Where(have.Contains).SequenceEqual(order)) { OrderM = join ? 1 : Tick(at); ch = true; }
            Order = order; return ch;
        }
        public bool ReadSet(Dictionary<string, object> now, double at, bool join)
        {
            bool ch = false;
            foreach (var p in now)
            {
                if (Mine.Contains(p.Key) || p.Key == "pic" && p.Value as string == "own") continue;
                string c = Canon(p.Value); Reg r;
                if (!Set.TryGetValue(p.Key, out r)) { Set[p.Key] = new Reg { M = join ? 1 : Tick(at), V = p.Value, C = c, L = c }; ch = true; }
                else if (c == r.C) r.L = c;
                else if (c != r.L) { r.M = Tick(at); r.V = p.Value; r.C = r.L = c; ch = true; }
            }
            return ch;
        }
        // Чужие настройки, которые окно ещё не применило
        public Dictionary<string, object> Pending(Dictionary<string, object> now)
        {
            object pic; bool own = now.TryGetValue("pic", out pic) && pic as string == "own"; var d = new Dictionary<string, object>();
            foreach (var p in Set) { object v; if (Mine.Contains(p.Key) || p.Key == "pic" && own) continue; if (!now.TryGetValue(p.Key, out v) || Canon(v) != p.Value.C) d[p.Key] = p.Value.V; }
            return d;
        }

        // Своё, принесённое при подключении, получает обычное время: дальше его правки и удаления работают как у всех
        public bool Settle(double at)
        {
            bool ch = false; foreach (var m in Marks.Values) if (m.M == 1 && m.V != null) { m.M = Tick(at); ch = true; }
            return ch;
        }
        public bool Merge(Ledger o, double at, bool marks = true)
        {
            bool ch = false; Max = Math.Max(Max, o.Max);
            if (marks) foreach (var p in o.Marks)
            {
                Mark m; if (Marks.TryGetValue(p.Key, out m))
                {
                    if (!Later(p.Value.M, p.Value.C, m.M, m.C)) continue;
                    if (m.M == 1 && m.V != null && p.Value.V == null) { m.M = Tick(at); ch = true; continue; } // у нового устройства закладка есть: старое удаление её не заденет
                }
                Marks[p.Key] = p.Value; ch = true;
            }
            if (marks && o.OrderM > 0 && Later(o.OrderM, string.Join("\n", o.Order), OrderM, string.Join("\n", Order))) { Order = o.Order.ToList(); OrderM = o.OrderM; ch = true; }
            foreach (var p in o.Set) { Reg r; if (Set.TryGetValue(p.Key, out r)) { if (Later(p.Value.M, p.Value.C, r.M, r.C)) { r.M = p.Value.M; r.V = p.Value.V; r.C = p.Value.C; ch = true; } } else { Set[p.Key] = new Reg { M = p.Value.M, V = p.Value.V, C = p.Value.C }; ch = true; } }
            foreach (var p in o.Gone) { double was; if (!Gone.TryGetValue(p.Key, out was) || was < p.Value) { Gone[p.Key] = p.Value; ch = true; } }
            if (o.Cleared > Cleared && o.Cleared < Now() + 864e5) { Cleared = o.Cleared; ch = true; }
            return ch;
        }

        public List<Dictionary<string, object>> Live()
        {
            var at = new Dictionary<string, int>(); foreach (string u in Order) if (!at.ContainsKey(u)) at[u] = at.Count;
            var l = Marks.Where(x => x.Value.V != null).OrderBy(x => at.ContainsKey(x.Key) ? at[x.Key] : int.MaxValue).ThenBy(x => x.Value.M).ThenBy(x => x.Key, StringComparer.Ordinal).ToList();
            Order = l.Select(x => x.Key).ToList(); return l.Select(x => new Dictionary<string, object>(x.Value.V)).ToList();
        }

        static double Now() { return (DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }
        // Отметки об удалении живут два года: компьютер, который долго не включали, не вернёт удалённое
        public void Trim(double now)
        {
            double top = Marks.Count == 0 ? 0 : Marks.Max(x => x.Value.M); if (now - top > 400 * 86400000.0) return; // часы убежали далеко вперёд
            double old = now - 730 * 86400000.0; foreach (string u in Marks.Where(x => x.Value.V == null && x.Value.M < old).Select(x => x.Key).ToList()) Marks.Remove(u);
            if (Gone.Count > 3000) foreach (string k in Gone.OrderByDescending(x => x.Value).Skip(3000).Select(x => x.Key).ToList()) Gone.Remove(k);
        }

        public Dictionary<string, object> Out(bool marks, bool set, bool hist, bool local)
        {
            var d = new Dictionary<string, object> { { "max", Max } };
            if (marks) { d["marks"] = Marks.Select(x => new object[] { x.Key, x.Value.M, x.Value.V }).ToArray(); d["order"] = Order.ToArray(); d["orderM"] = OrderM; }
            if (set) d["set"] = Set.Where(x => !Mine.Contains(x.Key)).Select(x => local ? new object[] { x.Key, x.Value.M, x.Value.V, x.Value.L } : new object[] { x.Key, x.Value.M, x.Value.V }).ToArray();
            if (hist) { d["gone"] = Gone.Select(x => new object[] { x.Key, x.Value }).ToArray(); d["cleared"] = Cleared; }
            return d;
        }
        static IEnumerable<object[]> Rows(Dictionary<string, object> d, string k, int n) { object o; var a = d.TryGetValue(k, out o) ? o as IEnumerable : null; return a == null ? new object[0][] : a.OfType<IEnumerable>().Select(x => x.Cast<object>().ToArray()).Where(x => x.Length >= n && x[0] is string); }
        static double N(object o) { try { return o == null || o is string || o is bool ? 0 : Convert.ToDouble(o); } catch { return 0; } }
        public static double N(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? N(o) : 0; }
        public static Ledger In(Dictionary<string, object> d, Func<Dictionary<string, object>, Dictionary<string, object>> clean)
        {
            var l = new Ledger { Max = N(d, "max"), OrderM = N(d, "orderM"), Cleared = N(d, "cleared") }; object o; if (l.Cleared > Now() + 864e5) l.Cleared = 0; // историю чистили при сбитых часах: иначе она стиралась бы на всех компьютерах до этой даты
            foreach (var r in Rows(d, "marks", 3).Take(20000))
            {
                var v = r[2] as Dictionary<string, object>; if (v != null) { v = clean(v); if (v == null || v["u"] as string != (string)r[0]) continue; }
                l.Marks[(string)r[0]] = new Mark { M = N(r[1]), V = v, C = v == null ? "" : Canon(v) };
            }
            if (d.TryGetValue("order", out o) && o is IEnumerable) l.Order = ((IEnumerable)o).OfType<string>().Take(20000).ToList();
            foreach (var r in Rows(d, "set", 3).Take(400)) if (!Mine.Contains((string)r[0])) l.Set[(string)r[0]] = new Reg { M = N(r[1]), V = r[2], C = Canon(r[2]), L = r.Length > 3 ? r[3] as string : null };
            foreach (var r in Rows(d, "gone", 2).Take(5000)) l.Gone[(string)r[0]] = N(r[1]);
            return l;
        }
    }

    // Записи о синхронизации одного профиля и работа с папкой
    static class SyncBook
    {
        public const string Folder = "TenseiM-Sync"; const string Ext = ".tsync";
        public class Doc { public string Id, Name; public double At; public List<object> Tabs = new List<object>(), Exts = new List<object>(); public Ledger Book; public List<object[]> Hist; public Dictionary<string, string> Pics; }

        public static string FileOf(string folder, string id) { return Path.Combine(folder, Folder, id + Ext); }
        public static bool IsDev(string id) { return id != null && Regex.IsMatch(id, "^[0-9a-f]{12}$"); }
        public static string[] Files(string folder)
        {
            if (!Directory.Exists(folder)) throw new DirectoryNotFoundException("папка не найдена. Проверь, запущено ли облако");
            string d = Path.Combine(folder, Folder); return Directory.Exists(d) ? Directory.GetFiles(d, "*" + Ext).Where(f => IsDev(Path.GetFileNameWithoutExtension(f))).Take(60).ToArray() : new string[0];
        }
        public static byte[] Bytes(string f)
        {
            using (var s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) { if (s.Length > 40 << 20) throw new InvalidDataException("файл слишком большой"); using (var m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); } }
        }
        public static void Write(string folder, string id, byte[] data)
        {
            string to = FileOf(folder, id); if (!Directory.Exists(folder)) throw new DirectoryNotFoundException("папка не найдена. Проверь, запущено ли облако");
            if (!Directory.Exists(Path.GetDirectoryName(to)))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(to));
                File.WriteAllText(Path.Combine(Path.GetDirectoryName(to), "Что это.txt"), "Здесь TenseiM хранит твои закладки, историю и настройки в зашифрованном виде, чтобы они были одинаковыми на всех твоих компьютерах.\r\nУ каждого компьютера свой файл. Без секретной фразы или пароля его не открыть.\r\nЕсли синхронизация больше не нужна, папку можно удалить: на самих компьютерах всё останется.\r\n", new UTF8Encoding(true));
            }
            for (int i = 0; ; i++) try { using (var s = new FileStream(to, FileMode.OpenOrCreate, FileAccess.Write, FileShare.Read)) { s.Write(data, 0, data.Length); s.SetLength(data.Length); } return; } catch (IOException) { if (i == 3) throw; Thread.Sleep(250); }
        }
        // Профиль удаляют: его файл из общей папки тоже уходит
        public static void Leave(string profile)
        {
            try
            {
                var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(profile, "sync.json"))); object id, folder;
                if (d.TryGetValue("id", out id) && IsDev(id as string) && d.TryGetValue("folder", out folder) && folder is string) File.Delete(FileOf((string)folder, (string)id));
            }
            catch { }
        }

        // Облачные папки, которые уже есть на компьютере
        public static List<KeyValuePair<string, string>> Clouds()
        {
            var l = new List<KeyValuePair<string, string>>(); Action<string, string> add = (n, p) => { try { if (!string.IsNullOrEmpty(p) && Directory.Exists(p) && !l.Any(x => string.Equals(x.Value, p, StringComparison.OrdinalIgnoreCase))) l.Add(new KeyValuePair<string, string>(n, p)); } catch { } };
#if TEST
            string t = Environment.GetEnvironmentVariable("TENSEIM_CLOUD"); if (t != null) add("Тестовое облако", t);
#else
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            try { using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\OneDrive\Accounts")) if (k != null) foreach (string n in k.GetSubKeyNames()) using (var a = k.OpenSubKey(n)) add("OneDrive", a.GetValue("UserFolder") as string); } catch { }
            add("OneDrive", Environment.GetEnvironmentVariable("OneDrive"));
            try { foreach (DriveInfo d in DriveInfo.GetDrives()) if (d.DriveType == DriveType.Fixed && d.IsReady && d.VolumeLabel.StartsWith("Google Drive")) foreach (string n in new[] { "Мой диск", "My Drive" }) add("Google Диск", Path.Combine(d.Name, n)); } catch { }
            foreach (string n in new[] { "Мой диск", "My Drive", "Google Drive", "Google Диск" }) add("Google Диск", Path.Combine(home, n));
            foreach (string n in new[] { "YandexDisk", "Yandex.Disk", "Яндекс.Диск" }) add("Яндекс Диск", Path.Combine(home, n));
            add("Dropbox", Path.Combine(home, "Dropbox"));
#endif
            return l;
        }
    }

    partial class Shell
    {
        string syncSaid = ""; // последняя ошибка, уже попавшая в отчёт
        Ledger book; bool syncOn, syncBusy, syncDirty, syncJoin, syncFresh, histDirty; string syncId = "", syncName = "", syncDir = "", syncPhrase, syncErr = "", syncHash = ""; byte[] syncSalt, syncKey; int syncRounds; double syncAt, syncWrote, syncHistAt;
        bool syMarks = true, syHist = true, sySet = true, syTabs = true, syExt = true;
        readonly Dictionary<string, SyncBook.Doc> docs = new Dictionary<string, SyncBook.Doc>(); readonly Dictionary<string, string> docStamp = new Dictionary<string, string>(); readonly Dictionary<string, double> syncSent = new Dictionary<string, double>();
        List<KeyValuePair<string, string>> clouds = new List<KeyValuePair<string, string>>();
        static double Ms() { return Math.Floor((DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds); }
        static JavaScriptSerializer BigJs() { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 60 }; }

        void ReadSync()
        {
            var d = Read<Dictionary<string, object>>("sync.json"); if (d == null) { syncName = CleanName(Environment.MachineName + (me == "main" ? "" : " · " + meName)); return; }
            syncId = Str(d, "id", ""); syncName = CleanName(Str(d, "name", Environment.MachineName)); syncDir = Str(d, "folder", ""); syncRounds = (int)Num(d, "rounds", Vault.Rounds);
            syMarks = Bool(d, "marks", true); syHist = Bool(d, "hist", true); sySet = Bool(d, "set", true); syTabs = Bool(d, "tabs", true); syExt = Bool(d, "ext", true);
            if (!SyncBook.IsDev(syncId)) syncId = "";
            if (!Bool(d, "on", false)) return;
            syncPhrase = Vault.Show(Str(d, "phrase", "")); try { syncSalt = Convert.FromBase64String(Str(d, "salt", "")); } catch { }
            if (syncPhrase == null || syncSalt == null || syncSalt.Length != 16 || syncId == "" || syncRounds < 100000) { syncId = ""; syncPhrase = null; syncErr = "Windows переустановлена, или профиль приехал с другого компьютера. Подключи синхронизацию заново"; return; } // Windows не отдаёт фразу чужому компьютеру
            syncJoin = Bool(d, "join", false); syncMine = Bool(d, "mine", false); marksJoin = Bool(d, "marksJoin", false); syncOn = true;
            var s = Read<Dictionary<string, object>>("sync-state.json"); book = s == null ? new Ledger() : Ledger.In(s, x => x); if (s == null) syncJoin = syncFresh = true; else if (Num(s, "cleared", 0) > Ms() + 864e5) book.Cleared = Ms(); // чистили при убежавших часах
            // Закладки не прочитались: берём общие, а не рассылаем всем удаление
            if (!File.Exists(Path.Combine(dir, "bookmarks.json")) && book.Marks.Any(x => x.Value.V != null) || marksLost || lost.Contains("settings.json") || !File.Exists(Path.Combine(dir, "settings.json"))) { book = new Ledger(); syncJoin = syncFresh = true; syncMine = false; }
            syncDirty = true;
        }
        bool marksLost;
        static string CleanName(string s) { s = Regex.Replace(s ?? "", @"[\p{C}\s]+", " ").Trim(); return s == "" ? "Компьютер" : Cut(s, 40); }
        void SaveSync()
        {
            Save("sync.json", new { on = syncOn, id = syncId, name = syncName, folder = syncDir, phrase = syncOn ? Vault.Hide(syncPhrase) : "", salt = syncOn ? Convert.ToBase64String(syncSalt) : "", rounds = syncRounds, join = syncJoin, mine = syncMine, marksJoin = marksJoin, marks = syMarks, hist = syHist, set = sySet, tabs = syTabs, ext = syExt });
        }
        bool syncMine, marksJoin; // оформление оставить своё; закладки снова включили, их надо объединить
        void SaveBook() { if (book != null) Save("sync-state.json", book.Out(true, true, true, true)); }

        Dictionary<string, object> CleanMark(Dictionary<string, object> x)
        {
            string u = Str(x, "u", ""); if (!Regex.IsMatch(u, "^https?://", RegexOptions.IgnoreCase) || u.Length > 8000) return null;
            return TidyMark(x);
        }

        void SyncTick() { if (syncOn && (syncDirty || slowTicks % 6 == 0)) SyncNow(false); }

        async void SyncNow(bool force)
        {
            if (!syncOn || syncBusy || !uiReady) return; syncBusy = true; if (force) PostSync(); int run = syncRun;
            try
            {
                if (syncKey == null) { string p = syncPhrase; byte[] s = syncSalt; int r = syncRounds; byte[] k = await Task.Run(() => Vault.Key(p, s, r)); if (run != syncRun) return; syncKey = k; }
                var fresh = await Task.Run(() => ReadDocs(syncDir, syncKey, syncSalt)); if (run != syncRun || !uiReady) return;
                if (swapSalt != null)
                {
                    // Второй компьютер с тем же паролем начал свою копию раньше, чем облако принесло нашу. Сводим обе в одну.
                    syncSalt = swapSalt; syncKey = swapKey; syncRounds = swapRounds; swapSalt = null; lock (docs) { docs.Clear(); docStamp.Clear(); } syncHash = ""; SaveSync(); syncDirty = true;
                    fresh = await Task.Run(() => ReadDocs(syncDir, syncKey, syncSalt)); if (run != syncRun || !uiReady) return;
                }
                SyncMerge(fresh);
                if (force || syncDirty || histDirty && Ms() - syncHistAt > 120000 || Ms() - syncWrote > 1200000) { var body = SyncBody(); syncDirty = false; if (histDirty) { histDirty = false; syncHistAt = Ms(); } string mine = SyncBook.FileOf(syncDir, syncId); bool wrote = await Task.Run(() => SyncWrite(body)); if (run != syncRun) { if (mine == syncGone) File.Delete(mine); return; } if (wrote) syncWrote = Ms(); }
                syncAt = Ms(); syncErr = "";
            }
            catch (Exception ex) { if (run == syncRun) { syncDirty = true; syncErr = ex is UnauthorizedAccessException ? "нет прав на запись в эту папку" : ex.Message.TrimEnd('.'); if (syncErr != syncSaid) Fault("Синхронизация: " + (syncSaid = syncErr)); } }
            finally { if (run == syncRun) syncBusy = false; PostSync(); }
        }
        int syncRun; string syncGone; byte[] swapSalt, swapKey; int swapRounds; readonly HashSet<string> saltSeen = new HashSet<string>();
        // Чужая соль, но фраза та же: побеждает меньшая соль, поэтому оба компьютера без сговора выберут одну
        void TrySwap(byte[] raw, byte[] s, int r, byte[] mine)
        {
            string p = syncPhrase, id = r + Convert.ToBase64String(s); if (p == null || saltSeen.Count >= 12 || string.CompareOrdinal(BitConverter.ToString(s), BitConverter.ToString(mine)) >= 0 || !saltSeen.Add(id)) return;
            byte[] k = Vault.Key(p, s, r); if (Vault.Open(raw, k) != null) { swapKey = k; swapRounds = r; swapSalt = s; }
        }

        // Читаем только изменившиеся файлы. Чужую соль пропускаем: это другой набор устройств в той же папке.
        List<SyncBook.Doc> ReadDocs(string folder, byte[] key, byte[] salt)
        {
            var res = new List<SyncBook.Doc>(); var seen = new HashSet<string>(); string broken = null;
            foreach (string f in SyncBook.Files(folder))
            {
                string id = Path.GetFileNameWithoutExtension(f); seen.Add(id); if (id == syncId && !syncFresh) continue;
                var i = new FileInfo(f); string stamp = i.Length + ":" + i.LastWriteTimeUtc.Ticks, was; lock (docs) if (docStamp.TryGetValue(id, out was) && was == stamp) continue;
                byte[] raw, s; int r; try { raw = SyncBook.Bytes(f); } catch (IOException) { continue; } // облако ещё докачивает файл
                if (!Vault.Peek(raw, out s, out r) || !s.SequenceEqual(salt)) { if (s != null && s.Length == 16 && id != syncId) TrySwap(raw, s, r, salt); lock (docs) { docStamp[id] = stamp; docs.Remove(id); } continue; }
                string text = Vault.Open(raw, key); if (text == null) { broken = id; continue; }
                var d = BigJs().Deserialize<Dictionary<string, object>>(text); if (Str(d, "dev", "") != id) { broken = id; continue; } // файл подложили под чужим именем
                var doc = new SyncBook.Doc { Id = id, Name = CleanName(Str(d, "name", "")), At = Num(d, "at", 0), Book = Ledger.In(d, CleanMark), Hist = Rows3(d, "hist"), Pics = new Dictionary<string, string>() };
                foreach (var t in News.L(d.ContainsKey("tabs") ? d["tabs"] : null).OfType<Dictionary<string, object>>().Take(200)) { string u = Str(t, "u", ""); if (Regex.IsMatch(u, "^https?://", RegexOptions.IgnoreCase) && u.Length < 8000) doc.Tabs.Add(new { u = u, t = Cut(Str(t, "t", u), 200) }); }
                foreach (var t in News.L(d.ContainsKey("ext") ? d["ext"] : null).OfType<Dictionary<string, object>>().Take(100)) { string x = Str(t, "id", ""); if (Regex.IsMatch(x, "^[a-p]{32}$")) doc.Exts.Add(new Dictionary<string, object> { { "id", x }, { "name", Cut(Str(t, "name", x), 80) } }); }
                foreach (var p in d.ContainsKey("pics") ? d["pics"] as Dictionary<string, object> ?? new Dictionary<string, object>() : new Dictionary<string, object>()) if (p.Value is string && Regex.IsMatch(p.Key, @"^m-\d+\.png$")) doc.Pics[p.Key] = (string)p.Value;
                res.Add(doc); lock (docs) { docStamp[id] = stamp; if (id != syncId) docs[id] = doc; }
            }
            lock (docs) foreach (string id in docStamp.Keys.Where(x => !seen.Contains(x)).ToList()) { docStamp.Remove(id); docs.Remove(id); }
            if (broken != null) { string b = broken; BeginInvoke((Action)(() => Fault("Синхронизация: файл устройства не прошёл проверку"))); }
            return res;
        }
        static List<object[]> Rows3(Dictionary<string, object> d, string k) { return News.L(d.ContainsKey(k) ? d[k] : null).OfType<IEnumerable>().Select(x => x.Cast<object>().ToArray()).Where(x => x.Length == 3 && x[0] is string).Take(6000).ToList(); }
        static string HistKey(string u, double d) { return ((long)d) + "|" + u; }

        // Всё на главном потоке: за это время человек не успеет ничего изменить
        void SyncMerge(List<SyncBook.Doc> fresh)
        {
            double now = Ms(); bool ch = false;
            bool join = syncJoin || marksJoin; if (!join) ch |= book.Settle(now);
            foreach (var d in fresh) book.Max = Math.Max(book.Max, d.Book.Max); // своё новое всегда позже чужого старого, даже если часы на компьютерах расходятся
            if (syMarks) ch |= book.ReadMarks(bookmarks.Where(b => CleanMark(b) != null).ToList(), now, join);
            if (sySet) ch |= book.ReadSet(settings, now, syncJoin && !syncMine);
            bool other = false; foreach (var d in fresh) other |= book.Merge(d.Book, now, syMarks);
            if (join) ch |= book.Settle(now);
            if (syMarks && other)
            {
                foreach (var d in fresh) foreach (var p in d.Pics) try { string f = Path.Combine(FavDir, p.Key); if (File.Exists(f) || p.Value.Length > 600000) continue; byte[] b = Convert.FromBase64String(p.Value); if (b.Length > 8 && b[0] == 0x89 && b[1] == 0x50) File.WriteAllBytes(f, b); } catch { }
                var next = book.Live(); next.AddRange(bookmarks.Where(b => CleanMark(b) == null)); // закладки на файлы этого компьютера остаются здесь
                if (Ledger.Canon(next) != Ledger.Canon(bookmarks)) { bookmarks = next; Save("bookmarks.json", bookmarks.ToArray()); Post(new { t = "bookmarks", list = bookmarks }); }
            }
            if (syHist)
            {
                bool hist = history.RemoveAll(h => { double d = Num(h, "d", 0); return d <= book.Cleared || book.Gone.Count > 0 && book.Gone.ContainsKey(HistKey(Str(h, "u", ""), d)); }) > 0, less = hist;
                if (fresh.Any(d => d.Hist.Count > 0))
                {
                    var have = new HashSet<string>(history.Select(h => HistKey(Str(h, "u", ""), Num(h, "d", 0)))); int n = 0;
                    foreach (var d in fresh) foreach (var r in d.Hist)
                        {
                            string u = (string)r[0]; double at; try { at = Convert.ToDouble(r[2]); } catch { continue; }
                            string k = HistKey(u, at); if (at <= book.Cleared || at > now + 86400000 || u.Length > 8000 || !u.StartsWith("http") || book.Gone.ContainsKey(k) || !have.Add(k)) continue;
                            history.Add(new Dictionary<string, object> { { "u", u }, { "t", Cut(r[1] as string ?? u, 300) }, { "d", at } }); n++;
                        }
                    if (n > 0) { var all = history.OrderBy(h => Num(h, "d", 0)).ToList(); history.Clear(); history.AddRange(all.Skip(Math.Max(0, all.Count - 5000))); hist = true; }
                }
                if (hist) { topCache = null; saveHistory = true; } if (less) { saveHistory = false; Save("history.json", history.ToArray()); DropTwin("history.json"); } // стёртое не должно остаться в прежней копии
                RingBefore(book.Cleared);
            }
            foreach (var d in fresh) { d.Book = null; d.Hist = null; d.Pics = null; }
            if (syncJoin || marksJoin && syMarks) { syncJoin = syncMine = marksJoin = false; ch = true; SaveSync(); } syncFresh = false;
            if (sySet)
            {
                var want = new Dictionary<string, object>(); double sent;
                foreach (var p in book.Pending(settings)) { double at = book.Set[p.Key].M; if (syncSent.TryGetValue(p.Key, out sent) && sent == at) continue; syncSent[p.Key] = at; want[p.Key] = p.Value; }
                if (want.Count > 0) Post(new { t = "syncSet", set = want });
            }
            if (ch) syncDirty = true;
            if (ch || other) { book.Trim(now); SaveBook(); }
        }

        Dictionary<string, object> SyncBody()
        {
            var d = book.Out(syMarks, sySet, syHist, false); d["v"] = 1; d["dev"] = syncId; d["name"] = syncName;
            if (syHist) d["hist"] = history.Skip(Math.Max(0, history.Count - 3000)).Select(h => new object[] { Str(h, "u", ""), Str(h, "t", ""), Num(h, "d", 0) }).Where(r => ((string)r[0]).StartsWith("http")).ToArray();
            if (syTabs) d["tabs"] = tabs.Where(t => !t.Private && t.Url.StartsWith("http")).Take(200).Select(t => new { u = t.Url, t = t.Title }).ToArray();
            if (syExt) d["ext"] = exts.Select(x => new { id = x.Id, name = x.Name }).ToArray();
            if (syMarks) d["pics"] = bookmarks.Select(b => Str(b, "p", "")).Where(p => p != "").Distinct().ToArray();
            return d;
        }

        // Пишем, только если что-то изменилось или пора отметиться
        bool SyncWrite(Dictionary<string, object> d)
        {
            object names; int total = 0; var pics = new Dictionary<string, object>();
            if (d.TryGetValue("pics", out names)) { foreach (string p in (string[])names) try { byte[] b = File.ReadAllBytes(Path.Combine(FavDir, p)); if (b.Length > 400000 || (total += b.Length) > 4000000) continue; pics[p] = Convert.ToBase64String(b); } catch { } d["pics"] = pics; }
            string text = BigJs().Serialize(d), hash; using (var h = SHA256.Create()) hash = Convert.ToBase64String(h.ComputeHash(Encoding.UTF8.GetBytes(text)));
            if (hash == syncHash && Ms() - syncWrote < 1200000 && File.Exists(SyncBook.FileOf(syncDir, syncId))) return false;
            d["at"] = Ms(); SyncBook.Write(syncDir, syncId, Vault.Seal(BigJs().Serialize(d), syncKey, syncSalt, syncRounds)); syncHash = hash; return true;
        }

        void SyncClosing()
        {
            if (!syncOn || syncKey == null || book == null || syncJoin || marksJoin || syncBusy || !(syncDirty || histDirty)) return;
            try { SyncMerge(new List<SyncBook.Doc>()); var body = SyncBody(); Task.Run(() => SyncWrite(body)).Wait(4000); } catch { }
        }

        void SyncForget(string u, double d) { if (syncOn && syHist) { book.Gone[HistKey(u, d)] = book.Tick(Ms()); syncDirty = true; SaveBook(); } }
        void SyncWipe() { if (syncOn && syHist) { book.Cleared = Ms() - (Math.Abs(Web.Skew) > 2 ? Web.Skew * 60000.0 : 0); book.Gone.Clear(); syncDirty = true; SaveBook(); } }

        void PostSync()
        {
            object[] devs, other;
            lock (docs)
            {
                devs = docs.Values.OrderByDescending(d => d.At).Select(d => (object)new { id = d.Id, name = d.Name, at = d.At, tabs = syTabs ? d.Tabs : new List<object>() }).ToArray(); var mine = new HashSet<string>(exts.Select(x => x.Id));
                other = syExt ? docs.Values.SelectMany(d => d.Exts).Cast<Dictionary<string, object>>().Where(x => !mine.Contains(Str(x, "id", ""))).GroupBy(x => Str(x, "id", "")).Select(g => (object)g.First()).ToArray() : new object[0];
            }
            Post(new { t = "sync", on = syncOn, busy = syncBusy, at = syncAt, error = syncErr, name = syncName, folder = syncDir, devs = devs, exts = other, marks = syMarks, hist = syHist, set = sySet, tabs = syTabs, ext = syExt, acc = AccSync, had = syncId != "", clouds = clouds.Select(c => new { name = c.Key, path = c.Value }).ToArray(), mail = accMail, mailOn = Mail.Ready });
        }

        async void SyncCommand(string cmd, Dictionary<string, object> m)
        {
            try
            {
                if (cmd == "sync") { var was = clouds.Where(c => c.Key == "Своя папка").ToList(); var l = await Task.Run(() => SyncBook.Clouds()); l.AddRange(was); clouds = l; PostSync(); }
                else if (cmd == "syncPick")
                {
                    using (var d = new FolderBrowserDialog { Description = "Папка, которую облако копирует на другие компьютеры" })
                        if (d.ShowDialog(this) == DialogResult.OK) { clouds.RemoveAll(c => c.Key == "Своя папка"); clouds.Add(new KeyValuePair<string, string>("Своя папка", d.SelectedPath)); }
                    PostSync();
                }
                else if (cmd == "syncPhrase") Post(new { t = "syncPhrase", text = syncOn && !syncPhrase.StartsWith("acc:") ? syncPhrase : syncOn ? "" : Vault.NewPhrase(), mine = syncOn });
                else if (cmd == "syncStart")
                {
                    bool acc = Bool(m, "acc", false); if (acc && accPhrase == null) return;
                    await SyncStart((int)Num(m, "cloud", -1), acc ? accPhrase : Str(m, "phrase", "").Replace("acc:", ""), acc ? !accReg : Bool(m, "join", false), Bool(m, "anew", false), Bool(m, "mine", false), acc);
                    if (acc && AccSync) { accStep = "in"; PostAcc(); }
                }
                else if (cmd == "syncNow") SyncNow(true);
                else if (cmd == "syncOff") SyncOff(Bool(m, "wipe", false));
                else if (cmd == "syncName") { syncName = CleanName(Str(m, "name", "")); if (syncOn) { SaveSync(); syncDirty = true; } PostSync(); }
                else if (cmd == "syncOpt") { bool on = Bool(m, "on", true); switch (Str(m, "k", "")) { case "marks": if (on && !syMarks && syncOn && book != null) { book.Marks.Clear(); book.Order.Clear(); book.OrderM = 0; marksJoin = true; lock (docs) docStamp.Clear(); KeepCopy(true); } syMarks = on; break; case "hist": syHist = on; break; case "set": sySet = on; break; case "tabs": syTabs = on; break; case "ext": syExt = on; break; } SaveSync(); syncDirty = true; PostSync(); }
                else if (cmd == "syncDrop") { string id = Str(m, "dev", ""); if (syncOn && SyncBook.IsDev(id) && id != syncId) { string f = SyncBook.FileOf(syncDir, id); await Task.Run(() => File.Delete(f)); lock (docs) { docs.Remove(id); docStamp.Remove(id); } } PostSync(); }
            }
            catch (Exception ex) { string say = ex.Message.TrimEnd('.'); if (!syncOn) { syncErr = say; syncBusy = false; } PostSync(); Post(new { t = "syncFail", text = say, anew = ex is OtherSync }); }
        }
        class OtherSync : Exception { public OtherSync(string s) : base(s) { } } // в папке пусто или чужое: можно начать здесь заново
        // Ключ синхронизации действительно от аккаунта, а не от секретной фразы
        bool AccSync { get { return syncOn && syncPhrase != null && syncPhrase.StartsWith("acc:"); } }

        // Подключение: новая копия или присоединение к той, что уже лежит в папке
        async Task SyncStart(int cloud, string phrase, bool join, bool anew, bool mine, bool move)
        {
            for (int i = 0; move && syncOn && syncBusy && i < 100; i++) await Task.Delay(100); // переходим с фразы на аккаунт: дать закончить текущую запись
            if (syncOn && (!move || syncPhrase == phrase) || syncBusy) return; syncGone = null; if (cloud < 0 || cloud >= clouds.Count) throw new Exception("выбери папку");
            if (!phrase.StartsWith("acc:") && Vault.Norm(phrase).Length < 12) throw new Exception(join ? "фраза слишком короткая. Проверь, всё ли скопировано" : "нужна фраза хотя бы из 12 букв и цифр");
            string folder = clouds[cloud].Value; syncBusy = true; syncErr = ""; PostSync(); byte[] key = null, salt = null; int rounds = Vault.Rounds;
            try
            {
                await Task.Run(() =>
                {
                    var keys = new Dictionary<string, byte[]>(); bool any = false, wait = false;
                    foreach (string f in SyncBook.Files(folder))
                    {
                        if (syncOn && Path.GetFileNameWithoutExtension(f) == syncId) continue; // свой файл под прежней фразой
                        byte[] raw, s; int r; try { raw = SyncBook.Bytes(f); } catch (IOException) { wait = true; continue; }
                        if (!Vault.Peek(raw, out s, out r) || syncOn && s.SequenceEqual(syncSalt)) continue; any = true; string sk = r + Convert.ToBase64String(s); byte[] k;
                        if (!keys.TryGetValue(sk, out k)) { if (keys.Count >= 12) continue; keys[sk] = k = Vault.Key(phrase, s, r); }
                        if (Vault.Open(raw, k) == null) continue; key = k; salt = s; rounds = r; break;
                    }
                    if (key == null && !anew)
                    {
                        if (wait) throw new OtherSync("облако ещё качает сюда данные TenseiM. Подожди минуту и нажми снова");
                        if (join && any) throw new Exception(phrase.StartsWith("acc:") ? "почта или пароль не подошли к данным в этой папке" : "фраза не подошла. Проверь её и папку");
                        if (join) throw new OtherSync("в этой папке нет данных TenseiM. Если они есть на другом компьютере, подожди, пока облако их скачает. А если это первый компьютер, начни отсюда");
                        if (any) throw new OtherSync("в этой папке уже есть синхронизация TenseiM с другим паролем или фразой. Если это твой второй компьютер, введи те же, что на первом");
                    }
                    if (key == null) { salt = Vault.Rnd(16); rounds = Vault.Rounds; key = Vault.Key(phrase, salt, rounds); }
                });
                KeepCopy(true); if (syncOn) { string was = SyncBook.FileOf(syncDir, syncId); SyncOff(false); if (was != SyncBook.FileOf(folder, syncId)) try { File.Delete(was); } catch { } }
                if (syncId == "") syncId = BitConverter.ToString(Vault.Rnd(6)).Replace("-", "").ToLowerInvariant();
                syncRun++; syncDir = folder; syncPhrase = phrase; syncSalt = salt; syncKey = key; syncRounds = rounds; book = new Ledger(); lock (docs) { docs.Clear(); docStamp.Clear(); } syncSent.Clear(); saltSeen.Clear(); swapSalt = null; syncHash = ""; syncWrote = 0;
                // Лежит только свой прежний файл: здесь данные новее, поэтому главные они, а не старая копия
                syncJoin = SyncBook.Files(folder).Any(f => { byte[] s; int r; try { return Path.GetFileNameWithoutExtension(f) != syncId && Vault.Peek(SyncBook.Bytes(f), out s, out r) && s.SequenceEqual(salt); } catch { return false; } });
                syncFresh = false; syncMine = syncJoin && mine; marksJoin = false; syncOn = true; SaveSync();
            }
            finally { syncBusy = false; }
            Post(new { t = "syncDone", join = syncJoin }); SyncNow(true);
        }

        void SyncOff(bool wipe)
        {
            if (!syncOn) return; string f = SyncBook.FileOf(syncDir, syncId); syncRun++; syncBusy = false; syncOn = false; syncKey = null; syncPhrase = null; book = null; syncErr = ""; syncAt = 0; lock (docs) { docs.Clear(); docStamp.Clear(); }
            if (wipe) syncGone = f; if (wipe) Task.Run(() => { try { File.Delete(f); } catch (Exception) { try { BeginInvoke((Action)(() => Toast("Копия в облаке не удалилась. Удали сам папку TenseiM-Sync в своём облаке"))); } catch { } } }); SaveSync();
            saver = saver.ContinueWith(_ => { try { File.Delete(Path.Combine(dir, "sync-state.json")); } catch { } }); PostSync();
        }
    }
}
