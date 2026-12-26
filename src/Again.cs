// Круг перерождений (закрытые вкладки), «Продолжить серию» и миры.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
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
        // ---------- картинки страниц ----------
        string RingDir { get { return Path.Combine(dir, "wall", "ring"); } }
        // Страницы с паролем или картой не снимаем совсем
        const string SecretCode = "[...document.querySelectorAll('input[type=password],input[autocomplete^=cc-]')].some(e=>e.offsetHeight>0)?1:0";

        bool CanShoot(Tab t)
        {
            return t != null && t == active && !t.Closed && !t.Private && !t.Loading && !gaming && Drawn(t) && t.Core != null && WindowState != FormWindowState.Minimized;
        }

        // cut: доли страницы (слева, сверху, ширина, высота), которые войдут в картинку
        async Task<byte[]> Picture(Tab t, double[] cut, int w, int h)
        {
            if (!CanShoot(t)) return null;
            var ms = new MemoryStream(); Task shot = t.Core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, ms);
            if (await Task.WhenAny(shot, Task.Delay(4000)) != shot || shot.IsFaulted) { var seen = shot.Exception; return null; }
            return await Task.Run(() =>
            {
                try
                {
                    ms.Position = 0;
                    using (Image i = Image.FromStream(ms)) using (var b = new Bitmap(w, h, PixelFormat.Format24bppRgb)) using (Graphics g = Graphics.FromImage(b)) using (var to = new MemoryStream())
                    {
                        var r = new RectangleF((float)(cut[0] * i.Width), (float)(cut[1] * i.Height), (float)(cut[2] * i.Width), (float)(cut[3] * i.Height)); r.Intersect(new RectangleF(0, 0, i.Width, i.Height));
                        if (r.Width < 40 || r.Height < 30) return null;
                        float k = Math.Min(r.Width / w, r.Height / h); r = new RectangleF(r.X + (r.Width - w * k) / 2, cut[3] < 1 ? r.Y + (r.Height - h * k) / 2 : r.Y, w * k, h * k); // у страницы важнее верх, у видео середина
                        g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.PixelOffsetMode = PixelOffsetMode.Half; g.DrawImage(i, new RectangleF(0, 0, w, h), r, GraphicsUnit.Pixel);
                        using (var q = new EncoderParameters(1)) { q.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 78L); b.Save(to, ImageCodecInfo.GetImageEncoders().First(x => x.MimeType == "image/jpeg"), q); }
                        return to.ToArray();
                    }
                }
                catch { return null; }
            });
        }

        async void ShootSoon(Tab t) { string u = t.Url; await Task.Delay(1500); if (t.Url == u) await ShootPage(t); }
        async Task ShootPage(Tab t)
        {
            if (!Bool(settings, "ring", true) || !Bool(settings, "ringPics", true) || !CanShoot(t) || t.Shooting) return;
            t.Shooting = true; string u = t.Url;
            try
            {
                if (await Within(t.Core.ExecuteScriptAsync(SecretCode), 3000) == "1") { t.Shot = null; t.ShotUrl = u; t.ShotAt = DateTime.UtcNow; return; }
                byte[] b = await Picture(t, new double[] { 0, 0, 1, 1 }, 480, 300);
                if (b != null && t.Url == u) { t.Shot = b; t.ShotUrl = u; t.ShotAt = DateTime.UtcNow; }
            }
            catch { }
            finally { t.Shooting = false; }
        }
        async Task ShootTick(DateTime now) { Tab a = active; if (CanShoot(a) && leftAt == DateTime.MaxValue && (a.ShotUrl != a.Url || (now - a.ShotAt).TotalMinutes >= 2)) await ShootPage(a); }

        // ---------- круг перерождений ----------
        void RingRead()
        {
            closed.AddRange((Read<List<Dictionary<string, object>>>("ring.json") ?? new List<Dictionary<string, object>>()).Where(x => Str(x, "url", "") != "" && Str(x, "id", "") != ""));
            series.AddRange(Read<List<Dictionary<string, object>>>("series.json") ?? new List<Dictionary<string, object>>());
            RingTrim();
            bool r0, s0; lock (lost) { r0 = lost.Contains("ring.json"); s0 = lost.Contains("series.json"); }
            if (r0) RingSave(); if (s0) { saveSeries = true; SeriesKeep(); } if (r0 || s0) return; // спасённое сразу кладём на место, а картинки пока не трогаем: список неполный
            var keep = new HashSet<string>(closed.Concat(series).Select(x => Str(x, "pic", ""))); string d = RingDir;
            Task.Run(() => { try { if (Directory.Exists(d)) foreach (string f in Directory.GetFiles(d, "*.jpg")) if (!keep.Contains(Path.GetFileName(f))) File.Delete(f); } catch { } });
        }
        void RingTrim()
        {
            double old = Now() - Num(settings, "ringDays", 30) * 864e5; if (Leapt() || clockBad || Web.Timed && Math.Abs(Web.Skew) > 1440) old = 0; // часам сейчас нельзя верить
            foreach (var x in closed.Where((x, i) => i < closed.Count - 200 || Num(x, "d", 0) < old).ToArray()) { closed.Remove(x); PicDrop(x); }
        }
        void PicDrop(Dictionary<string, object> d)
        {
            string p = Str(d, "pic", ""); if (!Regex.IsMatch(p, @"^[\w-]+\.jpg$")) return;
            string f = Path.Combine(RingDir, p); saver = saver.ContinueWith(_ => { try { File.Delete(f); } catch { } }, TaskScheduler.Default);
        }
        void PicSave(string name, byte[] b)
        {
            string f = Path.Combine(RingDir, name); saver = saver.ContinueWith(_ => { try { Directory.CreateDirectory(Path.GetDirectoryName(f)); File.WriteAllBytes(f, b); } catch { } }, TaskScheduler.Default);
        }
        void RingSave() { if (Bool(settings, "ring", true)) Save("ring.json", closed.Select(x => new Dictionary<string, object>(x)).ToArray()); }

        int ringNo;
        void RingAdd(Tab t, int at)
        {
            if (t.Private || t.Internal || t.Url == "about:blank") return;
            foreach (var x in closed.Where(x => Str(x, "url", "") == t.Url).ToArray()) { closed.Remove(x); PicDrop(x); }
            string id = DateTime.UtcNow.Ticks + "-" + ringNo++;
            var d = new Dictionary<string, object> { { "id", id }, { "url", t.Url }, { "title", t.Title }, { "at", at }, { "d", Now() }, { "y", t.Scroll }, { "pic", "" } }; if (t.Look != null) d["look"] = t.Look; if (t.Group != null) d["group"] = t.Group;
            if (t.Shot != null && t.ShotUrl == t.Url && Bool(settings, "ring", true)) { d["pic"] = id + ".jpg"; PicSave(id + ".jpg", t.Shot); }
            closed.Add(d); RingTrim(); RingSave(); RingPost();
            if (t.Core != null && !t.Asleep) RingPlace(d, t.Core);
        }
        // Место на странице спрашиваем, пока её ещё не закрыли насовсем
        async void RingPlace(Dictionary<string, object> d, CoreWebView2 c)
        {
            try
            {
                var ask = c.ExecuteScriptAsync("Math.round(scrollY)"); if (await Task.WhenAny(ask, Task.Delay(400)) != ask) { var quiet = ask.ContinueWith(x => x.Exception, TaskContinuationOptions.OnlyOnFaulted); return; }
                double y; if (double.TryParse(await ask, out y) && y != Num(d, "y", 0) && closed.Contains(d)) { d["y"] = y; RingSave(); }
            }
            catch { }
        }
        void RingWipe()
        {
            closed.Clear(); series.Clear(); foreach (Tab t in tabs) { t.Shot = null; t.ShotUrl = ""; }
            Save("ring.json", new object[0]); Save("series.json", new object[0]); DropTwin("ring.json", "series.json"); string d = RingDir;
            saver = saver.ContinueWith(_ => { try { if (Directory.Exists(d)) Directory.Delete(d, true); } catch { } }, TaskScheduler.Default);
            RingPost(); SeriesPost();
        }
        void RingBefore(double when) // историю стёрли на другом компьютере
        {
            var gone = closed.Where(x => Num(x, "d", 0) <= when).ToArray(); foreach (var x in gone) { closed.Remove(x); PicDrop(x); } if (gone.Length > 0) { RingSave(); DropTwin("ring.json"); RingPost(); }
            var old = series.Where(x => Num(x, "d", 0) <= when).ToArray(); foreach (var x in old) SeriesDrop(x); if (old.Length > 0) { SeriesKeep(); DropTwin("series.json"); SeriesPost(); }
        }
        void RingForget(string url)
        {
            var gone = closed.Where(x => Str(x, "url", "") == url).ToArray(); if (gone.Length == 0) return;
            foreach (var x in gone) { closed.Remove(x); PicDrop(x); } RingSave(); DropTwin("ring.json"); RingPost();
        }

        void RingPost()
        {
            if (active == null || active.Url != "tensei:ring") return;
            Post(new { t = "ring", list = Enumerable.Reverse(closed).Select(x => new { id = Str(x, "id", ""), u = Str(x, "url", ""), t = Str(x, "title", ""), d = Num(x, "d", 0), pic = Str(x, "pic", ""), f = FavFor(Str(x, "url", "")) }).ToArray() });
        }
        void RingCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""), id = Str(m, "ring", ""); var d = closed.FirstOrDefault(x => Str(x, "id", "") == id);
            if (act == "list") RingPost();
            else if (act == "open" && d != null) Reborn(d, Bool(m, "back", false));
            else if (act == "drop" && d != null) { closed.Remove(d); PicDrop(d); RingSave(); DropTwin("ring.json"); RingPost(); }
            else if (act == "nopics") { foreach (var x in closed) { PicDrop(x); x["pic"] = ""; } foreach (Tab t in tabs) { t.Shot = null; t.ShotUrl = ""; } RingSave(); RingPost(); }
            else if (act == "clear") { foreach (var x in closed.ToArray()) { closed.Remove(x); PicDrop(x); } RingSave(); DropTwin("ring.json"); RingPost(); }
        }

        void Reborn()
        {
            if (closed.Count == 0) { Toast("Закрытых вкладок нет"); return; }
            Reborn(closed[closed.Count - 1], false);
        }
        void Reborn(Dictionary<string, object> d, bool back)
        {
            closed.Remove(d); PicDrop(d); RingSave();
            Tab t = NewTab(Str(d, "url", ""), false, false); t.Title = Str(d, "title", ""); t.Scroll = Num(d, "y", 0); Wear(t, d);
            tabs.Remove(t);
            tabs.Insert(Math.Max(tabs.Count(x => x.Pinned), Math.Min(tabs.Count, (int)Num(d, "at", 0))), t);
            if (!back) Activate(t); else RingPost();
            Dirty();
        }
        // Длинные страницы дорастают постепенно: прокручиваем снова, пока не попадём на место или пока человек не начнёт листать сам
        static string ScrollCode(double y)
        {
            return "(()=>{let n=0,stop=0;for(const e of ['wheel','keydown','pointerdown','touchstart'])addEventListener(e,()=>{stop=1},{once:true,passive:true});const go=()=>{if(stop||n++>24||n>2&&Math.abs(scrollY-" + (int)y + ")<4)return;scrollTo(0," + (int)y + ");setTimeout(go,n<6?120:300)};setTimeout(go,60)})()";
        }

        // ---------- продолжить серию ----------
        readonly List<Dictionary<string, object>> series = new List<Dictionary<string, object>>(); bool saveSeries;

        void AddFrame(Tab t, CoreWebView2Frame f)
        {
            t.Frames.Add(f);
            f.Destroyed += (s, a) => t.Frames.Remove(f);
            try { f.FrameCreated += (s, a) => AddFrame(t, a.Frame); } catch { } // плеер бывает во вложенном окне
        }

        const string EpCode = /*ru*/"const E=s=>{s=(s||'').replace(/\\s+/g,' ').trim();const m=/(?:^|[^\\wа-яёії])(\\d{1,4})(?:-?[а-яії]{1,2})?\\s*(?:серия|серія|эпизод|епізод|episode)(?![а-яёії])/i.exec(s)||/(?:^|[^\\wа-яёії])(?:серия|серія|эпизод|епізод|episode|ep\\.?)\\s*[#№:.-]?\\s*(\\d{1,4})(?!\\d)/i.exec(s);return m?+m[1]:0},"
            + "P=()=>{const l=[...document.querySelectorAll('select')].map(s=>s.selectedOptions[0]).concat([...document.querySelectorAll('[aria-selected=true],[aria-current],[class*=active],[class*=current],[class*=selected]')].slice(0,250));for(const e of l){const x=(e&&e.textContent||'').trim();if(!x||x.length>40)continue;const n=E(x)||(/^\\d{1,4}$/.test(x)&&e.closest('[class*=seri],[class*=episod],[id*=seri],[id*=episod]')?+x:0);if(n)return n}return 0};";
        // Самое большое длинное видео в окне: [где сейчас, сколько всего, на паузе, номер серии]
        const string VideoCode = "(()=>{" + EpCode + "const v=[...document.querySelectorAll('video')].filter(v=>isFinite(v.duration)&&v.duration>240&&v.readyState>0&&!v.loop).sort((a,b)=>b.offsetWidth*b.offsetHeight-a.offsetWidth*a.offsetHeight)[0];return v?[v.currentTime,v.duration,v.paused?1:0,P()]:null})()";
        const string PageCode = "(()=>{" + EpCode + "const q=s=>document.querySelector(s),r=[...document.querySelectorAll('video,iframe')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>200&&r.height>110&&r.bottom>0&&r.top<innerHeight).sort((a,b)=>b.width*b.height-a.width*a.height)[0],h=q('h1'),o=q('meta[property=\"og:title\"]'),u=decodeURIComponent(location.pathname+location.search),m=/(?:episode|episod|seriya|seria|serie|ep)[-_\\/=]?(\\d{1,4})(?!\\d)/i.exec(u);"
            + "return {h:h?h.textContent.replace(/\\s+/g,' ').trim().slice(0,200):'',o:o?o.content.slice(0,200):'',t:document.title.slice(0,200),e:P()||E(document.title)||E(h&&h.textContent)||(m?+m[1]:0),r:r?[r.left/innerWidth,r.top/innerHeight,r.width/innerWidth,r.height/innerHeight]:[0,0,1,1]}})()";

        // На этих сайтах бывает что угодно, поэтому считаем только то, что само называет себя серией
        static readonly Regex NotSeries = new Regex(@"(^|\.)(youtube|twitch|tiktok|instagram|facebook|x|twitter|vk|vkvideo|telegram|discord|meet\.google|zoom)\.(com|tv|org|us|ru)$");

        static string SeriesName(string h, string o, string title)
        {
            foreach (string raw in new[] { h, o, title })
            {
                string s = Regex.Replace(raw ?? "", @"\s+", " ").Trim(); if (s == "") continue;
                s = Regex.Replace(s, /*ru*/@"^(смотреть|дивитися|watch)\s+", "", RegexOptions.IgnoreCase); s = Regex.Replace(s, /*ru*/@"^(онлайн\s+)?(аниме|аніме|anime|сериал|серіал)\s+", "", RegexOptions.IgnoreCase);
                s = Regex.Split(s, /*ru*/@"\s*[\[\(]?\s*(?:все серии|всі серії|\d{1,4}(?:-?[а-яії]{1,2})?\s*(?:серия|серія|эпизод|епізод|episode)|(?:серия|серія|эпизод|епізод|episode|ep\.?)\s*[#№]?\s*\d{1,4}|смотреть|дивитися|watch online)|\s+[|•]\s+", RegexOptions.IgnoreCase)[0];
                s = s.Trim(' ', '-', '–', '—', ',', '.', ':', '«', '»', '|'); if (s.Length >= 2) return s.Length > 80 ? s.Substring(0, 80).Trim() + "…" : s;
            }
            return "";
        }

        async Task<object[]> AskVideo(Tab t)
        {
            var all = new List<Func<Task<string>>>(); CoreWebView2 c = t.Core; if (c == null) return null; all.Add(() => c.ExecuteScriptAsync(VideoCode));
            foreach (CoreWebView2Frame f in t.Frames.ToArray()) { var g = f; all.Add(() => g.ExecuteScriptAsync(VideoCode)); }
            foreach (var ask in all)
                try { Task<string> r = ask(); if (await Task.WhenAny(r, Task.Delay(1500)) != r) continue; var v = js.Deserialize<object[]>(await r); if (v != null && v.Length == 4) return v; } catch { }
            return null;
        }
        static double D(object o) { return o == null ? 0 : Convert.ToDouble(o, System.Globalization.CultureInfo.InvariantCulture); }

        async Task WatchSeries(Tab t)
        {
            if (t == null || t.Private || t.Dock || t.Internal || t.Core == null || t.Asleep || t.Watching || !Bool(settings, "series", true)) return;
            t.Watching = true; string url = t.Url;
            try
            {
                object[] v = await AskVideo(t); if (v == null || t.Url != url || t.Closed || t.Core == null) return;
                double at = D(v[0]), all = D(v[1]); var p = js.Deserialize<Dictionary<string, object>>(await Within(t.Core.ExecuteScriptAsync(PageCode), 3000)); if (p == null || t.Url != url) return;
                int ep = (int)D(v[3]); if (ep == 0) ep = (int)Num(p, "e", 0);
                string h = Host(url); if (ep == 0 && (all < 480 || NotSeries.IsMatch(h)) || at < 20) return;
                string name = SeriesName(Str(p, "h", ""), Str(p, "o", ""), Str(p, "t", "")); if (name == "") return;
                string key = h + "|" + name.ToLowerInvariant(); var d = series.FirstOrDefault(x => Str(x, "k", "") == key);
                if (t.Seek != null && (d == null || at < Num(d, "s", 0) - 30) && Math.Abs(all - Num(t.Seek, "all", 0)) < 3) return; // ещё не перемотали на прошлое место
                bool over = at / all > .93; if (over && ep == 0) { if (d != null) SeriesDrop(d); return; } // фильм досмотрен
                if (d == null) series.Add(d = new Dictionary<string, object> { { "k", key }, { "id", DateTime.UtcNow.Ticks.ToString() }, { "pic", "" } }); else { series.Remove(d); series.Add(d); }
                d["u"] = url; d["n"] = name; d["e"] = ep; d["s"] = Math.Round(at); d["all"] = Math.Round(all); d["d"] = Now(); d["over"] = over;
                while (series.Count > 30) SeriesDrop(series[0]);
                saveSeries = true;
                if (CanShoot(t) && (Str(d, "pic", "") == "" || (DateTime.UtcNow - t.FilmAt).TotalSeconds >= 60))
                {
                    t.FilmAt = DateTime.UtcNow; var r = (System.Collections.IList)p["r"]; byte[] b = await Picture(t, new[] { D(r[0]), D(r[1]), D(r[2]), D(r[3]) }, 384, 216);
                    if (b != null && series.Contains(d) && t.Url == url) { PicDrop(d); string pic = "s" + DateTime.UtcNow.Ticks + ".jpg"; PicSave(pic, b); d["pic"] = pic; }
                }
                SeriesPost();
            }
            catch { }
            finally { t.Watching = false; }
        }
        void SeriesDrop(Dictionary<string, object> d) { series.Remove(d); PicDrop(d); saveSeries = true; }
        void SeriesKeep() { if (!saveSeries) return; saveSeries = false; Save("series.json", series.Select(x => new Dictionary<string, object>(x)).ToArray()); }
        // Открытую вкладку спрашиваем и без звука: его часто выключают в самом плеере
        async Task SeriesTick() { foreach (Tab t in tabs.Where(x => (x.Audio || x == active && WindowState != FormWindowState.Minimized) && x.Core != null).ToArray()) await WatchSeries(t); if (slowTicks % 3 == 0) SeriesKeep(); }
        object[] SeriesList() { return Enumerable.Reverse(series).Select(x => (object)new { id = Str(x, "id", ""), u = Str(x, "u", ""), n = Str(x, "n", ""), e = Num(x, "e", 0), s = Num(x, "s", 0), all = Num(x, "all", 0), d = Num(x, "d", 0), over = Bool(x, "over", false), pic = Str(x, "pic", "") }).ToArray(); }
        void SeriesPost() { Post(new { t = "series", list = SeriesList() }); }
        void SeriesCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""), id = Str(m, "film", ""); var d = series.FirstOrDefault(x => Str(x, "id", "") == id); if (act == "list") SeriesPost(); if (d == null) return;
            if (act == "drop") { SeriesDrop(d); SeriesKeep(); DropTwin("series.json"); SeriesPost(); }
            else if (act == "go")
            {
                Tab t = tabs.FirstOrDefault(x => x.Url == Str(d, "u", "") && !x.Private); if (t != null) { Activate(t); if (t.Core != null && t.Ready && !t.Asleep) return; } // уже открыта: там и так нужное место
                else if (active != null && active.Url == "" && !active.Private) { t = active; Go(t, Str(d, "u", "")); }
                else t = NewTab(Str(d, "u", ""), false, true);
                if (!Bool(d, "over", false)) SeekTo(t, new Dictionary<string, object>(d));
            }
        }
        // Ждём, пока на странице появится то же самое видео, и перематываем. Реклама и другая серия отличаются длиной или номером.
        async void SeekTo(Tab t, Dictionary<string, object> d)
        {
            t.Seek = d; double at = Num(d, "s", 0), all = Num(d, "all", 0); int ep = (int)Num(d, "e", 0);
            string code = "(()=>{" + EpCode + "const e=P();if(e&&" + ep + "&&e!==" + ep + ")return 3;const v=[...document.querySelectorAll('video')].find(v=>Math.abs(v.duration-" + (int)all + ")<3&&v.readyState>0);if(!v)return 0;if(v.currentTime>" + (int)at + "-20)return 2;v.currentTime=" + (int)at + ";return 1})()";
            for (int i = 0; i < 180 && t.Seek == d && !t.Closed; i++)
            {
                await Task.Delay(1000); if (t.Core == null || t.Loading) continue;
                foreach (var ask in new Func<Task<string>>[] { () => t.Core.ExecuteScriptAsync(code) }.Concat(t.Frames.ToArray().Select(f => (Func<Task<string>>)(() => f.ExecuteScriptAsync(code)))))
                {
                    string r = "0"; try { Task<string> q = ask(); if (await Task.WhenAny(q, Task.Delay(1500)) == q) r = await q; } catch { }
                    if (r == "1") Toast("Продолжаем с " + Clock(at)); if (r == "1" || r == "2") { if (t.Seek == d) t.Seek = null; return; }
                }
            }
            if (t.Seek == d) t.Seek = null;
        }
        static string Clock(double s) { int n = (int)s; return (n >= 3600 ? n / 3600 + ":" + (n / 60 % 60).ToString("00") : (n / 60).ToString()) + ":" + (n % 60).ToString("00"); }

        // ---------- миры ----------
        // Вкладки другого мира лежат отдельно и памяти не занимают. Какой мир открыт, помнит session.json рядом с самими вкладками.
        class Park { public int Active; public List<Tab> Tabs = new List<Tab>(); }
        readonly Dictionary<string, Park> parked = new Dictionary<string, Park>(); string world = "main";
        static bool WorldId(string s) { return Regex.IsMatch(s ?? "", @"^[\w-]{1,40}$"); }

        void WorldsRead(Dictionary<string, object> ses)
        {
            string w = ses == null ? "" : Str(ses, "world", "main"); if (WorldId(w)) world = w;
            var all = Read<Dictionary<string, object>>("worlds.json"); if (all == null) return;
            foreach (var k in all) if (WorldId(k.Key) && k.Key != world && k.Value is Dictionary<string, object>) parked[k.Key] = Unpack((Dictionary<string, object>)k.Value);
        }
        Park Unpack(Dictionary<string, object> d)
        {
            var p = new Park { Active = (int)Num(d, "active", 0) }; if (!d.ContainsKey("tabs")) return p;
            foreach (object o in News.L(d["tabs"]))
            {
                var x = o as Dictionary<string, object>; if (x == null) continue;
                Tab t = new Tab { Id = nextId++, Url = Str(x, "url", ""), Title = Str(x, "title", ""), Pinned = Bool(x, "pinned", false), Scroll = Num(x, "y", 0), Asleep = true }; Wear(t, x); t.Fav = FavFor(t.Url); if (t.Internal) t.Asleep = false; p.Tabs.Add(t);
            }
            return p;
        }
        void WorldsSave() { Save("worlds.json", parked.ToDictionary(k => k.Key, k => (object)new { active = k.Value.Active, tabs = k.Value.Tabs.Select(x => new { url = x.Url, title = x.Title, pinned = x.Pinned, y = x.Scroll, look = x.Look, group = x.Group }).ToArray() })); }
        Dictionary<string, int> WorldCount() { var d = parked.ToDictionary(k => k.Key, k => k.Value.Tabs.Count(x => x.Url != "")); d[world] = tabs.Count(x => x.Url != "" && !x.Private); return d; }

        void WorldCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""), to = Str(m, "to", ""); if (!WorldId(to)) return;
            if (act == "drop")
            {
                Park p; if (to == world || !parked.TryGetValue(to, out p)) { Dirty(); return; }
                parked.Remove(to); foreach (Tab t in p.Tabs) { RingAdd(t, 0); t.Closed = true; Drop(t); } WorldsSave(); Dirty(); // вкладки удалённого мира остаются в круге перерождений
            }
            else if (act == "go" && to != world) GoWorld(to);
        }
        void GoWorld(string to)
        {
            if (full) SetFull(false); ExtShut(true); pairA = pairB = null;
            // Приватные вкладки и те, где играет звук, переходят вместе с человеком: иначе музыку было бы не найти
            var stay = tabs.Where(x => x.Private || x.Pip || x.Audio && !x.Muted).ToList(); var go = tabs.Except(stay).ToList();
            var was = new Park { Active = Math.Max(0, go.IndexOf(active)), Tabs = go.Where(x => x.Url != "" || x.Pinned).ToList() }; if (active != null && was.Tabs.Contains(active)) was.Active = was.Tabs.IndexOf(active);
            parked[world] = was; Park next; if (!parked.TryGetValue(to, out next)) next = new Park(); parked.Remove(to); world = to;
            Tab show = next.Tabs.Count == 0 ? null : next.Tabs[Math.Max(0, Math.Min(next.Tabs.Count - 1, next.Active))];
            foreach (Tab t in go) if (t.View != null) t.View.Visible = false;
            foreach (Tab t in go.Except(was.Tabs)) { t.Closed = true; Drop(t); }
            active = null; tabs.Clear(); tabs.AddRange(next.Tabs.Concat(stay).OrderBy(x => x.Pinned ? 0 : 1));
            if (show == null) NewTab("", false, true); else Activate(show);
            Post(new { t = "world", id = world }); Dirty(); saveSession = true; WorldsSave(); SaveAll(false);
            RestParked(was.Tabs);
        }
        async void RestParked(List<Tab> list)
        {
            foreach (Tab t in list.ToArray())
            {
                if (tabs.Contains(t)) continue; if (t.Core == null) { if (t.View != null) { Drop(t); t.Loading = false; t.Asleep = true; } continue; } // страница ещё создавалась: без этого она открылась бы и заиграла там, где её не видно
                for (int i = 0; i < 5 && t.Core != null && !tabs.Contains(t); i++) try { await Remember(t); break; } catch { } // страница занята: переспрашиваем, чтобы не потерять недописанное
                if (tabs.Contains(t) || t.Closed) continue;
                if (!t.Typed) Unload(t); else try { await Within(t.Core.TrySuspendAsync(), 3000); t.Asleep = true; } catch { } // недописанный текст не теряем
            }
            if (uiReady) WorldsSave();
        }
        bool ParkedClose(Tab t)
        {
            foreach (Park p in parked.Values) if (p.Tabs.Remove(t)) { t.Closed = true; Drop(t); WorldsSave(); return true; }
            return false;
        }
    }
}
