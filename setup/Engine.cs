using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading;
using Microsoft.Win32;

using Lang = TenseiM.Lang;
namespace TenseiSetup
{
    class Halt : Exception { public Halt(string m) : base(m) { } }

    // Файлы, ярлыки и запись в списке программ. Прав администратора не нужно, всё в пределах текущего пользователя.
    static class Engine
    {
        public const string Name = "TenseiM";
        const string Tail = ".old~", Gone = "Uninstall.exe", Entry = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\TenseiM";
        static readonly string[] Files = { "TenseiM.exe", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll", "WebView2-LICENSE.txt", "LICENSE.txt", "README.md" }, Dirs = { "ui", "shield", "tor" };

        static string Place(Environment.SpecialFolder f)
        {
#if TEST
            string t = Environment.GetEnvironmentVariable("TENSEIM_LINKS"); if (t != null) { t = Path.Combine(t, f.ToString()); Directory.CreateDirectory(t); return t; }
#endif
            return Environment.GetFolderPath(f);
        }
        static string Desk { get { return Path.Combine(Place(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk"); } }
        static string Menu { get { return Path.Combine(Place(Environment.SpecialFolder.Programs), Name + ".lnk"); } }
        public static bool HasDesk { get { return File.Exists(Desk); } }
        public static bool HasMenu { get { return File.Exists(Menu); } }
        public static string Usual { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Name); } }

        static object Get(string path, string name) { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(path)) return k == null ? null : k.GetValue(name); }
        static bool Same(string a, string b) { return string.Equals(a, b, StringComparison.OrdinalIgnoreCase); }

        // Где браузер уже стоит, иначе null
        public static string Installed()
        {
            string d = Get(Entry, "InstallLocation") as string;
            return !string.IsNullOrEmpty(d) && File.Exists(Path.Combine(d, "TenseiM.exe")) ? d.TrimEnd('\\') : null;
        }
        public static Version VersionIn(string root)
        {
            try { FileVersionInfo v = FileVersionInfo.GetVersionInfo(Path.Combine(root, "TenseiM.exe")); return new Version(v.FileMajorPart, v.FileMinorPart, v.FileBuildPart); }
            catch { return null; }
        }
        public static Version Mine { get { Version v = Assembly.GetExecutingAssembly().GetName().Version; return new Version(v.Major, v.Minor, v.Build); } }
        public static string Short(Version v) { return v.Major > 2 || v.Build > 0 ? v.ToString(3) : v.ToString(2); }
        public static bool HasProfile(string root) { try { return File.Exists(Path.Combine(root, "profile", "settings.json")); } catch { return false; } }

        public static bool Running(string root)
        {
            string exe = Path.Combine(root, "TenseiM.exe"); bool on = false;
            foreach (Process p in Process.GetProcessesByName("TenseiM")) using (p) try { if (Same(p.MainModule.FileName, exe)) on = true; } catch { }
            return on;
        }

        // Прежний TenseiM, который жил в другой папке (например, распакованный из архива). Ищем по запущенным, ярлыкам и записям Windows.
        public static string Before(string target)
        {
            var all = new List<string>(); Action<string> add = x => { if (!string.IsNullOrEmpty(x)) all.Add(x.TrimEnd('\\')); };
            foreach (Process p in Process.GetProcessesByName("TenseiM")) using (p) try { add(Path.GetDirectoryName(p.MainModule.FileName)); } catch { }
            add(Get(Entry, "InstallLocation") as string);
            foreach (string k in new[] { @"Software\Microsoft\Windows\CurrentVersion\Run|TenseiM", @"Software\Classes\TenseiMURL\shell\open\command|", @"Software\Clients\StartMenuInternet\TenseiM\shell\open\command|" })
                try { string[] a = k.Split('|'), v = (Get(a[0], a[1]) as string ?? "").Split('"'); if (v.Length > 1) add(Path.GetDirectoryName(v[1])); } catch { }
            foreach (string f in new[] { Desk, Menu }) if (File.Exists(f)) try { dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); add(Path.GetDirectoryName((string)sh.CreateShortcut(f).TargetPath)); } catch { }
            return all.Distinct(StringComparer.OrdinalIgnoreCase).Where(x => !Same(x, (target ?? "").TrimEnd('\\')) && HasProfile(x)).OrderByDescending(Weight).FirstOrDefault();
        }
        // Где накоплено больше закладок и истории, та копия и главная
        static long Weight(string root) { long n = 0; foreach (string f in new[] { "history.json", "bookmarks.json" }) try { n += new FileInfo(Path.Combine(root, "profile", f)).Length; } catch { } return n; }
        public static bool Blank(string root) { return Weight(root) < 10; }
        public static string Pick(string dir)
        {
            foreach (string x in new[] { dir, Path.Combine(dir, "TenseiM"), Path.Combine(dir, "app"), Path.GetDirectoryName(dir) }) if (x != null && HasProfile(x)) return x.TrimEnd('\\');
            return null;
        }

        // Копируем, а не переносим: прежняя папка остаётся нетронутой. Временные файлы сайтов не берём.
        static void Carry(string from, string to, Action<int> step, Func<bool> stop)
        {
            string args = "\"" + from + "\" \"" + to + "\" /E /R:2 /W:1 /XJ /NJH /NJS /NDL /NC /NS /NP /XF lockfile /XD Cache \"Code Cache\" GPUCache ShaderCache GrShaderCache GraphiteDawnCache DawnGraphiteCache DawnWebGPUCache Crashpad";
            int all = Copy(args + " /L", null, stop), done = 0;
            Copy(args, () => step(60 + Math.Min(35, ++done * 35 / Math.Max(1, all))), stop);
        }
        static int Copy(string args, Action line, Func<bool> stop)
        {
            using (Process p = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "robocopy.exe"), args) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true }))
            {
                int n = 0; string s;
                while ((s = p.StandardOutput.ReadLine()) != null) { if (stop()) { try { p.Kill(); } catch { } p.WaitForExit(); throw new OperationCanceledException(); } if (s.Trim() == "") continue; n++; if (line != null) line(); }
                p.WaitForExit(); if (p.ExitCode >= 8) throw new Halt("Не получилось скопировать закладки и входы. Закрой прежний TenseiM и попробуй ещё раз. Старые данные целы."); return n;
            }
        }

        // Движок Chromium: в Windows 11 есть всегда, в старых сборках Windows 10 его может не быть
        public static bool HasRuntime()
        {
            const string id = @"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
            foreach (RegistryKey b in new[] { Registry.LocalMachine, Registry.CurrentUser })
                foreach (string p in new[] { @"SOFTWARE\WOW6432Node\", @"SOFTWARE\" })
                    using (RegistryKey k = b.OpenSubKey(p + id)) { string v = k == null ? null : k.GetValue("pv") as string; if (!string.IsNullOrEmpty(v) && v != "0.0.0.0") return true; }
            return false;
        }

        // Проверяет папку и возвращает её полный путь. Чужие файлы не трогаем: годится пустая папка или прежняя папка TenseiM.
        public static string Folder(string text)
        {
            string full;
            try
            {
                text = Environment.ExpandEnvironmentVariables((text ?? "").Trim().Trim('"'));
                if (text.Length < 4 || text[1] != ':' || text[2] != '\\') throw new ArgumentException();
                full = Path.GetFullPath(text).TrimEnd('\\'); if (full.Length < 4) throw new ArgumentException();
            }
            catch { throw new Halt("Укажи полный путь к папке, например D:\\TenseiM."); }
            if (File.Exists(full)) throw new Halt("Это файл, а нужна папка.");
            foreach (var s in new[] { Environment.SpecialFolder.Windows, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.ProgramFilesX86 })
            {
                string d = Environment.GetFolderPath(s);
                if (d != "" && (full + "\\").StartsWith(d + "\\", StringComparison.OrdinalIgnoreCase)) throw new Halt("Сюда браузер не сможет ничего сохранять. Выбери другую папку.");
            }
            try
            {
                if (Directory.Exists(full) && !File.Exists(Path.Combine(full, "TenseiM.exe")))
                    foreach (string x in Directory.EnumerateFileSystemEntries(full))
                        if (!Same(Path.GetFileName(x), "profile") && !Path.GetFileName(x).StartsWith("profile-old-")) throw new Halt("В этой папке уже что-то лежит. Выбери пустую или новую.");
                DriveInfo drive = new DriveInfo(full.Substring(0, 3));
                if (!drive.IsReady) throw new Halt("Такого диска нет.");
                if (drive.AvailableFreeSpace < 100L << 20) throw new Halt("На диске мало места, нужно хотя бы 100 МБ.");
            }
            catch (UnauthorizedAccessException) { throw new Halt("Сюда нет доступа. Выбери другую папку."); }
            catch (IOException) { throw new Halt("Эта папка не открывается. Выбери другую."); }
            return full;
        }

        static Stream Res(string n) { Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(n); if (s == null) throw new Halt("Установщик повредился. Скачай его ещё раз."); return s; }
        static void Retry(Action a) { for (int i = 0; ; i++) try { a(); return; } catch (Exception e) { if (i > 14 || !(e is IOException || e is UnauthorizedAccessException)) throw; Thread.Sleep(200); } }

        public static void Install(string root, bool desk, bool menu, string theme, string from, Action<int> step, Func<bool> stop)
        {
            string fresh = Path.Combine(root, "profile.new~"), live = Path.Combine(root, "profile"), aside = null; bool swapped = false;
            var moved = new List<string>(); var added = new List<string>(); var made = new List<string>();
            Action<string> dir = d => { var need = new Stack<string>(); while (!Directory.Exists(d)) { need.Push(d); d = Path.GetDirectoryName(d); } foreach (string x in need) { Directory.CreateDirectory(x); made.Add(x); } };
            Action<string, Action<string>> put = (rel, write) =>
            {
                string to = Path.Combine(root, rel); dir(Path.GetDirectoryName(to));
                if (File.Exists(to)) { Retry(() => { if (File.Exists(to + Tail)) File.Delete(to + Tail); File.Move(to, to + Tail); }); moved.Add(to); } else added.Add(to);
                write(to);
            };
            try
            {
                using (Stream s = Res("app.zip")) using (ZipArchive a = new ZipArchive(s))
                {
                    long all = Math.Max(1, a.Entries.Sum(e => e.Length)), done = 0;
                    foreach (ZipArchiveEntry e in a.Entries)
                    {
                        if (stop()) throw new OperationCanceledException();
                        string rel = e.FullName.Replace('/', '\\'); if (rel.EndsWith("\\")) continue;
                        if (!rel.StartsWith("TenseiM\\")) throw new Halt("Установщик повредился. Скачай его ещё раз.");
                        rel = rel.Substring(8);
                        if (!Path.GetFullPath(Path.Combine(root, rel)).StartsWith(root + "\\") || rel.StartsWith("profile", StringComparison.OrdinalIgnoreCase)) throw new Halt("Установщик повредился. Скачай его ещё раз.");
                        put(rel, to => e.ExtractToFile(to, true));
#if TEST
                        if (Environment.GetEnvironmentVariable("TENSEIM_SLOW") != null) Thread.Sleep(40);
#endif
                        done += e.Length; step((int)(done * (from == null ? 96 : 60) / all));
                    }
                }
                put(Gone, to => { using (Stream s = Res("gone.exe")) using (FileStream f = File.Create(to)) s.CopyTo(f); });
                if (stop()) throw new OperationCanceledException();
                if (from != null)
                {
                    if (Directory.Exists(fresh)) Retry(() => Directory.Delete(fresh, true));
                    Carry(Path.Combine(from, "profile"), fresh, step, stop); if (stop()) throw new OperationCanceledException();
                    if (Directory.Exists(live)) { string a = Path.Combine(root, "profile-old-" + DateTime.Now.ToString("yyyyMMdd-HHmmss")); Retry(() => Directory.Move(live, a)); aside = a; }
                    Retry(() => Directory.Move(fresh, live)); swapped = true;
                }
                string set = Path.Combine(root, "profile", "settings.json");
                if (theme != null && !File.Exists(set)) { dir(Path.GetDirectoryName(set)); added.Add(set); File.WriteAllText(set, theme.Insert(1, "\"lang\":\"" + Lang.Code + "\","), new UTF8Encoding(false)); }
            }
            catch
            {
                try { if (Directory.Exists(fresh)) Directory.Delete(fresh, true); } catch { }
                try { if (swapped) Directory.Delete(live, true); if (aside != null) Directory.Move(aside, live); } catch { }
                foreach (string x in added) try { File.Delete(x); } catch { }
                foreach (string x in moved) try { if (File.Exists(x)) File.Delete(x); File.Move(x + Tail, x); } catch { }
                for (int i = made.Count - 1; i >= 0; i--) try { Directory.Delete(made[i]); } catch { } // удаляются только пустые
                throw;
            }
            foreach (string x in moved) try { File.Delete(x + Tail); } catch { }
            step(98);

            string exe = Path.Combine(root, "TenseiM.exe"), gone = Path.Combine(root, Gone);
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(Entry))
            {
                k.SetValue("DisplayName", Name); k.SetValue("Publisher", "AETHRON"); k.SetValue("DisplayVersion", Short(Mine)); k.SetValue("DisplayIcon", exe + ",0"); k.SetValue("InstallLocation", root);
                k.SetValue("UninstallString", "\"" + gone + "\""); k.SetValue("QuietUninstallString", "\"" + gone + "\" --silent"); k.SetValue("URLInfoAbout", "https://github.com/revolverss/TenseiM");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord); k.SetValue("NoRepair", 1, RegistryValueKind.DWord); // после самообновления номер версии поправляет сам браузер (WinLink.Repair)
                k.SetValue("EstimatedSize", (int)(Files.Select(f => new FileInfo(Path.Combine(root, f))).Where(f => f.Exists).Sum(f => f.Length) / 1024 + Dirs.Select(d => Path.Combine(root, d)).Where(Directory.Exists).SelectMany(d => Directory.EnumerateFiles(d, "*", SearchOption.AllDirectories)).Sum(f => new FileInfo(f).Length) / 1024), RegistryValueKind.DWord);
            }
            if (desk) Link(Desk, exe); else Unlink(Desk, exe); if (menu) Link(Menu, exe); else Unlink(Menu, exe); // выключенный при переустановке ярлык убираем
            step(100);
        }

        static void Link(string file, string exe)
        {
            dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); dynamic l = sh.CreateShortcut(file);
            l.TargetPath = exe; l.WorkingDirectory = Path.GetDirectoryName(exe); l.IconLocation = exe + ",0"; l.Description = "Браузер TenseiM"; l.Save();
        }
        static void Unlink(string file, string exe)
        {
            try
            {
                if (!File.Exists(file)) return;
                dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")); dynamic l = sh.CreateShortcut(file);
                if (Same((string)l.TargetPath, exe)) File.Delete(file);
            }
            catch { }
        }

        // Удаляем только то, что ставили сами. Личные данные (profile) — лишь когда человек это выбрал.
        public static void Uninstall(string root, bool data, Action<int> step)
        {
            string exe = Path.Combine(root, "TenseiM.exe");
            // После прерванного удаления программы уже может не быть, но запись в Windows осталась: тогда доделываем начатое
            if (!File.Exists(exe) && !File.Exists(Path.Combine(root, "ui", "index.html")) && !Same((Get(Entry, "InstallLocation") as string ?? "").TrimEnd('\\'), root)) throw new Halt("В этой папке нет TenseiM.");
            var jobs = new List<Action>();
            // Личные данные первыми: их чаще всего держат другие программы, и тогда браузер остаётся целым, а повтор продолжит с этого места
            foreach (string d in data ? new[] { "profile" }.Concat(Directory.GetDirectories(root, "profile-old-*").Select(Path.GetFileName)).Concat(Dirs) : Dirs) { string x = Path.Combine(root, d); jobs.Add(() => { if (Directory.Exists(x)) Directory.Delete(x, true); }); }
            foreach (string f in Directory.GetFiles(root, "*" + Tail).Concat(Directory.GetFiles(root, "TenseiM.old*.exe"))) { string x = f; jobs.Add(() => File.Delete(x)); }
            foreach (string f in Files.Reverse()) { string x = Path.Combine(root, f); jobs.Add(() => { if (File.Exists(x)) File.Delete(x); }); }
            for (int i = 0; i < jobs.Count; i++) { Retry(jobs[i]); step((i + 1) * 90 / jobs.Count); }

            Unlink(Desk, exe); Unlink(Menu, exe);
            string own = "\"" + exe + "\"";
            Func<string, string, bool> ours = (p, n) => (Get(p, n) as string ?? "").StartsWith(own, StringComparison.OrdinalIgnoreCase);
            const string run = @"Software\Microsoft\Windows\CurrentVersion\Run", client = @"Software\Clients\StartMenuInternet\TenseiM", prog = @"Software\Classes\TenseiMURL";
            if (ours(run, Name)) { Drop(run, Name); Drop(@"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run", Name); }
            if (ours(run, Name + "Ready")) { Drop(run, Name + "Ready"); Drop(@"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run", Name + "Ready"); }
            if (ours(client + @"\shell\open\command", "")) { Drop(@"Software\RegisteredApplications", Name); Registry.CurrentUser.DeleteSubKeyTree(client, false); }
            if (ours(prog + @"\shell\open\command", "")) Registry.CurrentUser.DeleteSubKeyTree(prog, false);
            if (Same((Get(Entry, "InstallLocation") as string ?? "").TrimEnd('\\'), root)) Registry.CurrentUser.DeleteSubKeyTree(Entry, false);
            step(100);
        }
        static void Drop(string path, string name) { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(path, true)) if (k != null) k.DeleteValue(name, false); }

        // Программа не может удалить сама себя, пока работает: это через пару секунд делает Windows. Папка исчезает, только если она пустая.
        public static void Vanish(string root)
        {
            string me = Path.Combine(root, Gone);
            try { Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "cmd.exe"), "/d /v:off /c \"ping -n 3 127.0.0.1 >nul & del /q \"" + me + "\" & rd \"" + root + "\"\"") { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() }); } catch { }
        }
    }
}
