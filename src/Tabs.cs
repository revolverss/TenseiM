using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace TenseiM
{
    // Свой вид вкладки (имя, значок, цвет) и группы. Хранятся вместе с вкладкой: переживают перезапуск, смену мира и круг перерождений.
    partial class Shell
    {
        static bool HexCol(string s) { return Regex.IsMatch(s, "^#[0-9a-fA-F]{6}$"); }

        static Dictionary<string, object> LookOf(object o)
        {
            var d = o as Dictionary<string, object>; if (d == null) return null; var r = new Dictionary<string, object>();
            string n = Cut(Str(d, "n", "").Trim(), 60), k = Str(d, "k", ""), v = Str(d, "v", ""), c = Str(d, "c", "");
            if (n != "") r["n"] = n; if (HexCol(c)) r["c"] = c;
            if ((k == "e" || k == "p" || k == "i") && v != "" && v.Length <= 60) { r["k"] = k; r["v"] = v; }
            return r.Count == 0 ? null : r;
        }
        static Dictionary<string, object> GroupOf(object o)
        {
            var d = o as Dictionary<string, object>; if (d == null || !WorldId(Str(d, "id", ""))) return null;
            string c = Str(d, "c", ""); return new Dictionary<string, object> { { "id", Str(d, "id", "") }, { "n", Cut(Str(d, "n", "").Trim(), 30) }, { "e", Cut(Str(d, "e", ""), 24) }, { "c", HexCol(c) ? c : "#6fb6ff" }, { "shut", Bool(d, "shut", false) } };
        }
        static string Gid(Tab t) { return t.Group == null ? "" : Str(t.Group, "id", ""); }
        static object Part(Dictionary<string, object> d, string k) { object o; return d.TryGetValue(k, out o) ? o : null; }
        static void Wear(Tab t, Dictionary<string, object> d) { t.Look = LookOf(Part(d, "look")); t.Group = t.Pinned ? null : GroupOf(Part(d, "group")); }

        // Вкладки одной группы всегда стоят рядом, закреплённые идут первыми и в группы не входят
        void Regroup()
        {
            if (!tabs.Any(x => x.Group != null)) return;
            var all = new List<Tab>(); var seen = new HashSet<string>();
            foreach (Tab t in tabs.OrderBy(x => x.Pinned ? 0 : 1).ToArray())
            {
                if (t.Pinned) t.Group = null; string g = Gid(t);
                if (g == "") all.Add(t); else if (seen.Add(g)) all.AddRange(tabs.Where(x => !x.Pinned && Gid(x) == g));
            }
            if (!all.SequenceEqual(tabs)) { tabs.Clear(); tabs.AddRange(all); }
        }

        void OrderTabs(Dictionary<string, object> m)
        {
            object l; if (!m.TryGetValue("ids", out l) || !(l is System.Collections.IEnumerable) || l is string) return;
            var at = new Dictionary<int, int>(); foreach (object o in (System.Collections.IEnumerable)l) if (o is int && !at.ContainsKey((int)o)) at[(int)o] = at.Count;
            var now = tabs.Select((x, i) => new { x, i }).OrderBy(q => at.ContainsKey(q.x.Id) ? at[q.x.Id] : 100000 + q.i).Select(q => q.x).OrderBy(x => x.Pinned ? 0 : 1).ToList();
            tabs.Clear(); tabs.AddRange(now);
            Tab t = tabs.FirstOrDefault(x => x.Id == (int)Num(m, "tab", -1)); if (t != null && !t.Pinned) t.Group = GroupOf(Part(m, "g"));
            Dirty();
        }

        void GroupCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""), gid = Str(m, "gid", ""); var g = GroupOf(Part(m, "g"));
            var ids = new HashSet<int>(); object l; if (m.TryGetValue("tabs", out l) && l is System.Collections.IEnumerable && !(l is string)) foreach (object o in (System.Collections.IEnumerable)l) if (o is int) ids.Add((int)o);
            if (act == "put" && g != null)
            {
                foreach (Tab t in tabs.Where(x => ids.Contains(x.Id)).ToArray())
                {
                    int last = tabs.FindLastIndex(x => x != t && Gid(x) == (string)g["id"]), me = tabs.IndexOf(t); t.Pinned = false; t.Group = g;
                    if (last >= 0) { tabs.RemoveAt(me); tabs.Insert(last > me ? last : last + 1, t); } // новенькая встаёт в конец группы
                }
            }
            else if (act == "out")
            {
                foreach (Tab t in tabs.Where(x => ids.Contains(x.Id) && x.Group != null).ToArray())
                {
                    string was = Gid(t); t.Group = null; int last = tabs.FindLastIndex(x => Gid(x) == was); int me = tabs.IndexOf(t);
                    if (last > me) { tabs.RemoveAt(me); tabs.Insert(last, t); } // встаёт сразу за своей бывшей группой
                }
            }
            else if (act == "edit" && g != null) foreach (Tab t in tabs.Where(x => Gid(x) == (string)g["id"])) t.Group = g;
            else if (act == "drop") foreach (Tab t in tabs.Where(x => Gid(x) == gid)) t.Group = null;
            else if (act == "close" && gid != "") foreach (Tab t in tabs.Where(x => Gid(x) == gid).ToArray()) CloseTab(t);
            else if (act == "new" && gid != "")
            {
                Tab last = tabs.LastOrDefault(x => Gid(x) == gid); if (last == null) return;
                var open = GroupOf(last.Group); open["shut"] = false; foreach (Tab x in tabs.Where(x => Gid(x) == gid)) x.Group = open;
                Tab n = NewTab("", false, false, last); n.Group = open; Activate(n);
            }
            Dirty();
        }
    }
}
