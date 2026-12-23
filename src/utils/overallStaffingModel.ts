import type { SchoolStaffingRecord } from '../types/staffing';
import {
  extractMainSchoolPrefix,
  isBranchSchool,
} from './branchGrouping';

export type TransferScope = 'internal' | 'inbound_external' | 'outbound_external';

export const EXTERNAL_DISTRICT_CODE = 'EXTERNAL_DISTRICT';

export type TransferPositionType =
  | 'vacant_teacher'
  | 'vacant_deputy'
  | 'vacant_director'
  | 'actual_teacher'
  | 'royal_decree_teacher'
  | 'contract_teacher'
  | 'actual_deputy'
  | 'actual_director';

export const TRANSFER_POSITION_LABELS: Record<TransferPositionType, string> = {
  vacant_teacher: 'ครู (ว่าง จ.18)',
  vacant_deputy: 'รอง ผอ. (ว่าง จ.18)',
  vacant_director: 'ผอ. (ว่าง จ.18)',
  actual_teacher: 'ครู (ครอง)',
  royal_decree_teacher: 'พรก.',
  contract_teacher: 'อัตราจ้าง',
  actual_deputy: 'รอง ผอ. (ครอง)',
  actual_director: 'ผอ. (ครอง)',
};

export interface PositionTransfer {
  id: string;
  transferScope?: TransferScope;
  externalDistrictName?: string;
  fromSchoolCode: string;
  fromSchoolName: string;
  toSchoolCode: string;
  toSchoolName: string;
  positionType: TransferPositionType;
  quantity: number;
  positionNumbers?: string[];
  directPayNumbers?: string[];
  movedPositionIds?: string[];
  note: string;
  createdAt: string;
}

export interface SchoolTransferAdjustment {
  actual_director: number;
  vacant_director: number;
  actual_deputy: number;
  vacant_deputy: number;
  actual_teacher: number;
  vacant_teacher: number;
  royal_decree_teacher: number;
  contract_teacher: number;
  outCount: number;
  inCount: number;
  outgoing: PositionTransfer[];
  incoming: PositionTransfer[];
}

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
  hasTransfers: boolean;
  transferOutCount: number;
  transferInCount: number;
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
  vacantAdmin: number;
  j18PaidAdmin: number;
  criteriaDirector: number;
  criteriaDeputy: number;
  criteriaAdmin: number;
  diffAdmin: number;
  actualTeacher: number;
  vacantTeacher: number;
  j18PaidTeacher: number;
  criteriaTeacher: number;
  diffTeacher: number;
  diffTeacherPct: number;
  diffTotal: number;
  royalDecreeTeacher: number;
  contractTeacher: number;
  supplementTotal: number;
  includeSection73: boolean;
  supportCriteria: number;
  diffSupport: number;
  realityTotal: number;
  realityTeacherPct: number;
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

export function buildTransferAdjustmentsMap(
  transfers: readonly PositionTransfer[]
): Map<string, SchoolTransferAdjustment> {
  const map = new Map<string, SchoolTransferAdjustment>();
  const ensure = (code: string): SchoolTransferAdjustment => {
    let entry = map.get(code);
    if (!entry) {
      entry = {
        actual_director: 0,
        vacant_director: 0,
        actual_deputy: 0,
        vacant_deputy: 0,
        actual_teacher: 0,
        vacant_teacher: 0,
        royal_decree_teacher: 0,
        contract_teacher: 0,
        outCount: 0,
        inCount: 0,
        outgoing: [],
        incoming: [],
      };
      map.set(code, entry);
    }
    return entry;
  };

  for (const t of transfers) {
    const qty = Math.max(0, Math.round(t.quantity));
    if (qty <= 0) continue;

    const scope: TransferScope =
      t.transferScope ??
      (t.fromSchoolCode === EXTERNAL_DISTRICT_CODE
        ? 'inbound_external'
        : t.toSchoolCode === EXTERNAL_DISTRICT_CODE
          ? 'outbound_external'
          : 'internal');

    if (scope === 'inbound_external') {
      if (!t.toSchoolCode || t.toSchoolCode === EXTERNAL_DISTRICT_CODE) continue;
      const to = ensure(t.toSchoolCode);
      to[t.positionType] += qty;
      to.inCount += qty;
      to.incoming.push(t);
      continue;
    }

    if (scope === 'outbound_external') {
      if (!t.fromSchoolCode || t.fromSchoolCode === EXTERNAL_DISTRICT_CODE) continue;
      const from = ensure(t.fromSchoolCode);
      from[t.positionType] -= qty;
      from.outCount += qty;
      from.outgoing.push(t);
      continue;
    }

    if (!t.fromSchoolCode || !t.toSchoolCode || t.fromSchoolCode === t.toSchoolCode) continue;

    const from = ensure(t.fromSchoolCode);
    from[t.positionType] -= qty;
    from.outCount += qty;
    from.outgoing.push(t);

    const to = ensure(t.toSchoolCode);
    to[t.positionType] += qty;
    to.inCount += qty;
    to.incoming.push(t);
  }

  return map;
}

export function computeOverallSchool(
  r: SchoolStaffingRecord,
  override?: OverallSimulationOverride,
  options: OverallComputeOptions = {
    includeSection73: false,
    applySection73Criteria: false,
  },
  transferAdj?: SchoolTransferAdjustment
): ComputedOverallSchool {
  const defaultVacantDirector = Math.max(0, r.j18_paid_director - r.actual_director);
  const baseActualDirector = override?.actual_director ?? r.actual_director;
  const baseVacantDirector =
    override?.actual_director !== undefined
      ? baseActualDirector >= r.actual_director
        ? Math.max(0, defaultVacantDirector - (baseActualDirector - r.actual_director))
        : defaultVacantDirector
      : defaultVacantDirector;
  const vacantDirector = Math.max(
    0,
    baseVacantDirector + (transferAdj?.vacant_director ?? 0)
  );
  const actualDirector = Math.max(
    0,
    baseActualDirector + (transferAdj?.actual_director ?? 0)
  );

  const defaultVacantDeputy = Math.max(0, r.j18_paid_deputy - r.actual_deputy);
  const baseActualDeputy = override?.actual_deputy ?? r.actual_deputy;
  const baseVacantDeputy =
    override?.actual_deputy !== undefined
      ? baseActualDeputy >= r.actual_deputy
        ? Math.max(0, defaultVacantDeputy - (baseActualDeputy - r.actual_deputy))
        : defaultVacantDeputy
      : defaultVacantDeputy;
  const vacantDeputy = Math.max(
    0,
    baseVacantDeputy + (transferAdj?.vacant_deputy ?? 0)
  );
  const actualDeputy = Math.max(
    0,
    baseActualDeputy + (transferAdj?.actual_deputy ?? 0)
  );

  const adminActual = actualDirector + actualDeputy;
  const vacantAdmin = vacantDirector + vacantDeputy;
  const j18PaidAdmin = adminActual + vacantAdmin;
  const criteriaDirector = r.criteria_director;
  const criteriaDeputy = r.criteria_deputy;
  const criteriaAdmin = criteriaDirector + criteriaDeputy;
  const diffAdmin = j18PaidAdmin - criteriaAdmin;

  const defaultVacantTeacher = Math.max(0, r.j18_paid_teacher - r.actual_teacher);
  const baseActualTeacher = override?.actual_teacher ?? r.actual_teacher;
  const baseVacantTeacher = override?.vacant_teacher ?? defaultVacantTeacher;
  const actualTeacher = Math.max(
    0,
    baseActualTeacher + (transferAdj?.actual_teacher ?? 0)
  );
  const vacantTeacher = Math.max(
    0,
    baseVacantTeacher + (transferAdj?.vacant_teacher ?? 0)
  );
  const j18PaidTeacher = actualTeacher + vacantTeacher;
  const criteriaTeacher = override?.criteria_teacher ?? r.criteria_teacher;
  const diffTeacher = j18PaidTeacher - criteriaTeacher;

  const royalDecreeTeacher = Math.max(
    0,
    (override?.royal_decree_teacher ?? r.royal_decree_teacher) +
      (transferAdj?.royal_decree_teacher ?? 0)
  );
  const contractTeacher = Math.max(
    0,
    (override?.contract_teacher ?? r.contract_teacher) +
      (transferAdj?.contract_teacher ?? 0)
  );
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

  const diffTeacherPct =
    criteriaTeacher > 0 ? Number(((diffTeacher / criteriaTeacher) * 100).toFixed(1)) : 0;
  const realityTeacherPct =
    criteriaTeacher > 0 ? Number(((realityTotal / criteriaTeacher) * 100).toFixed(1)) : 0;

  const isModified = Boolean(override && Object.keys(override).length > 0);
  const transferOutCount = transferAdj?.outCount ?? 0;
  const transferInCount = transferAdj?.inCount ?? 0;
  const hasTransfers = transferOutCount > 0 || transferInCount > 0;

  return {
    record: r,
    isModified,
    hasTransfers,
    transferOutCount,
    transferInCount,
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
    vacantAdmin,
    j18PaidAdmin,
    criteriaDirector,
    criteriaDeputy,
    criteriaAdmin,
    diffAdmin,
    actualTeacher,
    vacantTeacher,
    j18PaidTeacher,
    criteriaTeacher,
    diffTeacher,
    diffTeacherPct,
    diffTotal: diffAdmin + diffTeacher,
    royalDecreeTeacher,
    contractTeacher,
    supplementTotal,
    includeSection73: options.includeSection73,
    supportCriteria,
    diffSupport,
    realityTotal,
    realityTeacherPct,
  };
}

/**
 * แปลง SchoolStaffingRecord ให้สะท้อนค่าปรับจำลองและรายการตัดโอนล่าสุดจากตารางอัตรากำลัง
 * ใช้สำหรับหน้าภาพรวม (Overview) โดยไม่แก้ไขข้อมูลดิบต้นฉบับ
 */
export function applyLiveOverallToSchoolRecord(
  r: SchoolStaffingRecord,
  override?: OverallSimulationOverride,
  transferAdj?: SchoolTransferAdjustment
): SchoolStaffingRecord {
  const hasOverride = Boolean(override && Object.keys(override).length > 0);
  const hasTransfers = Boolean(
    transferAdj && (transferAdj.outCount > 0 || transferAdj.inCount > 0)
  );
  if (!hasOverride && !hasTransfers) return r;

  const c = computeOverallSchool(r, override, undefined, transferAdj);
  const j18PaidDirector = c.actualDirector + c.vacantDirector;
  const j18PaidDeputy = c.actualDeputy + c.vacantDeputy;
  const j18PaidTeacher = c.j18PaidTeacher;
  const j18PaidTotal = j18PaidDirector + j18PaidDeputy + j18PaidTeacher;

  const actualTotal = c.adminActual + c.actualTeacher;
  const criteriaDirector = c.criteriaDirector;
  const criteriaDeputy = c.criteriaDeputy;
  const criteriaTeacher = c.criteriaTeacher;
  const criteriaTotal = c.criteriaAdmin + criteriaTeacher;

  const diffDirector = j18PaidDirector - criteriaDirector;
  const diffDeputy = j18PaidDeputy - criteriaDeputy;
  const diffTeacher = c.diffTeacher;
  const diffTotal = diffDirector + diffDeputy + diffTeacher;

  const postRetireDirector = r.post_retire_director + (diffDirector - r.diff_director);
  const postRetireDeputy = r.post_retire_deputy + (diffDeputy - r.diff_deputy);
  const postRetireTeacher = r.post_retire_teacher + (diffTeacher - r.diff_teacher);
  const postRetireTotal = postRetireDirector + postRetireDeputy + postRetireTeacher;
  const postRetirePct =
    criteriaTeacher > 0
      ? Number(((postRetireTeacher / criteriaTeacher) * 100).toFixed(1))
      : 0;

  return {
    ...r,
    actual_director: c.actualDirector,
    actual_deputy: c.actualDeputy,
    actual_teacher: c.actualTeacher,
    actual_total: actualTotal,

    j18_paid_director: j18PaidDirector,
    j18_paid_deputy: j18PaidDeputy,
    j18_paid_teacher: j18PaidTeacher,
    j18_paid_total: j18PaidTotal,

    criteria_director: criteriaDirector,
    criteria_deputy: criteriaDeputy,
    criteria_teacher: criteriaTeacher,
    criteria_total: criteriaTotal,

    diff_director: diffDirector,
    diff_deputy: diffDeputy,
    diff_teacher: diffTeacher,
    diff_total: diffTotal,
    diff_teacher_pct: c.diffTeacherPct,

    post_retire_director: postRetireDirector,
    post_retire_deputy: postRetireDeputy,
    post_retire_teacher: postRetireTeacher,
    post_retire_total: postRetireTotal,
    post_retire_pct: postRetirePct,

    royal_decree_teacher: c.royalDecreeTeacher,
    contract_teacher: c.contractTeacher,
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
  const vacantAdmin = vacantDirector + vacantDeputy;
  const j18PaidAdmin = adminActual + vacantAdmin;
  const criteriaDirector = sum((x) => x.criteriaDirector);
  const criteriaDeputy = sum((x) => x.criteriaDeputy);
  const criteriaAdmin = criteriaDirector + criteriaDeputy;
  const diffAdmin = j18PaidAdmin - criteriaAdmin;

  const actualTeacher = sum((x) => x.actualTeacher);
  const vacantTeacher = sum((x) => x.vacantTeacher);
  const j18PaidTeacher = actualTeacher + vacantTeacher;
  const criteriaTeacher = sum((x) => x.criteriaTeacher);
  const diffTeacher = j18PaidTeacher - criteriaTeacher;

  const royalDecreeTeacher = sum((x) => x.royalDecreeTeacher);
  const contractTeacher = sum((x) => x.contractTeacher);
  const supplementTotal = royalDecreeTeacher + contractTeacher;

  const includeSection73 = items.some((x) => x.includeSection73);
  const supportCriteria = sum((x) => x.supportCriteria);
  const diffSupport = includeSection73 ? supplementTotal - supportCriteria : 0;
  const realityTotal = includeSection73
    ? diffTeacher + diffSupport
    : diffTeacher + supplementTotal;
  const diffTeacherPct =
    criteriaTeacher > 0 ? Number(((diffTeacher / criteriaTeacher) * 100).toFixed(1)) : 0;
  const realityTeacherPct =
    criteriaTeacher > 0 ? Number(((realityTotal / criteriaTeacher) * 100).toFixed(1)) : 0;

  return {
    ...main,
    isModified: items.some((x) => x.isModified),
    hasTransfers: items.some((x) => x.hasTransfers),
    transferOutCount: sum((x) => x.transferOutCount),
    transferInCount: sum((x) => x.transferInCount),
    studentsCount,
    classroomsCount,
    actualDirector,
    vacantDirector,
    actualDeputy,
    vacantDeputy,
    adminActual,
    vacantAdmin,
    j18PaidAdmin,
    criteriaDirector,
    criteriaDeputy,
    criteriaAdmin,
    diffAdmin,
    actualTeacher,
    vacantTeacher,
    j18PaidTeacher,
    criteriaTeacher,
    diffTeacher,
    diffTeacherPct,
    diffTotal: diffAdmin + diffTeacher,
    royalDecreeTeacher,
    contractTeacher,
    supplementTotal,
    includeSection73,
    supportCriteria,
    diffSupport,
    realityTotal,
    realityTeacherPct,
  };
}

export type OverallSchoolUnit =
  | {
      kind: 'group';
      key: string;
      main: ComputedOverallSchool;
      branches: ComputedOverallSchool[];
      combined: ComputedOverallSchool;
    }
  | {
      kind: 'single';
      key: string;
      item: ComputedOverallSchool;
      isOrphanBranch: boolean;
    };

export function getUnitDisplayItem(unit: OverallSchoolUnit): ComputedOverallSchool {
  return unit.kind === 'group' ? unit.combined : unit.item;
}

function normalizeSchoolName(name: string): string {
  return name.replace(/^โรงเรียน\s*/u, '').replace(/\s+/g, ' ').trim();
}

/**
 * รวมโรงเรียนหลักกับโรงเรียนสาขาเข้าด้วยกันเป็นหน่วยเดียวก่อนนำไปกรองหรือเรียงลำดับ
 */
export function groupOverallSchools(
  items: readonly ComputedOverallSchool[]
): OverallSchoolUnit[] {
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

  const units: OverallSchoolUnit[] = [];
  for (const item of items) {
    if (attachedBranchCodes.has(item.schoolCode)) continue;
    const branches = branchesByMain.get(item.schoolCode);
    if (branches && branches.length > 0) {
      units.push({
        kind: 'group',
        key: item.schoolCode,
        main: item,
        branches,
        combined: combineComputedOverallSchools([item, ...branches]),
      });
    } else {
      units.push({
        kind: 'single',
        key: item.schoolCode,
        item,
        isOrphanBranch: isBranchSchool(item.record),
      });
    }
  }

  return units;
}

export function flattenOverallUnitsToDisplayRows(
  units: readonly OverallSchoolUnit[],
  expandedMainCodes: ReadonlySet<string>
): {
  rows: OverallDisplayRow[];
  mainGroupCount: number;
  mainCodesWithBranches: string[];
  flatSchools: ComputedOverallSchool[];
} {
  const rows: OverallDisplayRow[] = [];
  const mainCodesWithBranches: string[] = [];
  const flatSchools: ComputedOverallSchool[] = [];

  for (const unit of units) {
    if (unit.kind === 'group') {
      mainCodesWithBranches.push(unit.main.schoolCode);
      const expanded = expandedMainCodes.has(unit.main.schoolCode);
      rows.push({
        kind: 'group_summary',
        key: `group-${unit.main.schoolCode}`,
        main: unit.main,
        branches: unit.branches,
        combined: unit.combined,
        expanded,
      });
      if (expanded) {
        rows.push({
          kind: 'main_only',
          key: `main-${unit.main.schoolCode}`,
          item: unit.main,
        });
        for (const b of unit.branches) {
          rows.push({
            kind: 'branch',
            key: `branch-${b.schoolCode}`,
            item: b,
          });
        }
      }
      flatSchools.push(unit.main, ...unit.branches);
    } else {
      rows.push({
        kind: unit.isOrphanBranch ? 'branch' : 'standalone',
        key: unit.item.schoolCode,
        item: unit.item,
      });
      flatSchools.push(unit.item);
    }
  }

  return {
    rows,
    mainGroupCount: mainCodesWithBranches.length,
    mainCodesWithBranches,
    flatSchools,
  };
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

  const units = groupOverallSchools(items);
  const { rows, mainGroupCount, mainCodesWithBranches } = flattenOverallUnitsToDisplayRows(
    units,
    expandedMainCodes
  );
  return { rows, mainGroupCount, mainCodesWithBranches };
}
