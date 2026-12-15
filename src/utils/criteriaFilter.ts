import type { CriteriaStatusFilter, SchoolStaffingRecord } from '../types/staffing';

export interface CriteriaFilterOption {
  value: CriteriaStatusFilter;
  label: string;
  shortLabel: string;
}

export const CRITERIA_FILTER_OPTIONS: readonly CriteriaFilterOption[] = [
  { value: 'all', label: 'ทุกเกณฑ์ (ทั้งหมด)', shortLabel: 'ทั้งหมด' },
  { value: 'surplus', label: 'เกินเกณฑ์ จ.18 รวม (> 0)', shortLabel: 'เกินเกณฑ์' },
  { value: 'deficit', label: 'ต่ำกว่าเกณฑ์ จ.18 รวม (< 0)', shortLabel: 'ต่ำกว่าเกณฑ์' },
  { value: 'balanced', label: 'พอดีเกณฑ์ จ.18 รวม (= 0)', shortLabel: 'พอดีเกณฑ์' },
  { value: 'surplus_teacher', label: 'เกินเกณฑ์ครูผู้สอน ว23 (> 0)', shortLabel: 'เกินเกณฑ์ครู' },
  { value: 'deficit_teacher', label: 'ต่ำกว่าเกณฑ์ครูผู้สอน ว23 (< 0)', shortLabel: 'ต่ำกว่าเกณฑ์ครู' },
  {
    value: 'overall_surplus',
    label: 'สภาพรวมเกินเกณฑ์ (รวมอัตราเสริม > 0)',
    shortLabel: 'สภาพรวมเกินเกณฑ์',
  },
  {
    value: 'overall_deficit',
    label: 'สภาพรวมต่ำกว่าเกณฑ์ (รวมอัตราเสริม < 0)',
    shortLabel: 'สภาพรวมต่ำกว่าเกณฑ์',
  },
];

export interface CriteriaStatusCounts {
  total: number;
  surplus: number;
  deficit: number;
  balanced: number;
  surplusTeacher: number;
  deficitTeacher: number;
  overallSurplus: number;
  overallDeficit: number;
}

export function getOverallNetDiff(record: SchoolStaffingRecord): number {
  return record.diff_total + record.royal_decree_teacher + record.contract_teacher;
}

export function matchesCriteriaFilterValues(
  values: { diffTotal: number; diffTeacher: number; overallTotal: number },
  filter: CriteriaStatusFilter
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'surplus':
      return values.diffTotal > 0;
    case 'deficit':
      return values.diffTotal < 0;
    case 'balanced':
      return values.diffTotal === 0;
    case 'surplus_teacher':
      return values.diffTeacher > 0;
    case 'deficit_teacher':
      return values.diffTeacher < 0;
    case 'overall_surplus':
      return values.overallTotal > 0;
    case 'overall_deficit':
      return values.overallTotal < 0;
  }
}

export function matchesCriteriaFilter(
  record: SchoolStaffingRecord,
  filter: CriteriaStatusFilter
): boolean {
  if (filter === 'all') return true;
  return matchesCriteriaFilterValues(
    {
      diffTotal: record.diff_total,
      diffTeacher: record.diff_teacher,
      overallTotal: getOverallNetDiff(record),
    },
    filter
  );
}

export function computeCriteriaStatusCounts(
  records: readonly SchoolStaffingRecord[]
): CriteriaStatusCounts {
  let surplus = 0;
  let deficit = 0;
  let balanced = 0;
  let surplusTeacher = 0;
  let deficitTeacher = 0;
  let overallSurplus = 0;
  let overallDeficit = 0;

  for (const r of records) {
    if (r.diff_total > 0) surplus += 1;
    else if (r.diff_total < 0) deficit += 1;
    else balanced += 1;

    if (r.diff_teacher > 0) surplusTeacher += 1;
    else if (r.diff_teacher < 0) deficitTeacher += 1;

    const overall = getOverallNetDiff(r);
    if (overall > 0) overallSurplus += 1;
    else if (overall < 0) overallDeficit += 1;
  }

  return {
    total: records.length,
    surplus,
    deficit,
    balanced,
    surplusTeacher,
    deficitTeacher,
    overallSurplus,
    overallDeficit,
  };
}

export function getCriteriaCountForFilter(
  counts: CriteriaStatusCounts,
  filter: CriteriaStatusFilter
): number {
  switch (filter) {
    case 'all':
      return counts.total;
    case 'surplus':
      return counts.surplus;
    case 'deficit':
      return counts.deficit;
    case 'balanced':
      return counts.balanced;
    case 'surplus_teacher':
      return counts.surplusTeacher;
    case 'deficit_teacher':
      return counts.deficitTeacher;
    case 'overall_surplus':
      return counts.overallSurplus;
    case 'overall_deficit':
      return counts.overallDeficit;
  }
}

export function getCriteriaFilterLabel(filter: CriteriaStatusFilter): string {
  return (
    CRITERIA_FILTER_OPTIONS.find((opt) => opt.value === filter)?.label ?? 'ทุกเกณฑ์ (ทั้งหมด)'
  );
}

export function isCriteriaStatusFilter(value: string): value is CriteriaStatusFilter {
  return CRITERIA_FILTER_OPTIONS.some((opt) => opt.value === value);
}
