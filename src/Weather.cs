using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace TenseiM
{
    // Погода для верхней панели. Город человек вводит сам, место не определяем. На Open-Meteo уходят только название города и координаты.
    partial class Shell
    {
        async void WeatherCommand(Dictionary<string, object> m)
        {
            string act = Str(m, "act", ""); double seq = Num(m, "seq", 0);
            try
            {
                if (act == "find")
                {
                    string q = Cut(Str(m, "q", "").Trim(), 60); if (q.Length < 2) return;
                    string lang = Lang.Code == "ru" || Lang.Code == "uk" ? "ru" : "en"; // украинского у источника нет
                    var l = await Task.Run(() => News.Cities("https://geocoding-api.open-meteo.com/v1/search?count=6&format=json&language=" + lang + "&name=" + Uri.EscapeDataString(q)));
                    Post(new { t = "wx", act, seq, list = l });
                }
                else if (act == "get")
                {
                    double la = Num(m, "la", 999), lo = Num(m, "lo", 999); if (!(Math.Abs(la) <= 90 && Math.Abs(lo) <= 180)) return;
                    var c = CultureInfo.InvariantCulture;
                    var d = await Task.Run(() => News.Weather("https://api.open-meteo.com/v1/forecast?latitude=" + la.ToString("0.###", c) + "&longitude=" + lo.ToString("0.###", c)
                        + "&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&wind_speed_unit=ms&forecast_days=5&forecast_hours=12"));
                    Post(new { t = "wx", act, seq, data = d });
                }
            }
            catch { Post(new { t = "wx", act, seq, bad = true }); }
        }

        // Закрыть сразу несколько вкладок. Закреплённые остаются, открытая меняется один раз, а не прыгает по всем
        void CloseMany(Dictionary<string, object> m, Tab keep)
        {
            var ids = new HashSet<int>(); object l; if (m.TryGetValue("ids", out l) && l is System.Collections.IEnumerable && !(l is string)) foreach (object o in (System.Collections.IEnumerable)l) if (o is int) ids.Add((int)o);
            var gone = tabs.Where(x => ids.Contains(x.Id) && !x.Pinned && x != keep).ToArray(); if (gone.Length == 0) return;
            if (gone.Contains(active)) Activate(keep);
            foreach (Tab x in gone) CloseTab(x);
        }
    }
}
