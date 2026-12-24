// Вход по почте и паролю. Код присылает почтовый скрипт AETHRON на Google, туда уходит только адрес почты.
// Пароль остаётся на этом компьютере: из него получается ключ, которым зашифрована синхронизация.
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace TenseiM
{
    static class Mail
    {
        // Адрес развёртывания из Google Apps Script, вид «AKfyc…». Это не секрет. Если его убрать, вход по почте в браузере не показывается.
        const string Deployment = "AKfycbzh2Aq1HfbaNyj0VQfi24g3hmC8plqc3uhgjuQaRXHDGbzQ11-4_vsvC-jIMH5DTMe9";
        static string Url
        {
            get
            {
#if TEST
                string t = Environment.GetEnvironmentVariable("TENSEIM_MAIL"); if (t != null) return t;
#endif
                return Regex.IsMatch(Deployment, "^[A-Za-z0-9_-]{30,120}$") ? "https://script.google.com/macros/s/" + Deployment + "/exec" : null;
            }
        }
        public static bool Ready { get { return Url != null; } }

        static Dictionary<string, object> Ask(object body)
        {
            try
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                var q = (HttpWebRequest)WebRequest.Create(Url); q.Method = "POST"; q.ContentType = "application/json"; q.UserAgent = "TenseiM"; q.Timeout = q.ReadWriteTimeout = 30000; q.ServicePoint.Expect100Continue = false;
                byte[] b = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(body)); q.ContentLength = b.Length; using (Stream s = q.GetRequestStream()) s.Write(b, 0, b.Length);
                using (WebResponse r = q.GetResponse()) using (var s = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) { char[] c = new char[16384]; int n = s.ReadBlock(c, 0, c.Length); return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(new string(c, 0, n)); }
            }
            catch (Exception) { throw new Exception("Почтовый сервис не отвечает. Проверь интернет и попробуй ещё раз"); }
        }
        static string S(Dictionary<string, object> d, string k) { object o; return d != null && d.TryGetValue(k, out o) ? o as string ?? "" : ""; }

        public static string Address(string s)
        {
            s = (s ?? "").Trim().ToLowerInvariant();
            if (s.Length > 254 || !Regex.IsMatch(s, @"^[a-z0-9_+.-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,63}$")) throw new Exception("Проверь адрес почты"); return s;
        }
        public static string Start(string mail, bool reg)
        {
            var r = Ask(new { action = "start", app = "tenseim", email = mail, register = reg }); string e = S(r, "error"), t = S(r, "ticket");
            if (e == "invalid") throw new Exception("Проверь адрес почты"); if (e == "limit") throw new Exception("На сегодня письма закончились. Попробуй завтра"); if (e == "wait") throw new Exception("Письмо уже ушло. Новое можно попросить через минуту");
            if (!Regex.IsMatch(t, "^[a-f0-9]{64}$")) throw new Exception("Письмо не отправилось. Попробуй ещё раз позже"); return t;
        }
        // Пусто: код верный. Иначе текст ошибки, dead: этот код больше не сработает
        public static string Check(string ticket, string code, out bool dead)
        {
            var r = Ask(new { action = "verify", ticket = ticket, code = code }); object ok, left; dead = false;
            if (r != null && r.TryGetValue("ok", out ok) && ok is bool && (bool)ok) return "";
            string e = S(r, "error"); if (e == "expired") { dead = true; return "Код больше не действует. Попроси новый"; } if (e != "wrong") return "Не получилось проверить код. Попробуй ещё раз";
            int n = r.TryGetValue("left", out left) && left is int ? (int)left : 0; if (n <= 0) { dead = true; return "Попытки кончились. Попроси новый код"; } return "Код не подошёл. Осталось попыток: " + n;
        }
    }

    partial class Shell
    {
        string accMail = "", accPhrase, accStep = "form", accErr = "", accTicket, accWait, accSecret; bool accReg, accBusy, accDead; double accUntil, accAgain; int accRun;
        static string AccPhrase(string mail, string pass) { return "acc:" + mail + "\n" + pass; }

        void ReadAcc()
        {
            var d = Read<Dictionary<string, object>>("account.json"); if (d == null) return; accPhrase = Vault.Show(Str(d, "key", "")); if (accPhrase == null) return;
            accMail = Str(d, "mail", ""); accReg = Bool(d, "reg", false); accStep = "in";
        }
        void PostAcc() { Post(new { t = "acc", step = accStep, mail = accStep == "code" ? accWait : accMail, reg = accReg, busy = accBusy, error = accErr, dead = accDead, until = accUntil, again = accAgain }); }

        async void AccCommand(string cmd, Dictionary<string, object> m)
        {
            if (!Mail.Ready || accBusy && cmd != "accCancel") return; int run = accRun; accErr = "";
            try
            {
                if (cmd == "accStart" && (accStep == "form"))
                {
                    string mail = Mail.Address(Str(m, "mail", "")), pass = Str(m, "password", ""); bool reg = Bool(m, "reg", false);
                    if (pass.Length > 128 || pass.Length < (reg ? 10 : 1)) throw new Exception(reg ? "В пароле должно быть хотя бы 10 знаков" : "Введи пароль");
                    accBusy = true; PostAcc(); string t = await Task.Run(() => Mail.Start(mail, reg)); if (run != accRun) return;
                    accWait = mail; accSecret = AccPhrase(mail, pass); accReg = reg; Sent(t);
                }
                else if (cmd == "accAgain" && accStep == "code" && Ms() >= accAgain) { accBusy = true; PostAcc(); string w = accWait; bool reg = accReg; string t = await Task.Run(() => Mail.Start(w, reg)); if (run != accRun) return; Sent(t); }
                else if (cmd == "accCode" && accStep == "code" && !accDead)
                {
                    string code = Regex.Replace(Str(m, "code", ""), @"\D", ""), tk = accTicket; if (code.Length != 6) throw new Exception("В коде шесть цифр");
                    if (Ms() > accUntil) { accDead = true; throw new Exception("Код больше не действует. Попроси новый"); }
                    accBusy = true; PostAcc(); bool dead = false; string e = await Task.Run(() => Mail.Check(tk, code, out dead)); if (run != accRun) return;
                    if (e != "") { accDead = dead; throw new Exception(e); }
                    accMail = accWait; accPhrase = accSecret; accSecret = accTicket = null; accStep = "folder"; SaveAcc(); SyncCommand("sync", m);
                }
                else if (cmd == "accPass" && accStep == "folder") { string pass = Str(m, "password", ""); if (pass == "" || pass.Length > 128) throw new Exception("Введи пароль"); accPhrase = AccPhrase(accMail, pass); SaveAcc(); }
                else if (cmd == "accLater" && accStep == "folder") accStep = "in";
                else if (cmd == "accFolder" && accStep == "in") { accStep = "folder"; SyncCommand("sync", m); }
                else if (cmd == "accCancel" && accStep == "code") { accRun++; accStep = "form"; accBusy = false; accSecret = accTicket = null; }
                else if (cmd == "accOut" && accMail != "") { bool wipe = Bool(m, "wipe", false); if (AccSync || wipe) SyncOff(false); if (wipe) WipeMine(); accRun++; accMail = ""; accPhrase = null; accStep = "form"; saver = saver.ContinueWith(_ => { try { File.Delete(Path.Combine(dir, "account.json")); } catch { } }); PostSync(); }
            }
            catch (Exception ex) { if (run == accRun) accErr = ex.Message.TrimEnd('.') + "."; }
            finally { if (run == accRun) accBusy = false; }
            PostAcc();
        }
        // «Выйти и стереть»: синхронизация уже выключена, поэтому на других компьютерах всё остаётся
        void WipeMine()
        {
            bookmarks = new List<Dictionary<string, object>>(); Save("bookmarks.json", bookmarks.ToArray()); Post(new { t = "bookmarks", list = bookmarks });
            history.Clear(); topCache = null; closed.Clear(); saveHistory = false; Save("history.json", history.ToArray()); DropTwin("bookmarks.json", "history.json", "session.json"); WipeFavs(); Post(new { t = "favsGone" });
            saver = saver.ContinueWith(_ => { try { if (Directory.Exists(CopyDir)) Directory.Delete(CopyDir, true); File.Delete(Path.Combine(dir, "bookmarks-before-sync.json")); } catch { } }, TaskScheduler.Default);
        }
        void Sent(string ticket) { accTicket = ticket; accStep = "code"; accDead = false; accUntil = Ms() + 600000; accAgain = Ms() + 60000; }
        void SaveAcc() { Save("account.json", new { mail = accMail, key = Vault.Hide(accPhrase), reg = accReg }); }
    }
}
