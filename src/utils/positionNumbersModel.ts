import type { SchoolStaffingRecord } from '../types/staffing';
import type { StaffGenderSummaryData, UnitStaffGenderRecord } from '../data/staffGender2569';
import {
  EXTERNAL_DISTRICT_CODE,
  type OverallSimulationOverride,
  type TransferPositionType,
} from './overallStaffingModel';

export type PositionUnitType = 'school' | 'district_office';

export const DISTRICT_OFFICE_CODE = '1058010000';
export const DISTRICT_OFFICE_NAME = 'สำนักงานเขตพื้นที่การศึกษาแม่ฮ่องสอน เขต 1';

export type PositionCategory =
  | 'director'
  | 'deputy'
  | 'teacher'
  | 'royal_decree'
  | 'contract'
  | 'support'
  | 'district_admin'
  | 'supervisor'
  | 'other';

export type PositionCategoryGroup =
  | 'all'
  | 'admin'
  | 'teacher'
  | 'supplement'
  | 'district_office'
  | 'support_other';

export type PositionStatus = 'occupied' | 'vacant';

export interface SchoolPositionItem {
  id: string;
  schoolCode: string;
  schoolName: string;
  unitType?: PositionUnitType;
  directPayNo?: string;
  positionNo: string;
  category: PositionCategory;
  positionTitle: string;
  academicRank?: string;
  status: PositionStatus;
  holderName: string;
  majorSubject: string;
  sourcePeriod?: string;
  note: string;
  updatedAt: string;
}

export const POSITION_CATEGORIES_ORDER: readonly PositionCategory[] = [
  'director',
  'deputy',
  'teacher',
  'royal_decree',
  'contract',
  'district_admin',
  'supervisor',
  'support',
  'other',
];

export const POSITION_CATEGORY_LABELS: Record<PositionCategory, string> = {
  director: 'ผู้อำนวยการสถานศึกษา',
  deputy: 'รองผู้อำนวยการสถานศึกษา',
  teacher: 'ข้าราชการครู / ครูผู้ช่วย',
  royal_decree: 'พนักงานราชการ (พรก.)',
  contract: 'ครูอัตราจ้าง',
  district_admin: 'ผู้บริหาร สพป. (ผอ./รอง ผอ.สพป.)',
  supervisor: 'ศึกษานิเทศก์',
  support: 'ลูกจ้าง / สนับสนุน (ข้อ 7.3)',
  other: 'ตำแหน่งอื่น ๆ',
};

export const POSITION_CATEGORY_SHORT_LABELS: Record<PositionCategory, string> = {
  director: 'ผอ.สถานศึกษา',
  deputy: 'รอง ผอ.',
  teacher: 'ข้าราชการครู',
  royal_decree: 'พรก.',
  contract: 'อัตราจ้าง',
  district_admin: 'ผู้บริหาร สพป.',
  supervisor: 'ศึกษานิเทศก์',
  support: 'ลูกจ้าง/สนับสนุน',
  other: 'อื่น ๆ',
};

export const POSITION_GROUP_TABS: ReadonlyArray<{
  id: PositionCategoryGroup;
  label: string;
  categories: readonly PositionCategory[];
}> = [
  {
    id: 'all',
    label: 'ทั้งหมด',
    categories: POSITION_CATEGORIES_ORDER,
  },
  {
    id: 'admin',
    label: 'ผู้บริหารสถานศึกษา',
    categories: ['director', 'deputy'],
  },
  {
    id: 'teacher',
    label: 'ข้าราชการครู',
    categories: ['teacher'],
  },
  {
    id: 'supplement',
    label: 'พรก. / อัตราจ้าง',
    categories: ['royal_decree', 'contract'],
  },
  {
    id: 'district_office',
    label: 'สพป. / ศึกษานิเทศก์',
    categories: ['district_admin', 'supervisor'],
  },
  {
    id: 'support_other',
    label: 'ลูกจ้าง / อื่น ๆ',
    categories: ['support', 'other'],
  },
];

export const DEFAULT_TITLES_BY_CATEGORY: Record<PositionCategory, string> = {
  director: 'ผู้อำนวยการสถานศึกษา',
  deputy: 'รองผู้อำนวยการสถานศึกษา',
  teacher: 'ครู',
  royal_decree: 'พนักงานราชการ (ครูผู้สอน)',
  contract: 'ครูอัตราจ้าง',
  district_admin: 'ผอ./รอง ผอ.สพป.',
  supervisor: 'ศึกษานิเทศก์',
  support: 'เจ้าหน้าที่ธุรการ / นักการภารโรง',
  other: 'บุคลากรทางการศึกษาอื่น',
};

export function mapPositionItemToTransferType(
  item: Pick<SchoolPositionItem, 'category' | 'status' | 'unitType'>
): TransferPositionType | null {
  if (item.unitType === 'district_office') return null;
  switch (item.category) {
    case 'director':
      return item.status === 'vacant' ? 'vacant_director' : 'actual_director';
    case 'deputy':
      return item.status === 'vacant' ? 'vacant_deputy' : 'actual_deputy';
    case 'teacher':
      return item.status === 'vacant' ? 'vacant_teacher' : 'actual_teacher';
    case 'royal_decree':
      return 'royal_decree_teacher';
    case 'contract':
      return 'contract_teacher';
    default:
      return null;
  }
}

export function doesPositionMatchTransferType(
  item: Pick<SchoolPositionItem, 'category' | 'status' | 'unitType'>,
  transferType: TransferPositionType
): boolean {
  if (item.unitType === 'district_office') return false;
  switch (transferType) {
    case 'vacant_director':
      return item.category === 'director' && item.status === 'vacant';
    case 'actual_director':
      return item.category === 'director' && item.status === 'occupied';
    case 'vacant_deputy':
      return item.category === 'deputy' && item.status === 'vacant';
    case 'actual_deputy':
      return item.category === 'deputy' && item.status === 'occupied';
    case 'vacant_teacher':
      return item.category === 'teacher' && item.status === 'vacant';
    case 'actual_teacher':
      return item.category === 'teacher' && item.status === 'occupied';
    case 'royal_decree_teacher':
      return item.category === 'royal_decree';
    case 'contract_teacher':
      return item.category === 'contract';
  }
}

export function parsePositionCategoryInput(raw: string): PositionCategory {
  const s = raw.trim().toLowerCase();
  if (!s) return 'teacher';
  if (s === 'district_admin' || s.includes('สพป') || s.includes('สพท')) {
    return 'district_admin';
  }
  if (s === 'supervisor' || s.includes('ศึกษานิเทศก์') || s.includes('ศน.')) {
    return 'supervisor';
  }
  if (s === 'director' || (s.includes('ผอ') && !s.includes('รอง')) || s.includes('ผู้อำนวยการ')) {
    return 'director';
  }
  if (s === 'deputy' || s.includes('รอง')) {
    return 'deputy';
  }
  if (s === 'royal_decree' || s.includes('พรก') || s.includes('พนักงานราชการ')) {
    return 'royal_decree';
  }
  if (s === 'contract' || s.includes('อัตราจ้าง') || s.includes('จ้างสอน')) {
    return 'contract';
  }
  if (
    s === 'support' ||
    s.includes('ลูกจ้าง') ||
    s.includes('ธุรการ') ||
    s.includes('7.3') ||
    s.includes('สนับสนุน') ||
    s.includes('นักการ')
  ) {
    return 'support';
  }
  if (s === 'other' || s.includes('อื่น')) {
    return 'other';
  }
  return 'teacher';
}

export function parsePositionStatusInput(raw: string): PositionStatus {
  const s = raw.trim().toLowerCase();
  if (s === 'vacant' || s.includes('ว่าง') || s.includes('ไม่มีผู้ครอง')) {
    return 'vacant';
  }
  return 'occupied';
}

export function normalizeSchoolMatchKey(name: string): string {
  return name
    .replace(/^โรงเรียน/, '')
    .replace(/\s+/g, '')
    .replace(/[()]/g, '')
    .trim();
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export interface PayrollCsvParseSummary {
  totalRows: number;
  occupiedCount: number;
  vacantCount: number;
  schoolUnitsCount: number;
  districtOfficeCount: number;
  unmatchedUnits: string[];
  sourcePeriod: string;
}

export function parseThaiPrefixGender(rawPrefix: string): 'male' | 'female' | 'vacant' | 'unknown' {
  const s = (rawPrefix || '').replace(/\s+/g, '').toLowerCase();
  if (!s || s === 'ว่าง') return 'vacant';
  if (
    s.includes('หญิง') ||
    s.startsWith('นาง') ||
    s.startsWith('น.ส.') ||
    s.startsWith('นส.') ||
    s.includes('ด.ญ.')
  ) {
    return 'female';
  }
  if (
    s.startsWith('นาย') ||
    s.includes('ว่าที่ร.ต') ||
    s.includes('ร.ต.') ||
    s.includes('สิบเอก') ||
    s.includes('จ.ส.ต') ||
    s.includes('ส.อ.') ||
    s.includes('ด.ช.')
  ) {
    return 'male';
  }
  return 'unknown';
}

export interface PayrollCsvParseResult {
  items: SchoolPositionItem[];
  summary: PayrollCsvParseSummary;
  genderSummary: StaffGenderSummaryData;
}

/**
 * แยกวิเคราะห์ไฟล์บัญชีถือจ่าย (รูปแบบ จ.18 / จ่ายตรง) โดยดึงเฉพาะข้อมูลเลขที่ตำแหน่ง
 * และตัดข้อมูลส่วนบุคคลทั้งหมดออก (ชื่อ-สกุล, เลขบัตรประชาชน, เงินเดือน, วุฒิการศึกษา)
 */
export function parsePayrollPositionNumbersCsv(
  csvText: string,
  records: readonly SchoolStaffingRecord[]
): PayrollCsvParseResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/);

  const schoolByNorm = new Map<string, SchoolStaffingRecord>();
  for (const r of records) {
    schoolByNorm.set(normalizeSchoolMatchKey(r.school_name), r);
  }

  let detectedPeriod = '';
  for (const line of lines.slice(0, 10)) {
    const trimmed = line.replace(/,/g, ' ').trim();
    if (!trimmed) continue;
    const fyMatch = trimmed.match(/ประจำปีงบประมาณ\s*พ\.ศ\.?\s*(\d{4})\s*(?:\(([^)]+)\))?/);
    if (fyMatch) {
      const fy = fyMatch[1];
      const dateStr = fyMatch[2]?.trim();
      detectedPeriod = dateStr ? `${dateStr} (งบประมาณ ${fy})` : `งบประมาณ ${fy}`;
      break;
    }
  }
  if (!detectedPeriod) {
    detectedPeriod = 'บัญชีถือจ่าย จ.18';
  }

  interface CurrentUnit {
    schoolCode: string;
    schoolName: string;
    unitType: PositionUnitType;
  }

  let currentUnit: CurrentUnit | null = null;
  let currentGenderUnit: UnitStaffGenderRecord | null = null;
  const genderUnits: UnitStaffGenderRecord[] = [];
  const items: SchoolPositionItem[] = [];
  const seenKeys = new Set<string>();
  const matchedSchoolCodes = new Set<string>();
  const unmatchedUnitsSet = new Set<string>();
  let occupiedCount = 0;
  let vacantCount = 0;
  let districtOfficeCount = 0;
  const now = new Date().toISOString();

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const cols = splitCsvLine(rawLine);
    const col0 = (cols[0] ?? '').trim();
    const col1 = (cols[1] ?? '').trim();

    if (!col0 && col1 && (col1.startsWith('โรงเรียน') || col1.startsWith('สำนักงานเขตพื้นที่'))) {
      if (col1.includes('สำนักงานเขตพื้นที่')) {
        currentUnit = {
          schoolCode: DISTRICT_OFFICE_CODE,
          schoolName: col1,
          unitType: 'district_office',
        };
      } else {
        const matched = schoolByNorm.get(normalizeSchoolMatchKey(col1));
        if (matched) {
          currentUnit = {
            schoolCode: matched.school_code,
            schoolName: matched.school_name,
            unitType: 'school',
          };
        } else {
          const fallbackName = col1.replace(/^โรงเรียน/, '').trim();
          unmatchedUnitsSet.add(col1);
          currentUnit = {
            schoolCode: `UNMATCHED-${unmatchedUnitsSet.size}`,
            schoolName: fallbackName || col1,
            unitType: 'school',
          };
        }
      }
      currentGenderUnit = {
        unitKey:
          currentUnit.unitType === 'district_office'
            ? 'district_office'
            : normalizeSchoolMatchKey(currentUnit.schoolName),
        schoolName: currentUnit.schoolName,
        unitType: currentUnit.unitType,
        director: { male: 0, female: 0 },
        deputy: { male: 0, female: 0 },
        teacher: { male: 0, female: 0 },
        districtAdmin: { male: 0, female: 0 },
        supervisor: { male: 0, female: 0 },
        other: { male: 0, female: 0 },
        totalMale: 0,
        totalFemale: 0,
        vacantCount: 0,
      };
      genderUnits.push(currentGenderUnit);
      continue;
    }

    if (!/^\d+$/.test(col0) || !currentUnit) {
      continue;
    }

    // Strictly skip cols[2] (first name), cols[3] (last name), cols[9..15] (salary/ID)
    const status: PositionStatus = col1 === 'ว่าง' ? 'vacant' : 'occupied';
    const rawTitle = (cols[4] ?? '').trim();
    const witthayathana = (cols[5] ?? '').trim();
    const directPayNo = (cols[6] ?? '').trim();
    const positionNo = (cols[7] ?? '').trim();
    const rankCol = (cols[10] ?? cols[8] ?? '').trim();

    if (!positionNo && !directPayNo) continue;

    let category: PositionCategory;
    if (currentUnit.unitType === 'district_office') {
      if (rawTitle.includes('ศึกษานิเทศก์')) category = 'supervisor';
      else if (rawTitle.includes('ผอ')) category = 'district_admin';
      else category = parsePositionCategoryInput(rawTitle);
    } else if (rawTitle === 'ผอ.ร.ร.') {
      category = 'director';
    } else if (rawTitle === 'รองผอ.ร.ร.') {
      category = 'deputy';
    } else if (rawTitle === 'ครู' || rawTitle === 'ครูผู้ช่วย') {
      category = 'teacher';
    } else {
      category = parsePositionCategoryInput(rawTitle);
    }

    const effectivePositionNo = positionNo || directPayNo;
    if (directPayNo) {
      const dedupKey = `pay::${directPayNo.toLowerCase()}`;
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
    }

    const rankParts: string[] = [];
    if (rankCol) rankParts.push(rankCol);
    if (witthayathana && witthayathana !== rankCol) rankParts.push(witthayathana);
    const academicRank = rankParts.join(' · ');

    let id: string;
    if (directPayNo) {
      id = `pay-${directPayNo}`;
    } else {
      const basePosKey = `pos::${currentUnit.schoolCode}::${effectivePositionNo.toLowerCase()}`;
      let occ = 1;
      let candidateKey = `${basePosKey}#${occ}`;
      while (seenKeys.has(candidateKey)) {
        occ += 1;
        candidateKey = `${basePosKey}#${occ}`;
      }
      seenKeys.add(candidateKey);
      id = (
        occ === 1
          ? `pos-${currentUnit.schoolCode}-${effectivePositionNo}`
          : `pos-${currentUnit.schoolCode}-${effectivePositionNo}-${occ}`
      ).slice(0, 64);
    }

    if (status === 'vacant') vacantCount += 1;
    else occupiedCount += 1;

    if (currentGenderUnit) {
      const gender = parseThaiPrefixGender(col1);
      if (gender === 'vacant') {
        currentGenderUnit.vacantCount += 1;
      } else if (gender === 'male' || gender === 'female') {
        if (category === 'director') currentGenderUnit.director[gender] += 1;
        else if (category === 'deputy') currentGenderUnit.deputy[gender] += 1;
        else if (category === 'teacher') currentGenderUnit.teacher[gender] += 1;
        else if (category === 'district_admin') currentGenderUnit.districtAdmin[gender] += 1;
        else if (category === 'supervisor') currentGenderUnit.supervisor[gender] += 1;
        else currentGenderUnit.other[gender] += 1;

        if (gender === 'male') currentGenderUnit.totalMale += 1;
        else currentGenderUnit.totalFemale += 1;
      }
    }

    if (currentUnit.unitType === 'district_office') {
      districtOfficeCount += 1;
    } else {
      matchedSchoolCodes.add(currentUnit.schoolCode);
    }

    items.push({
      id,
      schoolCode: currentUnit.schoolCode,
      schoolName: currentUnit.schoolName,
      unitType: currentUnit.unitType,
      directPayNo,
      positionNo: effectivePositionNo,
      category,
      positionTitle: rawTitle || DEFAULT_TITLES_BY_CATEGORY[category],
      academicRank,
      status,
      holderName: '',
      majorSubject: '',
      sourcePeriod: detectedPeriod,
      note: '',
      updatedAt: now,
    });
  }

  return {
    items,
    summary: {
      totalRows: items.length,
      occupiedCount,
      vacantCount,
      schoolUnitsCount: matchedSchoolCodes.size,
      districtOfficeCount,
      unmatchedUnits: Array.from(unmatchedUnitsSet),
      sourcePeriod: detectedPeriod,
    },
    genderSummary: {
      sourcePeriod: detectedPeriod,
      units: genderUnits,
    },
  };
}

export interface SchoolPositionReconciliation {
  directorActual: number;
  directorVacant: number;
  directorRegistered: number;
  deputyActual: number;
  deputyVacant: number;
  deputyRegistered: number;
  teacherOccupiedJ18: number;
  teacherOccupiedRegistered: number;
  teacherVacantJ18: number;
  teacherVacantRegistered: number;
  royalDecreeJ18: number;
  royalDecreeRegistered: number;
  contractJ18: number;
  contractRegistered: number;
  supportRegistered: number;
  otherRegistered: number;
  totalExpectedCore: number;
  totalRegisteredCore: number;
  totalRegisteredAll: number;
}

export function applyOverallOverrideToRecord(
  record: SchoolStaffingRecord,
  override?: OverallSimulationOverride
): SchoolStaffingRecord {
  if (!override) return record;
  const actualDirector = override.actual_director ?? record.actual_director;
  const actualDeputy = override.actual_deputy ?? record.actual_deputy;
  const actualTeacher = override.actual_teacher ?? record.actual_teacher;
  const rawVacantTeacher = Math.max(0, record.j18_paid_teacher - record.actual_teacher);
  const vacantTeacher = override.vacant_teacher ?? rawVacantTeacher;
  const royalDecree = override.royal_decree_teacher ?? record.royal_decree_teacher;
  const contractTeacher = override.contract_teacher ?? record.contract_teacher;
  const rawVacantDirector = Math.max(0, record.j18_paid_director - record.actual_director);
  const rawVacantDeputy = Math.max(0, record.j18_paid_deputy - record.actual_deputy);
  const criteriaTeacher = override.criteria_teacher ?? record.criteria_teacher;

  return {
    ...record,
    actual_director: actualDirector,
    j18_paid_director: actualDirector + rawVacantDirector,
    actual_deputy: actualDeputy,
    j18_paid_deputy: actualDeputy + rawVacantDeputy,
    actual_teacher: actualTeacher,
    j18_paid_teacher: actualTeacher + vacantTeacher,
    criteria_teacher: criteriaTeacher,
    royal_decree_teacher: royalDecree,
    contract_teacher: contractTeacher,
  };
}

export function computeSchoolPositionReconciliation(
  record: SchoolStaffingRecord | undefined,
  items: readonly SchoolPositionItem[]
): SchoolPositionReconciliation {
  const dirReg = items.filter((x) => x.category === 'director').length;
  const depReg = items.filter((x) => x.category === 'deputy').length;
  const teaOccReg = items.filter((x) => x.category === 'teacher' && x.status === 'occupied').length;
  const teaVacReg = items.filter((x) => x.category === 'teacher' && x.status === 'vacant').length;
  const royalReg = items.filter((x) => x.category === 'royal_decree').length;
  const contractReg = items.filter((x) => x.category === 'contract').length;
  const supportReg = items.filter((x) => x.category === 'support').length;
  const otherReg = items.filter((x) => x.category === 'other').length;

  const directorActual = record?.actual_director ?? 0;
  const directorVacant = record ? Math.max(0, record.j18_paid_director - record.actual_director) : 0;
  const deputyActual = record?.actual_deputy ?? 0;
  const deputyVacant = record ? Math.max(0, record.j18_paid_deputy - record.actual_deputy) : 0;
  const teacherOccupiedJ18 = record?.actual_teacher ?? 0;
  const teacherVacantJ18 = record ? Math.max(0, record.j18_paid_teacher - record.actual_teacher) : 0;
  const royalDecreeJ18 = record?.royal_decree_teacher ?? 0;
  const contractJ18 = record?.contract_teacher ?? 0;

  const totalExpectedCore =
    directorActual +
    directorVacant +
    deputyActual +
    deputyVacant +
    teacherOccupiedJ18 +
    teacherVacantJ18 +
    royalDecreeJ18 +
    contractJ18;
  const totalRegisteredCore =
    dirReg + depReg + teaOccReg + teaVacReg + royalReg + contractReg;

  return {
    directorActual,
    directorVacant,
    directorRegistered: dirReg,
    deputyActual,
    deputyVacant,
    deputyRegistered: depReg,
    teacherOccupiedJ18,
    teacherOccupiedRegistered: teaOccReg,
    teacherVacantJ18,
    teacherVacantRegistered: teaVacReg,
    royalDecreeJ18,
    royalDecreeRegistered: royalReg,
    contractJ18,
    contractRegistered: contractReg,
    supportRegistered: supportReg,
    otherRegistered: otherReg,
    totalExpectedCore,
    totalRegisteredCore,
    totalRegisteredAll: items.length,
  };
}

/**
 * สร้างโครงรายการตำแหน่งที่ยังไม่ครบตามยอด จ.18 / อัตราเสริมของโรงเรียน เพื่อช่วยให้เจ้าหน้าที่กรอกเลขที่ตำแหน่งได้เร็วขึ้น
 */
export function buildMissingJ18ScaffoldItems(
  record: SchoolStaffingRecord,
  existingItems: readonly SchoolPositionItem[]
): SchoolPositionItem[] {
  const now = new Date().toISOString();
  const makeId = () =>
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  const existingPosNos = new Set(existingItems.map((i) => i.positionNo.trim()));
  const created: SchoolPositionItem[] = [];

  const nextUniquePosNo = (prefix: string, startNum: number) => {
    let n = startNum;
    let candidate = `${prefix}-${String(n).padStart(2, '0')}`;
    while (existingPosNos.has(candidate)) {
      n += 1;
      candidate = `${prefix}-${String(n).padStart(2, '0')}`;
    }
    existingPosNos.add(candidate);
    return candidate;
  };

  const rec = computeSchoolPositionReconciliation(record, existingItems);

  const pushMissing = (
    needed: number,
    category: PositionCategory,
    status: PositionStatus,
    prefix: string,
    title: string,
    noteText: string
  ) => {
    for (let i = 0; i < needed; i += 1) {
      created.push({
        id: makeId(),
        schoolCode: record.school_code,
        schoolName: record.school_name,
        unitType: 'school',
        directPayNo: '',
        positionNo: nextUniquePosNo(prefix, i + 1),
        category,
        positionTitle: title,
        academicRank: '',
        status,
        holderName: '',
        majorSubject: '',
        sourcePeriod: '',
        note: noteText,
        updatedAt: now,
      });
    }
  };

  const missingDirOcc = Math.max(
    0,
    rec.directorActual -
      existingItems.filter((x) => x.category === 'director' && x.status === 'occupied').length
  );
  const missingDirVac = Math.max(
    0,
    rec.directorVacant -
      existingItems.filter((x) => x.category === 'director' && x.status === 'vacant').length
  );
  pushMissing(
    missingDirOcc,
    'director',
    'occupied',
    `ผอ-${record.school_code.slice(-4)}`,
    'ผู้อำนวยการสถานศึกษา',
    'สร้างจากยอด จ.18 (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );
  pushMissing(
    missingDirVac,
    'director',
    'vacant',
    `ผอว่าง-${record.school_code.slice(-4)}`,
    'ผู้อำนวยการสถานศึกษา (ว่าง)',
    'ตำแหน่งว่าง จ.18 (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );

  const missingDepOcc = Math.max(
    0,
    rec.deputyActual -
      existingItems.filter((x) => x.category === 'deputy' && x.status === 'occupied').length
  );
  const missingDepVac = Math.max(
    0,
    rec.deputyVacant -
      existingItems.filter((x) => x.category === 'deputy' && x.status === 'vacant').length
  );
  pushMissing(
    missingDepOcc,
    'deputy',
    'occupied',
    `รองผอ-${record.school_code.slice(-4)}`,
    'รองผู้อำนวยการสถานศึกษา',
    'สร้างจากยอด จ.18 (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );
  pushMissing(
    missingDepVac,
    'deputy',
    'vacant',
    `รองผอว่าง-${record.school_code.slice(-4)}`,
    'รองผู้อำนวยการสถานศึกษา (ว่าง)',
    'ตำแหน่งว่าง จ.18 (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );

  const missingTeaOcc = Math.max(0, rec.teacherOccupiedJ18 - rec.teacherOccupiedRegistered);
  const missingTeaVac = Math.max(0, rec.teacherVacantJ18 - rec.teacherVacantRegistered);
  pushMissing(
    missingTeaOcc,
    'teacher',
    'occupied',
    `ครู-${record.school_code.slice(-4)}`,
    'ครู',
    'สร้างจากยอด จ.18 (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );
  pushMissing(
    missingTeaVac,
    'teacher',
    'vacant',
    `ครูว่าง-${record.school_code.slice(-4)}`,
    'ครู (ตำแหน่งว่าง จ.18)',
    'ตำแหน่งว่าง จ.18 พร้อมใช้ตรวจสอบตัดโอน'
  );

  const missingRoyal = Math.max(0, rec.royalDecreeJ18 - rec.royalDecreeRegistered);
  pushMissing(
    missingRoyal,
    'royal_decree',
    'occupied',
    `พรก-${record.school_code.slice(-4)}`,
    'พนักงานราชการ (ครูผู้สอน)',
    'สร้างจากยอด พรก. (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );

  const missingContract = Math.max(0, rec.contractJ18 - rec.contractRegistered);
  pushMissing(
    missingContract,
    'contract',
    'occupied',
    `จ้าง-${record.school_code.slice(-4)}`,
    'ครูอัตราจ้าง',
    'สร้างจากยอดอัตราจ้าง (กรุณาแก้ไขเป็นตำแหน่งเลขที่จริง)'
  );

  return created;
}

export function buildOutgoingTransferLookup<
  T extends {
    fromSchoolCode: string;
    positionNumbers?: string[];
    directPayNumbers?: string[];
  },
>(transfers: readonly T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const t of transfers) {
    if (!t.fromSchoolCode || t.fromSchoolCode === EXTERNAL_DISTRICT_CODE) continue;
    for (const posNo of t.positionNumbers ?? []) {
      const clean = posNo.trim();
      if (clean) {
        map.set(`${t.fromSchoolCode}::pos::${clean}`, t);
      }
    }
    for (const payNo of t.directPayNumbers ?? []) {
      const clean = payNo.trim();
      if (clean) {
        map.set(`${t.fromSchoolCode}::pay::${clean}`, t);
      }
    }
  }
  return map;
}

export function findOutgoingTransferForItem<
  T extends {
    fromSchoolCode: string;
    positionNumbers?: string[];
    directPayNumbers?: string[];
  },
>(
  lookup: ReadonlyMap<string, T>,
  item: Pick<SchoolPositionItem, 'schoolCode' | 'positionNo' | 'directPayNo'>
): T | undefined {
  const posKey = `${item.schoolCode}::pos::${item.positionNo.trim()}`;
  const byPos = lookup.get(posKey);
  if (byPos) return byPos;
  const payNo = (item.directPayNo ?? '').trim();
  if (payNo) {
    return lookup.get(`${item.schoolCode}::pay::${payNo}`);
  }
  return undefined;
}

export function buildIncomingTransferLookup<
  T extends {
    toSchoolCode: string;
    movedPositionIds?: string[];
    positionNumbers?: string[];
    directPayNumbers?: string[];
  },
>(transfers: readonly T[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const t of transfers) {
    if (!t.toSchoolCode || t.toSchoolCode === EXTERNAL_DISTRICT_CODE) continue;
    for (const id of t.movedPositionIds ?? []) {
      const clean = id.trim();
      if (clean) map.set(`id::${clean}`, t);
    }
    for (const payNo of t.directPayNumbers ?? []) {
      const clean = payNo.trim().toLowerCase();
      if (clean) map.set(`${t.toSchoolCode}::pay::${clean}`, t);
    }
    for (const posNo of t.positionNumbers ?? []) {
      const clean = posNo.trim();
      if (clean) map.set(`${t.toSchoolCode}::pos::${clean}`, t);
    }
  }
  return map;
}

export function findIncomingTransferForItem<
  T extends {
    toSchoolCode: string;
    movedPositionIds?: string[];
    positionNumbers?: string[];
    directPayNumbers?: string[];
  },
>(
  lookup: ReadonlyMap<string, T>,
  item: Pick<SchoolPositionItem, 'id' | 'schoolCode' | 'positionNo' | 'directPayNo'>
): T | undefined {
  const byId = lookup.get(`id::${item.id}`);
  if (byId) return byId;
  const payNo = (item.directPayNo ?? '').trim().toLowerCase();
  if (payNo) {
    const byPay = lookup.get(`${item.schoolCode}::pay::${payNo}`);
    if (byPay) return byPay;
  }
  return lookup.get(`${item.schoolCode}::pos::${item.positionNo.trim()}`);
}

interface TransferMoveDescriptor {
  transferScope?: 'internal' | 'inbound_external' | 'outbound_external';
  fromSchoolCode: string;
  fromSchoolName: string;
  toSchoolCode: string;
  toSchoolName: string;
  quantity: number;
  positionNumbers?: string[];
  directPayNumbers?: string[];
  movedPositionIds?: string[];
}

function appendTransferNote(existingNote: string, tag: string): string {
  const base = existingNote.trim();
  if (!tag) return base;
  if (base.includes(tag)) return base;
  return base ? `${base} · ${tag}` : tag;
}

function removeTransferNote(existingNote: string, tag: string): string {
  if (!existingNote || !tag) return existingNote;
  return existingNote
    .split(/\s*·\s*/)
    .map((part) => part.trim())
    .filter((part) => part && part !== tag)
    .join(' · ');
}

function matchPositionIndicesAtSchool(
  items: readonly SchoolPositionItem[],
  schoolCode: string,
  transfer: Pick<
    TransferMoveDescriptor,
    'movedPositionIds' | 'directPayNumbers' | 'positionNumbers' | 'quantity'
  >
): number[] {
  const matched = new Set<number>();
  const maxQty = Math.max(
    1,
    transfer.movedPositionIds?.length || 0,
    transfer.directPayNumbers?.length || 0,
    transfer.positionNumbers?.length || 0,
    Math.round(transfer.quantity || 1)
  );

  // 1) Exact item ID matches first
  for (const rawId of transfer.movedPositionIds ?? []) {
    if (matched.size >= maxQty) break;
    const cleanId = rawId.trim();
    if (!cleanId) continue;
    const idx = items.findIndex(
      (p, i) => !matched.has(i) && p.schoolCode === schoolCode && p.id === cleanId
    );
    if (idx !== -1) matched.add(idx);
  }

  // 2) Exact unique directPayNo matches
  for (const rawPay of transfer.directPayNumbers ?? []) {
    if (matched.size >= maxQty) break;
    const cleanPay = rawPay.trim().toLowerCase();
    if (!cleanPay) continue;
    const idx = items.findIndex(
      (p, i) =>
        !matched.has(i) &&
        p.schoolCode === schoolCode &&
        (p.directPayNo ?? '').trim().toLowerCase() === cleanPay
    );
    if (idx !== -1) matched.add(idx);
  }

  // 3) positionNo matches (at most 1 item per listed positionNo so duplicate positionNos stay safe)
  for (const rawPos of transfer.positionNumbers ?? []) {
    if (matched.size >= maxQty) break;
    const cleanPos = rawPos.trim();
    if (!cleanPos) continue;
    const idx = items.findIndex(
      (p, i) => !matched.has(i) && p.schoolCode === schoolCode && p.positionNo.trim() === cleanPos
    );
    if (idx !== -1) matched.add(idx);
  }

  return Array.from(matched);
}

export function applyTransferMoveToPositions(
  items: readonly SchoolPositionItem[],
  transfer: TransferMoveDescriptor
): { nextItems: SchoolPositionItem[]; movedIds: string[] } {
  const scope = transfer.transferScope ?? 'internal';
  if (
    scope !== 'internal' ||
    !transfer.fromSchoolCode ||
    !transfer.toSchoolCode ||
    transfer.fromSchoolCode === EXTERNAL_DISTRICT_CODE ||
    transfer.toSchoolCode === EXTERNAL_DISTRICT_CODE ||
    transfer.fromSchoolCode === transfer.toSchoolCode
  ) {
    return { nextItems: [...items], movedIds: [] };
  }

  const indices = matchPositionIndicesAtSchool(items, transfer.fromSchoolCode, transfer);
  if (indices.length === 0) {
    return { nextItems: [...items], movedIds: [] };
  }

  const idxSet = new Set(indices);
  const nowIso = new Date().toISOString();
  const noteTag = `รับโอนจาก ${transfer.fromSchoolName}`;
  const movedIds: string[] = [];

  const nextItems = items.map((item, idx) => {
    if (!idxSet.has(idx)) return item;
    movedIds.push(item.id);
    return {
      ...item,
      schoolCode: transfer.toSchoolCode,
      schoolName: transfer.toSchoolName,
      unitType: 'school' as const,
      note: appendTransferNote(item.note ?? '', noteTag),
      updatedAt: nowIso,
    };
  });

  return { nextItems, movedIds };
}

export function revertTransferMoveInPositions(
  items: readonly SchoolPositionItem[],
  transfer: TransferMoveDescriptor
): { nextItems: SchoolPositionItem[]; revertedIds: string[] } {
  const scope = transfer.transferScope ?? 'internal';
  if (
    scope !== 'internal' ||
    !transfer.fromSchoolCode ||
    !transfer.toSchoolCode ||
    transfer.fromSchoolCode === EXTERNAL_DISTRICT_CODE ||
    transfer.toSchoolCode === EXTERNAL_DISTRICT_CODE ||
    transfer.fromSchoolCode === transfer.toSchoolCode
  ) {
    return { nextItems: [...items], revertedIds: [] };
  }

  const indices = matchPositionIndicesAtSchool(items, transfer.toSchoolCode, transfer);
  if (indices.length === 0) {
    return { nextItems: [...items], revertedIds: [] };
  }

  const idxSet = new Set(indices);
  const nowIso = new Date().toISOString();
  const noteTag = `รับโอนจาก ${transfer.fromSchoolName}`;
  const revertedIds: string[] = [];

  const nextItems = items.map((item, idx) => {
    if (!idxSet.has(idx)) return item;
    revertedIds.push(item.id);
    return {
      ...item,
      schoolCode: transfer.fromSchoolCode,
      schoolName: transfer.fromSchoolName,
      unitType:
        transfer.fromSchoolCode === DISTRICT_OFFICE_CODE
          ? ('district_office' as const)
          : ('school' as const),
      note: removeTransferNote(item.note ?? '', noteTag),
      updatedAt: nowIso,
    };
  });

  return { nextItems, revertedIds };
}

export interface InternalTransferSyncEntry<T extends TransferMoveDescriptor & { id: string }> {
  transfer: T;
  matchedIds: string[];
  reason?: string;
}

export function classifyInternalTransferSync<T extends TransferMoveDescriptor & { id: string }>(
  items: readonly SchoolPositionItem[],
  transfers: readonly T[]
): {
  readyToMove: InternalTransferSyncEntry<T>[];
  alreadyMoved: InternalTransferSyncEntry<T>[];
  needsSelection: InternalTransferSyncEntry<T>[];
} {
  const readyToMove: InternalTransferSyncEntry<T>[] = [];
  const alreadyMoved: InternalTransferSyncEntry<T>[] = [];
  const needsSelection: InternalTransferSyncEntry<T>[] = [];

  for (const t of transfers) {
    const scope = t.transferScope ?? 'internal';
    if (
      scope !== 'internal' ||
      !t.fromSchoolCode ||
      !t.toSchoolCode ||
      t.fromSchoolCode === EXTERNAL_DISTRICT_CODE ||
      t.toSchoolCode === EXTERNAL_DISTRICT_CODE ||
      t.fromSchoolCode === t.toSchoolCode
    ) {
      continue;
    }

    const fromIndices = matchPositionIndicesAtSchool(items, t.fromSchoolCode, t);
    if (fromIndices.length > 0) {
      readyToMove.push({
        transfer: t,
        matchedIds: fromIndices.map((idx) => items[idx].id),
      });
      continue;
    }

    const toIndices = matchPositionIndicesAtSchool(items, t.toSchoolCode, t);
    if (toIndices.length > 0) {
      alreadyMoved.push({
        transfer: t,
        matchedIds: toIndices.map((idx) => items[idx].id),
      });
      continue;
    }

    const hasIdentifiers =
      (t.movedPositionIds?.length ?? 0) > 0 ||
      (t.directPayNumbers?.length ?? 0) > 0 ||
      (t.positionNumbers?.length ?? 0) > 0;
    needsSelection.push({
      transfer: t,
      matchedIds: [],
      reason: hasIdentifiers
        ? 'ไม่พบแถวเลขที่ตำแหน่งที่ระบุในโรงเรียนต้นทางหรือปลายทาง'
        : 'ยังไม่ได้ระบุตำแหน่งเลขที่ / เลขที่จ่ายตรงที่จะย้าย',
    });
  }

  return { readyToMove, alreadyMoved, needsSelection };
}

export function applyAllInternalTransferMoves<T extends TransferMoveDescriptor & { id: string }>(
  items: readonly SchoolPositionItem[],
  transfers: readonly T[]
): {
  items: SchoolPositionItem[];
  movedCount: number;
  updatedTransfers: T[];
} {
  let working = [...items];
  let movedCount = 0;

  const updatedTransfers = transfers.map((tx) => {
    const scope = tx.transferScope ?? 'internal';
    if (
      scope !== 'internal' ||
      !tx.fromSchoolCode ||
      !tx.toSchoolCode ||
      tx.fromSchoolCode === EXTERNAL_DISTRICT_CODE ||
      tx.toSchoolCode === EXTERNAL_DISTRICT_CODE ||
      tx.fromSchoolCode === tx.toSchoolCode
    ) {
      return tx;
    }

    const { nextItems, movedIds } = applyTransferMoveToPositions(working, tx);
    if (movedIds.length === 0) return tx;

    working = nextItems;
    movedCount += movedIds.length;
    const mergedIds = Array.from(new Set([...(tx.movedPositionIds ?? []), ...movedIds]));
    return { ...tx, movedPositionIds: mergedIds };
  });

  return { items: working, movedCount, updatedTransfers };
}

export type PositionVerificationStatus = 'verified' | 'issue';
export type PositionVerificationState = 'verified' | 'changed' | 'issue' | 'pending';

export interface PositionVerificationRecord {
  positionId: string;
  status: PositionVerificationStatus;
  verifiedAt: string;
  verifiedBy: string;
  note: string;
  signature: string;
}

export function buildPositionVerificationSignature(
  item: Pick<
    SchoolPositionItem,
    | 'schoolCode'
    | 'positionNo'
    | 'directPayNo'
    | 'category'
    | 'status'
    | 'positionTitle'
    | 'academicRank'
  >
): string {
  return [
    (item.schoolCode ?? '').trim(),
    (item.positionNo ?? '').trim(),
    (item.directPayNo ?? '').trim(),
    (item.category ?? '').trim(),
    (item.status ?? '').trim(),
    (item.positionTitle ?? '').trim(),
    (item.academicRank ?? '').trim(),
  ].join('|');
}

export function getPositionVerificationState(
  item: SchoolPositionItem,
  verifications: Readonly<Record<string, PositionVerificationRecord>>
): PositionVerificationState {
  const rec = verifications[item.id];
  if (!rec) return 'pending';
  if (rec.status === 'issue') return 'issue';
  const currentSig = buildPositionVerificationSignature(item);
  if (rec.signature && rec.signature !== currentSig) {
    return 'changed';
  }
  return 'verified';
}

export interface SchoolVerificationSummary {
  total: number;
  verified: number;
  changed: number;
  issue: number;
  pending: number;
  allCertified: boolean;
}

export function computeVerificationSummary(
  items: readonly SchoolPositionItem[],
  verifications: Readonly<Record<string, PositionVerificationRecord>>
): SchoolVerificationSummary {
  let verified = 0;
  let changed = 0;
  let issue = 0;
  let pending = 0;
  for (const item of items) {
    const state = getPositionVerificationState(item, verifications);
    if (state === 'verified') verified += 1;
    else if (state === 'changed') changed += 1;
    else if (state === 'issue') issue += 1;
    else pending += 1;
  }
  const total = items.length;
  return {
    total,
    verified,
    changed,
    issue,
    pending,
    allCertified: total > 0 && verified === total,
  };
}

