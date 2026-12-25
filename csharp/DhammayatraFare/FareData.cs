// รายการจุดออกรถ — ข้อมูลดิบอยู่ใน FareData.g.cs (สร้างจากไฟล์ JS ด้วย csharp/generate-data.mjs ห้ามแก้มือ)

using System;
using System.Collections.Generic;
using System.Linq;

namespace Dhammayatra.Fare
{
   public static partial class FareData
   {
      static readonly Lazy<IReadOnlyList<FareOrigin>> origins =
         new Lazy<IReadOnlyList<FareOrigin>>(() => FareCalculator.BuildOrigins(PriceRows, DistanceRows));

      /// <summary>จุดออกรถทั้งหมด 1,062 จุด (ตัวคำนวณรับได้ทุกจุด)</summary>
      public static IReadOnlyList<FareOrigin> Origins
      {
         get { return origins.Value; }
      }

      /// <summary>จุดออกรถที่หน้าเว็บให้เลือก (ไม่มี FareConfig.ExcludedProvinces)</summary>
      public static IEnumerable<FareOrigin> SelectableOrigins
      {
         get { return Origins.Where(o => !FareConfig.ExcludedProvinces.Contains(o.Province)); }
      }

      /// <summary>หาจุดออกรถด้วย จังหวัด + อำเภอ + จุดออกรถ — ไม่เจอ = null</summary>
      public static FareOrigin FindOrigin(string province, string amphur, string point)
      {
         return Origins.FirstOrDefault(o => o.Province == province && o.Amphur == amphur && o.Point == point);
      }
   }
}
