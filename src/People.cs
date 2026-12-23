// Профили: у каждого своя папка, а значит свои закладки, история, входы на сайты и оформление. Каждый профиль работает отдельным окном.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace TenseiM
{
    static class People
    {
        public class One { public string Id, Name, Pic; public int Hue; }
        const string Home = "people", File1 = "people.json", Photo = "avatar.webp";
        static readonly string[] Pics = { "", "game", "spark", "moon", "brush", "star", "mask", "sound", "home", "code", "photo" };

        // Своя картинка лежит в папке профиля и удаляется вместе с ним. Страница присылает готовый WebP, всё остальное не принимаем
        static bool IsPhoto(byte[] b) { return b.Length > 16 && b.Length <= 400 * 1024 && Encoding.ASCII.GetString(b, 0, 4) == "RIFF" && Encoding.ASCII.GetString(b, 8, 4) == "WEBP"; }
        public static string PhotoOf(string dir)
        {
            try { FileInfo f = new FileInfo(Path.Combine(dir, Photo)); if (!f.Exists || f.Length > 400 * 1024) return ""; byte[] b = File.ReadAllBytes(f.FullName); return IsPhoto(b) ? "data:image/webp;base64," + Convert.ToBase64String(b) : ""; } catch { return ""; }
        }
        public static void SetPhoto(string dir, string img)
        {
            string f = Path.Combine(dir, Photo), head = "data:image/webp;base64,"; if (string.IsNullOrEmpty(img)) { try { File.Delete(f); } catch { } return; }
            byte[] b; try { if (!img.StartsWith(head) || img.Length > 600 * 1024) throw new FormatException(); b = Convert.FromBase64String(img.Substring(head.Length)); } catch (FormatException) { throw new Exception("картинка не подошла"); }
            if (!IsPhoto(b)) throw new Exception("картинка не подошла");
            File.WriteAllBytes(f + ".tmp", b); if (File.Exists(f)) File.Replace(f + ".tmp", f, null); else File.Move(f + ".tmp", f);
        }

        static bool IsId(string s) { return s != null && Regex.IsMatch(s, "^p[0-9a-f]{8}$"); }
        // Папка основного профиля: в ней же лежит список остальных
        public static string HomeOf(string dir)
        {
            dir = dir.TrimEnd('\\'); string up = Path.GetDirectoryName(dir);
            return up != null && Path.GetFileName(up) == Home && IsId(Path.GetFileName(dir)) ? Path.GetDirectoryName(up) : dir;
        }
        public static string IdOf(string dir) { return HomeOf(dir) == dir.TrimEnd('\\') ? "main" : Path.GetFileName(dir.TrimEnd('\\')); }
        public static string DirOf(string main, string id) { return id == "main" ? main : IsId(id) ? Path.Combine(main, Home, id) : null; }
        public static string Key(string dir) { return "TenseiM-" + dir.ToLowerInvariant().GetHashCode().ToString("x"); }
        public static bool IsOpen(string dir) { Mutex m; try { if (!Mutex.TryOpenExisting(Key(dir), out m)) return false; m.Dispose(); return true; } catch { return false; } }

        static string Tidy(string s, string def) { s = Regex.Replace(s ?? "", @"[\p{C}\s]+", " ").Trim(); if (s.Length > 30) s = s.Substring(0, 30).Trim(); return s == "" ? def : s; }
        static Dictionary<string, object> Raw(string main)
        {
            string f = Path.Combine(main, File1);
            foreach (string x in new[] { f, f + ".bak" }) // испортился сам список: имена и значки берём из прежнего
                for (int i = 0; i < 10; i++)
                    try { if (!File.Exists(x)) break; var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(x)); if (d != null && d.ContainsKey("list")) return d; break; }
                    catch (IOException) { Thread.Sleep(80); }
                    catch { break; }
            return new Dictionary<string, object>();
        }
        static bool Good(string f) { try { var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(f)); return d != null && d.ContainsKey("list"); } catch { return false; } }
        static string S(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? o as string : null; }

        public static List<One> List(string main) { return List(main, Raw(main)); }
        static List<One> List(string main, Dictionary<string, object> raw)
        {
            var res = new List<One>(); object l; raw.TryGetValue("list", out l);
            foreach (var d in ((l as IEnumerable) ?? new object[0]).OfType<Dictionary<string, object>>())
            {
                string id = S(d, "id"), dir = DirOf(main, id ?? ""); if (dir == null || !Directory.Exists(dir) || res.Any(x => x.Id == id)) continue;
                object h; int hue = d.TryGetValue("hue", out h) && h is int ? (int)h : 0; string pic = S(d, "pic") ?? "";
                res.Add(new One { Id = id, Name = Tidy(S(d, "name"), "Профиль"), Hue = Math.Max(0, Math.Min(7, hue)), Pic = Pics.Contains(pic) ? pic : "" });
            }
            if (!res.Any(x => x.Id == "main")) res.Insert(0, new One { Id = "main", Name = "Основной", Hue = 0, Pic = "spark" });
            // Список испорчен или потерян, а папки целы: профиль всё равно виден
            try { if (Directory.Exists(Path.Combine(main, Home))) foreach (string d in Directory.GetDirectories(Path.Combine(main, Home))) { string id = Path.GetFileName(d); if (IsId(id) && !res.Any(x => x.Id == id)) res.Add(new One { Id = id, Name = "Профиль " + (res.Count + 1), Hue = res.Count % 8, Pic = "" }); } } catch { }
            return res;
        }

        // Окна профилей — разные программы, поэтому список меняют по очереди
        static void Change(string main, Action<List<One>, Dictionary<string, object>> act)
        {
            using (Mutex m = new Mutex(false, Key(main) + "-list"))
            {
                bool mine = false; try { mine = m.WaitOne(3000); } catch (AbandonedMutexException) { mine = true; }
                try
                {
                    var raw = Raw(main); var list = List(main, raw); act(list, raw);
                    raw["list"] = list.Select(x => new { id = x.Id, name = x.Name, hue = x.Hue, pic = x.Pic }).ToArray();
                    string f = Path.Combine(main, File1), tmp = f + ".tmp"; File.WriteAllText(tmp, new JavaScriptSerializer().Serialize(raw), new UTF8Encoding(false));
                    if (File.Exists(f)) File.Replace(tmp, f, Good(f) ? f + ".bak" : null); else File.Move(tmp, f);
                }
                finally { if (mine) m.ReleaseMutex(); }
            }
        }

        public static One Create(string main, string name, int hue, string pic)
        {
            One o = new One { Id = "p" + Guid.NewGuid().ToString("N").Substring(0, 8), Hue = Math.Max(0, Math.Min(7, hue)), Pic = Pics.Contains(pic) ? pic : "" };
            Change(main, (l, raw) =>
            {
                if (l.Count >= 20) throw new Exception("больше 20 профилей не поместится");
                string n = Tidy(name, "Профиль " + (l.Count + 1)), base1 = n; for (int i = 2; l.Any(x => string.Equals(x.Name, n, StringComparison.OrdinalIgnoreCase)); i++) n = base1 + " " + i;
                o.Name = n; Directory.CreateDirectory(DirOf(main, o.Id)); try { File.WriteAllText(Path.Combine(DirOf(main, o.Id), "lang.txt"), Lang.Code); } catch { } l.Add(o); // новый профиль говорит на том же языке
            });
            return o;
        }
        public static void Edit(string main, string id, string name, int hue, string pic) { Change(main, (l, raw) => { One o = l.FirstOrDefault(x => x.Id == id); if (o == null) return; o.Name = Tidy(name, o.Name); o.Hue = Math.Max(0, Math.Min(7, hue)); if (Pics.Contains(pic)) o.Pic = pic; }); }

        // Сначала папка переименовывается: если она занята, ничего не пропадёт наполовину
        public static void Drop(string main, string id)
        {
            string dir = DirOf(main, id); if (dir == null || id == "main") throw new Exception("основной профиль удалить нельзя");
            if (IsOpen(dir)) throw new Exception("сначала закрой окно этого профиля");
            string old = Path.Combine(main, Home, "del-" + Guid.NewGuid().ToString("N").Substring(0, 8));
            if (Directory.Exists(dir)) try { Directory.Move(dir, old); } catch (IOException) { throw new Exception("профиль ещё закрывается, подожди несколько секунд"); }
            Change(main, (l, raw) => { l.RemoveAll(x => x.Id == id); if (S(raw, "last") == id) raw["last"] = "main"; });
            Sweep(main);
        }
        public static void Sweep(string main)
        {
            Task.Run(() => { try { string h = Path.Combine(main, Home); if (Directory.Exists(h)) foreach (string d in Directory.GetDirectories(h, "del-*")) try { Directory.Delete(d, true); } catch { } } catch { } });
        }

        public static string Last(string main) { try { string id = S(Raw(main), "last"), dir = id == null ? null : DirOf(main, id); return dir != null && Directory.Exists(dir) ? dir : main; } catch { return main; } }
        public static void SetLast(string main, string id) { try { if ((S(Raw(main), "last") ?? "main") != id) Change(main, (l, raw) => raw["last"] = id); } catch { } }
    }

    partial class Shell
    {
        string peopleHome, me, meTitle = "", meName = "";
        void ReadMe() { peopleHome = People.HomeOf(dir); me = People.IdOf(dir); NameMe(People.List(peopleHome)); People.Sweep(peopleHome); }
        void NameMe(List<People.One> l) { var o = l.FirstOrDefault(x => x.Id == me); meName = o == null ? "" : o.Name; meTitle = o == null || l.Count < 2 ? "" : " (" + o.Name + ")"; } // на панели задач видно, чьё это окно

        async void SendWho()
        {
            var pics = new Dictionary<string, string>();
            var l = await Task.Run(() => { var r = People.List(peopleHome); foreach (var x in r) if (x.Pic == "photo") pics[x.Id] = People.PhotoOf(People.DirOf(peopleHome, x.Id)); return r; }); string was = meTitle; NameMe(l); if (was != meTitle) Dirty();
            Post(new { t = "who", me = me, list = l.Select(x => new { id = x.Id, name = x.Name, hue = x.Hue, pic = x.Pic, img = pics.ContainsKey(x.Id) ? pics[x.Id] : "", open = x.Id == me || People.IsOpen(People.DirOf(peopleHome, x.Id)) }).ToArray() });
        }

        void OpenWho(string id)
        {
            string to = People.DirOf(peopleHome, id); if (to == null || id == me || !Directory.Exists(to)) return;
            if (People.IsOpen(to) && Native.Front(People.Key(to))) return;
            Process.Start(new ProcessStartInfo(Application.ExecutablePath, "\"--profile=" + to + "\"") { UseShellExecute = false });
        }

        async void WhoCommand(string cmd, Dictionary<string, object> m)
        {
            string id = Str(m, "who", ""), name = Str(m, "name", ""), pic = Str(m, "pic", ""), img = pic == "photo" ? Str(m, "img", "") : ""; int hue = (int)Num(m, "hue", 0);
            try
            {
                if (cmd == "whoOpen") { OpenWho(id); await Task.Delay(1500); }
                else if (cmd == "whoNew") { var o = await Task.Run(() => { var n = People.Create(peopleHome, name, hue, pic); if (img != "") try { People.SetPhoto(People.DirOf(peopleHome, n.Id), img); } catch { } return n; }); OpenWho(o.Id); await Task.Delay(1200); }
                else if (cmd == "whoSet") await Task.Run(() => { People.SetPhoto(People.DirOf(peopleHome, me), img); People.Edit(peopleHome, me, name, hue, pic); });
                else if (cmd == "whoDrop" && id != me) { string gone = People.DirOf(peopleHome, id); await Task.Run(() => { if (gone != null && id != "main" && !People.IsOpen(gone)) SyncBook.Leave(gone); People.Drop(peopleHome, id); }); Toast("Профиль удалён"); }
            }
            catch (Exception ex) { Toast("Профиль: " + ex.Message); }
            SendWho();
        }

        void ActiveMe() { string h = peopleHome, id = me; if (h != null) Task.Run(() => People.SetLast(h, id)); }
    }
}
