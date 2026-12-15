import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import type {
  CriteriaStatusFilter,
  SchoolStaffingRecord,
} from '../types/staffing';
import {
  buildGroupedRowsWithBranchTotals,
  getRelatedBranchGroupCodes,
} from '../utils/branchGrouping';
import {
  CRITERIA_FILTER_OPTIONS,
  getCriteriaCountForFilter,
  isCriteriaStatusFilter,
  matchesCriteriaFilter,
  type CriteriaStatusCounts,
} from '../utils/criteriaFilter';
import { exportStaffingExcel } from '../utils/excelExport';
import {
  formatDeficitPositionsText,
  formatNumber,
  formatPercent,
  formatSigned,
  formatSurplusPositionsText,
  formatVacantPositionsText,
  getDiffLabel,
  getDiffToneClass,
  getVacantCounts,
} from '../utils/formatters';

interface SchoolsTableViewProps {
  records: SchoolStaffingRecord[];
  allDimensionRecords: SchoolStaffingRecord[];
  totalPeriodRecords: number;
  periodLabel: string;
  periodNote?: string;
  districts: string[];
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  selectedCriteriaFilter: CriteriaStatusFilter;
  onSelectCriteriaFilter: (filter: CriteriaStatusFilter) => void;
  criteriaCounts: CriteriaStatusCounts;
  onSelectSchool: (school: SchoolStaffingRecord) => void;
  compareCodes: string[];
  onToggleCompareCode: (schoolCode: string) => void;
  onGoToCompare: () => void;
}

type ExtraTableFilter =
  | 'has_branch'
  | 'vacant'
  | 'deficit_deputy'
  | 'deficit_director'
  | 'vacant_dir'
  | 'supplement';

type StatusFilter = CriteriaStatusFilter | ExtraTableFilter;

type ColumnGroup = 'comprehensive' | 'summary' | 'positions' | 'retirement';

type SortField =
  | 'seq_no'
  | 'school_name'
  | 'district'
  | 'students_count'
  | 'classrooms_count'
  | 'actual_director'
  | 'actual_deputy'
  | 'admin_actual'
  | 'criteria_admin'
  | 'diff_admin'
  | 'actual_teacher'
  | 'vacant_teacher'
  | 'j18_paid_teacher'
  | 'criteria_teacher'
  | 'diff_teacher'
  | 'diff_teacher_pct'
  | 'actual_total'
  | 'j18_paid_total'
  | 'j18_calc_total'
  | 'criteria_total'
  | 'diff_total'
  | 'vacant_total'
  | 'royal_decree_teacher'
  | 'contract_teacher'
  | 'supplement_total'
  | 'retire_total'
  | 'post_retire_total'
  | 'secondment_net'
  | 'reality_teacher'
  | 'overall_balance';

interface SortOption {
  value: SortField;
  label: string;
  type: 'text' | 'number';
  defaultAsc: boolean;
}

const SORT_OPTIONS: readonly SortOption[] = [
  { value: 'seq_no', label: 'ลำดับเดิม (ที่)', type: 'number', defaultAsc: true },
  { value: 'school_name', label: 'ชื่อโรงเรียน (ก–ฮ)', type: 'text', defaultAsc: true },
  { value: 'district', label: 'อำเภอ (ก–ฮ)', type: 'text', defaultAsc: true },
  { value: 'students_count', label: 'จำนวนนักเรียน', type: 'number', defaultAsc: false },
  { value: 'classrooms_count', label: 'จำนวนห้องเรียน (ว23)', type: 'number', defaultAsc: false },
  { value: 'overall_balance', label: 'สภาพรวมทั้งหมด (ทุกตำแหน่ง + เสริม)', type: 'number', defaultAsc: true },
  { value: 'reality_teacher', label: 'สภาพจริงครู (ดุลครู + เสริม)', type: 'number', defaultAsc: true },
  { value: 'diff_total', label: 'ขาด/เกิน จ.18 รวมทุกตำแหน่ง', type: 'number', defaultAsc: true },
  { value: 'diff_teacher', label: 'ขาด/เกิน ครูผู้สอน', type: 'number', defaultAsc: true },
  { value: 'diff_teacher_pct', label: 'ร้อยละครูขาด/เกิน', type: 'number', defaultAsc: true },
  { value: 'diff_admin', label: 'ขาด/เกิน ฝ่ายบริหาร', type: 'number', defaultAsc: true },
  { value: 'actual_total', label: 'คนครองรวมทุกตำแหน่ง', type: 'number', defaultAsc: false },
  { value: 'criteria_total', label: 'เกณฑ์ ก.ค.ศ. รวมทุกตำแหน่ง', type: 'number', defaultAsc: false },
  { value: 'j18_paid_total', label: 'ถือจ่าย จ.18 รวม', type: 'number', defaultAsc: false },
  { value: 'j18_calc_total', label: 'จ.18 คำนวณรวม', type: 'number', defaultAsc: false },
  { value: 'vacant_total', label: 'ตำแหน่งว่างรวม (จ.18)', type: 'number', defaultAsc: false },
  { value: 'actual_director', label: 'ผอ. (ครอง)', type: 'number', defaultAsc: false },
  { value: 'actual_deputy', label: 'รอง ผอ. (ครอง)', type: 'number', defaultAsc: false },
  { value: 'admin_actual', label: 'รวมบริหาร (ครอง)', type: 'number', defaultAsc: false },
  { value: 'criteria_admin', label: 'เกณฑ์บริหาร (ผอ.+รอง)', type: 'number', defaultAsc: false },
  { value: 'actual_teacher', label: 'ครู (ครอง)', type: 'number', defaultAsc: false },
  { value: 'vacant_teacher', label: 'ครู (ว่าง จ.18)', type: 'number', defaultAsc: false },
  { value: 'j18_paid_teacher', label: 'ครู (รวมถือจ่าย จ.18)', type: 'number', defaultAsc: false },
  { value: 'criteria_teacher', label: 'เกณฑ์ครู (ว23)', type: 'number', defaultAsc: false },
  { value: 'royal_decree_teacher', label: 'พนักงานราชการ (พรก.)', type: 'number', defaultAsc: false },
  { value: 'contract_teacher', label: 'ครูอัตราจ้าง', type: 'number', defaultAsc: false },
  { value: 'supplement_total', label: 'รวมอัตราเสริม (พรก.+จ้าง)', type: 'number', defaultAsc: false },
  { value: 'secondment_net', label: 'ช่วยราชการสุทธิ (มา − ไป)', type: 'number', defaultAsc: false },
  { value: 'retire_total', label: 'เกษียณ 1 ต.ค. (รวม)', type: 'number', defaultAsc: false },
  { value: 'post_retire_total', label: 'ขาด/เกิน หลังเกษียณ', type: 'number', defaultAsc: true },
] as const;

const SORT_OPTION_MAP = new Map<SortField, SortOption>(
  SORT_OPTIONS.map((opt) => [opt.value, opt])
);

function getRealityTeacher(r: SchoolStaffingRecord, includeSecondment: boolean): number {
  const sec = includeSecondment ? r.secondment_in - r.secondment_out : 0;
  return r.diff_teacher + r.royal_decree_teacher + r.contract_teacher + sec;
}

function getOverallBalance(r: SchoolStaffingRecord, includeSecondment: boolean): number {
  const sec = includeSecondment ? r.secondment_in - r.secondment_out : 0;
  return r.diff_total + r.royal_decree_teacher + r.contract_teacher + sec;
}

function getNumericMetric(
  r: SchoolStaffingRecord,
  field: Exclude<SortField, 'school_name' | 'district'>,
  includeSecondment: boolean
): number {
  switch (field) {
    case 'seq_no':
      return r.seq_no;
    case 'students_count':
      return r.students_count;
    case 'classrooms_count':
      return r.classrooms_count;
    case 'actual_director':
      return r.actual_director;
    case 'actual_deputy':
      return r.actual_deputy;
    case 'admin_actual':
      return r.actual_director + r.actual_deputy;
    case 'criteria_admin':
      return r.criteria_director + r.criteria_deputy;
    case 'diff_admin':
      return r.diff_director + r.diff_deputy;
    case 'actual_teacher':
      return r.actual_teacher;
    case 'vacant_teacher':
      return getVacantCounts(r).teacher;
    case 'j18_paid_teacher':
      return r.j18_paid_teacher;
    case 'criteria_teacher':
      return r.criteria_teacher;
    case 'diff_teacher':
      return r.diff_teacher;
    case 'diff_teacher_pct':
      return r.diff_teacher_pct;
    case 'actual_total':
      return r.actual_total;
    case 'j18_paid_total':
      return r.j18_paid_total;
    case 'j18_calc_total':
      return r.j18_calc_total;
    case 'criteria_total':
      return r.criteria_total;
    case 'diff_total':
      return r.diff_total;
    case 'vacant_total':
      return getVacantCounts(r).total;
    case 'royal_decree_teacher':
      return r.royal_decree_teacher;
    case 'contract_teacher':
      return r.contract_teacher;
    case 'supplement_total':
      return r.royal_decree_teacher + r.contract_teacher;
    case 'retire_total':
      return r.retire_total;
    case 'post_retire_total':
      return r.post_retire_total;
    case 'secondment_net':
      return r.secondment_in - r.secondment_out;
    case 'reality_teacher':
      return getRealityTeacher(r, includeSecondment);
    case 'overall_balance':
      return getOverallBalance(r, includeSecondment);
  }
}

function getSignedCellClass(value: number): string {
  if (value < 0) return 'bg-[#FEF2F2]/80 text-[#B91C1C]';
  if (value > 0) return 'bg-[#ECFDF5]/80 text-[#0F766E]';
  return 'text-[#6B7280]';
}

export function SchoolsTableView({
  records,
  allDimensionRecords,
  totalPeriodRecords,
  periodLabel,
  periodNote,
  districts,
  selectedDistrict,
  onSelectDistrict,
  selectedCriteriaFilter,
  onSelectCriteriaFilter,
  criteriaCounts,
  onSelectSchool,
  compareCodes,
  onToggleCompareCode,
  onGoToCompare,
}: SchoolsTableViewProps) {
  const [search, setSearch] = useState('');
  const [extraFilter, setExtraFilter] = useState<ExtraTableFilter | null>(null);
  const [columnGroup, setColumnGroup] = useState<ColumnGroup>('comprehensive');
  const [sortField, setSortField] = useState<SortField>('seq_no');
  const [sortAsc, setSortAsc] = useState(true);
  const [zebraStripes, setZebraStripes] = useState(true);
  const [includeSecondment, setIncludeSecondment] = useState(false);
  const [groupBranches, setGroupBranches] = useState(true);
  const [collapsedBranchMains, setCollapsedBranchMains] = useState<Set<string>>(() => new Set());
  const [exportingExcel, setExportingExcel] = useState(false);

  useEffect(() => {
    setExtraFilter(null);
  }, [selectedCriteriaFilter]);

  const statusFilter: StatusFilter = extraFilter ?? selectedCriteriaFilter;

  function handleStatusSelectChange(val: StatusFilter) {
    if (isCriteriaStatusFilter(val)) {
      setExtraFilter(null);
      onSelectCriteriaFilter(val);
    } else {
      setExtraFilter(val);
      if (selectedCriteriaFilter !== 'all') {
        onSelectCriteriaFilter('all');
      }
    }
  }

  function handleQuickCriteriaClick(target: CriteriaStatusFilter) {
    setExtraFilter(null);
    if (target === 'all') {
      onSelectCriteriaFilter('all');
    } else {
      onSelectCriteriaFilter(selectedCriteriaFilter === target ? 'all' : target);
    }
  }

  const relatedBranchCodes = useMemo(
    () => getRelatedBranchGroupCodes(allDimensionRecords),
    [allDimensionRecords]
  );

  const activeSortOption = SORT_OPTION_MAP.get(sortField) ?? SORT_OPTIONS[0];
  const isDefaultOrder = sortField === 'seq_no' && sortAsc;
  const shouldGroupBranches = isDefaultOrder && groupBranches;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => {
        if (q) {
          const fullName = r.school_name.startsWith('โรงเรียน')
            ? r.school_name
            : `โรงเรียน${r.school_name}`;
          const hay =
            `${r.school_code} ${r.school_name} ${fullName} ${r.subdistrict} ${r.district} ${r.project_name}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (extraFilter === 'has_branch') return relatedBranchCodes.has(r.school_code);
        if (extraFilter === 'vacant') return getVacantCounts(r).total > 0;
        if (extraFilter === 'deficit_deputy') return r.diff_deputy < 0;
        if (extraFilter === 'deficit_director') return r.diff_director < 0;
        if (extraFilter === 'vacant_dir') return r.criteria_director > r.actual_director;
        if (extraFilter === 'supplement')
          return r.contract_teacher > 0 || r.royal_decree_teacher > 0;
        if (includeSecondment && selectedCriteriaFilter === 'overall_deficit') {
          return getOverallBalance(r, true) < 0;
        }
        if (includeSecondment && selectedCriteriaFilter === 'overall_surplus') {
          return getOverallBalance(r, true) > 0;
        }
        return matchesCriteriaFilter(r, selectedCriteriaFilter);
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortField === 'school_name') {
          cmp = a.school_name.localeCompare(b.school_name, 'th');
        } else if (sortField === 'district') {
          cmp = a.district.localeCompare(b.district, 'th');
        } else {
          const av = getNumericMetric(a, sortField, includeSecondment);
          const bv = getNumericMetric(b, sortField, includeSecondment);
          cmp = av - bv;
        }
        if (cmp === 0) {
          return a.seq_no - b.seq_no;
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [
    records,
    relatedBranchCodes,
    search,
    extraFilter,
    selectedCriteriaFilter,
    sortField,
    sortAsc,
    includeSecondment,
  ]);

  const groupedRows = useMemo(
    () => buildGroupedRowsWithBranchTotals(filtered, shouldGroupBranches),
    [filtered, shouldGroupBranches]
  );

  // Build map from branch school_code -> main school_code when grouped so we can allow collapse/expand per main school
  const visibleRows = useMemo(() => {
    if (!shouldGroupBranches || collapsedBranchMains.size === 0) {
      return groupedRows;
    }
    let currentMainCode: string | null = null;
    return groupedRows.filter((item) => {
      if (item.kind === 'school') {
        if (item.role === 'main') {
          currentMainCode = item.record.school_code;
          return true;
        }
        if (item.role === 'branch' && currentMainCode && collapsedBranchMains.has(currentMainCode)) {
          return false;
        }
        if (item.role === 'standalone') {
          currentMainCode = null;
        }
        return true;
      }
      // Always keep branch_total row visible, or hide? Keep branch_total visible so user sees main+branch sum
      currentMainCode = null;
      return true;
    });
  }, [groupedRows, shouldGroupBranches, collapsedBranchMains]);

  // Grand Totals computed directly over unique `filtered` schools (NEVER double-counting branch_total rows!)
  const totals = useMemo(() => {
    let students = 0;
    let classrooms = 0;
    let actualDir = 0;
    let actualDep = 0;
    let actualTea = 0;
    let actualTotal = 0;
    let j18PaidTea = 0;
    let j18PaidTotal = 0;
    let j18CalcTotal = 0;
    let criteriaDir = 0;
    let criteriaDep = 0;
    let criteriaTea = 0;
    let criteriaTotal = 0;
    let diffDir = 0;
    let diffDep = 0;
    let diffTea = 0;
    let diffTotal = 0;
    let vacantDir = 0;
    let vacantDep = 0;
    let vacantTea = 0;
    let vacantTotal = 0;
    let royalDecree = 0;
    let contract = 0;
    let retireTotal = 0;
    let postRetireTotal = 0;
    let secondmentOut = 0;
    let secondmentIn = 0;
    let realityTeacher = 0;
    let overallBalance = 0;
    let deficitSchools = 0;
    let surplusSchools = 0;
    let overallDeficitSchools = 0;
    let overallSurplusSchools = 0;

    for (const r of filtered) {
      const v = getVacantCounts(r);
      const realT = getRealityTeacher(r, includeSecondment);
      const overall = getOverallBalance(r, includeSecondment);

      students += r.students_count;
      classrooms += r.classrooms_count;
      actualDir += r.actual_director;
      actualDep += r.actual_deputy;
      actualTea += r.actual_teacher;
      actualTotal += r.actual_total;
      j18PaidTea += r.j18_paid_teacher;
      j18PaidTotal += r.j18_paid_total;
      j18CalcTotal += r.j18_calc_total;
      criteriaDir += r.criteria_director;
      criteriaDep += r.criteria_deputy;
      criteriaTea += r.criteria_teacher;
      criteriaTotal += r.criteria_total;
      diffDir += r.diff_director;
      diffDep += r.diff_deputy;
      diffTea += r.diff_teacher;
      diffTotal += r.diff_total;
      vacantDir += v.director;
      vacantDep += v.deputy;
      vacantTea += v.teacher;
      vacantTotal += v.total;
      royalDecree += r.royal_decree_teacher;
      contract += r.contract_teacher;
      retireTotal += r.retire_total;
      postRetireTotal += r.post_retire_total;
      secondmentOut += r.secondment_out;
      secondmentIn += r.secondment_in;
      realityTeacher += realT;
      overallBalance += overall;
      if (r.diff_total < 0) deficitSchools += 1;
      else if (r.diff_total > 0) surplusSchools += 1;
      if (overall < 0) overallDeficitSchools += 1;
      else if (overall > 0) overallSurplusSchools += 1;
    }

    const diffTeaPct = criteriaTea > 0 ? (diffTea / criteriaTea) * 100 : 0;

    return {
      schools: filtered.length,
      students,
      classrooms,
      actualDir,
      actualDep,
      adminActual: actualDir + actualDep,
      actualTea,
      actualTotal,
      j18PaidTea,
      j18PaidTotal,
      j18CalcTotal,
      criteriaDir,
      criteriaDep,
      criteriaAdmin: criteriaDir + criteriaDep,
      criteriaTea,
      criteriaTotal,
      diffDir,
      diffDep,
      diffAdmin: diffDir + diffDep,
      diffTea,
      diffTeaPct,
      diffTotal,
      vacantDir,
      vacantDep,
      vacantTea,
      vacantTotal,
      royalDecree,
      contract,
      supplementTotal: royalDecree + contract,
      retireTotal,
      postRetireTotal,
      secondmentOut,
      secondmentIn,
      secondmentNet: secondmentIn - secondmentOut,
      realityTeacher,
      overallBalance,
      deficitSchools,
      surplusSchools,
      overallDeficitSchools,
      overallSurplusSchools,
    };
  }, [filtered, includeSecondment]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      const opt = SORT_OPTION_MAP.get(field);
      setSortField(field);
      setSortAsc(opt ? opt.defaultAsc : false);
    }
  }

  function handleSortSelect(field: SortField) {
    const opt = SORT_OPTION_MAP.get(field);
    setSortField(field);
    setSortAsc(opt ? opt.defaultAsc : true);
  }

  function toggleMainBranches(mainCode: string) {
    setCollapsedBranchMains((prev) => {
      const next = new Set(prev);
      if (next.has(mainCode)) {
        next.delete(mainCode);
      } else {
        next.add(mainCode);
      }
      return next;
    });
  }

  function renderSortButton(
    field: SortField,
    label: ReactNode,
    align: 'left' | 'right' | 'center' = 'right'
  ) {
    const isActive = sortField === field;
    const alignClass =
      align === 'right'
        ? 'justify-end text-right'
        : align === 'center'
          ? 'justify-center text-center'
          : 'justify-start text-left';

    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        title={`คลิกเพื่อเรียงตาม${SORT_OPTION_MAP.get(field)?.label ?? ''}`}
        className={`inline-flex w-full items-center gap-1 font-medium transition-colors ${alignClass} ${
          isActive ? 'text-[#1E3A8A]' : 'text-[#4B5563] hover:text-[#111827]'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sortAsc ? (
            <ArrowUp className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
          )
        ) : (
          <ArrowDownUp className="h-3 w-3 shrink-0 opacity-45" aria-hidden="true" />
        )}
      </button>
    );
  }

  function handleExportCsv() {
    const headers = [
      'ลำดับ',
      'รหัสโรงเรียน',
      'ชื่อโรงเรียน',
      'ตำบล',
      'อำเภอ',
      'จังหวัด',
      'ขนาด',
      'ประเภท',
      'นักเรียน',
      'ห้องเรียน',
      'คนครอง_ผอ',
      'คนครอง_รอง',
      'คนครอง_บริหารรวม',
      'เกณฑ์_บริหาร',
      'ขาดเกิน_บริหาร',
      'คนครอง_ครู',
      'ครูว่าง_จ18',
      'ถือจ่าย_ครู',
      'เกณฑ์_ครู',
      'ขาดเกิน_ครู',
      'คนครอง_รวม',
      'จ18ถือจ่าย_รวม',
      'จ18คำนวณ_รวม',
      'เกณฑ์กคศ_รวม',
      'ขาดเกิน_จ18รวม',
      'ตำแหน่งที่ขาดเกณฑ์',
      'ขาดเกิน_ร้อยละ',
      'เกษียณ_รวม',
      'หลังเกษียณ_รวม',
      'ไปช่วยราชการ',
      'มาช่วยราชการ',
      'พรก',
      'อัตราจ้าง',
      'รวมอัตราเสริม',
      'สภาพจริง_ครู',
      'สภาพรวมทั้งหมด',
    ];
    const escapeCell = (v: unknown) => {
      const s = String(v ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      headers.join(','),
      ...filtered.map((r) => {
        const vacant = getVacantCounts(r);
        const supplement = r.royal_decree_teacher + r.contract_teacher;
        return [
          r.seq_no,
          r.school_code,
          r.school_name,
          r.subdistrict,
          r.district,
          r.province,
          r.school_size,
          r.school_type,
          r.students_count,
          r.classrooms_count,
          r.actual_director,
          r.actual_deputy,
          r.actual_director + r.actual_deputy,
          r.criteria_director + r.criteria_deputy,
          r.diff_director + r.diff_deputy,
          r.actual_teacher,
          vacant.teacher,
          r.j18_paid_teacher,
          r.criteria_teacher,
          r.diff_teacher,
          r.actual_total,
          r.j18_paid_total,
          r.j18_calc_total,
          r.criteria_total,
          r.diff_total,
          formatDeficitPositionsText(r) || 'ไม่ขาดเกณฑ์',
          r.diff_teacher_pct,
          r.retire_total,
          r.post_retire_total,
          r.secondment_out,
          r.secondment_in,
          r.royal_decree_teacher,
          r.contract_teacher,
          supplement,
          getRealityTeacher(r, includeSecondment),
          getOverallBalance(r, includeSecondment),
        ]
          .map(escapeCell)
          .join(',');
      }),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `รายชื่อโรงเรียน_${periodLabel.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleExportExcel() {
    if (filtered.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      await exportStaffingExcel(filtered, {
        periodLabel,
        periodNote,
        districtFilter: selectedDistrict,
        groupBranches: shouldGroupBranches,
      });
    } finally {
      setExportingExcel(false);
    }
  }

  let runningIndex = 0;

  return (
    <section className="rounded-lg border border-[#E5E7EB] bg-white">
      {/* Controls Header */}
      <div className="space-y-4 border-b border-[#E5E7EB] p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[#111827]">
              ตารางข้อมูลอัตรากำลังรายโรงเรียน ({formatNumber(filtered.length)} จาก{' '}
              {formatNumber(totalPeriodRecords)} แห่ง)
            </h1>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              งวด {periodLabel} · คลิกที่หัวคอลัมน์เพื่อเรียงลำดับ หรือคลิกที่ชื่อโรงเรียนเพื่อเปิดรายละเอียดครบทุกตำแหน่ง
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {compareCodes.length > 0 && (
              <button
                type="button"
                onClick={onGoToCompare}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[#1E3A8A] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
              >
                <span>เปรียบเทียบ ({compareCodes.length}/6 แห่ง)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0 || exportingExcel}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-[#15803D] bg-[#16A34A] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#15803D] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{exportingExcel ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
              <span>ดาวน์โหลด CSV</span>
            </button>
          </div>
        </div>

        {/* Quick Criteria Buttons (เกินเกณฑ์ / ต่ำกว่าเกณฑ์) Linked System-wide */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs sm:text-sm font-medium text-[#374151]">
              สถานะเทียบเกณฑ์:
            </span>
            <button
              type="button"
              onClick={() => handleQuickCriteriaClick('all')}
              className={`rounded-md border px-3 py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                extraFilter === null && selectedCriteriaFilter === 'all'
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                  : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
              }`}
            >
              ทั้งหมด ({formatNumber(criteriaCounts.total)})
            </button>
            <button
              type="button"
              onClick={() => handleQuickCriteriaClick('surplus')}
              className={`rounded-md border px-3 py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                extraFilter === null && selectedCriteriaFilter === 'surplus'
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
              }`}
            >
              เกินเกณฑ์ ({formatNumber(criteriaCounts.surplus)})
            </button>
            <button
              type="button"
              onClick={() => handleQuickCriteriaClick('deficit')}
              className={`rounded-md border px-3 py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                extraFilter === null && selectedCriteriaFilter === 'deficit'
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
              }`}
            >
              ต่ำกว่าเกณฑ์ ({formatNumber(criteriaCounts.deficit)})
            </button>
            <button
              type="button"
              onClick={() => handleQuickCriteriaClick('balanced')}
              className={`rounded-md border px-3 py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                extraFilter === null && selectedCriteriaFilter === 'balanced'
                  ? 'border-[#374151] bg-[#374151] text-white'
                  : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
              }`}
            >
              พอดีเกณฑ์ ({formatNumber(criteriaCounts.balanced)})
            </button>
          </div>
          <span className="text-xs text-[#6B7280]">
            เชื่อมข้อมูลกับภาพรวม · อัตรากำลังภาพรวม · ปริมาณงาน · เทียบโรงเรียน
          </span>
        </div>

        {/* Filter + Sort Bar */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อโรงเรียน รหัส หรือตำบล..."
                className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A8A] focus:outline-none sm:w-60"
              />
            </div>

            <select
              aria-label="กรองตามอำเภอในตารางโรงเรียน"
              value={selectedDistrict}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="h-10 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              <option value="all">ทุกอำเภอ</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  อ.{d}
                </option>
              ))}
            </select>

            <select
              aria-label="กรองสถานะอัตรากำลัง"
              value={statusFilter}
              onChange={(e) => handleStatusSelectChange(e.target.value as StatusFilter)}
              className="h-10 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              <optgroup label="กรองตามเกณฑ์ (เชื่อมทั้งระบบ)">
                {CRITERIA_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({formatNumber(getCriteriaCountForFilter(criteriaCounts, opt.value))})
                  </option>
                ))}
              </optgroup>
              <optgroup label="กรองเฉพาะจุดในตารางนี้">
                <option value="has_branch">โรงเรียนที่มีสาขา (แม่+สาขา)</option>
                <option value="vacant">มีตำแหน่งว่าง (จ.18)</option>
                <option value="deficit_deputy">ขาดเกณฑ์ตำแหน่ง รอง ผอ.</option>
                <option value="deficit_director">ขาดเกณฑ์ตำแหน่ง ผอ.</option>
                <option value="vacant_dir">ตำแหน่ง ผอ. ว่าง (คนครอง)</option>
                <option value="supplement">มีอัตราจ้าง / พรก.</option>
              </optgroup>
            </select>

            {/* Topic Sort Selector + Direction Toggle */}
            <div className="flex items-center gap-1.5">
              <select
                aria-label="เรียงตามหัวข้อ"
                value={sortField}
                onChange={(e) => handleSortSelect(e.target.value as SortField)}
                className="h-10 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    เรียง: {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setSortAsc((prev) => !prev)}
                title={sortAsc ? 'เรียงจากน้อยไปมาก' : 'เรียงจากมากไปน้อย'}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
              >
                {sortAsc ? (
                  <ArrowUp className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                ) : (
                  <ArrowDown className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                )}
                <span>
                  {activeSortOption.type === 'text'
                    ? sortAsc
                      ? 'ก→ฮ'
                      : 'ฮ→ก'
                    : sortAsc
                      ? 'น้อย→มาก'
                      : 'มาก→น้อย'}
                </span>
              </button>
              {sortField !== 'seq_no' && (
                <button
                  type="button"
                  onClick={() => {
                    setSortField('seq_no');
                    setSortAsc(true);
                  }}
                  className="inline-flex h-10 items-center rounded-md px-2.5 text-xs font-medium text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] whitespace-nowrap"
                >
                  คืนค่าลำดับเดิม
                </button>
              )}
            </div>
          </div>

          {/* Column Group Switcher */}
          <div className="hidden md:flex items-center gap-1 rounded-md bg-[#F3F4F6] p-1 self-start xl:self-auto">
            {(
              [
                { id: 'comprehensive', label: 'ครบทุกด้าน + สภาพรวม' },
                { id: 'summary', label: 'มุมมองกระชับ' },
                { id: 'positions', label: 'แยก ผอ./รอง/ครู' },
                { id: 'retirement', label: 'เกษียณ & อัตราเสริม' },
              ] as const
            ).map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => setColumnGroup(grp.id)}
                className={`rounded px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  columnGroup === grp.id
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {grp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Display Options Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-3 text-[13px] text-[#4B5563]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={includeSecondment}
                onChange={(e) => setIncludeSecondment(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span>
                นับช่วยราชการสุทธิ (มา − ไป) ใน{' '}
                <strong className="font-medium text-[#111827]">สภาพจริง / สภาพรวม</strong>
              </span>
            </label>

            <label className="hidden md:inline-flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={zebraStripes}
                onChange={(e) => setZebraStripes(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span>สีแถวสลับ</span>
            </label>

            {isDefaultOrder ? (
              <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                <input
                  type="checkbox"
                  checked={groupBranches}
                  onChange={(e) => setGroupBranches(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
                />
                <span>จัดกลุ่มแม่+สาขา พร้อมแถวรวม</span>
              </label>
            ) : (
              <span className="text-[#6B7280]">
                กำลังเรียงตามหัวข้อ <strong className="text-[#111827]">{activeSortOption.label}</strong> (แสดงแยกรายโรงตามลำดับที่เลือก)
              </span>
            )}
          </div>

          <div className="text-xs text-[#6B7280]">
            สภาพจริงครู = ดุลครู + พรก. + อัตราจ้าง{includeSecondment ? ' + (มา − ไป)' : ''} ·
            สภาพรวม = ดุล จ.18 รวม + พรก. + อัตราจ้าง{includeSecondment ? ' + (มา − ไป)' : ''}
          </div>
        </div>
      </div>

      {/* Overall Summary Strip (สภาพรวมของรายการที่แสดง) */}
      {filtered.length > 0 && (
        <div
          aria-label="แถบสรุปสภาพรวม"
          className="grid grid-cols-2 divide-y divide-[#E5E7EB] border-b border-[#E5E7EB] bg-[#F8FAFC] sm:grid-cols-4 lg:grid-cols-7 lg:divide-y-0 lg:divide-x"
        >
          <div className="px-4 py-3 sm:border-r lg:border-r-0 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">นักเรียน / ห้อง (ว23)</p>
            <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#111827]">
              {formatNumber(totals.students)}{' '}
              <span className="font-normal text-[#6B7280]">({formatNumber(totals.classrooms)} ห้อง)</span>
            </p>
          </div>
          <div className="px-4 py-3 lg:border-r-0 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">คนครองรวม / เกณฑ์ ก.ค.ศ.</p>
            <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#111827]">
              {formatNumber(totals.actualTotal)}{' '}
              <span className="font-normal text-[#6B7280]">/ {formatNumber(totals.criteriaTotal)}</span>
            </p>
          </div>
          <div className="px-4 py-3 sm:border-r lg:border-r-0 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">ดุล จ.18 (เทียบเกณฑ์)</p>
            <p className={`mt-0.5 font-mono-num text-sm font-semibold ${getDiffToneClass(totals.diffTotal)}`}>
              {formatSigned(totals.diffTotal)}{' '}
              <span className="text-xs font-normal text-[#6B7280]">
                (ขาด {formatNumber(totals.deficitSchools)} · เกิน {formatNumber(totals.surplusSchools)} แห่ง)
              </span>
            </p>
          </div>
          <div className="px-4 py-3 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">ตำแหน่งว่าง จ.18</p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-semibold ${
                totals.vacantTotal > 0 ? 'text-[#15803D]' : 'text-[#6B7280]'
              }`}
            >
              {formatNumber(totals.vacantTotal)}{' '}
              <span className="text-xs font-normal text-[#6B7280]">
                (ครู {formatNumber(totals.vacantTea)})
              </span>
            </p>
          </div>
          <div className="px-4 py-3 sm:border-r lg:border-r-0 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">พรก. + ครูอัตราจ้าง</p>
            <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#111827]">
              {formatNumber(totals.supplementTotal)}{' '}
              <span className="text-xs font-normal text-[#6B7280]">
                ({formatNumber(totals.royalDecree)}+{formatNumber(totals.contract)})
              </span>
            </p>
          </div>
          <div className="px-4 py-3 border-[#E5E7EB]">
            <p className="text-xs text-[#6B7280]">สภาพจริง (ครู+เสริม)</p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-semibold ${getDiffToneClass(
                totals.realityTeacher
              )}`}
            >
              {formatSigned(totals.realityTeacher)} อัตรา
            </p>
          </div>
          <div className="col-span-2 px-4 py-3 sm:col-span-2 lg:col-span-1 bg-white">
            <p className="text-xs font-medium text-[#1E3A8A]">สภาพรวมทั้งหมด</p>
            <p
              className={`mt-0.5 font-mono-num text-sm font-bold ${getDiffToneClass(
                totals.overallBalance
              )}`}
            >
              {formatSigned(totals.overallBalance)} อัตรา{' '}
              <span className="text-xs font-normal text-[#6B7280]">
                (ขาด {formatNumber(totals.overallDeficitSchools)} · เกิน {formatNumber(totals.overallSurplusSchools)} แห่ง)
              </span>
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-base font-medium text-[#111827]">ไม่พบรายชื่อโรงเรียนที่ตรงกับเงื่อนไข</p>
          <p className="mt-1 text-sm text-[#6B7280]">
            ลองปรับคำค้นหาหรือรีเซ็ตตัวกรองเพื่อดูข้อมูลทั้งหมด
          </p>
        </div>
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              {columnGroup === 'comprehensive' ? (
                <>
                  <thead>
                    {/* Tier 1: Domain Group Headers */}
                    <tr className="border-b border-[#E5E7EB] bg-[#F3F4F6] text-[12px] font-semibold text-[#374151]">
                      <th
                        colSpan={6}
                        className="border-r border-[#E5E7EB] px-4 py-2 text-center"
                      >
                        ข้อมูลพื้นฐานสถานศึกษา
                      </th>
                      <th
                        colSpan={5}
                        className="border-r border-[#E5E7EB] px-3 py-2 text-center"
                      >
                        ฝ่ายบริหารสถานศึกษา (ผอ. / รอง ผอ.)
                      </th>
                      <th
                        colSpan={5}
                        className="border-r border-[#E5E7EB] px-3 py-2 text-center"
                      >
                        ครูผู้สอน
                      </th>
                      <th
                        colSpan={5}
                        className="bg-[#EFF6FF] px-3 py-2 text-center text-[#1E3A8A]"
                      >
                        อัตราเสริม & สภาพรวม
                      </th>
                    </tr>

                    {/* Tier 2: Individual Sortable Column Headers */}
                    <tr className="border-b border-[#D1D5DB] bg-[#F9FAFB] text-[12px] text-[#4B5563]">
                      <th className="py-2.5 pl-4 pr-1.5 font-medium whitespace-nowrap">เทียบ</th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('seq_no', 'ที่', 'left')}
                      </th>
                      <th className="min-w-[210px] px-3 py-2.5 whitespace-nowrap">
                        {renderSortButton('school_name', 'โรงเรียน / รหัส', 'left')}
                      </th>
                      <th className="px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('district', 'อำเภอ', 'left')}
                      </th>
                      <th className="px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('students_count', 'จำนวนนักเรียน')}
                      </th>
                      <th className="border-r border-[#E5E7EB] px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('classrooms_count', 'ห้อง ว23')}
                      </th>

                      {/* ฝ่ายบริหาร */}
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('actual_director', 'ผอ. (ครอง)')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('actual_deputy', 'รอง ผอ. (ครอง)')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('admin_actual', 'รวมบริหาร')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('criteria_admin', 'เกณฑ์บริหาร')}
                      </th>
                      <th className="border-r border-[#E5E7EB] px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('diff_admin', 'ขาด/เกิน บริหาร')}
                      </th>

                      {/* ครูผู้สอน */}
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('actual_teacher', 'ครู (ครอง)')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('vacant_teacher', 'ครู (ว่าง)')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('j18_paid_teacher', 'รวมถือจ่าย')}
                      </th>
                      <th className="px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('criteria_teacher', 'เกณฑ์ครู ว23')}
                      </th>
                      <th className="border-r border-[#E5E7EB] px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('diff_teacher', 'ขาด/เกิน ครู')}
                      </th>

                      {/* อัตราเสริม & สภาพรวม */}
                      <th className="bg-[#F8FAFC] px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('royal_decree_teacher', 'พรก.')}
                      </th>
                      <th className="bg-[#F8FAFC] px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('contract_teacher', 'อัตราจ้าง')}
                      </th>
                      <th className="bg-[#F8FAFC] px-2 py-2.5 whitespace-nowrap">
                        {renderSortButton('diff_total', 'ดุล จ.18 รวม')}
                      </th>
                      <th className="bg-[#F8FAFC] px-2.5 py-2.5 whitespace-nowrap">
                        {renderSortButton('reality_teacher', 'สภาพจริง (ครู+เสริม)')}
                      </th>
                      <th className="bg-[#EFF6FF] py-2.5 pl-2.5 pr-4 whitespace-nowrap">
                        {renderSortButton('overall_balance', 'สภาพรวม (ทุกตำแหน่ง)')}
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F3F4F6]">
                    {visibleRows.map((item) => {
                      if (item.kind === 'branch_total') {
                        const c = item.combined;
                        const vacant = getVacantCounts(c);
                        const adminActual = c.actual_director + c.actual_deputy;
                        const criteriaAdmin = c.criteria_director + c.criteria_deputy;
                        const diffAdmin = c.diff_director + c.diff_deputy;
                        const realityT = getRealityTeacher(c, includeSecondment);
                        const overall = getOverallBalance(c, includeSecondment);
                        return (
                          <tr
                            key={`branch-total-${item.mainSchool.school_code}`}
                            className="border-y border-[#FDE68A] bg-[#FFFBEB] font-medium"
                          >
                            <td className="py-2.5 pl-4 pr-1.5" />
                            <td className="px-2 py-2.5 font-mono-num text-xs font-semibold text-[#92400E]">
                              รวม
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-[#92400E]">{c.school_name}</div>
                              <div className="text-[11px] text-[#B45309]">
                                รวมหลัก + {item.branches.length} สาขา · อ.{c.district}
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 text-[#92400E] whitespace-nowrap">
                              {c.district}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                              {formatNumber(c.students_count)}
                            </td>
                            <td className="border-r border-[#FDE68A] px-2.5 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(c.classrooms_count)}
                            </td>

                            <td className="px-2 py-2.5 text-right font-mono-num text-[#111827]">
                              {formatNumber(c.actual_director)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num text-[#111827]">
                              {formatNumber(c.actual_deputy)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                              {formatNumber(adminActual)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(criteriaAdmin)}{' '}
                              <span className="text-[11px] text-[#9CA3AF]">
                                ({c.criteria_director}/{c.criteria_deputy})
                              </span>
                            </td>
                            <td
                              className={`border-r border-[#FDE68A] px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                                diffAdmin
                              )}`}
                            >
                              {formatSigned(diffAdmin)}
                            </td>

                            <td className="px-2 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                              {formatNumber(c.actual_teacher)}
                            </td>
                            <td
                              className={`px-2 py-2.5 text-right font-mono-num ${
                                vacant.teacher > 0 ? 'font-semibold text-[#B45309]' : 'text-[#9CA3AF]'
                              }`}
                            >
                              {formatNumber(vacant.teacher)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(c.j18_paid_teacher)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(c.criteria_teacher)}
                            </td>
                            <td
                              className={`border-r border-[#FDE68A] px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                                c.diff_teacher
                              )}`}
                            >
                              {formatSigned(c.diff_teacher)}
                            </td>

                            <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(c.royal_decree_teacher)}
                            </td>
                            <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                              {formatNumber(c.contract_teacher)}
                            </td>
                            <td
                              className={`px-2 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                                c.diff_total
                              )}`}
                            >
                              {formatSigned(c.diff_total)}
                            </td>
                            <td
                              className={`px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                                realityT
                              )}`}
                            >
                              {formatSigned(realityT)}
                            </td>
                            <td
                              className={`py-2.5 pl-2.5 pr-4 text-right font-mono-num font-bold ${getSignedCellClass(
                                overall
                              )}`}
                            >
                              {formatSigned(overall)}
                            </td>
                          </tr>
                        );
                      }

                      const r = item.record;
                      runningIndex += 1;
                      const isZebra = zebraStripes && runningIndex % 2 === 0;
                      const isChecked = compareCodes.includes(r.school_code);
                      const disableNew = !isChecked && compareCodes.length >= 6;
                      const vacant = getVacantCounts(r);
                      const adminActual = r.actual_director + r.actual_deputy;
                      const criteriaAdmin = r.criteria_director + r.criteria_deputy;
                      const diffAdmin = r.diff_director + r.diff_deputy;
                      const realityT = getRealityTeacher(r, includeSecondment);
                      const overall = getOverallBalance(r, includeSecondment);
                      const isMainWithBranches = item.role === 'main' && (item.branchCount ?? 0) > 0;
                      const isCollapsed = collapsedBranchMains.has(r.school_code);

                      return (
                        <tr
                          key={r.school_code}
                          onClick={() => onSelectSchool(r)}
                          className={`cursor-pointer transition-colors hover:bg-[#F3F4F6]/80 ${
                            item.role === 'branch'
                              ? 'bg-[#FEFCE8]/40'
                              : isZebra
                                ? 'bg-[#F9FAFB]'
                                : 'bg-white'
                          }`}
                        >
                          <td
                            className="py-2.5 pl-4 pr-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={disableNew}
                              onChange={() => onToggleCompareCode(r.school_code)}
                              aria-label={`เลือก ${r.school_name} เพื่อเปรียบเทียบ`}
                              className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A] disabled:opacity-40"
                            />
                          </td>
                          <td className="px-2 py-2.5 font-mono-num text-[#6B7280] whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {isMainWithBranches && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleMainBranches(r.school_code);
                                  }}
                                  title={isCollapsed ? 'แสดงโรงเรียนสาขา' : 'ซ่อนโรงเรียนสาขา'}
                                  className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                                >
                                  {isCollapsed ? (
                                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                  )}
                                </button>
                              )}
                              <span>{r.is_flagged ? `*${r.seq_no}` : r.seq_no}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-[#111827]">
                              {item.role === 'branch' && (
                                <span className="mr-1.5 text-[#D97706]" aria-hidden="true">
                                  ↳
                                </span>
                              )}
                              {r.school_name}
                              {isMainWithBranches && (
                                <span className="ml-1.5 text-[11px] font-medium text-[#B45309]">
                                  (+{item.branchCount} สาขา)
                                </span>
                              )}
                            </div>
                            <div className="font-mono-num text-[11px] text-[#6B7280]">
                              {r.school_code} · {r.school_size}
                              {r.special_feature ? ` · ${r.special_feature}` : ''}
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-[#4B5563] whitespace-nowrap">
                            {r.district}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono-num font-medium text-[#111827]">
                            {formatNumber(r.students_count)}
                          </td>
                          <td className="border-r border-[#E5E7EB] px-2.5 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(r.classrooms_count)}
                          </td>

                          {/* ฝ่ายบริหาร */}
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#111827]">
                            {formatNumber(r.actual_director)}
                            {vacant.director > 0 && (
                              <span className="ml-1 text-[11px] text-[#D97706]">
                                (ว่าง{vacant.director})
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#111827]">
                            {formatNumber(r.actual_deputy)}
                            {vacant.deputy > 0 && (
                              <span className="ml-1 text-[11px] text-[#D97706]">
                                (ว่าง{vacant.deputy})
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num font-medium text-[#111827]">
                            {formatNumber(adminActual)}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(criteriaAdmin)}{' '}
                            <span className="text-[11px] text-[#9CA3AF]">
                              ({r.criteria_director}/{r.criteria_deputy})
                            </span>
                          </td>
                          <td
                            className={`border-r border-[#E5E7EB] px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                              diffAdmin
                            )}`}
                          >
                            {formatSigned(diffAdmin)}
                          </td>

                          {/* ครูผู้สอน */}
                          <td className="px-2 py-2.5 text-right font-mono-num font-medium text-[#111827]">
                            {formatNumber(r.actual_teacher)}
                          </td>
                          <td
                            className={`px-2 py-2.5 text-right font-mono-num ${
                              vacant.teacher > 0 ? 'font-semibold text-[#D97706]' : 'text-[#9CA3AF]'
                            }`}
                          >
                            {formatNumber(vacant.teacher)}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(r.j18_paid_teacher)}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(r.criteria_teacher)}
                          </td>
                          <td
                            className={`border-r border-[#E5E7EB] px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                              r.diff_teacher
                            )}`}
                          >
                            {formatSigned(r.diff_teacher)}
                          </td>

                          {/* อัตราเสริม & สภาพรวม */}
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(r.royal_decree_teacher)}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(r.contract_teacher)}
                          </td>
                          <td
                            className={`px-2 py-2.5 text-right font-mono-num font-medium ${getSignedCellClass(
                              r.diff_total
                            )}`}
                          >
                            {formatSigned(r.diff_total)}
                          </td>
                          <td
                            className={`px-2.5 py-2.5 text-right font-mono-num font-semibold ${getSignedCellClass(
                              realityT
                            )}`}
                          >
                            {formatSigned(realityT)}
                          </td>
                          <td
                            className={`py-2.5 pl-2.5 pr-4 text-right font-mono-num font-bold ${getSignedCellClass(
                              overall
                            )}`}
                          >
                            {formatSigned(overall)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr className="border-t-2 border-[#D1D5DB] bg-[#F3F4F6] font-semibold text-[#111827]">
                      <td className="py-3 pl-4 pr-1.5" />
                      <td colSpan={2} className="px-3 py-3 text-sm">
                        รวมทั้งหมด ({formatNumber(totals.schools)} โรงเรียน)
                      </td>
                      <td className="px-2.5 py-3 text-center text-[#6B7280]">—</td>
                      <td className="px-2.5 py-3 text-right font-mono-num">
                        {formatNumber(totals.students)}
                      </td>
                      <td className="border-r border-[#D1D5DB] px-2.5 py-3 text-right font-mono-num">
                        {formatNumber(totals.classrooms)}
                      </td>

                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.actualDir)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.actualDep)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.adminActual)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.criteriaAdmin)}{' '}
                        <span className="text-[11px] font-normal text-[#6B7280]">
                          ({totals.criteriaDir}/{totals.criteriaDep})
                        </span>
                      </td>
                      <td
                        className={`border-r border-[#D1D5DB] px-2.5 py-3 text-right font-mono-num ${getSignedCellClass(
                          totals.diffAdmin
                        )}`}
                      >
                        {formatSigned(totals.diffAdmin)}
                      </td>

                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.actualTea)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num text-[#B45309]">
                        {formatNumber(totals.vacantTea)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.j18PaidTea)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.criteriaTea)}
                      </td>
                      <td
                        className={`border-r border-[#D1D5DB] px-2.5 py-3 text-right font-mono-num ${getSignedCellClass(
                          totals.diffTea
                        )}`}
                      >
                        {formatSigned(totals.diffTea)}
                      </td>

                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.royalDecree)}
                      </td>
                      <td className="px-2 py-3 text-right font-mono-num">
                        {formatNumber(totals.contract)}
                      </td>
                      <td
                        className={`px-2 py-3 text-right font-mono-num ${getSignedCellClass(
                          totals.diffTotal
                        )}`}
                      >
                        {formatSigned(totals.diffTotal)}
                      </td>
                      <td
                        className={`px-2.5 py-3 text-right font-mono-num ${getSignedCellClass(
                          totals.realityTeacher
                        )}`}
                      >
                        {formatSigned(totals.realityTeacher)}
                      </td>
                      <td
                        className={`py-3 pl-2.5 pr-4 text-right font-mono-num font-bold ${getSignedCellClass(
                          totals.overallBalance
                        )}`}
                      >
                        {formatSigned(totals.overallBalance)}
                      </td>
                    </tr>
                  </tfoot>
                </>
              ) : (
                <>
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[13px] text-[#6B7280]">
                      <th className="py-3 pl-6 pr-2 font-medium whitespace-nowrap">เทียบ</th>
                      <th className="px-2 py-3 font-medium whitespace-nowrap">
                        {renderSortButton('seq_no', 'ที่', 'left')}
                      </th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">รหัส</th>
                      <th className="px-3 py-3 font-medium">
                        {renderSortButton('school_name', 'โรงเรียน / พื้นที่', 'left')}
                      </th>
                      <th className="px-3 py-3 font-medium whitespace-nowrap">
                        {renderSortButton('district', 'อำเภอ · ขนาด', 'left')}
                      </th>
                      <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                        {renderSortButton('students_count', 'นร. (ห้อง)')}
                      </th>

                      {columnGroup === 'summary' && (
                        <>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('actual_total', 'คนครอง')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('j18_calc_total', 'จ.18 คำนวณ')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('criteria_total', 'เกณฑ์ ก.ค.ศ.')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('diff_total', 'ขาด/เกิน จ.18')}
                          </th>
                          <th className="px-3 py-3 font-medium whitespace-nowrap">
                            ตำแหน่งที่ขาด/เกิน
                          </th>
                          <th className="px-3 py-3 font-medium whitespace-nowrap">
                            {renderSortButton('vacant_total', 'ว่าง (จ.18)', 'left')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('reality_teacher', 'สภาพจริงครู')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('overall_balance', 'สภาพรวม')}
                          </th>
                          <th className="py-3 pl-3 pr-6 text-right font-medium whitespace-nowrap">
                            {renderSortButton('diff_teacher_pct', 'ร้อยละครู')}
                          </th>
                        </>
                      )}

                      {columnGroup === 'positions' && (
                        <>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            คนครอง (ผอ/รอง/ครู)
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            เกณฑ์ (ผอ/รอง/ครู)
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            ขาด/เกิน (ผอ/รอง/ครู)
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('diff_admin', 'ดุลบริหาร')}
                          </th>
                          <th className="py-3 pl-3 pr-6 text-right font-medium whitespace-nowrap">
                            {renderSortButton('overall_balance', 'สภาพรวม')}
                          </th>
                        </>
                      )}

                      {columnGroup === 'retirement' && (
                        <>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('retire_total', 'เกษียณ (รวม)')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('post_retire_total', 'หลังเกษียณ 1 ต.ค.')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('secondment_net', 'ช่วยราชการ (ไป/มา)')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('royal_decree_teacher', 'พรก.')}
                          </th>
                          <th className="px-3 py-3 text-right font-medium whitespace-nowrap">
                            {renderSortButton('contract_teacher', 'อัตราจ้าง')}
                          </th>
                          <th className="py-3 pl-3 pr-6 text-right font-medium whitespace-nowrap">
                            {renderSortButton('overall_balance', 'สภาพรวม')}
                          </th>
                        </>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F3F4F6]">
                    {visibleRows.map((item) => {
                      if (item.kind === 'branch_total') {
                        const c = item.combined;
                        const deficitText = formatDeficitPositionsText(c);
                        const surplusText = formatSurplusPositionsText(c);
                        const vacantText = formatVacantPositionsText(c);
                        const realityT = getRealityTeacher(c, includeSecondment);
                        const overall = getOverallBalance(c, includeSecondment);
                        return (
                          <tr
                            key={`branch-total-${item.mainSchool.school_code}`}
                            className="border-y border-[#FDE68A] bg-[#FFFBEB] font-medium"
                          >
                            <td className="py-3 pl-6 pr-2 text-xs text-[#92400E]" />
                            <td className="px-2 py-3 font-mono-num text-xs font-semibold text-[#92400E]">
                              รวม
                            </td>
                            <td className="px-3 py-3 text-xs font-semibold text-[#92400E]">
                              แม่+สาขา
                            </td>
                            <td className="px-3 py-3">
                              <div className="font-semibold text-[#92400E]">{c.school_name}</div>
                              <div className="text-[12px] text-[#B45309]">
                                รวมข้อมูลโรงเรียนหลักและ {item.branches.length} สาขา · อ.{c.district}
                              </div>
                            </td>
                            <td className="px-3 py-3 text-[#92400E] whitespace-nowrap">
                              รวม {1 + item.branches.length} แห่ง
                            </td>
                            <td className="px-3 py-3 text-right font-mono-num font-semibold text-[#111827] whitespace-nowrap">
                              {formatNumber(c.students_count)}{' '}
                              <span className="font-normal text-[#6B7280]">({c.classrooms_count})</span>
                            </td>

                            {columnGroup === 'summary' && (
                              <>
                                <td className="px-3 py-3 text-right font-mono-num font-semibold text-[#111827]">
                                  {formatNumber(c.actual_total)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                  {formatNumber(c.j18_calc_total)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                  {formatNumber(c.criteria_total)}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    c.diff_total
                                  )}`}
                                >
                                  {formatSigned(c.diff_total)}
                                </td>
                                <td className="px-3 py-3 text-[13px]">
                                  {!deficitText && !surplusText ? (
                                    <span className="text-[#6B7280]">พอดีทุกตำแหน่ง</span>
                                  ) : (
                                    <div className="space-y-0.5">
                                      {deficitText && (
                                        <div className="font-medium text-[#B91C1C]">{deficitText}</div>
                                      )}
                                      {surplusText && (
                                        <div className="font-medium text-[#0F766E]">{surplusText}</div>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                                  {vacantText ? (
                                    <span className="font-semibold text-[#15803D]">{vacantText}</span>
                                  ) : (
                                    <span className="text-[#9CA3AF]">—</span>
                                  )}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    realityT
                                  )}`}
                                >
                                  {formatSigned(realityT)}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-bold ${getDiffToneClass(
                                    overall
                                  )}`}
                                >
                                  {formatSigned(overall)}
                                </td>
                                <td
                                  className={`py-3 pl-3 pr-6 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    c.diff_teacher
                                  )}`}
                                >
                                  {formatPercent(c.diff_teacher_pct)}
                                </td>
                              </>
                            )}

                            {columnGroup === 'positions' && (
                              <>
                                <td className="px-3 py-3 text-right font-mono-num font-semibold text-[#111827]">
                                  {c.actual_director} / {c.actual_deputy} / {c.actual_teacher}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                  {c.criteria_director} / {c.criteria_deputy} / {c.criteria_teacher}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    c.diff_total
                                  )}`}
                                >
                                  {formatSigned(c.diff_director)} / {formatSigned(c.diff_deputy)} /{' '}
                                  {formatSigned(c.diff_teacher)}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    c.diff_director + c.diff_deputy
                                  )}`}
                                >
                                  {formatSigned(c.diff_director + c.diff_deputy)}
                                </td>
                                <td
                                  className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                                    overall
                                  )}`}
                                >
                                  {formatSigned(overall)}
                                </td>
                              </>
                            )}

                            {columnGroup === 'retirement' && (
                              <>
                                <td className="px-3 py-3 text-right font-mono-num font-semibold text-[#111827]">
                                  {formatNumber(c.retire_total)}
                                </td>
                                <td
                                  className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                    c.post_retire_total
                                  )}`}
                                >
                                  {formatSigned(c.post_retire_total)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                  {c.secondment_out} / {c.secondment_in}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                  {formatNumber(c.royal_decree_teacher)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono-num font-semibold text-[#111827]">
                                  {formatNumber(c.contract_teacher)}
                                </td>
                                <td
                                  className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                                    overall
                                  )}`}
                                >
                                  {formatSigned(overall)}
                                </td>
                              </>
                            )}
                          </tr>
                        );
                      }

                      const r = item.record;
                      runningIndex += 1;
                      const isZebra = zebraStripes && runningIndex % 2 === 0;
                      const isChecked = compareCodes.includes(r.school_code);
                      const disableNew = !isChecked && compareCodes.length >= 6;
                      const realityT = getRealityTeacher(r, includeSecondment);
                      const overall = getOverallBalance(r, includeSecondment);
                      return (
                        <tr
                          key={r.school_code}
                          onClick={() => onSelectSchool(r)}
                          className={`cursor-pointer transition-colors hover:bg-[#F3F4F6]/80 ${
                            item.role === 'branch'
                              ? 'bg-[#FEFCE8]/40'
                              : isZebra
                                ? 'bg-[#F9FAFB]'
                                : 'bg-white'
                          }`}
                        >
                          <td
                            className="py-3 pl-6 pr-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={disableNew}
                              onChange={() => onToggleCompareCode(r.school_code)}
                              aria-label={`เลือก ${r.school_name} เพื่อเปรียบเทียบ`}
                              className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A] disabled:opacity-40"
                            />
                          </td>
                          <td className="px-2 py-3 font-mono-num text-[#6B7280]">
                            {r.is_flagged ? `*${r.seq_no}` : r.seq_no}
                          </td>
                          <td className="px-3 py-3 font-mono-num text-[#4B5563]">
                            {r.school_code}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-[#111827]">
                              {item.role === 'branch' && (
                                <span className="mr-1.5 text-[#D97706]" aria-hidden="true">
                                  ↳
                                </span>
                              )}
                              {r.school_name}
                              {item.role === 'main' && item.branchCount ? (
                                <span className="ml-2 text-xs font-medium text-[#B45309]">
                                  (มี {item.branchCount} สาขา)
                                </span>
                              ) : null}
                            </div>
                            <div className="text-[12px] text-[#6B7280]">
                              ต.{r.subdistrict} · อ.{r.district}
                              {r.special_feature ? ` · ${r.special_feature}` : ''}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[#4B5563] whitespace-nowrap">
                            อ.{r.district} · {r.school_size}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#111827] whitespace-nowrap">
                            {formatNumber(r.students_count)}{' '}
                            <span className="text-[#9CA3AF]">({r.classrooms_count})</span>
                          </td>

                          {columnGroup === 'summary' && (
                            <>
                              <td className="px-3 py-3 text-right font-mono-num text-[#111827]">
                                {formatNumber(r.actual_total)}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                {formatNumber(r.j18_calc_total)}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                {formatNumber(r.criteria_total)}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                  r.diff_total
                                )}`}
                              >
                                {formatSigned(r.diff_total)}
                              </td>
                              <td className="px-3 py-3 text-[13px]">
                                {(() => {
                                  const deficitText = formatDeficitPositionsText(r);
                                  const surplusText = formatSurplusPositionsText(r);
                                  if (!deficitText && !surplusText) {
                                    return <span className="text-[#6B7280]">พอดีทุกตำแหน่ง</span>;
                                  }
                                  return (
                                    <div className="space-y-0.5">
                                      {deficitText && (
                                        <div className="font-medium text-[#B91C1C]">
                                          {deficitText}
                                        </div>
                                      )}
                                      {surplusText && (
                                        <div className="font-medium text-[#0F766E]">
                                          {surplusText}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                                {(() => {
                                  const vacantText = formatVacantPositionsText(r);
                                  return vacantText ? (
                                    <span className="font-medium text-[#15803D]">
                                      {vacantText}
                                    </span>
                                  ) : (
                                    <span className="text-[#9CA3AF]">—</span>
                                  );
                                })()}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                  realityT
                                )}`}
                              >
                                {formatSigned(realityT)}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-bold ${getDiffToneClass(
                                  overall
                                )}`}
                              >
                                {formatSigned(overall)}
                              </td>
                              <td
                                className={`py-3 pl-3 pr-6 text-right font-mono-num ${getDiffToneClass(
                                  r.diff_teacher
                                )}`}
                              >
                                {formatPercent(r.diff_teacher_pct)}
                              </td>
                            </>
                          )}

                          {columnGroup === 'positions' && (
                            <>
                              <td className="px-3 py-3 text-right font-mono-num text-[#111827]">
                                {r.actual_director} / {r.actual_deputy} / {r.actual_teacher}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                {r.criteria_director} / {r.criteria_deputy} / {r.criteria_teacher}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-medium ${getDiffToneClass(
                                  r.diff_total
                                )}`}
                              >
                                {formatSigned(r.diff_director)} / {formatSigned(r.diff_deputy)} /{' '}
                                {formatSigned(r.diff_teacher)}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-semibold ${getDiffToneClass(
                                  r.diff_director + r.diff_deputy
                                )}`}
                              >
                                {formatSigned(r.diff_director + r.diff_deputy)}
                              </td>
                              <td
                                className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                                  overall
                                )}`}
                              >
                                {formatSigned(overall)}
                              </td>
                            </>
                          )}

                          {columnGroup === 'retirement' && (
                            <>
                              <td className="px-3 py-3 text-right font-mono-num text-[#111827]">
                                {formatNumber(r.retire_total)}
                              </td>
                              <td
                                className={`px-3 py-3 text-right font-mono-num font-medium ${getDiffToneClass(
                                  r.post_retire_total
                                )}`}
                              >
                                {formatSigned(r.post_retire_total)}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                {r.secondment_out} / {r.secondment_in}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                                {formatNumber(r.royal_decree_teacher)}
                              </td>
                              <td className="px-3 py-3 text-right font-mono-num text-[#111827]">
                                {formatNumber(r.contract_teacher)}
                              </td>
                              <td
                                className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                                  overall
                                )}`}
                              >
                                {formatSigned(overall)}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>

                  <tfoot>
                    <tr className="border-t-2 border-[#D1D5DB] bg-[#F3F4F6] font-semibold text-[#111827]">
                      <td className="py-3 pl-6 pr-2" />
                      <td colSpan={4} className="px-3 py-3 text-sm">
                        รวมทั้งหมด ({formatNumber(totals.schools)} โรงเรียน)
                      </td>
                      <td className="px-3 py-3 text-right font-mono-num whitespace-nowrap">
                        {formatNumber(totals.students)}{' '}
                        <span className="font-normal text-[#6B7280]">({totals.classrooms})</span>
                      </td>

                      {columnGroup === 'summary' && (
                        <>
                          <td className="px-3 py-3 text-right font-mono-num">
                            {formatNumber(totals.actualTotal)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(totals.j18CalcTotal)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(totals.criteriaTotal)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num ${getDiffToneClass(
                              totals.diffTotal
                            )}`}
                          >
                            {formatSigned(totals.diffTotal)}
                          </td>
                          <td className="px-3 py-3 text-[12px] text-[#6B7280]">
                            ขาด {formatNumber(totals.deficitSchools)} แห่ง
                          </td>
                          <td className="px-3 py-3 text-[12px] text-[#15803D] whitespace-nowrap">
                            ว่าง {formatNumber(totals.vacantTotal)} อัตรา
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num ${getDiffToneClass(
                              totals.realityTeacher
                            )}`}
                          >
                            {formatSigned(totals.realityTeacher)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num font-bold ${getDiffToneClass(
                              totals.overallBalance
                            )}`}
                          >
                            {formatSigned(totals.overallBalance)}
                          </td>
                          <td
                            className={`py-3 pl-3 pr-6 text-right font-mono-num ${getDiffToneClass(
                              totals.diffTea
                            )}`}
                          >
                            {formatPercent(totals.diffTeaPct)}
                          </td>
                        </>
                      )}

                      {columnGroup === 'positions' && (
                        <>
                          <td className="px-3 py-3 text-right font-mono-num">
                            {formatNumber(totals.actualDir)} / {formatNumber(totals.actualDep)} /{' '}
                            {formatNumber(totals.actualTea)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(totals.criteriaDir)} / {formatNumber(totals.criteriaDep)} /{' '}
                            {formatNumber(totals.criteriaTea)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num ${getDiffToneClass(
                              totals.diffTotal
                            )}`}
                          >
                            {formatSigned(totals.diffDir)} / {formatSigned(totals.diffDep)} /{' '}
                            {formatSigned(totals.diffTea)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num ${getDiffToneClass(
                              totals.diffAdmin
                            )}`}
                          >
                            {formatSigned(totals.diffAdmin)}
                          </td>
                          <td
                            className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                              totals.overallBalance
                            )}`}
                          >
                            {formatSigned(totals.overallBalance)}
                          </td>
                        </>
                      )}

                      {columnGroup === 'retirement' && (
                        <>
                          <td className="px-3 py-3 text-right font-mono-num">
                            {formatNumber(totals.retireTotal)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono-num ${getDiffToneClass(
                              totals.postRetireTotal
                            )}`}
                          >
                            {formatSigned(totals.postRetireTotal)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(totals.secondmentOut)} / {formatNumber(totals.secondmentIn)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num text-[#4B5563]">
                            {formatNumber(totals.royalDecree)}
                          </td>
                          <td className="px-3 py-3 text-right font-mono-num">
                            {formatNumber(totals.contract)}
                          </td>
                          <td
                            className={`py-3 pl-3 pr-6 text-right font-mono-num font-bold ${getDiffToneClass(
                              totals.overallBalance
                            )}`}
                          >
                            {formatSigned(totals.overallBalance)}
                          </td>
                        </>
                      )}
                    </tr>
                  </tfoot>
                </>
              )}
            </table>
          </div>

          {/* Mobile Responsive Card-Row List */}
          <div className="divide-y divide-[#F3F4F6] md:hidden">
            {visibleRows.map((item) => {
              if (item.kind === 'branch_total') {
                const c = item.combined;
                const deficitText = formatDeficitPositionsText(c);
                const surplusText = formatSurplusPositionsText(c);
                const vacantText = formatVacantPositionsText(c);
                const realityT = getRealityTeacher(c, includeSecondment);
                const overall = getOverallBalance(c, includeSecondment);
                return (
                  <div
                    key={`mobile-branch-total-${item.mainSchool.school_code}`}
                    className="border-l-4 border-l-[#D97706] bg-[#FFFBEB] px-4 py-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-[#92400E]">
                          {c.school_name}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#B45309]">
                          รวมแม่ + {item.branches.length} สาขา · อ.{c.district}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono-num text-[15px] font-semibold ${getDiffToneClass(
                            overall
                          )}`}
                        >
                          สภาพรวม {formatSigned(overall)}
                        </p>
                        <p className={`text-[12px] ${getDiffToneClass(c.diff_total)}`}>
                          จ.18 {formatSigned(c.diff_total)} ({getDiffLabel(c.diff_total)})
                        </p>
                      </div>
                    </div>
                    {(deficitText || surplusText || vacantText) && (
                      <div className="mt-1.5 flex flex-wrap gap-x-2 text-[13px] font-medium">
                        {deficitText && <span className="text-[#B91C1C]">{deficitText}</span>}
                        {surplusText && <span className="text-[#0F766E]">{surplusText}</span>}
                        {vacantText && <span className="text-[#15803D]">{vacantText}</span>}
                      </div>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#4B5563] tabular-nums">
                      <span>นร. {formatNumber(c.students_count)}</span>
                      <span>คนครอง {formatNumber(c.actual_total)}</span>
                      <span>เกณฑ์ {formatNumber(c.criteria_total)}</span>
                      <span className={`font-medium ${getDiffToneClass(realityT)}`}>
                        สภาพจริงครู {formatSigned(realityT)}
                      </span>
                      {(c.contract_teacher > 0 || c.royal_decree_teacher > 0) && (
                        <span>
                          จ้าง/พรก. {formatNumber(c.contract_teacher + c.royal_decree_teacher)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }

              const r = item.record;
              const deficitText = formatDeficitPositionsText(r);
              const surplusText = formatSurplusPositionsText(r);
              const vacantText = formatVacantPositionsText(r);
              const realityT = getRealityTeacher(r, includeSecondment);
              const overall = getOverallBalance(r, includeSecondment);
              return (
                <button
                  key={r.school_code}
                  type="button"
                  onClick={() => onSelectSchool(r)}
                  className="block w-full px-4 py-4 text-left transition-colors hover:bg-[#F9FAFB]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-[#111827]">
                        {item.role === 'branch' ? `↳ ${r.school_name}` : r.school_name}
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#6B7280]">
                        {r.school_code} · ต.{r.subdistrict} อ.{r.district} · {r.school_size}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`font-mono-num text-[15px] font-semibold ${getDiffToneClass(
                          overall
                        )}`}
                      >
                        สภาพรวม {formatSigned(overall)}
                      </p>
                      <p className={`text-[12px] ${getDiffToneClass(r.diff_total)}`}>
                        จ.18 {formatSigned(r.diff_total)} ({getDiffLabel(r.diff_total)})
                      </p>
                    </div>
                  </div>
                  {(deficitText || surplusText || vacantText) && (
                    <div className="mt-2 flex flex-wrap gap-x-2 text-[13px] font-medium">
                      {deficitText && <span className="text-[#B91C1C]">{deficitText}</span>}
                      {surplusText && <span className="text-[#0F766E]">{surplusText}</span>}
                      {vacantText && <span className="text-[#15803D]">{vacantText}</span>}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#4B5563] tabular-nums">
                    <span>นร. {formatNumber(r.students_count)}</span>
                    <span>คนครอง {formatNumber(r.actual_total)}</span>
                    <span>เกณฑ์ {formatNumber(r.criteria_total)}</span>
                    <span className={`font-medium ${getDiffToneClass(realityT)}`}>
                      สภาพจริงครู {formatSigned(realityT)}
                    </span>
                    {(r.contract_teacher > 0 || r.royal_decree_teacher > 0) && (
                      <span>
                        จ้าง/พรก. {formatNumber(r.contract_teacher + r.royal_decree_teacher)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}

            {/* Mobile Grand Total Card */}
            <div className="border-t-2 border-[#D1D5DB] bg-[#F3F4F6] px-4 py-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-[#111827]">
                  รวมทั้งหมด ({formatNumber(totals.schools)} โรงเรียน)
                </p>
                <p
                  className={`font-mono-num text-sm font-bold ${getDiffToneClass(
                    totals.overallBalance
                  )}`}
                >
                  สภาพรวม {formatSigned(totals.overallBalance)}
                </p>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4B5563] tabular-nums">
                <span>นร. {formatNumber(totals.students)}</span>
                <span>คนครอง {formatNumber(totals.actualTotal)}</span>
                <span>เกณฑ์ {formatNumber(totals.criteriaTotal)}</span>
                <span className={getDiffToneClass(totals.diffTotal)}>
                  ดุล จ.18 {formatSigned(totals.diffTotal)}
                </span>
                <span className={getDiffToneClass(totals.realityTeacher)}>
                  สภาพจริงครู {formatSigned(totals.realityTeacher)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
