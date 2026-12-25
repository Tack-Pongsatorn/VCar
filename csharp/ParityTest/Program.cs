// อ่านไฟล์ที่ make-cases.mjs สร้าง แล้วคำนวณซ้ำด้วย C# เทียบทุกกรณี
// รัน: dotnet run -c Release --project csharp/ParityTest -- <ไฟล์.jsonl>
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Dhammayatra.Fare;

static class Program
{
   static int fails;
   static readonly Dictionary<string, int> counts = new Dictionary<string, int>();

   static int Main(string[] args)
   {
      var origins = FareData.Origins;
      foreach (var raw in File.ReadLines(args[0]))
      {
         using (var doc = JsonDocument.Parse(raw))
         {
            var c = doc.RootElement;
            string k = c.GetProperty("k").GetString();
            counts[k] = counts.TryGetValue(k, out var n) ? n + 1 : 1;
            try { Check(k, c, origins); }
            catch (Exception ex) { Fail(raw, "exception: " + ex); }
         }
      }
      foreach (var kv in counts) Console.WriteLine($"{kv.Key}: {kv.Value}");
      Console.WriteLine(fails == 0 ? "ผ่านทุกกรณี" : $"ไม่ตรง {fails} กรณี");
      return fails == 0 ? 0 : 1;
   }

   static void Fail(string raw, string msg)
   {
      fails++;
      if (fails <= 15) Console.WriteLine("❌ " + msg + "\n   " + (raw.Length > 600 ? raw.Substring(0, 600) : raw));
   }

   static string Str(JsonElement e) => e.ValueKind == JsonValueKind.Null ? null : e.GetString();
   static List<string> Arr(JsonElement e) => e.ValueKind == JsonValueKind.Null ? null : e.EnumerateArray().Select(x => x.GetString()).ToList();
   static string B(bool b) => b ? "true" : "false";
   static FareMode? Mode(JsonElement e) => e.ValueKind == JsonValueKind.Null ? (FareMode?)null
      : e.GetString() == "roundtrip" ? FareMode.RoundTrip : FareMode.Overnight;
   static string Elig(Eligibility e) => e == Eligibility.Choose ? "choose" : e == Eligibility.Limited ? "limited" : "roundTripOnly";

   static void Check(string k, JsonElement c, IReadOnlyList<FareOrigin> origins)
   {
      string raw = c.GetRawText();
      var exp = c.GetProperty("exp");
      switch (k)
      {
         case "calc":
         {
            var fp = c.GetProperty("fp");
            var r = FareCalculator.Calculate(new FareRequest
            {
               Origin = origins[c.GetProperty("o").GetInt32()],
               VehicleType = c.GetProperty("vt").GetString(),
               Mode = Mode(c.GetProperty("mode")).Value,
               ActivityIds = Arr(c.GetProperty("ids")),
               RoundId = Str(c.GetProperty("round")),
               RoundStartDay = Str(c.GetProperty("start")),
               RoundEndDay = Str(c.GetProperty("end")),
               FuelPrice = fp.ValueKind == JsonValueKind.Null ? (double?)null : fp.GetDouble(),
            });
            string text = string.Join("\n", r.Lines.Select(l => string.Join("|", l.No, l.Label,
               l.Amount == null ? "null" : l.Amount.Value.ToString(), l.Formula, B(l.NoData), B(l.QuietZero))));
            var got = new Dictionary<string, string>
            {
               ["total"] = r.Total.ToString(),
               ["complete"] = B(r.Complete),
               ["sp"] = r.StandardPrice == null ? "null" : r.StandardPrice.Value.ToString(),
               ["trips"] = r.Trips.ToString(),
               ["nights"] = r.Nights.ToString(),
               ["ac"] = r.ActivityCount.ToString(),
               ["stay"] = string.Join(",", r.StayDays),
               ["days"] = string.Join(",", r.Days.Select(d => d.Date + ":" + string.Join("+", d.Activities.Select(a => a.Id)))),
               ["elig"] = Elig(r.Eligibility),
               ["amounts"] = string.Join(",", r.Lines.Select(l => l.No + ":" + (l.Amount == null ? "null" : l.Amount.Value.ToString()))),
               ["h"] = Sha1(text),
            };
            foreach (var kv in got)
            {
               var e = exp.GetProperty(kv.Key);
               string want = e.ValueKind == JsonValueKind.String ? e.GetString() : e.GetRawText();
               if (want != kv.Value)
               {
                  string detail = kv.Key == "h" ? "\n   JS:\n" + exp.GetProperty("text").GetString() + "\n   C#:\n" + text : "";
                  Fail(raw, $"calc {kv.Key}: JS={want} C#={kv.Value}{detail}");
                  return;
               }
            }
            return;
         }
         case "elig":
         {
            var o = origins[c.GetProperty("o").GetInt32()];
            string days = string.Join(",", FareCalculator.RoundTripDaysFor(o) ?? new string[0]);
            if (Elig(FareCalculator.EligibilityOf(o)) != exp.GetString() || days != c.GetProperty("days").GetString()) Fail(raw, "elig");
            return;
         }
         case "stay":
         {
            var s = FareCalculator.RoundStayForDates(FareCalculator.FindRound(c.GetProperty("round").GetString()), Arr(c.GetProperty("dates")));
            string got = s == null ? null : s.Start + "|" + s.End;
            if (got != Str(exp)) Fail(raw, "stay " + got);
            return;
         }
         case "valid":
         {
            var round = FareCalculator.FindRound(c.GetProperty("round").GetString());
            var dates = Arr(c.GetProperty("dates"));
            if (FareCalculator.IsValidChoiceSet(round, dates) != exp.GetBoolean()
               || FareCalculator.IsRoundTripChoiceSet(round, dates) != c.GetProperty("rt").GetBoolean()) Fail(raw, "valid");
            return;
         }
         case "toggle":
         {
            var got = FareCalculator.ToggleChoiceDate(FareCalculator.FindRound(c.GetProperty("round").GetString()),
               Arr(c.GetProperty("cur")), c.GetProperty("date").GetString(), c.GetProperty("checked").GetBoolean());
            if (string.Join(",", got) != string.Join(",", Arr(exp))) Fail(raw, "toggle " + string.Join(",", got));
            return;
         }
         case "cdates":
         {
            var got = FareCalculator.ChoiceDates(FareCalculator.FindRound(c.GetProperty("round").GetString()), Arr(c.GetProperty("ids")));
            if (string.Join(",", got) != string.Join(",", Arr(exp))) Fail(raw, "cdates " + string.Join(",", got));
            return;
         }
         case "validate":
         {
            var allowed = Arr(c.GetProperty("allowed"));
            string got = FareCalculator.ValidateSelection(Mode(c.GetProperty("mode")), Arr(c.GetProperty("ids")),
               Str(c.GetProperty("round")), Str(c.GetProperty("start")), Str(c.GetProperty("end")), allowed);
            if (got != Str(exp)) Fail(raw, "validate C#=" + got);
            return;
         }
         case "date":
         {
            string got = FareCalculator.FormatThaiDate(c.GetProperty("iso").GetString());
            if (got != exp.GetString()) Fail(raw, "date C#=" + got);
            return;
         }
         case "fmt":
         {
            string got = FareCalculator.Fmt(c.GetProperty("n").GetDouble());
            if (got != exp.GetString()) Fail(raw, "fmt C#=" + got);
            return;
         }
         default:
            Fail(raw, "ไม่รู้จักชนิด " + k);
            return;
      }
   }

   static string Sha1(string s)
   {
      using (var sha = SHA1.Create())
      {
         return string.Concat(sha.ComputeHash(Encoding.UTF8.GetBytes(s)).Select(b => b.ToString("x2")));
      }
   }
}
