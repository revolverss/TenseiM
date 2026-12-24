// Значок в трее и его меню.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;
using System.Windows.Forms;
using Microsoft.Win32;

namespace TenseiM
{
    partial class Shell
    {
        NotifyIcon tray; UserPreferenceChangedEventHandler trayLook;

        void TrayShow()
        {
#if TEST
            if (Environment.GetEnvironmentVariable("TENSEIM_TRAY") == null) return;
#endif
            if (!Bool(settings, "tray", true)) { TrayGone(); return; }
            if (tray != null || IsDisposed) return;
            try
            {
                tray = new NotifyIcon { Text = "TenseiM", ContextMenuStrip = TrayMenu() }; TrayPaint(); tray.Visible = true;
                tray.MouseClick += (s, a) => { if (a.Button == MouseButtons.Left) ComeFront(); };
                trayLook = (s, a) => { if (a.Category == UserPreferenceCategory.General) try { BeginInvoke((Action)TrayPaint); } catch { } }; // сменилась тема Windows
                SystemEvents.UserPreferenceChanged += trayLook;
            }
            catch (Exception) { TrayGone(); } // без значка браузер работает как обычно
        }
        void TrayGone()
        {
            if (trayLook != null) { SystemEvents.UserPreferenceChanged -= trayLook; trayLook = null; }
            if (tray == null) return; NotifyIcon t = tray; tray = null; Icon i = t.Icon; ContextMenuStrip m = t.ContextMenuStrip; t.Visible = false; t.Dispose(); if (i != null) i.Dispose(); if (m != null) m.Dispose();
        }
        void TrayPaint()
        {
            if (tray == null) return; bool light = false;
            try { using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")) light = k != null && 1.Equals(k.GetValue("SystemUsesLightTheme")); } catch { }
            Icon was = tray.Icon; tray.Icon = TrayMark.Make(Math.Max(16, SystemInformation.SmallIconSize.Width), light ? Color.FromArgb(31, 31, 31) : Color.White); if (was != null) was.Dispose();
        }
        void ComeFront() { if (Native.IsIconic(Handle)) Native.ShowWindow(Handle, 9); Native.SetForegroundWindow(Handle); }

        ContextMenuStrip TrayMenu()
        {
            var m = new ContextMenuStrip { ShowImageMargin = false, ShowCheckMargin = false }; m.Items.Add(""); // пустое меню Windows не откроет
            m.Opening += (s, a) => { TrayFill(m); a.Cancel = false; };
            m.HandleCreated += (s, a) => { int round = 2, none = unchecked((int)0xFFFFFFFE); Native.DwmSetWindowAttribute(m.Handle, 33, ref round, 4); Native.DwmSetWindowAttribute(m.Handle, 34, ref none, 4); };
            return m;
        }
        // Меню собирается перед каждым открытием: язык, цвета и VPN могли поменяться
        void TrayFill(ContextMenuStrip m)
        {
            float k = Native.Dpi(m.Handle) / 96f; var look = new TrayLook(Hex(Str(settings, "base", "#120f17")), k); var old = new ToolStripItem[m.Items.Count]; m.Items.CopyTo(old, 0); m.Items.Clear(); foreach (var x in old) x.Dispose();
            m.Renderer = look; m.BackColor = look.Back; m.Padding = new Padding((int)(5 * k), (int)(6 * k), (int)(5 * k), (int)(6 * k));
            bool on = vpnState == "on" || vpnState == "wait";
            TrayItem(m, look, "Открыть TenseiM", true, ComeFront);
            TrayItem(m, look, "Новая вкладка", uiReady, () => { ComeFront(); NewTab("", false, true); });
            TrayItem(m, look, "Приватная вкладка", uiReady, () => { ComeFront(); NewTab("", true, true); });
            TrayLine(m, k);
            if (Bool(settings, "vpnBtn", true)) TrayItem(m, look, on ? "Выключить VPN" : "Включить VPN", uiReady, () => { if (on) VpnOff(); else VpnOn(vpnCc); });
            TrayItem(m, look, "Освободить память", uiReady, async () => await SleepAll());
            TrayItem(m, look, "Настройки", uiReady, () => { ComeFront(); Internal("settings"); });
            TrayLine(m, k);
            TrayItem(m, look, "Выход", true, () => { if (downloads.Any(d => d.Running || d.Paused)) ComeFront(); Close(); }); // вопрос о загрузках должно быть видно
        }
        void TrayItem(ContextMenuStrip m, TrayLook look, string text, bool on, Action go)
        {
            var i = new ToolStripMenuItem(text) { Enabled = on, AutoSize = false, Font = look.Font, ForeColor = look.Ink, TextAlign = ContentAlignment.MiddleLeft, Size = new Size((int)(204 * look.K), (int)(32 * look.K)), Margin = Padding.Empty };
            i.Click += delegate { BeginInvoke(go); }; m.Items.Add(i); // сначала закроется меню
        }
#if TEST
        // Проверка без мыши: снимок меню в файл или нажатие пункта по номеру
        string TrayTest(string shot, int press)
        {
            using (var m = TrayMenu())
            {
                IntPtr h = m.Handle; TrayFill(m); m.PerformLayout(); m.Size = m.GetPreferredSize(Size.Empty);
                if (shot != "") { for (int i = 1; i < 2; i++) m.Items[i].Select(); using (var b = new Bitmap(m.Width, m.Height)) { m.DrawToBitmap(b, new Rectangle(Point.Empty, m.Size)); b.Save(shot); } }
                string s = m.Width + "x" + m.Height + " " + string.Join(" | ", m.Items.Cast<ToolStripItem>().Select(x => x.Text + (x.Enabled ? "" : " (off)")));
                if (press >= 0) m.Items[press].PerformClick(); return s + (tray != null ? " [icon]" : " [no icon]");
            }
        }
#endif
        static void TrayLine(ContextMenuStrip m, float k) { m.Items.Add(new ToolStripSeparator { AutoSize = false, Size = new Size((int)(204 * k), (int)(9 * k)), Margin = Padding.Empty }); }
    }

    // Меню в цвет темы браузера: ровный фон, скруглённая подсветка, тонкая линия
    class TrayLook : ToolStripRenderer
    {
        public readonly Color Back, Ink; readonly Color over, line; public readonly float K; public readonly Font Font;
        public TrayLook(Color b, float k)
        {
            K = k; bool dark = b.R * .299 + b.G * .587 + b.B * .114 < 140; Color to = dark ? Color.White : Color.Black;
            Back = Mix(b, to, dark ? .05 : .0); over = Mix(b, to, dark ? .16 : .09); line = Mix(b, to, .15); Ink = Mix(b, to, .92); Font = new Font("Segoe UI", 13f * k, GraphicsUnit.Pixel);
        }
        static Color Mix(Color a, Color b, double k) { return Color.FromArgb((int)(a.R + (b.R - a.R) * k), (int)(a.G + (b.G - a.G) * k), (int)(a.B + (b.B - a.B) * k)); }
        protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e) { e.Graphics.Clear(Back); }
        protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e) { }
        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
        {
            if (!e.Item.Selected || !e.Item.Enabled) return; Graphics g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; float d = 12 * K, x = 5 * K - e.Item.Bounds.X, w = e.Item.Owner.Width - 5 * K - e.Item.Bounds.X - 1, h = e.Item.Height - 1; // одинаковый отступ с обеих сторон
            using (var p = new GraphicsPath()) using (var b = new SolidBrush(over)) { p.AddArc(x, 0, d, d, 180, 90); p.AddArc(w - d, 0, d, d, 270, 90); p.AddArc(w - d, h - d, d, d, 0, 90); p.AddArc(x, h - d, d, d, 90, 90); p.CloseFigure(); g.FillPath(b, p); }
        }
        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
        {
            var r = new Rectangle((int)(14 * K), 0, e.Item.Width - (int)(18 * K), e.Item.Height);
            TextRenderer.DrawText(e.Graphics, e.Text, Font, r, e.Item.Enabled ? Ink : Mix(Back, Ink, .45), TextFormatFlags.VerticalCenter | TextFormatFlags.Left | TextFormatFlags.NoPadding | TextFormatFlags.EndEllipsis);
        }
        protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e) { using (var p = new Pen(line, Math.Max(1, (int)K))) e.Graphics.DrawLine(p, 10 * K, e.Item.Height / 2, e.Item.Width - 10 * K, e.Item.Height / 2); }
    }
}
