// ชนิดข้อมูลของตัวคำนวณค่ารถงานธรรมยาตรา (C# 7.3 / .NET Framework 4.6.1+ / .NET Standard 2.0)
// สำเนาจากฝั่ง JS: src/utils/dhammayatraFare.js + src/config/dhammayatra.js

using System.Collections.Generic;

namespace Dhammayatra.Fare
{
   /// <summary>แบบการร่วมงาน</summary>
   public enum FareMode
   {
      /// <summary>ไป-กลับ (JS: 'roundtrip')</summary>
      RoundTrip,
      /// <summary>พักค้าง (JS: 'overnight')</summary>
      Overnight,
   }

   /// <summary>แบบการร่วมงานที่จุดออกรถนี้เลือกได้ (ตามจังหวัด)</summary>
   public enum Eligibility
   {
      /// <summary>เลือกได้ทั้งไป-กลับและพักค้าง ไป-กลับได้ทุกวัน (JS: 'choose')</summary>
      Choose,
      /// <summary>พักค้าง หรือไป-กลับเฉพาะ FareConfig.RoundTripOpenDays (JS: 'limited')</summary>
      Limited,
      /// <summary>ไป-กลับเท่านั้น (JS: 'roundTripOnly') — ตั้งแต่ 2026-12-20 ไม่มีจังหวัดไหนได้ค่านี้แล้ว</summary>
      RoundTripOnly,
   }

   /// <summary>กิจกรรม 1 รายการในปฏิทิน</summary>
   public sealed class FareActivity
   {
      public FareActivity(string id, string date, string name, string venue, string route, bool isExtra)
      {
         Id = id;
         Date = date;
         Name = name;
         Venue = venue;
         Route = route;
         IsExtra = isExtra;
      }

      /// <summary>เช่น "a05" · กิจกรรมเสริมของรอบพักค้าง = "extra-YYYY-MM-DD"</summary>
      public string Id { get; private set; }
      /// <summary>YYYY-MM-DD แบบ ค.ศ. (2570 = 2027)</summary>
      public string Date { get; private set; }
      public string Name { get; private set; }
      /// <summary>key ใน FareConfig.Venues</summary>
      public string Venue { get; private set; }
      /// <summary>เส้นทาง + ระยะเดิน แค่แสดงผล ไม่ใช้คำนวณ (null ได้)</summary>
      public string Route { get; private set; }
      /// <summary>กิจกรรมเสริมจาก FareConfig.ExtraDayActivities (ไม่ใช่กิจกรรมจัดรถ)</summary>
      public bool IsExtra { get; private set; }
   }

   /// <summary>ช่วงวันพัก [มาถึง, กลับ]</summary>
   public sealed class StayRange
   {
      public StayRange(string start, string end)
      {
         Start = start;
         End = end;
      }

      public string Start { get; private set; }
      public string End { get; private set; }
   }

   /// <summary>รอบพักค้าง</summary>
   public sealed class OvernightRound
   {
      public string Id { get; set; }
      /// <summary>วันที่ต้องมา (บังคับ) เรียงตามวัน</summary>
      public IReadOnlyList<string> Days { get; set; }
      /// <summary>วันก่อนรอบที่มาก่อนได้ (ตอนนี้ไม่มีรอบไหนใช้)</summary>
      public IReadOnlyList<string> OptionalBefore { get; set; }
      /// <summary>วันหลังรอบที่อยู่ต่อได้ (ตอนนี้ไม่มีรอบไหนใช้)</summary>
      public IReadOnlyList<string> OptionalAfter { get; set; }
      /// <summary>ช่วงวันที่มาได้ — มีค่า = ผู้ใช้ติ๊กกิจกรรมเอง</summary>
      public IReadOnlyList<StayRange> Stays { get; set; }
      /// <summary>ติ๊กวัน key แล้วติ๊กวันใน value ให้อัตโนมัติ (ไม่ต่อทอด)</summary>
      public IReadOnlyDictionary<string, IReadOnlyList<string>> AutoTick { get; set; }
      /// <summary>ชุดวันที่ติ๊กได้จริง</summary>
      public IReadOnlyList<IReadOnlyList<string>> ChoiceSets { get; set; }
      /// <summary>ชุดที่ติ๊กแล้วเป็นแบบไป-กลับ (ไม่คำนวณแบบพักค้าง)</summary>
      public IReadOnlyList<IReadOnlyList<string>> RoundTripSets { get; set; }
   }

   /// <summary>แถวในไฟล์ราคากลาง (src/stores/dhammayatraStandardPrice.js)</summary>
   public sealed class PriceRow
   {
      public PriceRow(string province, string amphur, string point, double? van, double? fan, double? air1, double? air2, double? toWat)
      {
         Province = province;
         Amphur = amphur;
         Point = point;
         Van = van;
         Fan = fan;
         Air1 = air1;
         Air2 = air2;
         ToWat = toWat;
      }

      public string Province { get; private set; }
      public string Amphur { get; private set; }
      public string Point { get; private set; }
      public double? Van { get; private set; }
      public double? Fan { get; private set; }
      public double? Air1 { get; private set; }
      public double? Air2 { get; private set; }
      public double? ToWat { get; private set; }

      /// <summary>ค่าตามชื่อคอลัมน์ (van / fan / air1 / air2 / toWat) — ไม่มีคอลัมน์ = null</summary>
      public double? Column(string name)
      {
         switch (name)
         {
            case "van": return Van;
            case "fan": return Fan;
            case "air1": return Air1;
            case "air2": return Air2;
            case "toWat": return ToWat;
            default: return null;
         }
      }
   }

   /// <summary>แถวในไฟล์ระยะทางรายอำเภอ (src/stores/dhammayatraDistance.js)</summary>
   public sealed class DistanceRow
   {
      public DistanceRow(string region, string province, string amphur, double? toWat,
         double? lotusland, double? bangnangtaen, double? watbotbon, double? bangpla)
      {
         Region = region;
         Province = province;
         Amphur = amphur;
         ToWat = toWat;
         Lotusland = lotusland;
         Bangnangtaen = bangnangtaen;
         Watbotbon = watbotbon;
         Bangpla = bangpla;
      }

      public string Region { get; private set; }
      public string Province { get; private set; }
      public string Amphur { get; private set; }
      public double? ToWat { get; private set; }
      public double? Lotusland { get; private set; }
      public double? Bangnangtaen { get; private set; }
      public double? Watbotbon { get; private set; }
      public double? Bangpla { get; private set; }

      /// <summary>ค่าตามชื่อคอลัมน์ — ไม่มีคอลัมน์ (เช่น wat, thanonsikhao) = null</summary>
      public double? Column(string name)
      {
         switch (name)
         {
            case "toWat": return ToWat;
            case "lotusland": return Lotusland;
            case "bangnangtaen": return Bangnangtaen;
            case "watbotbon": return Watbotbon;
            case "bangpla": return Bangpla;
            default: return null;
         }
      }
   }

   /// <summary>จุดออกรถ 1 จุด (ผลจาก FareCalculator.BuildOrigins)</summary>
   public sealed class FareOrigin
   {
      public string Province { get; set; }
      public string Amphur { get; set; }
      public string Point { get; set; }
      /// <summary>ราคากลางตามประเภทรถ (key = FareConfig.VehicleTypes) — null = ไม่มีข้อมูล</summary>
      public IReadOnlyDictionary<string, double?> Prices { get; set; }
      /// <summary>ระยะทางมาวัดพระธรรมกาย (กม. เที่ยวเดียว) — null = ไม่มีข้อมูล</summary>
      public double? ToWat { get; set; }
      /// <summary>ระยะทางไปพื้นที่จัดงาน (key = FareConfig.Venues) — null = ไม่มีข้อมูล</summary>
      public IReadOnlyDictionary<string, double?> VenueKm { get; set; }

      public double? KmTo(string venue)
      {
         double? km;
         return venue != null && VenueKm != null && VenueKm.TryGetValue(venue, out km) ? km : null;
      }
   }

   /// <summary>กิจกรรมที่เลือกของวันหนึ่ง</summary>
   public sealed class DayActivities
   {
      public DayActivities(string date, IReadOnlyList<FareActivity> activities)
      {
         Date = date;
         Activities = activities;
      }

      public string Date { get; private set; }
      public IReadOnlyList<FareActivity> Activities { get; private set; }
   }

   /// <summary>บรรทัดค่ารถ 1 ข้อ</summary>
   public sealed class FareLine
   {
      /// <summary>เลขข้อตามเอกสาร 1–6</summary>
      public int No { get; set; }
      public string Label { get; set; }
      /// <summary>บาท — null = คิดไม่ได้ (ข้อมูลขาด)</summary>
      public int? Amount { get; set; }
      /// <summary>วิธีคิด (ข้อความที่หน้าเว็บแสดงใน "ดูวิธีคำนวณ")</summary>
      public string Formula { get; set; }
      /// <summary>ไม่มีข้อมูลระยะทาง (ยอด 0)</summary>
      public bool NoData { get; set; }
      /// <summary>หน้าเว็บแสดง 0 เฉย ๆ คำอธิบายอยู่ใน "ดูวิธีคำนวณ"</summary>
      public bool QuietZero { get; set; }
   }

   /// <summary>ข้อมูลที่ผู้ใช้เลือก</summary>
   public sealed class FareRequest
   {
      public FareRequest()
      {
         ActivityIds = new List<string>();
         FuelPrice = FareConfig.FixedFuelPrice;
      }

      public FareOrigin Origin { get; set; }
      /// <summary>"รถตู้" / "รถบัสพัดลม" / "รถบัสแอร์1 ชั้น" / "รถบัสแอร์2 ชั้น" (ดู FareConfig.VehicleTypes)</summary>
      public string VehicleType { get; set; }
      public FareMode Mode { get; set; }
      /// <summary>ไป-กลับ: id กิจกรรมที่ติ๊ก · พักค้างรอบที่มี Stays: id กิจกรรมที่ติ๊ก</summary>
      public IList<string> ActivityIds { get; set; }
      /// <summary>พักค้าง: id รอบใน FareConfig.OvernightRounds เช่น "r05"</summary>
      public string RoundId { get; set; }
      /// <summary>พักค้าง: วันมาถึง (null = วันแรกที่บังคับ · รอบที่มี Stays ใช้ FareCalculator.RoundStayForDates)</summary>
      public string RoundStartDay { get; set; }
      /// <summary>พักค้าง: วันกลับ (null = วันสุดท้ายที่บังคับ)</summary>
      public string RoundEndDay { get; set; }
      /// <summary>ราคาน้ำมันของพักค้าง (ค่าเริ่ม = FareConfig.FixedFuelPrice) · ไป-กลับใช้ FareConfig.RoundTripFuelPrice เสมอ</summary>
      public double? FuelPrice { get; set; }
   }

   /// <summary>ผลคำนวณ</summary>
   public sealed class FareResult
   {
      public IReadOnlyList<FareLine> Lines { get; set; }
      /// <summary>ยอดรวม (บรรทัดที่ Amount = null นับเป็น 0)</summary>
      public int Total { get; set; }
      /// <summary>false = มีบางข้อคิดไม่ได้ ดู Missing</summary>
      public bool Complete { get; set; }
      public IReadOnlyList<FareLine> Missing { get; set; }
      /// <summary>ราคากลางที่ใช้จริง (หลังเพดาน / อัตรางานบุญ / จังหวัดเดียวกัน)</summary>
      public int? StandardPrice { get; set; }
      public Eligibility Eligibility { get; set; }
      public int Trips { get; set; }
      public int Nights { get; set; }
      public IReadOnlyList<DayActivities> Days { get; set; }
      public IReadOnlyList<string> StayDays { get; set; }
      public int ActivityCount { get; set; }
   }
}
