using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32.SafeHandles;

namespace TenseiM
{
    // Быстрый запуск с обычного жёсткого диска. Движок читает сотни своих мелких файлов по одному, и диск каждый раз ждёт поворота.
    // Здесь те же файлы заказываются разом: диск сам выбирает короткий путь, а движок потом берёт их уже из памяти Windows.
    // Список снят с настоящего запуска. На SSD от этого пользы нет, там ничего не делаем.
    static class Ahead
    {
        public static Task Engine = Task.FromResult(0); // пока не дочитали, движок не запускаем: часть файлов он открывает только для себя
        const int Head = 512 << 10; // движку при запуске нужно только начало большой базы, а не вся история целиком
        static volatile bool stop;

        public static void Start(string root, string profile, string key)
        {
            try
            {
                Halt(key);
                string web = Path.Combine(profile, "engine", "EBWebView"); if (!Directory.Exists(web)) return;
                bool a = Spins(profile), b = Spins(root); if (!a && !b) return;
                if (b) new Thread(() => { try { Read(ShieldFiles(root).Concat(PageFiles(root)), 12, false); } catch { } }) { IsBackground = true, Name = "ahead" }.Start();
                if (!a) return;
                var done = new TaskCompletionSource<int>(); Engine = done.Task;
                new Thread(() => { try { Read(EngineFiles(web), 20, true); } catch { } done.TrySetResult(0); }) { IsBackground = true, Name = "ahead" }.Start();
            }
            catch { }
        }

        // Дольше этого не ждём: просим закончить и пускаем движок
        public static async Task Wait(int ms) { if (await Task.WhenAny(Engine, Task.Delay(ms)) != Engine) { stop = true; await Task.WhenAny(Engine, Task.Delay(3000)); } }

        // ---------- что читать ----------
        // Куки движок открывает только для себя, поэтому их здесь нет и быть не должно
        static readonly string[] bases = { "Preferences", "Secure Preferences", "Web Data", "Vpn Tokens", "ServerCertificate", "History", "Login Data", "Login Data For Account", "declarative_performance_observer.db", "Favicons", "Top Sites",
            @"Shared Dictionary\db", @"Network\Trust Tokens", @"Network\Device Bound Sessions", @"Network\Reporting and NEL", @"WebStorage\QuotaManager" };
        static readonly string[] stores = { "GPUCache", "DawnWebGPUCache", "DawnGraphiteCache", @"Service Worker\Database", "Extension Scripts", "shared_proto_db" };

        static IEnumerable<string> In(string dir, string mask = "*", bool deep = false)
        {
            try { return Directory.Exists(dir) ? Directory.GetFiles(dir, mask, deep ? SearchOption.AllDirectories : SearchOption.TopDirectoryOnly).Where(f => !f.EndsWith("\\LOCK")) : new string[0]; } catch { return new string[0]; }
        }

        static IEnumerable<string> EngineFiles(string web)
        {
            var all = new List<string> { Path.Combine(web, "Local State"), Path.Combine(web, "VariationsSeedV2") };
            foreach (string who in new[] { "Default", "WV2Profile_ui" }) all.AddRange(bases.Select(x => Path.Combine(web, who, x)));
            return all.Concat(In(Path.Combine(web, "ShaderCache"))).Concat(In(Path.Combine(web, "GPUPersistentCache"), "*", true))
                .Concat(new[] { "Default", "WV2Profile_ui" }.SelectMany(who => stores.SelectMany(x => In(Path.Combine(web, who, x)))))
                .Concat(In(Path.Combine(web, "Default", "DNR Extension Rules"), "*", true)).Concat(In(Path.Combine(web, "WV2Profile_ui", "Code Cache", "js")));
        }

        static IEnumerable<string> ShieldFiles(string root)
        {
            string own = Path.Combine(root, "shield"), big = Path.Combine(own, "ublock"), rules = @"_metadata\generated_indexed_rulesets\_ruleset";
            return new[] { "manifest.json", rules + "1", "bg.js", "hide.css", "labels.js", "twitch.js", "youtube.js" }.Select(x => Path.Combine(own, x))
                .Concat(new[] { "manifest.json", @"_locales\ru\messages.json", @"_locales\uk\messages.json", @"_locales\en\messages.json", @"img\icon_32.png", @"img\icon_64.png", @"img\icon_128.png", "managed_storage.json" }.Select(x => Path.Combine(big, x)))
                .Concat(new[] { 1, 2, 3, 4, 5, 6, 48 }.Select(n => Path.Combine(big, rules + n)))
                .Concat(new[] { "manifest.json", "bg.js" }.Select(x => Path.Combine(root, "tor", "ext", x)));
        }

        static IEnumerable<string> PageFiles(string root)
        {
            string ui = Path.Combine(root, "ui"), page = Lang.Page; string tail = Lang.Code == "ru" ? "" : "-" + Lang.Code;
            return new[] { page, "all" + tail + ".css", "all" + tail + ".js", "splashw.js" }.Select(x => Path.Combine(ui, x));
        }

        static void Read(IEnumerable<string> files, int threads, bool heads)
        {
            var list = new Queue<string>(files); var crew = new List<Thread>();
            for (int i = 0, n = Math.Min(threads, list.Count); i < n; i++)
            {
                var t = new Thread(() =>
                {
                    byte[] buf = new byte[Head / 2];
                    while (!stop)
                    {
                        string f; lock (list) { if (list.Count == 0) return; f = list.Dequeue(); }
                        try
                        {
                            using (var s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1, FileOptions.SequentialScan))
                                for (int got, sum = 0; !stop && (!heads || sum < Head || f.EndsWith("-wal") || f.Contains("Cache\\")) && sum < 6 << 20 && (got = s.Read(buf, 0, buf.Length)) > 0; ) sum += got;
                        }
                        catch { }
                    }
                }, 1 << 18) { IsBackground = true };
                t.Start(); crew.Add(t);
            }
            foreach (var t in crew) t.Join();
        }

        // ---------- тихая подготовка после входа в Windows (--warm) ----------
        // Читаем те же файлы в память Windows и выходим. Окна нет, сама программа в памяти не остаётся.
        [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
        [DllImport("kernel32.dll")] static extern bool SetPriorityClass(IntPtr p, uint c);
        public static void Warm(string root, string profile, string key)
        {
            string web = Path.Combine(profile, "engine", "EBWebView"); if (!Directory.Exists(web)) return;
            bool first; using (var halt = new EventWaitHandle(false, EventResetMode.ManualReset, key + ".warm", out first))
            {
                if (!first || People.IsOpen(profile)) return;
                SetPriorityClass(GetCurrentProcess(), 0x100000); // фоновый режим: уступаем диск и процессор всем остальным
                new Thread(() => { try { halt.WaitOne(); } catch { } stop = true; }) { IsBackground = true }.Start();
                for (int i = 0; i < 100 && !stop; i++) Thread.Sleep(100); // сразу после входа диску и так тяжело
                if (stop || People.IsOpen(profile)) return;
                try { Read(In(root, "*.dll").Concat(In(root, "TenseiM.exe")).Concat(PageFiles(root)).Concat(In(profile, "*.json")).Concat(ShieldFiles(root)), 2, false); Read(EngineFiles(web), 2, true); } catch { }
            }
        }

        // Браузер открыли раньше, чем подготовка закончилась: просим её отпустить файлы
        static void Halt(string key)
        {
            EventWaitHandle h; if (!EventWaitHandle.TryOpenExisting(key + ".warm", out h)) return; h.Set(); h.Dispose();
            for (int i = 0; i < 80 && EventWaitHandle.TryOpenExisting(key + ".warm", out h); i++) { h.Dispose(); Thread.Sleep(25); }
        }

        // ---------- какой диск ----------
        [StructLayout(LayoutKind.Sequential)] struct Query { public int Id, Type; public byte More; }
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr sec, uint how, uint flags, IntPtr like);
        [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(SafeFileHandle h, uint code, ref Query q, int qn, byte[] r, int rn, out int got, IntPtr over);
        static SafeFileHandle Device(string name) { return CreateFileW(@"\\.\" + name, 0, 3, IntPtr.Zero, 3, 0, IntPtr.Zero); }

        // Есть ли у диска «время поиска»: 1 да, 0 нет, -1 не отвечает
        static int Seeks(SafeFileHandle h)
        {
            var q = new Query { Id = 7 }; byte[] r = new byte[12]; int got;
            return !h.IsInvalid && DeviceIoControl(h, 0x2D1400, ref q, Marshal.SizeOf(q), r, r.Length, out got, IntPtr.Zero) && got >= 9 ? r[8] : -1;
        }

        static bool Spins(string path)
        {
            try
            {
                string d = Path.GetPathRoot(Path.GetFullPath(path)); if (d == null || d.Length < 2 || d[1] != ':') return false;
                using (var h = Device(d.Substring(0, 2)))
                {
                    int say = Seeks(h); if (say >= 0) return say == 1;
                    // Составной том сам не отвечает: спрашиваем диски, на которых он лежит
                    var none = new Query(); byte[] r = new byte[8 + 24 * 16]; int got;
                    if (h.IsInvalid || !DeviceIoControl(h, 0x560000, ref none, 0, r, r.Length, out got, IntPtr.Zero)) return false;
                    for (int i = 0, n = Math.Min(16, BitConverter.ToInt32(r, 0)); i < n; i++) using (var p = Device("PhysicalDrive" + BitConverter.ToInt32(r, 8 + 24 * i))) if (Seeks(p) == 1) return true;
                }
            }
            catch { }
            return false;
        }
#if TEST
        public static string Say(string path) { return path.Substring(0, 2) + (Spins(path) ? " HDD" : " SSD"); }
#endif
    }
}
