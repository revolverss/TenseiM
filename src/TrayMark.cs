// Знак TenseiM в один цвет для трея: те же три лепестка, что и на ярлыке, с просветами вместо переливов.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

namespace TenseiM
{
    static class TrayMark
    {
        static GraphicsPath Petal(int turn)
        {
            var p = new GraphicsPath(); var arc = new RectangleF(50, 50, 540, 540); // лепесток ui\brand\tenseim.svg, середина знака 320:320
            p.AddArc(arc, 265.75f, 118.75f); p.AddBezier(566, 432, 552, 336, 474, 282, 392, 270); p.AddBezier(392, 270, 306, 258, 224, 214, 190, 84); p.CloseFigure();
            using (var m = new Matrix()) { m.RotateAt(turn, new PointF(320, 320)); p.Transform(m); } return p;
        }

        public static Bitmap Draw(int size, Color c)
        {
            int big = size * 8; var small = new Bitmap(size, size, PixelFormat.Format32bppArgb);
            using (var b = new Bitmap(big, big, PixelFormat.Format32bppArgb))
            {
                using (Graphics all = Graphics.FromImage(b)) using (var layer = new Bitmap(big, big, PixelFormat.Format32bppArgb)) using (Graphics g = Graphics.FromImage(layer))
                using (var brush = new SolidBrush(c)) using (var none = new SolidBrush(Color.FromArgb(0, c))) using (var gap = new Pen(Color.FromArgb(0, c), Math.Max(30f, 640f / size * 1.15f)) { LineJoin = LineJoin.Round })
                {
                    float k = big / 552f; g.ScaleTransform(k, k); g.TranslateTransform(-44, -44); g.CompositingMode = CompositingMode.SourceCopy;
                    foreach (int turn in new[] { 0, 120, 240 }) // каждый лепесток уходит под следующий, просветы одинаковые
                        using (var p = Petal(turn)) using (var over = Petal(turn + 120)) { g.Clear(Color.FromArgb(0, c)); g.FillPath(brush, p); g.DrawPath(gap, over); g.FillPath(none, over); all.DrawImageUnscaled(layer, 0, 0); }
                }
                using (Graphics g = Graphics.FromImage(small)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(b, new Rectangle(0, 0, size, size)); }
            }
            return small;
        }

        [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
        public static Icon Make(int size, Color c)
        {
            using (Bitmap b = Draw(size, c)) { IntPtr h = b.GetHicon(); try { using (Icon i = Icon.FromHandle(h)) return (Icon)i.Clone(); } finally { DestroyIcon(h); } }
        }
    }
}
