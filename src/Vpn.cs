// Встроенный VPN на сети Tor: tor.exe работает рядом с браузером и закрывается вместе с ним.
// Обычные вкладки направляет своё расширение (tor\ext), приватные открываются в отдельном движке с тем же каналом.
// Если Tor остановился, сайты не открываются, а не идут напрямую.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;

namespace TenseiM
{
    // Один запущенный tor.exe и разговор с ним. Методы ждут ответа, поэтому вызываются не из окна.
    sealed class Tor
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern uint GetShortPathName(string path, StringBuilder to, uint size);
        readonly string bin, data; public readonly int Socks, Tunnel;
        Process p; TcpClient link; StreamReader rd; StreamWriter wr; readonly object gate = new object();
        public Action Died;

        public Tor(string bin, string data) { this.bin = bin; this.data = data; Socks = Free(); do Tunnel = Free(); while (Tunnel == Socks); }
        static int Free() { var l = new TcpListener(IPAddress.Loopback, 0); l.Start(); int n = ((IPEndPoint)l.LocalEndpoint).Port; l.Stop(); return n; }

        // Tor понимает только пути в кодировке Windows, поэтому необычные имена папок заменяем короткими
        static string Safe(string path)
        {
            if (Encoding.Default.GetString(Encoding.Default.GetBytes(path)) != path) { var s = new StringBuilder(600); if (GetShortPathName(path, s, 600) > 0) path = s.ToString(); }
            return "\"" + path.Replace('\\', '/') + "\"";
        }

        // way: "" напрямую, obfs4 или snowflake - обходные пути для сетей, где Tor закрыт
        public void Start(string cc, string way)
        {
            Stop(); Directory.CreateDirectory(data);
            string port = Path.Combine(data, "control.txt"); if (File.Exists(port)) File.Delete(port);
            var t = new List<string> { "DataDirectory " + Safe(data), "GeoIPFile " + Safe(Path.Combine(bin, "geoip")), "SocksPort 127.0.0.1:" + Socks, "HTTPTunnelPort 127.0.0.1:" + Tunnel, "ControlPort auto", "ControlPortWriteToFile " + Safe(port),
                "CookieAuthentication 1", "ClientOnly 1", "AvoidDiskWrites 1", "__OwningControllerProcess " + Process.GetCurrentProcess().Id };
            if (cc != "") { t.Add("ExitNodes {" + cc + "}"); t.Add("StrictNodes 1"); }
            if (way != "")
            {
                t.Add("UseBridges 1"); t.Add("ClientTransportPlugin obfs4,snowflake exec lyrebird.exe");
                t.AddRange(File.ReadAllLines(Path.Combine(bin, "bridges.txt")).Where(x => x.StartsWith(way + " ")).Select(x => "Bridge " + x));
            }
            string rc = Path.Combine(data, "torrc"), none = Path.Combine(data, "none"); File.WriteAllLines(rc, t, Encoding.Default); File.WriteAllText(none, "");
            var i = new ProcessStartInfo(Path.Combine(bin, "tor.exe"), "-f " + Safe(rc) + " --defaults-torrc " + Safe(none) + " --quiet") { WorkingDirectory = bin, UseShellExecute = false, CreateNoWindow = true };
            Process q = new Process { StartInfo = i, EnableRaisingEvents = true };
            q.Exited += delegate { if (p == q && Died != null) Died(); };
            p = q; q.Start();
        }

        public bool Alive { get { Process q = p; try { return q != null && !q.HasExited; } catch { return false; } } }

        public void Stop()
        {
            Process q = p; p = null;
            lock (gate) { try { if (link != null) link.Close(); } catch { } link = null; }
            if (q == null) return;
            try { if (!q.HasExited) { q.Kill(); q.WaitForExit(3000); } } catch { }
            q.Dispose();
        }

        void Connect()
        {
            string f = Path.Combine(data, "control.txt"); if (!File.Exists(f)) throw new IOException("Tor ещё не готов");
            Match m = Regex.Match(File.ReadAllText(f), @"PORT=127\.0\.0\.1:(\d+)"); if (!m.Success) throw new IOException("Tor ещё не готов");
            var c = new TcpClient(); c.Connect(IPAddress.Loopback, int.Parse(m.Groups[1].Value)); c.ReceiveTimeout = c.SendTimeout = 10000;
            rd = new StreamReader(c.GetStream(), Encoding.ASCII); wr = new StreamWriter(c.GetStream(), Encoding.ASCII) { NewLine = "\r\n", AutoFlush = true }; link = c;
            string key = BitConverter.ToString(File.ReadAllBytes(Path.Combine(data, "control_auth_cookie"))).Replace("-", "");
            if (!Send("AUTHENTICATE " + key).Last().StartsWith("250")) { link = null; c.Close(); throw new IOException("Tor не ответил"); }
        }

        List<string> Send(string q)
        {
            wr.WriteLine(q); var all = new List<string>();
            while (true)
            {
                string l = rd.ReadLine(); if (l == null) throw new IOException("Tor закрыл связь");
                if (l.Length > 3 && l[3] == '+') { string m; while ((m = rd.ReadLine()) != null && m != ".") all.Add(m); continue; }
                all.Add(l); if (l.Length > 3 && l[3] == ' ') return all;
            }
        }

        List<string> Ask(string q)
        {
            lock (gate)
            {
                try { if (link == null) Connect(); return Send(q); }
                catch { if (link != null) link.Close(); link = null; throw; }
            }
        }

        public int Step() { try { Match m = Regex.Match(string.Join(" ", Ask("GETINFO status/bootstrap-phase")), @"PROGRESS=(\d+)"); return m.Success ? int.Parse(m.Groups[1].Value) : 0; } catch { return 0; } }

        // Новый выход. Прежние соединения закрываем сами: иначе Tor ещё какое-то время ходит через старую страну.
        public void Route(string cc)
        {
            if (!Ask(cc == "" ? "RESETCONF ExitNodes StrictNodes" : "SETCONF ExitNodes={" + cc + "} StrictNodes=1").Last().StartsWith("250")) throw new Exception("Tor не принял страну");
            Ask("SIGNAL NEWNYM");
            foreach (string l in Ask("GETINFO circuit-status")) { Match m = Regex.Match(l, @"^(?:250[-+ ]circuit-status=)?(\d+) [A-Z]"); if (m.Success) Ask("CLOSECIRCUIT " + m.Groups[1].Value); }
        }

        Dictionary<string, string> Lands(IEnumerable<string> ips)
        {
            var d = new Dictionary<string, string>(); string[] all = ips.Distinct().ToArray();
            for (int i = 0; i < all.Length; i += 100)
                foreach (string l in Ask("GETINFO " + string.Join(" ", all.Skip(i).Take(100).Select(x => "ip-to-country/" + x)))) { Match m = Regex.Match(l, @"ip-to-country/([0-9.]+)=([a-z]{2})$"); if (m.Success) d[m.Groups[1].Value] = m.Groups[2].Value; }
            return d;
        }

        // Страны, где сейчас работают хотя бы три выходных сервера: с одним-двумя подключение слишком ненадёжно
        public string[] Countries()
        {
            var ips = new List<string>(); string ip = "";
            foreach (string l in Ask("GETINFO ns/all"))
                if (l.StartsWith("r ")) { string[] a = l.Split(' '); ip = a.Length > 6 ? a[6] : ""; }
                else if (l.StartsWith("s ")) { string[] a = l.Split(' '); if (ip != "" && a.Contains("Exit") && a.Contains("Running") && !a.Contains("BadExit")) ips.Add(ip); }
            var land = Lands(ips);
            return ips.Where(land.ContainsKey).GroupBy(x => land[x]).Where(g => g.Count() >= 3).Select(g => g.Key).OrderBy(x => x).ToArray();
        }

        // Каким адресом нас видят сайты: спрашиваем через сам Tor. [адрес, страна]
        // other: сайт проекта Tor не отвечает, спрашиваем у запасного. Запрос всё равно идёт только через Tor
        public string[] Where(bool other)
        {
            Web.Tls(); if (other) return Spare();
            var q = (HttpWebRequest)WebRequest.Create("https://check.torproject.org/api/ip"); q.UserAgent = "Mozilla/5.0"; q.Timeout = q.ReadWriteTimeout = 12000; q.KeepAlive = false; q.Proxy = new WebProxy("127.0.0.1", Tunnel);
            string text; using (WebResponse r = q.GetResponse()) using (var s = new StreamReader(r.GetResponseStream())) text = s.ReadToEnd();
            var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(text); string ip = d["IP"] as string ?? "";
            if (!(d["IsTor"] is bool) || !(bool)d["IsTor"]) throw new Exception("соединение идёт не через Tor");
            string cc; return new[] { ip, Lands(new[] { ip }).TryGetValue(ip, out cc) ? cc : "" };
        }
        string[] Spare()
        {
            var q = (HttpWebRequest)WebRequest.Create("https://www.cloudflare.com/cdn-cgi/trace"); q.UserAgent = "Mozilla/5.0"; q.Timeout = q.ReadWriteTimeout = 12000; q.KeepAlive = false; q.Proxy = new WebProxy("127.0.0.1", Tunnel);
            string text; using (WebResponse r = q.GetResponse()) using (var s = new StreamReader(r.GetResponseStream())) text = s.ReadToEnd();
            string ip = Regex.Match(text, @"(?m)^ip=([0-9a-fA-F.:]+)\s*$").Groups[1].Value, land = Regex.Match(text, @"(?m)^loc=([A-Z]{2})\s*$").Groups[1].Value.ToLowerInvariant(); if (ip == "") throw new Exception("нет ответа");
            string cc; return new[] { ip, Lands(new[] { ip }).TryGetValue(ip, out cc) ? cc : land };
        }
        // Что о своей версии думает сама сеть Tor: recommended, old, obsolete
        public string Age() { try { return Regex.Match(string.Join(" ", Ask("GETINFO status/version/current")), @"version/current=(\w+)").Groups[1].Value; } catch { return ""; } }
    }

    partial class Shell
    {
        Tor tor; CoreWebView2BrowserExtension vpnExt; CoreWebView2Environment privEnv;
        // vpnWant: человек включил VPN. vpnLive: сайты уже направлены в Tor.
        bool vpnWant, vpnLive; int vpnRun, vpnStep, vpnFalls; string vpnState = "off", vpnCc = "", vpnWay = "", vpnIp = "", vpnReal = "", vpnError = "";
        string[] vpnList = "at ba bg ca ch cz de dk fi fr gb hk hr hu id is it lt lu md my nl no pl ro rs se sg tw ua us za".Split(' ');
        Task vpnSetup; IWebProxy webProxy;
        string TorBin { get { return Path.Combine(root, "tor", "bin"); } }

        void PostVpn() { Post(new { t = "vpn", state = vpnState, step = vpnStep, cc = vpnCc, ip = vpnIp, real = vpnReal, error = vpnError, live = vpnLive, list = vpnList }); }
        void SaveVpn() { Save("vpn.json", new { on = vpnWant, cc = vpnCc, way = vpnWay, wayAt = vpnWayAt, list = vpnList }); }
        double vpnWayAt; // когда прямой путь последний раз не сработал
        void SetVpn(string state, string error = "") { vpnState = state; vpnError = error; if (state == "error") Fault("VPN на " + vpnStep + "%: " + error); PostVpn(); if (state == "on" && tor != null) { Tor t = tor; Task.Run(() => torAge = t.Age()); } }
        volatile string torAge = "";

        void ReadVpn()
        {
            var d = Read<Dictionary<string, object>>("vpn.json"); if (d == null) return;
            vpnWant = Bool(d, "on", false); string cc = Str(d, "cc", ""), way = Str(d, "way", ""); object l;
            if (Regex.IsMatch(cc, "^([a-z]{2})?$")) vpnCc = cc; if (way == "obfs4" || way == "snowflake") vpnWay = way; vpnWayAt = Num(d, "wayAt", 0);
            if (d.TryGetValue("list", out l) && l is System.Collections.IEnumerable && !(l is string)) { string[] a = ((System.Collections.IEnumerable)l).OfType<string>().Where(x => Regex.IsMatch(x, "^[a-z]{2}$")).ToArray(); if (a.Length > 0) vpnList = a; }
            if (vpnWant) { MakeTor(); vpnState = "wait"; Through(true); netPause = true; } // собственные запросы браузера тоже сразу идут в Tor
        }
        void MakeTor() { if (tor != null) return; tor = new Tor(TorBin, Path.Combine(dir, "tor")); tor.Died += () => { try { BeginInvoke((Action)TorDied); } catch { } }; }

        // Обновления, раздачи и значки сайтов браузер загружает сам: им нужен тот же канал
        void Through(bool on) { if (webProxy == null) webProxy = WebRequest.DefaultWebProxy; WebRequest.DefaultWebProxy = on ? new WebProxy("127.0.0.1", tor.Tunnel) : webProxy; }

        async Task SetupVpn()
        {
            try
            {
                if (!vpnWant && shieldTask != null) await shieldTask;
                await AttachVpn(); await PointAt(vpnWant ? tor.Socks : 0); vpnLive = vpnWant;
            }
            catch (Exception ex) { if (vpnWant) SetVpn("error", ex.Message); else Toast("VPN не готов: " + ex.Message); }
            PostVpn(); if (vpnWant && vpnLive) Dial();
            try
            {
                if (shieldTask != null) await shieldTask; await OnlyOurs();
                string old = Path.Combine(dir, "vpn"); if (Directory.Exists(old)) Directory.Delete(old, true); // Proton VPN из прежних версий
            }
            catch { }
        }

        async Task AttachVpn()
        {
            string from = Path.Combine(root, "tor", "ext"), mark = Path.Combine(dir, "tor.txt");
            string stamp = from + "|" + string.Join("|", Directory.GetFiles(from).OrderBy(x => x).Select(x => new FileInfo(x).Length + ":" + File.GetLastWriteTimeUtc(x).Ticks)) + "|", was = File.Exists(mark) ? File.ReadAllText(mark) : "";
            CoreWebView2 k = await Keep(); var all = await k.Profile.GetBrowserExtensionsAsync();
            foreach (var x in all.Where(x => x.Name == "TenseiM VPN" && !exts.Any(y => y.Id == x.Id)).ToArray())
                if (vpnExt == null && x.Id == VpnId && was == stamp + x.Id) vpnExt = x;
                else
                {
                    // Пока своё расширение меняется на новое, чужие спят: иначе их запросы успели бы уйти мимо VPN
                    if (vpnWant) foreach (var y in all.Where(y => y.IsEnabled && exts.Any(z => z.Id == y.Id))) await y.EnableAsync(false);
                    k.Navigate("about:blank"); await x.RemoveAsync();
                }
            if (vpnExt == null)
            {
                vpnExt = await k.Profile.AddBrowserExtensionAsync(from);
                if (vpnExt.Id != VpnId) { await vpnExt.RemoveAsync(); vpnExt = null; throw new Exception("файлы VPN повреждены, установи TenseiM заново"); }
                File.WriteAllText(mark, stamp + vpnExt.Id);
            }
            if (!vpnExt.IsEnabled) await vpnExt.EnableAsync(true);
        }

        // Меняет путь сайтов и проверяет, что движок его действительно применил
        async Task PointAt(int port)
        {
            string why = "движок не ответил";
            for (int i = 0; i < 6; i++)
            {
                if (i > 0) await Task.Delay(400);
                try
                {
                    var d = await OnKeep("point(" + port + ")") as Dictionary<string, object>; if (d == null) continue;
                    if ((int)Num(d, "port", -1) == port && Str(d, "bad", "?") == "" && (port == 0 || Str(d, "rtc", "") == "disable_non_proxied_udp")) return;
                    why = "движок не принял настройку" + (Str(d, "bad", "") == "" ? "" : ": " + Str(d, "bad", ""));
                }
                catch (Exception ex) { why = ex.Message; }
            }
            throw new Exception(why);
        }

        // Ни одна вкладка не открывается, пока путь не направлен в Tor
        async Task WaitVpn()
        {
            if (vpnWant && !vpnLive && vpnSetup != null) await vpnSetup;
            if (vpnWant && !vpnLive && vpnState == "error") throw new Exception("VPN не включился. Нажми кнопку VPN наверху.");
        }

        // Приватным вкладкам расширения недоступны, поэтому у них свой движок, который умеет ходить только через Tor
        async Task<CoreWebView2Environment> EnvFor(bool priv)
        {
            if (!priv || !vpnLive) return env;
            if (privEnv == null)
            {
                var o = new CoreWebView2EnvironmentOptions { Language = Lang.Code, ScrollBarStyle = CoreWebView2ScrollbarStyle.FluentOverlay };
                o.AdditionalBrowserArguments = "--proxy-server=\"socks5://127.0.0.1:" + tor.Socks + "\" --proxy-bypass-list=\"<local>;127.0.0.1/8;[::1];10.0.0.0/8;172.16.0.0/12;192.168.0.0/16\" --host-resolver-rules=\"MAP * ~NOTFOUND , EXCLUDE 127.0.0.1\" --force-webrtc-ip-handling-policy --webrtc-ip-handling-policy=disable_non_proxied_udp";
#if TEST
                o.AdditionalBrowserArguments += " --remote-debugging-port=9334";
#endif
                var made = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dir, "engine-private"), o); if (privEnv == null) privEnv = made;
            }
            return privEnv;
        }
        int[] EngineIds() { var ids = env.GetProcessInfos().Select(p => p.ProcessId).ToList(); try { if (privEnv != null) ids.AddRange(privEnv.GetProcessInfos().Select(p => p.ProcessId)); } catch { } return ids.ToArray(); }

        // Приватные вкладки переезжают в другой движок: страницы откроются заново
        void MovePrivate()
        {
            foreach (Tab t in tabs.Where(x => x.Private && !x.Internal).ToArray()) { bool shown = OnView(t); if (t.View != null) Unload(t); if (shown) { t.Loading = true; t.Asleep = false; Open(t, t.Url); } }
        }

        async void VpnOn(string cc)
        {
            if (vpnState == "wait" || vpnState == "on") { if (cc != vpnCc) VpnRoute(cc); else PostVpn(); return; }
            if (Regex.IsMatch(cc, "^([a-z]{2})?$")) vpnCc = cc;
            vpnFalls = 0; SetVpn("wait");
            try { MakeTor(); if (vpnSetup != null) await vpnSetup; if (vpnExt == null) await AttachVpn(); if (vpnWant && !vpnLive) { await NetExts(true); await PointAt(tor.Socks); vpnLive = true; StartExt(); } }
            catch (Exception ex) { SetVpn("error", ex.Message); return; }
            Dial();
        }

        // Подключение. Если прямой путь закрыт, пробуем обходные.
        async void Dial()
        {
            int run = ++vpnRun; Tor t = tor; string cc = vpnLive ? vpnCc : "", failed = null; /* сайты ещё не идут через Tor: сначала сеть, потом страна */ vpnStep = 0; vpnIp = vpnReal = ""; SetVpn("wait");
            try
            {
                if (!File.Exists(Path.Combine(TorBin, "tor.exe"))) throw new Exception("нет файла tor.exe. Похоже, его удалил антивирус. Поставь TenseiM заново.");
                string way = null;
                bool direct = vpnWay == "" || Math.Abs(Now() - vpnWayAt) > 3 * 864e5; // раз в три дня снова пробуем прямой путь: обходной медленнее
                foreach (string w in new[] { direct ? "" : vpnWay, vpnWay, "", "obfs4", "snowflake" }.Distinct())
                {
                    for (int again = 0; again < 7; again++)
                    {
                        DateTime moved = DateTime.UtcNow; int step = 0, limit = w == "" ? 15 : w == "obfs4" ? 25 : 45; bool early = true;
                        await Task.Run(() => t.Start(cc, w));
                        while (run == vpnRun && t.Alive && step < 100 && (DateTime.UtcNow - moved).TotalSeconds < limit)
                        {
                            await Task.Delay(250); int now = await Task.Run(() => t.Step()); if (run != vpnRun) return;
                            if (now > step) { step = now; moved = DateTime.UtcNow; early = false; vpnStep = Math.Min(99, step); PostVpn(); }
                        }
                        if (run != vpnRun) return;
                        if (step >= 100) { way = w; break; }
                        if (t.Alive || !early) break;
                        await Task.Delay(3000); if (run != vpnRun) return; // прежний Tor ещё закрывается и держит папку
                    }
                    if (way != null) break;
                }
                if (way == null) throw new Exception(NetworkInterface.GetIsNetworkAvailable() ? "сеть не пускает в Tor даже в обход. Проверь дату и время на компьютере, обнови TenseiM или попробуй другую сеть, например с телефона" : "нет интернета");
                vpnWay = way; if (direct && way != "") vpnWayAt = Now();
                if (cc != vpnCc) await Task.Run(() => t.Route(vpnCc));
                if (!vpnLive) { await NetExts(true); if (run != vpnRun) return; await PointAt(t.Socks); if (run != vpnRun) { return; } vpnLive = true; }
                vpnWant = true; Through(true); SaveVpn(); MovePrivate(); PostVpn(); // сайты уже в безопасности, дальше уточняем адрес
                await Locate(t, run);
            }
            catch (Exception ex) { failed = ex.Message; }
            if (run != vpnRun) return;
            if (failed != null) { vpnRun++; await Task.Run(() => t.Stop()); SetVpn("error", failed); if (!vpnLive && netPause) try { await NetExts(false); } catch { } return; }
            vpnFalls = 0;
            try { string[] list = await Task.Run(() => t.Countries()); if (run == vpnRun && list.Length > 5) { vpnList = list; SaveVpn(); PostVpn(); } } catch { }
        }

        async Task Locate(Tor t, int run)
        {
            string[] at = null; string cc = vpnCc, bad = ""; DateTime began = DateTime.UtcNow;
            for (int i = 0; i < 4; i++)
            {
                bool other = i > 0 && at == null; at = null; Task<string[]> ask = Task.Run(() => t.Where(other)); // свой предел: у запроса через посредника он не срабатывает
                try { if (await Task.WhenAny(ask, Task.Delay(12000)) == ask) at = await ask; else bad = "нет ответа"; } catch (Exception ex) { bad = ex.Message; at = null; }
                if (run != vpnRun) return;
                if (at != null && (cc == "" || at[1] == cc) || (i > 0 || at != null) && (DateTime.UtcNow - began).TotalSeconds > 11) break;
                if (i < 3) { await Task.Run(() => t.Route(cc)); if (run != vpnRun) return; }
            }
            if (at == null) throw new Exception(cc == "" ? "Tor подключился, но сайты не отвечают (" + bad + ")" : "в этой стране сейчас нет свободного сервера, выбери другую");
            vpnIp = at[0]; vpnReal = at[1]; vpnStep = 100; SetVpn("on");
        }

        // Другая страна или новый адрес в той же
        async void VpnRoute(string cc)
        {
            if (!Regex.IsMatch(cc, "^([a-z]{2})?$")) return;
            vpnCc = cc; if (vpnState != "on") { SaveVpn(); if (vpnState == "error" && vpnLive || vpnState == "wait") Dial(); else PostVpn(); return; }
            int run = ++vpnRun; Tor t = tor; vpnStep = 100; vpnIp = vpnReal = ""; SetVpn("wait"); SaveVpn();
            try { await Task.Run(() => t.Route(cc)); await Locate(t, run); }
            catch (Exception ex) { if (run == vpnRun) SetVpn("error", ex.Message); }
        }

        async void VpnOff()
        {
            int run = ++vpnRun; bool was = vpnLive; vpnStep = -1; SetVpn("wait"); // -1: выключается
            try { if (vpnSetup != null) await vpnSetup; if (was) await PointAt(0); }
            catch (Exception ex) { if (run == vpnRun) SetVpn("error", "не удалось выключить: " + ex.Message); return; }
            vpnWant = vpnLive = false; StartExt(); vpnIp = vpnReal = ""; if (webProxy != null) Through(false); SaveVpn();
            if (was) MovePrivate();
            if (tor != null) { Tor t = tor; await Task.Run(() => t.Stop()); }
            if (run == vpnRun) SetVpn("off");
            if (run == vpnRun && netPause) try { await NetExts(false); } catch (Exception ex) { Toast("Расширения не проснулись: " + ex.Message); }
        }

        void TorDied()
        {
            if (IsDisposed || vpnState != "on" || tor.Alive) return; // во время подключения за этим следит Dial
            if (++vpnFalls > 3) { vpnRun++; SetVpn("error", "Tor несколько раз остановился"); return; }
            Dial();
        }
    }
}