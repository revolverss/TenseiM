// Закладки со своим оформлением: название, значок, цвет, порядок. Значки сайтов загружаются по кнопке.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace TenseiM
{
    partial class Shell
    {
        static string Cut(string s, int n) { s = (s ?? "").Trim(); return s.Length > n ? s.Substring(0, n) : s; }
        string FavDir { get { return Path.Combine(dir, "fav"); } }

        static IEnumerable<string> L2(Dictionary<string, object> m) { return News.L(m.ContainsKey("list") ? m["list"] : null).OfType<string>(); }

        // история стёрта: остаются только значки сайтов, которые сохранены в закладках
        void WipeFavs()
        {
            var keep = new HashSet<string>(bookmarks.Select(b => Host(Str(b, "u", ""))));
            foreach (string h in favHosts.Where(h => !keep.Contains(h)).ToList()) { favHosts.Remove(h); favHash.Remove(h); }
            foreach (string f in Directory.GetFiles(FavDir, "_*")) if (!keep.Contains(Path.GetFileNameWithoutExtension(f).Substring(1))) try { File.Delete(f); } catch { }
        }

        // Только известные поля, каждое проверено: закладка могла прийти и с другого устройства
        static Dictionary<string, object> TidyMark(Dictionary<string, object> x)
        {
            string u = Str(x, "u", ""); var y = new Dictionary<string, object> { { "u", u }, { "t", Cut(Str(x, "t", u), 300) } };
            string n = Cut(Str(x, "n", ""), 40), l = Cut(Str(x, "l", ""), 8), c = Str(x, "c", ""), p = Str(x, "p", "");
            if (n != "") y["n"] = n;
            if (l != "") y["l"] = l;
            if (Regex.IsMatch(c, "^#[0-9a-fA-F]{6}$")) y["c"] = c;
            if (Regex.IsMatch(p, @"^m-\d+\.png$")) y["p"] = p;
            if (Num(x, "s", 0) == 1) y["s"] = 1;
            return y;
        }

        void SetMarks(Dictionary<string, object> m)
        {
            if (!m.ContainsKey("list")) return;
            var fresh = new List<Dictionary<string, object>>(); var seen = new HashSet<string>();
            foreach (object o in News.L(m["list"]))
            {
                var x = o as Dictionary<string, object>; if (x == null) continue;
                string u = Str(x, "u", ""); if (u == "" || !seen.Add(u)) continue;
                fresh.Add(TidyMark(x));
            }
            bookmarks = fresh; Save("bookmarks.json", bookmarks.ToArray());
            var used = new HashSet<string>(bookmarks.Select(b => Str(b, "p", "")));
            foreach (string f in Directory.GetFiles(FavDir, "m-*.png")) if (!used.Contains(Path.GetFileName(f))) try { File.Delete(f); } catch { }
        }

        void MarkPic(string url)
        {
            var b = bookmarks.FirstOrDefault(x => Str(x, "u", "") == url); if (b == null) return;
            using (OpenFileDialog d = new OpenFileDialog { Filter = "Картинки|*.png;*.jpg;*.jpeg;*.bmp;*.gif;*.ico", Title = "Картинка для плитки" })
            {
                if (d.ShowDialog(this) != DialogResult.OK) return;
                string name = "m-" + DateTime.UtcNow.Ticks + ".png";
                try
                {
                    using (Image src = Image.FromFile(d.FileName))
                    using (Bitmap to = new Bitmap(192, 192, PixelFormat.Format32bppArgb))
                    using (Graphics g = Graphics.FromImage(to))
                    {
                        int s = Math.Min(src.Width, src.Height); g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        g.DrawImage(src, new Rectangle(0, 0, 192, 192), new Rectangle((src.Width - s) / 2, (src.Height - s) / 2, s, s), GraphicsUnit.Pixel);
                        to.Save(Path.Combine(FavDir, name), ImageFormat.Png);
                    }
                }
                catch { Toast("Не получилось открыть картинку"); return; }
                string old = Str(b, "p", ""); b["p"] = name; b.Remove("l"); Save("bookmarks.json", bookmarks.ToArray());
                if (old != "") try { File.Delete(Path.Combine(FavDir, old)); } catch { }
                Post(new { t = "markPic", list = bookmarks });
            }
        }

        // ---------- главный цвет значка: им красится разноцветная плитка ----------
        void Tints(IEnumerable<string> hosts)
        {
            var l = hosts.Where(h => favHosts.Contains(h)).Distinct().Take(200).ToList(); string folder = FavDir; if (l.Count == 0) return;
            Task.Run(() => { var map = new Dictionary<string, string>(); foreach (string h in l) { string c = Tint(Path.Combine(folder, "_" + h + ".png")); if (c != "") map[h] = c; } return map; })
                .ContinueWith(t => { if (!t.IsFaulted && t.Result.Count > 0) Post(new { t = "tints", map = t.Result }); }, TaskScheduler.FromCurrentSynchronizationContext());
        }
        static string Tint(string file)
        {
            try
            {
                using (Bitmap a = new Bitmap(new MemoryStream(File.ReadAllBytes(file)))) using (Bitmap b = new Bitmap(a, 24, 24))
                {
                    double[] w = new double[12], r = new double[12], g = new double[12], u = new double[12]; double seen = 0;
                    for (int y = 0; y < 24; y++) for (int x = 0; x < 24; x++)
                        {
                            Color c = b.GetPixel(x, y); if (c.A < 128) continue; seen++;
                            int hi = Math.Max(c.R, Math.Max(c.G, c.B)), lo = Math.Min(c.R, Math.Min(c.G, c.B)); double s = hi == 0 ? 0 : (hi - lo) / (double)hi; if (s < .3 || hi < 60) continue;
                            int k = (int)(c.GetHue() / 30) % 12; w[k] += s; r[k] += c.R * s; g[k] += c.G * s; u[k] += c.B * s;
                        }
                    int m = Array.IndexOf(w, w.Max()); if (seen == 0) return ""; if (w[m] < seen * .06) return "#5c6675";
                    return "#" + ((int)(r[m] / w[m])).ToString("x2") + ((int)(g[m] / w[m])).ToString("x2") + ((int)(u[m] / w[m])).ToString("x2");
                }
            }
            catch { return ""; }
        }

        // ---------- значки сайтов, которые ещё не открывали ----------
        async Task FavLoad(Dictionary<string, object> m)
        {
            var urls = News.L(m.ContainsKey("urls") ? m["urls"] : null).OfType<string>().Where(u => Regex.IsMatch(Host(u), "^[a-z0-9.-]+$") && !favHosts.Contains(Host(u))).GroupBy(u => Host(u)).Select(g => g.First()).Take(60).ToList();
            int ok = 0; string folder = FavDir; var gate = new SemaphoreSlim(6);
            await Task.WhenAll(urls.Select(async u =>
            {
                await gate.WaitAsync();
                try
                {
                    string h = Host(u); byte[] b = await Task.Run(() => FindFav(u)); if (b == null || favHosts.Contains(h)) return;
                    File.WriteAllBytes(Path.Combine(folder, "_" + h + ".png"), b); favHosts.Add(h); ok++; Post(new { t = "fav", h = h }); Tints(new[] { h });
                }
                catch { }
                finally { gate.Release(); }
            }));
            Post(new { t = "favDone", n = ok, miss = urls.Count - ok });
        }

        static byte[] FindFav(string url)
        {
            Uri at; if (!Uri.TryCreate(url, UriKind.Absolute, out at) || at.Scheme != "https" && at.Scheme != "http") return null;
            Uri home = new Uri(at.GetLeftPart(UriPartial.Authority) + "/"); var list = new List<KeyValuePair<int, string>>();
            try
            {
                string html = Encoding.UTF8.GetString(Fetch(home, 400000, true, out home));
                foreach (Match t in Regex.Matches(html, "<link\\b[^>]*>", RegexOptions.IgnoreCase))
                {
                    string rel = Attr(t.Value, "rel").ToLowerInvariant(), href = WebUtility.HtmlDecode(Attr(t.Value, "href")); if (!rel.Contains("icon") || rel.Contains("mask") || href == "" || href.StartsWith("data:") || href.Split('?')[0].EndsWith(".svg", StringComparison.OrdinalIgnoreCase)) continue;
                    int size; Match z = Regex.Match(Attr(t.Value, "sizes"), @"^(\d+)"); size = z.Success ? int.Parse(z.Groups[1].Value) : rel.Contains("apple") ? 180 : 32;
                    list.Add(new KeyValuePair<int, string>(size > 200 ? 40 : size, href)); // огромные картинки для значка не нужны
                }
            }
            catch (WebException e) { if (e.Status == WebExceptionStatus.Timeout || e.Status == WebExceptionStatus.NameResolutionFailure || e.Status == WebExceptionStatus.ConnectFailure) return null; } // сайт недоступен: не ждём дальше
            catch { }
            foreach (string href in list.OrderByDescending(x => x.Key).Select(x => x.Value).Take(3).Concat(new[] { "/favicon.ico" }))
                try { Uri to, end; if (!Uri.TryCreate(home, href, out to) || to.Scheme != "https" && to.Scheme != "http") continue; byte[] b = Fetch(to, 300000, false, out end); if (Picture(b)) return b; } catch { }
            return null;
        }
        static string Attr(string tag, string name) { Match m = Regex.Match(tag, "\\s" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", RegexOptions.IgnoreCase); return m.Groups[1].Value + m.Groups[2].Value + m.Groups[3].Value; }
        static bool Picture(byte[] b)
        {
            if (b == null || b.Length < 60) return false;
            return b[0] == 0x89 && b[1] == 'P' && b[2] == 'N' || b[0] == 0xFF && b[1] == 0xD8 || b[0] == 'G' && b[1] == 'I' && b[2] == 'F' || b[0] == 0 && b[1] == 0 && b[2] == 1 && b[3] == 0 || b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[8] == 'W' && b[9] == 'E';
        }
        static byte[] Fetch(Uri url, int max, bool part, out Uri end)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TenseiM"; q.Accept = "*/*"; q.Timeout = 7000; q.ReadWriteTimeout = 7000; q.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
            using (WebResponse r = q.GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream())
            {
                end = r.ResponseUri; byte[] b = new byte[16384]; int n;
                while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > max) { if (part) { q.Abort(); break; } return null; } }
                return m.ToArray();
            }
        }
    }
}
