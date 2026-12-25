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
using Microsoft.Web.WebView2.Core;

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
            var urls = News.L(m.ContainsKey("urls") ? m["urls"] : null).OfType<string>().Where(u => Regex.IsMatch(Host(u), "^[a-z0-9.-]+$") && (!favHosts.Contains(Host(u)) || FavWide(Path.Combine(FavDir, "_" + Host(u) + ".png")) < 48)).GroupBy(u => Host(u)).Select(g => g.First()).Take(60).ToList();
            bool auto = Bool(m, "auto", false); if (auto) urls = urls.Where(u => !favHosts.Contains(Host(u)) && favAuto.Add(Host(u))).ToList(); // сами просим каждый сайт один раз за запуск
            if (urls.Count == 0 && auto) return;
            int ok = 0; string folder = FavDir; var gate = new SemaphoreSlim(6);
            await Task.WhenAll(urls.Select(async u =>
            {
                await gate.WaitAsync();
                try
                {
                    string h = Host(u); bool had = favHosts.Contains(h); byte[] b = await Task.Run(() => FindFav(u, had)); if (b == null || had && !IsSvg(b) && Wide(b) <= FavWide(Path.Combine(folder, "_" + h + ".png"))) return;
                    ok++; await PutFav(h, b);
                }
                catch { }
                finally { gate.Release(); }
            }));
            if (!auto) Post(new { t = "favDone", n = ok, miss = urls.Count - ok });
        }

        static byte[] FindFav(string url, bool had)
        {
            Uri at; if (!Uri.TryCreate(url, UriKind.Absolute, out at) || at.Scheme != "https" && at.Scheme != "http") return null;
            Uri home = new Uri(at.GetLeftPart(UriPartial.Authority) + "/"); var list = new List<KeyValuePair<int, string>>();
            try
            {
                string html = Encoding.UTF8.GetString(Fetch(home, 400000, true, out home));
                if (had && Host(home.AbsoluteUri) != Host(url)) return null; // без входа сайт увёл на чужую страницу (так делает Gmail): верный мелкий значок лучше чужого крупного
                foreach (Match t in Regex.Matches(html, "<link\\b[^>]*>", RegexOptions.IgnoreCase))
                {
                    string href = WebUtility.HtmlDecode(Attr(t.Value, "href")); int k = Rank(Attr(t.Value, "rel"), Attr(t.Value, "sizes"), href); if (k > 0) list.Add(new KeyValuePair<int, string>(k, href));
                }
            }
            catch (WebException e) { if (e.Status == WebExceptionStatus.Timeout || e.Status == WebExceptionStatus.NameResolutionFailure || e.Status == WebExceptionStatus.ConnectFailure) return null; } // сайт недоступен: не ждём дальше
            catch { }
            return BestFav(home, list);
        }

        // Какой значок сайта брать: сначала крупный обычный, потом рисунок SVG, потом значок для телефонов (у него часто сплошной фон)
        static int Rank(string rel, string sizes, string href)
        {
            rel = (rel ?? "").ToLowerInvariant(); if (!rel.Contains("icon") || rel.Contains("mask") || string.IsNullOrEmpty(href) || href.StartsWith("data:")) return 0;
            int size = 0; foreach (Match z in Regex.Matches(sizes ?? "", @"(\d{1,4})[xX]\d")) size = Math.Max(size, int.Parse(z.Groups[1].Value));
            if (href.Split('?', '#')[0].EndsWith(".svg", StringComparison.OrdinalIgnoreCase)) return 700;
            if (rel.Contains("apple")) return 500; if (size > 256) return 400; if (size >= 48) return 1000 + size; return size == 0 ? 300 : 100 + size;
        }
        static byte[] BestFav(Uri home, List<KeyValuePair<int, string>> list)
        {
            byte[] best = null; int wide = 0; var mute = new HashSet<string>();
            foreach (string href in list.OrderByDescending(x => x.Key).Select(x => x.Value).Distinct().Take(4).Concat(new[] { "/favicon.ico" }))
                try
                {
                    Uri to, end; if (!Uri.TryCreate(home, href, out to) || to.Scheme != "https" && (to.Scheme != "http" || home.Scheme == "https") || mute.Contains(to.Host) || Safe.Local(to.AbsoluteUri) && !Safe.Local(home.AbsoluteUri)) continue; // сайт из интернета не должен нашими руками стучаться в домашнюю сеть
                    byte[] b = Fetch(to, 300000, false, out end); if (IsSvg(b)) return b; if (!Picture(b)) continue;
                    int w = Wide(b); if (w >= 48) return b; if (w > wide) { best = b; wide = w; }
                }
                catch (WebException e) { Uri bad; if (e.Status == WebExceptionStatus.Timeout && Uri.TryCreate(home, href, out bad)) mute.Add(bad.Host); } // этот сервер молчит: больше его не ждём, остальные спросим
                catch { }
            return best;
        }
        static bool IsSvg(byte[] b) { if (b == null || b.Length < 60) return false; string s = Encoding.UTF8.GetString(b, 0, Math.Min(b.Length, 1500)).TrimStart('\uFEFF', ' ', '\r', '\n', '\t'); return s.StartsWith("<") && s.Contains("<svg"); }
        // Ширина картинки по её заголовку; у форматов без простого заголовка считаем, что она крупная
        static int Wide(byte[] b)
        {
            if (b == null || b.Length < 24) return 0; if (b[0] == 0x89 && b[1] == 'P') return (b[16] << 24) + (b[17] << 16) + (b[18] << 8) + b[19]; if (b[0] == 'G') return b[6] + (b[7] << 8);
            if (b[0] == 0 && b[2] == 1) { int m = 0; for (int i = 0; i < b[4] && 6 + i * 16 < b.Length; i++) { int w = b[6 + i * 16]; m = Math.Max(m, w == 0 ? 256 : w); } return m; }
            return 64;
        }
        static int FavWide(string file) { try { byte[] b = new byte[262]; using (FileStream f = File.OpenRead(file)) Array.Resize(ref b, f.Read(b, 0, b.Length)); return Wide(b); } catch { return 0; } }

        readonly HashSet<string> favTried = new HashSet<string>(), favAuto = new HashSet<string>(), favAsked = new HashSet<string>();
        string[] FavSmall() { return bookmarks.Select(b => Host(Str(b, "u", ""))).Distinct().Where(h => favHosts.Contains(h)).Take(300).Where(h => FavWide(Path.Combine(FavDir, "_" + h + ".png")) < 48).ToArray(); }

        // Движок отдаёт значок в 16 точек. Открытая страница сама называет крупные: берём такой один раз за запуск и обновляем раз в месяц.
        async void BigFav(CoreWebView2 c, string h)
        {
            string file = Path.Combine(FavDir, "_" + h + ".png");
            try
            {
                if (favTried.Contains(h) || FavWide(file) >= 48 && File.GetLastWriteTimeUtc(file) > DateTime.UtcNow.AddDays(-30)) return; favTried.Add(h);
                Uri home; if (!Uri.TryCreate(c.Source, UriKind.Absolute, out home) || home.Scheme != "https" && home.Scheme != "http") return;
                string raw = js.Deserialize<string>(await c.ExecuteScriptAsync("JSON.stringify([...document.querySelectorAll('link[rel*=icon i]')].slice(0,40).map(l=>[l.rel,l.getAttribute('sizes')||'',l.href]))"));
                var list = new List<KeyValuePair<int, string>>(); foreach (object[] x in js.Deserialize<object[]>(raw ?? "[]").Select(o => ((System.Collections.IEnumerable)o).Cast<object>().ToArray())) { int k = Rank(x[0] as string, x[1] as string, x[2] as string); if (k > 0) list.Add(new KeyValuePair<int, string>(k, (string)x[2])); }
                byte[] b = await Task.Run(() => BestFav(home, list));
                if (b == null || Wide(b) < 32) // сайт не ответил браузеру напрямую: просим саму страницу
                {
                    var from = list.OrderByDescending(x => x.Key).Select(x => x.Value).Take(3).ToArray(); if (from.Length == 0) return;
                    string code = "(async()=>{for(const u of " + js.Serialize(from) + ")try{const r=await fetch(u);if(!r.ok)continue;const b=new Uint8Array(await r.arrayBuffer());if(b.length>300000)continue;let s='';for(const x of b)s+=String.fromCharCode(x);return btoa(s)}catch{}return ''})()";
                    var ask = c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", js.Serialize(new { expression = code, awaitPromise = true, returnByValue = true, timeout = 8000 })); if (await Task.WhenAny(ask, Task.Delay(10000)) != ask) return;
                    var res = js.Deserialize<Dictionary<string, object>>(await ask)["result"] as Dictionary<string, object>; string got = res != null && res.ContainsKey("value") ? res["value"] as string : ""; if (string.IsNullOrEmpty(got)) return;
                    b = Convert.FromBase64String(got); if (!IsSvg(b) && !Picture(b)) return;
                }
                if (b != null && (IsSvg(b) || Wide(b) > FavWide(file))) await PutFav(h, b);
            }
            catch { }
        }
        async Task PutFav(string h, byte[] b)
        {
            bool svg = IsSvg(b), png = !svg && b[0] == 0x89;
            if (!png || Wide(b) > 128 || b.Length > 60000) { favAsked.Add(h); Post(new { t = "favDraw", h = h, src = "data:image/" + (svg ? "svg+xml" : "png") + ";base64," + Convert.ToBase64String(b) }); return; } // рисунок, ICO и большие картинки приводит к 128 точкам сам интерфейс
            await Task.Run(() => File.WriteAllBytes(Path.Combine(FavDir, "_" + h + ".png"), b));
            favHash[h] = b.Aggregate(b.Length, (x, y) => unchecked(x * 31 + y)); favHosts.Add(h); Post(new { t = "fav", h = h }); Tints(new[] { h });
            foreach (Tab t in tabs.Where(t => !t.Private && Host(t.Url) == h)) t.Fav = FavFor(t.Url); Dirty();
        }
        async void FavPng(string h, string data)
        {
            if (!favAsked.Remove(h) || !data.StartsWith("data:image/png;base64,") || data.Length > 200000) return;
            try { byte[] b = Convert.FromBase64String(data.Substring(22)); if (Picture(b)) await PutFav(h, b); } catch { }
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
            byte[] cut = null; end = url;
            try { using (WebResponse r = q.GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream())
            {
                end = r.ResponseUri; byte[] b = new byte[16384]; int n;
                while ((n = s.Read(b, 0, b.Length)) > 0) { m.Write(b, 0, n); if (m.Length > max) { if (part) { cut = m.ToArray(); q.Abort(); return cut; } return null; } }
                return m.ToArray();
            } }
            catch { if (cut != null) return cut; throw; } // начала страницы хватает, обрыв здесь наш собственный
        }
    }
}
