// นโยบายการคำนวณค่ารถงานธรรมยาตรา — สำเนาของ src/config/dhammayatra.js + src/utils/fuel.js
// ⚠️ แก้กติกาฝั่ง JS แล้วต้องแก้ที่นี่ตาม แล้วรัน csharp/ParityTest เทียบผล (ดู csharp/README.md)

using System.Collections.Generic;
using System.Linq;

namespace Dhammayatra.Fare
{
   public static class FareConfig
   {
      // ---------- น้ำมัน (fuel.js) ----------

      /// <summary>ราคาฐาน (บาท/ลิตร) — FUEL_BASE_PRICE</summary>
      public const double BasePrice = 33;

      /// <summary>ราคาน้ำมันที่ใช้คำนวณทั้งหน้า ตรึง 41 บาท/ลิตร — FIXED_FUEL_PRICE</summary>
      public const double FixedFuelPrice = 41;

      /// <summary>ไป-กลับใช้ราคานี้เสมอ — ROUND_TRIP_FUEL_PRICE</summary>
      public const double RoundTripFuelPrice = FixedFuelPrice;

      public const string Van = "รถตู้";
      public const string Fan = "รถบัสพัดลม";
      public const string Air1 = "รถบัสแอร์1 ชั้น";
      public const string Air2 = "รถบัสแอร์2 ชั้น";

      /// <summary>ประเภทรถ เรียงตามที่แสดงบนหน้าจอ</summary>
      public static readonly IReadOnlyList<string> VehicleTypes = new[] { Van, Fan, Air1, Air2 };

      /// <summary>อัตราสิ้นเปลือง กม./ลิตร — DHAMMAYATRA_FUEL_RATES</summary>
      public static readonly IReadOnlyDictionary<string, double> FuelRates = new Dictionary<string, double>
      {
         { Van, 10 },
         { Fan, 5.2 },
         { Air1, 4.2 },
         { Air2, 3.2 },
      };

      public const string ClassVan = "van";
      public const string ClassBus = "bus";

      /// <summary>ประเภทรถ → คอลัมน์ราคากลาง — STANDARD_PRICE_COLUMN</summary>
      public static readonly IReadOnlyDictionary<string, string> StandardPriceColumn = new Dictionary<string, string>
      {
         { Van, "van" },
         { Fan, "fan" },
         { Air1, "air1" },
         { Air2, "air2" },
      };

      /// <summary>ประเภทรถ → กลุ่มเรท ตู้ / บัส — VEHICLE_CLASS</summary>
      public static readonly IReadOnlyDictionary<string, string> VehicleClass = new Dictionary<string, string>
      {
         { Van, ClassVan },
         { Fan, ClassBus },
         { Air1, ClassBus },
         { Air2, ClassBus },
      };

      // ---------- สถานที่ ----------

      public const string VenueAtWat = "wat";

      /// <summary>สถานที่จัดกิจกรรม — VENUES</summary>
      public static readonly IReadOnlyDictionary<string, string> Venues = new Dictionary<string, string>
      {
         { "wat", "วัดพระธรรมกาย" },
         { "lotusland", "โลตัสแลนด์" },
         { "bangnangtaen", "อนุสรณ์สถานคลองบางนางแท่น" },
         { "songphinong", "วัดสองพี่น้อง" },
         { "watbotbon", "วัดโบสถ์บน" },
         { "bangpla", "อนุสรณ์สถานบางปลา" },
         { "thanonsikhao", "ถนนสีขาว" },
      };

      /// <summary>ยืมระยะทางของสถานที่อื่น — VENUE_DISTANCE_FROM</summary>
      public static readonly IReadOnlyDictionary<string, string> VenueDistanceFrom = new Dictionary<string, string>
      {
         { "songphinong", "lotusland" },
      };

      /// <summary>นับเหมือนจัดในวัด: ไม่คิดข้อ 3 และข้อ 5 — NO_OUT_OF_AREA_VENUES</summary>
      public static readonly IReadOnlyList<string> NoOutOfAreaVenues = new[] { "thanonsikhao" };

      /// <summary>ระยะทางพื้นที่จัดงาน → วัดพธก. (ข้อ 3 พักค้าง) — VENUE_TO_WAT_KM</summary>
      public static readonly IReadOnlyDictionary<string, double> VenueToWatKm = new Dictionary<string, double>
      {
         { "lotusland", 92 },
         { "bangnangtaen", 78 },
         { "watbotbon", 53 },
         { "bangpla", 68 },
      };

      /// <summary>จังหวัดของพื้นที่จัดงาน — VENUE_PROVINCE</summary>
      public static readonly IReadOnlyDictionary<string, string> VenueProvince = new Dictionary<string, string>
      {
         { "wat", "ปทุมธานี" },
         { "thanonsikhao", "ปทุมธานี" },
         { "lotusland", "สุพรรณบุรี" },
         { "songphinong", "สุพรรณบุรี" },
         { "bangnangtaen", "นครปฐม" },
         { "watbotbon", "นนทบุรี" },
         { "bangpla", "นครปฐม" },
      };

      // ---------- ไป-กลับ ----------

      /// <summary>ไป-กลับ ข้อ 2: ระยะมาวัดไม่เกิน 220 กม. (เฉพาะจุดที่ราคากลางเกินเพดาน) — ROUND_TRIP_BASE_KM_CAP</summary>
      public const double RoundTripBaseKmCap = 220;

      /// <summary>ไป-กลับวันที่ไม่ใช้เพดานใด ๆ — ROUND_TRIP_NO_CAP_DAYS</summary>
      public static readonly IReadOnlyList<string> RoundTripNoCapDays = new[] { "2027-01-24" };

      /// <summary>ไป-กลับ 1 กิจกรรม จังหวัดเดียวกับพื้นที่จัดงาน: ราคากลางไม่เกิน — SAME_PROVINCE_STANDARD_PRICE</summary>
      public static readonly IReadOnlyDictionary<string, double> SameProvinceStandardPrice = new Dictionary<string, double>
      {
         { ClassVan, 2000 },
         { ClassBus, 6000 },
      };

      /// <summary>ไป-กลับ: เพดานราคากลาง — ROUND_TRIP_STANDARD_PRICE_CAP</summary>
      public static readonly IReadOnlyDictionary<string, double> RoundTripStandardPriceCap = new Dictionary<string, double>
      {
         { ClassVan, 3500 },
         { ClassBus, 13000 },
      };

      /// <summary>ไป-กลับเลือกได้วันเดียว — ROUND_TRIP_MAX_DAYS</summary>
      public const int RoundTripMaxDays = 1;

      // ---------- อัตรางานบุญ (1 ม.ค.) ----------

      public static readonly IReadOnlyList<string> BoonRateDays = new[] { "2027-01-01" };
      public static readonly IReadOnlyDictionary<string, double> BoonRateCap = new Dictionary<string, double>
      {
         { ClassVan, 4000 },
         { ClassBus, 14000 },
      };
      public const string BoonRateVanFrom = Air2;
      public const double BoonRateVanDivisor = 5;
      /// <summary>พักค้างช่วงนี้ (1+2 ม.ค.) ที่ราคากลางเกิน BoonRateOvernightOver ใช้อัตรางานบุญ</summary>
      public static readonly IReadOnlyList<string> BoonRateOvernightStay = new[] { "2027-01-01", "2027-01-02" };
      /// <summary>เกณฑ์ราคากลางของพักค้าง 1+2 ที่จะใช้อัตรางานบุญ</summary>
      public static readonly IReadOnlyDictionary<string, double> BoonRateOvernightOver = new Dictionary<string, double>
      {
         { ClassVan, 3500 },
         { ClassBus, 13000 },
      };

      // ---------- จังหวัด ----------

      /// <summary>ไม่คิดข้อ 3 — NO_OUT_OF_AREA_PROVINCES</summary>
      public static readonly IReadOnlyList<string> NoOutOfAreaProvinces = new[] { "กทม.", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ" };

      /// <summary>ไป-กลับ ข้อ 2 คิดจากส่วนต่างค่าน้ำมัน — FUEL_DIFF_PROVINCES</summary>
      public static readonly IReadOnlyList<string> FuelDiffProvinces = new[]
      {
         "กาญจนบุรี", "เพชรบุรี", "ราชบุรี", "สมุทรสงคราม", "สมุทรสาคร", "นครปฐม", "สุพรรณบุรี",
      };

      static readonly string[] NoClaimLotus = { "ชัยนาท", "นครปฐม", "สมุทรสงคราม", "ราชบุรี", "เพชรบุรี", "สุพรรณบุรี", "กาญจนบุรี", "นครสวรรค์", "อุทัยธานี" };
      static readonly string[] NoClaimBotPla = { "นครปฐม", "สมุทรสงคราม", "สมุทรสาคร", "ราชบุรี", "เพชรบุรี", "สุพรรณบุรี", "กาญจนบุรี" };

      /// <summary>จังหวัดที่เบิกค่าวิ่งไกลขึ้น (ข้อ 3) ไม่ได้ แยกตามพื้นที่จัดงาน — NO_OUT_OF_AREA_BY_VENUE</summary>
      public static readonly IReadOnlyDictionary<string, IReadOnlyList<string>> NoOutOfAreaByVenue = new Dictionary<string, IReadOnlyList<string>>
      {
         { "lotusland", NoClaimLotus },
         { "songphinong", NoClaimLotus },
         { "bangnangtaen", new[] { "นครปฐม", "สมุทรสงคราม", "สมุทรสาคร", "ราชบุรี", "เพชรบุรี", "กาญจนบุรี" } },
         { "watbotbon", NoClaimBotPla },
         { "bangpla", NoClaimBotPla },
      };

      /// <summary>จังหวัดที่หน้าเว็บไม่มีให้เลือก — EXCLUDED_PROVINCES (ตัวคำนวณยังรับได้)</summary>
      public static readonly IReadOnlyList<string> ExcludedProvinces = new[] { "กทม.", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ" };

      /// <summary>ข้อ 3: "full" = น้ำมันเต็มราคา · "extra" = เฉพาะส่วนที่เกินราคาฐาน — OUT_OF_AREA_FUEL_PRICE_MODE</summary>
      public const string OutOfAreaFuelPriceMode = "full";

      /// <summary>ROUND_TRIP_ONLY_PROVINCES — เก็บไว้อ้างอิง (ตั้งแต่ 2026-12-20 ทุกจังหวัดเลือกพักค้างได้)</summary>
      public static readonly IReadOnlyList<string> RoundTripOnlyProvinces = new[]
      {
         "กทม.", "ปทุมธานี", "สมุทรปราการ", "นนทบุรี", "สุพรรณบุรี", "นครปฐม", "กาญจนบุรี", "ราชบุรี",
         "พระนครศรีอยุธยา", "สิงห์บุรี", "อ่างทอง", "นครนายก", "ฉะเชิงเทรา", "สมุทรสงคราม", "สมุทรสาคร",
         "เพชรบุรี",
      };

      /// <summary>BOTH_MODES_PROVINCES — เก็บไว้อ้างอิง (จังหวัดที่ไม่อยู่ในรายการพักค้างเท่านั้นได้ Choose อยู่แล้ว)</summary>
      public static readonly IReadOnlyList<string> BothModesProvinces = new[]
      {
         "ชลบุรี", "ชัยนาท", "นครราชสีมา", "นครสวรรค์", "ปราจีนบุรี", "ลพบุรี", "พิษณุโลก", "พิจิตร", "สระแก้ว",
         "สระบุรี", "อุทัยธานี", "ระยอง", "จันทบุรี", "ตราด", "ประจวบคีรีขันธ์",
      };

      /// <summary>ยกเว้นรายอำเภอ เลือกได้ทั้งสองแบบ — BOTH_MODES_AMPHURS</summary>
      public static readonly IReadOnlyDictionary<string, IReadOnlyList<string>> BothModesAmphurs = new Dictionary<string, IReadOnlyList<string>>
      {
         { "กาญจนบุรี", new[] { "ทองผาภูมิ", "ศรีสวัสดิ์", "สังขละบุรี" } },
      };

      /// <summary>จังหวัดพักค้างเท่านั้น ไป-กลับได้เฉพาะวันเหล่านี้ — ROUND_TRIP_OPEN_DAYS</summary>
      public static readonly IReadOnlyList<string> RoundTripOpenDays = new[] { "2027-01-01", "2027-01-24" };

      /// <summary>จังหวัดพักค้างเท่านั้น (46 จังหวัด) — OVERNIGHT_ONLY_PROVINCES</summary>
      public static readonly IReadOnlyList<string> OvernightOnlyProvinces = new[]
      {
         "กระบี่", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น", "ชัยภูมิ", "ชุมพร", "เชียงราย", "เชียงใหม่", "ตาก", "ตรัง",
         "นครพนม", "นครศรีธรรมราช", "นราธิวาส", "น่าน", "บึงกาฬ", "บุรีรัมย์", "ปัตตานี", "พะเยา", "พังงา",
         "พัทลุง", "เพชรบูรณ์", "แพร่", "ภูเก็ต", "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน", "ยโสธร", "ยะลา",
         "ร้อยเอ็ด", "ระนอง", "ลำปาง", "ลำพูน", "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล", "สุโขทัย",
         "สุราษฎร์ธานี", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อุดรธานี", "อุตรดิตถ์", "อุบลราชธานี",
         "อำนาจเจริญ",
      };

      // ---------- เรทเหมาจ่าย ----------

      /// <summary>ข้อ 4 ค่าพักค้าง ต่อคืน</summary>
      public static readonly IReadOnlyDictionary<string, double> OvernightRate = new Dictionary<string, double>
      {
         { ClassVan, 1000 },
         { ClassBus, 3000 },
      };

      /// <summary>ข้อ 5 ค่าวิ่งจากวัดพธก. ไปพื้นที่จัดงาน เหมาครั้งเดียวต่อรอบ</summary>
      public static readonly IReadOnlyDictionary<string, double> WatToVenueRate = new Dictionary<string, double>
      {
         { ClassVan, 500 },
         { ClassBus, 1000 },
      };

      /// <summary>ข้อ 6 ร่วม 2 กิจกรรมในวันเดียวกัน ต่อวัน</summary>
      public static readonly IReadOnlyDictionary<string, double> TwoActivitiesSameDayRate = new Dictionary<string, double>
      {
         { ClassVan, 500 },
         { ClassBus, 1000 },
      };

      /// <summary>ข้อ 6 วันที่อัตราต่างจากปกติ — TWO_ACTIVITIES_RATE_BY_DAY</summary>
      public static readonly IReadOnlyDictionary<string, IReadOnlyDictionary<string, double>> TwoActivitiesRateByDay =
         new Dictionary<string, IReadOnlyDictionary<string, double>>
         {
            { "2027-01-17", new Dictionary<string, double> { { ClassVan, 300 }, { ClassBus, 500 } } },
         };

      // ---------- รอบพักค้าง ----------

      static string Jan(int d)
      {
         return "2027-01-" + d.ToString("00", System.Globalization.CultureInfo.InvariantCulture);
      }

      static IReadOnlyList<string> Jans(params int[] ds)
      {
         return ds.Select(Jan).ToArray();
      }

      static OvernightRound Round(string id, int[] days, int[][] stays = null, Dictionary<int, int[]> autoTick = null,
         int[][] choiceSets = null, int[][] roundTripSets = null)
      {
         var tick = new Dictionary<string, IReadOnlyList<string>>();
         if (autoTick != null)
         {
            foreach (var kv in autoTick) tick[Jan(kv.Key)] = Jans(kv.Value);
         }
         return new OvernightRound
         {
            Id = id,
            Days = Jans(days),
            OptionalBefore = new string[0],
            OptionalAfter = new string[0],
            Stays = (stays ?? new int[0][]).Select(s => new StayRange(Jan(s[0]), Jan(s[1]))).ToArray(),
            AutoTick = tick,
            ChoiceSets = (choiceSets ?? new int[0][]).Select(Jans).ToArray(),
            RoundTripSets = (roundTripSets ?? new int[0][]).Select(Jans).ToArray(),
         };
      }

      /// <summary>รอบพักค้าง — OVERNIGHT_ROUNDS</summary>
      public static readonly IReadOnlyList<OvernightRound> OvernightRounds = new[]
      {
         // รอบ 1–3: เลือกได้ 1+2 · 1+2+3 · 2+3
         Round("r01", new[] { 1, 2, 3 },
            stays: new[] { new[] { 1, 2 }, new[] { 2, 3 }, new[] { 1, 3 } },
            autoTick: new Dictionary<int, int[]> { { 1, new[] { 2 } }, { 2, new[] { 3 } }, { 3, new[] { 2 } } },
            choiceSets: new[] { new[] { 1, 2 }, new[] { 2, 3 }, new[] { 1, 2, 3 } }),
         Round("r05", new[] { 5, 6 }),
         Round("r09", new[] { 9, 10 }),
         Round("r12", new[] { 12, 13 }),
         Round("r16", new[] { 16, 17 }),
         // รอบ 21–24: บังคับ 21 และ 22 · 24 ไม่บังคับ · ติ๊ก 24 อย่างเดียว = ไป-กลับ
         Round("r21", new[] { 21, 22, 23, 24 },
            stays: new[] { new[] { 21, 22 }, new[] { 21, 24 } },
            autoTick: new Dictionary<int, int[]> { { 21, new[] { 22 } }, { 22, new[] { 21 } } },
            choiceSets: new[] { new[] { 21, 22 }, new[] { 21, 22, 24 } },
            roundTripSets: new[] { new[] { 24 } }),
         Round("r30", new[] { 30, 31 }),
      };

      /// <summary>กิจกรรมที่ติ๊กได้เฉพาะในรอบพักค้าง (date → ชื่อ, สถานที่) — EXTRA_DAY_ACTIVITIES (ตอนนี้ว่าง)</summary>
      public static readonly IReadOnlyDictionary<string, KeyValuePair<string, string>> ExtraDayActivities =
         new Dictionary<string, KeyValuePair<string, string>>();

      // ---------- ปฏิทินกิจกรรม ----------

      public const string ScheduleTitle = "ธรรมยาตราปีที่ 15 วันที่ 2–31 มกราคม 2570";

      const string Welcome = "ต้อนรับพระธรรมยาตรา";

      static readonly string[][] ActivityRows =
      {
         new[] { "2027-01-01", "บูชาข้าวพระ", "wat", null },
         new[] { "2027-01-02", Welcome, "wat", "วัดพระธรรมกาย 6.95 กม." },
         new[] { "2027-01-03", Welcome, "lotusland", "ที่ว่าการ อ.สองพี่น้อง – โลตัสแลนด์ 6.04 กม." },
         new[] { "2027-01-05", "จุดประทีป", "lotusland", null },
         new[] { "2027-01-06", "ตักบาตร", "lotusland", null },
         new[] { "2027-01-06", Welcome, "bangnangtaen", "วัดหอมเกร็ด – อนุสรณ์บางนางแท่น 4.71 กม." },
         new[] { "2027-01-09", "จุดประทีป", "bangnangtaen", null },
         new[] { "2027-01-10", "ตักบาตร", "bangnangtaen", null },
         new[] { "2027-01-10", Welcome, "songphinong", "โลตัสแลนด์ – วัดสองพี่น้อง 3.44 กม." },
         new[] { "2027-01-12", "จุดประทีป", "songphinong", null },
         new[] { "2027-01-13", "ตักบาตร", "songphinong", null },
         new[] { "2027-01-13", Welcome, "watbotbon", "วัดตะเคียน – วัดโบสถ์บน 3.2 กม." },
         new[] { "2027-01-16", "จุดประทีป", "watbotbon", null },
         new[] { "2027-01-17", "ตักบาตร", "watbotbon", null },
         new[] { "2027-01-17", Welcome, "bangpla", "วัดบางภาษี – บางปลา 5.58 กม." },
         new[] { "2027-01-21", "จุดประทีป", "bangpla", null },
         new[] { "2027-01-22", "ตักบาตร", "bangpla", null },
         new[] { "2027-01-24", Welcome, "wat", "รร.สามัคคีราษฎร์บำรุง – วัดพธก. 10.87 กม." },
         new[] { "2027-01-30", "ตักบาตร", "thanonsikhao", null },
         new[] { "2027-01-31", "จุดประทีป", "wat", null },
      };

      /// <summary>ปฏิทินกิจกรรม id a01–a20 ตามลำดับ — ACTIVITIES</summary>
      public static readonly IReadOnlyList<FareActivity> Activities = ActivityRows
         .Select((r, i) => new FareActivity(
            "a" + (i + 1).ToString("00", System.Globalization.CultureInfo.InvariantCulture),
            r[0], r[1], r[2],
            r[3] == null ? null : (r[3].EndsWith(" กม.") ? r[3].Substring(0, r[3].Length - 4) + "\u00a0กม." : r[3]),
            false))
         .ToArray();

      /// <summary>กิจกรรมที่ไม่จัดรถ — NO_TRANSPORT_ACTIVITY_NAMES (ตอนนี้ว่าง)</summary>
      public static readonly IReadOnlyList<string> NoTransportActivityNames = new string[0];

      /// <summary>กิจกรรมจัดรถ — BOOKABLE_ACTIVITIES</summary>
      public static readonly IReadOnlyList<FareActivity> BookableActivities = Activities
         .Where(a => !NoTransportActivityNames.Contains(a.Name))
         .ToArray();
   }
}
