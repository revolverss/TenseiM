// Защита: шифрованное соединение, чужие программы, разрешения сайтов, опасные файлы, запуск самого браузера.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TenseiM
{
    static class Safe
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool SetDllDirectory(string path);
        [DllImport("kernel32.dll")] static extern bool SetProcessMitigationPolicy(int kind, ref uint flags, IntPtr size);

        // Чужая программа могла подложить движку свои ключи запуска (например, удалённое управление) или свои библиотеки
        public static void Harden()
        {
            foreach (string x in Environment.GetEnvironmentVariables().Keys.Cast<string>().ToArray())
                if (x.StartsWith("WEBVIEW2_", StringComparison.OrdinalIgnoreCase)) Environment.SetEnvironmentVariable(x, null);
            try { SetDllDirectory(""); } catch { }
            try { uint images = 1 | 4; SetProcessMitigationPolicy(10, ref images, new IntPtr(4)); } catch { } // библиотеки не из сети, системные только из Windows
        }

        // Всё после --url это один адрес целиком: ссылка с кавычками не может добавить браузеру свои команды
        public static string LinkFrom(string line)
        {
            int at = line.IndexOf(" --url ", StringComparison.Ordinal); if (at < 0) return null;
            string s = line.Substring(at + 7).Trim(); if (s.StartsWith("\"")) s = s.Substring(1); if (s.EndsWith("\"")) s = s.Substring(0, s.Length - 1);
            return s.Replace("\"", "%22");
        }

        public static bool Remote(string path) { return path.StartsWith("\\\\") || path.StartsWith("//"); }

        // Снаружи принимаем только сайты и файлы с этого компьютера. Обращение к чужому серверу по file:// выдало бы ему пароль Windows.
        public static string Outside(string s)
        {
            s = (s ?? "").Trim(); if (s == "" || s.Length > 32000) return "";
            if (Regex.IsMatch(s, "^https?://", RegexOptions.IgnoreCase)) return s;
            if (Remote(s)) return "";
            Uri u;
            try { if (!Regex.IsMatch(s, "^[a-z][a-z0-9+.-]+:", RegexOptions.IgnoreCase)) return File.Exists(s) ? new Uri(Path.GetFullPath(s)).AbsoluteUri : s; } catch { return ""; }
            return Uri.TryCreate(s, UriKind.Absolute, out u) && u.IsFile && !u.IsUnc && u.Host == "" ? u.AbsoluteUri : "";
        }

        // Адреса домашней сети и этого компьютера шифрования обычно не имеют
        public static bool Local(string url)
        {
            Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u)) return false;
            string h = u.IdnHost.ToLowerInvariant().TrimEnd('.'); IPAddress ip;
            if (!IPAddress.TryParse(h.Trim('[', ']'), out ip)) return !h.Contains(".") || Regex.IsMatch(h, @"\.(local|localhost|lan|home|internal|test|home\.arpa)$");
            if (IPAddress.IsLoopback(ip)) return true;
            byte[] b = ip.GetAddressBytes();
            if (b.Length == 16) return (b[0] & 0xFE) == 0xFC || b[0] == 0xFE && (b[1] & 0xC0) == 0x80;
            return b[0] == 10 || b[0] == 192 && b[1] == 168 || b[0] == 172 && b[1] >= 16 && b[1] < 32 || b[0] == 169 && b[1] == 254;
        }

        static readonly HashSet<string> BadSchemes = new HashSet<string>(("ms-msdt search search-ms ms-search ms-officecmd ms-appinstaller ms-cxh ms-cxh-full ms-quick-assist ms-availablenetworks shell hcp ldap ldaps res mk its ms-its javascript vbscript jnlp jnlps ms-excel ms-powerpoint ms-access ms-publisher ms-visio ms-project file microsoft-edge").Split(' '));
        public static bool BadScheme(string uri) { int i = (uri ?? "").IndexOf(':'); return i > 0 && BadSchemes.Contains(uri.Substring(0, i).ToLowerInvariant()); }

        static readonly HashSet<string> Programs = new HashSet<string>(("exe msi msp mst com scr pif bat cmd ps1 psm1 vbs vbe js jse wsf wsh wsc hta cpl jar reg lnk url inf msc msix msixbundle appx appxbundle appinstaller application appref-ms gadget dll sys chm hlp scf library-ms search-ms settingcontent-ms rdp iso img vhd vhdx one docm dotm xlsm xltm xlam pptm potm ppam xll sldm diagcab theme themepack deskthemepack py pyw ahk").Split(' '));
        public static bool Program(string file) { return Programs.Contains(Path.GetExtension(file.TrimEnd(' ', '.')).TrimStart('.').ToLowerInvariant()); }
        public static bool Disguised(string file) { return Regex.IsMatch(Path.GetFileName(file), @"\.(jpe?g|png|gif|webp|mp4|mkv|avi|mp3|pdf|docx?|xlsx?|txt|zip|rar)[\s._]*\.[a-z0-9]{2,5}$", RegexOptions.IgnoreCase) || Regex.IsMatch(file, "[\u200e\u200f\u202a-\u202e\u2066-\u2069]"); }
    }

    partial class Shell
    {
        readonly HashSet<string> plain = new HashSet<string>(), badCert = new HashSet<string>();
        class Upgrade { public string Http, Https, Host; public ulong Nav, Was; public bool Over, Sent; }
        readonly Dictionary<Tab, Upgrade> upgrades = new Dictionary<Tab, Upgrade>();
        readonly Dictionary<string, DateTime> refused = new Dictionary<string, DateTime>();

        static string FullHost(string u) { Uri x; return Uri.TryCreate(u ?? "", UriKind.Absolute, out x) ? x.IdnHost.ToLowerInvariant() : ""; }

        // Сайт с плохим сертификатом остаётся в badCert до закрытия браузера. Вкладка показывает замок, только если движок
        // подтвердил исправный сертификат именно её страницы (Tab.CertOk). Другие вкладки, в том числе приватные, на это не влияют.
        internal static void CertAgain(CoreWebView2 c, Func<HashSet<string>> marked, Action<string> said)
        {
            string ask = ""; ulong now = 0; int turn = 0;
            c.NavigationStarting += (s, a) => { ask = ""; now = a.NavigationId; };
            c.ContentLoading += (s, a) => said(""); // новая страница: прежнее подтверждение к ней не относится
            c.GetDevToolsProtocolEventReceiver("Security.visibleSecurityStateChanged").DevToolsProtocolEventReceived += (s, a) =>
            {
                if (ask == "" || FullHost(c.Source) != ask) return;
                bool ok = false;
                try
                {
                    object v, state, cert, err; var all = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, object>>(a.ParameterObjectAsJson);
                    var x = all.TryGetValue("visibleSecurityState", out v) ? v as Dictionary<string, object> : null;
                    var y = x != null && x.TryGetValue("certificateSecurityState", out cert) ? cert as Dictionary<string, object> : null;
                    ok = y != null && x.TryGetValue("securityState", out state) && "secure".Equals(state) && !(y.TryGetValue("certificateNetworkError", out err) && !string.IsNullOrEmpty(err as string));
                }
                catch (Exception) { } // не поняли ответ: метка остаётся
                said(ok ? ask : "");
            };
            c.NavigationCompleted += async (s, a) =>
            {
                string h = FullHost(c.Source); // конец прежней загрузки приходит и после начала новой, поэтому сверяем номер
                if (a.NavigationId != now || !a.IsSuccess && a.HttpStatusCode == 0 || !c.Source.StartsWith("https:") || !marked().Contains(h)) return;
                int my = ++turn; ask = h;
                try
                {
                    await c.CallDevToolsProtocolMethodAsync("Security.disable", "{}"); await c.CallDevToolsProtocolMethodAsync("Security.enable", "{}");
                    await Task.Delay(1500); if (my == turn) { ask = ""; await c.CallDevToolsProtocolMethodAsync("Security.disable", "{}"); }
                }
                catch (Exception) { } // вкладку закрыли
            };
        }

        void Protect(Tab t, CoreWebView2 c)
        {
            c.Settings.IsReputationCheckingRequired = true; // SmartScreen: предупреждения о поддельных и заражённых сайтах
            c.NavigationStarting += (s, a) => Encrypt(t, c, a);
            c.NavigationCompleted += (s, a) =>
            {
                Upgrade g; if (!upgrades.TryGetValue(t, out g) || g.Over) return;
                if (a.NavigationId == g.Was) { BeginInvoke((Action)(() => Secure(t, c, g))); return; } // движок теряет новый адрес, если отдать его раньше, чем закончится отмена старого
                if (g.Nav == 0 || a.NavigationId != g.Nav) return;
                if (a.IsSuccess || a.HttpStatusCode > 0 || a.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled || a.WebErrorStatus == CoreWebView2WebErrorStatus.HostNameNotResolved || a.WebErrorStatus == CoreWebView2WebErrorStatus.Disconnected) { g.Over = true; upgrades.Remove(t); }
                else AskPlain(t, g);
            };
            c.ServerCertificateErrorDetected += (s, a) => { string h = FullHost(a.RequestUri); badCert.Add(h); CertDate(h, a); foreach (Tab x in tabs) if (x.CertOk == h) x.CertOk = ""; Dirty(); };
            CertAgain(c, () => badCert, h => { if (t.CertOk == h) return; t.CertOk = h; Dirty(); });
            c.LaunchingExternalUriScheme += (s, a) => { if (Safe.BadScheme(a.Uri)) { a.Cancel = true; Toast("Сайт пытался запустить опасную команду Windows. Остановлено"); } };
            c.PermissionRequested += (s, a) =>
            {
                // Без щелчка по странице такие запросы присылают только назойливые сайты
                if (a.IsUserInitiated) return;
                switch (a.PermissionKind)
                {
                    case CoreWebView2PermissionKind.Notifications:
                    case CoreWebView2PermissionKind.LocalFonts:
                    case CoreWebView2PermissionKind.WindowManagement:
                    case CoreWebView2PermissionKind.MidiSystemExclusiveMessages:
                    case CoreWebView2PermissionKind.MultipleAutomaticDownloads:
                        a.State = CoreWebView2PermissionState.Deny; a.SavesInProfile = false; a.Handled = true; break;
                }
            };
        }

        // Сайт по http:// сначала открываем по https://. Не вышло: спрашиваем, а не соединяемся молча без защиты.
        void Encrypt(Tab t, CoreWebView2 c, CoreWebView2NavigationStartingEventArgs a)
        {
            Upgrade g; bool have = upgrades.TryGetValue(t, out g);
            if (have && g.Nav == 0 && a.Uri == g.Https) { g.Nav = a.NavigationId; return; }
            if (!a.Uri.StartsWith("http:", StringComparison.OrdinalIgnoreCase)) { if (have && a.NavigationId != g.Nav) { g.Over = true; upgrades.Remove(t); } return; }
            string h = FullHost(a.Uri);
            if (!Bool(settings, "httpsOnly", true) || plain.Contains(h) || Safe.Local(a.Uri)) return;
            if (!a.IsRedirected && a.RequestHeaders.Contains("Content-Type")) return; // отправка формы: повтор потерял бы данные, движок сам предупреждает о ней
            a.Cancel = true; DateTime no;
            if (refused.TryGetValue(h, out no) && (DateTime.UtcNow - no).TotalSeconds < 20) return;
            if (have && g.Host == h) { if (!g.Over) { g.Http = a.Uri; BeginInvoke((Action)(() => AskPlain(t, g))); } return; } // https сам отправил обратно на http
            Uri u = new Uri(a.Uri); var to = new UriBuilder(u) { Scheme = "https", Port = u.IsDefaultPort ? 443 : u.Port };
            Upgrade n = upgrades[t] = new Upgrade { Http = a.Uri, Https = to.Uri.AbsoluteUri, Host = h, Was = a.NavigationId };
            BeginInvoke((Action)(async () =>
            {
                await Task.Delay(1500); Secure(t, c, n);
                await Task.Delay(6500); Upgrade now;
                if (!n.Over && upgrades.TryGetValue(t, out now) && now == n && t.Loading && !t.Closed && c.Source != n.Https) AskPlain(t, n); // сервер молчит
            }));
        }

        void Secure(Tab t, CoreWebView2 c, Upgrade g)
        {
            Upgrade now; if (g.Sent || g.Over || t.Closed || !upgrades.TryGetValue(t, out now) || now != g) return;
            g.Sent = true; try { if (t.Core != c) return; t.Loading = true; Dirty(); c.Navigate(g.Https); } catch { }
        }

        void AskPlain(Tab t, Upgrade g)
        {
            if (g.Over) return;
            g.Over = true; upgrades.Remove(t); t.Loading = false; Dirty();
            if (t.Closed || t.Core == null || IsDisposed) return;
            if (!OnView(t)) { Toast(g.Host + " не поддерживает защищённое соединение, страница остановлена"); refused[g.Host] = DateTime.UtcNow; return; }
            if (clockBad && badCert.Contains(g.Host)) { refused[g.Host] = DateTime.UtcNow; Toast(g.Host + " не открылся из-за даты на компьютере. Исправь её, и сайт заработает"); return; } // сайт защищённый, виноваты часы: открывать без защиты не предлагаем
            t.Core.Stop();
            if (Sure("Сайт без защиты", g.Host + " не поддерживает защищённое соединение.\n\nВсё, что ты там введёшь, могут увидеть или подменить посторонние. Не вводи там пароли и данные карты.\n\nВсё равно открыть?"))
            { plain.Add(g.Host); if (!t.Closed && t.Core != null) t.Core.Navigate(g.Http); }
            else refused[g.Host] = DateTime.UtcNow;
        }

        // Окно Windows, а не страница: сайт не может его нарисовать или нажать в нём кнопку. По умолчанию выбрано «Нет».
        bool Sure(string title, string text)
        {
#if TEST
            asked = title + "|" + text; string yes = Environment.GetEnvironmentVariable("TENSEIM_YES"); Toast("ВОПРОС " + title); return yes != null;
#else
            return MessageBox.Show(this, text, "TenseiM: " + title, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
#endif
        }
#if TEST
        string asked = "";
#endif

        bool MayRun(Download d, string file)
        {
            bool fake = Safe.Disguised(file); if (!fake && !Safe.Program(file)) return true;
            string from = d.Host == "" ? "" : "\nСкачан с сайта: " + d.Host;
            return Sure(fake ? "Файл притворяется другим" : "Запуск программы", Path.GetFileName(file) + from + "\n\n" + (fake ? "По имени это картинка или документ, а на самом деле совсем другой файл. Так часто прячут вирусы." : "Этот файл может что-то поменять в компьютере. Открывай, только если доверяешь сайту и сам его скачивал.") + "\n\nОткрыть?");
        }

        // В браузере живут только свой блокировщик, свой VPN и то, что человек поставил сам в настройках. Подложенное чужой программой удаляется.
        async Task OnlyOurs()
        {
            foreach (var x in await (await Keep()).Profile.GetBrowserExtensionsAsync())
                if (!exts.Any(y => y.Id == x.Id) && !Own(x.Id) && !BuiltIn.Contains(x.Id)) { string n = x.Name; try { await x.RemoveAsync(); } catch (Exception ex) { Fault("Лишнее расширение: " + ex.Message); continue; } Toast(n.StartsWith("Proton VPN") ? "Вместо Proton VPN теперь свой VPN: кнопка наверху" : "Удалено постороннее расширение: " + n); }
        }
        // Просмотр PDF и служебные части самого движка
        static readonly HashSet<string> BuiltIn = new HashSet<string> { "mhjfbmdgcfjbbpaeojofohoefgiehjai", "dgiklkfkllikcanfonkcabmbdfmgleag", "ghbmnnjooekpmoecnnnilnnbdlolhkhi" };
    }
}
