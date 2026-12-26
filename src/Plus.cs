// Возможности версии 1.6: надёжный запуск интерфейса, предел памяти, два сайта рядом, боковое окно,
// видео поверх окон, ограничитель для игр, игровой уголок, заметки и снимки.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TenseiM
{
    partial class Shell
    {
        // ---------- интерфейс: запуск и восстановление ----------
        const string UiHome = "https://ui.tenseim.invalid/";
        bool uiAlive, uiLoaded; int uiRun, uiBuilds; string hello;

        async Task MakeUi()
        {
            uiAlive = uiLoaded = false; uiBuilds++;
            WebView2 v = new WebView2 { DefaultBackgroundColor = Color.Transparent }; // под интерфейсом цвет самого окна, а в вырезе виден сайт
            ui = v; shapeKey = "";
            Controls.Add(v);
            v.Bounds = ClientRectangle;
            v.BringToFront();
            CoreWebView2ControllerOptions own = env.CreateCoreWebView2ControllerOptions(); own.ProfileName = "ui"; // свой профиль: расширения, которые ставит человек, в интерфейс не попадают
            await v.EnsureCoreWebView2Async(env, own); Program.Mark("uiCore");
            CoreWebView2 c = v.CoreWebView2;
            // Интерфейс лежит на этом же компьютере и другие адреса не открывает. Проверка его «репутации» задерживала запуск на секунду. На сайтах во вкладках она включена.
            c.Settings.IsReputationCheckingRequired = false;
            // Перетаскивание окна делаем сами: движок заводит вокруг каждой кнопки свои невидимые окна (около 50) и пересоздаёт их при любом сдвиге, окно от этого зависало на секунды.
            c.Settings.IsNonClientRegionSupportEnabled = false;
            c.Settings.AreDefaultContextMenusEnabled = false;
            c.Settings.AreDevToolsEnabled = false;
            c.Settings.IsZoomControlEnabled = false;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.AreBrowserAcceleratorKeysEnabled = false;
            c.Settings.IsSwipeNavigationEnabled = false;
            c.Settings.IsPinchZoomEnabled = false;
            c.SetVirtualHostNameToFolderMapping("ui.tenseim.invalid", Path.Combine(root, "ui"), CoreWebView2HostResourceAccessKind.Deny);
            c.SetVirtualHostNameToFolderMapping("wall.tenseim.invalid", Path.Combine(dir, "wall"), CoreWebView2HostResourceAccessKind.Allow);
            c.SetVirtualHostNameToFolderMapping("fav.tenseim.invalid", Path.Combine(dir, "fav"), CoreWebView2HostResourceAccessKind.DenyCors);
            c.NavigationStarting += (s, a) => { if (!a.Uri.StartsWith(UiHome) && !lostNavigation) a.Cancel = true; };
            c.NewWindowRequested += (s, a) => { a.Handled = true; };
            c.WebMessageReceived += OnUi;
            c.ContentLoading += (s, a) => { if (c.Source.StartsWith(UiHome)) uiLoaded = true; Program.Mark("uiContent"); };
            c.NavigationCompleted += (s, a) => { if (!a.IsSuccess && !uiAlive && v == ui) MissUi(v); };
            c.ProcessFailed += (s, a) =>
            {
                if (v != ui) return;
                if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke((Action)Restart);
                else if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) { uiAlive = uiLoaded = false; BeginInvoke((Action)(() => { OpenUi(); WatchUi(); })); }
            };
            v.KeyDown += OnKeys;
            ApplyProfile(c.Profile);
            // Настройки приходят вместе со страницей: первый же кадр уже приветствие, а не пустой браузер.
            ReadRest(); if (!uiReady && (bootData == null || bootMax != (WindowState == FormWindowState.Maximized))) bootData = js.Serialize(InitData(startUrl == null));
            hello = uiReady ? null : await c.AddScriptToExecuteOnDocumentCreatedAsync("window.BOOT=" + bootData + ";document.documentElement&&(document.documentElement.style.background=BOOT.settings.boot||BOOT.settings.base||\"#120f17\")"); bootData = null;
            OpenUi();
            WatchUi();
            if (!uiReady) try { var early1 = Keep(); } catch { } // страница для расширений нужна блокировщику: готовим её, пока интерфейс загружается
        }

        bool lostNavigation; // только в проверочной сборке: первая загрузка интерфейса «теряется»
        void OpenUi()
        {
            if (IsDisposed || ui == null || ui.CoreWebView2 == null || uiAlive) return;
            string to = UiHome + Lang.Page + "?v=" + System.Reflection.Assembly.GetExecutingAssembly().GetName().Version; // у каждой версии свои адреса, чтобы не взять старые файлы из кэша
#if TEST
            int lose; if (int.TryParse(Environment.GetEnvironmentVariable("TENSEIM_LOSE"), out lose) && uiOpens++ < lose) { lostNavigation = true; to = "about:blank"; } else lostNavigation = false;
#endif
            try { ui.CoreWebView2.Navigate(to); } catch { }
        }
#if TEST
        int uiOpens;
#endif

        // Интерфейс обязан ответить «готов». Если загрузка потерялась, открываем его снова, а затем пересоздаём.
        // Окно не открылось: пробуем снова с передышкой, а если не выходит, дальше решает WatchUi
        int uiMiss;
        async void MissUi(WebView2 v) { if (uiMiss > 12) return; await Task.Delay(Math.Min(4, uiMiss++) * 400); if (!IsDisposed && !uiAlive && v == ui) OpenUi(); }
        async void WatchUi()
        {
            int run = ++uiRun;
            for (int i = 1; i <= 24; i++)
            {
                await Task.Delay(500);
                if (IsDisposed || uiAlive || run != uiRun) return;
                if (!uiLoaded && (i == 5 || i == 10)) OpenUi();
                if (i == 16 && !uiLoaded || i == 24)
                {
                    if (uiBuilds >= 4)
                    {
                        MessageBox.Show(this, "Окно не загрузилось. Закрой TenseiM и открой снова, вкладки сохранились. Если повторится, перезагрузи компьютер, а потом поставь свежую версию поверх.", "TenseiM");
                        return;
                    }
                    WebView2 old = ui; ui = null; Controls.Remove(old); old.Dispose();
                    try { await MakeUi(); } catch { }
                    return;
                }
            }
        }

        void UiAnswered()
        {
            uiAlive = true; uiBuilds = uiMiss = 0;
            if (hello != null) { ui.CoreWebView2.RemoveScriptToExecuteOnDocumentCreated(hello); hello = null; }
        }

        // Блокировщик ставим после того, как интерфейс открылся: установка расширения могла сорвать его загрузку.
        Task shieldTask; readonly TaskCompletionSource<bool> greetedTask = new TaskCompletionSource<bool>();
        async Task WaitShield() { if (!shieldReady && shieldTask != null) await Task.WhenAny(shieldTask, Task.Delay(4000)); }

        // ---------- память ----------
        readonly System.Windows.Forms.Timer guard = new System.Windows.Forms.Timer { Interval = 3000 };
        bool guarding; DateTime squeezed; int over; string warnedFor = "";

        static double PrivateMb(Process p)
        {
            Native.MEMEX m = new Native.MEMEX(); m.cb = (uint)Marshal.SizeOf(m);
            if (Native.GetProcessMemoryInfo(p.Handle, ref m, m.cb)) return (double)m.PrivateWorkingSet.ToUInt64() / 1048576; // столько же показывает диспетчер задач
            return p.WorkingSet64 / 1048576.0;
        }

        void DropSpare() { if (spare == null) return; WebView2 s = spare; spare = null; Controls.Remove(s); s.Dispose(); }

        // Можно ли выгрузить прямо сейчас: страница не на виду, молчит и не хранит недописанный текст.
        bool Idle(Tab t) { return !OnView(t) && t.View != null && t.Core != null && !t.Audio && !t.Pip && !t.Private; }

        async Task<bool> Evict(Tab t)
        {
            if (!Idle(t)) return false;
            // Страница занята и не ответила, есть ли на ней недописанный текст: сейчас не трогаем, спросим в следующий раз
            try { if (!t.Asleep) await Remember(t, 700); } catch (TimeoutException) { return false; } catch { }
            if (!Idle(t) || t.Typed) return false;
            await RestWorkers(t.Core);
            if (!Idle(t)) return false;
            t.Loading = false; Unload(t); return true;
        }

        // Закрытый сайт ещё полминуты держит в памяти свои фоновые скрипты. Останавливаем их: нужные запустятся сами.
        static async Task RestWorkers(CoreWebView2 c)
        {
            try
            {
                await Task.WhenAny(c.CallDevToolsProtocolMethodAsync("ServiceWorker.enable", "{}"), Task.Delay(200));
                await Task.WhenAny(c.CallDevToolsProtocolMethodAsync("ServiceWorker.stopAllWorkers", "{}"), Task.Delay(200));
            }
            catch { }
        }
        // Сайт уже открывается, а мы в это время освобождаем для него место. Щелчок этого не ждёт.
        bool making;
        async void MakeRoom()
        {
            double limit = Num(settings, "memLimit", 512);
            if (limit <= 0 || making) return;
            making = true;
            try
            {
                foreach (Tab t in tabs.Where(x => Idle(x) && !(x.Loading && (DateTime.UtcNow - x.Last).TotalSeconds < 2)).OrderBy(x => x.Last).ToArray())
                {
                    if ((await FreshUsage()) < limit * (limit <= 512 ? .8 : .65)) return; // при маленьком пределе оставляем место хотя бы для прошлой вкладки
                    if (await Evict(t)) await Task.Delay(120);
                }
            }
            catch { }
            finally { making = false; }
        }
        async Task<double> FreshUsage() { while (measuring) await Task.Delay(30); return (await Usage())[0]; }

        async void Guard()
        {
            if (guarding || !uiReady || IsDisposed) return;
            guarding = true;
            try
            {
                await WatchGame();
                double limit = Num(settings, "memLimit", 512);
                if (limit <= 0) return;
                double m = (await Usage())[0];
                guard.Interval = m > limit * .55 && tabs.Any(x => Idle(x)) ? 700 : 3000;
                double high = limit <= 512 ? .92 : .78, low = high - .1; if (m < limit * high) { over = 0; return; }
                // Чем ближе предел, тем строже: запасная вкладка, спрятанное боковое окно, затем фон от самых давних.
                DropSpare();
                foreach (Tab d in docks.ToArray()) if (d != dock || !dockOpen) if (!d.Audio && !d.Pip) { if (d.Core != null && !d.Asleep) try { await Remember(d); } catch { continue; } if (!d.Typed && !d.Closed && (d != dock || !dockOpen)) CloseDock(d); }
                foreach (Tab t in tabs.Where(x => Idle(x)).OrderBy(x => x.Last).ToArray())
                {
                    if (m < limit * low) break;
                    if (m < limit * (high + .02) && (DateTime.UtcNow - t.Last).TotalSeconds < 8) continue;
                    if (await Evict(t)) { await Task.Delay(150); m = await FreshUsage(); }
                }
                if (m <= limit * .95) { over = 0; return; }
                // Остались только открытые страницы. Чистка на миг останавливает страницу, поэтому то, на что человек смотрит, не трогаем:
                // чистим, только когда окно не активно, и не чаще раза в две минуты.
                if (ActiveForm == null && (DateTime.UtcNow - squeezed).TotalMinutes >= 2)
                {
                    squeezed = DateTime.UtcNow;
                    foreach (Tab t in tabs.Concat(docks).Where(x => x.Core != null && !x.Audio && !x.Pip).ToArray()) await Squeeze(t.Core);
                }
                over++;
                if (over == 6 && limit >= 1024 && active != null && !active.Internal && warnedFor != Host(active.Url) && m > limit)
                {
                    warnedFor = Host(active.Url);
                    Toast("Фоновые вкладки уже не в памяти. " + warnedFor + " сам занял почти всё: " + Math.Round(m) + " МБ. Попробуй обновить страницу.");
                }
            }
            catch { }
            finally { guarding = false; }
        }

        static async Task Squeeze(CoreWebView2 c)
        {
            try
            {
                c.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low;
                await Within(c.CallDevToolsProtocolMethodAsync("HeapProfiler.collectGarbage", "{}"), 3000);
                c.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal;
            }
            catch { }
        }

        // ---------- два сайта рядом ----------
        Tab pairA, pairB; double pairK = .5;
        const int PairGap = 10;
        bool Split { get { return pairA != null && !full && (active == pairA || active == pairB); } }
        Tab Other { get { return !Split ? null : active == pairA ? pairB : pairA; } }
        bool OnView(Tab t) { return t == active || (t != null && t == Other) || (t == dock && dockOpen); }
        static bool Drawn(Tab t) { return t != null && t.View != null && t.Ready && !t.Internal; }

        Rectangle Part(Rectangle r, Tab t)
        {
            if (!Split || (t != pairA && t != pairB)) return r;
            int gap = (int)Math.Round(PairGap * dpr), left = (int)Math.Round((r.Width - gap) * pairK);
            return t == pairA ? new Rectangle(r.X, r.Y, left, r.Height) : new Rectangle(r.X + left + gap, r.Y, r.Width - gap - left, r.Height);
        }

        void Pair(Tab a, Tab b)
        {
            if (a == null || b == null || a == b) return;
            if (a.Internal || b.Internal) { Toast("Рядом открываются только сайты"); return; }
            pairA = a; pairB = b; pairK = .5;
            Activate(active == a || active == b ? active : a);
        }

        void Unpair()
        {
            Tab o = Other; pairA = pairB = null;
            if (o != null && o.View != null) { o.Last = DateTime.UtcNow; o.View.Visible = false; }
            LayoutAll(); Dirty();
        }

        // Вторую половину показываем вместе с первой.
        void ShowOther()
        {
            Tab o = Other; if (o == null) return;
            o.Asleep = false; o.Last = DateTime.UtcNow; Thin(o, false);
            if (o.View == null) { o.Loading = true; Open(o, o.Url); }
            else { o.View.Bounds = Part(PageRect(), o); if (!o.View.Visible) { o.View.SendToBack(); o.View.Visible = true; } }
        }

        void SplitCommand(Dictionary<string, object> m, Tab t)
        {
            string act = Str(m, "act", "");
            if (act == "end") { if (pairA != null) Unpair(); }
            else if (act == "swap" && pairA != null) { Tab x = pairA; pairA = pairB; pairB = x; pairK = 1 - pairK; LayoutAll(); Dirty(); }
            else if (act == "size" && pairA != null) { pairK = Math.Max(.2, Math.Min(.8, Num(m, "k", .5))); LayoutAll(); if (Bool(m, "done", false)) Dirty(); }
            else if (act == "tab") Pair(active, t);
            else if (act == "url" && active != null)
            {
                if (active.Internal) { Toast("Сначала открой первый сайт"); return; }
                string u = Resolve(Str(m, "url", "")); if (u == "" || u.StartsWith("tensei:")) return;
                Pair(active, NewTab(u, active.Private, false, active));
            }
        }

        // ---------- боковое окно ----------
        readonly List<Tab> docks = new List<Tab>();
        Tab dock; bool dockOpen; RectangleF dockBox, dockHole;

        void OpenDock(string url)
        {
            Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u) || (u.Scheme != "https" && u.Scheme != "http" && !exts.Any(x => x.On && x.Side != "" && url == "chrome-extension://" + x.Id + "/" + x.Side))) return;
            sideUrl = null; Tab d = docks.FirstOrDefault(x => x.Home == url);
            if (d == null) { d = new Tab { Id = nextId++, Dock = true, Home = url, Url = url, Loading = true }; docks.Add(d); }
            if (dock != null && dock != d) HideView(dock);
            dock = d; dockOpen = true; d.Last = DateTime.UtcNow; d.Asleep = false;
            if (d.View == null) Open(d, d.Url); else d.View.Visible = true;
            LayoutAll(); PostDock();
        }

        static void HideView(Tab t) { t.Last = DateTime.UtcNow; if (t.View != null) t.View.Visible = false; }
        void HideDock() { if (dock != null) HideView(dock); dockOpen = false; dockBox = dockHole = RectangleF.Empty; LayoutAll(); PostDock(); if (Drawn(active)) Focus(active.View); }
        void CloseDock(Tab d) { docks.Remove(d); d.Closed = true; named.Remove(d); if (d == dock) { dock = null; dockOpen = false; } Drop(d); PostDock(); }
        void PostDock() { Post(new { t = "dock", open = dockOpen, home = dock == null ? "" : dock.Home, ready = Drawn(dock), title = dock == null ? "" : dock.Title, live = docks.Where(x => x.View != null).Select(x => x.Home).ToArray() }); }

        async Task RestDocks(DateTime now)
        {
            foreach (Tab d in docks.ToArray())
            {
                if (d == dock && dockOpen || d.Audio || d.Pip || d.Loading) continue;
                double away = (now - d.Last).TotalMinutes;
                if (away >= 1 && !d.Asleep && d.Core != null) try { d.View.Visible = false; await Remember(d); if (d == dock && dockOpen || d.Closed) continue; if (await Within(d.Core.TrySuspendAsync(), 3000)) d.Asleep = true; } catch { }
                if (away >= 5 && !d.Typed && !d.Closed && !(d == dock && dockOpen)) CloseDock(d); // недописанное сообщение не теряем
            }
        }

        // ---------- видео поверх окон ----------
        const string PipOn = "(async()=>{const auto=AUTO;if(document.pictureInPictureElement){if(!auto)await document.exitPictureInPicture();return auto?\"on\":\"off\"}"
            + "const v=[...document.querySelectorAll(\"video\")].filter(x=>x.readyState>1&&x.offsetWidth*x.offsetHeight>20000&&(!auto||!x.paused&&!x.ended&&!x.muted)).sort((a,b)=>(a.paused-b.paused)||b.offsetWidth*b.offsetHeight-a.offsetWidth*a.offsetHeight)[0];"
            + "if(!v)return \"none\";v.disablePictureInPicture=false;await v.requestPictureInPicture();return \"on\"})()";

        static async Task<string> Ask(CoreWebView2 c, string code)
        {
            string r = await Within(c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", new JavaScriptSerializer().Serialize(new { expression = code, awaitPromise = true, userGesture = true, returnByValue = true })), 5000);
            Match m = Regex.Match(r, "\"value\":\"?(\\w+)"); return m.Success ? m.Groups[1].Value : "error";
        }

        async void Pip(Tab t, bool auto)
        {
            if (t == null || t.Core == null) { if (!auto) Toast("Открой сайт с видео"); return; }
            string r = "error";
            try { r = await Ask(t.Core, PipOn.Replace("AUTO", auto ? "true" : "false")); } catch { }
            t.Pip = r == "on";
            if (!auto && r == "none") Toast("Не вижу видео на этой странице");
            else if (!auto && r == "error") Toast("Этот сайт не даёт вынести видео в отдельное окно");
            if (auto && t.Pip && t == active && WindowState != FormWindowState.Minimized) ClosePip(t);
        }

        async void ClosePip(Tab t)
        {
            t.Pip = false;
            try { await Ask(t.Core, "(async()=>{if(document.pictureInPictureElement)await document.exitPictureInPicture();return \"off\"})()"); } catch { }
        }

        async Task CheckPips()
        {
            foreach (Tab t in tabs.Concat(docks).Where(x => x.Pip).ToArray())
                try { if (t.Core == null || await Ask(t.Core, "document.pictureInPictureElement?\"on\":\"off\"") != "on") t.Pip = false; } catch (TimeoutException) { } catch { t.Pip = false; }
        }

        // ---------- ограничитель для игр ----------
        bool gaming, activeHeld; int gameSeen, gameFreed;
        static readonly HashSet<string> NotGames = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "explorer", "chrome", "firefox", "msedge", "msedgewebview2", "opera", "browser", "brave", "vivaldi", "vlc", "mpc-hc64", "mpc-be64", "potplayermini64", "obs64", "powerpnt", "applicationframehost", "searchhost", "lockapp", "shellexperiencehost", "startmenuexperiencehost", "textinputhost", "snippingtool", "mstsc", "code", "devenv", "claude", "discord", "telegram", "photos", "kmplayer64", "tenseim" };

        static bool GameInFront(out IntPtr monitor)
        {
            monitor = IntPtr.Zero;
            IntPtr h = Native.GetForegroundWindow(); if (h == IntPtr.Zero) return false;
            uint pid; Native.GetWindowThreadProcessId(h, out pid);
            string name; try { using (Process p = Process.GetProcessById((int)pid)) name = p.ProcessName; } catch { return false; }
            if (NotGames.Contains(name)) return false;
#if !TEST
            if (pid == Process.GetCurrentProcess().Id) return false;
#endif
            monitor = Native.MonitorFromWindow(h, 2);
            int state; if (Native.SHQueryUserNotificationState(out state) == 0 && state == 3) return true; // полноэкранный Direct3D
            if ((Native.GetWindowLong(h, -16) & 0x00C00000) == 0x00C00000) return false; // обычное окно с заголовком
            Native.RECT r; Native.GetWindowRect(h, out r);
            Native.MONITORINFO i = new Native.MONITORINFO(); i.Size = Marshal.SizeOf(i); if (!Native.GetMonitorInfo(monitor, ref i)) return false;
            return r.Left <= i.All.Left && r.Top <= i.All.Top && r.Right >= i.All.Right && r.Bottom >= i.All.Bottom;
        }

        async Task WatchGame()
        {
            IntPtr mon = IntPtr.Zero;
            bool now = Bool(settings, "gameGuard", true) && GameInFront(out mon);
#if TEST
            if (File.Exists(Path.Combine(dir, "game.on"))) { now = true; mon = Native.MonitorFromWindow(Handle, 2); }
#endif
            if (!now && gaming && GuideFront) return; // щёлкнули по гайду поверх игры: игра никуда не делась
            gameSeen = now ? gameSeen + 1 : 0;
            if (!now) { if (gaming) EndGame(); return; }
            if (gameSeen == 2 && !gaming)
            {
                gaming = true; gameFreed = 0;
                Post(new { t = "gaming", on = true });
                DropSpare(); Calm(true);
                foreach (Tab d in docks.ToArray()) if (!d.Audio && !d.Pip && (d != dock || !dockOpen)) CloseDock(d);
            }
            if (!gaming) return;
            foreach (Tab t in tabs.Where(x => Idle(x)).ToArray()) if (await Evict(t)) gameFreed++;
            // Окно браузера закрыто игрой: открытую вкладку тоже усыпляем, если в ней тихо.
            Tab a = active;
            if (gaming && !activeHeld && Drawn(a) && !a.Audio && !a.Pip && !a.Loading && Native.MonitorFromWindow(Handle, 2) == mon && WindowState != FormWindowState.Minimized)
            {
                activeHeld = true; a.View.Visible = false;
                try { await Within(a.Core.TrySuspendAsync(), 3000); } catch { }
            }
        }

        void EndGame()
        {
            if (!gaming) return;
            gaming = false; gameSeen = 0; Calm(false);
            if (activeHeld) { activeHeld = false; if (active != null && active.View != null && WindowState != FormWindowState.Minimized) active.View.Visible = true; }
            Post(new { t = "gaming", on = false });
            if (gameFreed > 0) Toast("Пока шла игра, браузер освободил память. Убрано вкладок: " + gameFreed);
        }

        readonly HashSet<int> calmed = new HashSet<int>();
        void Calm(bool on)
        {
            IEnumerable<int> ids; try { ids = on ? EngineIds() : calmed.ToArray(); } catch { return; }
            foreach (int id in ids)
                try
                {
                    using (Process p = Process.GetProcessById(id))
                    {
                        if (on && p.PriorityClass == ProcessPriorityClass.Normal) { p.PriorityClass = ProcessPriorityClass.BelowNormal; calmed.Add(id); }
                        else if (!on && p.ProcessName == "msedgewebview2" && p.PriorityClass == ProcessPriorityClass.BelowNormal) p.PriorityClass = ProcessPriorityClass.Normal;
                    }
                }
                catch { }
            if (!on) calmed.Clear();
        }

        // ---------- игровой уголок ----------
        bool newsBusy;
        async void SendNews(bool force)
        {
            if (newsBusy) return; newsBusy = true;
            try
            {
                var old = Read<Dictionary<string, object>>("news.json");
                if (old != null) Post(new { t = "news", list = old["list"], at = Num(old, "at", 0) });
                if (!force && old != null && Math.Abs(Now() - Num(old, "at", 0)) < 3 * 3600e3) return;
                string pics = Path.Combine(dir, "wall", "news");
                List<Dictionary<string, object>> list = await Task.Run(() => News.Load(pics));
                if (list.Count == 0) { Post(new { t = "news", list = old == null ? new object[0] : old["list"], at = old == null ? 0 : Num(old, "at", 0), fail = true }); return; }
                var fresh = new { at = Now(), list = list.ToArray() };
                Save("news.json", fresh);
                Post(new { t = "news", list = fresh.list, at = fresh.at });
            }
            catch { Post(new { t = "news", list = new object[0], at = 0, fail = true }); }
            finally { newsBusy = false; }
        }

        // ---------- фоны аниме-тем ----------
        // Картинки принадлежат авторам, поэтому с браузером не поставляются: скачиваются с Wallhaven на этот компьютер по выбору темы.
        static readonly Dictionary<string, string> AnimeSrc = new Dictionary<string, string> {
            { "ghoul", "1qpjxv.jpg" }, { "mage", "j3ym5y.jpg" }, { "blades", "0pdkj9.jpg" }, { "aegis", "39vw93.png" }, { "slime", "xl9763.png" }, { "frost", "x1d7kv.png" },
            { "titan", "lqjljl.jpg" }, { "demon", "x8e89o.jpg" }, { "curse", "m9opdm.jpg" }, { "solo", "l399wq.png" }, { "elf", "gw5ypd.jpg" }, { "ninja", "vq2ep8.jpg" } };
        readonly HashSet<string> animeBusy = new HashSet<string>();
        string AnimeDir { get { return Path.Combine(dir, "wall", "anime"); } }
        // Имя файла содержит номер картинки: когда фон темы меняется, старый файл не подходит и скачивается новый
        static readonly string[] AnimeSame = { "slime", "titan", "demon", "curse", "solo", "elf" }; // в 1.8 номера в имени ещё не было, у этих тем фон прежний
        static string AnimeName(string k) { return k + "-" + Path.GetFileNameWithoutExtension(AnimeSrc[k]); }
        string AnimeFile(string k)
        {
            if (File.Exists(Path.Combine(AnimeDir, AnimeName(k) + ".jpg"))) return AnimeName(k);
            return AnimeSame.Contains(k) && File.Exists(Path.Combine(AnimeDir, k + ".jpg")) ? k : null;
        }
        Dictionary<string, string> AnimePics()
        {
            foreach (string k in AnimeSrc.Keys) if (!AnimeSame.Contains(k) && File.Exists(Path.Combine(AnimeDir, AnimeName(k) + ".jpg"))) foreach (string end in new[] { "", "-s", "-b" }) try { File.Delete(Path.Combine(AnimeDir, k + end + ".jpg")); } catch { } // фоны версии 1.8
            return AnimeSrc.Keys.Where(k => AnimeFile(k) != null).ToDictionary(k => k, k => AnimeFile(k)).Concat(LiveSrc.Keys.Where(k => LiveFile(k) != null).ToDictionary(k => k, k => LiveFile(k))).ToDictionary(x => x.Key, x => x.Value);
        }

        // Темы с видео: ролик тоже принадлежит автору и скачивается со страницы TikTok по выбору темы
        static readonly Dictionary<string, string> LiveSrc = ("unravel 7721854411630300438 gojo 7721337441491143939 sukuna 7722302597960338710 skylove 7719561261054315798 himeno 7700628119924919555 denji 7721424374888189206 kira 7721029599840259350 dabi 7721645126296128790 arima 7713281470768401686 clover 7718550559980014870 genos 7711358447505165590 sekiro 7716663158152203542 kaiju 7710736723839438102 rasengan 7711668072955874582"
            ).Split(' ').Select((x, i) => new { x, i }).GroupBy(p => p.i / 2, p => p.x).ToDictionary(g => g.First(), g => "@rusazbs_1/video/" + g.Last());
        static string LiveName(string k) { return k + "-" + LiveSrc[k].Substring(LiveSrc[k].LastIndexOf('/') + 1); }
        bool LiveHas(string k, string end) { return File.Exists(Path.Combine(AnimeDir, LiveName(k) + end)); }
        string LiveFile(string k) { return LiveHas(k, ".mp4") && LiveHas(k, ".jpg") && LiveHas(k, "-s.jpg") && LiveHas(k, "-b.jpg") ? LiveName(k) : null; }
        async void LivePic(string name, bool hevc)
        {
            if (!animeBusy.Add(name)) return; bool ok = false;
            try { if (!LiveHas(name, ".mp4")) { string to = AnimeDir; await Task.Run(() => News.Clip("https://www.tiktok.com/" + LiveSrc[name], Path.Combine(to, LiveName(name) + ".mp4"), hevc)); } ok = true; }
            catch { }
            animeBusy.Remove(name); if (IsDisposed) return;
            if (ok && LiveFile(name) == null) Post(new { t = "liveReady", name = name, file = LiveName(name) }); else Post(new { t = "animePic", name = name, file = LiveFile(name), ok = ok });
        }
        void LivePoster(string name, string full, string s, string b)
        {
            if (!LiveSrc.ContainsKey(name)) return;
            try
            {
                string[] text = { s, b, full }, end = { "-s", "-b", "" };
                for (int i = 0; i < 3; i++)
                {
                    byte[] x = Convert.FromBase64String(text[i]); if (x.Length < 200 || x.Length > 8 << 20 || x[0] != 0xFF || x[1] != 0xD8) throw new Exception("не картинка");
                    File.WriteAllBytes(Path.Combine(AnimeDir, LiveName(name) + end[i] + ".jpg"), x);
                }
            }
            catch { try { File.Delete(Path.Combine(AnimeDir, LiveName(name) + ".mp4")); } catch { } } // ролик не открылся: в следующий раз скачается заново
            Post(new { t = "animePic", name = name, file = LiveFile(name), ok = LiveFile(name) != null });
        }
        async void AnimePic(string name, bool hevc)
        {
            if (LiveSrc.ContainsKey(name)) { LivePic(name, hevc); return; }
            string src; if (!AnimeSrc.TryGetValue(name, out src) || !animeBusy.Add(name)) return;
            try
            {
                if (AnimeFile(name) == null)
                {
                    string to = AnimeDir, file = AnimeName(name); await Task.Run(() => News.Wall("https://w.wallhaven.cc/full/" + src.Substring(0, 2) + "/wallhaven-" + src, to, file));
                    foreach (string end in new[] { "", "-s", "-b" }) File.Delete(Path.Combine(to, name + end + ".jpg")); // прежний фон этой темы
                }
            }
            catch { }
            animeBusy.Remove(name);
            if (!IsDisposed) Post(new { t = "animePic", name = name, file = AnimeFile(name), ok = AnimeFile(name) != null });
        }
        // ---------- заметки и снимки ----------
        List<Dictionary<string, object>> notes;
        List<Dictionary<string, object>> Notes { get { return notes ?? (notes = Read<List<Dictionary<string, object>>>("notes.json") ?? new List<Dictionary<string, object>>()); } }
        string NotePic(string name) { return Path.Combine(dir, "wall", "notes", name); }
        void SaveNotes() { Save("notes.json", Notes.Select(x => new Dictionary<string, object>(x)).ToArray()); Post(new { t = "notes", list = Notes }); }

        async Task Shot()
        {
            Tab t = active;
            if (!Drawn(t) || t.Core == null) { Toast("Снимок делается с открытого сайта"); return; }
            string name = "shot-" + DateTime.UtcNow.Ticks + ".png", file = Path.Combine(dir, "wall", name);
            using (FileStream f = File.Create(file)) await t.Core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
            Focus(ui);
            Post(new { t = "shot", name = name, url = t.Private ? "" : t.Url, title = t.Private ? "" : t.Title });
        }

        void CleanShots() { try { foreach (string f in Directory.GetFiles(Path.Combine(dir, "wall"), "shot-*.png")) File.Delete(f); } catch { } }

        static byte[] Png(string data)
        {
            byte[] b = Convert.FromBase64String(data.Substring(data.IndexOf(',') + 1));
            if (b.Length < 8 || b[0] != 0x89 || b[1] != 0x50) throw new Exception("это не картинка");
            return b;
        }

        void NoteCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""), nid = Str(m, "note", "");
            var n = Notes.FirstOrDefault(x => Str(x, "id", "") == nid);
            string pic = n == null ? "" : Str(n, "img", "");
            if (act == "list") Post(new { t = "notes", list = Notes });
            else if (act == "shotDone") CleanShots();
            else if (act == "add")
            {
                string id = DateTime.UtcNow.Ticks.ToString(), img = "", data = Str(m, "data", "");
                if (data != "") { img = id + ".png"; Directory.CreateDirectory(Path.GetDirectoryName(NotePic(img))); File.WriteAllBytes(NotePic(img), Png(data)); CleanShots(); }
                Notes.Insert(0, new Dictionary<string, object> { { "id", id }, { "img", img }, { "x", Str(m, "text", "") }, { "u", Str(m, "url", "") }, { "t", Str(m, "title", "") }, { "d", Now() } });
                SaveNotes();
                if (img != "") Toast("Снимок сохранён в заметках");
            }
            else if (act == "copyData") { using (MemoryStream s = new MemoryStream(Png(Str(m, "data", "")))) using (Image i = Image.FromStream(s)) Clipboard.SetImage(i); Toast("Снимок скопирован"); }
            else if (n == null) return;
            else if (act == "text") { n["x"] = Str(m, "text", ""); Save("notes.json", Notes.Select(x => new Dictionary<string, object>(x)).ToArray()); }
            else if (act == "del") { Notes.Remove(n); if (pic != "") try { File.Delete(NotePic(pic)); } catch { } SaveNotes(); }
            else if (act == "copy")
            {
                if (pic != "") using (Image i = Image.FromFile(NotePic(pic))) Clipboard.SetImage(i); else if (Str(n, "x", "") != "") Clipboard.SetText(Str(n, "x", "")); else { Toast("Заметка пустая, копировать нечего"); return; }
                Toast("Скопировано");
            }
            else if (act == "file" && pic != "")
            {
                string to = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), "TenseiM"); Directory.CreateDirectory(to);
                string f = Path.Combine(to, "Снимок " + DateTime.Now.ToString("yyyy-MM-dd HH-mm-ss") + ".png"); File.Copy(NotePic(pic), f, true);
                Process.Start("explorer.exe", "/select,\"" + f + "\"");
            }
        }
    }

    // Раздачи, скидки и новинки из открытых источников. Уходит только обычный запрос страницы, без данных о человеке.
    static class News
    {
        static Dictionary<string, object> D(object o) { return o as Dictionary<string, object>; }
        static object At(object o, params string[] path) { foreach (string k in path) { var d = D(o); if (d == null || !d.TryGetValue(k, out o)) return null; } return o; }
        static string S(object o, params string[] path) { return At(o, path) as string ?? ""; }
        static double N(object o, params string[] path) { object x = At(o, path); try { return x == null || x is string ? 0 : Convert.ToDouble(x); } catch { return 0; } }
        public static IEnumerable<object> L(object o) { var e = o as IEnumerable; return e == null || o is string ? new object[0] : e.Cast<object>(); }

        static byte[] Get(string url, int max)
        {
            Web.Tls();
            HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.UserAgent = "TenseiM"; q.Timeout = 12000; q.ReadWriteTimeout = 12000; q.AutomaticDecompression = DecompressionMethods.GZip; // без Deflate: погода присылает его с заголовком, а Windows такой не читает
            using (WebResponse r = q.GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream())
            {
                byte[] b = new byte[32768]; int n;
                while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > max) throw new Exception("слишком большой ответ"); }
                return m.ToArray();
            }
        }
        static object Json(string url) { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.DeserializeObject(Encoding.UTF8.GetString(Get(url, 6 << 20))); }

        public static object[] Cities(string url)
        {
            return L(At(Json(url), "results")).Select(x => (object)new { n = S(x, "name"), a = string.Join(", ", new[] { S(x, "admin1"), S(x, "country") }.Where(q => q != "" && q != S(x, "name")).Distinct()), la = N(x, "latitude"), lo = N(x, "longitude") }).ToArray();
        }
        // Из большого ответа берём только нужное окошку
        public static object Weather(string url)
        {
            object j = Json(url), c = At(j, "current"); if (D(c) == null || At(c, "temperature_2m") == null) throw new Exception("нет погоды");
            Func<object, string, object[]> col = (o, k) => L(At(o, k)).ToArray(); object h = At(j, "hourly"), d = At(j, "daily");
            return new { at = S(c, "time"), t = N(c, "temperature_2m"), f = N(c, "apparent_temperature"), k = N(c, "weather_code"), day = N(c, "is_day") > 0, w = N(c, "wind_speed_10m"), h = N(c, "relative_humidity_2m"),
                hours = new { at = col(h, "time"), t = col(h, "temperature_2m"), k = col(h, "weather_code"), day = col(h, "is_day") }, days = new { at = col(d, "time"), k = col(d, "weather_code"), hi = col(d, "temperature_2m_max"), lo = col(d, "temperature_2m_min") } };
        }

        static Dictionary<string, object> Item(string kind, string title, string url, string pic, string src)
        { return new Dictionary<string, object> { { "k", kind }, { "t", title }, { "u", url }, { "pic", pic }, { "s", src }, { "p", 0.0 }, { "o", 0.0 }, { "off", 0.0 }, { "c", "" }, { "img", "" } }; }

        public static List<Dictionary<string, object>> Load(string pics)
        {
            string cc = "US"; try { cc = RegionInfo.CurrentRegion.TwoLetterISORegionName; } catch { }
            if (!Regex.IsMatch(cc, "^[A-Z]{2}$")) cc = "US";
            var all = new List<Dictionary<string, object>>();
            try
            {
                foreach (object g in L(At(Json("https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=" + (Lang.Code == "ru" ? "ru" : "en-US") + "&country=" + cc), "data", "Catalog", "searchStore", "elements")))
                {
                    bool now = L(At(g, "promotions", "promotionalOffers")).SelectMany(x => L(At(x, "promotionalOffers"))).Any(x => At(x, "discountSetting") != null && N(x, "discountSetting", "discountPercentage") == 0);
                    if (!now) continue;
                    string slug = L(At(g, "catalogNs", "mappings")).Concat(L(At(g, "offerMappings"))).Select(x => S(x, "pageSlug")).FirstOrDefault(x => Regex.IsMatch(x, "^[a-z0-9-]+$"));
                    string pic = L(At(g, "keyImages")).Where(x => S(x, "type").EndsWith("Wide")).Select(x => S(x, "url")).FirstOrDefault() ?? "";
                    all.Add(Item("free", S(g, "title"), slug == null ? "https://store.epicgames.com/ru/free-games" : "https://store.epicgames.com/ru/p/" + slug, pic == "" ? "" : pic + "?w=460&h=215&resize=1&quality=medium", "Epic Games"));
                }
            }
            catch { }
            try
            {
                foreach (object g in L(Json("https://www.gamerpower.com/api/giveaways?platform=pc&type=game&sort-by=popularity")).Take(14))
                {
                    string url = S(g, "open_giveaway_url"); if (!url.StartsWith("https://www.gamerpower.com/")) continue;
                    Match m = Regex.Match(S(g, "title"), @"^(.*?)\s*(?:\(([^)]*)\))?\s*(?:Giveaway)?$");
                    string title = m.Groups[1].Value.Trim();
                    if (title != "" && !all.Any(x => (string)x["t"] == title) && all.Count < 12) all.Add(Item("free", title, url, S(g, "thumbnail"), m.Groups[2].Value == "" ? "GamerPower" : m.Groups[2].Value));
                }
            }
            catch { }
            try
            {
                object st = Json("https://store.steampowered.com/api/featuredcategories?cc=" + cc.ToLowerInvariant() + "&l=" + (Lang.Code == "uk" ? "ukrainian" : Lang.Code == "en" ? "english" : "russian"));
                foreach (var part in new[] { new[] { "specials", "sale" }, new[] { "new_releases", "new" } })
                    foreach (object g in L(At(st, part[0], "items")).GroupBy(x => N(x, "id")).Select(x => x.First()).Take(12))
                    {
                        double id = N(g, "id"); if (id <= 0 || N(g, "type") != 0) continue;
                        var i = Item(part[1], S(g, "name"), "https://store.steampowered.com/app/" + (long)id + "/", S(g, "header_image"), "Steam");
                        i["p"] = N(g, "final_price") / 100; i["o"] = N(g, "original_price") / 100; i["off"] = N(g, "discount_percent"); i["c"] = S(g, "currency"); all.Add(i);
                    }
            }
            catch { }
            if (all.Count > 0) Pictures(all, pics);
            foreach (var i in all) i.Remove("pic");
            return all;
        }

        // Фон 2560x1440, карточка для настроек и размытая копия для панелей. Основной файл пишем последним: он и значит «готово».
        // Ролик TikTok: адреса файлов лежат в данных страницы и живут недолго, поэтому каждый раз берутся заново. Нужны куки той же загрузки.
        public static void Clip(string page, string to, bool hevc)
        {
            var jar = new CookieContainer(); string html = Encoding.UTF8.GetString(Pull(page, jar, 8 << 20));
            int a = html.IndexOf("id=\"__UNIVERSAL_DATA_FOR_REHYDRATION__\""); if (a < 0) throw new Exception("нет данных ролика"); a = html.IndexOf('>', a) + 1;
            object d = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.DeserializeObject(html.Substring(a, html.IndexOf("</script>", a) - a));
            foreach (string k in new[] { "__DEFAULT_SCOPE__", "webapp.video-detail", "itemInfo", "itemStruct", "video", "bitrateInfo" }) d = ((Dictionary<string, object>)d)[k];
            var all = ((object[])d).Cast<Dictionary<string, object>>().Select(x => new { h265 = Convert.ToString(x["CodecType"]).Contains("265"), play = (Dictionary<string, object>)x["PlayAddr"], rate = Convert.ToInt64(x["Bitrate"]) }).Where(x => hevc || !x.h265).OrderByDescending(x => Convert.ToInt32(x.play["Width"])).ThenByDescending(x => x.rate);
            foreach (var x in all) foreach (object u in (object[])x.play["UrlList"])
            {
                try
                {
                    Uri at = new Uri(Convert.ToString(u)); if (at.Scheme != "https" || !at.Host.EndsWith(".tiktok.com") && !at.Host.EndsWith(".tiktokcdn.com")) continue;
                    byte[] b = Pull(at.AbsoluteUri, jar, 60 << 20); if (b.Length < 100000 || Encoding.ASCII.GetString(b, 4, 4) != "ftyp") continue;
                    Directory.CreateDirectory(Path.GetDirectoryName(to)); File.WriteAllBytes(to + ".tmp", b); File.Delete(to); File.Move(to + ".tmp", to); return;
                }
                catch (WebException) { }
            }
            throw new Exception("ролик не отдался");
        }
        static byte[] Pull(string url, CookieContainer jar, int max)
        {
            Web.Tls();
            HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.CookieContainer = jar; q.Referer = "https://www.tiktok.com/"; q.Timeout = 20000; q.ReadWriteTimeout = 20000; q.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
            q.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
            using (WebResponse r = q.GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream()) { byte[] b = new byte[65536]; int n; while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > max) throw new Exception("слишком большой ответ"); } return m.ToArray(); }
        }

        public static void Wall(string url, string folder, string name)
        {
            Directory.CreateDirectory(folder);
            using (MemoryStream s = new MemoryStream(Get(url, 30 << 20))) using (Image src = Image.FromStream(s))
            {
                if (src.Width < 2560 || src.Height < 1400) throw new Exception("маленькая картинка");
                using (Bitmap full = Cover(src, 2560, 1440))
                {
                    using (Bitmap b = Cover(full, 480, 270)) Jpeg(b, Path.Combine(folder, name + "-s.jpg"), 86);
                    using (Bitmap a = Cover(full, 160, 90)) using (Bitmap t = Cover(a, 32, 18)) using (Bitmap b = Cover(t, 320, 180)) Jpeg(b, Path.Combine(folder, name + "-b.jpg"), 90);
                    string tmp = Path.Combine(folder, name + ".tmp"), to = Path.Combine(folder, name + ".jpg");
                    Jpeg(full, tmp, 90); File.Delete(to); File.Move(tmp, to);
                }
            }
        }
        static Bitmap Cover(Image src, int w, int h)
        {
            Bitmap b = new Bitmap(w, h, System.Drawing.Imaging.PixelFormat.Format24bppRgb);
            using (Graphics g = Graphics.FromImage(b)) using (var at = new System.Drawing.Imaging.ImageAttributes())
            {
                float k = Math.Max((float)w / src.Width, (float)h / src.Height), sw = w / k, sh = h / k;
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                at.SetWrapMode(System.Drawing.Drawing2D.WrapMode.TileFlipXY);
                g.DrawImage(src, new Rectangle(0, 0, w, h), (src.Width - sw) / 2, (src.Height - sh) / 2, sw, sh, GraphicsUnit.Pixel, at);
            }
            return b;
        }
        static void Jpeg(Bitmap b, string file, long q)
        {
            using (var ps = new System.Drawing.Imaging.EncoderParameters(1))
            {
                ps.Param[0] = new System.Drawing.Imaging.EncoderParameter(System.Drawing.Imaging.Encoder.Quality, q);
                b.Save(file, System.Drawing.Imaging.ImageCodecInfo.GetImageEncoders().First(x => x.MimeType == "image/jpeg"), ps);
            }
        }

        // Картинки храним у себя маленькими, чтобы интерфейс не обращался к чужим сайтам.
        static void Pictures(List<Dictionary<string, object>> all, string pics)
        {
            Directory.CreateDirectory(pics);
            Parallel.ForEach(all, new ParallelOptions { MaxDegreeOfParallelism = 4 }, i =>
            {
                try
                {
                    string url = (string)i["pic"]; Uri u;
                    if (!Uri.TryCreate(url, UriKind.Absolute, out u) || u.Scheme != "https" || !Regex.IsMatch(u.Host, @"(^|\.)(steamstatic\.com|gamerpower\.com|epicgames\.com)$")) return;
                    string name = ((uint)url.GetHashCode()).ToString("x") + ".jpg", file = Path.Combine(pics, name);
                    if (!File.Exists(file))
                        using (MemoryStream s = new MemoryStream(Get(url, 3 << 20))) using (Image src = Image.FromStream(s))
                        using (Bitmap b = new Bitmap(300, 140)) using (Graphics g = Graphics.FromImage(b))
                        {
                            float k = Math.Max(300f / src.Width, 140f / src.Height), w = src.Width * k, h = src.Height * k;
                            g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                            g.DrawImage(src, (300 - w) / 2, (140 - h) / 2, w, h);
                            b.Save(file, System.Drawing.Imaging.ImageFormat.Jpeg);
                        }
                    i["img"] = name;
                }
                catch { }
            });
            var keep = new HashSet<string>(all.Select(x => (string)x["img"]));
            foreach (string f in Directory.GetFiles(pics)) if (!keep.Contains(Path.GetFileName(f))) try { File.Delete(f); } catch { }
        }
    }
}
