// Гайд поверх игры: маленькое полупрозрачное окно с сайтом, которое вызывается клавишей.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TenseiM
{
    class Guide : Form
    {
        const int Edge = 6;
        [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint key);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
        [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
        [DllImport("gdi32.dll")] static extern IntPtr CreateRoundRectRgn(int a, int b, int c, int d, int e, int f);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);

        public WebView2 View; public bool Through; public string Url = "", Title = "";
        public event Action Moved = delegate { };
        readonly ToolTip tip = new ToolTip(); readonly string glyphs; Color ink = Color.White, accent = Color.SkyBlue; int over = -1; bool sliding;
        double level = .92; float k = 1; bool key;

        // значок, подсказка, что делает
        struct Knob { public string Ic, Say; public Action Do; }
        readonly List<Knob> knobs = new List<Knob>();

        public Guide()
        {
            FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None; TopMost = true; MinimumSize = new Size(260, 180); Text = "TenseiM"; DoubleBuffered = true;
            using (var f = new Font("Segoe Fluent Icons", 10)) glyphs = f.Name == "Segoe Fluent Icons" ? f.Name : "Segoe MDL2 Assets";
            knobs.Add(new Knob { Ic = "\uE72B", Say = "Назад", Do = () => { try { if (View != null && View.CoreWebView2.CanGoBack) View.CoreWebView2.GoBack(); } catch { } } });
            knobs.Add(new Knob { Ic = "\uE72C", Say = "Обновить", Do = () => { try { if (View != null) View.CoreWebView2.Reload(); } catch { } } });
            knobs.Add(new Knob { Ic = "\uE8B0", Say = "Мышь проходит сквозь окно в игру. Вернуть: нажми клавишу гайда два раза", Do = () => SetThrough(true) });
            knobs.Add(new Knob { Ic = "\uE921", Say = "Спрятать. Вернёт клавиша гайда", Do = Hide });
            knobs.Add(new Knob { Ic = "\uE8BB", Say = "Закрыть", Do = Close });
        }

        protected override bool ShowWithoutActivation { get { return true; } } // игра не теряет управление, когда окно появляется
        protected override CreateParams CreateParams { get { CreateParams p = base.CreateParams; p.ExStyle |= 0x80 | 0x8; return p; } }
        int Head { get { return (int)(34 * k); } }

        public void Dress(Color back, Color accentTo) { BackColor = back; accent = accentTo; ink = back.GetBrightness() < .55 ? Color.White : Color.FromArgb(24, 26, 32); Invalidate(); }
        public double Level { get { return level; } set { level = Math.Max(.3, Math.Min(1, value)); Opacity = level; Invalidate(); } }

        public void SetThrough(bool on)
        {
            Through = on; int s = Native.GetWindowLong(Handle, -20); SetWindowLong(Handle, -20, on ? s | 0x20 | 0x80000 : s & ~0x20); Invalidate();
        }
        public void Bring() { SetThrough(false); if (!Visible) Show(); Native.SetWindowPos(Handle, new IntPtr(-1), 0, 0, 0, 0, 0x13); }
        public void Turn() { if (Visible) Hide(); else Bring(); }

        // Клавиша занята, только пока окно существует
        public bool SetKey(string name)
        {
            if (key) { UnregisterHotKey(Handle, 1); key = false; }
            uint mod, vk; switch (name) { case "alt": mod = 1; vk = 0x47; break; case "f8": mod = 0; vk = 0x77; break; case "ins": mod = 0; vk = 0x2D; break; default: mod = 6; vk = 0x47; break; }
            return key = RegisterHotKey(Handle, 1, mod | 0x4000, vk);
        }

        public void Fit() { k = Native.Dpi(Handle) / 96f; Shape(); }
        void Shape()
        {
            if (!IsHandleCreated) return; int e = (int)(Edge * k), r = (int)(18 * k);
            if (View != null) View.Bounds = new Rectangle(e, Head, Math.Max(10, ClientSize.Width - 2 * e), Math.Max(10, ClientSize.Height - Head - e));
            IntPtr g = CreateRoundRectRgn(0, 0, Width + 1, Height + 1, r, r); Region old = Region; Region = Region.FromHrgn(g); DeleteObject(g); if (old != null) old.Dispose(); Invalidate();
        }
        protected override void OnResize(EventArgs e) { base.OnResize(e); Shape(); }

        Rectangle KnobAt(int i) { int w = (int)(30 * k); return new Rectangle(ClientSize.Width - (knobs.Count - i) * w - (int)(4 * k), 0, w, Head); }
        Rectangle Slider { get { int w = (int)(64 * k); return new Rectangle(KnobAt(0).X - w - (int)(10 * k), 0, w, Head); } }
        bool Roomy { get { return ClientSize.Width > 330 * k; } }

        protected override void OnPaint(PaintEventArgs a)
        {
            Graphics g = a.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            using (var f = new Font(glyphs, 10.5f * k, GraphicsUnit.Pixel)) using (var big = new Font(glyphs, 13f * k, GraphicsUnit.Pixel))
                for (int i = 0; i < knobs.Count; i++)
                {
                    Rectangle r = KnobAt(i); if (i == over) using (var b = new SolidBrush(Color.FromArgb(40, ink))) g.FillRectangle(b, r);
                    TextRenderer.DrawText(g, knobs[i].Ic, i < 3 ? big : f, r, i == 2 && Through ? accent : ink, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
                }
            int left = (int)(12 * k), end = KnobAt(0).X;
            if (Roomy)
            {
                Rectangle s = Slider; int y = Head / 2, x = s.X + (int)((level - .3) / .7 * s.Width); end = s.X;
                using (var p = new Pen(Color.FromArgb(70, ink), 3 * k)) g.DrawLine(p, s.X, y, s.Right, y); using (var p = new Pen(accent, 3 * k)) g.DrawLine(p, s.X, y, x, y); using (var b = new SolidBrush(ink)) g.FillEllipse(b, x - 5 * k, y - 5 * k, 10 * k, 10 * k);
            }
            using (var f = new Font("Segoe UI Semibold", 12.5f * k, GraphicsUnit.Pixel)) TextRenderer.DrawText(g, Title == "" ? "TenseiM" : Title, f, new Rectangle(left, 0, Math.Max(0, end - left - (int)(12 * k)), Head), ink, TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine);
        }

        void Slide(int x) { Rectangle s = Slider; Level = .3 + .7 * (x - s.X) / s.Width; }
        protected override void OnMouseDown(MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left) return; int n = Enumerable.Range(0, knobs.Count).Where(i => KnobAt(i).Contains(e.Location)).DefaultIfEmpty(-1).First();
            if (n >= 0) return; Rectangle s = Slider; s.Inflate((int)(8 * k), 0); if (Roomy && s.Contains(e.Location)) { sliding = true; Slide(e.X); }
        }
        protected override void OnMouseUp(MouseEventArgs e)
        {
            if (sliding) { sliding = false; Moved(); return; }
            int n = Enumerable.Range(0, knobs.Count).Where(i => KnobAt(i).Contains(e.Location)).DefaultIfEmpty(-1).First(); if (e.Button == MouseButtons.Left && n >= 0) { over = -1; BeginInvoke(knobs[n].Do); }
        }
        protected override void OnMouseMove(MouseEventArgs e)
        {
            if (sliding) { Slide(e.X); return; }
            int n = Enumerable.Range(0, knobs.Count).Where(i => KnobAt(i).Contains(e.Location)).DefaultIfEmpty(-1).First(); if (n == over) return;
            over = n; tip.SetToolTip(this, n < 0 ? Roomy && Slider.Contains(e.Location) ? "Прозрачность" : "" : knobs[n].Say); Invalidate();
        }
        protected override void OnMouseLeave(EventArgs e) { base.OnMouseLeave(e); if (over >= 0) { over = -1; Invalidate(); } }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x312) { Turn(); return; } // клавиша гайда
            if (m.Msg == 0x2E0) { Native.RECT r = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT)); Native.SetWindowPos(Handle, IntPtr.Zero, r.Left, r.Top, r.Right - r.Left, r.Bottom - r.Top, 0x14); Fit(); return; }
            base.WndProc(ref m);
            if (m.Msg == 0x232) Moved(); // перетащили или растянули
            if (m.Msg != 0x84 || (int)m.Result != 1) return;
            Point p = PointToClient(new Point(unchecked((short)(long)m.LParam), unchecked((short)((long)m.LParam >> 16)))); int e = (int)(Edge * k) + 2;
            bool l = p.X < e, rr = p.X >= ClientSize.Width - e, t = p.Y < e / 2 + 1, b = p.Y >= ClientSize.Height - e; Rectangle s = Slider; s.Inflate((int)(8 * k), 0);
            int hit = t && l ? 13 : t && rr ? 14 : b && l ? 16 : b && rr ? 17 : l ? 10 : rr ? 11 : t ? 12 : b ? 15 : p.Y < Head && p.X < KnobAt(0).X && !(Roomy && s.Contains(p)) ? 2 : 1;
            m.Result = new IntPtr(hit);
        }
        protected override void OnFormClosed(FormClosedEventArgs e) { if (key) UnregisterHotKey(Handle, 1); tip.Dispose(); if (View != null) View.Dispose(); base.OnFormClosed(e); }
    }

    partial class Shell
    {
        Guide guide; Tab guideTab; bool guideBusy;
        bool GuideFront { get { return guide != null && Native.GetForegroundWindow() == guide.Handle; } }

        async void GuideCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", "");
            if (act == "key") { if (guide != null) GuideKey(); return; }
            if (act == "look") { if (guide != null) GuideDress(); return; }
            if (act == "close") { if (guide != null) guide.Close(); return; }
            if (act == "turn" && guide != null) { guide.Turn(); GuidePost(); return; }
            if (act != "open" || guideBusy) return;
            string url = Str(m, "url", ""); double y = 0; Tab from = active;
            if (url == "" && from != null && !from.Internal && !from.Private) { url = from.Url; try { if (from.Core != null && Drawn(from)) double.TryParse(await from.Core.ExecuteScriptAsync("Math.round(scrollY)"), out y); } catch { } }
            Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u) || u.Scheme != "https" && u.Scheme != "http") { Toast(from != null && from.Private ? "Приватную вкладку поверх игры не вынести" : "Сначала открой сайт с гайдом"); return; }
            guideBusy = true;
            try { await GuideOpen(url, y); } catch (Exception ex) { if (guide != null) guide.Close(); Toast("Не удалось открыть гайд: " + ex.Message); } finally { guideBusy = false; }
        }

        async Task GuideOpen(string url, double y)
        {
            if (guide != null && guide.View != null && guide.View.CoreWebView2 != null) { guideTab.Scroll = y; guide.View.CoreWebView2.Navigate(url); guide.Bring(); GuidePost(); return; }
            await WaitVpn();
            Guide g = guide = new Guide(); var d = Read<Dictionary<string, object>>("guide.json") ?? new Dictionary<string, object>();
            Rectangle wa = Screen.FromControl(this).WorkingArea; float k = Native.Dpi(Handle) / 96f; var size = new Size((int)Num(d, "w", 460 * k), (int)Num(d, "h", 340 * k));
            var box = new Rectangle((int)Num(d, "x", wa.Right - size.Width - 24 * k), (int)Num(d, "y", wa.Top + 24 * k), size.Width, size.Height);
            if (!Screen.AllScreens.Any(s => { var i = Rectangle.Intersect(s.WorkingArea, box); return i.Width > 120 && i.Height > 60; })) box.Location = new Point(wa.Right - box.Width - (int)(24 * k), wa.Top + (int)(24 * k));
#if TEST
            box = new Rectangle(-6000, 1400, 460, 340); // проверка не показывает окно на экране
#endif
            g.Bounds = box; GuideDress(); var h = g.Handle; g.Fit(); g.Level = Num(d, "op", .92);
            g.Moved += () => { if (guide == g) Save("guide.json", new { x = g.Left, y = g.Top, w = g.Width, h = g.Height, op = Math.Round(g.Level, 2) }); };
            g.VisibleChanged += delegate { GuidePost(); try { if (g.View != null && g.View.CoreWebView2 != null && !g.Visible) g.View.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Low; else if (g.View != null && g.View.CoreWebView2 != null) g.View.CoreWebView2.MemoryUsageTargetLevel = CoreWebView2MemoryUsageTargetLevel.Normal; } catch { } };
            g.FormClosed += delegate { if (guide == g) { guide = null; if (guideTab != null) guideTab.Closed = true; guideTab = null; GuidePost(); } };
            Tab t = guideTab = new Tab { Id = nextId++, Dock = true, Url = url, Home = url, Scroll = y };
            var v = new WebView2(); g.View = v; g.Controls.Add(v); g.Fit(); v.DefaultBackgroundColor = BackColor;
            await v.EnsureCoreWebView2Async(env, env.CreateCoreWebView2ControllerOptions()); if (guide != g) return;
            CoreWebView2 c = v.CoreWebView2; t.View = v; c.Settings.IsWebMessageEnabled = false; c.Settings.AreHostObjectsAllowed = false; c.Settings.IsPasswordAutosaveEnabled = false; Protect(t, c); MenuWire(t, c);
            c.SourceChanged += (s, a) => { t.Url = c.Source; g.Url = t.Url; }; c.DocumentTitleChanged += (s, a) => { g.Title = c.DocumentTitle; g.Invalidate(new Rectangle(0, 0, g.Width, 60)); };
            c.NavigationCompleted += (s, a) => { if (t.Scroll > 0 && a.IsSuccess) { double to = t.Scroll; t.Scroll = 0; var go = c.ExecuteScriptAsync(ScrollCode(to)); } };
            c.NewWindowRequested += (s, a) => { a.Handled = true; if (a.IsUserInitiated && Regex.IsMatch(a.Uri, "^https?:", RegexOptions.IgnoreCase)) c.Navigate(a.Uri); }; // всё открывается здесь же: искать вкладку в браузере посреди игры неудобно
            c.DownloadStarting += (s, a) => { a.Handled = true; Track(a.DownloadOperation, false); };
            c.WindowCloseRequested += (s, a) => g.BeginInvoke((Action)g.Close);
            v.KeyDown += (s, e) => { if (e.KeyCode == Keys.Escape) { e.Handled = true; g.BeginInvoke((Action)g.Hide); } };
            await WaitShield(); if (guide != g) return; c.Navigate(url); g.Bring(); GuideKey(); GuidePost();
        }
        void GuideKey() { if (!guide.SetKey(Str(settings, "guideKey", "ctrl"))) Toast("Клавиша гайда занята другой программой. Выбери другую в настройках."); }
        void GuideDress() { guide.Dress(BackColor, Hex(Str(settings, "accentNow", "#8cc4f5"))); }
        void GuidePost() { Post(new { t = "guide", on = guide != null, shown = guide != null && guide.Visible }); }
    }
}
