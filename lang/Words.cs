// Переводы подставляются при сборке: в работающем браузере нет ни поиска по словарю на каждом слове, ни лишней памяти.
// Словарь: блоки из трёх строк (русский, украинский, английский), между ними пустая строка. {0}, {1} в шаблонах: места, куда программа вставит значения.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;

public class Words
{
    public Dictionary<string, string[]> Dict = new Dictionary<string, string[]>();
    public SortedDictionary<string, string> Missing = new SortedDictionary<string, string>(StringComparer.Ordinal); // чего нет в словаре и где встретилось
    public List<string> Order = new List<string>(); public HashSet<string> Used = new HashSet<string>(); public List<string> Bad = new List<string>();
    string file = "";
    static readonly Regex Ru = new Regex("[А-Яа-яЁё]");
    static readonly string[] Codes = { "ru", "uk", "en" };

    public void Load(string path)
    {
        var block = new List<string>(); int n = 0;
        foreach (string l in File.ReadAllLines(path, Encoding.UTF8).Concat(new[] { "" }))
        {
            n++; if (l.StartsWith("#!")) continue;
            if (l != "") { block.Add(l.Replace("⏎", " ")); continue; }
            if (block.Count == 0) continue;
            if (block.Count != 3) throw new Exception(path + ":" + n + ": нужно три строки, а их " + block.Count + ": " + block[0]);
            string[] old; if (Dict.TryGetValue(block[0], out old) && (old[1] != block[1] || old[2] != block[2])) Bad.Add("Два перевода: " + block[0]);
            Dict[block[0]] = block.ToArray(); Check(block); block.Clear();
        }
    }
    void Check(List<string> b)
    {
        Func<string, string> marks = s => string.Join(",", Regex.Matches(s, @"\{\d+\}").Cast<Match>().Select(m => m.Value).Distinct().OrderBy(x => x));
        for (int i = 1; i < 3; i++) if (marks(b[i]) != marks(b[0])) Bad.Add("Потерялись вставки: " + b[i]);
        for (int i = 1; i < 3; i++) if ((b[i].StartsWith(" ") != b[0].StartsWith(" ")) || (b[i].EndsWith(" ") != b[0].EndsWith(" "))) Bad.Add("Пробел с краю: «" + b[0] + "» и «" + b[i] + "»");
        if (Regex.IsMatch(b[1], "[ыэёъЫЭЁЪ]")) Bad.Add("Русская буква в украинском: " + b[1]); if (Ru.IsMatch(b[2])) Bad.Add("Русская буква в английском: " + b[2]);
    }

    string Find(string key, int lang)
    {
        if (!Ru.IsMatch(key)) return null;
        string[] v; if (Dict.TryGetValue(key, out v)) { Used.Add(key); return v[lang]; }
        if (!Missing.ContainsKey(key)) { Missing[key] = file; Order.Add(key); } return null;
    }

    // ---------- JavaScript ----------
    string s; int p, lang; StringBuilder o;
    public string Js(string text, string code, string name) { file = name; s = text; p = 0; lang = Array.IndexOf(Codes, code); o = new StringBuilder(); JsCode(false); return o.ToString(); }
    static bool Word(char c) { return char.IsLetterOrDigit(c) || c == '_' || c == '$'; }
    bool RegexHere()
    {
        int i = o.Length - 1; while (i >= 0 && char.IsWhiteSpace(o[i])) i--; if (i < 0) return true; char c = o[i];
        if (Word(c)) { int e = i; while (i >= 0 && Word(o[i])) i--; return Regex.IsMatch(o.ToString(i + 1, e - i), "^(return|typeof|case|in|of|delete|void|else|do)$"); }
        return c != ')' && c != ']' && c != '}' && c != '"' && c != '\'' && c != '`';
    }
    void JsCode(bool inner)
    {
        int deep = 0;
        while (p < s.Length)
        {
            char c = s[p];
            if (c == '/' && p + 1 < s.Length && s[p + 1] == '/') { int e = s.IndexOf('\n', p); if (e < 0) e = s.Length; o.Append(s, p, e - p); p = e; }
            else if (c == '/' && p + 1 < s.Length && s[p + 1] == '*') { int e = s.IndexOf("*/", p) + 2; o.Append(s, p, e - p); p = e; }
            else if (c == '/' && RegexHere()) { int b = p++; bool set = false; for (; ; p++) { if (s[p] == '\\') p++; else if (s[p] == '[') set = true; else if (s[p] == ']') set = false; else if (s[p] == '/' && !set) { p++; break; } else if (s[p] == '\n') throw new Exception(file + ": непонятная косая черта: " + s.Substring(b, Math.Min(60, s.Length - b))); } o.Append(s, b, p - b); }
            else if (c == '\'' || c == '"') Quoted(c);
            else if (c == '`') Template();
            else if (c == '{') { deep++; o.Append(c); p++; }
            else if (c == '}') { if (inner && deep == 0) return; deep--; o.Append(c); p++; }
            else { o.Append(c); p++; }
        }
    }
    void Quoted(char q)
    {
        int b = ++p; while (s[p] != q) { if (s[p] == '\n') throw new Exception(file + ": строка не закрыта: " + s.Substring(b, 60)); if (s[p] == '\\') p++; p++; }
        string raw = s.Substring(b, p - b), t = Find(raw.Replace("\\'", "'").Replace("\\\"", "\""), lang); p++;
        o.Append(q).Append(t == null ? raw : t.Replace(q.ToString(), "\\" + q)).Append(q);
    }
    void Template()
    {
        p++; var key = new StringBuilder(); var parts = new List<string>(); StringBuilder all = o; string was = null;
        while (s[p] != '`')
        {
            if (s[p] == '\\') { key.Append(s, p, 2); p += 2; }
            else if (s[p] == '$' && s[p + 1] == '{') { p += 2; o = new StringBuilder(); JsCode(true); p++; key.Append('{').Append(parts.Count).Append('}'); parts.Add(o.ToString()); }
            else key.Append(s[p++]);
        }
        p++; o = all; was = key.ToString(); string t = Find(was, lang) ?? was;
        o.Append('`').Append(Regex.Replace(t, @"\{(\d+)\}", m => { int i = int.Parse(m.Groups[1].Value); return i < parts.Count ? "${" + parts[i] + "}" : m.Value; })).Append('`');
    }

    // ---------- HTML ----------
    public string Html(string text, string code, string name)
    {
        file = name; lang = Array.IndexOf(Codes, code); Func<string, string> f = x => Find(x, lang) ?? x;
        text = Regex.Replace(text, "(?<=(aria-label|placeholder|title)=\")[^\"]+(?=\")", m => f(m.Value));
        return Regex.Replace(text, "(?<=>)[^<>\n]*[А-Яа-яЁё][^<>\n]*(?=<)", m => { string x = m.Value.Trim(); return m.Value.Replace(x, f(x)); }).Replace("<html lang=\"ru\">", "<html lang=\"" + code + "\">");
    }

    // ---------- C# ----------
    // Каждая русская строка превращается в Lang.T("…"): язык известен до того, как программа покажет первое слово
    public List<string> CsKeys = new List<string>();
    public string Cs(string text, string name)
    {
        file = name; s = text; p = 0; o = new StringBuilder(); lang = 0;
        while (p < s.Length)
        {
            char c = s[p];
            if (c == '/' && s[p + 1] == '/') { int e = s.IndexOf('\n', p); if (e < 0) e = s.Length; o.Append(s, p, e - p); p = e; }
            else if (c == '/' && s[p + 1] == '*') { int e = s.IndexOf("*/", p) + 2; o.Append(s, p, e - p); p = e; }
            else if (c == '\'') { int b = p++; while (s[p] != '\'') { if (s[p] == '\\') p++; p++; } p++; o.Append(s, b, p - b); }
            else if (c == '@' && s[p + 1] == '"') { int b = p; p += 2; for (; ; p++) if (s[p] == '"') { if (p + 1 < s.Length && s[p + 1] == '"') p++; else break; } p++; o.Append(s, b, p - b); }
            else if (c == '"')
            {
                int b = ++p; while (s[p] != '"') { if (s[p] == '\\') p++; p++; }
                string raw = s.Substring(b, p - b); p++;
                int ls = o.ToString().LastIndexOf('\n') + 1; string line = o.ToString(ls, o.Length - ls);
                bool fix = Regex.IsMatch(line, @"\bconst\s+string\b[^;]*$|^\s*\[assembly|\bcase\s*$|/\*ru\*/\s*$");
                if (Ru.IsMatch(raw) && !fix) { Find(raw, 0); if (!CsKeys.Contains(raw)) CsKeys.Add(raw); o.Append("Lang.T(\"").Append(raw).Append("\")"); } else o.Append('"').Append(raw).Append('"');
            }
            else { o.Append(c); p++; }
        }
        return o.ToString();
    }
    public string CsTable()
    {
        var b = new StringBuilder("using System.Collections.Generic;\nnamespace TenseiM { static partial class Lang {\n");
        for (int i = 1; i < 3; i++)
        {
            b.Append("static Dictionary<string, string> ").Append(i == 1 ? "Uk" : "En").Append("() { return new Dictionary<string, string> {\n");
            foreach (string k in CsKeys) if (Dict.ContainsKey(k)) b.Append("{ \"").Append(k).Append("\", \"").Append(Dict[k][i]).Append("\" },\n");
            b.Append("}; }\n");
        }
        return b.Append("} }\n").ToString();
    }
    public void Finish() { foreach (string k in Dict.Keys) if (!Used.Contains(k)) Bad.Add("В коде больше нет: " + k); }
}
