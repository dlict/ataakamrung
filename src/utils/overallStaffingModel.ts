import type { SchoolStaffingRecord } from '../types/staffing';
import {
  extractMainSchoolPrefix,
  isBranchSchool,
} from './branchGrouping';

export interface OverallSimulationOverride {
  actual_director?: number;
  actual_deputy?: number;
  actual_teacher?: number;
  vacant_teacher?: number;
  criteria_teacher?: number;
  royal_decree_teacher?: number;
  contract_teacher?: number;
  support_criteria?: number;
}

export interface OverallComputeOptions {
  includeSection73: boolean;
  applySection73Criteria: boolean;
}

export interface ComputedOverallSchool {
  record: SchoolStaffingRecord;
  isModified: boolean;
  seqNo: number;
  isFlagged: boolean;
  schoolCode: string;
  schoolName: string;
  district: string;
  sizeBracketLabel: string;
  studentsCount: number;
  classroomsCount: number;
  actualDirector: number;
  vacantDirector: number;
  actualDeputy: number;
  vacantDeputy: number;
  adminActual: number;
  criteriaDirector: number;
  criteriaDeputy: number;
  criteriaAdmin: number;
  diffAdmin: number;
  actualTeacher: number;
  vacantTeacher: number;
  j18PaidTeacher: number;
  criteriaTeacher: number;
  diffTeacher: number;
  royalDecreeTeacher: number;
  contractTeacher: number;
  supplementTotal: number;
  includeSection73: boolean;
  supportCriteria: number;
  diffSupport: number;
  realityTotal: number;
}

export type OverallDisplayRow =
  | {
      kind: 'group_summary';
      key: string;
      main: ComputedOverallSchool;
      branches: ComputedOverallSchool[];
      combined: ComputedOverallSchool;
      expanded: boolean;
    }
  | {
      kind: 'main_only';
      key: string;
      item: ComputedOverallSchool;
    }
  | {
      kind: 'branch';
      key: string;
      item: ComputedOverallSchool;
    }
  | {
      kind: 'standalone';
      key: string;
      item: ComputedOverallSchool;
    };

export function getW23SizeBracketLabel(studentsCount: number): string {
  if (studentsCount <= 40) return 'ขนาดไม่เกิน 40 คน';
  if (studentsCount <= 80) return 'ขนาด 41-80 คน';
  if (studentsCount <= 119) return 'ขนาด 81-119 คน';
  if (studentsCount <= 359) return 'ขนาด 120-359 คน';
  if (studentsCount <= 719) return 'ขนาด 360-719 คน';
  if (studentsCount <= 1079) return 'ขนาด 720-1079 คน';
  return 'ขนาด 1080 คนขึ้นไป';
}

export function getDefaultSupportCriteria(studentsCount: number): number {
  if (studentsCount >= 1500) return 3;
  if (studentsCount >= 720) return 2;
  return 1;
}

export function computeOverallSchool(
  r: SchoolStaffingRecord,
  override?: OverallSimulationOverride,
  options: OverallComputeOptions = {
    includeSection73: false,
    applySection73Criteria: false,
  }
): ComputedOverallSchool {
  const actualDirector = override?.actual_director ?? r.actual_director;
  const actualDeputy = override?.actual_deputy ?? r.actual_deputy;
  const vacantDirector = Math.max(0, r.j18_paid_director - actualDirector);
  const vacantDeputy = Math.max(0, r.j18_paid_deputy - actualDeputy);
  const adminActual = actualDirector + actualDeputy;
  const criteriaDirector = r.criteria_director;
  const criteriaDeputy = r.criteria_deputy;
  const criteriaAdmin = criteriaDirector + criteriaDeputy;
  const diffAdmin = adminActual - criteriaAdmin;

  const defaultVacantTeacher = Math.max(0, r.j18_paid_teacher - r.actual_teacher);
  const actualTeacher = override?.actual_teacher ?? r.actual_teacher;
  const vacantTeacher = override?.vacant_teacher ?? defaultVacantTeacher;
  const j18PaidTeacher = actualTeacher + vacantTeacher;
  const criteriaTeacher = override?.criteria_teacher ?? r.criteria_teacher;
  const diffTeacher = actualTeacher - criteriaTeacher;

  const royalDecreeTeacher = override?.royal_decree_teacher ?? r.royal_decree_teacher;
  const contractTeacher = override?.contract_teacher ?? r.contract_teacher;
  const supplementTotal = royalDecreeTeacher + contractTeacher;

  const supportCriteria =
    options.includeSection73 && options.applySection73Criteria
      ? (override?.support_criteria ?? getDefaultSupportCriteria(r.students_count))
      : options.includeSection73
        ? (override?.support_criteria ?? 0)
        : 0;
  // เมื่อเปิดใช้เกณฑ์ข้อ 7.3 ให้นำเกณฑ์ 7.3 มาเทียบกับรวมอัตราเสริม (พรก. + อัตราจ้าง) โดยตรง
  const diffSupport = options.includeSection73 ? supplementTotal - supportCriteria : 0;

  // รวมสภาพจริง:
  // - ปิดข้อ 7.3: ขาด/เกิน ครู + รวมอัตราเสริม (พรก. + อัตราจ้าง)
  // - เปิดข้อ 7.3: ขาด/เกิน ครู + (รวมอัตราเสริม - เกณฑ์ 7.3)
  const realityTotal = options.includeSection73
    ? diffTeacher + diffSupport
    : diffTeacher + supplementTotal;

  const isModified = Boolean(override && Object.keys(override).length > 0);

  return {
    record: r,
    isModified,
    seqNo: r.seq_no,
    isFlagged: r.is_flagged,
    schoolCode: r.school_code,
    schoolName: r.school_name,
    district: r.district,
    sizeBracketLabel: getW23SizeBracketLabel(r.students_count),
    studentsCount: r.students_count,
    classroomsCount: r.classrooms_count,
    actualDirector,
    vacantDirector,
    actualDeputy,
    vacantDeputy,
    adminActual,
    criteriaDirector,
    criteriaDeputy,
    criteriaAdmin,
    diffAdmin,
    actualTeacher,
    vacantTeacher,
    j18PaidTeacher,
    criteriaTeacher,
    diffTeacher,
    royalDecreeTeacher,
    contractTeacher,
    supplementTotal,
    includeSection73: options.includeSection73,
    supportCriteria,
    diffSupport,
    realityTotal,
  };
}

export function combineComputedOverallSchools(
  items: readonly ComputedOverallSchool[]
): ComputedOverallSchool {
  const main = items[0];
  const sum = (getter: (x: ComputedOverallSchool) => number) =>
    items.reduce((acc, x) => acc + getter(x), 0);

  const studentsCount = sum((x) => x.studentsCount);
  const classroomsCount = sum((x) => x.classroomsCount);
  const actualDirector = sum((x) => x.actualDirector);
  const vacantDirector = sum((x) => x.vacantDirector);
  const actualDeputy = sum((x) => x.actualDeputy);
  const vacantDeputy = sum((x) => x.vacantDeputy);
  const adminActual = actualDirector + actualDeputy;
  const criteriaDirector = sum((x) => x.criteriaDirector);
  const criteriaDeputy = sum((x) => x.criteriaDeputy);
  const criteriaAdmin = criteriaDirector + criteriaDeputy;
  const diffAdmin = adminActual - criteriaAdmin;

  const actualTeacher = sum((x) => x.actualTeacher);
  const vacantTeacher = sum((x) => x.vacantTeacher);
  const j18PaidTeacher = actualTeacher + vacantTeacher;
  const criteriaTeacher = sum((x) => x.criteriaTeacher);
  const diffTeacher = actualTeacher - criteriaTeacher;

  const royalDecreeTeacher = sum((x) => x.royalDecreeTeacher);
  const contractTeacher = sum((x) => x.contractTeacher);
  const supplementTotal = royalDecreeTeacher + contractTeacher;

  const includeSection73 = items.some((x) => x.includeSection73);
  const supportCriteria = sum((x) => x.supportCriteria);
  const diffSupport = includeSection73 ? supplementTotal - supportCriteria : 0;
  const realityTotal = includeSection73
    ? diffTeacher + diffSupport
    : diffTeacher + supplementTotal;

  return {
    ...main,
    isModified: items.some((x) => x.isModified),
    studentsCount,
    classroomsCount,
    actualDirector,
    vacantDirector,
    actualDeputy,
    vacantDeputy,
    adminActual,
    criteriaDirector,
    criteriaDeputy,
    criteriaAdmin,
    diffAdmin,
    actualTeacher,
    vacantTeacher,
    j18PaidTeacher,
    criteriaTeacher,
    diffTeacher,
    royalDecreeTeacher,
    contractTeacher,
    supplementTotal,
    includeSection73,
    supportCriteria,
    diffSupport,
    realityTotal,
  };
}

function normalizeSchoolName(name: string): string {
  return name.replace(/^โรงเรียน\s*/u, '').replace(/\s+/g, ' ').trim();
}

export function buildOverallDisplayRows(
  items: readonly ComputedOverallSchool[],
  groupBranches: boolean,
  expandedMainCodes: ReadonlySet<string>
): { rows: OverallDisplayRow[]; mainGroupCount: number; mainCodesWithBranches: string[] } {
  if (!groupBranches) {
    return {
      rows: items.map((item) => ({
        kind: isBranchSchool(item.record) ? 'branch' : 'standalone',
        key: item.schoolCode,
        item,
      })),
      mainGroupCount: 0,
      mainCodesWithBranches: [],
    };
  }

  const mainByKey = new Map<string, ComputedOverallSchool>();
  for (const item of items) {
    if (!isBranchSchool(item.record)) {
      mainByKey.set(`${item.district}::${normalizeSchoolName(item.schoolName)}`, item);
      if (!mainByKey.has(`*::${normalizeSchoolName(item.schoolName)}`)) {
        mainByKey.set(`*::${normalizeSchoolName(item.schoolName)}`, item);
      }
    }
  }

  const branchesByMain = new Map<string, ComputedOverallSchool[]>();
  const attachedBranchCodes = new Set<string>();

  for (const item of items) {
    const prefix = extractMainSchoolPrefix(item.schoolName);
    if (!prefix) continue;
    const main =
      mainByKey.get(`${item.district}::${prefix}`) ?? mainByKey.get(`*::${prefix}`);
    if (main && main.schoolCode !== item.schoolCode) {
      const list = branchesByMain.get(main.schoolCode) ?? [];
      list.push(item);
      branchesByMain.set(main.schoolCode, list);
      attachedBranchCodes.add(item.schoolCode);
    }
  }

  const rows: OverallDisplayRow[] = [];
  const mainCodesWithBranches: string[] = [];

  for (const item of items) {
    if (attachedBranchCodes.has(item.schoolCode)) continue;
    const branches = branchesByMain.get(item.schoolCode);
    if (branches && branches.length > 0) {
      mainCodesWithBranches.push(item.schoolCode);
      const expanded = expandedMainCodes.has(item.schoolCode);
      const combined = combineComputedOverallSchools([item, ...branches]);
      rows.push({
        kind: 'group_summary',
        key: `group-${item.schoolCode}`,
        main: item,
        branches,
        combined,
        expanded,
      });
      if (expanded) {
        rows.push({
          kind: 'main_only',
          key: `main-${item.schoolCode}`,
          item,
        });
        for (const b of branches) {
          rows.push({
            kind: 'branch',
            key: `branch-${b.schoolCode}`,
            item: b,
          });
        }
      }
    } else {
      rows.push({
        kind: isBranchSchool(item.record) ? 'branch' : 'standalone',
        key: item.schoolCode,
        item,
      });
    }
  }

  return {
    rows,
    mainGroupCount: mainCodesWithBranches.length,
    mainCodesWithBranches,
  };
}
