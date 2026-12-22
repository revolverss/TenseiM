// VPN: официальное расширение Proton VPN. Скачивается по кнопке из магазина Chrome, подпись проверяется, окошко открывается под кнопкой.
// Логин и пароль Proton вводятся только на сайте Proton, TenseiM их не видит.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TenseiM
{
    // Файл расширения из магазина Chrome: адрес, проверка подписи, распаковка
    static class Crx
    {
        static HttpWebRequest Ask(string id)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            HttpWebRequest q = (HttpWebRequest)WebRequest.Create("https://clients2.google.com/service/update2/crx?response=redirect&prodversion=140.0&acceptformat=crx3&x=id%3D" + id + "%26uc");
            q.UserAgent = "TenseiM"; q.Timeout = 15000; q.ReadWriteTimeout = 30000; return q;
        }

        // Номер свежей версии виден в имени файла, сам файл для этого не скачивается
        public static Version Latest(string id)
        {
            HttpWebRequest q = Ask(id); q.Method = "HEAD";
            using (WebResponse r = q.GetResponse())
            {
                Match m = Regex.Match(r.ResponseUri.AbsolutePath, @"_(\d+)_(\d+)_(\d+)_(\d+)\.crx$");
                return m.Success ? new Version(int.Parse(m.Groups[1].Value), int.Parse(m.Groups[2].Value), int.Parse(m.Groups[3].Value), int.Parse(m.Groups[4].Value)) : null;
            }
        }

        public static byte[] Download(string id, Action<int> step)
        {
            using (WebResponse r = Ask(id).GetResponse()) using (Stream s = r.GetResponseStream()) using (MemoryStream m = new MemoryStream())
            {
                long size = r.ContentLength; byte[] b = new byte[65536]; int n, last = -1;
                while ((n = s.Read(b, 0, b.Length)) > 0)
                {
                    m.Write(b, 0, n); if (m.Length > 40 << 20) throw new Exception("файл слишком большой");
                    int p = size > 0 ? (int)(m.Length * 100 / size) : 0; if (p != last) step(last = p);
                }
                return m.ToArray();
            }
        }

        static int VarInt(byte[] b, ref int p) { int r = 0, s = 0; byte x; do { x = b[p++]; r |= (x & 127) << s; s += 7; } while ((x & 128) != 0 && s < 35); return r; }
        static IEnumerable<KeyValuePair<int, byte[]>> Fields(byte[] b)
        {
            int p = 0;
            while (p < b.Length)
            {
                int tag = VarInt(b, ref p); if ((tag & 7) != 2) throw new Exception("непонятный заголовок файла");
                int n = VarInt(b, ref p); if (n < 0 || n > b.Length - p) throw new Exception("файл повреждён");
                byte[] v = new byte[n]; Buffer.BlockCopy(b, p, v, 0, n); p += n; yield return new KeyValuePair<int, byte[]>(tag >> 3, v);
            }
        }
        static string IdOf(byte[] key) { using (SHA256 h = SHA256.Create()) return string.Concat(h.ComputeHash(key).Take(16).Select(x => "" + (char)('a' + (x >> 4)) + (char)('a' + (x & 15)))); }

        // Возвращает архив, только если он подписан ключом расширения с этим номером
        public static byte[] Verify(byte[] f, string id)
        {
            if (f.Length < 16 || Encoding.ASCII.GetString(f, 0, 4) != "Cr24" || BitConverter.ToInt32(f, 4) != 3) throw new Exception("это не файл расширения");
            int n = BitConverter.ToInt32(f, 8); if (n <= 0 || n > f.Length - 12) throw new Exception("файл повреждён");
            byte[] head = new byte[n]; Buffer.BlockCopy(f, 12, head, 0, n);
            byte[] zip = new byte[f.Length - 12 - n]; Buffer.BlockCopy(f, 12 + n, zip, 0, zip.Length);
            var all = Fields(head).ToArray(); byte[] signed = all.Where(x => x.Key == 10000).Select(x => x.Value).FirstOrDefault() ?? new byte[0];
            byte[] text = Encoding.ASCII.GetBytes("CRX3 SignedData\0").Concat(BitConverter.GetBytes(signed.Length)).Concat(signed).Concat(zip).ToArray();
            foreach (var proof in all.Where(x => x.Key == 2))
            {
                var parts = Fields(proof.Value).ToDictionary(x => x.Key, x => x.Value);
                if (!parts.ContainsKey(1) || !parts.ContainsKey(2) || parts[1].Length != 294 || IdOf(parts[1]) != id) continue;
                // Ключ RSA-2048 лежит в стандартной обёртке: 33 байта заголовка, 256 байт числа, последние 3 байта - показатель
                RSAParameters k = new RSAParameters { Modulus = parts[1].Skip(33).Take(256).ToArray(), Exponent = parts[1].Skip(291).ToArray() };
                using (var rsa = new RSACryptoServiceProvider(new CspParameters(24) { Flags = CspProviderFlags.CreateEphemeralKey }))
                {
                    rsa.ImportParameters(k);
                    if (rsa.VerifyData(text, CryptoConfig.MapNameToOID("SHA256"), parts[2])) return zip;
                }
            }
            throw new Exception("подпись файла не совпала");
        }

        public static void Unpack(byte[] zip, string to)
        {
            string full = Path.GetFullPath(to); if (Directory.Exists(full)) Directory.Delete(full, true);
            using (ZipArchive a = new ZipArchive(new MemoryStream(zip)))
                foreach (ZipArchiveEntry e in a.Entries)
                {
                    string rel = e.FullName.Replace('/', '\\'); if (rel.EndsWith("\\") || rel.StartsWith("_metadata\\")) continue;
                    string x = Path.GetFullPath(Path.Combine(full, rel)); if (!x.StartsWith(full + "\\")) throw new Exception("неожиданный файл в архиве");
                    Directory.CreateDirectory(Path.GetDirectoryName(x)); e.ExtractToFile(x, true);
                }
        }
        public static string VersionIn(string folder)
        {
            try { return (string)new JavaScriptSerializer { MaxJsonLength = 1 << 24 }.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(folder, "manifest.json")))["version"]; } catch { return null; }
        }
    }

    partial class Shell
    {
        const string VpnId = "jplgfhpmjnbigmhklmmbgecoobifkmpa", VpnHome = "chrome-extension://" + VpnId + "/";
        CoreWebView2BrowserExtension vpn; Form vpnWin; bool vpnBusy; DateTime vpnClosed;
        string VpnDir { get { return Path.Combine(dir, "vpn"); } }

        void PostVpn(string error = null, int step = -1) { Post(new { t = "vpn", have = vpn != null, busy = vpnBusy, step = step, error = error, open = vpnWin != null }); }

        string VpnFolder()
        {
            if (!Directory.Exists(VpnDir)) return null;
            return Directory.GetDirectories(VpnDir).Where(x => Crx.VersionIn(x) != null).OrderByDescending(x => new Version(Crx.VersionIn(x))).FirstOrDefault();
        }

        async Task SetupVpn()
        {
            try
            {
                if (shieldTask != null) await shieldTask; await OnlyOurs();
                string from = VpnFolder(), at = Path.Combine(VpnDir, "at.txt");
                vpn = (await ui.CoreWebView2.Profile.GetBrowserExtensionsAsync()).FirstOrDefault(x => x.Id == VpnId);
                if (from == null) { if (vpn != null) { await vpn.RemoveAsync(); vpn = null; } PostVpn(); return; }
                // Папку браузера перенесли или расширение пропало: подключаем заново, вход при этом сохраняется
                if (vpn == null || !File.Exists(at) || File.ReadAllText(at) != from) await AttachVpn(from);
                foreach (string old in Directory.GetDirectories(VpnDir)) if (old != from) try { Directory.Delete(old, true); } catch { }
                PostVpn();
                await FreshVpn(from);
            }
            catch (Exception ex) { PostVpn(); Toast("VPN не запустился: " + ex.Message); }
        }

        async Task AttachVpn(string from)
        {
            vpn = await ui.CoreWebView2.Profile.AddBrowserExtensionAsync(from);
            if (vpn.Id != VpnId) { await vpn.RemoveAsync(); vpn = null; throw new Exception("это не Proton VPN"); }
            File.WriteAllText(Path.Combine(VpnDir, "at.txt"), from);
        }

        // Раз в день смотрим, не вышла ли новая версия расширения
        async Task FreshVpn(string from)
        {
            string mark = Path.Combine(VpnDir, "checked.txt");
            if (File.Exists(mark) && (DateTime.UtcNow - File.GetLastWriteTimeUtc(mark)).TotalHours < 24) return;
            try
            {
                await Task.Delay(20000);
                Version now = await Task.Run(() => Crx.Latest(VpnId)), mine = new Version(Crx.VersionIn(from) + ".0");
                File.WriteAllText(mark, "" + now);
                if (now == null || now <= mine || vpnBusy || vpnWin != null || vpn == null) return;
                await AttachVpn(await FetchVpn(false));
            }
            catch { } // не вышло сейчас, попробуем в следующий запуск
        }

        async Task<string> FetchVpn(bool show)
        {
            string home = VpnDir;
            Action<int> step = p => { if (show) try { BeginInvoke((Action)(() => { if (vpnBusy) PostVpn(null, p); })); } catch { } };
            return await Task.Run(() =>
            {
                byte[] zip = Crx.Verify(Crx.Download(VpnId, step), VpnId); string tmp = Path.Combine(home, "new~");
                Directory.CreateDirectory(home); Crx.Unpack(zip, tmp); string v = Crx.VersionIn(tmp);
                if (v == null || !Regex.IsMatch(v, @"^\d+(\.\d+){1,3}$")) throw new Exception("непонятная версия расширения");
                string to = Path.Combine(home, v); if (Directory.Exists(to)) Directory.Delete(to, true);
                Directory.Move(tmp, to); return to;
            });
        }

        async void GetVpn()
        {
            if (vpnBusy || vpn != null) { PostVpn(); return; }
            vpnBusy = true; PostVpn(null, 0); string error = null;
            try { await AttachVpn(await FetchVpn(true)); }
            catch (Exception ex) { error = ex.Message; }
            vpnBusy = false; PostVpn(error);
        }

        async void DropVpn()
        {
            try { CloseVpn(); if (vpn != null) await vpn.RemoveAsync(); vpn = null; if (Directory.Exists(VpnDir)) Directory.Delete(VpnDir, true); PostVpn(); Toast("Proton VPN удалён, сайты открываются напрямую"); }
            catch (Exception ex) { PostVpn(); Toast("Не удалось удалить VPN: " + ex.Message); }
        }

        void CloseVpn() { if (vpnWin != null) vpnWin.Close(); }

        // x, y: правый верхний угол окошка в координатах интерфейса
        async void OpenVpn(double x, double y)
        {
            if (vpn == null) { PostVpn(); return; }
            if (vpnWin != null) { CloseVpn(); return; }
            if ((DateTime.UtcNow - vpnClosed).TotalMilliseconds < 350) return; // этот же щелчок по кнопке уже закрыл окошко
            Size size = new Size((int)(370 * dpr), (int)(600 * dpr));
            Point at = PointToScreen(new Point((int)(x * dpr) - size.Width, (int)(y * dpr)));
            at.X = Math.Max(Left + 8, at.X);
            Form f = vpnWin = new Form { FormBorderStyle = FormBorderStyle.None, ShowInTaskbar = false, StartPosition = FormStartPosition.Manual, Text = "Proton VPN", BackColor = Color.FromArgb(22, 20, 28), KeyPreview = true, Bounds = new Rectangle(at, size) };
            WebView2 v = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = f.BackColor };
            f.Controls.Add(v);
            f.HandleCreated += delegate { int round = 2; Native.DwmSetWindowAttribute(f.Handle, 33, ref round, 4); };
            f.Deactivate += delegate { if (vpnWin == f) f.Close(); };
            f.FormClosed += delegate { vpnWin = null; vpnClosed = DateTime.UtcNow; BeginInvoke((Action)(() => { v.Dispose(); f.Dispose(); })); PostVpn(); };
            v.KeyDown += (s, a) => { if (a.KeyCode == Keys.Escape) { a.Handled = true; f.Close(); } };
            f.Show(this); f.Bounds = new Rectangle(at, size); PostVpn();
            try
            {
                await v.EnsureCoreWebView2Async(env);
                if (vpnWin != f) return;
                CoreWebView2 c = v.CoreWebView2;
                c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.AreHostObjectsAllowed = false; c.Settings.IsZoomControlEnabled = false;
                // Вход и помощь Proton открываются обычной вкладкой TenseiM. Смену подключения сразу показываем на кнопке.
                await c.AddScriptToExecuteOnDocumentCreatedAsync("if(location.origin+'/'==='" + VpnHome + "'){const say=o=>chrome.webview.postMessage(o);chrome.tabs.create=(o,cb)=>{say({open:String(o&&o.url||'')});const r={id:-1};cb&&cb(r);return Promise.resolve(r)};chrome.proxy.settings.onChange.addListener(()=>say({changed:1}))}");
                Action<string> tab = u => { if (!u.StartsWith("https://")) return; BeginInvoke((Action)(() => { CloseVpn(); NewTab(u, false, true); })); };
                c.WebMessageReceived += (s, a) =>
                {
                    if (!a.Source.StartsWith(VpnHome)) return;
                    var m = js.Deserialize<Dictionary<string, object>>(a.WebMessageAsJson);
                    if (m.ContainsKey("changed")) PostVpn(); else tab(Str(m, "open", ""));
                };
                c.NewWindowRequested += (s, a) => { a.Handled = true; tab(a.Uri); };
                c.NavigationStarting += (s, a) => { if (!a.Uri.StartsWith(VpnHome)) { a.Cancel = true; tab(a.Uri); } };
                c.WindowCloseRequested += (s, a) => BeginInvoke((Action)(() => { if (vpnWin == f) f.Close(); }));
                c.Navigate(VpnHome + "popup.html");
                v.Focus();
            }
            catch (Exception ex) { if (vpnWin == f) { f.Close(); Toast("Окно VPN не открылось: " + ex.Message); } }
        }
    }
}
