// Связь с плеером Crowtone: он сообщает Windows, что играет, а TenseiM это читает. В сам плеер и в сеть ничего не ходит.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace TenseiM
{
    // Все обращения к Windows здесь: на старых сборках этих возможностей нет, и класс просто не загрузится
    class Crow
    {
        static readonly string AppId = PlayerId();
        static string PlayerId()
        {
#if TEST
            string s = Environment.GetEnvironmentVariable("TENSEIM_CROW"); if (!string.IsNullOrEmpty(s)) return s;
#endif
            return "com.sonara.player"; // под этим именем Windows знает Crowtone
        }

        readonly Action<object> tell; readonly Control home;
        GlobalSystemMediaTransportControlsSessionManager man; GlobalSystemMediaTransportControlsSession now; bool over; int run; string coverKey = "", cover = "";
        public Crow(Control home, Action<object> tell) { this.home = home; this.tell = tell; }

        static Task<T> Wait<T>(IAsyncOperation<T> op)
        {
            var s = new TaskCompletionSource<T>(); op.Completed = (o, st) => { try { if (st == AsyncStatus.Completed) s.TrySetResult(o.GetResults()); else s.TrySetException(o.ErrorCode ?? new Exception("cancel")); } catch (Exception ex) { s.TrySetException(ex); } }; return s.Task;
        }
        void Later(Action a) { try { if (!over && home.IsHandleCreated) home.BeginInvoke(a); } catch { } } // Windows присылает новости из своих потоков

        public async Task Start()
        {
            man = await Wait(GlobalSystemMediaTransportControlsSessionManager.RequestAsync()); if (over) return;
            man.SessionsChanged += Changed; Pick();
        }
        void Changed(GlobalSystemMediaTransportControlsSessionManager s, SessionsChangedEventArgs a) { Later(Pick); }
        void Song(GlobalSystemMediaTransportControlsSession s, MediaPropertiesChangedEventArgs a) { Later(() => Say(true)); }
        void Play(GlobalSystemMediaTransportControlsSession s, PlaybackInfoChangedEventArgs a) { Later(() => Say(false)); }
        void Place(GlobalSystemMediaTransportControlsSession s, TimelinePropertiesChangedEventArgs a) { Later(() => Say(false)); }

        void Loose() { if (now == null) return; try { now.MediaPropertiesChanged -= Song; now.PlaybackInfoChanged -= Play; now.TimelinePropertiesChanged -= Place; } catch { } now = null; }
        void Pick()
        {
            if (over) return; GlobalSystemMediaTransportControlsSession s = null;
            try { s = man.GetSessions().FirstOrDefault(x => string.Equals(x.SourceAppUserModelId, AppId, StringComparison.OrdinalIgnoreCase)); } catch { }
            if (s == null) { Loose(); run++; coverKey = cover = ""; tell(new { t = "crow", on = false }); return; }
            Loose(); now = s; now.MediaPropertiesChanged += Song; now.PlaybackInfoChanged += Play; now.TimelinePropertiesChanged += Place; Say(true);
        }

        string title = "", artist = "";
        public async void Say(bool song)
        {
            GlobalSystemMediaTransportControlsSession s = now; if (s == null || over) return; int me = song ? ++run : run;
            try
            {
                if (song)
                {
                    var p = await Wait(s.TryGetMediaPropertiesAsync()); if (me != run || over) return;
                    title = p.Title ?? ""; artist = p.Artist ?? "";
                    if (coverKey != title + "|" + artist) { coverKey = title + "|" + artist; cover = ""; }
                    if (p.Thumbnail != null)
                    {
                        var ms = new MemoryStream(); using (var r = await Wait(p.Thumbnail.OpenReadAsync())) if (r.Size > 0 && r.Size < 12000000) using (var x = new DataReader(r)) { uint n = await Wait(x.LoadAsync((uint)r.Size)); byte[] b = new byte[n]; x.ReadBytes(b); ms.Write(b, 0, b.Length); }
                        string pic = await Task.Run(() => Small(ms)); if (me != run || over) return; if (pic != "") cover = pic;
                    }
                }
                var i = s.GetPlaybackInfo(); var t = s.GetTimelineProperties(); if (title == "") { tell(new { t = "crow", on = false }); return; }
                bool play = i.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing; double at = t.Position.TotalSeconds, all = t.EndTime.TotalSeconds; if (play && t.LastUpdatedTime.Year > 2000) at += Math.Max(0, (DateTimeOffset.Now - t.LastUpdatedTime).TotalSeconds);
                tell(new { t = "crow", on = true, title = title, artist = artist, play = play, at = Math.Round(Math.Min(at, all), 1), all = Math.Round(all, 1), pic = song ? cover : null });
            }
            catch { }
        }
        static string Small(MemoryStream ms)
        {
            try
            {
                if (ms.Length == 0) return ""; ms.Position = 0; const int n = 240;
                using (Image i = Image.FromStream(ms)) using (var b = new Bitmap(n, n, PixelFormat.Format24bppRgb)) using (Graphics g = Graphics.FromImage(b)) using (var to = new MemoryStream())
                {
                    int s = Math.Min(i.Width, i.Height); g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.Half; g.DrawImage(i, new Rectangle(0, 0, n, n), new Rectangle((i.Width - s) / 2, (i.Height - s) / 2, s, s), GraphicsUnit.Pixel);
                    b.Save(to, ImageFormat.Jpeg); return "data:image/jpeg;base64," + Convert.ToBase64String(to.ToArray());
                }
            }
            catch { return ""; }
        }

        public async void Do(string act)
        {
            GlobalSystemMediaTransportControlsSession s = now; if (s == null) return;
            try { if (act == "next") await Wait(s.TrySkipNextAsync()); else if (act == "prev") await Wait(s.TrySkipPreviousAsync()); else await Wait(s.TryTogglePlayPauseAsync()); } catch { }
        }
        public void Stop() { over = true; Loose(); try { if (man != null) man.SessionsChanged -= Changed; } catch { } }
    }

    partial class Shell
    {
        object crow; bool crowOff; int crowFalls, crowWait; // object, чтобы класс не загружался, пока не понадобится
        void CrowFell() { crow = null; crowOff = ++crowFalls > 5; crowWait = 6; } // служба Windows могла не успеть: пробуем через минуту, но не бесконечно
        void CrowTick()
        {
            bool want = Bool(settings, "crow", true) && !crowOff && uiReady;
            if (crowWait > 0 && crow == null) { crowWait--; return; }
            try { if (want && crow == null) CrowStart(); else if (!want && crow != null) { CrowStop(); Post(new { t = "crow", on = false }); } }
            catch { CrowFell(); }
        }
        [MethodImpl(MethodImplOptions.NoInlining)] async void CrowStart() { object c = new Crow(this, Post); crow = c; try { await ((Crow)c).Start(); } catch { CrowHush(c); if (crow == c) CrowFell(); } } // c хранится как object: поле с типом Crow заставило бы загрузить класс при запуске
        [MethodImpl(MethodImplOptions.NoInlining)] static void CrowHush(object c) { ((Crow)c).Stop(); }
        [MethodImpl(MethodImplOptions.NoInlining)] void CrowStop() { ((Crow)crow).Stop(); crow = null; }
        [MethodImpl(MethodImplOptions.NoInlining)] void CrowDo(string act) { if (act == "say") ((Crow)crow).Say(true); else ((Crow)crow).Do(act); }
        void CrowCommand(string act) { if (crow == null) { CrowTick(); return; } try { CrowDo(act); } catch { } }
    }
}
