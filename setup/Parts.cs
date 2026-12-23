using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;

using Lang = TenseiM.Lang;
namespace TenseiSetup
{
    class Theme { public string Id, Name, Pic; public Color A, B, Base; public bool Game; public string Json { get { return Game ? "{\"v\":7,\"mode\":\"game\",\"gTheme\":\"" + Id + "\"}" : "{\"v\":7,\"nTheme\":\"" + Id + "\"}"; } } }

    // Цвета тем взяты из ui\look.js. Кисти общие: при смене темы весь установщик перекрашивается плавно.
    static class Look
    {
        static Color C(string s) { return (Color)ColorConverter.ConvertFromString(s); }
        static Theme T(string id, string name, string a, string b, string bg, string pic = null) { return new Theme { Id = id, Name = name, A = C(a), B = C(b), Base = C(bg), Pic = pic ?? id, Game = pic != null }; }
        public static readonly Theme[] All = {
            T("moon", "Полночь", "#8fc2ff", "#2f66c4", "#0a1738"), T("forest", "Олений лес", "#8cc4f5", "#2f78bd", "#0d2031"), T("lake", "Изумрудное озеро", "#a5f0cc", "#1f9a82", "#05282a"), T("sunset", "Сумерки", "#ffb59c", "#a964a8", "#1c173a"),
            T("autumn", "Осенний лес", "#ffc05c", "#e2622a", "#2a100c"), T("lighthouse", "Маяк", "#8fe0d4", "#17849b", "#062233"), T("neon", "Неон-сити", "#ff7ab4", "#9b86ff", "#0e0916", "city"), T("synth", "Синтвейв", "#ff86c4", "#8a78ff", "#0d0819", "synth") };
        public static Theme Now = All[0];
        public static readonly SolidColorBrush A = new SolidColorBrush(All[0].A), Base = new SolidColorBrush(All[0].Base), Panel = new SolidColorBrush(All[0].Base) { Opacity = .88 }, Soft = new SolidColorBrush(All[0].A) { Opacity = .13 }, Edge = new SolidColorBrush(All[0].A) { Opacity = .28 };
        public static readonly Brush Ink = Frozen(Color.FromRgb(246, 249, 255)), Dim = Frozen(Color.FromArgb(205, 226, 234, 248)), Bad = Frozen(Color.FromRgb(255, 190, 170)), None = Frozen(Color.FromArgb(0, 0, 0, 0));
        static readonly GradientStop g1 = new GradientStop(All[0].A, 0), g2 = new GradientStop(Bright(All[0].B), 1), g3 = new GradientStop(All[0].A, 0), g4 = new GradientStop(Half(All[0]), 1);
        public static readonly LinearGradientBrush Grad = new LinearGradientBrush(new GradientStopCollection { g1, g2 }, new Point(0, 0), new Point(1, 1)), Face = new LinearGradientBrush(new GradientStopCollection { g3, g4 }, new Point(0, 0), new Point(1, 1)); // Face светлее: на ней тёмная надпись
        public static event Action Changed;
        public static readonly FontFamily Font = new FontFamily("Segoe UI Variable Display, Segoe UI");
        public static bool Calm = !SystemParameters.ClientAreaAnimation; // в Windows выключены анимации

        static Brush Frozen(Color c) { var b = new SolidColorBrush(c); b.Freeze(); return b; }
        public static void Set(Theme t)
        {
            Now = t; Action<Animatable, DependencyProperty, Color> go = (o, p, c) => o.BeginAnimation(p, new ColorAnimation(c, Time(450)));
            foreach (var b in new[] { A, Soft, Edge }) go(b, SolidColorBrush.ColorProperty, t.A);
            foreach (var b in new[] { Base, Panel }) go(b, SolidColorBrush.ColorProperty, t.Base);
            go(g1, GradientStop.ColorProperty, t.A); go(g2, GradientStop.ColorProperty, Bright(t.B)); go(g3, GradientStop.ColorProperty, t.A); go(g4, GradientStop.ColorProperty, Half(t)); if (Changed != null) Changed();
        }
        static Color Half(Theme t) { return Color.FromRgb((byte)(t.A.R * .68 + t.B.R * .32), (byte)(t.A.G * .68 + t.B.G * .32), (byte)(t.A.B * .68 + t.B.B * .32)); }
        static Color Bright(Color c) { return Color.FromRgb((byte)(c.R + (255 - c.R) * .22), (byte)(c.G + (255 - c.G) * .22), (byte)(c.B + (255 - c.B) * .22)); }
        public static Duration Time(int ms) { return new Duration(TimeSpan.FromMilliseconds(Calm ? 1 : ms)); }
        public static void To(this UIElement e, DependencyProperty p, double to, int ms, int wait = 0, Action end = null) { Go(e, p, to, ms, wait, end); }
        public static void To(this Animatable e, DependencyProperty p, double to, int ms, int wait = 0, Action end = null) { Go(e, p, to, ms, wait, end); }
        static void Go(IAnimatable e, DependencyProperty p, double to, int ms, int wait, Action end)
        {
            var a = new DoubleAnimation(to, Time(ms)) { EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }, BeginTime = TimeSpan.FromMilliseconds(Calm ? 0 : wait) };
            if (end != null) a.Completed += delegate { end(); }; e.BeginAnimation(p, a);
        }
        public static BitmapImage Pic(string name)
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name + ".jpg"))
            { if (s == null) return null; var b = new BitmapImage(); b.BeginInit(); b.CacheOption = BitmapCacheOption.OnLoad; b.StreamSource = s; b.EndInit(); b.Freeze(); return b; }
        }
        public static TextBlock Txt(string s, double size, Brush b = null, bool bold = false) { return new TextBlock { Text = s, FontSize = size, Foreground = b ?? Ink, FontWeight = bold ? FontWeights.SemiBold : FontWeights.Normal, TextWrapping = TextWrapping.Wrap }; }
    }

    // Подложка: скруглённая в обычных темах, со срезанными углами в Game
    class Plate : FrameworkElement
    {
        public static readonly DependencyProperty FillProperty = DependencyProperty.Register("Fill", typeof(Brush), typeof(Plate), new FrameworkPropertyMetadata(null, FrameworkPropertyMetadataOptions.AffectsRender)), LineProperty = DependencyProperty.Register("Line", typeof(Brush), typeof(Plate), new FrameworkPropertyMetadata(null, FrameworkPropertyMetadataOptions.AffectsRender)), WideProperty = DependencyProperty.Register("Wide", typeof(double), typeof(Plate), new FrameworkPropertyMetadata(1.0, FrameworkPropertyMetadataOptions.AffectsRender));
        public Brush Fill { get { return (Brush)GetValue(FillProperty); } set { SetValue(FillProperty, value); } }
        public Brush Line { get { return (Brush)GetValue(LineProperty); } set { SetValue(LineProperty, value); } }
        public double Wide { get { return (double)GetValue(WideProperty); } set { SetValue(WideProperty, value); } }
        public double Round = 12; public BitmapSource Pic;
        public Plate() { Action re = InvalidateVisual; Look.Changed += re; }
        public static Geometry Shape(Rect r, double round, bool cut)
        {
            if (!cut) return new RectangleGeometry(r, Math.Min(round, r.Height / 2), Math.Min(round, r.Height / 2));
            double c = Math.Min(round, r.Height * .34); var g = new StreamGeometry();
            using (var x = g.Open()) { x.BeginFigure(new Point(r.Left + c, r.Top), true, true); x.PolyLineTo(new[] { r.TopRight, new Point(r.Right, r.Bottom - c), new Point(r.Right - c, r.Bottom), r.BottomLeft, new Point(r.Left, r.Top + c) }, true, false); }
            return g;
        }
        protected override void OnRender(DrawingContext d)
        {
            double w = Line == null ? 0 : Wide; if (ActualWidth <= w || ActualHeight <= w) return;
            var g = Shape(new Rect(w / 2, w / 2, ActualWidth - w, ActualHeight - w), Round, Look.Now.Game);
            Brush f = Pic != null ? new ImageBrush(Pic) { Stretch = Stretch.UniformToFill } : Fill;
            d.DrawGeometry(f, w > 0 ? new Pen(Line, w) : null, g);
        }
    }

    // Знак TenseiM: берётся из значка самой программы, поэтому всегда совпадает с ним
    static class Mark
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr LoadImage(IntPtr m, IntPtr id, uint kind, int w, int h, uint how);
        [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr i);
        public static BitmapSource Load()
        {
            IntPtr i = LoadImage(GetModuleHandle(null), new IntPtr(32512), 1, 256, 256, 0); if (i == IntPtr.Zero) return null;
            try { BitmapSource b = Imaging.CreateBitmapSourceFromHIcon(i, Int32Rect.Empty, BitmapSizeOptions.FromEmptyOptions()); b.Freeze(); return b; } finally { DestroyIcon(i); }
        }
    }

    // Кольцо хода установки
    class Ring : FrameworkElement
    {
        static DependencyProperty P(string n, double v) { return DependencyProperty.Register(n, typeof(double), typeof(Ring), new FrameworkPropertyMetadata(v, FrameworkPropertyMetadataOptions.AffectsRender)); }
        public static readonly DependencyProperty FromProperty = P("From", -90), SweepProperty = P("Sweep", 0), TrackProperty = P("Track", 0);
        public double Sweep { get { return (double)GetValue(SweepProperty); } set { SetValue(SweepProperty, value); } }
        public double Thick = 20;
        protected override void OnRender(DrawingContext d)
        {
            double r = (ActualWidth - Thick) / 2, a = (double)GetValue(FromProperty) * Math.PI / 180, s = Sweep, t = (double)GetValue(TrackProperty); var c = new Point(ActualWidth / 2, ActualHeight / 2);
            if (t > .01) { d.PushOpacity(t); d.DrawEllipse(null, new Pen(Look.Soft, Thick), c, r, r); d.Pop(); }
            if (s < .5) return;
            var pen = new Pen(Look.Grad, Thick) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
            if (s >= 359.5) { d.DrawEllipse(null, pen, c, r, r); return; }
            double b = a + s * Math.PI / 180; var g = new StreamGeometry();
            using (var x = g.Open()) { x.BeginFigure(new Point(c.X + r * Math.Cos(a), c.Y + r * Math.Sin(a)), false, false); x.ArcTo(new Point(c.X + r * Math.Cos(b), c.Y + r * Math.Sin(b)), new Size(r, r), 0, s > 180, SweepDirection.Clockwise, true, true); }
            d.DrawGeometry(null, pen, g);
        }
    }

    static class Bare
    {
        static ControlTemplate made;
        // Без системного вида: рисуем сами, но щелчки, Tab, пробел и экранный диктор остаются стандартными
        public static void Strip(ButtonBase b, string name)
        {
            if (made == null)
            {
                var f = new FrameworkElementFactory(typeof(Border)); f.SetValue(Border.BackgroundProperty, Look.None);
                f.AppendChild(new FrameworkElementFactory(typeof(ContentPresenter))); made = new ControlTemplate(typeof(ButtonBase)) { VisualTree = f }; made.Seal();
            }
            b.Template = made; b.Cursor = Cursors.Hand; b.FocusVisualStyle = null; AutomationProperties.SetName(b, name);
        }
        public static bool Keys { get { return InputManager.Current.MostRecentInputDevice is KeyboardDevice; } }
    }

    class Btn : Button
    {
        readonly Plate face, glow; readonly TextBlock label; readonly bool main;
        public Btn(string text, bool main, double w, double h, Action act)
        {
            this.main = main; Width = w; Height = h; Bare.Strip(this, text); RenderTransformOrigin = new Point(.5, .5); var sc = new ScaleTransform(1, 1); RenderTransform = sc;
            face = new Plate { Fill = main ? (Brush)Look.Face : Look.Soft, Line = main ? null : Look.Edge, Round = main ? 16 : 12 }; glow = new Plate { Fill = Brushes.White, Opacity = 0, Round = face.Round };
            label = Look.Txt(text, main ? 16 : 13.5, main ? (Brush)Look.Base : Look.Ink, true); label.HorizontalAlignment = HorizontalAlignment.Center; label.VerticalAlignment = VerticalAlignment.Center;
            var g = new Grid(); g.Children.Add(face); g.Children.Add(glow); g.Children.Add(label); Content = g;
            Click += delegate { act(); };
            MouseEnter += delegate { glow.To(OpacityProperty, main ? .22 : .12, 160); }; MouseLeave += delegate { glow.To(OpacityProperty, 0, 260); };
            PreviewMouseLeftButtonDown += delegate { sc.To(ScaleTransform.ScaleXProperty, .97, 80); sc.To(ScaleTransform.ScaleYProperty, .97, 80); };
            PreviewMouseLeftButtonUp += delegate { sc.To(ScaleTransform.ScaleXProperty, 1, 220); sc.To(ScaleTransform.ScaleYProperty, 1, 220); };
            GotKeyboardFocus += delegate { if (Bare.Keys) { face.Line = Look.Ink; face.Wide = 2; } }; LostKeyboardFocus += delegate { face.Line = main ? null : Look.Edge; face.Wide = 1; };
            IsEnabledChanged += delegate { Opacity = IsEnabled ? 1 : .45; };
        }
        public string Text { get { return label.Text; } set { label.Text = value; AutomationProperties.SetName(this, value); } }
    }

    // Строка с переключателем
    class Switch : ToggleButton
    {
        readonly StackPanel words; public void Note(TextBlock t) { words.Children.Add(t); }
        public Switch(string text, string note, bool on)
        {
            Bare.Strip(this, text); var g = new DockPanel { LastChildFill = true }; var box = new Grid { Width = 44, Height = 24, VerticalAlignment = VerticalAlignment.Center }; DockPanel.SetDock(box, Dock.Right);
            var off = new Plate { Fill = Look.Soft, Line = Look.Edge, Round = 12 }; var full = new Plate { Fill = Look.Grad, Round = 12, Opacity = on ? 1 : 0 }; var move = new TranslateTransform(on ? 20 : 0, 0);
            var knob = new Plate { Fill = Look.Ink, Round = 9, Width = 16, Height = 16, HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(4, 0, 0, 0), RenderTransform = move };
            box.Children.Add(off); box.Children.Add(full); box.Children.Add(knob);
            var t = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 14, 0) }; t.Children.Add(Look.Txt(text, 14)); if (note != null) t.Children.Add(Look.Txt(note, 12, Look.Dim));
            words = t; g.Children.Add(box); g.Children.Add(t); Content = g; IsChecked = on;
            RoutedEventHandler re = delegate { bool v = IsChecked == true; full.To(OpacityProperty, v ? 1 : 0, 180); move.To(TranslateTransform.XProperty, v ? 20 : 0, 220); }; Checked += re; Unchecked += re;
            GotKeyboardFocus += delegate { if (Bare.Keys) { off.Line = Look.Ink; full.Line = Look.Ink; } }; LostKeyboardFocus += delegate { off.Line = Look.Edge; full.Line = null; };
        }
    }

    // Плитка темы с картинкой
    class Tile : RadioButton
    {
        public readonly Theme T;
        public Tile(Theme t, Action pick)
        {
            T = t; Bare.Strip(this, t.Name); GroupName = "theme"; ToolTip = t.Name; Height = 54; Margin = new Thickness(0, 0, 8, 8);
            var p = new Plate { Pic = Look.Pic(t.Pic + "-t"), Round = 10, Line = Look.Edge }; Content = p; IsChecked = t == Look.Now;
            Action re = () => { p.Line = IsChecked == true ? (Brush)Look.Ink : Look.Edge; p.Wide = IsChecked == true ? 2.5 : 1; }; re();
            Checked += delegate { re(); pick(); }; Unchecked += delegate { re(); };
            GotKeyboardFocus += delegate { if (Bare.Keys) { p.Line = Look.A; p.Wide = 2.5; } }; LostKeyboardFocus += delegate { re(); };
            MouseEnter += delegate { p.To(OpacityProperty, .82, 140); }; MouseLeave += delegate { p.To(OpacityProperty, 1, 240); };
        }
    }
}
