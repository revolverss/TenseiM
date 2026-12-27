// TenseiM — браузер на движке Chromium (Microsoft WebView2).
// Окно и вкладки живут здесь, весь внешний вид — в папке ui.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("TenseiM")]
[assembly: AssemblyProduct("TenseiM")]
[assembly: AssemblyVersion("3.6.3.0")]

namespace TenseiM
{
    static class Program
    {
        // Засечки запуска: только в проверочной сборке, в обычной этих вызовов нет
        static readonly StringBuilder trace = new StringBuilder(); static string traceTo;
        [Conditional("TEST")]
        public static void Mark(string what)
        {
            lock (trace) { trace.AppendLine(what + " " + (long)(DateTime.Now - Process.GetCurrentProcess().StartTime).TotalMilliseconds); traceTo = traceTo ?? Environment.GetEnvironmentVariable("TENSEIM_TRACE"); if (traceTo != null) try { File.WriteAllText(traceTo, trace.ToString()); } catch { } }
        }
        [STAThread]
        static void Main(string[] args)
        {
            Mark("main"); Safe.Harden();
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string profile = null;
            string url = null;
            string link = Safe.LinkFrom(Environment.CommandLine);
            foreach (string a in link == null ? args : args.TakeWhile(x => x != "--url"))
            {
                int pid;
                if (a.StartsWith("--wait=") && int.TryParse(a.Substring(7), out pid)) try { using (Process old = Process.GetProcessById(pid)) old.WaitForExit(20000); } catch { }
                if (a.StartsWith("--profile=")) { if (!Safe.Remote(a.Substring(10))) profile = Path.GetFullPath(a.Substring(10)); }
                else if (!a.StartsWith("--")) url = a;
            }
            url = Safe.Outside(link ?? url); if (url == "") url = null;
            if (profile == null) profile = People.Last(Path.Combine(root, "profile")); // без указания открывается тот профиль, которым пользовались последним
            // Windows запоминает, какой код нужен при запуске, и в следующий раз готовит его заранее на свободных ядрах
            try { string warm = Path.Combine(profile, "engine"); if (Directory.Exists(warm)) { System.Runtime.ProfileOptimization.SetProfileRoot(warm); System.Runtime.ProfileOptimization.StartProfile("start.jit"); } } catch { }
            Lang.Read(profile); string key = People.Key(profile);
            if (link == null && args.Contains("--warm")) { Ahead.Warm(root, profile, key); return; }
            bool first;
            using (Mutex m = new Mutex(true, key, out first))
            {
                if (!first && !Native.TakeOver(m, key, url ?? "")) return;
                Ahead.Start(root, profile, key);
                Updater.Clean(root);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Mark("beforeShell");
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException); // ошибка в одном месте не должна закрывать весь браузер
                Shell shell = new Shell(root, profile, key, url); Application.ThreadException += (s, a) => shell.Oops(a.Exception);
                Application.Run(shell);
            }
        }
    }

    // Связь с Windows: браузер по умолчанию и автозапуск. Всё пишется только в раздел текущего пользователя.
    static class WinLink
    {
        const string Run = @"Software\Microsoft\Windows\CurrentVersion\Run", Allowed = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run", Client = @"Software\Clients\StartMenuInternet\TenseiM", Prog = @"Software\Classes\TenseiMURL";
        static string Exe { get { return Application.ExecutablePath; } }
        static string Quoted { get { return "\"" + Exe + "\""; } }

        static void Put(string path, string name, object value) { using (RegistryKey k = Registry.CurrentUser.CreateSubKey(path)) k.SetValue(name, value); }
        static object Get(string path, string name) { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(path)) return k == null ? null : k.GetValue(name); }

        // Windows не даёт программе назначить себя самой: регистрируемся в списке браузеров, выбирает человек.
        public static void Register()
        {
            Put(Prog, "", "TenseiM"); Put(Prog, "URL Protocol", ""); Put(Prog + @"\DefaultIcon", "", Exe + ",0"); Put(Prog + @"\shell\open\command", "", Quoted + " --url \"%1\"");
            Put(Client, "", "TenseiM"); Put(Client + @"\DefaultIcon", "", Exe + ",0"); Put(Client + @"\shell\open\command", "", Quoted);
            string cap = Client + @"\Capabilities";
            Put(cap, "ApplicationName", "TenseiM"); Put(cap, "ApplicationDescription", "Браузер TenseiM"); Put(cap, "ApplicationIcon", Exe + ",0"); Put(cap + @"\StartMenu", "StartMenuInternet", "TenseiM");
            foreach (string s in new[] { "http", "https" }) Put(cap + @"\URLAssociations", s, "TenseiMURL");
            foreach (string s in new[] { ".htm", ".html" }) Put(cap + @"\FileAssociations", s, "TenseiMURL");
            Put(@"Software\RegisteredApplications", "TenseiM", cap);
            SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
        }

        public static bool IsDefault()
        {
            uint n = 260; StringBuilder b = new StringBuilder((int)n);
            return AssocQueryString(0, 20, "https", null, b, ref n) == 0 && b.ToString() == "TenseiMURL";
        }

        public static bool AutoRun()
        {
            if (Get(Run, "TenseiM") == null) return false;
            byte[] a = Get(Allowed, "TenseiM") as byte[]; // автозапуск могли выключить в диспетчере задач
            return a == null || a.Length == 0 || (a[0] & 1) == 0;
        }

        public static void SetAutoRun(bool on)
        {
            if (on) { Put(Run, "TenseiM", Quoted + " --autostart"); using (RegistryKey k = Registry.CurrentUser.OpenSubKey(Allowed, true)) if (k != null) k.DeleteValue("TenseiM", false); }
            else using (RegistryKey k = Registry.CurrentUser.OpenSubKey(Run, true)) if (k != null) k.DeleteValue("TenseiM", false);
        }

        // Тихая подготовка к запуску: после входа в Windows файлы браузера читаются в память, само окно не открывается
        public static bool Ready() { return Get(Run, "TenseiMReady") != null; }
        public static void SetReady(bool on)
        {
            if (on) Put(Run, "TenseiMReady", Quoted + " --warm"); else using (RegistryKey k = Registry.CurrentUser.OpenSubKey(Run, true)) if (k != null) k.DeleteValue("TenseiMReady", false);
        }

        // Папку браузера перенесли: старого файла уже нет, поправляем пути.
        public static void Repair()
        {
            try
            {
                Match a = Regex.Match(Get(Run, "TenseiM") as string ?? "", "^\"([^\"]+)\""), b = Regex.Match(Get(Prog + @"\shell\open\command", "") as string ?? "", "^\"([^\"]+)\"");
                if (a.Success && !File.Exists(a.Groups[1].Value)) Put(Run, "TenseiM", Quoted + " --autostart");
                Match c = Regex.Match(Get(Run, "TenseiMReady") as string ?? "", "^\"([^\"]+)\""); if (c.Success && !File.Exists(c.Groups[1].Value)) SetReady(true);
                if (b.Success && (!File.Exists(b.Groups[1].Value) || Get(Prog + @"\shell\open\command", "") as string == Quoted + " \"%1\"")) Register(); // прежняя запись пропускала лишние команды
                // Список программ Windows: после самообновления показываем новый номер версии
                const string entry = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\TenseiM"; string home = Get(entry, "InstallLocation") as string;
                if (home != null && string.Equals(home.TrimEnd('\\'), Path.GetDirectoryName(Exe), StringComparison.OrdinalIgnoreCase))
                {
                    Version v = Updater.Mine; string now = Updater.Say(v);
                    if (Get(entry, "DisplayVersion") as string != now) Put(entry, "DisplayVersion", now);
                    if (Get(entry, "Publisher") as string != "AETHRON") Put(entry, "Publisher", "AETHRON");
                }
            }
            catch { }
        }

        // Windows хранит значки в своём кэше и после обновления показывает на панели задач прежний. Один раз на каждую новую сборку просим перечитать.
        public static void Fresh(string mark)
        {
            ThreadPool.QueueUserWorkItem(delegate
            {
                try
                {
                    string now = Exe + "|" + File.GetLastWriteTimeUtc(Exe).Ticks; if (File.Exists(mark) && File.ReadAllText(mark) == now) return;
                    foreach (string p in new[] { Exe, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "TenseiM.lnk"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "TenseiM.lnk") }) if (File.Exists(p)) SHChangeNotify(0x2000, 0x1005, p, IntPtr.Zero);
                    SHChangeNotify(0x08000000, 0x1000, IntPtr.Zero, IntPtr.Zero); File.WriteAllText(mark, now);
                }
                catch { }
            });
        }

        [DllImport("shell32.dll")] static extern void SHChangeNotify(int ev, uint flags, IntPtr a, IntPtr b);
        [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern void SHChangeNotify(int ev, uint flags, string a, IntPtr b);
        [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] static extern int AssocQueryString(int flags, int str, string assoc, string extra, StringBuilder res, ref uint n);
    }

    class Tab
    {
        public Dictionary<string, object> Look, Group; // свой вид и группа, разбор в Tabs.cs
        public int Id;
        public string Url = "", Title = "", Fav = "", CertOk = ""; // CertOk: сайт, сертификат которого движок подтвердил для открытой страницы
        public bool Loading, Pinned, Private, Muted, Audio, Ready, Asleep, Closed, Typed, Dock, Pip, Popup, Slim, Blocked; public string Home = "", Guard; // Typed: на странице есть недописанный текст, её не выгружаем
        public bool Renew; public string NoteUrl = ""; public Dictionary<string, object> Note; // своя запись в истории
        public double Scroll; public int Paint;
        public byte[] Shot; public string ShotUrl = ""; public DateTime ShotAt, FilmAt; public bool Shooting, Watching; public Dictionary<string, object> Seek; public readonly List<CoreWebView2Frame> Frames = new List<CoreWebView2Frame>(); // Shot: маленькая картинка страницы для круга перерождений
        public WebView2 View;
        public DateTime Last = DateTime.UtcNow, FellAt, DeafAt; public int Falls; // сколько раз подряд упала
        public bool Internal { get { return Url == "" || Url.StartsWith("tensei:"); } }
        public CoreWebView2 Core { get { return View == null ? null : View.CoreWebView2; } }
    }

    class Download
    {
        public int Id;
        public CoreWebView2DownloadOperation Op; // null у загрузок из прошлых запусков
        public string File = "", Host = "";
        public double Size, Date;
        public bool Private;
        public bool Done { get { return Op == null || Op.State == CoreWebView2DownloadState.Completed; } }
        public bool Running { get { return Op != null && Op.State == CoreWebView2DownloadState.InProgress; } }
        public bool Paused { get { return Op != null && Op.State == CoreWebView2DownloadState.Interrupted && Op.InterruptReason == CoreWebView2DownloadInterruptReason.UserPaused; } }
    }

    partial class Shell : Form
    {
        readonly string root, dir, key, startUrl;
        readonly JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        readonly List<Tab> tabs = new List<Tab>();
        readonly List<Dictionary<string, object>> closed = new List<Dictionary<string, object>>();
        readonly List<Download> downloads = new List<Download>();
        Dictionary<string, object> settings = new Dictionary<string, object>();
        List<Dictionary<string, object>> bookmarks = new List<Dictionary<string, object>>();
        List<Dictionary<string, object>> history = new List<Dictionary<string, object>>();
        readonly HashSet<string> favHosts = new HashSet<string>();
        readonly Dictionary<string, int> favHash = new Dictionary<string, int>();
        CoreWebView2Environment env;
        CoreWebView2BrowserExtension shield;
        WebView2 ui;
        Tab active;
        int nextId = 1;
        bool uiReady, full, tabsDirty, dlDirty, saveSession, saveHistory;
        FormWindowState beforeFull;
        double holeL, holeR; // пока панель выезжает, вырез движется отдельно от страницы: сайт перестраивается один раз
        double insL = 240, insT = 48, insR = 8, insB = 8, radius = 14, dpr = 1;
        List<RectangleF> popups = new List<RectangleF>();
        bool sentMax; int cut;
        double popRadius = 14;
        string shapeKey = "";
        readonly System.Windows.Forms.Timer flush = new System.Windows.Forms.Timer { Interval = 25 };
        readonly System.Windows.Forms.Timer soon = new System.Windows.Forms.Timer { Interval = 1200 }; int savedTabs = -1; // открыли или закрыли вкладку: записываем сразу, а не раз в десять секунд
        readonly System.Windows.Forms.Timer slow = new System.Windows.Forms.Timer { Interval = 10000 };
        int slowTicks;
        readonly Dictionary<int, TimeSpan> cpuPrev = new Dictionary<int, TimeSpan>();
        DateTime cpuAt = DateTime.UtcNow;

        public Shell(string root, string profile, string key, string url)
        {
            Program.Mark("c:start");
            this.root = root; this.dir = profile; this.key = key; startUrl = url;
            Directory.CreateDirectory(dir);
            pastTask = Task.Run(() => Read<List<Dictionary<string, object>>>("history.json")); // самый большой файл
            Directory.CreateDirectory(Path.Combine(dir, "wall"));
            settings = Read<Dictionary<string, object>>("settings.json") ?? settings; Program.Mark("c:settings");
            lock (lost) if (lost.Contains("settings.json") && settings.Count == 0) settings["v"] = 8;
            settings["lang"] = Lang.Code;

            Text = "TenseiM";
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.Manual;
            BackColor = Hex(Str(settings, "boot", Str(settings, "base", "#120f17"))); // тот же цвет, с которого начинается приветствие
            MinimumSize = new Size(620, 420);
            Program.Mark("c:text"); try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { } Program.Mark("c:icon");
            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            Size sz = new Size(Math.Min(1360, wa.Width * 9 / 10), Math.Min(860, wa.Height * 9 / 10));
            Bounds = new Rectangle(wa.X + (wa.Width - sz.Width) / 2, wa.Y + (wa.Height - sz.Height) / 2, sz.Width, sz.Height);
            var win = Read<Dictionary<string, object>>("window.json");
            if (win != null)
            {
                Rectangle b = new Rectangle((int)Num(win, "x", 0), (int)Num(win, "y", 0), (int)Num(win, "w", 1200), (int)Num(win, "h", 800));
                if (Screen.AllScreens.Any(s => { var i = Rectangle.Intersect(s.WorkingArea, b); return i.Width > 200 && i.Height > 200; })) Bounds = b;
                if (Bool(win, "max", false)) WindowState = FormWindowState.Maximized;
            }
#if TEST
            WindowState = FormWindowState.Normal; Bounds = TestBounds;
#endif
            Program.Mark("c:window");
            flush.Tick += delegate { flush.Stop(); Flush(); };
            slow.Tick += delegate { SlowTick(); }; soon.Tick += delegate { soon.Stop(); SaveSession(); };
            guard.Tick += delegate { Guard(); }; Program.Mark("shellReady");
        }

        // История, закладки и остальное: читаем, пока движок поднимается, чтобы запуск этого не ждал
        bool readRest, bootMax; string bootData; Task<List<Dictionary<string, object>>> pastTask;
        void ReadRest()
        {
            if (readRest) return; readRest = true;
            bookmarks = (Read<List<Dictionary<string, object>>>("bookmarks.json") ?? bookmarks).Where(x => Str(x, "u", "") != "").Select(TidyMark).ToList();
            marksLost = lost.Contains("bookmarks.json");
            history = pastTask.Result ?? history; history.RemoveAll(x => Str(x, "u", "") == "" || !x.ContainsKey("d")); pastTask = null; care = Read<Dictionary<string, object>>("care.json") ?? care; RingRead();
            ReadFaults(); vault = new PassBook(dir); if (vault.Broken) Fault("Пароли: список не открылся"); LoadFavs(); ReadMe(); ReadAcc(); ReadSync();
            foreach (var d in Read<List<Dictionary<string, object>>>("downloads.json") ?? new List<Dictionary<string, object>>())
                downloads.Add(new Download { Id = nextId++, File = Str(d, "f", ""), Host = Str(d, "h", ""), Size = Num(d, "s", 0), Date = Num(d, "d", 0) });
            bootMax = WindowState == FormWindowState.Maximized; bootData = js.Serialize(InitData(startUrl == null));
            Program.Mark("readRest");
        }

#if TEST
        // Тестовая сборка живёт за краем экрана и не забирает фокус.
        static Rectangle TestBounds { get { bool big = Environment.GetEnvironmentVariable("TENSEIM_BIG") != null; return new Rectangle(-6000, 0, big ? 1920 : 1360, big ? 1040 : 860); } }
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x08000080; return p; } }
        protected override void OnShown(EventArgs e) { base.OnShown(e); Bounds = TestBounds; }
#endif

        // ---------- запуск ----------
        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            int on = 1, none = unchecked((int)0xFFFFFFFE), round = 2; MinSize(Native.Dpi(Handle));
            Native.DwmSetWindowAttribute(Handle, 20, ref on, 4);
            Native.DwmSetWindowAttribute(Handle, 34, ref none, 4);
            Native.DwmSetWindowAttribute(Handle, 33, ref round, 4); // скруглённые углы окна, в развёрнутом виде Windows их убирает сама
            Native.SetProp(Handle, key, new IntPtr(1));
            Native.SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x27); // пересчитать рамку
        }

        protected override async void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            try
            {
                string found = CoreWebView2Environment.GetAvailableBrowserVersionString(); Boots.Begin(dir, found);
                var opt = new CoreWebView2EnvironmentOptions();
                opt.AreBrowserExtensionsEnabled = true;
                opt.ScrollBarStyle = CoreWebView2ScrollbarStyle.FluentOverlay;
                opt.Language = engineLang = Lang.Code;
#if TEST
                opt.AdditionalBrowserArguments = "--remote-debugging-port=" + (Environment.GetEnvironmentVariable("TENSEIM_PORT") ?? "9333") + " " + Environment.GetEnvironmentVariable("TENSEIM_FLAGS");
#endif
                if (Boots.NoGpu) opt.AdditionalBrowserArguments = (opt.AdditionalBrowserArguments + " --disable-gpu").Trim();
                Program.Mark("onLoad");
                if (!Ahead.Engine.IsCompleted) { ReadRest(); await Ahead.Wait(1500); } Program.Mark("ahead");
                if (Boots.Failed >= 5 && AskFresh() && Boots.Fresh(dir)) opt.AdditionalBrowserArguments = (opt.AdditionalBrowserArguments ?? "").Replace("--disable-gpu", "").Trim();
                Boots.Heal(dir);
                env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dir, "engine"), opt); Program.Mark("env");

                Task built = MakeUi(); ReadRest(); CleanShots(); CleanBar(); // движок поднимается около полусекунды, за это время читаем свои файлы
                await built;
                env.NewBrowserVersionAvailable += delegate { try { BeginInvoke((Action)(() => { engineNew = true; SendSys(); })); } catch { } };
                slow.Start(); guard.Start(); TrayShow();
            }
            catch (Exception ex)
            {
                NoEngine(ex);
                Close();
            }
        }

        string engineLang; // сайты и меню движка меняют язык только при запуске
        async Task SetupShield()
        {
            try
            {
                string from = Path.Combine(root, "shield"), stampFile = Path.Combine(dir, "shield.txt");
                string stamp = from + "|" + string.Join("|", Directory.GetFiles(from).OrderBy(x => x).Select(x => new FileInfo(x).Length + ":" + File.GetLastWriteTimeUtc(x).Ticks));
                var prof = (await Keep()).Profile; var list = await prof.GetBrowserExtensionsAsync();
                shield = list.FirstOrDefault(x => x.Name == "TenseiM Shield");
                // Правила обновились или папку браузера перенесли: ставим блокировщик заново.
                bool fresh = shield == null || !File.Exists(stampFile) || File.ReadAllText(stampFile) != stamp;
                if (fresh) await Task.WhenAny(greetedTask.Task, Task.Delay(8000)); // установка мешает интерфейсу грузить картинки, поэтому ждём конца приветствия
                if (shield != null && (!File.Exists(stampFile) || File.ReadAllText(stampFile) != stamp)) { await shield.RemoveAsync(); shield = null; }
                if (shield == null) { shield = await prof.AddBrowserExtensionAsync(from); File.WriteAllText(stampFile, stamp); }
                await ApplyShield();
                shieldReady = true;
                Program.Mark("shieldReady");
                Post(new { t = "shield", id = ShieldId, fresh = fresh }); adTask = SetupAd();
            }
            catch (Exception ex) { Fault("Щит: " + ex.Message); Toast("Блокировка рекламы не запустилась. Перезапусти TenseiM, а если не поможет, поставь свежую версию поверх"); }
        }

        CoreWebView2BrowserExtension adBlock; Task adTask; // uBlock Origin Lite, см. Years.cs

        bool shieldReady; bool? shieldOn;

        // В приватных вкладках расширения не работают, поэтому там то же самое делаем напрямую через движок.
        // Сайты, для которых щит отключили в приватной вкладке, помним только до закрытия браузера.
        string privCss, privBlock; string[] privOff = new string[0];
        bool Spared(string host) { return Strs(settings, "shieldOff").Concat(privOff).Any(d => host == d || host.EndsWith("." + d)); }
        async Task PrivBlocks(Tab t, CoreWebView2 c, bool on)
        {
            if (t.Blocked == on) return; t.Blocked = on;
            try
            {
                if (on) await c.CallDevToolsProtocolMethodAsync("Network.enable", "{\"maxTotalBufferSize\":0,\"maxResourceBufferSize\":0}");
                await c.CallDevToolsProtocolMethodAsync("Network.setBlockedURLs", t.Blocked ? privBlock : "{\"urls\":[]}");
            }
            catch { }
        }
        async Task ShieldPrivate(Tab t, CoreWebView2 c)
        {
            try
            {
                if (t.Guard != null) { c.RemoveScriptToExecuteOnDocumentCreated(t.Guard); t.Guard = null; }
                if (!Bool(settings, "shield", true)) { await PrivBlocks(t, c, false); return; }
                string from = Path.Combine(root, "shield");
                if (privBlock == null)
                {
                    var doms = File.ReadAllLines(Path.Combine(from, "domains.txt")).Where(x => !x.StartsWith("#")).SelectMany(x => x.Split(new[] { (char)32 }, StringSplitOptions.RemoveEmptyEntries)).Distinct();
                    privBlock = js.Serialize(new { urls = doms.SelectMany(d => new[] { "*://" + d + "/*", "*://*." + d + "/*" }).ToArray() });
                    string css = js.Serialize(File.ReadAllText(Path.Combine(from, "hide.css")));
                    privCss = "(()=>{const a=()=>{const s=document.createElement(\"style\");s.textContent=" + css + ";(document.head||document.documentElement).append(s)};if(document.documentElement)a();else new MutationObserver((m,o)=>{if(document.documentElement){o.disconnect();a()}}).observe(document,{childList:true})})();"
                        + "if(/(^|\\.)youtube(-nocookie)?\\.com$/.test(location.hostname)){" + File.ReadAllText(Path.Combine(from, "youtube.js")) + "}"
                        + "if(/(^|\\.)twitch\\.tv$/.test(location.hostname)){" + File.ReadAllText(Path.Combine(from, "twitch.js")) + "}";
                }
                t.Guard = await c.AddScriptToExecuteOnDocumentCreatedAsync("if(!" + js.Serialize(Strs(settings, "shieldOff").Concat(privOff).ToArray()) + ".some(h=>location.hostname===h||location.hostname.endsWith(\".\"+h))){" + privCss + "}");
                await PrivBlocks(t, c, !Spared(Host(t.Url)));
            }
            catch (Exception ex) { Toast("Блокировка рекламы в приватной вкладке: " + ex.Message); }
        }

        async Task ApplyShield()
        {
            bool want = Bool(settings, "shield", true); if (shield == null || shieldOn == want) return;
            bool first = shieldOn == null; shieldOn = want; if (!first) foreach (Tab p in tabs.Where(p => p.Private && p.Core != null).ToArray()) await ShieldPrivate(p, p.Core);
            var x = await ExtGet(ShieldId); if (x != null && x.IsEnabled != want) await x.EnableAsync(want);
            if (adBlock != null) { x = await ExtGet(AdId); if (x != null && x.IsEnabled != want) await x.EnableAsync(want); }
            if (want && !first) await ShieldOff(Strs(settings, "shieldOff")); // пока блокировщик был выключен, список до него не доходил
        }

        void ApplyProfile(CoreWebView2Profile p)
        {
            string tr = Str(settings, "tracking", "balanced");
            p.PreferredTrackingPreventionLevel = tr == "strict" ? CoreWebView2TrackingPreventionLevel.Strict
                : tr == "basic" ? CoreWebView2TrackingPreventionLevel.Basic : CoreWebView2TrackingPreventionLevel.Balanced;
            string sc = Str(settings, "scheme", "dark");
            p.PreferredColorScheme = sc == "light" ? CoreWebView2PreferredColorScheme.Light
                : sc == "auto" ? CoreWebView2PreferredColorScheme.Auto : CoreWebView2PreferredColorScheme.Dark;
        }

        void Boot()
        {
            UiAnswered();
            if (uiReady) { SendInit(); SendSys(); if (shieldReady) Post(new { t = "shield", id = ShieldId }); PostDock(); PostVpn(); PostExt(); PostLists(); SendWho(); PostAcc(); PostSync(); GuidePost(); CrowCommand("say"); dlDirty = true; Kick(); Unhold(0); LayoutAll(); return; }
            Program.Mark("uiReady");
            uiReady = true;
            if (Boots.NoGpu) SoftToast();
            ReadVpn(); ReadExt(); PostExt(); shieldTask = SetupShield(); vpnSetup = SetupVpn(); StartExt();
            held = startUrl == null && !greetedTask.Task.IsCompleted; // сайт начнёт открываться, когда приветствие уже нарисовано. Если оно выключено, ждать нечего
            var ses = Read<Dictionary<string, object>>("session.json"); WorldsRead(ses);
            if (ses != null && ses.ContainsKey("tabs"))
            {
                bool all = Str(settings, "startup", "restore") == "restore";
                foreach (object o in News.L(ses["tabs"]))
                {
                    var d = o as Dictionary<string, object>;
                    if (d == null || (!all && !Bool(d, "pinned", false))) continue;
                    Tab t = new Tab { Id = nextId++, Url = Str(d, "url", ""), Title = Str(d, "title", ""), Pinned = Bool(d, "pinned", false), Asleep = true };
                    Wear(t, d);
                    t.Fav = FavFor(t.Url);
                    if (t.Internal) t.Asleep = false;
                    tabs.Add(t);
                }
            }
            tabsDirty = true; SendWho(); PostAcc(); PostSync(); syncSoon(); Post(new { t = "world", id = world });
            WinLink.Repair(); WinLink.Fresh(Path.Combine(dir, "icon.txt"));
            SendSys();
            if (shieldReady) Post(new { t = "shield", id = ShieldId });
            if (startUrl != null) NewTab(startUrl, false, true);
            else if (tabs.Count == 0 || Str(settings, "startup", "restore") != "restore") NewTab("", false, true);
            else Activate(tabs[Math.Max(0, Math.Min(tabs.Count - 1, (int)Num(ses, "active", 0)))]);
            AutoUpdate(); var readNow = Notes; // заметки читаем здесь же, чтобы об испорченном файле стало известно сразу
            foreach (string u in early) NewTab(u, false, true); early.Clear();
            bool b0, h0; lock (lost) { b0 = lost.Contains("bookmarks.json"); h0 = lost.Contains("history.json"); }
            string[] what = new[] { "settings.json", "bookmarks.json", "history.json", "notes.json", "session.json", "ring.json", "series.json", "worlds.json" }, names = { "настройки", "закладки", "история", "заметки", "вкладки", "закрытые вкладки", "серии", "миры" }; string bad; lock (lost) bad = string.Join(", ", names.Where((x, i) => hurt.Contains(what[i])));
            if (bad != "") LostToast(bad);
            if (b0) Save("bookmarks.json", bookmarks.ToArray()); else KeepCopy(false); if (h0) Save("history.json", history.ToArray()); // спасённое сразу кладём на место
            Unhold(4000);
        }

        readonly List<string> early = new List<string>(); // ссылки из других программ, пришедшие во время запуска
        async void LostToast(string what) { await Task.WhenAny(greetedTask.Task, Task.Delay(8000)); await Task.Delay(1500); if (!IsDisposed) Toast("Файл испортился (" + what + "). TenseiM открыл запасную копию, если она была, а испорченный файл сохранил рядом. Не хватает закладок? Верни их в «Настройки» → «Перенос данных»"); }
        bool held; Tab waitOpen;
        async void Unhold(int ms)
        {
            if (ms > 0) await Task.Delay(ms);
            if (!held || IsDisposed) return;
            held = false; WarmUp(2500);
            Tab t = waitOpen; waitOpen = null;
            if (t != null && !t.Closed && t == active && t.View == null && !t.Internal) Open(t, t.Url);
        }

        // ---------- обновление и перенос данных ----------
        Updater.Found update; bool updating, installed;
        async void AutoUpdate()
        {
            await Task.Delay(9000);
            if (Bool(settings, "updates", true) && !IsDisposed) { Did("upd", 1, true); CheckUpdate(true); }
        }

        async void syncSoon() { await Task.Delay(6000); if (!IsDisposed) SyncNow(false); } // после приветствия

        // Другой профиль мог уже поставить новую версию: тогда нужен только перезапуск
        static string OnDisk() { try { Version v = AssemblyName.GetAssemblyName(Application.ExecutablePath).Version; v = new Version(v.Major, v.Minor, v.Build); return v > Updater.Mine ? Updater.Say(v) : null; } catch { return null; } }

        async void CheckUpdate(bool quiet)
        {
            if (updating || installed) return;
            string disk = OnDisk(); if (disk != null) { installed = true; Post(new { t = "upd", state = "ready", ver = disk }); return; }
            updating = true;
            if (!quiet) Post(new { t = "upd", state = "check" });
            try
            {
                update = await Task.Run(() => Updater.Check()); care["updOk"] = Now(); care["updAsk"] = 0; KeepCare(); if (Math.Abs(Web.Skew) > 1440) ClockToast();
                if (update != null) Post(new { t = "upd", state = "found", ver = update.Ver, size = update.Size, quiet = quiet });
                else if (!quiet) Post(new { t = "upd", state = "latest" });
            }
            catch (Exception ex) { Fault("Проверка обновления: " + ex.Message); UpdStale(); if (!quiet) Post(new { t = "upd", state = "error", text = Web.Why(ex), forged = ex is Updater.Forged }); }
            finally { updating = false; }
        }

        async void InstallUpdate()
        {
            if (updating || installed || update == null) return;
            string disk = OnDisk(); if (disk != null) { installed = true; Post(new { t = "upd", state = "ready", ver = disk }); return; }
            updating = true; Updater.Found f = update;
            Post(new { t = "upd", state = "load", ver = f.Ver, p = 0 });
            try
            {
                await Task.Run(() => Updater.Install(f, root.TrimEnd((char)92), Path.Combine(dir, "update"), p => { try { BeginInvoke((Action)(() => { if (!installed) Post(new { t = "upd", state = "load", ver = f.Ver, p = p }); })); } catch { } }));
                installed = true; Post(new { t = "upd", state = "ready", ver = f.Ver });
            }
            catch (UnauthorizedAccessException) { Post(new { t = "upd", state = "error", text = "нет прав на запись в папку браузера" }); }
            catch (Exception ex) { Fault("Обновление: " + ex.Message); Post(new { t = "upd", state = "error", text = Web.Full(ex) ? "на диске кончилось место" : Web.Why(ex), forged = ex is Updater.Forged }); }
            finally { updating = false; }
        }

        void RestartNew()
        {
            FormClosedEventHandler again = delegate { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--wait=" + Process.GetCurrentProcess().Id + " \"--profile=" + dir + "\"") { UseShellExecute = false }); };
            FormClosed += again; Close(); FormClosed -= again; // передумал закрывать из-за загрузок: само потом не откроется
        }

        async void SendImports() { var l = await Task.Run(() => Importer.Find()); Post(new { t = "imports", list = l.Select(x => new { id = x.Id, kind = x.Kind, browser = x.Browser, name = x.Name, at = x.At }).ToArray() }); }

        // Выбранные профили по очереди: в этот профиль или каждый в свой новый
        async void ImportAll(List<string> ids, bool withMarks, bool withHistory, bool apart)
        {
            var all = await Task.Run(() => Importer.Find());
            foreach (string id in ids.Distinct().Take(20))
            {
                var s = all.FirstOrDefault(x => x.Id == id); if (s == null) continue;
                Importer.Result r = await Task.Run(() => Importer.Load(s, withMarks, withHistory));
                if (!apart || r.Error != null) { Import(id, r); continue; }
                try { var o = await Task.Run(() => ImportNew(s, r)); Post(new { t = "imported", id = id, marks = r.Marks.Count, hist = r.History.Count, who = o.Id, name = o.Name }); } catch (Exception ex) { Post(new { t = "imported", id = id, error = ex.Message }); }
            }
            Post(new { t = "imported", id = "" }); if (apart) SendWho();
        }
        People.One ImportNew(Importer.Source s, Importer.Result r)
        {
            var seen = new HashSet<string>(); r.Marks = r.Marks.Where(b => seen.Add(b.U)).ToList();
            var o = People.Create(peopleHome, s.Name, Math.Abs(s.Id.GetHashCode() % 8), ""); string to = People.DirOf(peopleHome, o.Id); var j = new JavaScriptSerializer { MaxJsonLength = int.MaxValue };
            File.WriteAllText(Path.Combine(to, "bookmarks.json"), j.Serialize(r.Marks.Select(b => new { u = b.U, t = string.IsNullOrEmpty(b.T) ? b.U : b.T }).ToArray()), new UTF8Encoding(false));
            File.WriteAllText(Path.Combine(to, "settings.json"), "{\"v\":8,\"tileOften\":false}", new UTF8Encoding(false)); // без этого закладки сами встали бы на стартовую
            File.WriteAllText(Path.Combine(to, "history.json"), j.Serialize(r.History.OrderBy(x => x.D).Select(x => new { u = x.U, t = x.T, d = x.D }).ToArray()), new UTF8Encoding(false));
            return o;
        }

        void Import(string id, Importer.Result r)
        {
            int nm = 0, nh = 0; bool full = false;
            if (r.Error == null)
            {
                var have = new HashSet<string>(bookmarks.Select(x => Str(x, "u", "")));
                foreach (var b in r.Marks) if (have.Add(b.U)) { bookmarks.Add(new Dictionary<string, object> { { "u", b.U }, { "t", string.IsNullOrEmpty(b.T) ? b.U : b.T } }); nm++; }
                if (nm > 0) { Save("bookmarks.json", bookmarks.ToArray()); Post(new { t = "bookmarks", list = bookmarks }); }
                var seen = new HashSet<string>(history.Select(x => Str(x, "u", "") + "|" + (long)Num(x, "d", 0)));
                var all1 = r.History.Where(x => seen.Add(x.U + "|" + (long)x.D)).ToList(); var add = all1.Take(Math.Max(0, 5000 - history.Count)).ToList(); // своя история важнее, чужая занимает остаток места
                nh = add.Count; full = all1.Count > nh;
                if (nh > 0)
                {
                    var all = history.Concat(add.Select(x => new Dictionary<string, object> { { "u", x.U }, { "t", x.T }, { "d", x.D } })).OrderBy(x => Num(x, "d", 0)).ToList();
                    history.Clear(); history.AddRange(all); saveHistory = true; SaveAll();
                }
            }
            Post(new { t = "imported", id = id, marks = nm, hist = nh, full = full, error = r.Error });
        }

        void SendSys() { Post(new { t = "sys", known = true, ver = Updater.Say(Updater.Mine), lang = engineLang, def = WinLink.IsDefault(), auto = WinLink.AutoRun(), ready = WinLink.Ready(), engine = engineNew }); }

        object InitData(object hello) { return new { t = "init", hello = hello, settings = settings, bookmarks = bookmarks, favs = favHosts, favSmall = FavSmall(), anime = AnimePics(), series = SeriesList(), world = world, version = CoreWebView2Environment.GetAvailableBrowserVersionString(), max = WindowState == FormWindowState.Maximized }; }
        void SendInit() { Post(InitData(null)); tabsDirty = true; Flush(); }

        // ---------- вкладки ----------
        Tab NewTab(string url, bool priv, bool activate, Tab after = null)
        {
            Tab t = new Tab { Id = nextId++, Private = priv };
            int at = after != null ? tabs.IndexOf(after) + 1 : tabs.Count;
            int pins = tabs.Count(x => x.Pinned);
            tabs.Insert(Math.Max(at, pins), t);
            if (!string.IsNullOrEmpty(url)) Go(t, url);
            if (activate) Activate(t); else Dirty();
            return t;
        }

        void Go(Tab t, string text)
        {
            string u = Resolve(text);
            if (u == "") return;
            if (u.StartsWith("tensei:")) { t.Url = u; Dirty(); return; }
            if (t.Core != null) { t.Core.Navigate(u); return; }
            t.Url = u; t.Title = ""; t.Fav = FavFor(u); t.Loading = true; t.Asleep = false;
            Open(t, u);
            Dirty();
        }

        async void Open(Tab t, string url)
        {
            try
            {
                await WaitShield();
                if (Gone(t)) return;
                if (await MakeView(t) && t.Core != null) { if (t.Dock && url.StartsWith("chrome-extension://")) await t.Core.AddScriptToExecuteOnDocumentCreatedAsync(TabShim(active != null && !active.Internal && !active.Private ? active.Url : "")); t.Core.Navigate(url); MakeRoom(); } // место освобождаем, пока сайт уже грузится
            }
            catch (Exception ex) { t.Loading = false; Toast("Не удалось открыть: " + ex.Message); Dirty(); }
        }

        // Вкладку закрыли или унесли в другой мир, пока движок готовился: открывать её сейчас незачем
        bool Gone(Tab t) { if (t.Closed) return true; if (t.Dock || tabs.Contains(t)) return false; t.Loading = false; t.Asleep = true; return true; }

        async Task<bool> MakeView(Tab t)
        {
            await WaitVpn(); CoreWebView2Environment home = await EnvFor(t.Private);
            if (Gone(t) || t.View != null) return false; // уже создаётся
            if (!t.Private && spare != null)
            {
                WebView2 s = spare; spare = null; try { s.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal; } catch { }
                t.View = s; t.Ready = false;
                s.Bounds = t.Dock ? Rectangle.Round(dockHole) : Part(PageRect(), t);
                Wire(t, s);
                if (OnView(t)) s.Visible = true;
                WarmUp(1500);
                return true;
            }
            WebView2 v = new WebView2();
            t.View = v; t.Ready = false;
            Controls.Add(v);
            v.SendToBack();
            v.Bounds = PageRect();
            CoreWebView2ControllerOptions o = home.CreateCoreWebView2ControllerOptions();
            o.IsInPrivateModeEnabled = t.Private;
            try { await v.EnsureCoreWebView2Async(home, o); }
            catch { if (t.View == v) { t.View = null; Controls.Remove(v); } v.Dispose(); throw; } // иначе вкладка навсегда осталась бы пустой
            if (t.Closed || t.View != v) { v.Dispose(); return false; }
            Wire(t, v);
            if (t.Private) { t.Guard = null; t.Blocked = false; await ShieldPrivate(t, v.CoreWebView2); }
            if (!OnView(t)) v.Visible = false;
            return true;
        }

        void Wire(Tab t, WebView2 v)
        {
            CoreWebView2 c = v.CoreWebView2; CoreWebView2Environment home = t.Private && privEnv != null && vpnLive ? privEnv : env;
            c.Settings.IsWebMessageEnabled = false;
            c.Settings.AreHostObjectsAllowed = false;
            c.Settings.IsPasswordAutosaveEnabled = false; // пароли хранит сам TenseiM; те, что движок запомнил раньше, он подставляет по-прежнему
            c.Settings.IsGeneralAutofillEnabled = Bool(settings, "autofill", true);
            c.IsMuted = t.Muted; Protect(t, c); PwWire(t, c); MenuWire(t, c);
            if (t.Private) ApplyProfile(c.Profile);
            v.KeyDown += OnKeys;
            v.GotFocus += delegate { if (extView != null) BeginInvoke((Action)(() => ExtShut(true))); if (t != active && t == Other) BeginInvoke((Action)(() => { if (t == Other) Activate(t); })); };
            c.NavigationStarting += (s, a) => { t.Loading = true; if (t.Private && privBlock != null) { var set = PrivBlocks(t, c, Bool(settings, "shield", true) && !Spared(Host(a.Uri))); } Dirty(); };
            // Пока сайт не нарисовался, вместо белого листа виден цвет темы. Страницам без своего фона белый вернём, когда они загрузятся.
            v.DefaultBackgroundColor = BackColor;
            c.ContentLoading += (s, a) => { Program.Mark("siteContent"); v.DefaultBackgroundColor = BackColor; t.Paint++; if (!t.Dock) Reveal(t); };
            c.DOMContentLoaded += (s, a) => Painted(t, c);
            c.SourceChanged += (s, a) => { if (c.Source != "about:blank" || t.Url == "" || t.Popup) t.Url = c.Source; t.Fav = FavFor(t.Url); Dirty(); };
            c.HistoryChanged += (s, a) => Dirty(); c.ContentLoading += (s, a) => t.Renew = true;
            c.DocumentTitleChanged += (s, a) => { t.Title = c.DocumentTitle; if (t.Dock) PostDock(); else Record(t); Dirty(); };
            c.NavigationCompleted += (s, a) => { t.Loading = false; if (!a.IsSuccess) { v.DefaultBackgroundColor = Color.White; Reveal(t); } else { if (!t.Dock) Reveal(t); Painted(t, c); } if (a.IsSuccess && !t.Dock) { Record(t); ShootSoon(t); } Dirty(); if (t.Scroll > 0) { double y = t.Scroll; t.Scroll = 0; var go = c.ExecuteScriptAsync(ScrollCode(y)); } };
            t.Frames.Clear(); c.FrameCreated += (s, a) => AddFrame(t, a.Frame);
            c.IsDocumentPlayingAudioChanged += async (s, a) => { t.Audio = c.IsDocumentPlayingAudio; Dirty(); if (!t.Dock) { await WatchSeries(t); if (!t.Audio) SeriesKeep(); } };
            c.FaviconChanged += async (s, a) =>
            {
                try
                {
                    string page = c.Source;
                    if (string.IsNullOrEmpty(c.FaviconUri)) return;
                    using (Stream st = await c.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png))
                    using (MemoryStream ms = new MemoryStream())
                    {
                        if (st == null) return;
                        st.CopyTo(ms);
                        if (ms.Length == 0 || ms.Length > 60000) return;
                        byte[] png = ms.ToArray();
                        string fh = Host(page);
                        if (t.Private || !Regex.IsMatch(fh, "^[a-z0-9.-]+$")) { t.Fav = "data:image/png;base64," + Convert.ToBase64String(png); Dirty(); return; }
                        BigFav(c, fh); if (FavWide(Path.Combine(FavDir, "_" + fh + ".png")) >= 48) { string now = FavFor(page); if (Host(t.Url) == fh && t.Fav != now) { t.Fav = now; Dirty(); } return; } // чёткий значок мелким не заменяем
                        int hash = png.Aggregate(png.Length, (x, b) => unchecked(x * 31 + b)), had;
                        if (!favHash.TryGetValue(fh, out had) || had != hash)
                        {
                            string file = Path.Combine(dir, "fav", "_" + fh + ".png");
                            await Task.Run(() => File.WriteAllBytes(file, png));
                            favHash[fh] = hash;
                            if (favHosts.Add(fh)) Post(new { t = "fav", h = fh }); Tints(new[] { fh });
                        }
                        string fresh = FavFor(page);
                        if (Host(t.Url) == fh && t.Fav != fresh) { t.Fav = fresh; Dirty(); }
                    }
                }
                catch { }
            };
            c.NewWindowRequested += (s, a) => Child(t, a);
            c.WindowCloseRequested += (s, a) => BeginInvoke((Action)(() => { if (t.Dock) { HideDock(); CloseDock(t); } else CloseTab(t); }));
            c.ContainsFullScreenElementChanged += (s, a) => { if (t.Dock) return; if (t != active && t == Other && c.ContainsFullScreenElement) Activate(t); if (t == active) SetFull(c.ContainsFullScreenElement); };
            c.DownloadStarting += (s, a) => { a.Handled = true; Track(a.DownloadOperation, t.Private); };
            c.ProcessFailed += (s, a) =>
            {
                if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) BeginInvoke((Action)(() => Fell(t, c)));
                else if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) { if (home == env) BeginInvoke((Action)Restart); else BeginInvoke((Action)(() => PrivateFell(t, c, home))); }
            };
        }

        // Страница упала. Ту, что не на виду, просто выгружаем: откроется, когда к ней вернутся. Если падает раз за разом, сами больше не открываем, иначе она грузила бы компьютер без конца.
        void Fell(Tab t, CoreWebView2 c)
        {
            if (t.Closed || t.Core != c) return; t.Loading = false; t.Audio = false; t.Pip = false;
            if (!t.Dock && !OnView(t)) { Unload(t); return; }
            DateTime now = DateTime.UtcNow; t.Falls = (now - t.FellAt).TotalSeconds < 60 ? t.Falls + 1 : 1; t.FellAt = now;
            if (t.Falls > 3) { Toast("Страница падает раз за разом, больше сам её не открываю. Попробуй кнопку «Обновить»"); Dirty(); return; }
            Toast("Страница упала, открываю её заново"); try { c.Reload(); } catch { } Dirty();
        }
        // Упал отдельный движок приватных вкладок: остальной браузер работает дальше
        int privFalls; DateTime privFellAt;
        void PrivateFell(Tab t, CoreWebView2 c, CoreWebView2Environment gone)
        {
            if (privEnv == gone)
            {
                DateTime now = DateTime.UtcNow; privFalls = (now - privFellAt).TotalSeconds < 60 ? privFalls + 1 : 1; privFellAt = now; privEnv = null;
                if (privFalls > 3) { foreach (Tab x in tabs.Where(x => x.Private && x.View != null).ToArray()) Unload(x); Toast("Приватные вкладки падают раз за разом, больше сам их не открываю. Попробуй кнопку «Обновить»"); }
                else { Toast("Приватные вкладки упали, открываю их заново"); MovePrivate(); }
            }
            if (!t.Closed && t.Core == c && t.View != null) Unload(t); // осталась в другом мире
        }

        // Сайт или расширение просит новую вкладку. t: откуда просят, у расширений её может не быть.
        async void Child(Tab t, CoreWebView2NewWindowRequestedEventArgs a)
        {
            a.Handled = true; bool ext = ByExt(t, a);
            if (!a.IsUserInitiated && !ext && Bool(settings, "popups", true) && !(t != null && Strs(settings, "popOk").Contains(Host(t.Url))))
            {
                if (t != null && Regex.IsMatch(a.Uri, "^https?:", RegexOptions.IgnoreCase)) Post(new { t = "popup", url = a.Uri, from = Host(t.Url), priv = t.Private }); else Toast("Заблокировано всплывающее окно"); return;
            }
            if (Regex.IsMatch(a.Uri, "^(tensei|edge|chrome|view-source|devtools):", RegexOptions.IgnoreCase) || a.Uri.StartsWith("file:") && (t == null || !t.Url.StartsWith("file:"))) return;
            CoreWebView2Deferral d = a.GetDeferral();
            try
            {
                Tab n = new Tab { Id = nextId++, Private = t != null && t.Private, Url = "about:blank", Popup = true, Loading = true }; // адрес покажем, когда сайт действительно откроется: иначе страница могла бы прикрыться чужим
                int at = t == null || ext ? tabs.IndexOf(active) : tabs.IndexOf(t); tabs.Insert(at < 0 || t != null && t.Dock ? tabs.Count : Math.Max(at + 1, tabs.Count(x => x.Pinned)), n); if (t != null && !ext && !t.Dock) n.Group = t.Group; // ссылка из группы открывается в ней же
                if (await MakeView(n)) a.NewWindow = n.Core; // сначала связь с открывшим сайтом, потом показ: на ней держится вход через Google и другие сервисы
                if (!n.Closed) Activate(n);
            }
            catch (Exception ex) { Toast("Не удалось открыть окно: " + ex.Message); }
            finally { d.Complete(); }
        }

        bool restarting, crashed; // crashed: закрываемся из-за падения движка, удачным такой запуск не считаем
        void Restart()
        {
            if (restarting || IsDisposed) return;
            restarting = crashed = true;
            Fault("Движок остановился"); KeepFaults();
            MessageBox.Show(this, Boots.Failed > 0 ? "Движок снова остановился. Вкладки на месте, сейчас TenseiM попробует открыться ещё раз. Если не поможет, перезагрузи компьютер: Windows могла не закончить обновление." : "Движок внезапно остановился. Вкладки на месте, сейчас TenseiM откроется заново.", "TenseiM");
            RestartNew();
        }

        // Что сейчас видно на странице: пусто, рисунок без своего фона или цвет фона.
        const string LookCode = "(()=>{const d=document,b=d.body,g=e=>getComputedStyle(e).backgroundColor,n=c=>c==='transparent'||/rgba\\(.*, 0\\)/.test(c);if(!b)return '';for(let e=d.elementFromPoint(innerWidth/2,innerHeight/2);e;e=e.parentElement){const r=e.getBoundingClientRect();if(!n(g(e))&&(r.width>=innerWidth*.9&&r.height>=innerHeight*.9||e===b||e===d.documentElement))return n(g(d.documentElement))?n(g(b))?g(e):g(b):g(d.documentElement)}if(!n(g(b)))return g(b);if(!n(g(d.documentElement)))return g(d.documentElement);const w=b.innerText.trim().length;return w>40?'plain':w||[...b.querySelectorAll('img,svg,canvas,video,input,embed,object')].slice(0,60).some(e=>{const r=e.getBoundingClientRect();return r.width>2&&r.height>2})?'few':''})()";
        // Белый лист кладём только под страницу без своего фона, на которой уже что-то есть. Боковое окно до этого показывает кружок.
        async void Painted(Tab t, CoreWebView2 c)
        {
            int run = ++t.Paint;
            for (int i = 0; i < 60; i++)
            {
                string look = "";
                try { look = js.Deserialize<string>(await c.ExecuteScriptAsync(LookCode)) ?? ""; } catch { }
                if (run != t.Paint || t.Closed || t.View == null) return;
                if (look != "" && !(look == "few" && t.Loading) || i == 59) // «Загрузка…» ещё не страница
                {
                    Match m = Regex.Match(look, @"^rgb\((\d+), (\d+), (\d+)\)$");
                    Color own = m.Success ? Color.FromArgb(int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), int.Parse(m.Groups[3].Value)) : Color.White;
                    try { t.View.DefaultBackgroundColor = own; t.View.BackColor = own; } catch { }
                    Reveal(t); return;
                }
                await Task.Delay(i < 20 ? 100 : 200);
                if (run != t.Paint || t.Closed || t.View == null) return;
            }
        }

        void Reveal(Tab t)
        {
            if (t.Ready) return;
            t.Ready = true;
            Program.Mark("siteShown");
            if (OnView(t)) LayoutAll();
            if (t == active && t.View != null) Focus(t.View);
            if (t.Dock) PostDock();
            Dirty();
        }

        void Activate(Tab t)
        {
            if (full) SetFull(false); ExtShut(true); staying = false;
            Tab old = active;
            active = t;
            t.Last = DateTime.UtcNow; Thin(t, false);
            if (old != null && old != t) { old.Last = DateTime.UtcNow; if (old.Audio && !old.Pip && !OnView(old) && Bool(settings, "pipAuto", true)) Pip(old, true); }
            if (t.Pip) ClosePip(t);
            if (!t.Internal && t.View == null) { t.Loading = true; t.Asleep = false; if (held) waitOpen = t; else Open(t, t.Url); }
            int turn = ++switchTurn; bool swap = t.View != null && t.Ready && t.Core != null && !t.View.Visible;
            waiting = swap; // окно под сайт с внутренней страницы откроем, когда сайт нарисуется
            if (t.View != null)
            {
                t.Asleep = false;
                t.View.Bounds = Part(PageRect(), t);
                if (swap) t.View.SendToBack();
                t.View.Visible = true;
            }
            if (t.Internal && old != null && old != t && old.View != null && old.View.Visible && old.Ready && pairA == null && WindowState != FormWindowState.Minimized) { StayTillShown(t, turn); return; }
            ShowOther();
            Dirty(); Flush(); // отклик на щелчок сразу, без очереди
            if (swap) SwapWhenDrawn(t, turn, old != null && old.View != null && old.View.Visible && old.Ready); else FinishSwitch(t);
        }

        int switchTurn; bool waiting, staying; TaskCompletionSource<bool> shownPage;
        // С сайта на страницу браузера: сайт остаётся на экране, пока интерфейс её не нарисует. Иначе мелькает пустой лист.
        async void StayTillShown(Tab t, int turn)
        {
            staying = true; var done = shownPage = new TaskCompletionSource<bool>();
            Dirty(); Flush(); if (ui != null) Focus(ui);
            await Task.WhenAny(done.Task, Task.Delay(250));
            if (turn != switchTurn) return;
            staying = false; if (t != active || t.Closed) { LayoutAll(); return; }
            FinishSwitch(t);
        }
        // Прежняя вкладка остаётся на экране, пока новая не покажет первый кадр: иначе между ними мелькает пустой лист.
        async void SwapWhenDrawn(Tab t, int turn, bool overSite)
        {
            if (overSite) waiting = false;
            LayoutAll();
            try
            {
                Task drawn = t.Core.CallDevToolsProtocolMethodAsync("Runtime.evaluate", "{\"expression\":\"new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))\",\"awaitPromise\":true}");
                await Task.WhenAny(drawn, Task.Delay(300));
            }
            catch { }
            if (turn != switchTurn || t != active || t.Closed) return;
            waiting = false;
            FinishSwitch(t);
        }

        void FinishSwitch(Tab t)
        {
            LayoutAll();
            foreach (Tab x in tabs)
                if (x != t && x != Other && x.View != null && x.View.Visible && x.Core != null)
                    x.View.Visible = false;
            if (t.Ready && t.View != null) Focus(t.View); else if (ui != null) Focus(ui);
        }
        void CloseTab(Tab t)
        {
            if (t == null || t.Closed || ParkedClose(t)) return;
            int i = tabs.IndexOf(t); Tab mate = t == pairA ? pairB : t == pairB ? pairA : null;
            if (mate != null) pairA = pairB = null;
            t.Closed = true; named.Remove(t);
            tabs.Remove(t);
            RingAdd(t, i);
            if (t == active)
            {
                if (full) SetFull(false);
                active = null;
                if (tabs.Count == 0) NewTab("", false, true);
                else Activate(mate ?? tabs[Math.Min(i, tabs.Count - 1)]);
            }
            else if (mate != null) LayoutAll();
            Drop(t);
            Dirty();
        }

        void Drop(Tab t)
        {
            WebView2 v = t.View; upgrades.Remove(t);
            t.View = null; t.Ready = false; t.Audio = false; t.Pip = false; t.Slim = false;
            if (v == null) return;
            Controls.Remove(v);
            if (v.CoreWebView2 != null) Bury(v); // иначе освободит MakeView
        }

        // Закрытие страницы на миг останавливает окно. Закрываем по одной с паузами, чтобы кнопки не замирали.
        readonly Queue<WebView2> grave = new Queue<WebView2>(); bool burying;
        async void Bury(WebView2 v)
        {
            try { v.CoreWebView2.IsMuted = true; } catch { }
            grave.Enqueue(v); if (burying) return; burying = true;
            try { while (grave.Count > 0) { await Task.Delay(60); try { grave.Dequeue().Dispose(); } catch { } } } finally { burying = false; }
        }

        void Internal(string page)
        {
            string u = "tensei:" + page; bool priv = active != null && active.Private; // из приватной вкладки всё открывается приватно
            Tab t = tabs.FirstOrDefault(x => x.Url == u && x.Private == priv);
            if (t == null && active != null && active.Url == "") { t = active; t.Url = u; }
            if (t == null) { t = NewTab("", priv, false, active); t.Url = u; }
            Activate(t);
        }

        // ---------- экономия ресурсов ----------
        bool Quiet(Tab t) { return !OnView(t) && !t.Pip && t.View != null && t.Core != null && !t.Audio && !t.Loading && !t.Core.ContainsFullScreenElement; }

        // Зависшая страница не ответит никогда. Ждём с пределом, иначе из-за неё одной встала бы вся экономия памяти.
        static async Task<T> Within<T>(Task<T> ask, int ms)
        {
            if (await Task.WhenAny(ask, Task.Delay(ms)) == ask) return await ask;
            var quiet = ask.ContinueWith(x => x.Exception, TaskContinuationOptions.OnlyOnFaulted); throw new TimeoutException();
        }
        static bool Deaf(Tab t) { return t.DeafAt != DateTime.MinValue && (DateTime.UtcNow - t.DeafAt).TotalSeconds > 60; } // молчит больше минуты: зависла совсем

        // Запрос в строке поиска не черновик: терять там нечего, а на Ютубе он висит всегда, и вкладка из-за него никогда не выгружалась.
        // Поиск узнаём по полю, по его имени и подписи или по тому, что этот же текст уже есть в адресе страницы.
        const string Draft = "(()=>{const u=[...new URLSearchParams(location.search).values()].map(x=>x.trim()),"
            + "find=(e,v)=>u.includes(v)||e.closest('[role=search]')||e.tagName==='INPUT'&&(e.type==='search'||e.getAttribute('role')==='searchbox'||/^(q|query|keywords?|search([_-]?\\w+)?)$/i.test(e.name)||/^(search|\\u043f\\u043e\\u0438\\u0441\\u043a|\\u043f\\u043e\\u0448\\u0443\\u043a)(?![\\w\\u0400-\\u04ff])/i.test((e.getAttribute('aria-label')||e.placeholder).trim())),"
            + "draft=e=>{if(!e.offsetHeight)return false;const v=(e.isContentEditable?e.textContent:e.value).trim();return v&&(e.isContentEditable||/^(text|search|email|url|tel|number|textarea)$/.test(e.type)&&e.value!==e.defaultValue)&&!find(e,v)};"
            + "return [Math.round(scrollY),[...document.querySelectorAll('input,textarea,[contenteditable=true]')].some(draft)?1:0]})()";
        async Task Remember(Tab t, int ms = 1500)
        {
                // Запоминаем место на странице и недописанный текст: спящую вкладку потом можно выгрузить без потерь.
                string st; try { st = await Within(t.Core.ExecuteScriptAsync(Draft), ms); }
                catch (TimeoutException) { if (t.DeafAt == DateTime.MinValue) t.DeafAt = DateTime.UtcNow; if (Deaf(t)) return; throw; }
                t.DeafAt = DateTime.MinValue;
                double[] v = js.Deserialize<double[]>(st);
                if (v != null && v.Length == 2) { t.Scroll = v[0]; t.Typed = v[1] > 0; }
        }

        // Страница не на виду отдаёт лишнюю память сразу, не дожидаясь сна. При возврате всё восстанавливается само.
        static void Thin(Tab t, bool on)
        {
            if (t.Slim == on || t.Core == null) return; t.Slim = on;
            try { t.Core.MemoryUsageTargetLevel = on ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal; } catch { }
        }

        async Task Sleep(Tab t)
        {
            if (!Quiet(t) || t.Asleep) return;
            try
            {
                t.View.Visible = false;
                await Remember(t);
                if (!Quiet(t)) return;
                if (await Within(t.Core.TrySuspendAsync(), 3000) && t != active) { t.Asleep = true; Dirty(); }
            }
            catch { }
            if (Deaf(t) && !t.Asleep && Quiet(t) && !t.Typed && !t.Pinned && !t.Private) Unload(t); // зависла и только греет процессор
        }

        bool CanUnload(Tab t) { return Quiet(t) && t.Asleep && !t.Pinned && !t.Private && !t.Typed; }
        async Task SleepAll()
        {
            int n = 0, nap = 0, loud = 0;
            foreach (Tab x in tabs.ToArray()) { bool slept = x.Asleep; await Sleep(x); if (CanUnload(x)) { Unload(x); n++; } else if (!slept && x.Asleep) nap++; else if (x != active && x.Audio) loud++; }
            Toast(n + nap == 0 ? loud > 0 ? "Освобождать нечего: в фоне только вкладки со звуком" : "Освобождать нечего, фон и так спит" : "Память освобождена. " + (n > 0 ? "Убрано из памяти вкладок: " + n + (nap > 0 ? ", уснули: " + nap : "") : "Уснули вкладки: " + nap));
        }

        void Unload(Tab t) { double y = t.Scroll; Drop(t); t.Scroll = y; t.Asleep = true; Dirty(); }

        // Сон освобождает мало памяти, почти всю отдаёт выгрузка. Поэтому несколько последних вкладок только спят
        // и открываются мгновенно, а остальные выгружаются: адрес, заголовок и место на странице сохраняются.
        async void SlowTick()
        {
            slowTicks++;
            SaveAll(false); SaveAgain(); KeepFaults(); SyncTick(); if (slowTicks % 30 == 0) KeepCopy(false);
            string mode = Str(settings, "saver", "max");
            double nap = mode == "max" ? .5 : 3, drop = mode == "max" ? 3 : 15;
            int keep = mode == "max" ? 2 : 5;
            DateTime now = DateTime.UtcNow; CareTick(now);
            await CheckPips(); await SeriesTick(); await ShootTick(now); await RestDocks(now); RestKeeper(); CrowTick(); if (mode != "off") StepAway(now);
            foreach (Tab t in tabs) if (!t.Slim && Quiet(t) && !t.Asleep && (now - t.Last).TotalSeconds >= 10) Thin(t, true);
            if (mode != "off")
            {
                foreach (Tab t in tabs.ToArray())
                    if (!t.Asleep && Quiet(t) && (now - t.Last).TotalMinutes >= nap) await Sleep(t);
                foreach (Tab t in tabs.Where(x => x != active && x.View != null).OrderByDescending(x => x.Last).Skip(keep).ToArray())
                    if (CanUnload(t) && (now - t.Last).TotalMinutes >= drop) Unload(t);
                // Окно свёрнуто: усыпляем и открытую вкладку, если в ней не играет звук.
                if (active != null && WindowState == FormWindowState.Minimized && (now - minimizedAt).TotalMinutes >= nap && active.Core != null && !active.Asleep && !active.Audio && !active.Pip && !active.Loading)
                    try { Tab a = active; if (await Within(a.Core.TrySuspendAsync(), 3000)) a.Asleep = true; } catch { }
            }
        }
        DateTime minimizedAt;

        // Человек ушёл в другую программу: открытая страница и интерфейс отдают лишнюю память, видео обоев выгружается.
        // Страницы со звуком и видео поверх окон не трогаем. При возврате всё становится как было.
        DateTime leftAt = DateTime.MaxValue; bool away;
        IEnumerable<Tab> Seen { get { return new[] { active, Other, dockOpen ? dock : null }.Where(x => x != null && x.Core != null).ToArray(); } }
        void StepAway(DateTime now)
        {
#if TEST
            if (File.Exists(Path.Combine(dir, "away.on"))) { if (leftAt == DateTime.MaxValue) { leftAt = now.AddMinutes(-1); Post(new { t = "focus", on = false }); } } else if (away) { ComeBack(); Post(new { t = "focus", on = true }); }
#endif
            if (leftAt == DateTime.MaxValue || ui == null || ui.CoreWebView2 == null || !uiReady || ActiveForm != null || !away && (now - leftAt).TotalSeconds < (WindowState == FormWindowState.Minimized ? 5 : 30)) return;
            foreach (Tab t in Seen) Thin(t, !t.Audio && !t.Pip && !t.Loading && !t.Core.ContainsFullScreenElement);
            if (away) return; away = true;
            Post(new { t = "away", on = true }); UiLow(true);
        }
        void ComeBack()
        {
            leftAt = DateTime.MaxValue; if (!away) return; away = false;
            foreach (Tab t in Seen) Thin(t, false);
            UiLow(false); Post(new { t = "away", on = false });
        }
        void UiLow(bool on) { try { ui.CoreWebView2.MemoryUsageTargetLevel = on ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal; } catch { } }
        // [память МБ, процессор %]
        async Task<double[]> Usage()
        {
            if (measuring) return lastUsage;
            measuring = true;
            try
            {
                var ids = new List<int> { Process.GetCurrentProcess().Id };
                try { ids.AddRange(EngineIds()); } catch { }
                return lastUsage = await Task.Run(() =>
                {
                    double mem = 0, cpu = 0;
                    DateTime now = DateTime.UtcNow;
                    double span = Math.Max(1, (now - cpuAt).TotalMilliseconds) * Environment.ProcessorCount;
                    foreach (int id in ids)
                        try
                        {
                            using (Process p = Process.GetProcessById(id))
                            {
                                mem += PrivateMb(p);
                                TimeSpan t = p.TotalProcessorTime, was;
                                if (cpuPrev.TryGetValue(id, out was)) cpu += (t - was).TotalMilliseconds / span * 100;
                                cpuPrev[id] = t;
                            }
                        }
                        catch { }
                    cpuAt = now;
                    return new[] { mem, cpu };
                });
            }
            finally { measuring = false; }
        }
        bool measuring;
        double[] lastUsage = { 0, 0 };

        // Держим одну пустую вкладку наготове: новая страница открывается без ожидания запуска движка.
        WebView2 spare;
        bool warming;
        async void WarmUp(int delay)
        {
            if (warming || spare != null || gaming || !Bool(settings, "warm", true)) return;
            warming = true;
            try
            {
                await Task.Delay(delay);
                double cap = Num(settings, "memLimit", 512);
                if (IsDisposed || !uiReady || gaming || (cap > 0 && (await Usage())[0] > cap * .7)) return;
                WebView2 v = new WebView2 { Visible = false };
                Controls.Add(v);
                v.SendToBack();
                v.Bounds = PageRect();
                try { await v.EnsureCoreWebView2Async(env, env.CreateCoreWebView2ControllerOptions()); } catch { if (!IsDisposed) { Controls.Remove(v); v.Dispose(); } throw; }
                if (IsDisposed || !uiReady) { v.Dispose(); return; }
                v.CoreWebView2.NewWindowRequested += (s, a) => { if (v == spare) Child(null, a); }; // новую вкладку от имени расширения движок может попросить и здесь
                spare = v; try { v.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low; } catch { }
            }
            catch { }
            finally { warming = false; }
        }
        // ---------- сообщения от интерфейса ----------
        async void OnUi(object s, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (!e.Source.StartsWith(UiHome)) return;
            try
            {
                var m = js.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson);
                Tab t = m.ContainsKey("id") ? tabs.FirstOrDefault(x => x.Id == (int)Num(m, "id", -1)) : active;
                if (t == null && m.ContainsKey("id")) return; // вкладку уже закрыли
                switch (Str(m, "cmd", ""))
                {
                    case "ready": Boot(); break;
                    case "sys": SendSys(); break;
                    case "greeted": Program.Mark("greeted"); greetedTask.TrySetResult(true); Unhold(0); break;
                    case "updCheck": CheckUpdate(false); break;
                    case "updGo": InstallUpdate(); break;
                    case "updRestart": if (installed) RestartNew(); break;
                    case "imports": SendImports(); break;
                    case "import": ImportAll(Strs(m, "from").ToList(), Bool(m, "marks", false), Bool(m, "history", false), Bool(m, "apart", false)); break;
                    case "who": SendWho(); break;
                    case "whoOpen": case "whoNew": case "whoSet": case "whoDrop": WhoCommand(Str(m, "cmd", ""), m); break;
                    case "sync": case "syncPick": case "syncPhrase": case "syncStart": case "syncNow": case "syncOff": case "syncName": case "syncOpt": case "syncDrop": SyncCommand(Str(m, "cmd", ""), m); break;
                    case "acc": PostAcc(); break;
                    case "accStart": case "accCode": case "accAgain": case "accPass": case "accLater": case "accFolder": case "accCancel": case "accOut": AccCommand(Str(m, "cmd", ""), m); break;
                    case "pwList": case "pwAns": case "pwFill": case "pwShow": case "pwSave": case "pwDrop": case "pwNever": case "pwIn": case "pwWipe": case "pwOut": PwCommand(Str(m, "cmd", ""), m, t); break;
                    case "translate": Translate(t, Str(m, "words", "")); break;
                    case "lang": Lang.Set(Str(m, "code", "ru")); settings["lang"] = Lang.Code; Save("settings.json", settings); RetellExt(); uiAlive = uiLoaded = false; OpenUi(); WatchUi(); break;
                    case "langRestart": RestartNew(); break;
                    case "defBrowser": WinLink.Register(); Process.Start("ms-settings:defaultapps?registeredAppUser=TenseiM"); break;
                    case "autorun": WinLink.SetAutoRun(Bool(m, "on", false)); SendSys(); break;
                    case "warmUp": WinLink.SetReady(Bool(m, "on", false)); SendSys(); break;
                    case "layout": ReadLayout(m); break;
                    case "shown": if (shownPage != null && active != null && active.Id == (int)Num(m, "id", -1)) shownPage.TrySetResult(true); break;
                    case "split": SplitCommand(m, t); break;
                    case "dock": if (Str(m, "url", "") != "") OpenDock(Str(m, "url", "")); else HideDock(); break;
                    case "dockAct": if (dock != null && dock.Core != null) { if (Str(m, "act", "") == "reload") dock.Core.Reload(); else if (Str(m, "act", "") == "home") dock.Core.Navigate(dock.Home); else if (Str(m, "act", "") == "tab") { string du = dock.Url; HideDock(); NewTab(du, false, true); } } break;
                    case "dockDrop": Tab gone = docks.FirstOrDefault(x => x.Home == Str(m, "url", "")); if (gone != null) { if (gone == dock) HideDock(); CloseDock(gone); } break;
                    case "report": Report(); break;
                    case "uiErr": Fault("Интерфейс: " + Str(m, "text", "")); break;
                    case "shieldOff":
                        privOff = Strs(m, "priv"); settings["shieldOff"] = Strs(m, "off"); if (m.ContainsKey("on")) settings["shield"] = Bool(m, "on", true);
                        await ApplyShield(); foreach (Tab p in tabs.Where(p => p.Private && p.Core != null).ToArray()) await ShieldPrivate(p, p.Core);
                        if (!t.Private) await ShieldOff(Strs(settings, "shieldOff"));
                        if (Bool(m, "again", false) && !t.Closed && t.Core != null) t.Core.Reload(); // обновляем страницу, только когда блокировщики уже приняли новый список
                        break;
                    case "copies": SendCopies(); break;
                    case "copyTake": TakeCopy(Str(m, "copy", "")); break;
                    case "toPage": if (Drawn(active)) Focus(active.View); break;
                    case "extFind": ExtFind(Str(m, "text", "")); break;
                    case "extNo": ExtNo(); ExtSay(""); break;
                    case "extYes": ExtYes(Str(m, "ext", "")); break;
                    case "extOn": ExtOn(Str(m, "ext", ""), Bool(m, "on", false)); break;
                    case "extDrop": ExtDrop(Str(m, "ext", "")); break;
                    case "extUpd": ExtUpdate(); break;
                    case "listsGo": var fr = FreshLists(true); break;
                    case "restart": RestartNew(); break;
                    case "extPop": ExtPop(Str(m, "ext", "")); break;
                    case "extShut": ExtShut(false); break;
                    case "extPage": ExtPage(Str(m, "ext", "")); break;
                    case "vpnOn": VpnOn(Str(m, "cc", vpnCc)); break;
                    case "vpnOff": VpnOff(); break;
                    case "vpnCc": VpnRoute(Str(m, "cc", "")); break;
                    case "pip": Pip(t, false); break;
                    case "news": SendNews(Bool(m, "force", false)); break;
                    case "shot": await Shot(); break;
                    case "animePic": AnimePic(Str(m, "name", ""), Bool(m, "hevc", false)); break;
                    case "livePoster": LivePoster(Str(m, "name", ""), Str(m, "full", ""), Str(m, "s", ""), Str(m, "b", "")); break;
                    case "note": NoteCommand(m); break;
                    case "lookup":
                        string lq = Str(m, "q", "").Trim().ToLowerInvariant();
                        Post(new { t = "lookup", seq = Num(m, "seq", 0), list = lq == "" ? new object[0] : Enumerable.Reverse(history).Where(h => Has(h, lq)).GroupBy(h => Str(h, "u", "")).Take(8).Select(g => (object)g.First()).ToArray() }); break;
                    case "newTab": NewTab(Str(m, "url", ""), Bool(m, "private", Str(m, "url", "") != "" && active != null && active.Private), !Bool(m, "back", false)); break;
                    case "close": CloseTab(t); break;
                    case "closeOthers": foreach (Tab x in tabs.ToArray()) if (x != t && !x.Pinned) CloseTab(x); Activate(t); break;
                    case "closeMany": CloseMany(m, t); break;
                    case "newNear": Tab near = NewTab("", false, false, t); if (!t.Pinned) near.Group = t.Group; Activate(near); break;
                    case "refresh": if (t.Internal) break; if (t.Core != null && t.Ready && !t.Asleep) t.Core.Reload(); else Activate(t); break;
                    case "weather": WeatherCommand(m); break;
                    case "activate": Activate(t); break;
                    case "move":
                        tabs.Remove(t);
                        int pins = tabs.Count(x => x.Pinned), to = (int)Num(m, "index", 0);
                        to = t.Pinned ? Math.Min(to, pins) : Math.Max(to, pins);
                        tabs.Insert(Math.Max(0, Math.Min(tabs.Count, to)), t);
                        Dirty(); break;
                    case "pin":
                        t.Pinned = !t.Pinned; tabs.Remove(t);
                        tabs.Insert(tabs.Count(x => x.Pinned), t);
                        Dirty(); break;
                    case "mute": t.Muted = !t.Muted; if (t.Core != null) t.Core.IsMuted = t.Muted; Dirty(); break;
                    case "dup": Tab twin = NewTab(t.Url, t.Private, false, t); twin.Look = t.Look; twin.Group = t.Group; Activate(twin); break;
                    case "tabLook": t.Look = LookOf(Part(m, "look")); Dirty(); break;
                    case "order": OrderTabs(m); break;
                    case "group": GroupCommand(m); break;
                    case "sleep":
                        await Sleep(t);
                        if (!t.Asleep) Toast("Вкладка не уснула: " + (t.Audio ? "в ней играет звук" : t.Loading ? "она ещё открывается" : OnView(t) ? "она на экране" : t.Pip ? "её видео открыто поверх окон" : "сайт сейчас занят")); break;
#if TEST
                    case "trayTest": File.WriteAllText(Path.Combine(dir, "tray.txt"), TrayTest(Str(m, "shot", ""), (int)Num(m, "press", -1))); break;
#endif
                    case "sleepAll": await SleepAll(); break;
                    case "reborn": Reborn(); break;
                    case "ring": RingCommand(m); break;
                    case "series": SeriesCommand(m); break;
                    case "world": WorldCommand(m); break;
                    case "guide": GuideCommand(m); break;
                    case "crow": CrowCommand(Str(m, "act", "say")); break;
                    case "open": Internal(Str(m, "page", "settings")); break;
                    case "nav":
                        if (t.Url.StartsWith("tensei:")) NewTab(Str(m, "text", ""), t.Private, true, t);
                        else { Go(t, Str(m, "text", "")); if (t.Ready && t.View != null) Focus(t.View); }
                        break;
                    case "back": if (t.Core != null && t.Core.CanGoBack) t.Core.GoBack(); break;
                    case "forward": if (t.Core != null && t.Core.CanGoForward) t.Core.GoForward(); break;
                    case "reload": if (t.Core != null) { if (t.Loading) { t.Core.Stop(); t.Loading = false; Dirty(); } else t.Core.Reload(); } break;
                    case "find": Find(); break;
                    case "print": if (t.Core != null) t.Core.ShowPrintUI(CoreWebView2PrintDialogKind.Browser); break;
                    case "devtools": if (t.Core != null) t.Core.OpenDevToolsWindow(); break;
                    case "zoom":
                        if (t.View != null && t.Core != null)
                        {
                            if (Str(m, "d", "") == "get") { Post(new { t = "zoom", v = Math.Round(t.View.ZoomFactor * 100) }); break; } // меню только спрашивает
                            double d = Num(m, "d", 0);
                            t.View.ZoomFactor = d == 0 ? 1 : Math.Max(0.3, Math.Min(4, Math.Round(t.View.ZoomFactor + d, 2)));
                            Post(new { t = "zoom", v = Math.Round(t.View.ZoomFactor * 100) });
                        }
                        break;
                    case "settings":
                        settings = (Dictionary<string, object>)m["data"];
                        Color bg = Hex(Str(settings, "base", "#120f17"));
                        if (bg != BackColor) { BackColor = bg; }
                        ApplyProfile(ui.CoreWebView2.Profile); if (keeper != null && keeper.CoreWebView2 != null) ApplyProfile(keeper.CoreWebView2.Profile);
                        foreach (Tab x in tabs) if (x.Core != null)
                            {
                                x.Core.Settings.IsGeneralAutofillEnabled = Bool(settings, "autofill", true);
                                if (x.Private) ApplyProfile(x.Core.Profile);
                            }
                        Save("settings.json", settings); TrayShow(); CrowTick(); if (guide != null) GuideDress();
                        await ApplyShield();
                        break;
                    case "bookmark":
                        string bu = Str(m, "url", "");
                        var bk = bookmarks.FirstOrDefault(x => Str(x, "u", "") == bu);
                        if (bk != null) bookmarks.Remove(bk);
                        else if (bu != "") bookmarks.Add(new Dictionary<string, object> { { "u", bu }, { "t", Str(m, "title", bu) } });
                        Save("bookmarks.json", bookmarks.ToArray());
                        Post(new { t = "bookmarks", list = bookmarks });
                        break;
                    case "marks": SetMarks(m); break;
                    case "markPic": MarkPic(Str(m, "url", "")); break;
                    case "favLoad": await FavLoad(m); break;
                    case "favPng": FavPng(Str(m, "h", ""), Str(m, "data", "")); break;
                    case "suggest": Post(new { t = "suggest", seq = Num(m, "seq", 0), list = Suggest(Str(m, "q", "")) }); break;
                    case "history":
                        string q = Str(m, "q", "").ToLowerInvariant();
                        Post(new { t = "history", list = Enumerable.Reverse(history).Where(h => q == "" || Has(h, q)).Take((int)Num(m, "n", 600)).ToArray(), n = (int)Num(m, "n", 600) });
                        break;
                    case "historyDel":
                        double when = Num(m, "d", 0); string hu = Str(m, "url", "");
                        history.RemoveAll(h => Num(h, "d", 0) == when && Str(h, "u", "") == hu); saveHistory = false; Save("history.json", history.ToArray()); DropTwin("history.json"); SyncForget(hu, when); RingForget(hu); break;
                    case "top": object[] tops = TopSites(); Post(new { t = "top", list = tops }); break;
                    case "tints": Tints(L2(m)); break;
                    case "clear":
                        if (Bool(m, "history", false)) { downloads.RemoveAll(x => x.Done); SaveDownloads(); dlDirty = true; Kick(); }
                        await ClearData(m); break;
                    case "wall": PickWall(); break;
                    case "barPic": PickBar(Str(m, "to", ""), Str(m, "key", "")); break;
                    case "barSave": SaveBar(m); break;
                    case "perf":
                        double[] us = await Usage();
                        Post(new { t = "perf", limit = Num(settings, "memLimit", 512), mem = Math.Round(us[0]), cpu = Math.Round(us[1], 1), total = tabs.Count, asleep = tabs.Count(x => x.Asleep), live = tabs.Count(x => x.View != null && !x.Asleep), off = tabs.Count(x => x.View == null && !x.Internal) });
                        break;
                    case "dl": DlCommand((int)Num(m, "dl", 0), Str(m, "act", "")); break;
                    case "downloads": dlDirty = true; Flush(); break;
                    case "win":
                        string w = Str(m, "act", "");
                        if (w == "min") WindowState = FormWindowState.Minimized;
                        else if (w == "max") WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                        else if (w == "close") Close();
                        else if (w == "full") SetFull(!full);
                        else if (w == "move") { if (Native.LeftDown()
#if TEST
 || true
#endif
) { Native.ReleaseCapture(); Native.PostMessage(Handle, 0xA1, new IntPtr(2), Native.CursorParam()); } }
            else if (w == "menu") { bool z = WindowState == FormWindowState.Maximized; IntPtr sm = Native.GetSystemMenu(Handle, false); foreach (int[] it in new[] { new[] { 0xF120, z ? 0 : 1 }, new[] { 0xF010, z ? 1 : 0 }, new[] { 0xF000, z ? 1 : 0 }, new[] { 0xF030, z ? 1 : 0 } }) Native.EnableMenuItem(sm, (uint)it[0], (uint)it[1]); Point c = Cursor.Position; int cmd = Native.TrackPopupMenu(sm, 0x100, c.X, c.Y, 0, Handle, IntPtr.Zero); if (cmd != 0) Native.PostMessage(Handle, 0x112, new IntPtr(cmd), IntPtr.Zero); }
            else if (w == "top") { Native.ReleaseCapture(); Native.PostMessage(Handle, 0xA1, new IntPtr(12), IntPtr.Zero); }
                        break;
                }
            }
            catch (Exception ex) { Toast("Ошибка: " + ex.Message); }
        }

        async Task ClearData(Dictionary<string, object> m)
        {
            CoreWebView2BrowsingDataKinds k = 0;
            if (Bool(m, "history", false)) { SyncWipe(); history.Clear(); topCache = null; WipeFavs(); RingWipe(); saveHistory = false; Save("history.json", history.ToArray()); DropTwin("history.json", "session.json"); k |= CoreWebView2BrowsingDataKinds.BrowsingHistory; }
            if (Bool(m, "cache", false)) k |= CoreWebView2BrowsingDataKinds.DiskCache | CoreWebView2BrowsingDataKinds.CacheStorage;
            if (k != 0 || Bool(m, "cookies", false) || Bool(m, "words", false) || Bool(m, "forms", false)) { string[] olds = Directory.GetDirectories(dir, "engine-old-*"); if (olds.Length > 0) { var wiping = Task.Run(() => { foreach (string old in olds) Wipe(old); }); } } // отложенная папка движка тоже всё это помнит
            if (Bool(m, "cookies", false)) k |= CoreWebView2BrowsingDataKinds.Cookies | CoreWebView2BrowsingDataKinds.AllDomStorage;
            if (Bool(m, "words", false)) k |= CoreWebView2BrowsingDataKinds.PasswordAutosave;
            if (Bool(m, "forms", false)) k |= CoreWebView2BrowsingDataKinds.GeneralAutofill;
            var prof = (await Keep()).Profile;
            if (k != 0) await prof.ClearBrowsingDataAsync(k); if (Bool(m, "words", false)) { vault.Rows.Clear(); vault.Save(true); Tidy("passwords.dat*.bad-*", 0); PwList(); }
            if (Bool(m, "perms", false))
            {
                int n = 0;
                foreach (var x in (await prof.GetNonDefaultPermissionSettingsAsync()).ToArray()) if (x.PermissionOrigin.StartsWith("http")) { await prof.SetPermissionStateAsync(x.PermissionKind, x.PermissionOrigin, CoreWebView2PermissionState.Default); n++; }
                Toast(n == 0 ? "Сайты снова будут спрашивать разрешения" : "Разрешения сброшены: " + n + ". Сайты спросят заново"); return;
            }
            SaveAll();
            Toast(Bool(m, "history", false) ? "История очищена" : Bool(m, "cache", false) ? "Кэш очищен" : Bool(m, "cookies", false) ? "Cookie удалены" : Bool(m, "words", false) ? "Сохранённые пароли удалены" : "Данные форм удалены");
        }

        void PickWall()
        {
            using (OpenFileDialog d = new OpenFileDialog { Filter = "Картинки|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp", Title = "Фон стартовой страницы" })
            {
                if (d.ShowDialog(this) != DialogResult.OK) return;
                string folder = Path.Combine(dir, "wall");
                string name = "wall-" + DateTime.UtcNow.Ticks + Path.GetExtension(d.FileName).ToLowerInvariant();
                File.Copy(d.FileName, Path.Combine(folder, name), true);
                foreach (string f in Directory.GetFiles(folder, "wall-*")) if (Path.GetFileName(f) != name) try { File.Delete(f); } catch { }
                Post(new { t = "wall", name = name });
            }
        }

        // Фото и значки верхней панели. Копия лежит в профиле, большое фото интерфейс уменьшает и присылает обратно
        static readonly System.Text.RegularExpressions.Regex BarFile = new System.Text.RegularExpressions.Regex(@"^[\w-]{1,40}\.(webp|gif|png|jpe?g|bmp)$");
        void PickBar(string to, string key)
        {
            using (OpenFileDialog d = new OpenFileDialog { Filter = "Картинки|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp", Title = "Картинка для верхней панели" })
            {
                if (d.ShowDialog(this) != DialogResult.OK) return;
                string name = "bar-" + DateTime.UtcNow.Ticks + Path.GetExtension(d.FileName).ToLowerInvariant();
                if (!BarFile.IsMatch(name)) { Toast("Эту картинку открыть не получилось. Попробуй другую: JPG, PNG, WEBP или GIF"); return; }
                string folder = Path.Combine(dir, "wall", "bar"); Directory.CreateDirectory(folder); File.Copy(d.FileName, Path.Combine(folder, name), true);
                Post(new { t = "barPic", name = name, to = to, key = key });
            }
        }
        // Фото, которых больше нет ни в одной настройке, удаляем через неделю: вдруг вид ещё вернут кнопкой или из запасной копии
        void CleanBar()
        {
            try
            {
                string folder = Path.Combine(dir, "wall", "bar"), main = Path.Combine(dir, "settings.json"); if (!Directory.Exists(folder) || !File.Exists(main)) return;
                lock (lost) if (lost.Contains("settings.json")) return;
                string all = ""; foreach (string f in new[] { main, main + ".bak", Path.Combine(dir, "worlds.json"), Path.Combine(dir, "session.json"), Path.Combine(dir, "ring.json") }) if (File.Exists(f)) all += File.ReadAllText(f);
                foreach (string f in Directory.GetFiles(folder, "bar-*")) if (!all.Contains(Path.GetFileName(f)) && File.GetCreationTimeUtc(f) < DateTime.UtcNow.AddDays(-7)) File.Delete(f);
            }
            catch { }
        }
        void SaveBar(Dictionary<string, object> m)
        {
            string old = Str(m, "name", ""), folder = Path.Combine(dir, "wall", "bar"), name = "bar-" + DateTime.UtcNow.Ticks + ".webp";
            byte[] b = Convert.FromBase64String(Str(m, "data", ""));
            if (b.Length < 12 || b[0] != 'R' || b[8] != 'W') { Toast("Эту картинку открыть не получилось. Попробуй другую: JPG, PNG, WEBP или GIF"); return; }
            Directory.CreateDirectory(folder); File.WriteAllBytes(Path.Combine(folder, name), b);
            if (old.StartsWith("bar-") && BarFile.IsMatch(old)) try { File.Delete(Path.Combine(folder, old)); } catch { } // наша же полная копия, она больше не нужна
            Post(new { t = "barSaved", name = name, to = Str(m, "to", ""), key = Str(m, "key", ""), ar = Num(m, "ar", 1.8) });
        }

        // ---------- загрузки ----------
        static double Now() { return Math.Floor((DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds); }
        void SaveDownloads()
        {
            Save("downloads.json", downloads.Where(d => d.Done && !d.Private).Take(200).Select(d => new { f = d.File, h = d.Host, s = d.Size, d = d.Date }).ToArray());
        }

        void Track(CoreWebView2DownloadOperation op, bool priv)
        {
            Download dl = new Download { Id = nextId++, Op = op, File = op.ResultFilePath, Host = Host(op.Uri), Date = Now(), Private = priv };
            downloads.Insert(0, dl);
            op.BytesReceivedChanged += (s, a) => { dlDirty = true; Kick(); };
            op.StateChanged += (s, a) =>
            {
                dlDirty = true; Kick();
                if (op.State == CoreWebView2DownloadState.Completed) { dl.File = op.ResultFilePath; dl.Size = (double)op.BytesReceived; Toast("Загружено: " + Path.GetFileName(op.ResultFilePath)); SaveDownloads(); }
                else if (op.State == CoreWebView2DownloadState.Interrupted) { string why = WhyStopped(op.InterruptReason); if (why != "") Toast("Не загрузилось: " + Path.GetFileName(op.ResultFilePath) + ". " + why + (op.CanResume ? ". Продолжить можно в «Загрузках»" : "")); }
            };
            Toast("Загрузка: " + Path.GetFileName(op.ResultFilePath));
            dlDirty = true; Kick();
        }

        static string WhyStopped(CoreWebView2DownloadInterruptReason r)
        {
            string s = r.ToString();
            if (s.StartsWith("User") || s == "None") return ""; // отменил или поставил на паузу сам человек
            if (s == "FileNoSpace") return "На диске кончилось место";
            if (s == "FileAccessDenied") return "Нет доступа к папке";
            if (s == "FileNameTooLong") return "Слишком длинное имя файла";
            if (s == "FileTooLarge") return "Файл слишком большой для этого диска";
            if (s == "FileMalicious" || s == "FileBlockedByPolicy" || s == "FileSecurityCheckFailed") return "Windows посчитала файл опасным";
            if (s.StartsWith("Network")) return "Пропала связь";
            if (s == "ServerForbidden" || s == "ServerUnauthorized") return "Сайт не дал скачать файл";
            return s.StartsWith("Server") ? "Сайт не отдал файл" : "Файл не записался";
        }

        void DlCommand(int id, string act)
        {
            if (act == "folder") { Process.Start("explorer.exe", "\"" + ui.CoreWebView2.Profile.DefaultDownloadFolderPath + "\""); return; }
            if (act == "clear") { downloads.RemoveAll(x => !x.Running && !(x.Op != null && x.Op.CanResume)); SaveDownloads(); dlDirty = true; Kick(); return; }
            Download d = downloads.FirstOrDefault(x => x.Id == id);
            if (d == null) return;
            string f = d.Op == null ? d.File : d.Op.ResultFilePath;
            if (act == "remove") { downloads.Remove(d); SaveDownloads(); }
            else if (d.Op != null && act == "cancel") d.Op.Cancel();
            else if (d.Op != null && act == "pause") d.Op.Pause();
            else if (d.Op != null && act == "resume") d.Op.Resume();
            else if (!File.Exists(f)) Toast("Файл перемещён или удалён");
            else if (act == "show") Process.Start("explorer.exe", "/select,\"" + f + "\"");
            else if (act == "file" && d.Done && MayRun(d, f)) Process.Start(new ProcessStartInfo(f) { UseShellExecute = true });
            dlDirty = true; Kick();
        }

        // ---------- клавиши ----------
        void OnKeys(object s, KeyEventArgs e)
        {
            bool c = e.Control, sh = e.Shift, a = e.Alt;
            Keys k = e.KeyCode;
            Action act = null;
            if (c && a) return; // AltGr
            if (c && sh && k == Keys.T) act = Reborn;
            else if (c && sh && k == Keys.N) act = () => NewTab("", true, true);
            else if (c && sh && k == Keys.B) act = () => Post(new { t = "sidebar" });
            else if (c && sh && k == Keys.Delete) act = () => { if (full) SetFull(false); Focus(ui); Post(new { t = "wipeKey" }); };
            else if (k == Keys.Escape && full && s != ui && !(active != null && active.Core != null && active.Core.ContainsFullScreenElement)) act = () => SetFull(false);
            else if (c && k == Keys.Tab) act = () => Step(sh ? -1 : 1);
            else if (c && !sh && k == Keys.K) act = () => { if (full) SetFull(false); Focus(ui); Post(new { t = "palette" }); };
            else if (c && sh && k == Keys.S) act = async () => { try { await Shot(); } catch (Exception ex) { Toast("Снимок не получился: " + ex.Message); } };
            else if (c && sh && k == Keys.M) act = () => Post(new { t = "dockKey" });
            else if (c && sh && k == Keys.V && s == ui) act = () => Pip(active, false);
            else if (c && sh && k == Keys.E) act = () => { if (pairA != null && Split) Unpair(); else { Focus(ui); Post(new { t = "splitKey" }); } };
            else if (c && !sh && k == Keys.T) act = () => NewTab("", false, true);
            else if (c && !sh && (k == Keys.W || k == Keys.F4)) act = () => CloseTab(active);
            else if ((c && !sh && k == Keys.L) || k == Keys.F6 || (a && k == Keys.D)) act = () => FocusOmni(k == Keys.F6 && s == ui);
            else if (c && k == Keys.H) act = () => Internal(sh ? "ring" : "history");
            else if (c && !sh && k == Keys.J) act = () => Internal("downloads");
            else if (c && !sh && k == Keys.D) act = () => Post(new { t = "star" });
            else if (c && !sh && k == Keys.F) act = Find;
            else if (c && k == Keys.Oemcomma) act = () => Internal("settings");
            else if (c && !sh && k >= Keys.D1 && k <= Keys.D9) act = () => Activate(k == Keys.D9 ? tabs[tabs.Count - 1] : tabs[Math.Min(tabs.Count - 1, k - Keys.D1)]);
            else if (k == Keys.F11) act = () => SetFull(!full);
            else if (s == ui && (k == Keys.F5 || (c && k == Keys.R))) act = () => { if (active != null && active.Core != null) active.Core.Reload(); };
            else if (s == ui && k == Keys.F12) act = () => { if (active != null && active.Core != null) active.Core.OpenDevToolsWindow(); };
            else if (s == ui && c && k == Keys.P) act = () => { if (active != null && active.Core != null) active.Core.ShowPrintUI(CoreWebView2PrintDialogKind.Browser); };
            else if (a && k == Keys.Left) act = () => { if (active.Core != null && active.Core.CanGoBack) active.Core.GoBack(); };
            else if (a && k == Keys.Right) act = () => { if (active.Core != null && active.Core.CanGoForward) active.Core.GoForward(); };
            if (act == null) return;
            e.Handled = true;
            BeginInvoke(act);
        }

        static void Focus(Control c)
        {
#if !TEST
            c.Focus();
#endif
        }

        void Step(int d) { int i = tabs.IndexOf(active); Activate(tabs[(i + d + tabs.Count) % tabs.Count]); }
        void FocusOmni(bool back) { if (full) SetFull(false); Focus(ui); Post(new { t = "omni", back = back }); }

        async void Find()
        {
            if (active == null || active.Core == null) return;
            try
            {
                Focus(active.View);
                CoreWebView2FindOptions o = env.CreateFindOptions();
                o.FindTerm = "";
                await active.Core.Find.StartAsync(o);
            }
            catch (Exception ex) { Toast("Поиск недоступен: " + ex.Message); }
        }

        // ---------- раскладка ----------
        void ReadLayout(Dictionary<string, object> m)
        {
            insL = Num(m, "l", 0); insT = Num(m, "top", 0); insR = Num(m, "r", 0); insB = Num(m, "b", 0);
            holeL = Num(m, "hl", insL); holeR = Num(m, "hr", insR);
            radius = Num(m, "radius", 0); dpr = Num(m, "dpr", 1); cut = (int)Num(m, "cut", 0); popRadius = Num(m, "pr", 14);
            var dk = m.ContainsKey("dock") ? m["dock"] as Dictionary<string, object> : null;
            dockBox = dk == null ? RectangleF.Empty : new RectangleF((float)(Num(dk, "x", 0) * dpr), (float)(Num(dk, "y", 0) * dpr), (float)(Num(dk, "w", 0) * dpr), (float)(Num(dk, "h", 0) * dpr));
            extHole = RectangleF.Empty; var xk = m.ContainsKey("ext") ? m["ext"] as Dictionary<string, object> : null;
            if (xk != null) extHole = new RectangleF((float)(Num(xk, "x", 0) * dpr), (float)(Num(xk, "y", 0) * dpr), (float)(Num(xk, "w", 0) * dpr), (float)(Num(xk, "h", 0) * dpr));
            dockHole = dk == null || !Bool(dk, "on", false) ? RectangleF.Empty : new RectangleF((float)(Num(dk, "ix", 0) * dpr), (float)(Num(dk, "iy", 0) * dpr), (float)(Num(dk, "iw", 0) * dpr), (float)(Num(dk, "ih", 0) * dpr));
            popups.Clear();
            foreach (object o in (System.Collections.IEnumerable)m["pops"])
            {
                var p = (Dictionary<string, object>)o;
                popups.Add(new RectangleF((float)(Num(p, "x", 0) * dpr), (float)(Num(p, "y", 0) * dpr), (float)(Num(p, "w", 0) * dpr), (float)(Num(p, "h", 0) * dpr)));
            }
            LayoutAll();
        }

        Rectangle PageRect() { return Inset(insL, insR); }
        Rectangle Inset(double il, double ir)
        {
            Size c = ClientSize;
            if (full) return new Rectangle(Point.Empty, c);
            int l = (int)Math.Round(il * dpr), t = (int)Math.Round(insT * dpr), r = (int)Math.Round(ir * dpr), b = (int)Math.Round(insB * dpr);
            return new Rectangle(l, t, Math.Max(50, c.Width - l - r), Math.Max(50, c.Height - t - b));
        }

        // Форма углов: 0 дуга, 1 срез двух, 2 срез четырёх, 3 выемка, 4 сквиркл, 5 лист, 6 ступень, 7 сквиркл со срезом. Те же формы рисует интерфейс.
        static GraphicsPath Round(RectangleF r, float rad, int kind)
        {
            GraphicsPath p = new GraphicsPath();
            rad = Math.Min(rad, Math.Min(r.Width, r.Height) / 2);
            if (rad < 1) { p.AddRectangle(r); return p; }
            var pts = new List<PointF>();
            for (int i = 0; i < 4; i++) // слева сверху и дальше по часовой
            {
                bool even = i % 2 == 0; string s = "round";
                if (kind == 1) s = even ? "bevel" : "none"; else if (kind == 2) s = "bevel"; else if (kind == 3) s = "scoop"; else if (kind == 4) s = "squircle";
                else if (kind == 5) s = even ? "round" : "none"; else if (kind == 6) s = "notch"; else if (kind == 7) s = even ? "squircle" : "bevel";
                float cx = i == 0 || i == 3 ? r.Left : r.Right, cy = i < 2 ? r.Top : r.Bottom, sx = cx == r.Left ? 1 : -1, sy = cy == r.Top ? 1 : -1;
                if (s == "none") { pts.Add(new PointF(cx, cy)); continue; }
                int n = s == "bevel" ? 1 : s == "notch" ? 2 : 14; var c = new List<PointF>();
                for (int k = 0; k <= n; k++)
                {
                    double q = Math.PI / 2 * k / n, u, v, e = s == "squircle" ? .5 : 1; // u вдоль верхней стороны, v вдоль боковой
                    if (s == "scoop") { u = Math.Sin(q); v = Math.Cos(q); }
                    else if (s == "notch") { u = k == 0 ? 0 : 1; v = k == 2 ? 0 : 1; }
                    else { u = 1 - Math.Pow(Math.Max(0, Math.Cos(q)), e); v = 1 - Math.Pow(Math.Max(0, Math.Sin(q)), e); }
                    c.Add(new PointF(cx + sx * rad * (float)u, cy + sy * rad * (float)v));
                }
                if (!even) c.Reverse();
                pts.AddRange(c);
            }
            p.AddPolygon(pts.ToArray());
            return p;
        }
        // Вырез окна не умеет сглаживать края. Поэтому на углах интерфейс заходит на сайт с запасом в пару точек:
        // там он прозрачный, и гладкий край рисует сама страница интерфейса. По прямым сторонам запаса нет, полоса прокрутки сайта остаётся доступной.
        void Cut(Region g, Rectangle r)
        {
            float rad = (float)(radius * dpr);
            if (rad < 1) { g.Exclude(r); return; }
            int c = (int)Math.Ceiling(rad) + 3;
            if (r.Width <= 2 * c || r.Height <= 2 * c) { using (GraphicsPath p = Round(r, rad, cut)) g.Exclude(p); return; }
            g.Exclude(new Rectangle(r.X + c, r.Y, r.Width - 2 * c, r.Height));
            g.Exclude(new Rectangle(r.X, r.Y + c, r.Width, r.Height - 2 * c));
            using (GraphicsPath p = Round(RectangleF.Inflate(r, -2, -2), rad, cut)) g.Exclude(p);
        }
        void Cover(Region g, RectangleF r)
        {
            float rad = (float)(popRadius * dpr) + (cut == 3 || cut == 6 ? 0 : 2);
            using (GraphicsPath p = Round(RectangleF.Inflate(r, 2, 2), rad, cut)) g.Union(p);
        }
        void LayoutAll()
        {
            if (ui == null || staying || WindowState == FormWindowState.Minimized) return;
            Rectangle page = PageRect(), hole = Inset(holeL, holeR);
            Tab o = Other;
            bool web = Drawn(active) && !waiting, mate = Drawn(o) && !waiting, side = dockOpen && Drawn(dock) && dockHole.Width > 40, small = extView != null && extDrawn && extHole.Width > 20;
            if (active != null && active.View != null && active.View.Bounds != Part(page, active)) active.View.Bounds = Part(page, active);
            if (o != null && o.View != null && o.View.Bounds != Part(page, o)) o.View.Bounds = Part(page, o);
            if (full && web)
            {
                if (ui.Visible) ui.Visible = false;
                foreach (Tab x in new[] { pairA, pairB, dock }) if (x != null && x != active && x.View != null && x.View.Visible) x.View.Visible = false;
                return;
            }
            if (!ui.Visible) ui.Visible = true;
            if (o != null && o.Ready && o.View != null && !o.View.Visible) o.View.Visible = true;
            if (ui.Bounds != ClientRectangle) ui.Bounds = ClientRectangle;
            if (side)
            {
                Rectangle d = Rectangle.Round(dockHole);
                if (dock.View.Bounds != d) dock.View.Bounds = d;
                if (!dock.View.Visible) dock.View.Visible = true;
                if (Controls.GetChildIndex(dock.View) != 1) { dock.View.BringToFront(); ui.BringToFront(); }
            }
            if (small)
            {
                Rectangle d = Rectangle.Round(extHole); if (extView.Bounds != d) extView.Bounds = d;
                if (Controls.GetChildIndex(extView) != 1) { extView.BringToFront(); ui.BringToFront(); }
            }
            string key = web + "|" + small + extHole + "|" + mate + pairK + (o != null) + (active == pairA) + side + dockBox + dockHole + "|" + page + hole + "|" + ClientSize + "|" + radius + "|" + cut + "|" + string.Join(";", popups);
            if (key == shapeKey && Controls.GetChildIndex(ui) == 0) return;
            shapeKey = key;
            Region old = ui.Region;
            if (!web && !mate && !side && !small) { if (old != null) ui.Region = null; }
            else
            {
                // Интерфейс лежит поверх страниц, в нём вырезаны «окна» под сайты. Порядок важен: сайты, боковое окно, меню.
                Region g = new Region(ClientRectangle);
                if (web) Cut(g, Part(hole, active));
                if (mate) Cut(g, Part(hole, o));
                if (dockBox.Width > 1) Cover(g, dockBox);
                if (side) g.Exclude(Rectangle.Round(dockHole));
                foreach (RectangleF p in popups) Cover(g, p);
                if (small) g.Exclude(Rectangle.Round(extHole));
                ui.Region = g;
            }
            if (old != null) old.Dispose();
            if (Controls.GetChildIndex(ui) != 0) ui.BringToFront();
        }

        void SetFull(bool on)
        {
            if (on == full) return;
            full = on;
            if (on)
            {
                beforeFull = WindowState;
                if (WindowState == FormWindowState.Maximized) WindowState = FormWindowState.Normal;
                savedBounds = Bounds;
                FormBorderStyle = FormBorderStyle.None;
                Bounds = Screen.FromHandle(Handle).Bounds;
            }
            else
            {
                FormBorderStyle = FormBorderStyle.Sizable;
                Bounds = savedBounds;
                WindowState = beforeFull;
                if (active != null && active.Core != null && active.Core.ContainsFullScreenElement)
                { var ignore = active.Core.ExecuteScriptAsync("document.exitFullscreen()"); }
            }
            LayoutAll(); FullTip(on);
            Post(new { t = "full", on = on });
        }
        // Подсказка, как выйти. Интерфейс в этом виде спрятан, поэтому надпись отдельная.
        Label fullTip;
        async void FullTip(bool on)
        {
            if (fullTip != null) { Controls.Remove(fullTip); fullTip.Dispose(); fullTip = null; } if (!on) return;
            float k = Native.Dpi(Handle) / 96f; Label l = fullTip = new Label { AutoSize = false, TextAlign = ContentAlignment.MiddleCenter, ForeColor = Color.White, BackColor = Color.FromArgb(24, 24, 28), Font = new Font("Segoe UI", 15 * k, GraphicsUnit.Pixel), Text = active != null && active.Core != null && active.Core.ContainsFullScreenElement ? "Выйти из полного экрана: Esc" : "Выйти из полного экрана: Esc или F11", UseMnemonic = false };
            Size z = TextRenderer.MeasureText(l.Text, l.Font); l.Size = new Size(z.Width + (int)(36 * k), z.Height + (int)(20 * k)); l.Location = new Point((ClientSize.Width - l.Width) / 2, (int)(24 * k));
            using (GraphicsPath p = Round(new RectangleF(0, 0, l.Width, l.Height), 12 * k, 0)) l.Region = new Region(p);
            Controls.Add(l); l.BringToFront(); await Task.Delay(2600);
            if (fullTip == l) FullTip(false);
        }
        // Окно не меньше того, в котором помещаются кнопки: при крупном масштабе Windows предел растёт вместе с ними
        void MinSize(int dpi) { Rectangle wa = Screen.FromHandle(Handle).WorkingArea; MinimumSize = new Size(Math.Min(620 * dpi / 96, wa.Width), Math.Min(420 * dpi / 96, wa.Height)); }
        Rectangle savedBounds, normal;
        FormWindowState lastState = FormWindowState.Normal;

        // WinForms при возврате из развёрнутого вида прибавляет высоту заголовка, которого у нас нет.
        void KeepSize()
        {
            if (full) return;
            FormWindowState was = lastState;
            lastState = Native.IsZoomed(Handle) ? FormWindowState.Maximized : Native.IsIconic(Handle) ? FormWindowState.Minimized : FormWindowState.Normal;
            if (lastState != FormWindowState.Normal) return;
            if (was == FormWindowState.Normal) { if (!fixing) normal = Bounds; return; }
            fixing = true;
            BeginInvoke((Action)(() =>
            {
                fixing = false;
                int dw = Width - normal.Width, dh = Height - normal.Height;
                if (WindowState == FormWindowState.Normal && dw >= 0 && dw < 30 && dh > 0 && dh < 90) Size = normal.Size;
                else if (WindowState == FormWindowState.Normal) normal = Bounds;
            }));
        }
        bool fixing, lastMin;

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            KeepSize();
            if (ui == null) return;
            bool min = WindowState == FormWindowState.Minimized;
            if (min && active != null && active.Audio && !active.Pip && lastMin != min && Bool(settings, "pipAuto", true)) Pip(active, true);
            if (!min && lastMin && active != null && active.Pip) ClosePip(active);
            bool back = lastMin && !min; lastMin = min;
            foreach (Tab x in new[] { active, Other, dockOpen ? dock : null }) if (x != null && x.View != null && x.Core != null && x.View.Visible == min) x.View.Visible = !min;
            if (min) { ui.Visible = false; minimizedAt = DateTime.UtcNow; if (leftAt == DateTime.MaxValue) leftAt = minimizedAt; return; }
            if (back) { ComeBack(); if (ActiveForm == null) leftAt = DateTime.UtcNow; }
            if (active != null && active.Asleep && active.View != null) { active.Asleep = false; active.Last = DateTime.UtcNow; Dirty(); }
            LayoutAll();
            bool mx = WindowState == FormWindowState.Maximized;
            if (mx != sentMax) { sentMax = mx; Post(new { t = "max", on = mx }); }
        }

        protected override void OnActivated(EventArgs e) { base.OnActivated(e); ActiveMe(); EndGame(); ComeBack(); Post(new { t = "focus", on = true }); }
        protected override void OnDeactivate(EventArgs e) { base.OnDeactivate(e); leftAt = DateTime.UtcNow; ExtShut(true); Post(new { t = "focus", on = false }); }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x83 && m.WParam != IntPtr.Zero && FormBorderStyle == FormBorderStyle.Sizable)
            {
                Native.RECT r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
                int top = r.Top;
                base.WndProc(ref m);
                r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
                uint dpi = 96; try { dpi = Native.GetDpiForWindow(Handle); } catch { }
                r.Top = top + (Native.IsZoomed(Handle) ? Native.GetSystemMetricsForDpi(33, dpi) + Native.GetSystemMetricsForDpi(92, dpi) : 0);
                Marshal.StructureToPtr(r, m.LParam, false);
                m.Result = IntPtr.Zero;
                return;
            }
            if (m.Msg == 0x2E0)
            {
                Native.RECT r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
                MinSize((int)(m.WParam.ToInt64() & 0xFFFF)); Native.SetWindowPos(Handle, IntPtr.Zero, r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top, 0x14);
                return;
            }
            if (m.Msg == 0x4A)
            {
                Native.COPYDATA d = (Native.COPYDATA)Marshal.PtrToStructure(m.LParam, typeof(Native.COPYDATA));
                string u = Safe.Outside(d.Size > 0 && d.Size < 65536 ? Marshal.PtrToStringUni(d.Data, d.Size / 2) : "");
                if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                Native.SetForegroundWindow(Handle);
                if (uiReady) BeginInvoke((Action)(() => NewTab(u, false, true))); else if (u != "") early.Add(u);
                m.Result = new IntPtr(1);
                return;
            }
            base.WndProc(ref m);
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            int paused = downloads.Count(d => d.Paused), busy = downloads.Count(d => d.Running) + paused;
            if (!restarting && busy > 0 && e.CloseReason == CloseReason.UserClosing &&
                MessageBox.Show(this, (paused == busy ? "Загрузки на паузе: " + busy : "Ещё идут загрузки: " + busy + (paused > 0 ? ", из них на паузе: " + paused : "")) + ". Закрыть браузер и прервать их?", "TenseiM", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.No) { e.Cancel = true; return; }
            for (int i = 0; Updater.Swapping && i < 600; i++) Thread.Sleep(100); // меняются файлы программы: дождёмся, это пара секунд
            slow.Stop(); flush.Stop(); guard.Stop(); soon.Stop();
            if (full) SetFull(false);
            if (uiReady) saveSession = true;
            if (guide != null) guide.Close(); if (crow != null) try { CrowStop(); } catch { }
            SaveAgain(); SeriesKeep(); SaveAll(); if (uiReady) SyncClosing();
            Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            Save("window.json", new { x = b.X, y = b.Y, w = b.Width, h = b.Height, max = WindowState == FormWindowState.Maximized });
            if (uiReady && !crashed) Boots.Good(); TrayGone(); uiReady = false; vpnRun++; if (tor != null) tor.Stop();
            try { saver.Wait(5000); } catch { }
            KeepFaults(); base.OnFormClosing(e);
        }

        // ---------- обмен с интерфейсом ----------
        void Post(object o) { if (uiReady && ui != null && ui.CoreWebView2 != null) try { ui.CoreWebView2.PostWebMessageAsJson(js.Serialize(o)); } catch { } }
        // Отчёт для поддержки: только в памяти, адреса, имена папок и почта вырезаются сразу
        readonly List<string> faults = new List<string>();
        void Fault(string s)
        {
            s = Regex.Replace(s ?? "", @"[a-z][a-z0-9+.-]*://\S+", "[адрес]", RegexOptions.IgnoreCase); s = Regex.Replace(s, @"[^\s@]+@[^\s@]+", "[почта]"); s = Regex.Replace(s, @"(?:[A-Za-z]:|\\)\\[^""«»\r\n]*", "[путь]"); s = Regex.Replace(s, @"\b(?:[\w-]+\.)+[a-zа-я]{2,}\b", x => Regex.IsMatch(x.Value, @"^(TenseiM\..+|[a-z]+\.(json|dat)|tor\.exe|[\w.]+\.dll)$") ? x.Value : "[имя]", RegexOptions.IgnoreCase); // свои файлы и места в коде оставляем: по ним и ищут причину
            lock (faults) { faults.Add(DateTime.Now.ToString("dd.MM HH:mm:ss ", System.Globalization.CultureInfo.InvariantCulture) + (s.Length > 200 ? s.Substring(0, 200) : s)); if (faults.Count > 30) faults.RemoveAt(0); faultsNew = true; }
        }
        // Уже вычищенные строки переживают закрытие: причину падения видно и после нового запуска
        bool faultsNew; string[] faultsWas = new string[0];
        void KeepFaults()
        {
            string[] l; lock (faults) { if (!faultsNew) return; faultsNew = false; l = faultsWas.Concat(faults).ToArray(); }
            try { File.WriteAllLines(Path.Combine(dir, "faults.txt"), l.Skip(Math.Max(0, l.Length - 40)).ToArray()); } catch { }
        }
        void ReadFaults() { try { string f = Path.Combine(dir, "faults.txt"); if (File.Exists(f)) { string[] l = File.ReadAllLines(f); faultsWas = l.Skip(Math.Max(0, l.Length - 20)).Select(x => x.Length > 240 ? x.Substring(0, 240) : x).ToArray(); } } catch { } }
        // Ошибка, которую никто не поймал: записываем в отчёт и работаем дальше. Говорим о ней не чаще раза в минуту.
        DateTime oopsAt;
        public void Oops(Exception e)
        {
            Fault((e.GetType().Name + ": " + e.Message + " " + Regex.Match(e.StackTrace ?? "", @"TenseiM\.\S+").Value));
            if (IsDisposed || (DateTime.UtcNow - oopsAt).TotalSeconds < 60) return; oopsAt = DateTime.UtcNow;
            Toast("Что-то пошло не так, но браузер работает дальше. Если повторится, скопируй «Отчёт для поддержки» в настройках");
        }
        async void Report()
        {
            double[] u = await Usage(); object build = null, name = null;
            try { using (var k = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")) { build = k.GetValue("CurrentBuildNumber") + "." + k.GetValue("UBR"); name = k.GetValue("DisplayVersion"); } } catch { }
            var r = new List<string> { "TenseiM " + Updater.Mine.ToString(3) + ", отчёт " + DateTime.Now.ToString("dd.MM.yyyy HH:mm"), "Windows " + name + ", сборка " + build, "Движок WebView2 " + env.BrowserVersionString,
                "Окно " + ClientSize.Width + "×" + ClientSize.Height + ", масштаб " + Math.Round(dpr * 100) + "%, режим " + Str(settings, "mode", ""), "Память " + Math.Round(u[0]) + " МБ, процессор " + Math.Round(u[1], 1) + "%, вкладок " + tabs.Count + ", в памяти " + tabs.Count(x => x.View != null),
                "Предел памяти " + Num(settings, "memLimit", 512) + " МБ, блокировщик " + (Bool(settings, "shield", true) ? "включён" : "выключен") + ", VPN " + vpnState, "Расширений " + exts.Count };
            r.AddRange(ReportMore()); lock (faults) { r.Add(faults.Count == 0 ? "Ошибок в этом запуске не было" : "Ошибки этого запуска:"); r.AddRange(faults); } if (faultsWas.Length > 0) { r.Add("Раньше:"); r.AddRange(faultsWas); }
            string text = string.Join("\r\n", r);
#if TEST
            File.WriteAllText(Path.Combine(dir, "report.txt"), text); Toast("Отчёт скопирован. Вставь его в сообщение поддержке");
#else
            try { Clipboard.SetText(text); Toast("Отчёт скопирован. Вставь его в сообщение поддержке"); } catch { Toast("Буфер обмена занят другой программой, попробуй ещё раз"); }
#endif
        }

        void Toast(string text) { if (Regex.IsMatch(text, /*ru*/"ошибк|не удал|не запуст|не получилось|упала|не открыл|не готов|не установил|помилк|впала|не вдал|не вийшло|не відкри|error|failed|couldn.t|didn.t|crashed", RegexOptions.IgnoreCase)) Fault(text); Post(new { t = "toast", text = text }); }
        void Dirty() { tabsDirty = true; saveSession = true; Kick(); }
        void Kick() { if (!flush.Enabled) flush.Start(); }

        void Flush()
        {
            if (dockOpen) SideTell();
            if (tabsDirty && uiReady)
            {
                tabsDirty = false; Regroup(); if (tabs.Count != savedTabs) { savedTabs = tabs.Count; soon.Stop(); soon.Start(); }
                Post(new
                {
                    t = "tabs",
                    active = active == null ? 0 : active.Id,
                    closed = closed.Count, worlds = WorldCount(), pair = pairA == null ? null : new { a = pairA.Id, b = pairB.Id, k = pairK, on = Split },
                    list = tabs.Select(x => new
                    {
                        id = x.Id, url = x.Url, title = x.Title, fav = x.Fav, loading = x.Loading, pinned = x.Pinned, priv = x.Private, bad = x.Url.StartsWith("https:") && badCert.Contains(FullHost(x.Url)) && x.CertOk != FullHost(x.Url),
                        muted = x.Muted, audio = x.Audio, ready = x.Ready, asleep = x.Asleep, look = x.Look, group = x.Group,
                        pw = x == active ? PwCount(x) : 0, back = x.Core != null && x.Core.CanGoBack, fwd = x.Core != null && x.Core.CanGoForward
                    }).ToArray()
                });
                Text = (active == null || active.Internal || active.Title == "" ? "TenseiM" : active.Title + " — TenseiM") + meTitle;
            }
            if (dlDirty && uiReady)
            {
                dlDirty = false;
                Post(new
                {
                    t = "downloads",
                    list = downloads.Select(d => new
                    {
                        id = d.Id, name = Path.GetFileName(d.Op == null ? d.File : d.Op.ResultFilePath), host = d.Host, date = d.Date,
                        got = d.Op == null ? d.Size : (double)d.Op.BytesReceived,
                        total = d.Op != null && d.Op.TotalBytesToReceive.HasValue ? (double)d.Op.TotalBytesToReceive.Value : 0,
                        state = d.Op == null ? "Completed" : d.Op.State.ToString(), reason = d.Op == null ? "" : d.Op.InterruptReason.ToString(), can = d.Op != null && d.Op.CanResume
                    }).ToArray()
                });
            }
        }

        // ---------- адреса, история ----------
        static readonly Dictionary<string, string> Engines = new Dictionary<string, string> {
            { "google", "https://www.google.com/search?q=" }, { "yandex", "https://yandex.ru/search/?text=" },
            { "duck", "https://duckduckgo.com/?q=" }, { "bing", "https://www.bing.com/search?q=" } };

        string Resolve(string s)
        {
            s = (s ?? "").Trim();
            if (s == "") return "";
            if (s.StartsWith("tensei:")) return s;
            if (Regex.IsMatch(s, @"^(https?|file|edge|view-source):", RegexOptions.IgnoreCase) || s == "about:blank" || exts.Any(x => x.On && s.StartsWith("chrome-extension://" + x.Id + "/"))) return s;
            if (Regex.IsMatch(s, @"^[A-Za-z]:\\") && File.Exists(s)) return new Uri(s).AbsoluteUri;
            if (!s.Contains(" "))
            {
                if (Regex.IsMatch(s, @"^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?([/?#].*)?$", RegexOptions.IgnoreCase)) return "http://" + s;
                if (Regex.IsMatch(s, @"^([\p{L}\p{N}_-]+\.)+(\p{L}{2,}|xn--[a-z0-9-]+)\.?(:\d+)?([/?#].*)?$", RegexOptions.IgnoreCase)) return "https://" + s;
            }
            string e;
            if (!Engines.TryGetValue(Str(settings, "engine", "google"), out e)) e = Engines["google"];
            return e + Uri.EscapeDataString(s);
        }

        static string Host(string u)
        {
            Uri x;
            if (!Uri.TryCreate(u ?? "", UriKind.Absolute, out x)) return "";
            string n = x.IdnHost.ToLowerInvariant();
            return n.StartsWith("www.") ? n.Substring(4) : n;
        }

        string FavFor(string u)
        {
            string x = Host(u); int v;
            if (!favHosts.Contains(x)) return "";
            return "https://fav.tenseim.invalid/_" + x + ".png" + (favHash.TryGetValue(x, out v) ? "?" + (uint)v : "");
        }

        void LoadFavs()
        {
            string folder = Path.Combine(dir, "fav"), old = Path.Combine(dir, "favicons.json");
            Directory.CreateDirectory(folder);
            var was = Read<Dictionary<string, object>>("favicons.json"); // формат версии 1.0
            if (was != null)
            {
                foreach (var p in was)
                    try { if (Regex.IsMatch(p.Key, "^[a-z0-9.-]+$")) File.WriteAllBytes(Path.Combine(folder, "_" + p.Key + ".png"), Convert.FromBase64String(((string)p.Value).Split(',')[1])); } catch { }
                try { File.Delete(old); } catch { }
            }
            foreach (string x in Directory.GetFiles(folder, "_*.png")) favHosts.Add(Path.GetFileNameWithoutExtension(x).Substring(1));
        }

        void Record(Tab t)
        {
            if (t.Private || !t.Url.StartsWith("http")) return;
            var last = history.Count > 0 ? history[history.Count - 1] : null;
            string title = t.Title == "" ? t.Url : t.Title;
            // Страницу открыли заново: новая запись нужна, если прежнюю стёрли или ей больше часа. Чаще не пишем, есть страницы, которые обновляют себя сами
            if (t.Renew) { t.Renew = false; if (t.Note != null && (history.LastIndexOf(t.Note) < 0 || Math.Abs(Now() - Num(t.Note, "d", 0)) > 36e5)) { t.Note = null; t.NoteUrl = ""; last = null; } }
            // Страница та же, меняется только заголовок (таймер, счётчик писем): правим её запись, а новых не добавляем, иначе она вытеснит всю историю
            if (t.NoteUrl == t.Url && t.Note != null || last != null && Str(last, "u", "") == t.Url)
            {
                int at = t.NoteUrl == t.Url && t.Note != null ? history.LastIndexOf(t.Note) : history.Count - 1; if (at < 0) return; var was = history[at]; t.NoteUrl = t.Url; t.Note = was;
                if (Str(was, "t", "") == title) return; history[at] = t.Note = new Dictionary<string, object> { { "u", t.Url }, { "t", title }, { "d", was["d"] } }; historyWords = true; return;
            }
            else
            {
                history.Add(new Dictionary<string, object> { { "u", t.Url }, { "t", title }, { "d", (double)(long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds } });
                t.NoteUrl = t.Url; t.Note = history[history.Count - 1]; if (history.Count > 5000) history.RemoveRange(0, history.Count - 5000);
            }
            saveHistory = histDirty = true;
        }

        // Поиск без пересборки строк: на большой истории подсказка приходит в несколько раз быстрее
        static bool Has(string s, string q) { return s.IndexOf(q, StringComparison.OrdinalIgnoreCase) >= 0; }
        static bool Has(Dictionary<string, object> d, string q) { return Has(Str(d, "u", ""), q) || Has(Str(d, "t", ""), q); }

        object[] Suggest(string q)
        {
            q = q.Trim().ToLowerInvariant();
            if (q == "") return new object[0];
            var seen = new HashSet<string>();
            var res = new List<object>();
            foreach (Tab t in tabs)
                if (t != active && !t.Internal && (Has(t.Url, q) || Has(t.Title, q)) && seen.Add(t.Url) && res.Count < 2)
                    res.Add(new { k = "tab", id = t.Id, u = t.Url, t = t.Title, f = t.Fav });
            foreach (var b in bookmarks)
                if (res.Count < 4 && Has(b, q) && seen.Add(Str(b, "u", "")))
                    res.Add(new { k = "star", u = Str(b, "u", ""), t = Str(b, "t", ""), f = FavFor(Str(b, "u", "")) });
            var hits = history.Where(h => Has(h, q))
                .GroupBy(h => Str(h, "u", ""))
                .OrderByDescending(g => (Host(g.Key).StartsWith(q) ? 1000 : 0) + g.Count() * 3 - g.Key.Length / 20).Take(8);
            foreach (var g in hits) if (res.Count < 6 && seen.Add(g.Key)) res.Add(new { k = "hist", u = g.Key, t = Str(g.Last(), "t", ""), f = FavFor(g.Key) });
            return res.ToArray();
        }

        object[] topCache; DateTime topAt;
        object[] TopSites()
        {
            if (topCache != null && (DateTime.UtcNow - topAt).TotalSeconds < 60) return topCache;
            topAt = DateTime.UtcNow;
            return topCache = history.GroupBy(h => Host(Str(h, "u", ""))).Where(g => g.Key != "").OrderByDescending(g => g.Count()).Take(8)
                .Select(g => (object)new { u = new Uri(Str(g.Last(), "u", "")).GetLeftPart(UriPartial.Authority), t = g.Key }).ToArray();
        }

        // ---------- файлы ----------
        void SaveSession()
        {
            if (!saveSession || !uiReady) return;
            saveSession = false;
            var keep = tabs.Where(x => !x.Private).ToList();
            Save("session.json", new { world = world, active = Math.Max(0, keep.IndexOf(active)), tabs = keep.Select(x => new { url = x.Url, title = x.Title, pinned = x.Pinned, look = x.Look, group = x.Group }).ToArray() });
        }
        bool historyWords;
        void SaveAll(bool all = true)
        {
            SaveSession();
            if (historyWords && (all || slowTicks % 30 == 0)) saveHistory = true; // одни заголовки пишем реже
            if (saveHistory && (all || slowTicks % 3 == 0)) { saveHistory = historyWords = false; Save("history.json", history.ToArray()); }
        }

        // Самое ценное хранится вместе с прежней версией рядом: если файл испортился, берём её
        static readonly HashSet<string> Twin = new HashSet<string> { "settings.json", "bookmarks.json", "history.json", "notes.json", "session.json", "worlds.json", "ring.json", "series.json" };
        readonly HashSet<string> lost = new HashSet<string>(); // не прочитались в этом запуске
        readonly HashSet<string> hurt = new HashSet<string>(); // то же, но не забываем после новой записи: об этом надо сказать человеку
        T Read<T>(string name) where T : class
        {
            string f = Path.Combine(dir, name); if (!File.Exists(f) && !(Twin.Contains(name) && File.Exists(f + ".bak"))) return null;
            T d = Take<T>(f); if (d != null) return d;
            lock (lost) { lost.Add(name); hurt.Add(name); } Fault("Не прочитался " + name); return Twin.Contains(name) ? Take<T>(f + ".bak") : null;
        }
        T Take<T>(string f) where T : class
        {
            for (int i = 0; ; i++)
                try { T d = File.Exists(f) ? js.Deserialize<T>(File.ReadAllText(f)) : null; var rows = d as List<Dictionary<string, object>>; if (rows != null) rows.RemoveAll(x => x == null); return d; }
                catch (IOException) { if (i >= 12) return null; Thread.Sleep(120); } // файл на миг занят другой программой
                catch (UnauthorizedAccessException) { if (i >= 12) return null; Thread.Sleep(120); }
                catch { return null; }
        }
        static string Stamp { get { return Boots.Stamp; } }
        // Не записалось (кончилось место, файл занят): держим последнюю версию и пробуем снова, пока не получится
        readonly Dictionary<string, object> unsaved = new Dictionary<string, object>(); DateTime unsavedSaid;
        readonly Dictionary<string, object> newest = new Dictionary<string, object>(); readonly HashSet<string> twinDue = new HashSet<string>(); // twinDue: после удачной записи убрать и прежнюю копию
        void SaveAgain() { KeyValuePair<string, object>[] l; lock (unsaved) { l = unsaved.ToArray(); unsaved.Clear(); } foreach (var x in l) Save(x.Key, x.Value); }
        void NotSaved(string name, Exception ex)
        {
            Fault("Не сохранился " + name + ": " + ex.Message); if ((DateTime.UtcNow - unsavedSaid).Duration().TotalMinutes < 15) return; unsavedSaid = DateTime.UtcNow;
            Toast(Web.Full(ex) ? "На диске кончилось место, поэтому последние изменения пока не записаны. Освободи немного, и TenseiM сохранит всё сам" : "Последние изменения пока не записались на диск. TenseiM будет пробовать, пока не получится");
        }
        // После очистки истории прежняя версия на диске не нужна
        void DropTwin(params string[] names) { saver = saver.ContinueWith(_ => { foreach (string n in names) { lock (unsaved) if (unsaved.ContainsKey(n)) { twinDue.Add(n); continue; } try { File.Delete(Path.Combine(dir, n + ".bak")); } catch { } Tidy(n + ".bad-*", 0); } }, TaskScheduler.Default); }

        Task saver = Task.FromResult(0);
        void Save(string name, object o)
        {
            if (name == "bookmarks.json" || name == "settings.json") syncDirty = true;
            // Объекты сюда передаются готовыми снимками: после вызова их никто не меняет. Настройки живые, с них снимок делаем здесь.
            if (o == settings) o = new Dictionary<string, object>(settings);
            lock (unsaved) { unsaved.Remove(name); newest[name] = o; }
            saver = saver.ContinueWith(_ =>
            {
                object top; lock (unsaved) if (!newest.TryGetValue(name, out top) || top != o) return; // в очереди уже есть версия новее
                string f = Path.Combine(dir, name), tmp = f + ".tmp"; bool twin = Twin.Contains(name);
                for (int i = 0; ; i++)
                    try
                    {
                        byte[] b = new UTF8Encoding(false).GetBytes(new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Serialize(o));
                        using (var s = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None)) { s.Write(b, 0, b.Length); s.Flush(true); } // на диск сразу, чтобы обрыв питания не оставил пустой файл
                        bool bad; lock (lost) bad = lost.Contains(name);
                        if (bad && File.Exists(f)) { File.Move(f, f + ".bad-" + Stamp); Tidy(name + ".bad-*", 3); } // непрочитанный файл не затираем, а откладываем
                        if (File.Exists(f)) File.Replace(tmp, f, twin ? f + ".bak" : null); else File.Move(tmp, f);
                        lock (lost) lost.Remove(name);
                        bool due; lock (unsaved) { if (newest.TryGetValue(name, out top) && top == o) newest.Remove(name); due = twinDue.Remove(name); }
                        if (due) { try { File.Delete(f + ".bak"); } catch { } Tidy(name + ".bad-*", 0); } return;
                    }
                    catch (Exception ex)
                    {
                        if (i < 6 && (ex is IOException || ex is UnauthorizedAccessException)) { Thread.Sleep(250); continue; }
                        try { File.Delete(tmp); } catch { }
                        lock (unsaved) if (newest.TryGetValue(name, out top) && top == o) unsaved[name] = o; else return;
                        try { BeginInvoke((Action)(() => NotSaved(name, ex))); } catch { } return;
                    }
            }, TaskScheduler.Default);
        }
        void Tidy(string mask, int keep, string sub = "") { try { foreach (string x in Directory.GetFiles(Path.Combine(dir, sub), mask).OrderByDescending(x => x, StringComparer.Ordinal).Skip(keep)) File.Delete(x); } catch { } }

        // ---------- запасные копии ----------
        string CopyDir { get { return Path.Combine(dir, "copies"); } }
        // Раз в день, если закладки изменились, и перед включением синхронизации. Восстановление только добавляет недостающее, ничего не удаляя.
        void KeepCopy(bool now)
        {
            try
            {
                string f = Path.Combine(dir, "bookmarks.json"); if (bookmarks.Count == 0 || !File.Exists(f)) return; Directory.CreateDirectory(CopyDir);
                string st = Stamp, last = Copies("bookmarks", st).FirstOrDefault();
                if (last != null && (!now && Path.GetFileName(last).StartsWith("bookmarks-" + st.Substring(0, 8)) || File.ReadAllBytes(last).SequenceEqual(File.ReadAllBytes(f)))) return;
                File.Copy(f, Path.Combine(CopyDir, "bookmarks-" + st + ".json"), true); string set = Path.Combine(dir, "settings.json"); if (File.Exists(set)) File.Copy(set, Path.Combine(CopyDir, "settings-" + st + ".json"), true);
                ThinCopies("bookmarks", st); ThinCopies("settings", st);
            }
            catch (Exception ex) { Fault("Копия закладок: " + ex.Message); }
        }
        // Свежие первыми. Копии «из будущего» появляются, если часы сбились: они в самом конце и не мешают делать новые
        string[] Copies(string what, string now, bool late = false)
        {
            string head = Path.Combine(CopyDir, what + "-"); var all = Directory.GetFiles(CopyDir, what + "-*.json").OrderByDescending(x => x, StringComparer.Ordinal).ToArray();
            Func<string, bool> past = x => string.CompareOrdinal(x.Substring(head.Length), now + "~") <= 0; return all.Where(past).Concat(late ? all.Where(x => !past(x)) : new string[0]).ToArray();
        }
        // Десять последних и по одной за месяц в течение года: пропажу иногда замечают не сразу
        void ThinCopies(string what, string now)
        {
            int head = Path.Combine(CopyDir, what + "-").Length; var all = Copies(what, now, true);
            var keep = new HashSet<string>(all.Take(10)); foreach (var g in all.Skip(10).GroupBy(x => x.Length > head + 6 ? x.Substring(head, 6) : "").Take(12)) keep.Add(g.First());
            foreach (string x in all) if (!keep.Contains(x)) try { File.Delete(x); } catch { }
        }
        async void SendCopies()
        {
            var l = await Task.Run(() =>
            {
                var res = new List<object>(); var files = new List<string>(); try { if (Directory.Exists(CopyDir)) files.AddRange(Directory.GetFiles(CopyDir, "bookmarks-*.json").OrderByDescending(x => x, StringComparer.Ordinal)); } catch { }
                string old = Path.Combine(dir, "bookmarks-before-sync.json"); if (File.Exists(old)) files.Add(old);
                foreach (string f in files) { var d = Take<List<Dictionary<string, object>>>(f); if (d == null || d.Count == 0) continue; res.Add(new { id = Path.GetFileName(f), n = d.Count, day = CopyAt(f) }); }
                return res;
            });
            Post(new { t = "copies", list = l });
        }
        static string CopyAt(string f) { Match m = Regex.Match(f, @"-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)\d\d\.json$"); return m.Success ? m.Groups[3].Value + "." + m.Groups[2].Value + "." + m.Groups[1].Value + ", " + m.Groups[4].Value + ":" + m.Groups[5].Value : File.GetLastWriteTime(f).ToString("dd.MM.yyyy, HH:mm"); }
        void TakeCopy(string id)
        {
            if (!Regex.IsMatch(id, @"^bookmarks-(\d{8}-\d{6}|before-sync)\.json$")) return; string f = id.Contains("before") ? Path.Combine(dir, id) : Path.Combine(CopyDir, id);
            var d = Take<List<Dictionary<string, object>>>(f); if (d == null) { Toast("Копия не прочиталась"); return; }
            var have = new HashSet<string>(bookmarks.Select(x => Str(x, "u", ""))); int n = 0; foreach (var b in d) { string u = Str(b, "u", ""); if (u != "" && have.Add(u)) { bookmarks.Add(b); n++; } }
            if (n > 0) { Save("bookmarks.json", bookmarks.ToArray()); Post(new { t = "bookmarks", list = bookmarks }); }
            Toast(n > 0 ? "Вернулось закладок: " + n : "Все закладки из этой копии уже на месте");
        }

        static string Str(Dictionary<string, object> d, string k, string def) { object o; return d != null && d.TryGetValue(k, out o) && o is string ? (string)o : def; }
        static bool Bool(Dictionary<string, object> d, string k, bool def) { object o; return d != null && d.TryGetValue(k, out o) && o is bool ? (bool)o : def; }
        static double Num(Dictionary<string, object> d, string k, double def)
        {
            object o;
            if (d == null || !d.TryGetValue(k, out o) || o == null || o is string || o is bool) return def;
            try { return Convert.ToDouble(o); } catch { return def; }
        }
        static Color Hex(string s) { try { return ColorTranslator.FromHtml(s); } catch { return Color.FromArgb(18, 15, 23); } }
    }

    static class Native
    {
        [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
        [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int Size; public RECT All, Work; public uint Flags; }
        [StructLayout(LayoutKind.Sequential)] public struct MEMEX { public uint cb, Faults; public UIntPtr PeakWs, Ws, PeakPaged, Paged, PeakNon, Non, Pagefile, PeakPagefile, Private, PrivateWorkingSet; public ulong SharedCommit; }
        [DllImport("psapi.dll", SetLastError = true)] public static extern bool GetProcessMemoryInfo(IntPtr p, ref MEMEX m, uint cb);
        public static int Dpi(IntPtr h) { try { int d = (int)GetDpiForWindow(h); return d > 0 ? d : 96; } catch { return 96; } }
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
        [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO i);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
        [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
        [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int s);
        [StructLayout(LayoutKind.Sequential)] public struct COPYDATA { public IntPtr Tag; public int Size; public IntPtr Data; }
        delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetProp(IntPtr h, string s);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SetProp(IntPtr h, string s, IntPtr v);
        [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int m, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] public static extern bool ReleaseCapture();
        [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k);
        [DllImport("user32.dll")] public static extern IntPtr GetSystemMenu(IntPtr h, bool revert);
        [DllImport("user32.dll")] public static extern bool EnableMenuItem(IntPtr m, uint id, uint state);
        [DllImport("user32.dll")] public static extern int TrackPopupMenu(IntPtr m, uint flags, int x, int y, int r, IntPtr h, IntPtr rect);
        public static bool LeftDown() { return GetAsyncKeyState(SystemInformation.MouseButtonsSwapped ? 2 : 1) < 0; }
        public static IntPtr CursorParam() { Point p = Cursor.Position; return new IntPtr((p.Y << 16) | (p.X & 0xFFFF)); }
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern int GetSystemMetricsForDpi(int i, uint dpi);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
        [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int s);

        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
        public static bool Front(string key)
        {
            bool ok = false; EnumWindows((h, l) => { if (GetProp(h, key) == IntPtr.Zero) return true; ok = true; if (IsIconic(h)) ShowWindow(h, 9);
#if !TEST
                SetForegroundWindow(h);
#endif
                return false; }, IntPtr.Zero); return ok;
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, int m, IntPtr w, ref COPYDATA d, int how, int ms, out IntPtr res);
        [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
        // Отдаёт ссылку открытому окну. 1 принял, 0 окна нет, -1 окно зависло
        static int SendToRunning(string key, string url, out int pid)
        {
            IntPtr at = IntPtr.Zero; EnumWindows((h, l) => { if (GetProp(h, key) == IntPtr.Zero) return true; at = h; return false; }, IntPtr.Zero);
            pid = 0; if (at == IntPtr.Zero) return 0; GetWindowThreadProcessId(at, out pid);
            IntPtr p = Marshal.StringToHGlobalUni(url), res; COPYDATA d = new COPYDATA { Size = url.Length * 2, Data = p }; SetForegroundWindow(at);
            bool ok = SendMessageTimeout(at, 0x4A, IntPtr.Zero, ref d, 0, 15000, out res) != IntPtr.Zero; Marshal.FreeHGlobal(p);
            return ok ? 1 : IsWindow(at) ? -1 : 0;
        }

        // Профиль уже открыт. Обычно отдаём ссылку и уходим. Если прежнее окно ещё закрывается, ждём и открываемся сами, если зависло, предлагаем его закрыть.
        // true: место свободно, можно запускаться
        public static bool TakeOver(Mutex m, string key, string url)
        {
            for (int i = 0; i < 40; i++)
            {
                int pid, r = SendToRunning(key, url, out pid); if (r == 1) return false;
                if (r < 0)
                {
                    if (!Say("TenseiM уже открыт, но не отвечает. Закрыть его и открыть заново? Вкладки вернутся.", true)) return false;
                    try { using (Process q = Process.GetProcessById(pid)) { if (!string.Equals(q.MainModule.FileName, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase)) return false; q.Kill(); q.WaitForExit(8000); } } catch { }
                }
                try { if (m.WaitOne(500)) return true; } catch (AbandonedMutexException) { return true; }
            }
            Say("Прежний TenseiM всё ещё закрывается. Подожди минуту и открой его снова. Если не поможет, перезагрузи компьютер.", false); return false;
        }
        static bool Say(string text, bool ask)
        {
#if TEST
            return Environment.GetEnvironmentVariable("TENSEIM_ASK") == "yes" && text != "";
#else
            return MessageBox.Show(text, "TenseiM", ask ? MessageBoxButtons.YesNo : MessageBoxButtons.OK, ask ? MessageBoxIcon.Question : MessageBoxIcon.Information) == DialogResult.Yes;
#endif
        }
    }
}
