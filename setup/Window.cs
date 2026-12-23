using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Forms = System.Windows.Forms;
using IOPath = System.IO.Path;

using Lang = TenseiM.Lang;
namespace TenseiSetup
{
    class Main : Window
    {
        const double W = 960, H = 600;
        // Буквы логотипа из ui\parts.js: контур, цветная черта, ширина
        static readonly string[][] Letters = { new[] { "M0 3H30M15 14V41", "", "30" }, new[] { "M0 3H27M0 41H27", "M0 22H20", "27" }, new[] { "M0 41V3L28 41V3", "", "28" }, new[] { "M28 3H9.5a9.5 9.5 0 0 0 0 19h9a9.5 9.5 0 0 1 0 19H0", "", "28" }, new[] { "M0 3H27M0 41H27", "M0 22H20", "27" }, new[] { "M0 3V41", "", "0" }, new[] { "M0 41V3L18 24 36 3V41", "", "36" } };

        readonly Grid room = new Grid { Width = W, Height = H, ClipToBounds = true }, scene = new Grid(), foot = new Grid { Height = 150 };
        readonly Image[] pics = new Image[2]; int top;
        readonly Canvas dust = new Canvas { IsHitTestVisible = false };
        readonly Ring ring = new Ring { Width = 164, Height = 164, Opacity = 0 };
        readonly Image mark = new Image { Width = 164, Height = 164, Opacity = 0, Source = Mark.Load(), RenderTransformOrigin = new Point(.5, .5), RenderTransform = new ScaleTransform(.86, .86) };
        readonly Ellipse wave = new Ellipse { Width = 164, Height = 164, StrokeThickness = 3, Opacity = 0 };
        readonly TextBlock pct = Look.Txt("", 38), head = Look.Txt("", 15.5, Look.Dim), warn = Look.Txt("", 13.5, Look.Bad);
        readonly TranslateTransform heroX = new TranslateTransform(), camera = new TranslateTransform(), panelX = new TranslateTransform(40, 0);
        readonly StackPanel hero = new StackPanel { Width = 480, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        readonly Dictionary<string, FrameworkElement> feet = new Dictionary<string, FrameworkElement>();
        bool busy; string root; int target; volatile bool stop;
        public int Code = 2;

        public Main()
        {
            Title = "TenseiM"; WindowStyle = WindowStyle.None; ResizeMode = ResizeMode.CanMinimize; WindowStartupLocation = WindowStartupLocation.CenterScreen; FontFamily = Look.Font; UseLayoutRounding = true; Background = Look.Base;
            Rect wa = SystemParameters.WorkArea; double k = Math.Min(1, Math.Min(wa.Width / W, wa.Height / H)); Width = W * k; Height = H * k;
            for (int i = 0; i < 2; i++) { pics[i] = new Image { Stretch = Stretch.UniformToFill, Opacity = i, RenderTransform = camera, Margin = new Thickness(-14), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center }; scene.Children.Add(pics[i]); }
            top = 1; pics[1].Source = Look.Pic(Look.Now.Pic);
            scene.Children.Add(new Rectangle { Fill = new LinearGradientBrush(new GradientStopCollection { new GradientStop(Color.FromArgb(70, 4, 7, 16), 0), new GradientStop(Color.FromArgb(105, 4, 7, 16), .5), new GradientStop(Color.FromArgb(190, 4, 7, 16), 1) }, 90) });
            scene.Children.Add(dust); room.Children.Add(scene); Dust();

            wave.SetBinding(Shape.StrokeProperty, new System.Windows.Data.Binding { Source = Look.A }); wave.Stroke = Look.A; wave.RenderTransformOrigin = new Point(.5, .5); wave.RenderTransform = new ScaleTransform(1, 1);
            room.Children.Add(new Ellipse { Width = 760, Height = 560, HorizontalAlignment = HorizontalAlignment.Center, IsHitTestVisible = false, RenderTransform = heroX, Fill = new RadialGradientBrush(Color.FromArgb(120, 4, 7, 16), Color.FromArgb(0, 4, 7, 16)) });
            var core = new Grid { Height = 176 }; pct.HorizontalAlignment = HorizontalAlignment.Center; pct.VerticalAlignment = VerticalAlignment.Center; pct.FontWeight = FontWeights.Light; pct.Opacity = 0;
            core.Children.Add(wave); core.Children.Add(ring); RenderOptions.SetBitmapScalingMode(mark, BitmapScalingMode.HighQuality); core.Children.Add(mark); core.Children.Add(pct); hero.Children.Add(core); hero.Children.Add(Wordmark());
            head.TextAlignment = TextAlignment.Center; head.LineHeight = 23; head.Margin = new Thickness(0, 18, 0, 0); head.MinHeight = 46; hero.Children.Add(head);
            foot.Margin = new Thickness(0, 14, 0, 0); hero.Children.Add(foot); hero.RenderTransform = heroX; hero.Margin = new Thickness(0, 26, 0, 0); room.Children.Add(hero);
            warn.TextAlignment = TextAlignment.Center; AutomationProperties.SetLiveSetting(warn, AutomationLiveSetting.Assertive); AutomationProperties.SetLiveSetting(head, AutomationLiveSetting.Polite);

            var bar = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 16, 16, 0) };
            var min = new Btn("–", false, 40, 30, () => WindowState = WindowState.Minimized); AutomationProperties.SetName(min, "Свернуть"); var x = new Btn("×", false, 40, 30, Close) { Margin = new Thickness(8, 0, 0, 0) }; AutomationProperties.SetName(x, "Закрыть"); bar.Children.Add(min); bar.Children.Add(x);
            Build(); room.Children.Add(bar);
            Content = new Viewbox { Child = room, Stretch = Stretch.Uniform };

            MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e) { if (e.ButtonState == MouseButtonState.Pressed) DragMove(); };
            MouseMove += delegate(object s, MouseEventArgs e) { Point p = e.GetPosition(room); camera.To(TranslateTransform.XProperty, (W / 2 - p.X) / 48, 900); camera.To(TranslateTransform.YProperty, (H / 2 - p.Y) / 58, 900); };
            PreviewKeyDown += delegate(object s, KeyEventArgs e) { if (e.Key == Key.Escape) { e.Handled = true; if (!Back()) Close(); } };
            Closing += delegate(object s, System.ComponentModel.CancelEventArgs e) { if (busy) { e.Cancel = true; stop = true; if (Cancellable) head.Text = "Отменяю и возвращаю всё как было…"; } };
            SourceInitialized += delegate { try { int v = 2; DwmSetWindowAttribute(new WindowInteropHelper(this).Handle, 33, ref v, 4); } catch { } };
            Loaded += delegate { Intro(); };
        }
        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr w, int a, ref int v, int n);

        FrameworkElement Wordmark()
        {
            var c = new Canvas { Width = 274, Height = 44, Margin = new Thickness(0, 22, 0, 0), HorizontalAlignment = HorizontalAlignment.Center }; double x = 0; int n = 0;
            AutomationProperties.SetName(c, "TenseiM");
            foreach (var l in Letters)
            {
                foreach (int part in new[] { 0, 1 }) if (l[part] != "")
                    {
                        const double th = 5.4; var p = new System.Windows.Shapes.Path { Data = Geometry.Parse(l[part]), Stroke = part == 0 ? Look.Ink : Look.A, StrokeThickness = th, StrokeStartLineCap = PenLineCap.Flat, StrokeDashArray = new DoubleCollection { 30, 60 }, StrokeDashOffset = 30 };
                        Canvas.SetLeft(p, x); c.Children.Add(p); p.To(Shape.StrokeDashOffsetProperty, 0, 900, 350 + n * 70, () => { p.StrokeDashArray = null; });
                    }
                x += double.Parse(l[2]) + 16; n++;
            }
            return c;
        }

        // Огоньки в воздухе, как на живых обоях браузера
        void Dust()
        {
            if (Look.Calm) return; var r = new Random(7);
            for (int i = 0; i < 26; i++)
            {
                double s = 1.6 + r.NextDouble() * 2.6; var e = new Ellipse { Width = s, Height = s, Fill = i % 3 == 0 ? (Brush)Look.A : Look.Ink, Opacity = 0 }; Canvas.SetLeft(e, r.NextDouble() * W); Canvas.SetTop(e, 40 + r.NextDouble() * (H - 40)); dust.Children.Add(e);
                var at = TimeSpan.FromSeconds(-r.NextDouble() * 9); var m = new TranslateTransform(); e.RenderTransform = m; var sine = new SineEase { EasingMode = EasingMode.EaseInOut };
                e.BeginAnimation(OpacityProperty, new DoubleAnimation(.05, .35 + r.NextDouble() * .5, TimeSpan.FromSeconds(1.8 + r.NextDouble() * 3)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever, BeginTime = at, EasingFunction = sine });
                m.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(14, -30 - r.NextDouble() * 40, TimeSpan.FromSeconds(7 + r.NextDouble() * 8)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever, BeginTime = at, EasingFunction = sine });
                m.BeginAnimation(TranslateTransform.XProperty, new DoubleAnimation(-12, 12, TimeSpan.FromSeconds(4 + r.NextDouble() * 5)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever, BeginTime = at, EasingFunction = sine });
            }
        }

        // В покое виден знак, во время работы на его месте кольцо с процентами
        void Sign(bool on, int wait = 0)
        {
            mark.To(OpacityProperty, on ? 1 : 0, on ? 600 : 220, wait); foreach (var p in new[] { ScaleTransform.ScaleXProperty, ScaleTransform.ScaleYProperty }) ((ScaleTransform)mark.RenderTransform).To(p, on ? 1 : .86, on ? 900 : 260, wait);
            ring.To(OpacityProperty, on ? 0 : 1, 260);
        }
        void Intro() { Sign(true, 150); }
        void Paint(Theme t)
        {
            if (t == Look.Now) return; Look.Set(t); BitmapImage p = Look.Pic(t.Pic); if (p == null) return;
            top = 1 - top; pics[top].Source = p; Panel.SetZIndex(pics[top], 0); pics[top].To(OpacityProperty, 1, 450); pics[1 - top].To(OpacityProperty, 0, 450);
        }

        StackPanel Foot(string id, params UIElement[] kids) { var s = new StackPanel { Opacity = 0, Visibility = Visibility.Collapsed }; foreach (FrameworkElement k in kids) { k.HorizontalAlignment = HorizontalAlignment.Center; s.Children.Add(k); } feet[id] = s; foot.Children.Add(s); return s; }
        void Feet(string id)
        {
            foreach (var f in feet) { bool on = f.Key == id; var e = f.Value; if (on) { e.Visibility = Visibility.Visible; e.To(OpacityProperty, 1, 300, 60); } else { e.BeginAnimation(OpacityProperty, null); e.Opacity = 0; e.Visibility = Visibility.Collapsed; } }
        }
        static Btn Gap(Btn b, double t = 12) { b.Margin = new Thickness(0, t, 0, 0); return b; }

        // Кольцо догоняет настоящий ход работы, поэтому движется ровно даже при рывках диска
        async Task<Exception> Work(Action<Action<int>> job)
        {
            busy = true; stop = false; target = 0; double shown = 0; pct.Text = "0%"; pct.To(OpacityProperty, 1, 250); Sign(false); ring.To(Ring.SweepProperty, 0, 260); ring.To(Ring.TrackProperty, 1, 260); await Task.Delay(Look.Calm ? 1 : 280);
            ring.BeginAnimation(Ring.SweepProperty, null); ring.Sweep = 0;
            Exception bad = null; Task t = Task.Run(() => { try { job(v => target = v); } catch (Exception e) { bad = e; } });
            var clock = Stopwatch.StartNew(); double last = 0; bool locked = false;
            while (!t.IsCompleted || bad == null && shown < 99.6)
            {
                if (!locked && !Cancellable) { locked = true; Feet(""); }
                await Task.Delay(15); double now = clock.Elapsed.TotalSeconds, dt = now - last; last = now;
                shown = Look.Calm ? target : Math.Min(target, shown + Math.Min((target - shown) * 7 * dt + .02, 75 * dt)); ring.Sweep = shown * 3.6; pct.Text = Math.Round(shown) + "%";
            }
            busy = false; if (bad == null) { ring.Sweep = 360; pct.Text = "100%"; }
            return bad;
        }
        void Burst()
        {
            pct.To(OpacityProperty, 0, 300); if (Look.Calm) return; var s = (ScaleTransform)wave.RenderTransform;
            wave.BeginAnimation(OpacityProperty, new DoubleAnimation(.9, 0, Look.Time(1100))); foreach (var p in new[] { ScaleTransform.ScaleXProperty, ScaleTransform.ScaleYProperty }) s.BeginAnimation(p, new DoubleAnimation(1, 3.4, Look.Time(1100)) { EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut } });
        }
        void Rest() { pct.To(OpacityProperty, 0, 200); Sign(true, 120); }
        void Warn(string s) { warn.Text = s; warn.Visibility = s == "" ? Visibility.Collapsed : Visibility.Visible; }
        static string Why(Exception e) { return e is Halt ? e.Message : e is UnauthorizedAccessException ? "Windows не дал записать файлы в эту папку. Выбери другую или закрой программы, которые её используют." : e is IOException ? "Не получилось записать файлы: " + e.Message : e.Message; }
        static void Open(string what, string dir = null) { try { var i = new ProcessStartInfo(what) { UseShellExecute = true }; if (dir != null) i.WorkingDirectory = dir; Process.Start(i); } catch (Exception e) { MessageBox.Show(e.Message, "TenseiM"); } }

#if GONE
        bool Cancellable { get { return false; } }
        Switch data; bool finished;
        void Build()
        {
            root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'); foreach (string a in Environment.GetCommandLineArgs()) if (a.StartsWith("--dir=")) root = a.Substring(6).TrimEnd('\\');
            head.Text = "Удалить TenseiM с этого компьютера?";
            data = new Switch("Стереть и личные данные", "Закладки, история, входы на сайты, настройки", false) { Width = 380, Height = 46 };
            var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 16, 0, 0) }; var no = new Btn("Оставить", true, 184, 46, Close); var yes = new Btn("Удалить", false, 184, 46, Go) { Margin = new Thickness(12, 0, 0, 0) }; row.Children.Add(no); row.Children.Add(yes);
            Foot("ask", data, warn, row); Foot("work"); Foot("end", new Btn("Закрыть", true, 220, 50, Close)); Warn(""); Feet("ask");
        }
        bool Back() { return false; }
        async void Go()
        {
            if (busy) return; if (Engine.Running(root)) { Warn("Браузер сейчас открыт. Закрой его и нажми ещё раз."); return; }
            bool all = data.IsChecked == true;
#if !TEST
            if (all && MessageBox.Show(this, "Закладки, история, сохранённые входы и настройки будут стёрты. Вернуть их не получится.\n\nСтереть?", "TenseiM", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes) return;
#endif
            Warn(""); Feet("work"); head.Text = "Удаляю файлы…"; Exception e = await Work(s => Engine.Uninstall(root, all, s));
            if (e != null) { Rest(); head.Text = "Удалить получилось не всё"; Warn(Why(e)); Feet("ask"); return; }
            finished = true; Code = 0; Burst(); ring.To(Ring.SweepProperty, 0, 900, 200); ring.To(Ring.TrackProperty, 0, 900, 200);
            head.Text = "TenseiM удалён." + (all || !Directory.Exists(IOPath.Combine(root, "profile")) ? "" : " Закладки и настройки остались в папке " + root); Feet("end");
        }
        protected override void OnClosed(EventArgs e) { base.OnClosed(e); if (finished) Engine.Vanish(root); }
#else
        bool Cancellable { get { return target < 97; } }
        Grid panel; TextBox folder; Switch desk, menu; StackPanel themes; TextBlock themeName, slip; Btn go, side, seek; string was, from; bool tuned; Switch carry; TextBlock carryNote; Grid carryRow;
        void Build()
        {
            was = Engine.Installed(); root = was ?? Engine.Usual;
            go = new Btn("Установить", true, 260, 54, () => Go(false)); side = Gap(new Btn("Настроить", false, 160, 38, Tune));
            Foot("start", go, side, warn); warn.Margin = new Thickness(0, 10, 0, 0); Foot("tune"); Foot("work", Gap(new Btn("Отменить", false, 140, 38, Close), 6));
            Foot("end", new Btn("Запустить", true, 260, 54, () => { Open(IOPath.Combine(root, "TenseiM.exe"), root); Close(); }), Gap(new Btn("Закрыть", false, 160, 38, Close)));
            Foot("engine", new Btn("Открыть сайт Microsoft", true, 280, 54, () => Open("https://developer.microsoft.com/microsoft-edge/webview2/#download")), Gap(new Btn("Закрыть", false, 160, 38, Close)));
            MakePanel(); Greet(); Feet("start");
        }
        void Greet()
        {
            Warn(""); Version v = was == null ? null : Engine.VersionIn(was); string mine = Engine.Short(Engine.Mine);
            if (v == null) { head.Text = From != null ? "Нашёл твой прежний TenseiM. Закладки, история\nи входы на сайты перейдут в новый." : "Браузер, который перерождается под тебя.\nВерсия " + mine; go.Text = "Установить"; }
            else if (v > Engine.Mine) { head.Text = "У тебя уже стоит версия " + Engine.Short(v) + ", она новее этой.\nУстанавливать ничего не нужно."; go.Text = "Запустить"; side.Visibility = Visibility.Collapsed; }
            else { head.Text = (v == Engine.Mine ? "Версия " + mine + " уже установлена, можно поставить её заново." : "Обновлю версию " + Engine.Short(v) + " до " + mine + ".") + "\nЗакладки и настройки останутся."; go.Text = v == Engine.Mine ? "Переустановить" : "Обновить"; }
        }
        string From { get { return from != null && carry.IsChecked == true ? from : null; } }
        // Прежние данные: сами включаем перенос, только если в выбранной папке ещё пусто
        void Source(string dir, bool chosen)
        {
            from = dir; carryNote.Text = dir ?? ""; carryNote.ToolTip = dir; carry.Visibility = dir == null ? Visibility.Collapsed : Visibility.Visible; seek.Visibility = dir == null ? Visibility.Visible : Visibility.Collapsed;
            carry.IsChecked = dir != null && (chosen || Engine.Blank(folder.Text)); Fade();
        }
        void Fade() { bool on = From == null; themes.IsEnabled = on; themes.Opacity = on ? 1 : .4; }
        void Seek()
        {
            using (var d = new Forms.FolderBrowserDialog { Description = "Папка, где лежит прежний TenseiM", ShowNewFolderButton = false })
            {
                var o = new Forms.NativeWindow(); o.AssignHandle(new WindowInteropHelper(this).Handle);
                try { if (d.ShowDialog(o) != Forms.DialogResult.OK) return; } finally { o.ReleaseHandle(); }
                string p = Engine.Pick(d.SelectedPath); if (p == null || string.Equals(p, folder.Text.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase)) slip.Text = "Здесь нет данных прежнего TenseiM."; else { slip.Text = ""; Source(p, true); }
            }
        }
        void MakePanel()
        {
            panel = new Grid { Width = 428, Height = 520, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(0, 0, 32, 18), Opacity = 0, Visibility = Visibility.Collapsed, RenderTransform = panelX };
            panel.Children.Add(new Plate { Fill = Look.Panel, Line = Look.Edge, Round = 22 }); var s = new StackPanel { Margin = new Thickness(26, 22, 26, 22) }; panel.Children.Add(s);
            themes = new StackPanel(); var cap = new DockPanel(); themeName = Look.Txt(Look.Now.Name, 13, Look.A); DockPanel.SetDock(themeName, Dock.Right); themeName.VerticalAlignment = VerticalAlignment.Bottom; cap.Children.Add(themeName); cap.Children.Add(Look.Txt("С какой темой начать", 16, null, true)); themes.Children.Add(cap);
            var grid = new System.Windows.Controls.Primitives.UniformGrid { Columns = 4, Margin = new Thickness(0, 12, -8, 0) }; foreach (Theme t in Look.All) { Theme x = t; grid.Children.Add(new Tile(x, () => { Paint(x); themeName.Text = x.Name + (x.Game ? " · Game" : ""); })); } themes.Children.Add(grid);
            themes.Children.Add(Look.Txt("Потом её можно сменить в настройках браузера.", 12, Look.Dim)); s.Children.Add(themes);
            var fl = Look.Txt("Папка", 16, null, true); fl.Margin = new Thickness(0, 18, 0, 10); s.Children.Add(fl);
            var row = new DockPanel { Height = 40 }; var br = new Btn("Обзор", false, 84, 40, Browse) { Margin = new Thickness(8, 0, 0, 0) }; DockPanel.SetDock(br, Dock.Right); row.Children.Add(br);
            var box = new Grid(); var bg = new Plate { Fill = Look.Soft, Line = Look.Edge, Round = 12 }; folder = new TextBox { Text = root, Background = Look.None, BorderThickness = new Thickness(0), Foreground = Look.Ink, CaretBrush = Look.Ink, FontSize = 13, Padding = new Thickness(10, 0, 10, 0), VerticalContentAlignment = VerticalAlignment.Center, FocusVisualStyle = null }; AutomationProperties.SetName(folder, "Папка для установки");
            folder.GotKeyboardFocus += delegate { bg.Line = Look.A; }; folder.LostKeyboardFocus += delegate { bg.Line = Look.Edge; }; folder.TextChanged += delegate { slip.Text = ""; Source(Engine.Before(folder.Text), false); }; box.Children.Add(bg); box.Children.Add(folder); row.Children.Add(box); s.Children.Add(row);
            slip = Look.Txt("", 12, Look.Bad); slip.Margin = new Thickness(0, 5, 0, 0); slip.MinHeight = 17; AutomationProperties.SetLiveSetting(slip, AutomationLiveSetting.Assertive); s.Children.Add(slip);
            desk = new Switch("Ярлык на рабочем столе", null, was == null || Engine.HasDesk) { Height = 34 }; menu = new Switch("Ярлык в меню «Пуск»", null, was == null || Engine.HasMenu) { Height = 34 }; s.Children.Add(desk); s.Children.Add(menu);
            carry = new Switch("Перенести прежние закладки и входы", null, false) { Height = 42 }; carryNote = Look.Txt("", 11.5, Look.Dim); carryNote.TextWrapping = TextWrapping.NoWrap; carryNote.TextTrimming = TextTrimming.CharacterEllipsis; carry.Note(carryNote);
            RoutedEventHandler flip = delegate { Fade(); }; carry.Checked += flip; carry.Unchecked += flip;
            seek = new Btn("Перенести данные из прежнего TenseiM", false, 376, 34, Seek) { Margin = new Thickness(0, 6, 0, 0) }; carryRow = new Grid(); carryRow.Children.Add(carry); carryRow.Children.Add(seek); s.Children.Add(carryRow); Source(Engine.Before(root), false);
            var foot2 = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(26, 0, 26, 22) };
            foot2.Children.Add(new Btn("Назад", false, 104, 44, () => Back())); foot2.Children.Add(new Btn(was == null ? "Установить" : "Продолжить", true, 168, 44, () => Go(true)) { Margin = new Thickness(10, 0, 0, 0) }); panel.Children.Add(foot2); room.Children.Add(panel);
            if (Engine.HasProfile(root)) { themes.Visibility = Visibility.Collapsed; panel.Height = 346; panel.VerticalAlignment = VerticalAlignment.Center; }
        }
        void Tune()
        {
            tuned = true; Feet("tune"); head.Text = was == null ? "Настрой всё до первого запуска." : "Закладки и настройки останутся."; heroX.To(TranslateTransform.XProperty, -230, 520);
            panel.Visibility = Visibility.Visible; panel.To(OpacityProperty, 1, 320, 120); panelX.To(TranslateTransform.XProperty, 0, 520, 60);
        }
        void Fold() { if (!tuned) return; tuned = false; heroX.To(TranslateTransform.XProperty, 0, 520); panel.To(OpacityProperty, 0, 200, 0, () => { if (!tuned) panel.Visibility = Visibility.Collapsed; }); panelX.To(TranslateTransform.XProperty, 40, 320); }
        bool Back() { if (!tuned) return false; Fold(); Greet(); Feet("start"); return true; }
        void Browse()
        {
            using (var d = new Forms.FolderBrowserDialog { Description = "Где будет жить TenseiM", SelectedPath = Directory.Exists(folder.Text) ? folder.Text : "" })
            {
                var o = new Forms.NativeWindow(); o.AssignHandle(new WindowInteropHelper(this).Handle);
                try { if (d.ShowDialog(o) == Forms.DialogResult.OK) { string p = d.SelectedPath; bool own = File.Exists(IOPath.Combine(p, "TenseiM.exe")); try { if (!own && Directory.EnumerateFileSystemEntries(p).Any()) p = IOPath.Combine(p, "TenseiM"); } catch { } folder.Text = p; } } finally { o.ReleaseHandle(); }
            }
        }
        async void Go(bool panelOn)
        {
            if (busy) return; Action<string> say = m => { if (panelOn) slip.Text = m; else Warn(m); };
            if (go.Text == "Запустить") { Open(IOPath.Combine(was, "TenseiM.exe"), was); Close(); return; }
            string to; try { to = Engine.Folder(folder.Text); } catch (Halt e) { say(e.Message); if (!panelOn) { Tune(); slip.Text = e.Message; } return; }
            Version there = Engine.VersionIn(to); if (there != null && there > Engine.Mine) { say("В этой папке уже стоит версия новее."); return; }
            if (Engine.Running(to)) { say("Браузер сейчас открыт. Закрой его и нажми ещё раз."); return; }
            string src = From; if (src != null && string.Equals(src, to, StringComparison.OrdinalIgnoreCase)) src = null;
            if (src != null && Engine.Running(src)) { say("Прежний TenseiM сейчас открыт. Закрой его и нажми ещё раз."); return; }
            root = to; if (!string.Equals(folder.Text, to)) folder.Text = to; Fold(); Warn(""); Feet("work"); head.Text = "Собираю твой мир…"; bool d = desk.IsChecked == true, m2 = menu.IsChecked == true; string theme = Look.Now.Json;
            Exception bad = await Work(s => Engine.Install(to, d, m2, theme, src, s, () => stop));
            if (bad != null) { Rest(); if (bad is OperationCanceledException) { Greet(); head.Text = "Установка отменена, всё осталось как было."; } else { head.Text = "Установка не удалась, изменения отменены."; Warn(Why(bad)); } Feet("start"); return; }
            Code = 0; was = to; Burst(); Sign(true, 200);
            if (Engine.HasRuntime()) { head.Text = src == null ? "Готово. Твоя новая жизнь начинается здесь." : "Готово. Закладки, история и входы уже на месте."; Feet("end"); }
            else { head.Text = "TenseiM установлен, но в Windows нет движка WebView2.\nСкачай «Evergreen Bootstrapper» с сайта Microsoft и запусти браузер."; Feet("engine"); }
        }
#endif

#if TEST
        // Снимок окна без показа на экране
        public void Shot(string file) { UpdateLayout(); var b = new RenderTargetBitmap((int)W, (int)H, 96, 96, PixelFormats.Pbgra32); b.Render(room); var p = new PngBitmapEncoder(); p.Frames.Add(BitmapFrame.Create(b)); using (var f = File.Create(file)) p.Save(f); }
        static IEnumerable<Btn> Find(DependencyObject o) { for (int i = 0; i < VisualTreeHelper.GetChildrenCount(o); i++) { var c = VisualTreeHelper.GetChild(o, i); if (c is Btn) yield return (Btn)c; foreach (Btn b in Find(c)) yield return b; } }
        static IEnumerable<Tile> Tiles(DependencyObject o) { for (int i = 0; i < VisualTreeHelper.GetChildrenCount(o); i++) { var c = VisualTreeHelper.GetChild(o, i); if (c is Tile) yield return (Tile)c; foreach (Tile b in Tiles(c)) yield return b; } }
        void Press(string t) { Btn b = Find(room).FirstOrDefault(x => x.Text == t && x.IsVisible); if (b == null) throw new Exception("нет кнопки " + t); b.RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Primitives.ButtonBase.ClickEvent)); }
        public async void Script(string cmds)
        {
            try
            {
                await Task.Delay(400);
                foreach (string c in cmds.Split(';'))
                {
                    int i = c.IndexOf(':'); string k = c.Substring(0, i), v = c.Substring(i + 1);
                    if (k == "wait") await Task.Delay(int.Parse(v)); else if (k == "shot") Shot(v); else if (k == "press") Press(v); else if (k == "say") Console.WriteLine(v + ": " + head.Text.Replace("\n", " ") + " | " + warn.Text);
#if !GONE
                    else if (k == "theme") Tiles(room).First(t => t.T.Id == v).IsChecked = true; else if (k == "dir") folder.Text = v; else if (k == "carry") Console.WriteLine("перенос: " + (From ?? "нет")); else if (k == "slip") Console.WriteLine("под папкой: " + slip.Text);
#else
                    else if (k == "data") data.IsChecked = true;
#endif
                }
            }
            catch (Exception e) { Console.WriteLine("СБОЙ " + e); }
            busy = false; Close();
        }
#endif
    }

    static class Program
    {
        static string Arg(string[] a, string n) { string x = a.FirstOrDefault(v => v.StartsWith(n)); return x == null ? null : x.Substring(n.Length); }
        [STAThread] static int Main(string[] args)
        {
            try
            {
                Lang.Set(Arg(args, "--lang=") ?? Lang.Guess()); Environment.CurrentDirectory = IOPath.GetTempPath(); bool one; using (var m = new Mutex(true, "TenseiM-Setup", out one))
                {
                    if (!one) { if (!args.Contains("--silent")) MessageBox.Show("Окно установки TenseiM уже открыто.", "TenseiM"); return 1; }
                    string dir = Arg(args, "--dir=");
                    if (args.Contains("--silent"))
                    {
#if GONE
                        string r = (dir ?? AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\'); if (Engine.Running(r)) return 5; Engine.Uninstall(r, false, delegate { }); Engine.Vanish(r);
#else
                        string r = Engine.Folder(dir ?? Engine.Installed() ?? Engine.Usual); Version v = Engine.VersionIn(r); if (v != null && v > Engine.Mine) return 6; if (Engine.Running(r)) return 5; Engine.Install(r, true, true, null, Arg(args, "--from="), delegate { }, () => false);
#endif
                        return 0;
                    }
                    var w = new Main();
#if TEST
                    string s = Arg(args, "--script="); if (s != null) { w.WindowStartupLocation = WindowStartupLocation.Manual; w.Left = -6000; w.Top = 0; w.ShowInTaskbar = false; w.ShowActivated = false; w.Loaded += delegate { w.Script(s); }; }
#endif
                    w.ShowDialog(); return w.Code;
                }
            }
            catch (Exception e) { if (args.Contains("--silent")) { Console.Error.WriteLine(e.Message); return 1; } MessageBox.Show(e.Message, "TenseiM", MessageBoxButton.OK, MessageBoxImage.Error); return 1; }
        }
    }
}
