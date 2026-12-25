# ตัวคำนวณค่ารถธรรมยาตรา — C# 7.3

สำเนาของ `src/utils/dhammayatraFare.js` + `src/config/dhammayatra.js` สำหรับระบบที่เขียน C#
ให้ผลเท่าหน้าเว็บ `/dhammayatra` ทุกบาท และข้อความวิธีคิดตรงกันทุกตัวอักษร (เทียบแล้วกว่า 1.6 แสนกรณี)

- **C# 7.3** + **.NET Standard 2.0** → ใช้ได้กับ .NET Framework 4.6.1 ขึ้นไป, .NET Core, .NET 5+
- ไม่มี dependency ภายนอก
- จะ reference โปรเจกต์ `DhammayatraFare/DhammayatraFare.csproj` หรือก๊อปไฟล์ `.cs` ทั้ง 5 ไฟล์ใน `DhammayatraFare/` ไปใส่โปรเจกต์เดิมก็ได้

| ไฟล์ | หน้าที่ |
|---|---|
| `FareCalculator.cs` | ฟังก์ชันคำนวณ (`Calculate`, `ValidateSelection`, `EligibilityOf`, `ToggleChoiceDate` ฯลฯ) |
| `FareConfig.cs` | กติกาทั้งหมด (ราคาน้ำมัน 41, เพดาน, รอบพักค้าง, ปฏิทินกิจกรรม a01–a20) |
| `FareModels.cs` | ชนิดข้อมูล (`FareRequest`, `FareResult`, `FareLine`, `FareOrigin` ฯลฯ) |
| `FareData.cs` + `FareData.g.cs` | จุดออกรถ 1,062 จุด (`.g.cs` สร้างจากไฟล์ JS ห้ามแก้มือ) |

## ตัวอย่าง

```csharp
using Dhammayatra.Fare;

var origin = FareData.FindOrigin("ชัยนาท", "เนินขาม", "เนินขาม");

// ไป-กลับ 6 ม.ค. ตักบาตร (a05) + ต้อนรับพระธรรมยาตรา (a06)
var rt = FareCalculator.Calculate(new FareRequest
{
   Origin = origin,
   VehicleType = FareConfig.Van,          // "รถตู้"
   Mode = FareMode.RoundTrip,
   ActivityIds = new List<string> { "a05", "a06" },
});
// rt.Total = ยอดรวม · rt.Lines = รายข้อ (No, Label, Amount, Formula)

// พักค้างรอบ 5–6 ม.ค.
var on = FareCalculator.Calculate(new FareRequest
{
   Origin = origin,
   VehicleType = FareConfig.Van,
   Mode = FareMode.Overnight,
   RoundId = "r05",
});

// รอบที่ติ๊กกิจกรรมเอง (r01, r21): ส่ง id กิจกรรม + ช่วงวันพัก
var round = FareCalculator.FindRound("r21");
var ids = new List<string> { "a16", "a17" };                     // 21, 22 ม.ค.
var stay = FareCalculator.RoundStayForDates(round, FareCalculator.ChoiceDates(round, ids));
var r21 = FareCalculator.Calculate(new FareRequest
{
   Origin = origin, VehicleType = FareConfig.Van, Mode = FareMode.Overnight,
   RoundId = "r21", ActivityIds = ids, RoundStartDay = stay.Start, RoundEndDay = stay.End,
});
```

ก่อนคำนวณควรตรวจด้วย `FareCalculator.ValidateSelection(...)` (คืนข้อความ error ภาษาไทย หรือ `null`)
และ `FareCalculator.RoundTripDaysFor(origin)` (จังหวัดพักค้างเท่านั้นไป-กลับได้เฉพาะ 1 และ 24 ม.ค.)

## ⚠️ แก้กติกาฝั่ง JS แล้วต้องแก้ที่นี่ตาม

1. แก้ `FareConfig.cs` / `FareCalculator.cs` ให้ตรงกับ JS
2. ถ้าแก้ไฟล์ข้อมูล (`src/stores/dhammayatra*.js`): `node csharp/generate-data.mjs`
3. เทียบผล (ต้องมี .NET SDK):

```bash
node csharp/ParityTest/make-cases.mjs /tmp/fare-cases.jsonl
```

```bash
dotnet run -c Release --project csharp/ParityTest -- /tmp/fare-cases.jsonl
```

ต้องได้ "ผ่านทุกกรณี" — ไม่ตรงจะพิมพ์ข้อความ JS กับ C# ให้เทียบ
