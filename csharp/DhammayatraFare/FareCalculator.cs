// ตัวคำนวณค่ารถงานธรรมยาตรา — สำเนาของ src/utils/dhammayatraFare.js (C# 7.3)
// ⚠️ แก้กติกาฝั่ง JS แล้วต้องแก้ที่นี่ตาม แล้วรัน csharp/ParityTest เทียบผล (ดู csharp/README.md)
//
// องค์ประกอบค่ารถ (เลขข้อตามเอกสาร):
//   1 ราคากลาง · 2 ค่าน้ำมันที่เพิ่มขึ้น · 3 ค่าวิ่งไกลขึ้น · 4 ค่าพักค้าง (ต่อคืน)
//   5 ค่าวิ่งรถจากวัดไปพื้นที่จัดกิจกรรม (พักค้าง เหมาครั้งเดียวต่อรอบ) · 6 ร่วม 2 กิจกรรมในวันเดียว
// ไป-กลับ : 1 + 2 + 3 (+ 6 ถ้าติ๊ก 2 กิจกรรมในวันนั้น)
// พักค้าง  : 1 + 2 + 3 + 4 × คืน + 5 + 6 × วันที่มี 2 กิจกรรม
//
// ตัวเลขคิดด้วย double ลำดับการคูณ/หารเหมือนฝั่ง JS ทุกจุด เพื่อให้ปัดเศษได้ผลเท่ากัน

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Dhammayatra.Fare
{
   public static class FareCalculator
   {
      /// <summary>ชื่อข้อ 3 ที่ผู้ใช้เห็น — OUT_OF_AREA_NAME</summary>
      public const string OutOfAreaName = "ค่าวิ่งรถจากจุดออกรถไปพื้นที่จัดกิจกรรม (กรณีวิ่งไกลขึ้นกว่ามาวัดพระธรรมกาย)";

      const string NoDataNote = " จึงไม่คิดในข้อนี้";
      const string FuelLabel = "ค่าน้ำมันที่เพิ่มขึ้น";

      static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
      static readonly string[] ThaiShortMonths =
      {
         "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
      };

      // ---------- ทั่วไป ----------

      /// <summary>"van" / "bus" — ประเภทรถไม่ถูกต้อง = ArgumentException</summary>
      public static string VehicleClassOf(string vehicleType)
      {
         string cls;
         if (vehicleType == null || !FareConfig.VehicleClass.TryGetValue(vehicleType, out cls))
         {
            throw new ArgumentException("ประเภทรถไม่ถูกต้อง: " + vehicleType);
         }
         return cls;
      }

      /// <summary>
      /// รวมไฟล์ราคากลาง + ไฟล์ระยะทาง เป็นรายการจุดออกรถ (1 แถวต่อ 1 จุดในไฟล์ราคากลาง) — buildOrigins
      /// ระยะมาวัด: ใช้ของไฟล์ราคากลางก่อน ไม่มีค่อยใช้ไฟล์ระยะทาง · ระยะไปพื้นที่จัดงาน: join จากไฟล์ระยะทางด้วย จังหวัด+อำเภอ
      /// </summary>
      public static List<FareOrigin> BuildOrigins(IEnumerable<PriceRow> priceRows, IEnumerable<DistanceRow> distanceRows)
      {
         var byAmphur = new Dictionary<string, DistanceRow>();
         foreach (var d in distanceRows) byAmphur[d.Province + "|" + d.Amphur] = d;
         var list = new List<FareOrigin>();
         foreach (var p in priceRows)
         {
            DistanceRow d;
            byAmphur.TryGetValue(p.Province + "|" + p.Amphur, out d);
            var prices = new Dictionary<string, double?>();
            foreach (var kv in FareConfig.StandardPriceColumn) prices[kv.Key] = p.Column(kv.Value);
            var venueKm = new Dictionary<string, double?>();
            foreach (var v in FareConfig.Venues.Keys)
            {
               string from;
               string col = FareConfig.VenueDistanceFrom.TryGetValue(v, out from) ? from : v;
               venueKm[v] = d == null ? null : d.Column(col);
            }
            list.Add(new FareOrigin
            {
               Province = p.Province,
               Amphur = p.Amphur,
               Point = p.Point,
               Prices = prices,
               ToWat = p.ToWat ?? (d == null ? null : d.ToWat),
               VenueKm = venueKm,
            });
         }
         return list;
      }

      /// <summary>ราคากลางของจุดออกรถตามประเภทรถ — null = ไม่มีข้อมูล</summary>
      public static double? FindStandardPrice(FareOrigin origin, string vehicleType)
      {
         VehicleClassOf(vehicleType);
         double? price;
         if (origin == null || origin.Prices == null || !origin.Prices.TryGetValue(vehicleType, out price)) return null;
         return price.HasValue && !double.IsNaN(price.Value) && !double.IsInfinity(price.Value) ? price : null;
      }

      /// <summary>อัตรางานบุญ (แทนราคากลางวันที่ 1 ม.ค.) — null ถ้าไม่มีราคากลาง</summary>
      public static BoonRate BoonRatePrice(FareOrigin origin, string vehicleType)
      {
         string cls = VehicleClassOf(vehicleType);
         double cap = FareConfig.BoonRateCap[cls];
         if (cls == FareConfig.ClassVan)
         {
            double? vanBase = FindStandardPrice(origin, FareConfig.BoonRateVanFrom);
            if (vanBase == null) return null;
            double raw = JsRound(vanBase.Value / FareConfig.BoonRateVanDivisor);
            return new BoonRate(Math.Min(raw, cap),
               "อัตรางานบุญ = ราคากลางรถบัสแอร์ 2 ชั้น " + Fmt(vanBase.Value) + " ÷ " + Num(FareConfig.BoonRateVanDivisor)
               + " = " + Fmt(raw) + " บาท"
               + (raw > cap ? " เกิน " + Fmt(cap) + " บาท ปรับเป็น " + Fmt(cap) + " บาท" : ""));
         }
         double? busBase = FindStandardPrice(origin, vehicleType);
         if (busBase == null) return null;
         return new BoonRate(Math.Min(busBase.Value, cap),
            "อัตรางานบุญ = ราคากลาง " + Fmt(busBase.Value) + " บาท"
            + (busBase.Value > cap ? " เกิน " + Fmt(cap) + " บาท ปรับเป็น " + Fmt(cap) + " บาท" : ""));
      }

      /// <summary>แบบการร่วมงานที่จุดออกรถนี้เลือกได้ (ตามจังหวัด)</summary>
      public static Eligibility EligibilityOf(FareOrigin origin)
      {
         if (origin == null) return Eligibility.Choose;
         IReadOnlyList<string> amphurs;
         if (origin.Province != null && FareConfig.BothModesAmphurs.TryGetValue(origin.Province, out amphurs)
            && amphurs.Contains(origin.Amphur)) return Eligibility.Choose;
         if (FareConfig.OvernightOnlyProvinces.Contains(origin.Province)) return Eligibility.Limited;
         return Eligibility.Choose;
      }

      /// <summary>วันที่มาแบบไป-กลับได้ — null = ทุกวันที่มีกิจกรรม</summary>
      public static IReadOnlyList<string> RoundTripDaysFor(FareOrigin origin)
      {
         return EligibilityOf(origin) == Eligibility.Limited ? FareConfig.RoundTripOpenDays : null;
      }

      /// <summary>วันที่ไม่มีกิจกรรมจัดรถ</summary>
      public static bool IsRestDay(string iso)
      {
         return !FareConfig.BookableActivities.Any(a => a.Date == iso);
      }

      /// <summary>"6 ม.ค. 70" (เหมือน Intl th-TH day numeric / month short / year 2-digit)</summary>
      public static string FormatThaiDate(string isoDate)
      {
         var d = ParseIso(isoDate);
         return d.Day.ToString(Inv) + " " + ThaiShortMonths[d.Month - 1] + " " + ((d.Year + 543) % 100).ToString("00", Inv);
      }

      /// <summary>จัดกิจกรรมที่เลือกเป็นรายวัน เรียงตามวันที่ (ตัด id ที่ซ้ำ / ไม่มีในตาราง ทิ้ง)</summary>
      public static List<DayActivities> GroupByDay(IEnumerable<string> activityIds)
      {
         var ids = new HashSet<string>(activityIds ?? Enumerable.Empty<string>());
         var order = new List<string>();
         var map = new Dictionary<string, List<FareActivity>>();
         foreach (var a in FareConfig.BookableActivities)
         {
            if (!ids.Contains(a.Id)) continue;
            List<FareActivity> list;
            if (!map.TryGetValue(a.Date, out list))
            {
               list = new List<FareActivity>();
               map[a.Date] = list;
               order.Add(a.Date);
            }
            list.Add(a);
         }
         return order.OrderBy(d => d, StringComparer.Ordinal)
            .Select(d => new DayActivities(d, map[d].ToArray()))
            .ToList();
      }

      // ---------- รอบพักค้าง ----------

      public static OvernightRound FindRound(string roundId)
      {
         return FareConfig.OvernightRounds.FirstOrDefault(r => r.Id == roundId);
      }

      /// <summary>ตัวเลือก "มาถึงวันไหน"</summary>
      public static List<string> RoundStartOptions(OvernightRound round)
      {
         if (round == null) return new List<string>();
         var list = new List<string>(round.OptionalBefore);
         list.Add(round.Days[0]);
         return list;
      }

      /// <summary>ตัวเลือก "อยู่ถึงวันไหน" (วันที่ไม่มีกิจกรรมเลือกเป็นวันกลับไม่ได้)</summary>
      public static List<string> RoundEndOptions(OvernightRound round)
      {
         if (round == null) return new List<string>();
         var list = new List<string> { round.Days[round.Days.Count - 1] };
         list.AddRange(round.OptionalAfter.Where(d => !IsRestDay(d)));
         return list;
      }

      public static IReadOnlyList<StayRange> RoundStayOptions(OvernightRound round)
      {
         return round == null ? (IReadOnlyList<StayRange>)new StayRange[0] : round.Stays;
      }

      static bool IsStayOption(OvernightRound round, string startDay, string endDay)
      {
         return round.Stays.Any(s => s.Start == startDay && s.End == endDay);
      }

      static DateTime ParseIso(string iso)
      {
         return DateTime.ParseExact(iso, "yyyy-MM-dd", Inv, DateTimeStyles.None);
      }

      /// <summary>วันที่ต่อเนื่องตามปฏิทินตั้งแต่ start ถึง end (YYYY-MM-DD)</summary>
      static List<string> DatesBetween(string start, string end)
      {
         var outList = new List<string>();
         var e = ParseIso(end);
         for (var d = ParseIso(start); d <= e; d = d.AddDays(1)) outList.Add(d.ToString("yyyy-MM-dd", Inv));
         return outList;
      }

      /// <summary>รอบที่มี Stays: หาช่วงวันพักจากวันที่ติ๊ก (ครอบวันแรก–วันสุดท้าย · มาถึงวันกิจกรรมแรกก่อน แล้วสั้นที่สุด)</summary>
      public static StayRange RoundStayForDates(OvernightRound round, IEnumerable<string> dates)
      {
         if (round == null || round.Stays.Count == 0 || dates == null) return null;
         var sorted = dates.OrderBy(d => d, StringComparer.Ordinal).ToList();
         if (sorted.Count == 0) return null;
         string lo = sorted[0];
         string hi = sorted[sorted.Count - 1];
         return round.Stays
            .Where(st => string.CompareOrdinal(st.Start, lo) <= 0 && string.CompareOrdinal(st.End, hi) >= 0)
            .OrderByDescending(st => st.Start == lo ? 1 : 0)
            .ThenBy(st => DatesBetween(st.Start, st.End).Count)
            .FirstOrDefault();
      }

      /// <summary>กิจกรรมให้ติ๊กของรอบที่มี Stays (กิจกรรมจัดรถ + กิจกรรมเสริม) เรียงตามวัน</summary>
      public static List<FareActivity> RoundChoiceActivities(OvernightRound round)
      {
         if (round == null || round.Stays.Count == 0) return new List<FareActivity>();
         string from = round.Stays[0].Start;
         string to = round.Stays[0].End;
         foreach (var st in round.Stays)
         {
            if (string.CompareOrdinal(st.Start, from) < 0) from = st.Start;
            if (string.CompareOrdinal(st.End, to) > 0) to = st.End;
         }
         var range = DatesBetween(from, to);
         var extras = FareConfig.ExtraDayActivities
            .Where(kv => range.Contains(kv.Key))
            .Select(kv => new FareActivity("extra-" + kv.Key, kv.Key, kv.Value.Key, kv.Value.Value, null, true));
         return extras.Concat(FareConfig.BookableActivities.Where(a => range.Contains(a.Date)))
            .OrderBy(a => a.Date, StringComparer.Ordinal)
            .ToList();
      }

      static string SetKey(IEnumerable<string> dates)
      {
         return string.Join(",", dates.Distinct().OrderBy(d => d, StringComparer.Ordinal));
      }

      /// <summary>ชุดวันที่ติ๊กนี้พักค้างได้ไหม (ตาม ChoiceSets · ไม่กำหนด = ทุกชุดที่หาช่วงพักได้)</summary>
      public static bool IsValidChoiceSet(OvernightRound round, IEnumerable<string> dates)
      {
         if (round == null) return false;
         var list = dates.ToList();
         if (round.ChoiceSets.Count == 0) return RoundStayForDates(round, list) != null;
         string key = SetKey(list);
         return round.ChoiceSets.Any(set => SetKey(set) == key);
      }

      /// <summary>ชุดที่ติ๊กแล้วเป็นแบบไป-กลับ (เช่น รอบ 21–24 ติ๊ก 24 อย่างเดียว) — ให้บอกผู้ใช้เลือกไป-กลับ ไม่คำนวณ</summary>
      public static bool IsRoundTripChoiceSet(OvernightRound round, IEnumerable<string> dates)
      {
         var list = dates == null ? new List<string>() : dates.ToList();
         if (round == null || list.Count == 0) return false;
         string key = SetKey(list);
         return round.RoundTripSets.Any(set => SetKey(set) == key);
      }

      /// <summary>
      /// ติ๊ก/เอาติ๊กออกหนึ่งวัน แล้วคืนชุดวันที่ใช้ได้ (เรียงแล้ว)
      ///   ติ๊ก: เพิ่มวันนั้น + AutoTick ถ้ายังไม่ใช่ชุดที่ใช้ได้ ใช้ชุดเล็กสุดที่ครอบ
      ///   เอาออก: ถ้าที่เหลือไม่ใช่ชุดที่ใช้ได้ ใช้ชุดใหญ่สุดที่อยู่ในที่เหลือ ไม่มีเลย = ล้างทั้งหมด
      /// </summary>
      public static List<string> ToggleChoiceDate(OvernightRound round, IEnumerable<string> currentDates, string date, bool isChecked)
      {
         var cur = new List<string>();
         foreach (var d in currentDates ?? Enumerable.Empty<string>()) AddUnique(cur, d);
         var sets = round.ChoiceSets.Concat(round.RoundTripSets).ToList();
         Func<List<string>, bool> ok = ds => IsValidChoiceSet(round, ds) || IsRoundTripChoiceSet(round, ds);
         if (isChecked)
         {
            AddUnique(cur, date);
            IReadOnlyList<string> more;
            if (round.AutoTick.TryGetValue(date, out more)) foreach (var d in more) AddUnique(cur, d);
            if (round.ChoiceSets.Count == 0 || ok(cur)) return Sorted(cur);
            var cover = sets.Where(set => cur.All(set.Contains)).OrderBy(set => set.Count).ToList();
            return cover.Count > 0 ? Sorted(cover[0]) : Sorted(cur);
         }
         cur.Remove(date);
         if (round.ChoiceSets.Count == 0 || cur.Count == 0 || ok(cur)) return Sorted(cur);
         var inside = sets.Where(set => set.All(cur.Contains)).OrderByDescending(set => set.Count).ToList();
         return inside.Count > 0 ? Sorted(inside[0]) : new List<string>();
      }

      /// <summary>วันที่ของกิจกรรมที่ติ๊ก (รวมกิจกรรมเสริม) ไม่ซ้ำ เรียงตามลำดับที่ติ๊ก</summary>
      public static List<string> ChoiceDates(OvernightRound round, IEnumerable<string> activityIds)
      {
         var byId = new Dictionary<string, string>();
         foreach (var a in RoundChoiceActivities(round)) byId[a.Id] = a.Date;
         var outList = new List<string>();
         foreach (var id in activityIds ?? Enumerable.Empty<string>())
         {
            string date;
            if (id != null && byId.TryGetValue(id, out date) && !string.IsNullOrEmpty(date)) AddUnique(outList, date);
         }
         return outList;
      }

      /// <summary>วันที่พักทั้งหมด (ต่อเนื่องตามปฏิทิน) — ค่าว่าง/ไม่อยู่ในตัวเลือก = วันแรก/วันสุดท้ายที่บังคับ</summary>
      public static List<string> RoundStayDays(OvernightRound round, string startDay = null, string endDay = null)
      {
         if (round == null) return new List<string>();
         string start = round.Days[0];
         string end = round.Days[round.Days.Count - 1];
         if (round.Stays.Count > 0)
         {
            if (IsStayOption(round, startDay, endDay))
            {
               start = startDay;
               end = endDay;
            }
         }
         else
         {
            if (RoundStartOptions(round).Contains(startDay)) start = startDay;
            if (RoundEndOptions(round).Contains(endDay)) end = endDay;
         }
         return DatesBetween(start, end);
      }

      /// <summary>id กิจกรรมจัดรถทั้งหมดในวันที่พัก</summary>
      public static List<string> RoundActivityIds(OvernightRound round, string startDay = null, string endDay = null)
      {
         var stay = RoundStayDays(round, startDay, endDay);
         return FareConfig.BookableActivities.Where(a => stay.Contains(a.Date)).Select(a => a.Id).ToList();
      }

      /// <summary>
      /// ตรวจที่ผู้ใช้เลือก — คืนข้อความ error ภาษาไทย หรือ null ถ้าเลือกครบ
      /// ไป-กลับใช้ activityIds · พักค้างใช้ roundId (+ วันมาถึง/วันกลับ) · allowedDays = RoundTripDaysFor(origin)
      /// </summary>
      public static string ValidateSelection(FareMode? mode, IList<string> activityIds, string roundId,
         string roundStartDay = null, string roundEndDay = null, IReadOnlyList<string> allowedDays = null)
      {
         if (mode == null) return "กรุณาเลือกแบบการร่วมงาน";
         if (mode == FareMode.Overnight)
         {
            var round = FindRound(roundId);
            if (round == null) return "กรุณาเลือกรอบพักค้าง";
            if (round.Stays.Count > 0)
            {
               if ((!string.IsNullOrEmpty(roundStartDay) || !string.IsNullOrEmpty(roundEndDay))
                  && !IsStayOption(round, roundStartDay, roundEndDay)) return "ช่วงวันที่ไม่อยู่ในรอบนี้";
               if (activityIds != null && activityIds.Count > 0 && !IsValidChoiceSet(round, ChoiceDates(round, activityIds)))
               {
                  return "กิจกรรมที่เลือกพักค้างแบบนี้ไม่ได้";
               }
               return null;
            }
            if (!string.IsNullOrEmpty(roundStartDay) && !RoundStartOptions(round).Contains(roundStartDay)) return "วันที่มาถึงไม่อยู่ในรอบนี้";
            if (!string.IsNullOrEmpty(roundEndDay) && !RoundEndOptions(round).Contains(roundEndDay)) return "วันที่อยู่ถึงไม่อยู่ในรอบนี้";
            return null;
         }
         var known = (activityIds ?? new List<string>()).Where(id => FareConfig.BookableActivities.Any(a => a.Id == id)).ToList();
         if (known.Count == 0) return "กรุณาเลือกกิจกรรมอย่างน้อย 1 กิจกรรม";
         var days = GroupByDay(known);
         if (allowedDays != null && days.Any(d => !allowedDays.Contains(d.Date)))
         {
            return "จุดออกรถนี้มาแบบไป-กลับได้เฉพาะ " + string.Join(" และ ", allowedDays.Select(FormatThaiDate));
         }
         if (days.Count > FareConfig.RoundTripMaxDays)
         {
            return "ไป-กลับเลือกได้ " + FareConfig.RoundTripMaxDays.ToString(Inv) + " วัน (ตอนนี้เลือกไว้ "
               + days.Count.ToString(Inv) + " วัน) — แตะกิจกรรมของวันที่ต้องการ";
         }
         return null;
      }

      // ---------- คำนวณ ----------

      /// <summary>คำนวณค่ารถ — calculateFare</summary>
      public static FareResult Calculate(FareRequest req)
      {
         if (req == null) throw new ArgumentNullException("req");
         if (req.Origin == null) throw new ArgumentException("ไม่มีจุดออกรถ (req.Origin)");
         var origin = req.Origin;
         string vehicleType = req.VehicleType;
         bool rt = req.Mode == FareMode.RoundTrip;
         var activityIds = req.ActivityIds ?? new List<string>();

         // ไป-กลับใช้ราคาตรึงเสมอ
         double? fuelPrice = rt ? FareConfig.RoundTripFuelPrice : req.FuelPrice;
         string cls = VehicleClassOf(vehicleType);
         var round = rt ? null : FindRound(req.RoundId);
         var stayDays = round != null ? RoundStayDays(round, req.RoundStartDay, req.RoundEndDay) : new List<string>();
         // รอบที่มี Stays นับเฉพาะกิจกรรมที่ติ๊ก (ในวันที่พัก) · รอบอื่นถือว่าร่วมทุกกิจกรรมในวันที่พัก
         IEnumerable<string> ids;
         if (round == null) ids = activityIds;
         else if (round.Stays.Count > 0)
         {
            ids = activityIds.Where(id => FareConfig.BookableActivities.Any(a => a.Id == id && stayDays.Contains(a.Date))).ToList();
         }
         else ids = RoundActivityIds(round, req.RoundStartDay, req.RoundEndDay);
         var days = GroupByDay(ids);
         int trips = rt ? days.Count : 1;
         double? fullStandardPrice = FindStandardPrice(origin, vehicleType);

         // อัตรางานบุญแทนราคากลาง: ไป-กลับ 1 ม.ค. เสมอ · พักค้างช่วง 1–2 ม.ค. ที่ราคากลางเกิน ตู้ 3,500 / บัส 13,000
         bool boonDay = rt
            ? days.Count > 0 && days.All(d => FareConfig.BoonRateDays.Contains(d.Date))
            : string.Join(",", stayDays) == string.Join(",", FareConfig.BoonRateOvernightStay)
               && fullStandardPrice.HasValue && fullStandardPrice.Value > FareConfig.BoonRateOvernightOver[cls];
         var boon = boonDay ? BoonRatePrice(origin, vehicleType) : null;
         // ไป-กลับ 24 ม.ค. / อัตรางานบุญ ไม่ใช้เพดานราคากลาง และข้อ 2 คิดระยะมาวัดเต็ม
         bool noCapDay = rt && days.Count > 0
            && days.All(d => FareConfig.RoundTripNoCapDays.Contains(d.Date) || FareConfig.BoonRateDays.Contains(d.Date));
         double? cap = rt && !noCapDay ? (double?)FareConfig.RoundTripStandardPriceCap[cls] : null;
         bool capped = fullStandardPrice.HasValue && cap.HasValue && fullStandardPrice.Value > cap.Value;
         // ไป-กลับ 1 กิจกรรม ที่พื้นที่จัดงานในจังหวัดเดียวกับจุดออกรถ → ราคากลางไม่เกิน ตู้ 2,000 / บัส 6,000 + ไม่มีข้อ 2
         string sameVenue = null;
         if (rt && days.Count == 1 && days[0].Activities.Count == 1)
         {
            string v0 = days[0].Activities[0].Venue;
            string prov;
            if (FareConfig.VenueProvince.TryGetValue(v0, out prov) && prov == origin.Province) sameVenue = v0;
         }
         string sameNote = sameVenue != null
            ? "จุดออกรถอยู่จังหวัดเดียวกับพื้นที่จัดงาน (" + FareConfig.Venues[sameVenue] + " จ." + FareConfig.VenueProvince[sameVenue] + ") และร่วม 1 กิจกรรม"
            : "";
         double? basePrice = boonDay ? (boon != null ? (double?)boon.Price : null) : fullStandardPrice;
         double? standardPrice = sameVenue != null && basePrice.HasValue
            ? Math.Min(basePrice.Value, FareConfig.SameProvinceStandardPrice[cls])
            : capped ? cap : basePrice;
         var lines = new List<FareLine>();
         string perTrip = trips > 1 ? " × " + trips.ToString(Inv) + " เที่ยว" : "";

         // ข้อ 1 ราคากลาง
         string f1;
         if (standardPrice == null) f1 = "ยังไม่มีข้อมูลราคากลางของจุดออกรถนี้";
         else if (boonDay && !rt)
         {
            f1 = "ราคากลาง " + Fmt(fullStandardPrice.Value) + " บาท เกิน " + Fmt(FareConfig.BoonRateOvernightOver[cls])
               + " บาท • เบิกได้อัตรางานบุญบูชาข้าวพระ คือ " + Fmt(standardPrice.Value) + " บาท";
         }
         else if (boonDay)
         {
            f1 = boon.Formula + (sameVenue != null && standardPrice.Value < boon.Price
               ? " · " + sameNote + " ปรับเป็น " + Fmt(standardPrice.Value) + " บาท" : "");
         }
         else if (sameVenue != null && standardPrice.Value < fullStandardPrice.Value)
         {
            f1 = Fmt(standardPrice.Value) + " บาท (ราคากลาง " + Fmt(fullStandardPrice.Value) + " บาท · " + sameNote
               + " ปรับเป็น " + Fmt(standardPrice.Value) + " บาท)";
         }
         else if (capped)
         {
            f1 = Fmt(standardPrice.Value) + " บาท" + perTrip + " (ราคากลาง " + Fmt(fullStandardPrice.Value) + " บาท เกิน "
               + Fmt(cap.Value) + " บาท ไป-กลับปรับเป็น " + Fmt(cap.Value) + " บาท)";
         }
         else f1 = Fmt(standardPrice.Value) + " บาท" + perTrip;
         lines.Add(Line(1, boonDay ? "ราคากลาง (อัตรางานบุญ)" : "ราคากลาง",
            standardPrice == null ? (double?)null : standardPrice.Value * trips, f1));

         // ข้อ 2 ค่าน้ำมันที่เพิ่มขึ้น
         {
            var dayActivities = days.SelectMany(d => d.Activities).ToList();
            var cmp = rt && fuelPrice != null && UsesFuelDiff(origin, dayActivities)
               ? VenueFuelCompare(dayActivities, origin, vehicleType, fuelPrice.Value) : null;
            string nearText = NearVenueNoFuelText(cmp, origin, vehicleType, fuelPrice);
            if (boonDay)
            {
               lines.Add(Line(2, FuelLabel, 0, "ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจากเบิกอัตรางานบุญบูชาข้าวพระ"));
            }
            else if (sameVenue != null)
            {
               lines.Add(Line(2, FuelLabel, 0, "ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจาก" + sameNote, quietZero: true));
            }
            else if (origin.ToWat == null)
            {
               lines.Add(Line(2, FuelLabel, 0, "ไม่มีข้อมูลระยะทางมาวัดพธก." + NoDataNote, noData: true, quietZero: true));
            }
            else if (fuelPrice == null)
            {
               lines.Add(Line(2, FuelLabel, null, "ยังไม่ได้ราคาน้ำมัน"));
            }
            else if (nearText != null)
            {
               lines.Add(Line(2, FuelLabel, 0, nearText, quietZero: true));
            }
            else if (cmp != null)
            {
               // FUEL_DIFF_PROVINCES: ส่วนต่างค่าน้ำมัน ใช้ระยะจริง (ไม่ใช้เพดาน 220 กม.)
               double rate = FareConfig.FuelRates[vehicleType];
               lines.Add(Line(2, FuelLabel,
                  Math.Ceiling(JsRound((cmp.VenueCost - cmp.WatCost) * 1e6) / 1e6),
                  "ค่าน้ำมันไป" + FareConfig.Venues[cmp.FarVenue] + " (" + Fmt(cmp.FarKm) + " กม. × 2 ÷ " + Num(rate)
                  + " กม./ลิตร × " + Fmt(fuelPrice.Value) + " บาท = " + Fmt(cmp.VenueCost) + " บาท)"
                  + " − ค่าน้ำมันมาวัดพระธรรมกาย (" + Fmt(origin.ToWat.Value) + " กม. × 2 ÷ " + Num(rate) + " กม./ลิตร × "
                  + Num(FareConfig.BasePrice) + " บาท = " + Fmt(cmp.WatCost) + " บาท)"));
            }
            else
            {
               // ไป-กลับ: ระยะมาวัดเกิน 220 กม. คิดจาก 220 กม. เฉพาะเมื่อราคากลางเกินเพดาน
               double toWat = origin.ToWat.Value;
               double fp = fuelPrice.Value;
               double rate = FareConfig.FuelRates[vehicleType];
               double km2 = capped ? Math.Min(toWat, FareConfig.RoundTripBaseKmCap) : toWat;
               double oneTrip = Math.Ceiling(km2 * 2 / rate * Math.Max(0, fp - FareConfig.BasePrice));
               string f2 = fp <= FareConfig.BasePrice
                  ? "ราคาน้ำมัน " + Fmt(fp) + " ไม่เกินราคาฐาน " + Num(FareConfig.BasePrice) + " บาท"
                  : Fmt(km2) + " กม. × 2 ÷ " + Num(rate) + " กม./ลิตร × (" + Fmt(fp) + " − " + Num(FareConfig.BasePrice) + ") บาท"
                     + (km2 < toWat ? " (ระยะมาวัด " + Fmt(toWat) + " กม. ราคากลางเกิน " + Fmt(cap.Value)
                        + " บาท ไป-กลับคิดไม่เกิน " + Num(FareConfig.RoundTripBaseKmCap) + " กม.)" : "")
                     + (trips > 1 ? " = " + Fmt(oneTrip) + perTrip : "");
               lines.Add(Line(2, FuelLabel, oneTrip * trips, f2));
            }
         }

         if (rt)
         {
            // ข้อ 3 ไป-กลับ (สูตร 3.1) · ร่วม 2 กิจกรรมใช้พื้นที่จัดงานที่ไกลกว่า
            foreach (var day in days)
            {
               lines.Add(RoundTripOutOfAreaLine(FormatThaiDate(day.Date), day.Activities, origin, vehicleType, fuelPrice.Value));
            }
         }
         else
         {
            // ข้อ 3 พักค้าง (สูตร 3.2) ครั้งเดียว จากพื้นที่จัดงานของวันแรกในรอบ
            var extras = round != null && round.Stays.Count > 0
               ? RoundChoiceActivities(round).Where(a => a.IsExtra && activityIds.Contains(a.Id) && stayDays.Contains(a.Date)).ToList()
               : new List<FareActivity>();
            DayActivities firstDay = null;
            if (extras.Count > 0 && (days.Count == 0 || string.CompareOrdinal(extras[0].Date, days[0].Date) < 0))
            {
               firstDay = new DayActivities(extras[0].Date, extras.Where(a => a.Date == extras[0].Date).ToArray());
            }
            else if (days.Count > 0) firstDay = days[0];
            if (FareConfig.NoOutOfAreaProvinces.Contains(origin.Province))
            {
               lines.Add(Line(3, OutOfAreaName, 0, "ไม่คิดสำหรับจุดออกรถใน " + string.Join(" ", FareConfig.NoOutOfAreaProvinces)));
            }
            else if (firstDay != null)
            {
               lines.Add(OvernightOutOfAreaLine("วันแรกของรอบ " + FormatThaiDate(firstDay.Date), firstDay.Activities, origin, vehicleType, fuelPrice));
            }
         }

         int nights = 0;
         if (!rt)
         {
            // ข้อ 4 ค่าพักค้าง: จำนวนคืน = จำนวนวันที่พัก − 1
            nights = Math.Max(stayDays.Count - 1, 0);
            var restDays = stayDays.Where((d, i) => i > 0 && i < stayDays.Count - 1 && IsRestDay(d)).ToList();
            if (nights > 0)
            {
               double perNight = FareConfig.OvernightRate[cls];
               lines.Add(Line(4, "ค่าพักค้าง", perNight * nights,
                  Fmt(perNight) + " บาท × " + nights.ToString(Inv) + " คืน"
                  + (restDays.Count > 0 ? " (รวมวันพัก " + string.Join(", ", restDays.Select(FormatThaiDate)) + " ไม่มีกิจกรรม)" : "")));
            }
            // ข้อ 5 เหมาครั้งเดียวต่อรอบ ถ้ารอบนั้นมีกิจกรรมนอกวัด (ถนนสีขาวไม่นับ)
            if (days.Any(d => d.Activities.Any(NeedsWatToVenue)))
            {
               double w = FareConfig.WatToVenueRate[cls];
               lines.Add(Line(5, "ค่าวิ่งรถจากวัดพระธรรมกายไปพื้นที่จัดกิจกรรม", w, Fmt(w) + " บาท"));
            }
         }

         // ข้อ 6 วันที่มีตั้งแต่ 2 กิจกรรม (17 ม.ค. อัตราต่ำกว่าวันอื่น)
         Func<string, double> twoRate = date =>
         {
            IReadOnlyDictionary<string, double> byDay;
            return FareConfig.TwoActivitiesRateByDay.TryGetValue(date, out byDay) ? byDay[cls] : FareConfig.TwoActivitiesSameDayRate[cls];
         };
         var multiDays = days.Where(d => d.Activities.Count >= 2).ToList();
         if (multiDays.Count > 0)
         {
            lines.Add(Line(6, "ค่าร่วมงาน 2 กิจกรรมในวันเดียวกัน",
               multiDays.Sum(d => twoRate(d.Date)),
               string.Join(" + ", multiDays.Select(d => Fmt(twoRate(d.Date)) + " บาท (" + FormatThaiDate(d.Date) + ")"))));
         }

         var missing = lines.Where(l => l.Amount == null).ToList();
         return new FareResult
         {
            Lines = lines,
            Total = lines.Sum(l => l.Amount ?? 0),
            Complete = missing.Count == 0,
            Missing = missing,
            StandardPrice = standardPrice == null ? (int?)null : ToInt(standardPrice.Value),
            Eligibility = EligibilityOf(origin),
            Trips = trips,
            Nights = nights,
            Days = days,
            StayDays = stayDays,
            ActivityCount = days.Sum(d => d.Activities.Count),
         };
      }

      // ---------- ข้อ 2 / ข้อ 3 ----------

      static bool IsAtWat(FareActivity a)
      {
         return a.Venue == FareConfig.VenueAtWat;
      }

      /// <summary>ข้อ 5: กิจกรรมที่ต้องวิ่งรถจากวัดออกไป (ไม่นับวัด และถนนสีขาว)</summary>
      static bool NeedsWatToVenue(FareActivity a)
      {
         return !IsAtWat(a) && !FareConfig.NoOutOfAreaVenues.Contains(a.Venue);
      }

      /// <summary>กติกา 9 ธ.ค. 69: จังหวัดนี้เบิกค่าวิ่งไกลขึ้นของพื้นที่จัดงานนี้ไม่ได้</summary>
      static bool CannotClaim(FareOrigin origin, string venue)
      {
         IReadOnlyList<string> provinces;
         return FareConfig.NoOutOfAreaByVenue.TryGetValue(venue, out provinces) && provinces.Contains(origin.Province);
      }

      static string CannotClaimText(FareOrigin origin, IEnumerable<string> venues)
      {
         return "จ." + origin.Province + " เบิก" + OutOfAreaName + " ไม่ได้ สำหรับกิจกรรมที่"
            + string.Join(" และ", venues.Select(v => FareConfig.Venues[v]));
      }

      static bool UsesFuelDiff(FareOrigin origin, IEnumerable<FareActivity> activities)
      {
         return FareConfig.FuelDiffProvinces.Contains(origin.Province) && activities.Any(NeedsWatToVenue);
      }

      sealed class FuelCompare
      {
         public string FarVenue;
         public double FarKm;
         public double VenueCost;
         public double WatCost;
      }

      /// <summary>ไป-กลับ FUEL_DIFF_PROVINCES: ค่าน้ำมันไปพื้นที่จัดงาน (ราคาปัจจุบัน) เทียบค่าน้ำมันมาวัด (ราคาฐาน) — null = เทียบไม่ได้</summary>
      static FuelCompare VenueFuelCompare(IList<FareActivity> activities, FareOrigin origin, string vehicleType, double fuelPrice)
      {
         if (activities.Count == 0 || origin.ToWat == null) return null;
         string farVenue = null;
         double farKm = 0;
         bool first = true;
         foreach (var a in activities)
         {
            double? km = NeedsWatToVenue(a) ? origin.KmTo(a.Venue) : origin.ToWat;
            if (km == null) return null;
            if (first || km.Value > farKm)
            {
               farVenue = a.Venue;
               farKm = km.Value;
               first = false;
            }
         }
         double rate = FareConfig.FuelRates[vehicleType];
         return new FuelCompare
         {
            FarVenue = farVenue,
            FarKm = farKm,
            VenueCost = farKm * 2 / rate * fuelPrice,
            WatCost = origin.ToWat.Value * 2 / rate * FareConfig.BasePrice,
         };
      }

      static string NearVenueNoFuelText(FuelCompare cmp, FareOrigin origin, string vehicleType, double? fuelPrice)
      {
         if (cmp == null || cmp.VenueCost >= cmp.WatCost) return null;
         double rate = FareConfig.FuelRates[vehicleType];
         return "ไม่มีค่าน้ำมันที่เพิ่มขึ้น เนื่องจากค่าน้ำมันไป" + FareConfig.Venues[cmp.FarVenue] + " (" + Fmt(cmp.FarKm) + " กม. × 2 ÷ "
            + Num(rate) + " กม./ลิตร × " + Fmt(fuelPrice.Value) + " บาท = " + Fmt(cmp.VenueCost) + " บาท)"
            + " น้อยกว่าค่าน้ำมันมาวัดพระธรรมกาย (" + Fmt(origin.ToWat.Value) + " กม. × 2 ÷ " + Num(rate) + " กม./ลิตร × "
            + Num(FareConfig.BasePrice) + " บาท = " + Fmt(cmp.WatCost) + " บาท)";
      }

      static string Borrowed(string venue)
      {
         string from;
         return FareConfig.VenueDistanceFrom.TryGetValue(venue, out from) ? " (ใช้ระยะทางของ" + FareConfig.Venues[from] + ")" : "";
      }

      static string PriceText(double fuelPrice)
      {
         return FareConfig.OutOfAreaFuelPriceMode == "full" ? Fmt(fuelPrice) : "(" + Fmt(fuelPrice) + " − " + Num(FareConfig.BasePrice) + ")";
      }

      /// <summary>ข้อ 3 ไป-กลับ (สูตร 3.1): (ไปพื้นที่จัดงาน − มาวัด) × 2 ÷ กม./ลิตร × ราคาน้ำมันเต็ม</summary>
      static FareLine RoundTripOutOfAreaLine(string when, IReadOnlyList<FareActivity> activities, FareOrigin origin, string vehicleType, double fuelPrice)
      {
         string venueNames = string.Join(" + ", Unique(activities.Select(a => FareConfig.Venues[a.Venue])));
         string label = OutOfAreaName + " — " + when + " (" + venueNames + ")";
         // พื้นที่จัดงานที่ไกลที่สุด (วัด/ถนนสีขาว/จังหวัดที่เบิกไม่ได้ = ระยะมาวัด, ไม่มีข้อมูล = ใกล้สุด, เท่ากัน = กิจกรรมแรกตามปฏิทิน)
         Func<FareActivity, double> kmOf = a =>
            (NeedsWatToVenue(a) && !CannotClaim(origin, a.Venue) ? origin.KmTo(a.Venue) : origin.ToWat) ?? -1;
         var bookable = FareConfig.BookableActivities;
         var sorted = activities.OrderBy(a => IndexOf(bookable, a)).ToList();
         var farthest = sorted[0];
         for (int i = 1; i < sorted.Count; i++)
         {
            if (kmOf(sorted[i]) > kmOf(farthest)) farthest = sorted[i];
         }
         string v = farthest.Venue;
         bool multi = Unique(activities.Select(a => a.Venue)).Count > 1;
         string borrowed = Borrowed(v);
         var blocked = Unique(activities.Select(a => a.Venue).Where(x => CannotClaim(origin, x)));
         string which = multi && blocked.Count > 0
            ? "คิดจาก" + FareConfig.Venues[v] + borrowed + " (" + CannotClaimText(origin, blocked) + ") · "
            : multi ? "คิดจากพื้นที่จัดงานที่ไกลกว่า " + FareConfig.Venues[v] + borrowed + " · "
            : borrowed != "" ? FareConfig.Venues[v] + borrowed + " · " : "";
         if (FareConfig.NoOutOfAreaProvinces.Contains(origin.Province))
         {
            return Line(3, label, 0, "ไม่คิดสำหรับจุดออกรถใน " + string.Join(" ", FareConfig.NoOutOfAreaProvinces));
         }
         if (blocked.Count > 0 && activities.All(a => blocked.Contains(a.Venue) || !NeedsWatToVenue(a)))
         {
            return Line(3, label, 0, CannotClaimText(origin, blocked));
         }
         bool atWat = IsAtWat(farthest) || FareConfig.NoOutOfAreaVenues.Contains(v);
         if (atWat)
         {
            string atWatText = IsAtWat(farthest) ? "จัดที่วัดพระธรรมกาย" : FareConfig.Venues[v] + " นับเหมือนจัดที่วัด";
            return Line(3, label, 0, which + "ไม่มี" + OutOfAreaName + " เนื่องจาก" + atWatText);
         }
         if (origin.ToWat == null)
         {
            return Line(3, label, 0, "ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้" + NoDataNote, noData: true, quietZero: true);
         }
         double baseKm = origin.ToWat.Value;
         double? venueKmN = origin.KmTo(v);
         if (venueKmN == null)
         {
            return Line(3, label, 0, "ไม่มีข้อมูลระยะทางไป" + FareConfig.Venues[v] + "จากจุดออกรถนี้" + NoDataNote, noData: true, quietZero: true);
         }
         double venueKm = venueKmN.Value;
         double extra = venueKm - baseKm;
         if (extra <= 0)
         {
            return Line(3, label, 0, which + "ไม่มี" + OutOfAreaName + " เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงาน (" + Fmt(venueKm) + " กม.)"
               + " ไม่มากกว่าระยะทางจากจุดออกรถไปวัดพระธรรมกาย (" + Fmt(baseKm) + " กม.)");
         }
         // จังหวัดเดียวกับพื้นที่จัดงาน + 1 กิจกรรม ไม่มีข้อ 2 จึงยังคิดข้อ 3 ตามปกติ
         string vProv;
         bool sameProvinceSingle = activities.Count == 1 && FareConfig.VenueProvince.TryGetValue(v, out vProv) && vProv == origin.Province;
         if (UsesFuelDiff(origin, activities) && !sameProvinceSingle)
         {
            return Line(3, label, 0, "ไม่คิดซ้ำ เนื่องจากระยะที่ไกลกว่ามาวัดพระธรรมกาย รวมอยู่ในค่าน้ำมันที่เพิ่มขึ้นแล้ว");
         }
         return Line(3, label, OneWayFuelCost(vehicleType, JsRound(extra * 2 * 1e6) / 1e6, fuelPrice),
            which + "(" + Fmt(venueKm) + " − " + Fmt(baseKm) + ") กม. × 2 ÷ " + Num(FareConfig.FuelRates[vehicleType])
            + " กม./ลิตร × " + PriceText(fuelPrice) + " บาท");
      }

      static double? VenueToWatKm(string venue)
      {
         string from;
         string key = FareConfig.VenueDistanceFrom.TryGetValue(venue, out from) ? from : venue;
         double km;
         return FareConfig.VenueToWatKm.TryGetValue(key, out km) && !double.IsNaN(km) && !double.IsInfinity(km) ? km : (double?)null;
      }

      /// <summary>ค่าน้ำมันของระยะทางเที่ยวเดียว (ไม่คูณ 2) ปัดขึ้นเป็นบาท</summary>
      static double OneWayFuelCost(string vehicleType, double km, double fuelPrice)
      {
         double perLiter = FareConfig.OutOfAreaFuelPriceMode == "full" ? fuelPrice : fuelPrice - FareConfig.BasePrice;
         if (perLiter <= 0) return 0;
         return Math.Ceiling(km / FareConfig.FuelRates[vehicleType] * perLiter);
      }

      /// <summary>ข้อ 3 พักค้าง (สูตร 3.2): (ไปพื้นที่จัดงาน + พื้นที่จัดงานมาวัด − มาวัด) ÷ กม./ลิตร × ราคาน้ำมัน (ไม่คูณ 2)</summary>
      static FareLine OvernightOutOfAreaLine(string when, IReadOnlyList<FareActivity> activities, FareOrigin origin, string vehicleType, double? fuelPrice)
      {
         string venueNames = string.Join(" + ", Unique(activities.Select(a => FareConfig.Venues[a.Venue])));
         string label = OutOfAreaName + " — " + when + " (" + venueNames + ")";
         var exempt = Unique(activities.Where(a => !IsAtWat(a) && FareConfig.NoOutOfAreaVenues.Contains(a.Venue)).Select(a => a.Venue));
         var away = Unique(activities.Where(a => !IsAtWat(a) && !exempt.Contains(a.Venue)).Select(a => a.Venue));
         var outside = away.Where(v => !CannotClaim(origin, v)).ToList();
         if (away.Count > 0 && outside.Count == 0)
         {
            return Line(3, label, 0, CannotClaimText(origin, away));
         }
         if (outside.Count == 0)
         {
            string formula;
            if (exempt.Count == 0) formula = "ไม่มี" + OutOfAreaName + " เนื่องจากจัดที่วัดพระธรรมกาย";
            else
            {
               var names = new List<string>();
               if (activities.Any(IsAtWat)) names.Add(FareConfig.Venues[FareConfig.VenueAtWat]);
               names.AddRange(exempt.Select(v => FareConfig.Venues[v]));
               formula = "ไม่มี" + OutOfAreaName + " สำหรับกิจกรรมที่" + string.Join(" และ", names);
            }
            return Line(3, label, 0, formula);
         }
         if (origin.ToWat == null)
         {
            return Line(3, label, 0, "ไม่มีข้อมูลระยะทางมาวัดพธก. จากจุดออกรถนี้" + NoDataNote, noData: true, quietZero: true);
         }
         var missingVenue = outside.Where(v => origin.KmTo(v) == null).Select(v => FareConfig.Venues[v]).ToList();
         if (missingVenue.Count > 0)
         {
            return Line(3, label, 0, "ไม่มีข้อมูลระยะทางไป" + string.Join(", ", missingVenue) + "จากจุดออกรถนี้" + NoDataNote, noData: true, quietZero: true);
         }
         var missingBack = outside.Where(v => VenueToWatKm(v) == null).Select(v => FareConfig.Venues[v]).ToList();
         if (missingBack.Count > 0)
         {
            return Line(3, label, 0, "ไม่มีข้อมูลระยะทางจาก" + string.Join(", ", missingBack) + "มาวัดพธก." + NoDataNote, noData: true, quietZero: true);
         }
         if (fuelPrice == null)
         {
            return Line(3, label, null, "ยังไม่ได้ราคาน้ำมัน");
         }
         string bestV = null;
         double bestThere = 0, bestBack = 0, bestDetour = 0;
         foreach (var v in outside)
         {
            double there = origin.KmTo(v).Value;
            double back = VenueToWatKm(v).Value;
            double detour = there + back - origin.ToWat.Value;
            if (bestV == null || detour > bestDetour)
            {
               bestV = v;
               bestThere = there;
               bestBack = back;
               bestDetour = detour;
            }
         }
         string borrowed = Borrowed(bestV);
         string which = outside.Count > 1 ? "คิดจาก " + FareConfig.Venues[bestV] + borrowed + " ซึ่งอ้อมมากที่สุดในวันนั้น · "
            : borrowed != "" ? FareConfig.Venues[bestV] + borrowed + " · " : "";
         string parts = "(" + Fmt(bestThere) + " + " + Fmt(bestBack) + " − " + Fmt(origin.ToWat.Value) + ") กม.";
         if (bestDetour <= 0)
         {
            return Line(3, label, 0, which + "ไม่มี" + OutOfAreaName + " เนื่องจากระยะทางจากจุดออกรถไปพื้นที่จัดงานแล้วมาวัด " + parts
               + " ไม่มากกว่าระยะทางจากจุดออกรถมาวัดพระธรรมกาย");
         }
         return Line(3, label, OneWayFuelCost(vehicleType, bestDetour, fuelPrice.Value),
            which + parts + " ÷ " + Num(FareConfig.FuelRates[vehicleType]) + " กม./ลิตร × " + PriceText(fuelPrice.Value) + " บาท");
      }

      // ---------- ตัวช่วย ----------

      static FareLine Line(int no, string label, double? amount, string formula, bool noData = false, bool quietZero = false)
      {
         return new FareLine
         {
            No = no,
            Label = label,
            Amount = amount == null ? (int?)null : ToInt(amount.Value),
            Formula = formula,
            NoData = noData,
            QuietZero = quietZero,
         };
      }

      static int ToInt(double v)
      {
         return (int)Math.Round(v, MidpointRounding.AwayFromZero);
      }

      /// <summary>Math.round ของ JS (ครึ่งปัดขึ้นไปทาง +∞)</summary>
      static double JsRound(double x)
      {
         double f = Math.Floor(x);
         return x - f >= 0.5 ? f + 1 : f;
      }

      /// <summary>ตัวเลขแบบ JS `${n}` เช่น 5.2, 10, 33</summary>
      static string Num(double n)
      {
         return n.ToString("R", Inv);
      }

      /// <summary>ตัวเลขแบบ toLocaleString('th-TH', { maximumFractionDigits: 2 }) เช่น 1,234.57</summary>
      public static string Fmt(double n)
      {
         // ปัดจากทศนิยมที่สั้นที่สุดของ double (แบบ JS) ไม่ใช่ค่าฐานสองจริง → 1.005 ได้ 1.01 เหมือนเว็บ
         decimal d = decimal.Parse(n.ToString("R", Inv), NumberStyles.Float, Inv);
         d = Math.Round(d, 2, MidpointRounding.AwayFromZero);
         return d.ToString("#,##0.##", Inv);
      }

      static void AddUnique(List<string> list, string item)
      {
         if (!list.Contains(item)) list.Add(item);
      }

      static List<string> Sorted(IEnumerable<string> items)
      {
         return items.OrderBy(x => x, StringComparer.Ordinal).ToList();
      }

      /// <summary>ไม่ซ้ำ คงลำดับที่เจอครั้งแรก</summary>
      static List<string> Unique(IEnumerable<string> items)
      {
         var list = new List<string>();
         foreach (var x in items) AddUnique(list, x);
         return list;
      }

      static int IndexOf(IReadOnlyList<FareActivity> list, FareActivity a)
      {
         for (int i = 0; i < list.Count; i++)
         {
            if (ReferenceEquals(list[i], a)) return i;
         }
         return -1;
      }
   }

   /// <summary>อัตรางานบุญ (ราคา + ข้อความวิธีคิด)</summary>
   public sealed class BoonRate
   {
      public BoonRate(double price, string formula)
      {
         Price = price;
         Formula = formula;
      }

      public double Price { get; private set; }
      public string Formula { get; private set; }
   }
}
