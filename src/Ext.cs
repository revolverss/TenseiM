// Расширения Chrome: установка с согласия человека, включение, обновление, окошки.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TenseiM
{
    partial class Shell
    {
        // Коды своих расширений заданы ключами в их manifest.json и не меняются от папки к папке
        const string ShieldId = "cbponobhlppcbappopbempdcafmlhjho", VpnId = "ojagicgijihialjocbdnmcihoaboockp", AdId = "pdplnibpdnndhpjlapadbkgffhnbhdhf";

        static bool Own(string id) { return id == ShieldId || id == VpnId || id == AdId; }

        // ---------- хранитель ----------
        // Интерфейс живёт в отдельном профиле, куда расширения не попадают: иначе чужое расширение могло бы нажимать кнопки самого браузера.
        // Профилем сайтов управляет эта скрытая страница. Она принадлежит своему расширению, и другие расширения доступа к ней не имеют.
        WebView2 keeper; Task<CoreWebView2> keeping;
        DateTime kept;
        // Пока чужих расширений нет, держать страницу в памяти незачем: понадобится, откроется снова
        void RestKeeper()
        {
            if (keeper == null || exts.Count > 0 || extBusy || extNew != null || (DateTime.UtcNow - kept).TotalSeconds < 25 || !keeping.IsCompleted || vpnSetup == null || !vpnSetup.IsCompleted || !shieldTask.IsCompleted || adTask != null && !adTask.IsCompleted || vpnState == "wait") return;
            WebView2 v = keeper; keeper = null; keeping = null; Controls.Remove(v); v.Dispose();
        }
        Task<CoreWebView2> Keep()
        {
            kept = DateTime.UtcNow;
            if (keeping != null && !keeping.IsFaulted) return keeping;
            return keeping = MakeKeeper();
        }
        async Task<CoreWebView2> MakeKeeper()
        {
            var v = new WebView2 { Visible = false }; Controls.Add(v); v.SendToBack(); v.Bounds = new Rectangle(0, 0, 8, 8);
            try { await v.EnsureCoreWebView2Async(env); } catch { Controls.Remove(v); v.Dispose(); throw; }
            CoreWebView2 c = v.CoreWebView2; keeper = v;
            c.Settings.IsWebMessageEnabled = false; c.Settings.AreHostObjectsAllowed = false; c.Settings.AreDevToolsEnabled = false;
            c.NavigationStarting += (s, a) => { if (a.Uri != KeepPage && a.Uri != "about:blank") a.Cancel = true; };
            c.NewWindowRequested += (s, a) => Child(null, a);
            c.ProcessFailed += (s, a) => { if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) try { c.Navigate("about:blank"); } catch { } };
            c.DownloadStarting += (s, a) => { a.Handled = true; Track(a.DownloadOperation, false); };
            ApplyProfile(c.Profile); try { c.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low; } catch { }
            return c;
        }
        static string KeepPage { get { return "chrome-extension://" + VpnId + "/page.html"; } }

        // Выполняет команду на странице своего расширения и возвращает ответ
        async Task<object> OnKeep(string js1)
        {
            CoreWebView2 c = await Keep();
            if (c.Source != KeepPage)
            {
                var done = new TaskCompletionSource<bool>(); EventHandler<CoreWebView2NavigationCompletedEventArgs> end = (s, a) => done.TrySetResult(a.IsSuccess);
                c.NavigationCompleted += end; c.Navigate(KeepPage); await Task.WhenAny(done.Task, Task.Delay(5000)); c.NavigationCompleted -= end;
            }
            Task<string> go = c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", js.Serialize(new { expression = js1, awaitPromise = true, returnByValue = true }));
            if (await Task.WhenAny(go, Task.Delay(5000)) != go) { try { c.Navigate("about:blank"); } catch { } return null; }
            var res = js.Deserialize<Dictionary<string, object>>(await go)["result"] as Dictionary<string, object>; object v; return res != null && res.TryGetValue("value", out v) ? v : null;
        }

        async Task ShieldOff(string[] off)
        {
            try
            {
                if (shieldTask != null) await shieldTask; if (vpnSetup != null) await vpnSetup; string m = js.Serialize(new { off = off });
                await OnKeep("chrome.runtime.sendMessage('" + ShieldId + "'," + m + ")"); if (adTask != null) await adTask; if (adBlock != null) await OnKeep("chrome.runtime.sendMessage('" + AdId + "'," + m + ")");
            }
            catch { }
        }

        // ---------- список ----------
        class ExtItem { public string Id, Name, Ver, About, Popup, Options, Folder, At, Side = ""; public bool On = true, All, Net; public string Warn = ""; public string[] Sites = new string[0], Can = new string[0]; }
        List<ExtItem> exts = new List<ExtItem>(); Crx extNew; bool extBusy; string extSay = "";
        string ExtDir { get { return Path.Combine(dir, "ext"); } }

        void ReadExt()
        {
            var l = Read<object[]>("ext.json"); if (l == null) return;
            foreach (var d in l.OfType<Dictionary<string, object>>())
            {
                string id = Str(d, "id", ""), f = Str(d, "folder", ""); if (!Regex.IsMatch(id, "^[a-p]{32}$") || Own(id) || !Regex.IsMatch(f, @"^[a-p]{32}-\d+$") || exts.Any(x => x.Id == id)) continue;
                exts.Add(new ExtItem { Id = id, Folder = f, At = Str(d, "at", ""), Name = Str(d, "name", id), Ver = Str(d, "ver", ""), About = Str(d, "about", ""), Popup = Str(d, "popup", ""), Options = Str(d, "options", ""), Warn = Str(d, "warn", ""), On = Bool(d, "on", true), All = Bool(d, "all", false), Net = Bool(d, "net", false), Side = Str(d, "side", ""), Sites = Strs(d, "sites"), Can = Strs(d, "can") });
            }
        }
        static string[] Strs(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) && o is System.Collections.IEnumerable && !(o is string) ? ((System.Collections.IEnumerable)o).OfType<string>().ToArray() : new string[0]; }
        void RetellExt() { if (exts.Count == 0) return; foreach (ExtItem x in exts) Crx.Retell(Path.Combine(ExtDir, x.Folder), ref x.Can, ref x.Warn); SaveExt(); } // язык сменился
        void SaveExt() { Save("ext.json", exts.Select(x => new { id = x.Id, folder = x.Folder, at = x.At, name = x.Name, ver = x.Ver, about = x.About, popup = x.Popup, options = x.Options, warn = x.Warn, on = x.On, all = x.All, net = x.Net, side = x.Side, sites = x.Sites, can = x.Can }).ToArray()); }

        // Два VPN сразу не работают: пока включён встроенный, расширения, которые меняют путь к сайтам, спят
        bool netPause; bool Awake(ExtItem x) { return x.On && !(x.Net && netPause); }
        async Task NetExts(bool pause)
        {
            netPause = pause; var l = exts.Where(x => x.Net && x.On).ToArray(); if (l.Length == 0) return;
            foreach (ExtItem x in l) { if (pause) ExtSleep(x.Id); var e = await ExtGet(x.Id); if (e != null && e.IsEnabled != Awake(x)) await e.EnableAsync(Awake(x)); }
            Toast(pause ? "Пока включён встроенный VPN, спят: " + string.Join(", ", l.Select(x => "«" + x.Name + "»")) : "Снова работает " + string.Join(", ", l.Select(x => "«" + x.Name + "»"))); PostExt();
        }
        void ExtSleep(string id)
        {
            if (extOpen == id) ExtShut(true);
            foreach (Tab d in docks.Where(y => y.Home.StartsWith("chrome-extension://" + id + "/")).ToArray()) { if (d == dock) HideDock(); CloseDock(d); }
        }
        // Боковая панель расширения живёт в нашем боковом окне. Ей тоже нужно знать, какая вкладка открыта у человека
        string sideUrl;
        async void SideTell()
        {
            if (!dockOpen || dock == null || dock.Core == null || !dock.Home.StartsWith("chrome-extension://")) { sideUrl = null; return; }
            string u = active != null && !active.Internal && !active.Private ? active.Url : ""; if (u == sideUrl) return; sideUrl = u; string shim = TabShim(u), home = Regex.Match(dock.Home, "^chrome-extension://[a-p]{32}/").Value;
            try { await dock.Core.ExecuteScriptAsync(shim); await TellWorker(home, shim); } catch { }
        }
        void PostExt()
        {
            Post(new { t = "exts", busy = extBusy, say = extSay, list = exts.Select(x => new { id = x.Id, name = x.Name, ver = x.Ver, about = x.About, warn = x.Warn, on = x.On, all = x.All, sites = x.Sites.Take(12).ToArray(), can = x.Can, popup = x.Popup != "", side = x.Side, wait = x.On && !Awake(x), options = x.Options != "", icon = File.Exists(IconFile(x.Id)) }).ToArray(),
                ask = extNew == null ? null : new { id = extNew.Id, name = extNew.Name, ver = extNew.Ver, about = extNew.About, warn = extNew.Warn, all = extNew.AllSites, sites = extNew.Sites.Take(12).ToArray(), can = extNew.Can, icon = File.Exists(IconFile(extNew.Id)), update = exts.Any(x => x.Id == extNew.Id) } });
        }
        string IconFile(string id) { return Path.Combine(dir, "fav", "x-" + id + ".png"); }
        void TakeIcon(Crx c)
        {
            try { string f = Path.GetFullPath(Path.Combine(c.Folder, c.Icon)); if (c.Icon == "" || !f.StartsWith(Path.GetFullPath(c.Folder) + "\\") || !File.Exists(f) || new FileInfo(f).Length > 1 << 20) return; Directory.CreateDirectory(Path.Combine(dir, "fav")); File.Copy(f, IconFile(c.Id), true); } catch { }
        }
        void ExtSay(string s) { extBusy = false; extSay = s; PostExt(); }
        void Wipe(string folder) { try { if (Directory.Exists(folder)) Directory.Delete(folder, true); } catch { } }

        // При запуске: движок помнит расширения сам. Ставим заново, только если папку браузера перенесли или движок о них забыл.
        // Чужие расширения просыпаются после своих: сначала должен заработать путь через VPN.
        bool extReady;
        async void StartExt() { if (extReady) return; extReady = true; if (vpnSetup != null) await vpnSetup; if (vpnWant && !vpnLive) { extReady = false; return; } await SetupExt(); }
        async Task SetupExt()
        {
            try
            {
                if (Directory.Exists(ExtDir)) foreach (string f in Directory.GetDirectories(ExtDir)) if (!exts.Any(x => x.Folder == Path.GetFileName(f)) && (extNew == null || extNew.Folder != f)) Wipe(f); // остатки прежних версий
                if (exts.Count == 0) return;
                var p = (await Keep()).Profile; var have = await p.GetBrowserExtensionsAsync(); bool dirty = false;
                foreach (ExtItem x in exts.ToArray())
                {
                    string at = Path.Combine(ExtDir, x.Folder); var e = have.FirstOrDefault(y => y.Id == x.Id);
                    try
                    {
                        if (Crx.Calm(at)) { x.At = ""; dirty = true; } // описание изменилось: движок должен прочитать его заново
                        if (e == null || x.At != at) { e = await p.AddBrowserExtensionAsync(at); if (e.Id != x.Id) { await e.RemoveAsync(); throw new Exception("не тот код"); } x.At = at; dirty = true; }
                        if (e.IsEnabled != Awake(x)) await e.EnableAsync(Awake(x));
                    }
                    catch (Exception ex) { Fault("Расширение: " + ex.Message); Toast("«" + x.Name + "» не запустилось. Нажми «Проверить обновления» в «Настройки» → «Расширения», а если не поможет, удали его и поставь снова"); }
                }
                if (dirty) SaveExt();
            }
            catch (Exception ex) { Toast("Расширения не запустились: " + ex.Message); }
            PostExt();
        }

        // ---------- установка ----------
        async void ExtFind(string text)
        {
            if (extBusy) return; string id = Crx.IdFrom(text);
            if (id == null) { ExtSay("Нужна ссылка на страницу расширения в магазине Chrome"); return; }
            if (Own(id)) return;
            if (exts.Any(x => x.Id == id)) { ExtSay("Это расширение уже установлено"); return; }
            await ExtLoad(id);
        }
        string EngineVer { get { return Regex.Match(env.BrowserVersionString, @"^[\d.]+").Value; } }

        async Task<Crx> ExtFetch(string id, Action<int> step)
        {
            string to = Path.Combine(ExtDir, id + "-" + DateTime.UtcNow.Ticks), ver = EngineVer;
            try { return await Task.Run(() => Crx.Open(Crx.Load(id, ver, step), id, to)); } catch { Wipe(to); throw; }
        }
        async Task ExtLoad(string id)
        {
            ExtNo(); extBusy = true; extSay = "Скачиваю из магазина Chrome…"; PostExt();
            try
            {
                extNew = await ExtFetch(id, p => { try { BeginInvoke((Action)(() => { if (extBusy) { extSay = "Скачиваю из магазина Chrome… " + p + "%"; PostExt(); } })); } catch { } });
                TakeIcon(extNew); ExtSay("");
            }
            catch (Exception ex) { extNew = null; Fault("Расширение: " + ex.Message); ExtSay("Не получилось: " + ex.Message); }
        }
        void ExtNo()
        {
            if (extNew == null) return; Crx c = extNew; extNew = null; Wipe(c.Folder);
            if (!exts.Any(x => x.Id == c.Id)) try { File.Delete(IconFile(c.Id)); } catch { }
        }
        async void ExtYes(string id)
        {
            if (extBusy || extNew == null || extNew.Id != id) return; Crx c = extNew; extBusy = true; extSay = "Устанавливаю…"; PostExt();
            try { await ExtPut(c); extNew = null; ExtSay(""); Toast("«" + c.Name + "» установлено. Обнови открытые страницы"); }
            catch (Exception ex) { ExtNo(); Fault("Расширение: " + ex.Message); ExtSay("Не установилось: " + ex.Message); }
        }
        async Task ExtPut(Crx c)
        {
            if (vpnSetup != null) await vpnSetup; // сначала свои расширения, они направляют сайты в VPN
            ExtItem was = exts.FirstOrDefault(x => x.Id == c.Id), n = new ExtItem { Id = c.Id, Folder = Path.GetFileName(c.Folder), At = c.Folder, Name = c.Name, Ver = c.Ver, About = c.About, Popup = c.Popup, Options = c.Options, Warn = c.Warn, All = c.AllSites, Sites = c.Sites, Can = c.Can, Net = c.Net, Side = c.Side, On = was == null || was.On };
            bool again = false; var p = (await Keep()).Profile; var e = await p.AddBrowserExtensionAsync(c.Folder);
            if (e.Id != c.Id) { await e.RemoveAsync(); throw new Exception("движок не признал расширение"); }
            try { if (e.IsEnabled != Awake(n)) await e.EnableAsync(Awake(n)); }
            catch { again = was != null && Directory.Exists(Path.Combine(ExtDir, was.Folder)); if (!again) throw; }
            if (again) { await p.AddBrowserExtensionAsync(Path.Combine(ExtDir, was.Folder)); throw new Exception("движок не принял новую версию, осталась прежняя"); }
            if (was != null && !exts.Contains(was)) { await e.RemoveAsync(); Wipe(c.Folder); throw new Exception("расширение уже удалено"); } // удалили, пока ставилась новая версия
            if (was == null) exts.Add(n); else { exts[exts.IndexOf(was)] = n; Wipe(Path.Combine(ExtDir, was.Folder)); }
            SaveExt(); TakeIcon(c);
        }
        async Task<CoreWebView2BrowserExtension> ExtGet(string id) { return (await (await Keep()).Profile.GetBrowserExtensionsAsync()).FirstOrDefault(x => x.Id == id); }

        async void ExtOn(string id, bool on)
        {
            ExtItem x = exts.FirstOrDefault(y => y.Id == id); if (x == null) return;
            try { bool was = x.On; x.On = on; var e = await ExtGet(id); try { if (e != null) await e.EnableAsync(Awake(x)); } catch { x.On = was; throw; } SaveExt(); if (!on) ExtSleep(id); } catch (Exception ex) { Toast("Не получилось: " + ex.Message); }
            PostExt();
        }
        async void ExtDrop(string id)
        {
            ExtItem x = exts.FirstOrDefault(y => y.Id == id); if (x == null) return;
            try
            {
                ExtSleep(id);
                foreach (Tab t in tabs.Where(y => y.Url.StartsWith("chrome-extension://" + id + "/")).ToArray()) CloseTab(t);
                var e = await ExtGet(id); if (e != null) await e.RemoveAsync();
                exts.Remove(x); SaveExt(); Wipe(Path.Combine(ExtDir, x.Folder)); try { File.Delete(IconFile(id)); } catch { }
                Toast("«" + x.Name + "» удалено");
            }
            catch (Exception ex) { Toast("Не удалилось: " + ex.Message); }
            PostExt();
        }

        static bool Newer(string a, string b) { Version x, y; return Version.TryParse(a.Contains(".") ? a : a + ".0", out x) && Version.TryParse(b.Contains(".") ? b : b + ".0", out y) && x > y; }
        // Новая версия ставится сама, если не просит новых прав. Иначе снова спрашиваем.
        async void ExtUpdate()
        {
            if (extBusy || exts.Count == 0) return; ExtNo(); extBusy = true; int done = 0; var bad = new List<string>();
            foreach (ExtItem x in exts.ToArray())
            {
                extSay = "Проверяю «" + x.Name + "»…"; PostExt();
                try
                {
                    Crx c = await ExtFetch(x.Id, p => { });
                    if (!exts.Contains(x) || !Newer(c.Ver, x.Ver)) { Wipe(c.Folder); continue; }
                    if (Wants(c, x)) { if (extNew == null) { extNew = c; TakeIcon(c); } else Wipe(c.Folder); continue; }
                    await ExtPut(c); done++;
                }
                catch (Exception ex) { bad.Add(x.Name + ": " + ex.Message); }
            }
            ExtSay((done > 0 ? "Обновлено: " + done + "." : extNew != null || bad.Count > 0 ? "" : "Все расширения и так свежие.") + (bad.Count > 0 ? " Не получилось: " + string.Join("; ", bad) : "") + (extNew != null ? " «" + extNew.Name + "» просит новые права." : ""));
        }

        // ---------- окошко расширения ----------
        WebView2 extView; string extOpen = ""; int extRun; bool extDrawn; RectangleF extHole;

        void ExtPage(string id)
        {
            ExtItem x = exts.FirstOrDefault(y => y.Id == id); if (x == null || !x.On || x.Options == "") return;
            ExtTab("chrome-extension://" + id + "/" + x.Options);
        }
        void ExtTab(string url) { Tab n = new Tab { Id = nextId++, Url = url, Loading = true }; tabs.Insert(Math.Max(tabs.Count(y => y.Pinned), tabs.IndexOf(active) + 1), n); Activate(n); }

        // Новую вкладку просит расширение, а не сайт: своя страница расширения или запрос без страницы-источника
        bool ByExt(Tab t, CoreWebView2NewWindowRequestedEventArgs a)
        {
            if (exts.Count == 0) return false; string from = "";
            try { if (a.OriginalSourceFrameInfo != null) from = a.OriginalSourceFrameInfo.Source ?? ""; } catch { }
            return Regex.IsMatch(a.Uri, "^chrome-extension://") && exts.Any(x => x.On && a.Uri.StartsWith("chrome-extension://" + x.Id + "/")) || exts.Any(x => x.On && from.StartsWith("chrome-extension://" + x.Id + "/"));
        }

        async void ExtPop(string id)
        {
            ExtShut(false); ExtItem x = exts.FirstOrDefault(y => y.Id == id); if (x == null || !x.On || x.Popup == "") { Post(new { t = "extClose", id = id }); return; }
            int run = ++extRun; extOpen = id; var v = extView = new WebView2 { DefaultBackgroundColor = Color.White };
            try
            {
                Controls.Add(v); v.Bounds = new Rectangle(0, 0, (int)(800 * dpr), (int)(30 * dpr)); v.SendToBack(); await v.EnsureCoreWebView2Async(env, env.CreateCoreWebView2ControllerOptions());
                if (run != extRun) return; CoreWebView2 c = v.CoreWebView2; string home = "chrome-extension://" + id + "/";
                c.Settings.IsWebMessageEnabled = false; c.Settings.AreHostObjectsAllowed = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false; c.Settings.AreBrowserAcceleratorKeysEnabled = false;
                c.NavigationStarting += (s, a) => { if (!a.Uri.StartsWith(home)) { a.Cancel = true; if (a.Uri.StartsWith("https://") || a.Uri.StartsWith("http://")) { string u = a.Uri; BeginInvoke((Action)(() => { ExtShut(true); ExtTab(u); })); } } };
                c.NewWindowRequested += (s, a) => { a.Handled = true; string u = a.Uri; if (Regex.IsMatch(u, "^https?://") || u.StartsWith(home)) BeginInvoke((Action)(() => { ExtShut(true); ExtTab(u); })); };
                c.WindowCloseRequested += (s, a) => BeginInvoke((Action)(() => ExtShut(true)));
                c.DownloadStarting += (s, a) => { a.Handled = true; Track(a.DownloadOperation, false); };
                c.ProcessFailed += (s, a) => BeginInvoke((Action)(() => { if (run == extRun) ExtShut(true); }));
                v.KeyDown += (s, a) => { if (a.KeyCode == Keys.Escape) { a.Handled = true; ExtShut(true); } };
                string shim = TabShim(active != null && !active.Internal && !active.Private ? active.Url : ""); await c.AddScriptToExecuteOnDocumentCreatedAsync(shim);
                bool told = await TellWorker(home, shim); if (run != extRun) return;
                for (int i = 0; i < 2; i++)
                {
                    var done = new TaskCompletionSource<bool>(); EventHandler<CoreWebView2NavigationCompletedEventArgs> end = (s, a) => done.TrySetResult(true); c.NavigationCompleted += end;
                    if (i == 0) c.Navigate(home + x.Popup); else c.Reload();
                    await Task.WhenAny(done.Task, Task.Delay(6000)); c.NavigationCompleted -= end; if (run != extRun) return;
                    if (told) break;
                    for (int j = 0; j < 4 && !told; j++) { told = await TellWorker(home, shim); if (run != extRun) return; if (!told) await Task.Delay(60); } // фоновая часть спала и проснулась только сейчас: подсказываем и открываем заново
                    if (!told) break;
                }
                await Task.Delay(60); if (run != extRun) return;

                // Размер окошка задаёт само расширение: сначала ширина, потом высота при этой ширине. Дальше окошко только растёт.
                int[] a1 = await Sized(c, "(()=>{const d=document.documentElement,o=d.style.width;d.style.width='max-content';const w=Math.ceil(Math.max(d.getBoundingClientRect().width,document.body?document.body.getBoundingClientRect().right:0));d.style.width=o;return [w,0]})()");
                int w = Math.Max(160, Math.Min(800, a1[0])), h = 0; if (run != extRun) return;
                v.Width = (int)Math.Ceiling(w * dpr); await Task.Delay(50); if (run != extRun) return;
                for (int i = 0; run == extRun; i++)
                {
                    int[] b = await Sized(c, "[document.documentElement.scrollWidth,document.documentElement.scrollHeight]"); if (run != extRun) return;
                    int nw = Math.Max(w, Math.Min(800, b[0])), nh = Math.Max(h, Math.Max(60, Math.Min(600, b[1])));
                    if (nw != w || nh != h || i == 0) { w = nw; h = nh; extDrawn = true; Post(new { t = "extSize", id = id, w = w, h = h }); if (i == 0) Focus(v); }
                    await Task.Delay(i < 24 ? 150 : 700);
                }
            }
            catch (Exception ex) { if (run == extRun) { ExtShut(true); Toast("Окошко не открылось: " + ex.Message); } }
        }
        async Task<int[]> Sized(CoreWebView2 c, string code)
        {
            try { var a = js.Deserialize<object[]>(await c.ExecuteScriptAsync(code)); if (a != null && a.Length == 2) return a.Select(x => (int)Convert.ToDouble(x)).ToArray(); } catch { }
            return new[] { 0, 0 };
        }
        void ExtShut(bool tell)
        {
            if (extView == null) return; WebView2 v = extView; string was = extOpen; extView = null; extRun++; extOpen = ""; extDrawn = false; extHole = RectangleF.Empty;
            var back = TellWorker("chrome-extension://" + was + "/", "globalThis.__ask&&Object.defineProperty(chrome.tabs,'query',{value:__ask,configurable:true,writable:true});"); // окошко закрыто, подсказка больше не нужна
            LayoutAll(); Controls.Remove(v); v.Dispose(); if (tell) Post(new { t = "extClose", id = was });
        }

        // То же самое для фоновой части расширения: она работает отдельно от окошка
        async Task<bool> TellWorker(string home, string shim)
        {
            try
            {
                CoreWebView2 c = await Keep();
                var all = js.Deserialize<Dictionary<string, object>>(await c.CallDevToolsProtocolMethodAsync("Target.getTargets", "{}"))["targetInfos"] as System.Collections.IEnumerable; if (all == null) return false;
                var w = all.OfType<Dictionary<string, object>>().FirstOrDefault(x => Str(x, "type", "") == "service_worker" && Str(x, "url", "").StartsWith(home));
                if (w == null) return false;
                string id = Str(js.Deserialize<Dictionary<string, object>>(await c.CallDevToolsProtocolMethodAsync("Target.attachToTarget", js.Serialize(new { targetId = Str(w, "targetId", ""), flatten = true }))), "sessionId", "");
                await c.CallDevToolsProtocolMethodForSessionAsync(id, "Runtime.evaluate", js.Serialize(new { expression = shim }));
                await c.CallDevToolsProtocolMethodAsync("Target.detachFromTarget", js.Serialize(new { sessionId = id })); return true;
            }
            catch { return false; }
        }

        // Для движка окошко это отдельная вкладка в отдельном окне. Расширению нужна та, что открыта у человека, поэтому вопрос «какая вкладка открыта» получает верный ответ.
        string TabShim(string url)
        {
            return "(()=>{const T=globalThis.chrome&&chrome.tabs;if(!T||!T.query||globalThis.window&&window.top!==window)return;const url=" + js.Serialize(url) + ",ask=globalThis.__ask||(globalThis.__ask=T.query.bind(T)),none={id:2147483646,index:0,windowId:1,active:true,highlighted:true,pinned:false,incognito:false,url:'about:blank',title:'',status:'complete'};"
                + "const real=(async()=>{if(!url)return none;const late=(a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0),all=(await ask({})).filter(t=>!(t.width<=20)).sort(late),bare=u=>(u||'').split('#')[0];return all.find(t=>t.url===url)||all.find(t=>t.url&&bare(t.url)===bare(url))||all.find(t=>t.url===undefined)||none})().catch(()=>none);" // без права видеть адреса берём вкладку, которой пользовались последней
                + "const query=(o,cb)=>{const p=o&&o.active&&(o.currentWindow||o.lastFocusedWindow||o.windowId!==undefined)?real.then(t=>[t]):ask(o);if(typeof cb==='function'){p.then(cb);return}return p};try{Object.defineProperty(T,'query',{value:query,configurable:true,writable:true})}catch(e){try{T.query=query}catch(e){}}})();";
        }
    }
}
