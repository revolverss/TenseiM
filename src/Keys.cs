// Пароли от сайтов: свой список вместо хранилища движка, которое нельзя ни показать, ни пополнить.
// Файл шифрует Windows под учётной записью человека. Посмотреть, скопировать или выгрузить пароль можно только после подтверждения Windows.
// Сайт ничего не просит сам: код для полей живёт в отдельном мире, куда скрипты страницы не попадают, а пароль уходит только на тот адрес, для которого сохранён.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace TenseiM
{
    class PassBook
    {
        public class Row { public string Id = Guid.NewGuid().ToString("N"), Host = "", User = "", Word = ""; public bool Plain; public double At, Used; } // Word зашифрован и в памяти; Plain: сохранён на сайте без шифрования
        static readonly byte[] Salt = Encoding.UTF8.GetBytes("TenseiM.passwords.1");
        readonly string file; public readonly List<Row> Rows = new List<Row>(); public readonly HashSet<string> Never = new HashSet<string>(); public bool Broken, Busy;
        public PassBook(string dir) { file = Path.Combine(dir, "passwords.dat"); Read(); }

        static JavaScriptSerializer Js { get { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue }; } }
        public static string Hide(string s) { byte[] b = Encoding.UTF8.GetBytes(s); try { return Convert.ToBase64String(ProtectedData.Protect(b, Salt, DataProtectionScope.CurrentUser)); } finally { Array.Clear(b, 0, b.Length); } }
        public static string Show(string s) { return Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(s), Salt, DataProtectionScope.CurrentUser)); }

        void Read()
        {
            foreach (string f in new[] { file, file + ".bak" })
                try
                {
                    if (!File.Exists(f)) continue; byte[] raw = null;
                    for (int i = 0; raw == null; i++)
                        try { raw = File.ReadAllBytes(f); } // на миг занят антивирусом или копированием: ждём, а не берём старую копию
                        catch (Exception ex) { if (!(ex is IOException || ex is UnauthorizedAccessException)) throw; if (i >= 15) { Busy = Broken = true; return; } System.Threading.Thread.Sleep(120); }
                    var d = Js.Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(ProtectedData.Unprotect(raw, Salt, DataProtectionScope.CurrentUser)));
                    foreach (var r in ((System.Collections.IEnumerable)d["rows"]).OfType<Dictionary<string, object>>())
                        Rows.Add(new Row { Id = (string)r["i"], Host = (string)r["h"], User = (string)r["u"], Word = (string)r["p"], Plain = r.ContainsKey("n"), At = Convert.ToDouble(r["a"]), Used = Convert.ToDouble(r["l"]) });
                    foreach (object n in (System.Collections.IEnumerable)d["never"]) Never.Add(n + "");
                    Broken = false; return;
                }
                catch { Broken = true; Rows.Clear(); Never.Clear(); }
        }

        public static string BusyText { get { return "файл с паролями занят другой программой. Перезапусти TenseiM"; } }
        // clean: прежнюю копию тоже убираем, иначе удалённый пароль остался бы в ней
        public void Save(bool clean)
        {
            if (Busy) throw new Exception(BusyText); // сами пароли целы, поверх них не пишем
            byte[] raw = Encoding.UTF8.GetBytes(Js.Serialize(new { rows = Rows.Select(r => { var d = new Dictionary<string, object> { { "i", r.Id }, { "h", r.Host }, { "u", r.User }, { "p", r.Word }, { "a", r.At }, { "l", r.Used } }; if (r.Plain) d["n"] = 1; return d; }).ToArray(), never = Never.ToArray() }));
            byte[] b = ProtectedData.Protect(raw, Salt, DataProtectionScope.CurrentUser); string tmp = file + ".tmp";
            for (int i = 0; ; i++) try { Put(b, tmp); break; } catch (IOException) { if (i >= 8) throw; System.Threading.Thread.Sleep(120); } // на миг занят антивирусом
            if (clean) File.Delete(file + ".bak");
        }
        void Put(byte[] b, string tmp)
        {
            using (var s = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None)) { s.Write(b, 0, b.Length); s.Flush(true); }
            if (Broken) { foreach (string f in new[] { file, file + ".bak" }) if (File.Exists(f)) File.Move(f, f + ".bad-" + Boots.Stamp); Broken = false; } // непрочитанный файл откладываем, а не затираем
            if (File.Exists(file)) File.Replace(tmp, file, file + ".bak"); else File.Move(tmp, file);
        }

        public static string Site(string host) { host = (host ?? "").ToLowerInvariant(); return host.StartsWith("www.") ? host.Substring(4) : host; }
        public List<Row> For(string site, bool https) { return Rows.Where(r => r.Host == site && (https || r.Plain)).OrderByDescending(r => r.Used).ToList(); }
        // 1 добавлен, 2 обновлён, 0 такой уже есть
        public int Put(string site, string user, string pass, bool plain, double now)
        {
            Row r = Rows.FirstOrDefault(x => x.Host == site && string.Equals(x.User, user, StringComparison.OrdinalIgnoreCase));
            if (r == null) { Rows.Add(new Row { Host = site, User = user, Word = Hide(pass), Plain = plain, At = now, Used = now }); return 1; }
            r.Used = now; r.Plain = plain; if (Safely(r) == pass) return 0; r.Word = Hide(pass); r.At = now; return 2; // вошли по защищённому адресу: незащищённому пароль больше не отдаём
        }
        public static string Safely(Row r) { try { return Show(r.Word); } catch { return null; } }

        // Таблица из Chrome, Edge, Firefox, Opera, Bitwarden: у всех разные названия столбцов
        public static List<string[]> Csv(string s)
        {
            var res = new List<string[]>(); var row = new List<string>(); var b = new StringBuilder(); bool q = false; char cut = s.Split('\n')[0].Contains(',') ? ',' : ';';
            for (int i = 0; i < s.Length; i++)
            {
                char c = s[i];
                if (q) { if (c != '"') b.Append(c); else if (i + 1 < s.Length && s[i + 1] == '"') { b.Append(c); i++; } else q = false; }
                else if (c == '"') q = true;
                else if (c == cut) { row.Add(b.ToString()); b.Clear(); }
                else if (c == '\n') { row.Add(b.ToString().TrimEnd('\r')); b.Clear(); res.Add(row.ToArray()); row.Clear(); }
                else b.Append(c);
            }
            if (b.Length > 0 || row.Count > 0) { row.Add(b.ToString().TrimEnd('\r')); res.Add(row.ToArray()); }
            return res.Where(r => r.Any(x => x != "")).ToList();
        }
        public int[] Import(string text, double now) // добавлено, уже были, пропущено
        {
            var t = Csv(text.TrimStart('\ufeff')); int add = 0, had = 0, bad = 0; if (t.Count == 0) return null;
            var head = t[0].Select(x => x.Trim().ToLowerInvariant()).ToList(); Func<string, int> col = names => { foreach (string n in names.Split(' ')) { int i = head.IndexOf(n); if (i >= 0) return i; } return -1; };
            int u = col("url login_uri website origin hostname web_site"), n1 = col("username login_username login user email"), p = col("password login_password pass"); if (u < 0 || p < 0) return null;
            foreach (string[] r in t.Skip(1))
            {
                string url = u < r.Length ? r[u].Trim() : "", user = n1 >= 0 && n1 < r.Length ? r[n1] : "", pass = p < r.Length ? r[p] : ""; Uri x;
                if (url != "" && !url.Contains("://")) url = "https://" + url;
                if (pass == "" || !Uri.TryCreate(url, UriKind.Absolute, out x) || !Regex.IsMatch(x.Scheme, "^https?$") || x.Host == "") { bad++; continue; }
                string site = Site(x.IdnHost); if (Rows.Any(y => y.Host == site && string.Equals(y.User, user, StringComparison.OrdinalIgnoreCase))) { had++; continue; } // свой пароль не меняем
                Rows.Add(new Row { Host = site, User = user, Word = Hide(pass), Plain = x.Scheme == "http", At = now, Used = 0 }); add++;
            }
            return new[] { add, had, bad };
        }
        public string Export()
        {
            Func<string, string> q = s => "\"" + s.Replace("\"", "\"\"") + "\""; var b = new StringBuilder("name,url,username,password\r\n");
            foreach (Row r in Rows.OrderBy(r => r.Host)) { string p = Safely(r); if (p != null) b.Append(q(r.Host)).Append(',').Append(q((r.Plain ? "http://" : "https://") + r.Host + "/")).Append(',').Append(q(r.User)).Append(',').Append(q(p)).Append("\r\n"); }
            return b.ToString();
        }
    }

    // Подтверждение, что за компьютером хозяин: отпечаток, лицо или PIN, а если их нет, пароль Windows
    static class Human
    {
        [ComImport, Guid("39E050C3-4E74-441A-8DC0-B81104DF949C"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]
        interface IConsent { [return: MarshalAs(UnmanagedType.IUnknown)] object Ask(IntPtr hwnd, [MarshalAs(UnmanagedType.HString)] string text, [In] ref Guid iid); }
        [ComImport, Guid("fd596ffd-2318-558f-9dbe-d21df43764a5"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]
        interface IAnswer { void PutDone(IntPtr h); IntPtr GetDone(); int GetResults(); }
        [ComImport, Guid("00000036-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]
        interface IInfo { uint Id(); int Status(); int Error(); void Cancel(); void Close(); }
        [DllImport("combase.dll", PreserveSig = false)] static extern void RoGetActivationFactory([MarshalAs(UnmanagedType.HString)] string name, [In] ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o);

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct Info { public int Size; public IntPtr Parent; public string Message, Caption; public IntPtr Banner; }
        [DllImport("credui.dll", CharSet = CharSet.Unicode)] static extern int CredUIPromptForWindowsCredentialsW(ref Info i, int err, ref uint pkg, IntPtr inp, uint inSize, out IntPtr res, out uint size, ref bool save, int flags);
        [DllImport("credui.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredUnPackAuthenticationBufferW(int flags, IntPtr buf, uint size, StringBuilder user, ref int un, StringBuilder dom, ref int dn, StringBuilder pass, ref int pn);
        [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool LogonUserW(string user, string dom, string pass, int type, int prov, out IntPtr token);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        [DllImport("ole32.dll")] static extern void CoTaskMemFree(IntPtr p);

        static async Task<int> Hello(IntPtr hwnd, string why)
        {
            try
            {
                Guid f = typeof(IConsent).GUID, a = typeof(IAnswer).GUID; object o; RoGetActivationFactory("Windows.Security.Credentials.UI.UserConsentVerifier", ref f, out o);
                object op = ((IConsent)o).Ask(hwnd, why, ref a); while (((IInfo)op).Status() == 0) await Task.Delay(120);
                return ((IInfo)op).Status() == 1 ? ((IAnswer)op).GetResults() : 1; // 0 подтвердил, 1–3 на этом компьютере нечем проверить, 6 отменил
            }
            catch { return 1; }
        }

        static bool Password(IntPtr hwnd, string why)
        {
            string me = System.Security.Principal.WindowsIdentity.GetCurrent().User.Value; int err = 0;
            for (int go = 0; go < 3; go++)
            {
                var i = new Info { Parent = hwnd, Caption = "TenseiM", Message = why + ". Введи пароль Windows. Если его нет, оставь поле пустым" }; i.Size = Marshal.SizeOf(i); uint pkg = 0, size; IntPtr buf; bool save = false;
                if (CredUIPromptForWindowsCredentialsW(ref i, err, ref pkg, IntPtr.Zero, 0, out buf, out size, ref save, 0x200) != 0) return false; // 0x200: только тот, кто сейчас вошёл
                var u = new StringBuilder(514); var d = new StringBuilder(514); var p = new StringBuilder(514); int un = 514, dn = 514, pn = 514;
                try
                {
                    if (!CredUnPackAuthenticationBufferW(1, buf, size, u, ref un, d, ref dn, p, ref pn)) { err = 1326; continue; }
                    string user = u.ToString(), dom = d.Length > 0 ? d.ToString() : null; int cut = user.IndexOf('\\'); if (dom == null && cut > 0) { dom = user.Substring(0, cut); user = user.Substring(cut + 1); }
                    IntPtr t; if (LogonUserW(user, dom, p.ToString(), 3, 0, out t)) { try { using (var w = new System.Security.Principal.WindowsIdentity(t)) if (w.User.Value == me) return true; } finally { CloseHandle(t); } err = 1326; }
                    else { err = Marshal.GetLastWin32Error(); if (err == 1327 && p.Length == 0) return Same(user, dom, me); } // 1327: пароля у учётной записи нет
                }
                finally { for (int k = 0; k < size; k++) Marshal.WriteByte(buf, k, 0); CoTaskMemFree(buf); p.Clear(); }
            }
            return false;
        }
        static bool Same(string user, string dom, string me) { try { return new System.Security.Principal.NTAccount(dom ?? Environment.MachineName, user).Translate(typeof(System.Security.Principal.SecurityIdentifier)).Value == me; } catch { return false; } }

        static DateTime until;
        public static void Forget() { until = DateTime.MinValue; }
        public static async Task<bool> Ok(IntPtr hwnd, string why, bool always)
        {
            if (!always && DateTime.UtcNow < until) return true; int r;
#if TEST
            r = Environment.GetEnvironmentVariable("TENSEIM_OWNER") == "yes" ? 0 : 6; await Task.Delay(1);
#else
            r = await Hello(hwnd, why); if (r >= 1 && r <= 3) r = Password(hwnd, why) ? 0 : 6;
#endif
            if (r == 0) until = DateTime.UtcNow.AddMinutes(2); return r == 0;
        }
    }

    partial class Shell
    {
        PassBook vault; string csvFile;
        class Login { public string Token = Guid.NewGuid().ToString("N"), Host, User, Pass; public bool Plain; public DateTime At = DateTime.UtcNow; public Tab Tab; }
        Login login; readonly Dictionary<Tab, KeyValuePair<string, string>> named = new Dictionary<Tab, KeyValuePair<string, string>>(); // почта, введённая на первом шаге входа

        // Этот код страница не видит и вызвать не может: он выполняется в отдельном мире «tenseim»
        const string PwCode = @"(()=>{if(self!==top||!/^https?:$/.test(location.protocol)||self.__tmFill)return;
const say=o=>{try{__tmSay(JSON.stringify(Object.assign({o:location.origin},o)))}catch{}};
const seen=e=>{const r=e.getBoundingClientRect();return r.width>20&&r.height>8&&getComputedStyle(e).visibility!=='hidden'};
const all=(r,q)=>[...r.querySelectorAll(q)].filter(seen),words=r=>all(r,'input[type=password]'),box=e=>e.form||e.closest('form,[role=form]')||document;
const isUser=e=>e.matches('input')&&/^(text|email|tel)$/.test(e.type)&&(/username|email/.test(e.autocomplete)||e.type==='email'||/user|login|email|e-mail|phone|identifier/i.test(e.name+' '+e.id));
const userOf=p=>{const l=all(box(p),'input').filter(e=>/^(text|email|tel)$/.test(e.type));return l.find(e=>/username|email/.test(e.autocomplete))||l.filter(e=>e.compareDocumentPosition(p)&4).pop()||null};
const fresh=p=>p.autocomplete==='new-password'||words(box(p)).length>1;
const put=(e,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
self.__tmFill=(o,u,p,force)=>{if(location.origin!==o)return 0;const a=document.activeElement,l=words(document),f=a&&a.type==='password'?a:l.find(x=>a&&box(x)===box(a))||l[0],n=f?userOf(f):all(document,'input').find(isUser);let k=0;
 if(n&&u&&(force||!n.value)){put(n,u);k++}if(f&&(force||!f.value&&!fresh(f)&&(!n||!n.value||n.value===u))){put(f,p);k+=2;if(f===a)f.select()}return k};
let asked=0;document.addEventListener('focusin',e=>{const t=e.composedPath()[0];if(!e.isTrusted||!t.matches||!navigator.userActivation.hasBeenActive||Date.now()-asked<800)return;
 if(t.matches('input[type=password]')?!t.value&&!fresh(t):isUser(t)&&!t.value&&(words(document).length||/username/.test(t.autocomplete))){asked=Date.now();const n=t.type==='password'?userOf(t):t;say({k:'want',u:n?n.value:''})}},true);
let last='';const took=()=>{const l=words(document).filter(e=>e.value),n=all(document,'input').find(e=>isUser(e)&&e.value);if(!l.length){if(n&&n.value!==last){last=n.value;say({k:'name',u:last})}return}
 const p=l.length>2?l[1]:l.length===2&&l[0].value!==l[1].value?l[1]:l[0],u=userOf(p),s=JSON.stringify([u&&u.value,p.value]);if(s===last)return;last=s;say({k:'login',u:u?u.value:'',p:p.value})};
document.addEventListener('submit',took,true);document.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Enter'&&e.composedPath()[0].tagName==='INPUT')took()},true);
document.addEventListener('click',e=>{if(!e.isTrusted)return;const b=e.composedPath().find(x=>x.matches&&x.matches('button,input[type=submit],[role=button]'));if(b&&!b.matches('[aria-expanded],[type=reset]'))took()},true);
})()";

        async void PwWire(Tab t, CoreWebView2 c)
        {
            try
            {
                c.GetDevToolsProtocolEventReceiver("Runtime.bindingCalled").DevToolsProtocolEventReceived += (s, a) => { try { PwHear(t, c, js.Deserialize<Dictionary<string, object>>(a.ParameterObjectAsJson)); } catch (Exception ex) { Fault("Пароли: " + ex.GetType().Name); } };
                c.ContentLoading += async (s, a) => { if (!c.Source.StartsWith("http")) return; try { await c.CallDevToolsProtocolMethodAsync("Runtime.addBinding", js.Serialize(new { name = "__tmSay", executionContextId = await PwWorld(c) })); } catch { } }; // страница ушла раньше: следующая спросит снова
                Task one = c.CallDevToolsProtocolMethodAsync("Page.enable", "{}"), two = c.CallDevToolsProtocolMethodAsync("Page.addScriptToEvaluateOnNewDocument", js.Serialize(new { source = PwCode, worldName = "tenseim" }));
                await Task.WhenAll(one, two);
            }
            catch (Exception ex) { if (!t.Closed) Fault("Пароли: " + ex.GetType().Name); }
        }

        async Task<int> PwWorld(CoreWebView2 c)
        {
            var tree = js.Deserialize<Dictionary<string, object>>(await c.CallDevToolsProtocolMethodAsync("Page.getFrameTree", "{}"));
            string frame = Str((Dictionary<string, object>)((Dictionary<string, object>)tree["frameTree"])["frame"], "id", "");
            return (int)Num(js.Deserialize<Dictionary<string, object>>(await c.CallDevToolsProtocolMethodAsync("Page.createIsolatedWorld", js.Serialize(new { frameId = frame, worldName = "tenseim" }))), "executionContextId", 0);
        }

        async void PwHear(Tab t, CoreWebView2 c, Dictionary<string, object> m)
        {
            if (Str(m, "name", "") != "__tmSay" || t.Closed) return;
            var d = js.Deserialize<Dictionary<string, object>>(Str(m, "payload", "{}")); Uri u; if (!Uri.TryCreate(Str(d, "o", ""), UriKind.Absolute, out u)) return;
            string site = PassBook.Site(u.IdnHost), k = Str(d, "k", ""), user = Str(d, "u", ""), pass = Str(d, "p", ""); bool https = u.Scheme == "https";
            if (k == "want")
            {
                if (t.Private || !Bool(settings, "fillPw", true) || PassBook.Site(FullHost(c.Source)) != site) return; // в приватной вкладке только по кнопке
                KeyValuePair<string, string> n; if (user == "" && named.TryGetValue(t, out n) && n.Key == site) user = n.Value; // логин уже введён: подходит только его пароль
                var r = vault.For(site, https).FirstOrDefault(x => user == "" || string.Equals(x.User, user, StringComparison.OrdinalIgnoreCase)); if (r != null) await PwInto(c, (int)Num(m, "executionContextId", 0), Str(d, "o", ""), r, false);
            }
            else if (t.Private || !Bool(settings, "askPw", true) || user.Length > 300 || pass.Length > 1000) return;
            else if (k == "name") named[t] = new KeyValuePair<string, string>(site, user);
            else if (k == "login" && pass != "" && !vault.Never.Contains(site))
            {
                KeyValuePair<string, string> w; if (user == "" && named.TryGetValue(t, out w) && w.Key == site) user = w.Value;
                var had = vault.For(site, https).FirstOrDefault(r => string.Equals(r.User, user, StringComparison.OrdinalIgnoreCase) || user == "" && PassBook.Safely(r) == pass);
                if (had != null && PassBook.Safely(had) == pass) { had.Used = Now(); if (https && !Safe.Local(c.Source)) had.Plain = false; vault.Save(false); return; }
                var me = login = new Login { Host = site, User = user, Pass = pass, Plain = !https, Tab = t };
                // Спрашиваем, когда вход удался: поле для пароля пропало. Пароль с ошибкой сохранять незачем
                for (int i = 0; i < 12 && login == me; i++)
                {
                    await Task.Delay(i < 4 ? 700 : 1500); if (t.Closed || t.Core == null) break; if (t.Loading) continue;
                    string still; try { still = await t.Core.ExecuteScriptAsync("[...document.querySelectorAll('input[type=password]')].some(e=>e.offsetWidth>20)"); } catch { continue; }
                    if (still == "true") continue;
                    if (login == me) { var old = vault.Rows.Any(r => r.Host == site && string.Equals(r.User, user, StringComparison.OrdinalIgnoreCase)); Post(new { t = "pwAsk", token = me.Token, host = site, user = user, upd = old }); }
                    await Task.Delay(60000); break;
                }
                if (login == me) login = null;
            }
        }

        async Task<int> PwInto(CoreWebView2 c, int world, string origin, PassBook.Row r, bool force)
        {
            string p = PassBook.Safely(r); if (p == null) return -1;
            string a = await c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", js.Serialize(new { expression = "__tmFill(" + js.Serialize(origin) + "," + js.Serialize(r.User) + "," + js.Serialize(p) + "," + (force ? "true" : "false") + ")", contextId = world, returnByValue = true, userGesture = true }));
            Match m = Regex.Match(a, "\"value\":(\\d)"); int n = m.Success ? int.Parse(m.Groups[1].Value) : 0; if (n > 0) { r.Used = Now(); vault.Save(false); } return n;
        }

        int PwCount(Tab t) { if (vault == null || t == null || t.Internal || !t.Url.StartsWith("http")) return 0; return vault.For(PassBook.Site(FullHost(t.Url)), t.Url.StartsWith("https:")).Count; }
        static string Nice(string host) { try { return new System.Globalization.IdnMapping().GetUnicode(host); } catch { return host; } }
        void PwList() { Post(new { t = "pw", broken = vault.Broken, busy = vault.Busy, never = vault.Never.OrderBy(x => x).ToArray(), list = vault.Rows.OrderBy(r => r.Host).ThenBy(r => r.User).Select(r => new { id = r.Id, h = r.Host, s = Nice(r.Host), u = r.User, at = r.At, n = r.Plain }).ToArray() }); Dirty(); }

        async void PwCommand(string cmd, Dictionary<string, object> m, Tab t)
        {
            try
            {
                PassBook.Row r = m.ContainsKey("row") ? vault.Rows.FirstOrDefault(x => x.Id == Str(m, "row", "")) : null; if (m.ContainsKey("row") && r == null) { PwList(); return; }
                string act = Str(m, "act", "");
                if (vault.Busy && cmd != "pwList") throw new Exception(PassBook.BusyText);
                if (cmd == "pwList") PwList();
                else if (cmd == "pwAns")
                {
                    var l = login; if (l == null || l.Token != Str(m, "token", "")) return; login = null;
                    if (act == "yes") { int n = vault.Put(l.Host, l.User, l.Pass, l.Plain, Now()); vault.Save(false); Toast(n == 2 ? "Пароль обновлён" : "Пароль сохранён"); }
                    else if (act == "never") { vault.Never.Add(l.Host); vault.Save(false); }
                    PwList();
                }
                else if (cmd == "pwFill")
                {
                    if (t == null || t.Core == null || PassBook.Site(FullHost(t.Core.Source)) != r.Host || !r.Plain && !t.Core.Source.StartsWith("https:")) return;
                    int n = await PwInto(t.Core, await PwWorld(t.Core), new Uri(t.Core.Source).GetLeftPart(UriPartial.Authority), r, true); if (n == 0) Toast("На этой странице нет полей для входа"); else if (n < 0) Toast("Этот пароль не открыть: его сохранили в другой Windows. Войди на сайт заново, и я его запомню");
                }
                else if (cmd == "pwShow")
                {
                    if (!await Human.Ok(Handle, act == "copy" ? "Скопировать пароль" : "Показать пароль", false)) return;
                    string p = PassBook.Safely(r); if (p == null) { Toast("Этот пароль не открыть: его сохранили в другой Windows. Войди на сайт заново, и я его запомню"); return; }
                    if (act == "copy") { CopyOnce(p); Toast("Пароль скопирован. Через минуту он сам сотрётся из буфера"); } else Post(new { t = "pwOne", id = r.Id, pass = p, edit = act == "edit" });
                }
                else if (cmd == "pwSave")
                {
                    string site = Str(m, "host", "").Trim(), user = Str(m, "user", "").Trim(), pass = Str(m, "pass", ""); Uri u;
                    if (!Uri.TryCreate(site.Contains("://") ? site : "https://" + site, UriKind.Absolute, out u) || !Regex.IsMatch(u.Scheme, "^https?$") || u.Host == "" || !u.IdnHost.Contains(".") && u.IdnHost != "localhost") { Post(new { t = "pwNo", text = "Проверь адрес сайта" }); return; }
                    if (pass == "") { Post(new { t = "pwNo", text = "Впиши пароль" }); return; }
                    site = PassBook.Site(u.IdnHost); if (vault.Rows.Any(x => x != r && x.Host == site && string.Equals(x.User, user, StringComparison.OrdinalIgnoreCase))) { Post(new { t = "pwNo", text = "Для этого сайта такой логин уже есть" }); return; }
                    bool added = r == null; if (added) vault.Rows.Add(r = new PassBook.Row { Plain = u.Scheme == "http" }); r.Host = site; r.User = user; r.Word = PassBook.Hide(pass); r.At = Now();
                    try { vault.Save(true); } catch { if (added) vault.Rows.Remove(r); throw; } // не записалось: иначе вторая попытка ответит «такой логин уже есть»
                    Post(new { t = "pwDone" }); PwList();
                }
                else if (cmd == "pwDrop") { vault.Rows.Remove(r); vault.Save(true); PwList(); }
                else if (cmd == "pwNever") { vault.Never.Remove(Str(m, "host", "")); vault.Save(false); PwList(); }
                else if (cmd == "pwIn")
                {
                    using (var d = new OpenFileDialog { Filter = "Таблица с паролями|*.csv", Title = "Файл с паролями из другого браузера" })
                    {
                        if (d.ShowDialog(this) != DialogResult.OK) return; if (new FileInfo(d.FileName).Length > 20 << 20) { Post(new { t = "pwNo", text = "Это не файл с паролями" }); return; }
                        int[] n = vault.Import(File.ReadAllText(d.FileName), Now()); if (n == null) { Post(new { t = "pwNo", text = "Это не файл с паролями: не вижу в нём столбцов с адресом и паролем" }); return; }
                        if (n[0] > 0) vault.Save(false); csvFile = d.FileName; Post(new { t = "pwIn", add = n[0], had = n[1], bad = n[2], name = Path.GetFileName(d.FileName) }); PwList();
                    }
                }
                else if (cmd == "pwWipe") { if (csvFile != null) { File.Delete(csvFile); csvFile = null; Toast("Файл с паролями удалён"); } }
                else if (cmd == "pwOut")
                {
                    if (!await Human.Ok(Handle, "Выгрузить пароли в файл", true)) return;
                    using (var d = new SaveFileDialog { Filter = "Таблица с паролями|*.csv", FileName = "TenseiM passwords.csv", Title = "Куда сохранить пароли" }) if (d.ShowDialog(this) == DialogResult.OK) { File.WriteAllText(d.FileName, vault.Export(), new UTF8Encoding(false)); Toast("Готово. В этом файле пароли видны всем, так что удали его, когда перенесёшь"); }
                }
            }
            catch (Exception ex) { Toast("Не получилось с паролями: " + ex.Message); }
        }

        // Пароль не попадает в журнал буфера и на другие устройства, а через минуту стирается, если его ничем не заменили
        async void CopyOnce(string s)
        {
            var d = new DataObject(); d.SetText(s, TextDataFormat.UnicodeText); d.SetData("ExcludeClipboardContentFromMonitorProcessing", new MemoryStream(new byte[4]));
            foreach (string f in new[] { "CanIncludeInClipboardHistory", "CanUploadToCloudClipboard" }) d.SetData(f, new MemoryStream(new byte[4]));
#if TEST
            copied = s; await Task.Delay(1);
#else
            Clipboard.SetDataObject(d, true, 5, 60); await Task.Delay(60000);
            try { if (Clipboard.ContainsText() && Clipboard.GetText() == s) Clipboard.Clear(); } catch { }
#endif
        }
#if TEST
        string copied = "";
#endif

        // ---------- перевод страниц ----------
        void MenuWire(Tab t, CoreWebView2 c)
        {
            c.ContextMenuRequested += (s, a) =>
            {
                try
                {
                    var k = a.ContextMenuTarget; string words = k.HasSelection ? (k.SelectionText ?? "").Trim() : ""; bool page = !k.IsEditable && c.Source.StartsWith("http"); if (words == "" && !page) return;
                    var it = env.CreateContextMenuItem(words != "" ? "Перевести выделенное" : "Перевести страницу", null, CoreWebView2ContextMenuItemKind.Command); string url = c.Source;
                    it.CustomItemSelected += (x, y) => BeginInvoke((Action)(() => Post(new { t = "tr", id = t.Id, words = words })));
                    int at = 0; for (int i = 0; i < a.MenuItems.Count; i++) if (a.MenuItems[i].Kind == CoreWebView2ContextMenuItemKind.Separator) { at = i + 1; break; }
#if TEST
                    a.Handled = true; Post(new { t = "toast", text = "MENU " + it.Label }); return; // проверка не открывает меню на экране
#else
                    a.MenuItems.Insert(at, it); a.MenuItems.Insert(at + 1, env.CreateContextMenuItem("", null, CoreWebView2ContextMenuItemKind.Separator));
#endif
                }
                catch { }
            };
        }
        void Translate(Tab t, string words)
        {
            string go = "https://translate.google.com/";
            if (words != "") { if (words.Length > 4500) words = words.Substring(0, 4500); go += "?sl=auto&tl=" + Lang.Code + "&op=translate&text=" + Uri.EscapeDataString(words); }
            else
            {
                if (t == null || t.Core == null || !Regex.IsMatch(t.Url, "^https?://") || Safe.Local(t.Url)) { Toast("Эту страницу не перевести: переводчик видит только сайты из интернета"); return; }
                if (FullHost(t.Url).EndsWith(".translate.goog")) { Toast("Страница уже переведена"); return; }
                go += "translate?sl=auto&tl=" + Lang.Code + "&hl=" + Lang.Code + "&u=" + Uri.EscapeDataString(t.Url);
            }
            NewTab(go, t != null && t.Private, true, t);
        }
    }
}
