// Anonymous aggregated civil servant gender counts (no personal data, names, IDs, or salaries)
// Source period: 1 ตุลาคม 2569 (งบประมาณ 2570)

export interface GenderCountPair {
  male: number;
  female: number;
}

export interface UnitStaffGenderRecord {
  unitKey: string;
  schoolName: string;
  unitType: "school" | "district_office";
  director: GenderCountPair;
  deputy: GenderCountPair;
  teacher: GenderCountPair;
  districtAdmin: GenderCountPair;
  supervisor: GenderCountPair;
  other: GenderCountPair;
  totalMale: number;
  totalFemale: number;
  vacantCount: number;
}

export interface StaffGenderSummaryData {
  sourcePeriod: string;
  units: UnitStaffGenderRecord[];
}

export const STAFF_GENDER_BASELINE: StaffGenderSummaryData = {
  "sourcePeriod": "1 ตุลาคม 2569 (งบประมาณ 2570)",
  "units": [
    {
      "unitKey": "district_office",
      "schoolName": "สำนักงานเขตพื้นที่การศึกษาแม่ฮ่องสอน เขต 1",
      "unitType": "district_office",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 0
      },
      "districtAdmin": {
        "male": 2,
        "female": 2
      },
      "supervisor": {
        "male": 0,
        "female": 4
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 6,
      "vacantCount": 14
    },
    {
      "unitKey": "ชุมชนบ้านหมอกจำแป่",
      "schoolName": "ชุมชนบ้านหมอกจำแป่",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 13
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 6,
      "totalFemale": 13,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่สะงา",
      "schoolName": "บ้านแม่สะงา",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 6,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยขาน",
      "schoolName": "บ้านห้วยขาน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 8
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านนาป่าแปก",
      "schoolName": "บ้านนาป่าแปก",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านรักไทย",
      "schoolName": "บ้านรักไทย",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 11
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 11,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยโป่งอ่อน",
      "schoolName": "บ้านห้วยโป่งอ่อน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 1,
      "vacantCount": 0
    },
    {
      "unitKey": "ร่มเกล้าปางตองในโครงการตามพระราชดำริ",
      "schoolName": "ร่มเกล้าปางตองในโครงการตามพระราชดำริ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 10,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 11,
      "totalFemale": 9,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยมะเขือส้ม",
      "schoolName": "บ้านห้วยมะเขือส้ม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "ชุมชนบ้านปางหมู",
      "schoolName": "ชุมชนบ้านปางหมู",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านกุงไม้สักมิตรภาพที่98",
      "schoolName": "บ้านกุงไม้สักมิตรภาพที่98",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านทุ่งกองมู",
      "schoolName": "บ้านทุ่งกองมู",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านสบสอย",
      "schoolName": "บ้านสบสอย",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านในสอย",
      "schoolName": "บ้านในสอย",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 14
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 15,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านไม้สะเป่",
      "schoolName": "บ้านไม้สะเป่",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านสบป่อง",
      "schoolName": "บ้านสบป่อง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านใหม่",
      "schoolName": "บ้านใหม่",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยปมฝาด",
      "schoolName": "บ้านห้วยปมฝาด",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยปูลิง",
      "schoolName": "บ้านห้วยปูลิง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 6,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยปูเลย",
      "schoolName": "บ้านห้วยปูเลย",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยตอง",
      "schoolName": "บ้านห้วยตอง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหัวน้ำแม่ฮ่องสอน",
      "schoolName": "บ้านหัวน้ำแม่ฮ่องสอน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 1,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านท่าโป่งแดง",
      "schoolName": "บ้านท่าโป่งแดง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 6,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยเดื่อ",
      "schoolName": "บ้านห้วยเดื่อ",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "อนุบาลเมืองป่าปุ๊มิตรภาพที่29",
      "schoolName": "อนุบาลเมือง (ป่าปุ๊มิตรภาพที่ 29)",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านน้ำเพียงดิน",
      "schoolName": "บ้านน้ำเพียงดิน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยเสือเฒ่าเจ้ากอแก้วอุปถัมภ์",
      "schoolName": "บ้านห้วยเสือเฒ่า (เจ้ากอแก้วอุปถัมภ์ )",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "ชุมชนบ้านผาบ่อง",
      "schoolName": "ชุมชนบ้านผาบ่อง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 11
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 11,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านน้ำส่อม",
      "schoolName": "บ้านน้ำส่อม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 1
    },
    {
      "unitKey": "อนุบาลแม่ฮ่องสอน",
      "schoolName": "อนุบาลแม่ฮ่องสอน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 2
      },
      "teacher": {
        "male": 6,
        "female": 25
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 27,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยโป่ง",
      "schoolName": "บ้านห้วยโป่ง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 1,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านยอดดอยวิทยา",
      "schoolName": "บ้านยอดดอยวิทยา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านกลาง",
      "schoolName": "บ้านกลาง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแก่นฟ้า",
      "schoolName": "บ้านแก่นฟ้า",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านป่าลาน",
      "schoolName": "บ้านป่าลาน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 11
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 11,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยช่างคำ",
      "schoolName": "บ้านห้วยช่างคำ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "เสรีวิทยา",
      "schoolName": "เสรีวิทยา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 10,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านไม้ซางหนาม",
      "schoolName": "บ้านไม้ซางหนาม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่จ๋า",
      "schoolName": "บ้านแม่จ๋า",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านหนองเขียว",
      "schoolName": "บ้านหนองเขียว",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยผา",
      "schoolName": "บ้านห้วยผา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 7,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 9,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "ไทยรัฐวิทยา99บ้านแม่สุยะ",
      "schoolName": "ไทยรัฐวิทยา 99 (บ้านแม่สุยะ)",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 12
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 12,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านนาปลาจาด",
      "schoolName": "บ้านนาปลาจาด",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยผึ้ง",
      "schoolName": "บ้านห้วยผึ้ง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านคาหาน",
      "schoolName": "บ้านคาหาน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านใหม่ห้วยหวาย",
      "schoolName": "บ้านใหม่ห้วยหวาย",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 4,
      "vacantCount": 1
    },
    {
      "unitKey": "เขตพื้นที่การศึกษาอำเภอเมืองแม่ฮ่องสอน",
      "schoolName": "เขตพื้นที่การศึกษาอำเภอเมืองแม่ฮ่องสอน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 4,
      "vacantCount": 2
    },
    {
      "unitKey": "ขุนยวม",
      "schoolName": "ขุนยวม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 1
      },
      "teacher": {
        "male": 3,
        "female": 15
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 16,
      "vacantCount": 0
    },
    {
      "unitKey": "อนุบาลขุนยวม",
      "schoolName": "อนุบาลขุนยวม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 8
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 9,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านแม่สุริน",
      "schoolName": "บ้านแม่สุริน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่สะเป่ใต้",
      "schoolName": "บ้านแม่สะเป่ใต้",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "ชุมชนต่อแพวิทยา",
      "schoolName": "ชุมชนต่อแพวิทยา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 12
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 12,
      "vacantCount": 0
    },
    {
      "unitKey": "ห้วยต้นนุ่นวิทยา",
      "schoolName": "ห้วยต้นนุ่นวิทยา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยนา",
      "schoolName": "บ้านห้วยนา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "ต.ช.ด.บำรุงที่60",
      "schoolName": "ต.ช.ด.บำรุงที่ 60",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "ชุมชนบ้านเมืองปอน",
      "schoolName": "ชุมชนบ้านเมืองปอน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 6,
      "totalFemale": 9,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านท่าหินส้ม",
      "schoolName": "บ้านท่าหินส้ม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหนองแห้ง",
      "schoolName": "บ้านหนองแห้ง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 10,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่ลาก๊ะ",
      "schoolName": "บ้านแม่ลาก๊ะ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่โข่จู",
      "schoolName": "บ้านแม่โข่จู",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านมะหินหลวง",
      "schoolName": "บ้านมะหินหลวง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 4,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านแม่กิ๊",
      "schoolName": "บ้านแม่กิ๊",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยส้าน",
      "schoolName": "บ้านห้วยส้าน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านพัฒนา",
      "schoolName": "บ้านพัฒนา",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านนางิ้ว",
      "schoolName": "บ้านนางิ้ว",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านคำสุข",
      "schoolName": "บ้านคำสุข",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านปางตอง",
      "schoolName": "บ้านปางตอง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 6,
        "female": 8
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่อูคอ",
      "schoolName": "บ้านแม่อูคอ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่อูคอหลวง",
      "schoolName": "บ้านแม่อูคอหลวง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหัวแม่สุริน",
      "schoolName": "บ้านหัวแม่สุริน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหัวปอน",
      "schoolName": "บ้านหัวปอน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 1,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่หาด",
      "schoolName": "บ้านแม่หาด",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่ออ",
      "schoolName": "บ้านแม่ออ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหว่าโน",
      "schoolName": "บ้านหว่าโน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่แจ๊ะ",
      "schoolName": "บ้านแม่แจ๊ะ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่โกปี่",
      "schoolName": "บ้านแม่โกปี่",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 3,
      "vacantCount": 1
    },
    {
      "unitKey": "เขตพื้นที่การศึกษาอำเภอขุนยวม",
      "schoolName": "เขตพื้นที่การศึกษาอำเภอขุนยวม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 6,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "อนุบาลปายเวียงใต้",
      "schoolName": "อนุบาลปาย (เวียงใต้)",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 21
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 21,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านน้ำฮู",
      "schoolName": "บ้านน้ำฮู",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 1
      },
      "teacher": {
        "male": 3,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านใหม่สหสัมพันธ์",
      "schoolName": "บ้านใหม่สหสัมพันธ์",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 7,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านเวียงเหนือ",
      "schoolName": "บ้านเวียงเหนือ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 8
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 8,
      "vacantCount": 1
    },
    {
      "unitKey": "สังวาลย์วิทย์3",
      "schoolName": "สังวาลย์วิทย์ 3",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 9,
      "vacantCount": 0
    },
    {
      "unitKey": "ชุมชนบ้านแม่ฮี้",
      "schoolName": "ชุมชนบ้านแม่ฮี้",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 5,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 6,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่ปิง",
      "schoolName": "บ้านแม่ปิง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 10,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านทุ่งยาว",
      "schoolName": "บ้านทุ่งยาว",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 11
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 12,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านทุ่งโป่งมิตรภาพที่78",
      "schoolName": "บ้านทุ่งโป่งมิตรภาพที่ 78",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแพมบก",
      "schoolName": "บ้านแพมบก",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านสบแพม",
      "schoolName": "บ้านสบแพม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่อีแลบ",
      "schoolName": "บ้านแม่อีแลบ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านปางปึงราษฎร์บำรุง",
      "schoolName": "บ้านปางปึงราษฎร์บำรุง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านเมืองแปง",
      "schoolName": "บ้านเมืองแปง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 6,
        "female": 11
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 11,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านผาสำราญ",
      "schoolName": "บ้านผาสำราญ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านห้วยหมีศรีสวัสดิ์",
      "schoolName": "บ้านห้วยหมีศรีสวัสดิ์",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแกงหอม",
      "schoolName": "บ้านแกงหอม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 6,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแกงหอมสาขาบ้านม้ง",
      "schoolName": "บ้านแกงหอม สาขาบ้านม้ง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 0,
      "totalFemale": 1,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านสบสา",
      "schoolName": "บ้านสบสา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่นาเติง",
      "schoolName": "บ้านแม่นาเติง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 7,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านปางแปก",
      "schoolName": "บ้านปางแปก",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านไทรงาม",
      "schoolName": "บ้านไทรงาม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านดอยผีลู",
      "schoolName": "บ้านดอยผีลู",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 7,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านหมอแปง",
      "schoolName": "บ้านหมอแปง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านป่ายาง",
      "schoolName": "บ้านป่ายาง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านน้ำปลามุง",
      "schoolName": "บ้านน้ำปลามุง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านโป่งสา",
      "schoolName": "บ้านโป่งสา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 10,
      "vacantCount": 0
    },
    {
      "unitKey": "ปางตองประชาสรรค์",
      "schoolName": "ปางตองประชาสรรค์",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านขุนสาใน",
      "schoolName": "บ้านขุนสาใน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 9,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่เหมืองหลวง",
      "schoolName": "บ้านแม่เหมืองหลวง",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 7,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 7,
      "totalFemale": 3,
      "vacantCount": 1
    },
    {
      "unitKey": "เขตพื้นที่การศึกษาอำเภอปาย",
      "schoolName": "เขตพื้นที่การศึกษาอำเภอปาย",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 8
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 8,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านแม่ละนา",
      "schoolName": "บ้านแม่ละนา",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 3,
        "female": 7
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 7,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยเฮี๊ยะ",
      "schoolName": "บ้านห้วยเฮี๊ยะ",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 2,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านปางคาม",
      "schoolName": "บ้านปางคาม",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 6,
      "totalFemale": 9,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านยาป่าแหน",
      "schoolName": "บ้านยาป่าแหน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 2
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 2,
      "vacantCount": 0
    },
    {
      "unitKey": "อนุบาลปางมะผ้า",
      "schoolName": "อนุบาลปางมะผ้า",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 2,
        "female": 0
      },
      "teacher": {
        "male": 13,
        "female": 21
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 16,
      "totalFemale": 21,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านน้ำริน",
      "schoolName": "บ้านน้ำริน",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 6
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "ศูนย์ปางมะผ้าในโครงการตามพระราชดำริ",
      "schoolName": "ศูนย์ปางมะผ้าในโครงการตามพระราชดำริ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านกึ้ดสามสิบ",
      "schoolName": "บ้านกึ้ดสามสิบ",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 9,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านนาปู่ป้อม",
      "schoolName": "บ้านนาปู่ป้อม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 15
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 16,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านนาปู่ป้อมสาขาทุ่งสาแล",
      "schoolName": "บ้านนาปู่ป้อม (สาขาทุ่งสาแล)",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 0
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 0,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านน้ำฮูผาเสื่อ",
      "schoolName": "บ้านน้ำฮูผาเสื่อ",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านซอแบะ",
      "schoolName": "บ้านซอแบะ",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 4,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านปางบอนวัฒนาคาร",
      "schoolName": "บ้านปางบอนวัฒนาคาร",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 0,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 3,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านทุ่งหลวงวัฒนาคาร",
      "schoolName": "บ้านทุ่งหลวงวัฒนาคาร",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 5,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านถ้ำลอด",
      "schoolName": "บ้านถ้ำลอด",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 11,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านเมืองแพม",
      "schoolName": "บ้านเมืองแพม",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 3
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 4,
      "vacantCount": 1
    },
    {
      "unitKey": "บ้านห้วยแห้ง",
      "schoolName": "บ้านห้วยแห้ง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านผามอน",
      "schoolName": "บ้านผามอน",
      "unitType": "school",
      "director": {
        "male": 0,
        "female": 1
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 5
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 1,
      "totalFemale": 6,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านวนาหลวง",
      "schoolName": "บ้านวนาหลวง",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 1,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 10
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 6,
      "totalFemale": 10,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านจ่าโบ่",
      "schoolName": "บ้านจ่าโบ่",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 2,
        "female": 4
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 3,
      "totalFemale": 4,
      "vacantCount": 0
    },
    {
      "unitKey": "บ้านลุกป่าก๊อ",
      "schoolName": "บ้านลุกป่าก๊อ",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 4,
        "female": 1
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 5,
      "totalFemale": 1,
      "vacantCount": 0
    },
    {
      "unitKey": "เขตพื้นที่การศึกษาอำเภอปางมะผ้า",
      "schoolName": "เขตพื้นที่การศึกษาอำเภอปางมะผ้า",
      "unitType": "school",
      "director": {
        "male": 1,
        "female": 0
      },
      "deputy": {
        "male": 0,
        "female": 0
      },
      "teacher": {
        "male": 1,
        "female": 9
      },
      "districtAdmin": {
        "male": 0,
        "female": 0
      },
      "supervisor": {
        "male": 0,
        "female": 0
      },
      "other": {
        "male": 0,
        "female": 0
      },
      "totalMale": 2,
      "totalFemale": 9,
      "vacantCount": 1
    }
  ]
};
