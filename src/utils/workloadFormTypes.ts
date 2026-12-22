import type { SchoolStaffingRecord } from '../types/staffing';
import {
  computeOverallSchool,
  EXTERNAL_DISTRICT_CODE,
  TRANSFER_POSITION_LABELS,
  type OverallSimulationOverride,
  type PositionTransfer,
  type SchoolTransferAdjustment,
} from './overallStaffingModel';

export interface TransferJ18Deltas {
  director: number;
  deputy: number;
  teacher: number;
  total: number;
}

export function computeTransferJ18Deltas(
  transferAdj?: SchoolTransferAdjustment
): TransferJ18Deltas {
  if (!transferAdj) {
    return { director: 0, deputy: 0, teacher: 0, total: 0 };
  }
  const director = (transferAdj.actual_director ?? 0) + (transferAdj.vacant_director ?? 0);
  const deputy = (transferAdj.actual_deputy ?? 0) + (transferAdj.vacant_deputy ?? 0);
  const teacher = (transferAdj.actual_teacher ?? 0) + (transferAdj.vacant_teacher ?? 0);
  return {
    director,
    deputy,
    teacher,
    total: director + deputy + teacher,
  };
}

export function computeEffectiveJ18Deltas(
  school: SchoolStaffingRecord,
  transferAdj?: SchoolTransferAdjustment,
  simOverride?: OverallSimulationOverride
): {
  transfer: TransferJ18Deltas;
  sim: TransferJ18Deltas;
  total: TransferJ18Deltas;
  criteriaTeacherDelta: number;
} {
  const baseDefault = {
    j18Director: school.j18_paid_director,
    j18Deputy: school.j18_paid_deputy,
    j18Teacher: school.j18_paid_teacher,
  };
  const hasDirOverride = simOverride?.actual_director !== undefined;
  const hasDepOverride = simOverride?.actual_deputy !== undefined;
  const hasTeaOverride =
    simOverride?.actual_teacher !== undefined ||
    simOverride?.vacant_teacher !== undefined;

  const simOnly = computeOverallSchool(school, simOverride, undefined, undefined);
  const live = computeOverallSchool(school, simOverride, undefined, transferAdj);

  const simDirectorBase = hasDirOverride
    ? simOnly.actualDirector + simOnly.vacantDirector
    : baseDefault.j18Director;
  const simDeputyBase = hasDepOverride
    ? simOnly.actualDeputy + simOnly.vacantDeputy
    : baseDefault.j18Deputy;
  const simTeacherBase = hasTeaOverride
    ? simOnly.j18PaidTeacher
    : baseDefault.j18Teacher;

  const liveDirectorBase =
    hasDirOverride || transferAdj
      ? live.actualDirector + live.vacantDirector
      : baseDefault.j18Director;
  const liveDeputyBase =
    hasDepOverride || transferAdj
      ? live.actualDeputy + live.vacantDeputy
      : baseDefault.j18Deputy;
  const liveTeacherBase =
    hasTeaOverride || transferAdj
      ? live.j18PaidTeacher
      : baseDefault.j18Teacher;

  const sim: TransferJ18Deltas = {
    director: simDirectorBase - baseDefault.j18Director,
    deputy: simDeputyBase - baseDefault.j18Deputy,
    teacher: simTeacherBase - baseDefault.j18Teacher,
    total:
      simDirectorBase -
      baseDefault.j18Director +
      (simDeputyBase - baseDefault.j18Deputy) +
      (simTeacherBase - baseDefault.j18Teacher),
  };

  const transfer: TransferJ18Deltas = {
    director: liveDirectorBase - simDirectorBase,
    deputy: liveDeputyBase - simDeputyBase,
    teacher: liveTeacherBase - simTeacherBase,
    total:
      liveDirectorBase -
      simDirectorBase +
      (liveDeputyBase - simDeputyBase) +
      (liveTeacherBase - simTeacherBase),
  };

  const total: TransferJ18Deltas = {
    director: liveDirectorBase - baseDefault.j18Director,
    deputy: liveDeputyBase - baseDefault.j18Deputy,
    teacher: liveTeacherBase - baseDefault.j18Teacher,
    total:
      liveDirectorBase -
      baseDefault.j18Director +
      (liveDeputyBase - baseDefault.j18Deputy) +
      (liveTeacherBase - baseDefault.j18Teacher),
  };

  const criteriaTeacherDelta =
    (simOverride?.criteria_teacher ?? school.criteria_teacher) - school.criteria_teacher;

  return { transfer, sim, total, criteriaTeacherDelta };
}

export function isJ18TransferPosition(positionType: PositionTransfer['positionType']): boolean {
  return (
    positionType === 'actual_director' ||
    positionType === 'vacant_director' ||
    positionType === 'actual_deputy' ||
    positionType === 'vacant_deputy' ||
    positionType === 'actual_teacher' ||
    positionType === 'vacant_teacher'
  );
}

export function formatWorkloadTransferLine(
  t: PositionTransfer,
  direction: 'in' | 'out'
): string {
  const posLabel = TRANSFER_POSITION_LABELS[t.positionType] ?? t.positionType;
  const isExternalIn =
    direction === 'in' &&
    (t.transferScope === 'inbound_external' || t.fromSchoolCode === EXTERNAL_DISTRICT_CODE);
  const isExternalOut =
    direction === 'out' &&
    (t.transferScope === 'outbound_external' || t.toSchoolCode === EXTERNAL_DISTRICT_CODE);

  const counterpart = isExternalIn
    ? t.externalDistrictName?.trim() || t.fromSchoolName || 'เขตพื้นที่อื่น'
    : isExternalOut
      ? t.externalDistrictName?.trim() || t.toSchoolName || 'เขตพื้นที่อื่น'
      : direction === 'in'
        ? t.fromSchoolName || '-'
        : t.toSchoolName || '-';

  const posNums =
    Array.isArray(t.positionNumbers) && t.positionNumbers.filter(Boolean).length > 0
      ? ` (เลขที่ ${t.positionNumbers.filter(Boolean).join(', ')})`
      : '';
  const nonJ18Note = isJ18TransferPosition(t.positionType) ? '' : ' [ไม่รวมในยอด จ.18]';
  const dirLabel = direction === 'in' ? 'รับโอนเข้า' : 'ตัดโอนออก';
  const prepLabel = direction === 'in' ? 'จาก' : 'ไป';
  const qtyNum = Math.max(0, Math.round(t.quantity));
  return `${dirLabel} ${posLabel} จำนวน ${qtyNum} อัตรา ${prepLabel} ${counterpart}${posNums}${nonJ18Note}`;
}

export function buildTransferSummaryLines(
  transferAdj?: SchoolTransferAdjustment
): string[] {
  if (!transferAdj) return [];
  const lines: string[] = [];
  for (const t of transferAdj.incoming) {
    lines.push(formatWorkloadTransferLine(t, 'in'));
  }
  for (const t of transferAdj.outgoing) {
    lines.push(formatWorkloadTransferLine(t, 'out'));
  }
  return lines;
}

export type GradeKey =
  | 'k0'
  | 'k1'
  | 'k2'
  | 'p1'
  | 'p2'
  | 'p3'
  | 'p4'
  | 'p5'
  | 'p6'
  | 'm1'
  | 'm2'
  | 'm3'
  | 'm4'
  | 'm5'
  | 'm6';

export interface GradeCount {
  students: number;
  rooms: number;
}

export type GradeCountsMap = Record<GradeKey, GradeCount>;

export interface WorkloadStaffingInput {
  j18Director: number;
  j18Deputy: number;
  j18Teacher: number;
  criteriaDirector: number;
  criteriaDeputy: number;
  criteriaTeacher: number;
}

export interface WorkloadSignOffMeta {
  note: string;
  signerName: string;
  signerPosition: string;
  signDate: string;
  fontSize?: number;
  a4Scale?: number;
}

export interface SavedSchoolWorkload {
  grades: GradeCountsMap;
  deductRetire: boolean;
  staffingOverride?: Partial<WorkloadStaffingInput>;
}

export interface GradeRuleMeta {
  key: GradeKey;
  label: string;
  basePerRoom: number;
  remainderThreshold: number;
}

export const PRE_PRIMARY_GRADES: ReadonlyArray<GradeRuleMeta> = [
  { key: 'k0', label: 'อนุบาล 3 ขวบ', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'k1', label: 'อนุบาล ปีที่ 1', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'k2', label: 'อนุบาล ปีที่ 2', basePerRoom: 30, remainderThreshold: 10 },
];

export const PRIMARY_GRADES: ReadonlyArray<GradeRuleMeta> = [
  { key: 'p1', label: 'ประถมศึกษา ปีที่ 1', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'p2', label: 'ประถมศึกษา ปีที่ 2', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'p3', label: 'ประถมศึกษา ปีที่ 3', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'p4', label: 'ประถมศึกษา ปีที่ 4', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'p5', label: 'ประถมศึกษา ปีที่ 5', basePerRoom: 30, remainderThreshold: 10 },
  { key: 'p6', label: 'ประถมศึกษา ปีที่ 6', basePerRoom: 30, remainderThreshold: 10 },
];

export const LOWER_SECONDARY_GRADES: ReadonlyArray<GradeRuleMeta> = [
  { key: 'm1', label: 'มัธยมศึกษา ปีที่ 1', basePerRoom: 40, remainderThreshold: 5 },
  { key: 'm2', label: 'มัธยมศึกษา ปีที่ 2', basePerRoom: 40, remainderThreshold: 5 },
  { key: 'm3', label: 'มัธยมศึกษา ปีที่ 3', basePerRoom: 40, remainderThreshold: 5 },
];

export const UPPER_SECONDARY_GRADES: ReadonlyArray<GradeRuleMeta> = [
  { key: 'm4', label: 'มัธยมศึกษา ปีที่ 4', basePerRoom: 40, remainderThreshold: 5 },
  { key: 'm5', label: 'มัธยมศึกษา ปีที่ 5', basePerRoom: 40, remainderThreshold: 5 },
  { key: 'm6', label: 'มัธยมศึกษา ปีที่ 6', basePerRoom: 40, remainderThreshold: 5 },
];

export const ALL_GRADES: ReadonlyArray<GradeRuleMeta> = [
  ...PRE_PRIMARY_GRADES,
  ...PRIMARY_GRADES,
  ...LOWER_SECONDARY_GRADES,
  ...UPPER_SECONDARY_GRADES,
];

const GRADE_RULE_MAP = new Map<GradeKey, GradeRuleMeta>(
  ALL_GRADES.map((g) => [g.key, g])
);

export function computeRoomsForGrade(key: GradeKey, studentsInput: number): number {
  const students = Math.max(0, Math.round(studentsInput || 0));
  if (students <= 0) return 0;
  const rule = GRADE_RULE_MAP.get(key);
  const base = rule?.basePerRoom ?? 30;
  const rem = rule?.remainderThreshold ?? 10;
  if (students < base + rem) return 1;
  return Math.floor((students + (base - rem)) / base);
}

export function buildExcelRoomFormula(
  studentCellRef: string,
  basePerRoom: number,
  remainderThreshold: number
): string {
  const oneRoomLimit = basePerRoom + remainderThreshold;
  const offset = basePerRoom - remainderThreshold;
  return `IF(${studentCellRef}=0,0,IF(${studentCellRef}<${oneRoomLimit},1,INT((${studentCellRef}+${offset})/${basePerRoom})))`;
}

export function createEmptyGradeCounts(): GradeCountsMap {
  return {
    k0: { students: 0, rooms: 0 },
    k1: { students: 0, rooms: 0 },
    k2: { students: 0, rooms: 0 },
    p1: { students: 0, rooms: 0 },
    p2: { students: 0, rooms: 0 },
    p3: { students: 0, rooms: 0 },
    p4: { students: 0, rooms: 0 },
    p5: { students: 0, rooms: 0 },
    p6: { students: 0, rooms: 0 },
    m1: { students: 0, rooms: 0 },
    m2: { students: 0, rooms: 0 },
    m3: { students: 0, rooms: 0 },
    m4: { students: 0, rooms: 0 },
    m5: { students: 0, rooms: 0 },
    m6: { students: 0, rooms: 0 },
  };
}

export function autoComputeRoomsFromStudents(grades: GradeCountsMap): GradeCountsMap {
  const next = { ...grades };
  for (const g of ALL_GRADES) {
    const students = Math.max(0, Math.round(grades[g.key].students || 0));
    next[g.key] = {
      students,
      rooms: computeRoomsForGrade(g.key, students),
    };
  }
  return next;
}

export function sumGradeGroup(
  grades: GradeCountsMap,
  keys: ReadonlyArray<GradeKey>
): GradeCount {
  return keys.reduce(
    (acc, key) => ({
      students: acc.students + (Number(grades[key]?.students) || 0),
      rooms: acc.rooms + (Number(grades[key]?.rooms) || 0),
    }),
    { students: 0, rooms: 0 }
  );
}

export function computeWorkloadTotals(grades: GradeCountsMap) {
  const prePrimary = sumGradeGroup(grades, ['k0', 'k1', 'k2']);
  const primary = sumGradeGroup(grades, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']);
  const primaryAll: GradeCount = {
    students: prePrimary.students + primary.students,
    rooms: prePrimary.rooms + primary.rooms,
  };
  const lowerSec = sumGradeGroup(grades, ['m1', 'm2', 'm3']);
  const upperSec = sumGradeGroup(grades, ['m4', 'm5', 'm6']);
  const secondaryAll: GradeCount = {
    students: lowerSec.students + upperSec.students,
    rooms: lowerSec.rooms + upperSec.rooms,
  };
  const grandTotal: GradeCount = {
    students: primaryAll.students + secondaryAll.students,
    rooms: primaryAll.rooms + secondaryAll.rooms,
  };

  return {
    prePrimary,
    primary,
    primaryAll,
    lowerSec,
    upperSec,
    secondaryAll,
    grandTotal,
  };
}

export function buildDefaultStaffingFromRecord(
  school: SchoolStaffingRecord,
  deductRetire: boolean,
  transferAdj?: SchoolTransferAdjustment,
  simOverride?: OverallSimulationOverride
): WorkloadStaffingInput {
  const deltas = computeEffectiveJ18Deltas(school, transferAdj, simOverride);
  const j18Director = Math.max(
    0,
    school.j18_paid_director +
      deltas.total.director -
      (deductRetire ? school.retire_director : 0)
  );
  const j18Deputy = Math.max(
    0,
    school.j18_paid_deputy +
      deltas.total.deputy -
      (deductRetire ? school.retire_deputy : 0)
  );
  const j18Teacher = Math.max(
    0,
    school.j18_paid_teacher +
      deltas.total.teacher -
      (deductRetire ? school.retire_teacher : 0)
  );

  return {
    j18Director,
    j18Deputy,
    j18Teacher,
    criteriaDirector: school.criteria_director,
    criteriaDeputy: school.criteria_deputy,
    criteriaTeacher: Math.max(0, simOverride?.criteria_teacher ?? school.criteria_teacher),
  };
}

export function formatSchoolFullName(schoolName: string): string {
  const trimmed = schoolName.trim();
  if (!trimmed) return 'โรงเรียน';
  return trimmed.startsWith('โรงเรียน') ? trimmed : `โรงเรียน${trimmed}`;
}
