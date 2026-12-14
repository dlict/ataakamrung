import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { ReportPeriod, SchoolStaffingRecord } from '../types/staffing';
import { getRelatedBranchGroupCodes } from '../utils/branchGrouping';
import { formatNumber, formatSigned } from '../utils/formatters';
import { exportOverallStaffingExcel } from '../utils/overallExcelExport';
import {
  computeOverallSchool,
  flattenOverallUnitsToDisplayRows,
  getUnitDisplayItem,
  groupOverallSchools,
  type ComputedOverallSchool,
  type OverallSimulationOverride,
} from '../utils/overallStaffingModel';

interface OverallMeetingViewProps {
  records: SchoolStaffingRecord[];
  allPeriodRecords: SchoolStaffingRecord[];
  periods: ReportPeriod[];
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  periodLabel: string;
  buddhistYear?: number;
  districts: string[];
  selectedDistrict: string;
  onSelectDistrict: (district: string) => void;
  onSelectSchool: (school: SchoolStaffingRecord) => void;
}

type StatusFilter =
  | 'all'
  | 'has_branch'
  | 'diff_admin_neg'
  | 'diff_teacher_neg'
  | 'diff_teacher_pos'
  | 'vacant_teacher'
  | 'has_supplement'
  | 'diff_support_neg'
  | 'reality_neg';

type DensityMode = 'compact' | 'normal' | 'wide';

type SortField =
  | 'seqNo'
  | 'schoolName'
  | 'district'
  | 'studentsCount'
  | 'classroomsCount'
  | 'actualDirector'
  | 'actualDeputy'
  | 'adminActual'
  | 'criteriaAdmin'
  | 'diffAdmin'
  | 'actualTeacher'
  | 'vacantTeacher'
  | 'j18PaidTeacher'
  | 'criteriaTeacher'
  | 'diffTeacher'
  | 'royalDecreeTeacher'
  | 'contractTeacher'
  | 'supplementTotal'
  | 'supportCriteria'
  | 'diffSupport'
  | 'realityTotal';

type EditableField = keyof OverallSimulationOverride;

const BASE_STATUS_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'ทุกสถานะ' },
  { value: 'has_branch', label: 'โรงเรียนที่มีสาขา (แม่+สาขา)' },
  { value: 'diff_admin_neg', label: 'ขาดฝ่ายบริหาร (< 0)' },
  { value: 'diff_teacher_neg', label: 'ขาดครูผู้สอน (< 0)' },
  { value: 'diff_teacher_pos', label: 'เกินเกณฑ์ครู (> 0)' },
  { value: 'vacant_teacher', label: 'มีครูว่าง (จ.18)' },
  { value: 'has_supplement', label: 'มี พรก. / อัตราจ้าง' },
  { value: 'reality_neg', label: 'รวมสภาพจริงขาด (< 0)' },
];

function getDiffCellStyle(val: number): string {
  if (val < 0) return 'bg-[#FEE2E2]/85 text-[#B91C1C] font-semibold';
  if (val > 0) return 'bg-[#DCFCE7]/85 text-[#15803D] font-semibold';
  return 'text-[#4B5563]';
}

export function OverallMeetingView({
  records,
  allPeriodRecords,
  periods,
  selectedPeriodId,
  onSelectPeriod,
  periodLabel,
  buddhistYear,
  districts,
  selectedDistrict,
  onSelectDistrict,
  onSelectSchool,
}: OverallMeetingViewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortField, setSortField] = useState<SortField>('seqNo');
  const [sortAsc, setSortAsc] = useState(true);
  const [zebraStripes, setZebraStripes] = useState(true);
  const [density, setDensity] = useState<DensityMode>('normal');
  const [tableZoom, setTableZoom] = useState<number>(100);
  const [fontSizePx, setFontSizePx] = useState<number>(13);
  const [showFilters, setShowFilters] = useState(true);
  const [includeSection73, setIncludeSection73] = useState(false);
  const [applySection73Criteria, setApplySection73Criteria] = useState(false);
  const [quickStepperMode, setQuickStepperMode] = useState(false);
  const [expandedMainCodes, setExpandedMainCodes] = useState<Set<string>>(() => new Set());
  const [simOverrides, setSimOverrides] = useState<Record<string, OverallSimulationOverride>>({});
  const [editingCell, setEditingCell] = useState<{
    schoolCode: string;
    field: EditableField;
    draft: string;
  } | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);

  const statusOptions = useMemo(() => {
    if (!includeSection73) return BASE_STATUS_OPTIONS;
    return [
      ...BASE_STATUS_OPTIONS.slice(0, -1),
      { value: 'diff_support_neg' as const, label: 'ขาดอัตราเสริมเทียบเกณฑ์ 7.3 (< 0)' },
      BASE_STATUS_OPTIONS[BASE_STATUS_OPTIONS.length - 1],
    ];
  }, [includeSection73]);

  // Reset status filter if diff_support_neg was selected and 7.3 was turned off
  useEffect(() => {
    if (!includeSection73 && statusFilter === 'diff_support_neg') {
      setStatusFilter('all');
    }
    if (!includeSection73 && (sortField === 'supportCriteria' || sortField === 'diffSupport')) {
      setSortField('seqNo');
      setSortAsc(true);
    }
  }, [includeSection73, statusFilter, sortField]);

  // Exit fullscreen cleanly on Escape (unless inline input is actively editing)
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingCell) {
          setEditingCell(null);
        } else {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, editingCell]);

  // Clear simulation overrides when period changes
  useEffect(() => {
    setSimOverrides({});
    setEditingCell(null);
  }, [selectedPeriodId]);

  const relatedBranchCodes = useMemo(
    () => getRelatedBranchGroupCodes(allPeriodRecords),
    [allPeriodRecords]
  );

  // 1) คำนวณข้อมูลรายโรงเรียน + รวมโรงเรียนหลักกับโรงเรียนสาขาเข้าด้วยกันก่อนทุกครั้ง
  const groupedUnits = useMemo(() => {
    const computedAll = records.map((r) =>
      computeOverallSchool(r, simOverrides[r.school_code], {
        includeSection73,
        applySection73Criteria,
      })
    );
    return groupOverallSchools(computedAll);
  }, [records, simOverrides, includeSection73, applySection73Criteria]);

  // 2) กรองและเรียงลำดับโดยใช้ค่าที่รวมโรงเรียนหลัก+สาขาแล้ว
  const filteredAndSortedUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesSearch = (x: ComputedOverallSchool) => {
      const fullName = x.schoolName.startsWith('โรงเรียน')
        ? x.schoolName
        : `โรงเรียน${x.schoolName}`;
      const hay =
        `${x.schoolCode} ${x.schoolName} ${fullName} ${x.district} ${x.record.subdistrict}`.toLowerCase();
      return hay.includes(q);
    };

    return groupedUnits
      .filter((unit) => {
        const item = getUnitDisplayItem(unit);
        if (q) {
          const unitMembers =
            unit.kind === 'group' ? [unit.combined, unit.main, ...unit.branches] : [item];
          if (!unitMembers.some(matchesSearch)) return false;
        }
        if (statusFilter === 'has_branch') {
          return unit.kind === 'group' || relatedBranchCodes.has(item.schoolCode);
        }
        if (statusFilter === 'diff_admin_neg') return item.diffAdmin < 0;
        if (statusFilter === 'diff_teacher_neg') return item.diffTeacher < 0;
        if (statusFilter === 'diff_teacher_pos') return item.diffTeacher > 0;
        if (statusFilter === 'vacant_teacher') return item.vacantTeacher > 0;
        if (statusFilter === 'has_supplement') return item.supplementTotal > 0;
        if (statusFilter === 'diff_support_neg') return item.diffSupport < 0;
        if (statusFilter === 'reality_neg') return item.realityTotal < 0;
        return true;
      })
      .sort((ua, ub) => {
        const a = getUnitDisplayItem(ua);
        const b = getUnitDisplayItem(ub);
        let cmp = 0;
        if (sortField === 'schoolName') {
          cmp = a.schoolName.localeCompare(b.schoolName, 'th');
        } else if (sortField === 'district') {
          cmp = a.district.localeCompare(b.district, 'th');
        } else {
          cmp = a[sortField] - b[sortField];
        }
        if (cmp === 0) return a.seqNo - b.seqNo;
        return sortAsc ? cmp : -cmp;
      });
  }, [groupedUnits, search, statusFilter, relatedBranchCodes, sortField, sortAsc]);

  // 3) แปลงเป็นแถวสำหรับแสดงผล (คงปุ่ม + ขยายดูสาขาไว้เสมอในทุกการเรียง/กรอง)
  const {
    rows: displayRows,
    mainGroupCount,
    mainCodesWithBranches,
    flatSchools: computedSchools,
  } = useMemo(
    () => flattenOverallUnitsToDisplayRows(filteredAndSortedUnits, expandedMainCodes),
    [filteredAndSortedUnits, expandedMainCodes]
  );

  const allBranchesExpanded =
    mainCodesWithBranches.length > 0 &&
    mainCodesWithBranches.every((code) => expandedMainCodes.has(code));

  const grandTotals = useMemo(() => {
    return computedSchools.reduce(
      (acc, x) => {
        acc.students += x.studentsCount;
        acc.rooms += x.classroomsCount;
        acc.dir += x.actualDirector;
        acc.dep += x.actualDeputy;
        acc.admin += x.adminActual;
        acc.critDir += x.criteriaDirector;
        acc.critDep += x.criteriaDeputy;
        acc.critAdmin += x.criteriaAdmin;
        acc.diffAdmin += x.diffAdmin;
        acc.tea += x.actualTeacher;
        acc.vacTea += x.vacantTeacher;
        acc.paidTea += x.j18PaidTeacher;
        acc.critTea += x.criteriaTeacher;
        acc.diffTea += x.diffTeacher;
        acc.royal += x.royalDecreeTeacher;
        acc.contract += x.contractTeacher;
        acc.supp += x.supplementTotal;
        acc.supCrit += x.supportCriteria;
        acc.diffSup += x.diffSupport;
        acc.reality += x.realityTotal;
        return acc;
      },
      {
        students: 0,
        rooms: 0,
        dir: 0,
        dep: 0,
        admin: 0,
        critDir: 0,
        critDep: 0,
        critAdmin: 0,
        diffAdmin: 0,
        tea: 0,
        vacTea: 0,
        paidTea: 0,
        critTea: 0,
        diffTea: 0,
        royal: 0,
        contract: 0,
        supp: 0,
        supCrit: 0,
        diffSup: 0,
        reality: 0,
      }
    );
  }, [computedSchools]);

  const modifiedCount = Object.keys(simOverrides).length;

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      const isText = field === 'schoolName' || field === 'district' || field === 'seqNo';
      const isDiff =
        field === 'diffAdmin' ||
        field === 'diffTeacher' ||
        field === 'diffSupport' ||
        field === 'realityTotal';
      setSortAsc(isText || isDiff);
    }
  }

  function toggleMainExpand(schoolCode: string) {
    setExpandedMainCodes((prev) => {
      const next = new Set(prev);
      if (next.has(schoolCode)) {
        next.delete(schoolCode);
      } else {
        next.add(schoolCode);
      }
      return next;
    });
  }

  function toggleAllBranches() {
    if (allBranchesExpanded) {
      setExpandedMainCodes(new Set());
    } else {
      setExpandedMainCodes(new Set(mainCodesWithBranches));
    }
  }

  function updateSimField(schoolCode: string, field: EditableField, value: number) {
    const safeVal = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    setSimOverrides((prev) => ({
      ...prev,
      [schoolCode]: {
        ...prev[schoolCode],
        [field]: safeVal,
      },
    }));
  }

  function commitInlineEdit() {
    if (!editingCell) return;
    const parsed = Number(editingCell.draft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      updateSimField(editingCell.schoolCode, editingCell.field, parsed);
    }
    setEditingCell(null);
  }

  async function handleExportExcel() {
    if (computedSchools.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      const statusLabel =
        statusOptions.find((s) => s.value === statusFilter)?.label ?? 'ทุกสถานะ';
      await exportOverallStaffingExcel(displayRows, computedSchools, {
        periodLabel,
        buddhistYear,
        districtFilter: selectedDistrict,
        statusLabel: statusFilter === 'all' ? undefined : statusLabel,
        zebraStripes,
        includeSection73,
        applySection73Criteria,
        totalSchoolsCount: computedSchools.length,
      });
    } finally {
      setExportingExcel(false);
    }
  }

  const cellPad =
    density === 'compact'
      ? 'px-1.5 py-1.5'
      : density === 'wide'
        ? 'px-3.5 py-3'
        : 'px-2.5 py-2.5';

  const headerPad =
    density === 'compact'
      ? 'px-1.5 py-2'
      : density === 'wide'
        ? 'px-3.5 py-3'
        : 'px-2.5 py-2.5';

  function renderSortHeader(
    field: SortField,
    label: ReactNode,
    align: 'left' | 'right' | 'center' = 'center'
  ) {
    const isActive = sortField === field;
    const alignClass =
      align === 'right'
        ? 'justify-end text-right'
        : align === 'left'
          ? 'justify-start text-left'
          : 'justify-center text-center';
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className={`inline-flex w-full items-center gap-1 leading-tight font-medium transition-colors ${alignClass} ${
          isActive ? 'text-[#1E3A8A]' : 'text-[#374151] hover:text-[#111827]'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          sortAsc ? (
            <ArrowUp className="h-3 w-3 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
          ) : (
            <ArrowDown className="h-3 w-3 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
          )
        ) : (
          <ArrowDownUp className="h-3 w-3 shrink-0 opacity-40" aria-hidden="true" />
        )}
      </button>
    );
  }

  function renderEditableNumericCell(
    item: ComputedOverallSchool,
    field: EditableField,
    value: number,
    options?: {
      editable?: boolean;
      extraText?: string;
      textClass?: string;
      bold?: boolean;
    }
  ) {
    const editable = options?.editable !== false;
    const isEditing =
      editable &&
      editingCell?.schoolCode === item.schoolCode &&
      editingCell?.field === field;

    if (isEditing) {
      return (
        <input
          type="number"
          min={0}
          autoFocus
          value={editingCell.draft}
          onChange={(e) =>
            setEditingCell((prev) => (prev ? { ...prev, draft: e.target.value } : null))
          }
          onBlur={commitInlineEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitInlineEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setEditingCell(null);
            }
          }}
          className="w-14 rounded border border-[#1E3A8A] bg-white px-1 py-0.5 text-center font-mono-num text-[#111827] focus:outline-none"
        />
      );
    }

    if (!editable) {
      return (
        <span className={`font-mono-num ${options?.bold ? 'font-semibold' : ''} ${options?.textClass ?? 'text-[#111827]'}`}>
          {formatNumber(value)}
          {options?.extraText ? (
            <span className="ml-1 text-[11px] font-medium text-[#D97706]">{options.extraText}</span>
          ) : null}
        </span>
      );
    }

    return (
      <div className="inline-flex items-center justify-center gap-1">
        {quickStepperMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              updateSimField(item.schoolCode, field, Math.max(0, value - 1));
            }}
            aria-label="ลด 1"
            className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
          >
            <Minus className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditingCell({
              schoolCode: item.schoolCode,
              field,
              draft: String(value),
            });
          }}
          title="คลิกเพื่อแก้ไขตัวเลขจำลอง"
          className={`rounded px-1.5 py-0.5 font-mono-num transition-colors hover:bg-[#E0E7FF]/70 ${
            options?.bold ? 'font-semibold' : ''
          } ${options?.textClass ?? 'text-[#111827]'}`}
        >
          {formatNumber(value)}
          {options?.extraText ? (
            <span className="ml-1 text-[11px] font-medium text-[#D97706]">{options.extraText}</span>
          ) : null}
        </button>
        {quickStepperMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              updateSimField(item.schoolCode, field, value + 1);
            }}
            aria-label="เพิ่ม 1"
            className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
          >
            <Plus className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  let runningZebra = 0;

  return (
    <section
      className={
        isFullscreen
          ? 'fixed inset-0 z-40 flex flex-col bg-white'
          : 'rounded-lg border border-[#E5E7EB] bg-white'
      }
    >
      {/* Top Title & Action Header */}
      <div className="space-y-3 border-b border-[#E5E7EB] px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[#111827]">
              ตารางสรุปอัตรากำลังภาพรวม {buddhistYear ? `ปี พ.ศ. ${buddhistYear}` : periodLabel}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280]">
              แสดง {formatNumber(filteredAndSortedUnits.length)} แห่งหลัก (รวม {formatNumber(computedSchools.length)} โรงเรียนพร้อมสาขา) ·{' '}
              {includeSection73
                ? 'รวมสภาพจริง = ขาด/เกิน ครู + (รวมอัตราเสริม − เกณฑ์ข้อ 7.3)'
                : 'รวมสภาพจริง = ขาด/เกิน ครู + พรก. + อัตราจ้าง (ไม่นำข้อ 7.3 มาคำนวณ)'}{' '}
              · คลิกที่ตัวเลขเพื่อแก้ไขจำลอง หรือคลิกชื่อโรงเรียนเพื่อดูรายละเอียด
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm font-medium text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827] whitespace-nowrap"
            >
              <span>{showFilters ? 'ย่อแถบเครื่องมือ' : 'ขยายแถบเครื่องมือ'}</span>
            </button>

            {mainGroupCount > 0 && (
              <button
                type="button"
                onClick={toggleAllBranches}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs sm:text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
              >
                {allBranchesExpanded ? (
                  <Minus className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                )}
                <span>
                  {allBranchesExpanded
                    ? `ยุบสาขาทั้งหมด (${mainGroupCount} หลัก)`
                    : `ขยายดูสาขา (${mainGroupCount} หลัก)`}
                </span>
              </button>
            )}

            {modifiedCount > 0 && (
              <button
                type="button"
                onClick={() => setSimOverrides({})}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-3 text-xs sm:text-sm font-medium text-[#92400E] transition-colors hover:bg-[#FEF3C7] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>รีเซ็ตค่าจำลอง ({modifiedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={computedSchools.length === 0 || exportingExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#111827] px-3.5 text-xs sm:text-sm font-medium text-white transition-colors hover:bg-[#1F2937] disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{exportingExcel ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                isFullscreen
                  ? 'bg-[#111827] text-white hover:bg-[#1F2937]'
                  : 'border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  <span>ออกจากเต็มจอ (Esc)</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
                  <span>เปิดเต็มจอ</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filters & Table Appearance Bar */}
        {showFilters && (
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาโรงเรียน / รหัส..."
                    className="h-9 w-48 rounded-md border border-[#D1D5DB] bg-white pl-8 pr-2.5 text-xs sm:text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>

                {periods.length > 0 && (
                  <select
                    aria-label="เลือกงวดข้อมูล"
                    value={selectedPeriodId}
                    onChange={(e) => onSelectPeriod(e.target.value)}
                    className="h-9 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.month_label} {p.buddhist_year}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="กรองตามอำเภอ"
                  value={selectedDistrict}
                  onChange={(e) => onSelectDistrict(e.target.value)}
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="all">ทุกอำเภอ</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      อ.{d}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามสถานะ"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                >
                  {statusOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {sortField !== 'seqNo' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSortField('seqNo');
                      setSortAsc(true);
                    }}
                    className="inline-flex h-9 items-center rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 text-xs font-medium text-[#4B5563] hover:text-[#111827]"
                  >
                    คืนค่าลำดับเดิม
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] text-[#4B5563]">
                <button
                  type="button"
                  onClick={() => setQuickStepperMode((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 font-medium transition-colors whitespace-nowrap ${
                    quickStepperMode
                      ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>โหมด +/-</span>
                </button>

                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 select-none">
                  <input
                    type="checkbox"
                    checked={zebraStripes}
                    onChange={(e) => setZebraStripes(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                  />
                  <span>สีแถวสลับ</span>
                </label>

                {/* Font Size Control */}
                <div className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5">
                  <span className="px-1 text-xs text-[#6B7280]">ตัวหนังสือ:</span>
                  <button
                    type="button"
                    onClick={() => setFontSizePx((s) => Math.max(10, s - 1))}
                    disabled={fontSizePx <= 10}
                    title="ลดขนาดตัวหนังสือ"
                    className="inline-flex h-6 items-center justify-center rounded border border-[#D1D5DB] bg-white px-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    ก-
                  </button>
                  <span className="min-w-[34px] text-center font-mono-num text-xs font-semibold text-[#111827]">
                    {fontSizePx}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFontSizePx((s) => Math.min(22, s + 1))}
                    disabled={fontSizePx >= 22}
                    title="ขยายขนาดตัวหนังสือ"
                    className="inline-flex h-6 items-center justify-center rounded border border-[#D1D5DB] bg-white px-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    ก+
                  </button>
                </div>

                {/* Table Scale / Zoom Control */}
                <div className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5">
                  <span className="px-1 text-xs text-[#6B7280]">ย่อ/ขยายตาราง:</span>
                  <button
                    type="button"
                    onClick={() => setTableZoom((z) => Math.max(65, z - 5))}
                    disabled={tableZoom <= 65}
                    title="ย่อตาราง"
                    aria-label="ย่อตาราง"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableZoom(100)}
                    title="รีเซ็ตขนาดตาราง 100%"
                    className="min-w-[42px] text-center font-mono-num text-xs font-semibold text-[#111827] hover:text-[#1E3A8A]"
                  >
                    {tableZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableZoom((z) => Math.min(135, z + 5))}
                    disabled={tableZoom >= 135}
                    title="ขยายตาราง"
                    aria-label="ขยายตาราง"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                {/* Density / Column Width */}
                <div className="hidden sm:inline-flex h-9 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-0.5">
                  <span className="px-1.5 text-xs text-[#6B7280]">ระยะช่อง:</span>
                  {(
                    [
                      { id: 'compact', label: 'แคบ' },
                      { id: 'normal', label: 'พอดี' },
                      { id: 'wide', label: 'กว้าง' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDensity(d.id)}
                      className={`rounded px-2 py-1 text-xs font-medium transition-colors ${
                        density === d.id
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 7.3 Opt-in Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F4F6] pt-2.5 text-xs sm:text-[13px]">
              <div className="flex flex-wrap items-center gap-3">
                <label
                  className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors select-none whitespace-nowrap ${
                    includeSection73
                      ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={includeSection73}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setIncludeSection73(next);
                      setApplySection73Criteria(next);
                    }}
                    className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                  />
                  <span>นำเกณฑ์ข้อ 7.3 (1/2/3 อัตรา) มารวมคิดในอัตราเสริม</span>
                </label>

                {includeSection73 && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#374151] select-none">
                    <input
                      type="checkbox"
                      checked={applySection73Criteria}
                      onChange={(e) => setApplySection73Criteria(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                    />
                    <span>ใช้เกณฑ์อัตโนมัติ (1/2/3 อัตราตามขนาด)</span>
                  </label>
                )}
              </div>

              <span className="text-xs text-[#6B7280]">
                {includeSection73
                  ? applySection73Criteria
                    ? 'นำเกณฑ์ข้อ 7.3 (1/2/3 อัตรา) เทียบกับรวมอัตราเสริม (พรก.+จ้าง) แล้ว'
                    : 'แสดงช่องเกณฑ์ข้อ 7.3 ในอัตราเสริมแบบกำหนดเอง (ค่าเริ่มต้น 0)'
                  : 'ไม่ใช้เกณฑ์ข้อ 7.3 — รวมสภาพจริงคำนวณจาก ขาด/เกิน ครู + พรก. + อัตราจ้าง'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {computedSchools.length === 0 ? (
        <div className="p-12 text-center">
          <p className="text-base font-medium text-[#111827]">ไม่พบรายชื่อโรงเรียนที่ตรงกับเงื่อนไข</p>
          <p className="mt-1 text-sm text-[#6B7280]">
            ลองปรับคำค้นหาหรือตัวกรองอำเภอ/สถานะเพื่อดูข้อมูล
          </p>
        </div>
      ) : (
        <>
          {/* Desktop / Wide Table */}
          <div
            className={
              isFullscreen
                ? 'hidden md:block flex-1 overflow-auto'
                : 'hidden md:block max-h-[74vh] overflow-auto'
            }
          >
            <table
              className="w-full border-collapse text-left"
              style={{ fontSize: `${fontSizePx}px`, zoom: tableZoom / 100 }}
            >
              <thead
                className="sticky top-0 z-20 bg-white shadow-[0_1px_0_0_#D1D5DB]"
                style={{ fontSize: `${Math.max(11, fontSizePx - 1)}px` }}
              >
                {/* Tier 1: Section Group Headers */}
                <tr className="border-b border-[#D1D5DB] font-semibold text-[#1E3A8A]">
                  <th
                    colSpan={5}
                    className="border-r border-[#D1D5DB] bg-[#EBF3FA] px-3 py-2 text-center"
                  >
                    ข้อมูลพื้นฐานสถานศึกษา
                  </th>
                  <th
                    colSpan={5}
                    className="border-r border-[#D1D5DB] bg-[#E8F0FE] px-3 py-2 text-center"
                  >
                    ฝ่ายบริหารสถานศึกษา
                  </th>
                  <th
                    colSpan={5}
                    className="border-r border-[#D1D5DB] bg-[#EBF3FA] px-3 py-2 text-center"
                  >
                    ครูผู้สอน
                  </th>
                  <th
                    colSpan={includeSection73 ? 5 : 3}
                    className="border-r border-[#D1D5DB] bg-[#E8F0FE] px-3 py-2 text-center"
                  >
                    {includeSection73 ? 'อัตราเสริม (พรก. / จ้าง + เกณฑ์ 7.3)' : 'อัตราเสริม (พรก. / จ้าง)'}
                  </th>
                  <th className="bg-[#E2E8F0] px-3 py-2 text-center text-[#111827]">
                    สภาพจริง
                  </th>
                </tr>

                {/* Tier 2: Column Headers */}
                <tr className="border-b border-[#D1D5DB] bg-[#F8FAFC] text-[#374151]">
                  <th className={`${headerPad} w-14 whitespace-nowrap`}>
                    {renderSortHeader('seqNo', 'ที่', 'center')}
                  </th>
                  <th className={`${headerPad} min-w-[230px] whitespace-nowrap`}>
                    {renderSortHeader('schoolName', 'โรงเรียน / รหัส', 'left')}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader('district', 'อำเภอ', 'center')}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'studentsCount',
                      <span className="block text-center">
                        จำนวน
                        <br />
                        นักเรียน
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} border-r border-[#E5E7EB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'classroomsCount',
                      <span className="block text-center">
                        ห้อง
                        <br />
                        ว23
                      </span>,
                      'center'
                    )}
                  </th>

                  {/* ฝ่ายบริหาร */}
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualDirector',
                      <span className="block text-center">
                        ผอ.
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualDeputy',
                      <span className="block text-center">
                        รอง ผอ.
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'adminActual',
                      <span className="block text-center">
                        รวม
                        <br />
                        บริหาร
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'criteriaAdmin',
                      <span className="block text-center">
                        เกณฑ์บริหาร
                        <br />
                        (ผอ./รอง)
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} border-r border-[#E5E7EB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'diffAdmin',
                      <span className="block text-center">
                        ขาด/เกิน
                        <br />
                        บริหาร
                      </span>,
                      'center'
                    )}
                  </th>

                  {/* ครูผู้สอน */}
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualTeacher',
                      <span className="block text-center">
                        ครู
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'vacantTeacher',
                      <span className="block text-center">
                        ครู
                        <br />
                        (ว่าง)
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'j18PaidTeacher',
                      <span className="block text-center">
                        รวม
                        <br />
                        ถือจ่าย
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader(
                      'criteriaTeacher',
                      <span className="block text-center">
                        เกณฑ์ครู
                        <br />
                        ว23
                      </span>,
                      'center'
                    )}
                  </th>
                  <th className={`${headerPad} border-r border-[#E5E7EB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'diffTeacher',
                      <span className="block text-center">
                        ขาด/เกิน
                        <br />
                        ครู
                      </span>,
                      'center'
                    )}
                  </th>

                  {/* อัตราเสริม (พรก./จ้าง + เกณฑ์ 7.3 เมื่อเปิดใช้) */}
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader('royalDecreeTeacher', 'พรก.', 'center')}
                  </th>
                  <th className={`${headerPad} whitespace-nowrap`}>
                    {renderSortHeader('contractTeacher', 'อัตราจ้าง', 'center')}
                  </th>
                  <th
                    className={`${headerPad} ${
                      includeSection73 ? '' : 'border-r border-[#E5E7EB]'
                    } whitespace-nowrap`}
                  >
                    {renderSortHeader(
                      'supplementTotal',
                      <span className="block text-center">
                        รวม
                        <br />
                        อัตราเสริม
                      </span>,
                      'center'
                    )}
                  </th>

                  {includeSection73 && (
                    <>
                      <th className={`${headerPad} whitespace-nowrap`}>
                        {renderSortHeader(
                          'supportCriteria',
                          <span className="block text-center">
                            เกณฑ์
                            <br />
                            ข้อ 7.3
                          </span>,
                          'center'
                        )}
                      </th>
                      <th className={`${headerPad} border-r border-[#E5E7EB] whitespace-nowrap`}>
                        {renderSortHeader(
                          'diffSupport',
                          <span className="block text-center">
                            ขาด/เกิน
                            <br />
                            อัตราเสริม
                          </span>,
                          'center'
                        )}
                      </th>
                    </>
                  )}

                  {/* สภาพจริง */}
                  <th className={`${headerPad} bg-[#F1F5F9] whitespace-nowrap`}>
                    {renderSortHeader(
                      'realityTotal',
                      <span className="block text-center">
                        รวมสภาพจริง
                        <br />
                        {includeSection73 ? '(ครู+เสริม-เกณฑ์7.3)' : '(ครู+พรก.+จ้าง)'}
                      </span>,
                      'center'
                    )}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#E5E7EB]">
                {displayRows.map((rowItem) => {
                  const isGroupSummary = rowItem.kind === 'group_summary';
                  const isMainOnly = rowItem.kind === 'main_only';
                  const isBranch = rowItem.kind === 'branch';

                  const data = isGroupSummary ? rowItem.combined : rowItem.item;
                  const canEditRow = !isGroupSummary;

                  if (isGroupSummary || rowItem.kind === 'standalone') {
                    runningZebra += 1;
                  }
                  const isZebra =
                    zebraStripes &&
                    !isMainOnly &&
                    !isBranch &&
                    runningZebra % 2 === 0;

                  const rowBgClass =
                    isMainOnly || isBranch
                      ? 'bg-[#FEF9C3]/75 hover:bg-[#FEF08A]/65'
                      : isZebra
                        ? 'bg-[#F1F5F9]/60 hover:bg-[#E2E8F0]/55'
                        : 'bg-white hover:bg-[#F8FAFC]';

                  const subFontSize = `${Math.max(10, fontSizePx - 2)}px`;

                  return (
                    <tr key={rowItem.key} className={`transition-colors ${rowBgClass}`}>
                      {/* Col 1: ที่ */}
                      <td className={`${cellPad} text-center font-mono-num text-[#6B7280] whitespace-nowrap`}>
                        <div className="inline-flex items-center justify-center gap-1.5">
                          {isGroupSummary ? (
                            <>
                              <span>{data.isFlagged ? `*${data.seqNo}` : data.seqNo}</span>
                              <button
                                type="button"
                                onClick={() => toggleMainExpand(rowItem.main.schoolCode)}
                                aria-label={rowItem.expanded ? 'ยุบสาขา' : 'ขยายดูสาขา'}
                                className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#93C5FD] bg-white text-[#1E40AF] hover:bg-[#EFF6FF]"
                              >
                                {rowItem.expanded ? (
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                )}
                              </button>
                            </>
                          ) : isMainOnly ? (
                            <span className="text-base text-[#D97706]" aria-hidden="true">
                              •
                            </span>
                          ) : isBranch ? (
                            <span className="text-sm text-[#B45309]" aria-hidden="true">
                              ↳
                            </span>
                          ) : (
                            <span>{data.isFlagged ? `*${data.seqNo}` : data.seqNo}</span>
                          )}
                        </div>
                      </td>

                      {/* Col 2: โรงเรียน / รหัส */}
                      <td className={cellPad}>
                        <button
                          type="button"
                          onClick={() => onSelectSchool(data.record)}
                          className="text-left group"
                        >
                          <div className="font-medium text-[#111827] group-hover:text-[#1E3A8A] group-hover:underline">
                            {isMainOnly
                              ? `เฉพาะโรงเรียนหลัก: ${data.schoolName}`
                              : isBranch
                                ? `สาขา: ${data.schoolName}`
                                : data.schoolName}
                          </div>
                          <div
                            className="mt-0.5 font-mono-num text-[#6B7280]"
                            style={{ fontSize: subFontSize }}
                          >
                            {isGroupSummary ? (
                              <>
                                {data.schoolCode} ·{' '}
                                <span className="font-medium text-[#0284C7]">
                                  รวม {rowItem.branches.length} สาขา
                                </span>{' '}
                                · นร.รวม {formatNumber(data.studentsCount)} คน (แยกคิด ว23)
                              </>
                            ) : (
                              <>
                                {data.schoolCode} · {data.sizeBracketLabel}
                                {data.isModified ? (
                                  <span className="ml-1.5 font-semibold text-[#B45309]">
                                    (ปรับจำลอง)
                                  </span>
                                ) : null}
                              </>
                            )}
                          </div>
                        </button>
                      </td>

                      {/* Col 3: อำเภอ */}
                      <td className={`${cellPad} text-center text-[#4B5563] whitespace-nowrap`}>
                        {data.district}
                      </td>

                      {/* Col 4: จำนวนนักเรียน */}
                      <td className={`${cellPad} text-center font-mono-num font-medium text-[#111827]`}>
                        {formatNumber(data.studentsCount)}
                      </td>

                      {/* Col 5: ห้อง ว23 */}
                      <td
                        className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num text-[#4B5563]`}
                      >
                        {formatNumber(data.classroomsCount)}
                      </td>

                      {/* Col 6: ผอ. (ครอง) */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'actual_director', data.actualDirector, {
                          editable: canEditRow,
                          extraText:
                            data.vacantDirector > 0 ? `(+ว่าง${data.vacantDirector})` : undefined,
                        })}
                      </td>

                      {/* Col 7: รอง ผอ. (ครอง) */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'actual_deputy', data.actualDeputy, {
                          editable: canEditRow,
                          extraText:
                            data.vacantDeputy > 0 ? `(+ว่าง${data.vacantDeputy})` : undefined,
                        })}
                      </td>

                      {/* Col 8: รวมบริหาร */}
                      <td className={`${cellPad} text-center font-mono-num font-semibold text-[#111827]`}>
                        {formatNumber(data.adminActual)}
                      </td>

                      {/* Col 9: เกณฑ์บริหาร (ผอ./รอง) */}
                      <td className={`${cellPad} text-center font-mono-num text-[#4B5563] whitespace-nowrap`}>
                        {formatNumber(data.criteriaAdmin)}{' '}
                        <span className="text-[#6B7280]" style={{ fontSize: subFontSize }}>
                          ({data.criteriaDirector}/{data.criteriaDeputy})
                        </span>
                      </td>

                      {/* Col 10: ขาด/เกิน บริหาร */}
                      <td
                        className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num ${getDiffCellStyle(
                          data.diffAdmin
                        )}`}
                      >
                        {formatSigned(data.diffAdmin)}
                      </td>

                      {/* Col 11: ครู (ครอง) */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'actual_teacher', data.actualTeacher, {
                          editable: canEditRow,
                          bold: true,
                        })}
                      </td>

                      {/* Col 12: ครู (ว่าง) */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'vacant_teacher', data.vacantTeacher, {
                          editable: canEditRow,
                          bold: data.vacantTeacher > 0,
                          textClass:
                            data.vacantTeacher > 0 ? 'text-[#D97706]' : 'text-[#9CA3AF]',
                        })}
                      </td>

                      {/* Col 13: รวมถือจ่าย */}
                      <td className={`${cellPad} text-center font-mono-num text-[#374151]`}>
                        {formatNumber(data.j18PaidTeacher)}
                      </td>

                      {/* Col 14: เกณฑ์ครู ว23 */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'criteria_teacher', data.criteriaTeacher, {
                          editable: canEditRow,
                          textClass: 'text-[#374151]',
                        })}
                      </td>

                      {/* Col 15: ขาด/เกิน ครู */}
                      <td
                        className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num ${getDiffCellStyle(
                          data.diffTeacher
                        )}`}
                      >
                        {formatSigned(data.diffTeacher)}
                      </td>

                      {/* Col 16-20: พรก. / อัตราจ้าง / รวมอัตราเสริม (+ เกณฑ์ 7.3 และ ขาด/เกินอัตราเสริม) */}
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'royal_decree_teacher', data.royalDecreeTeacher, {
                          editable: canEditRow,
                          textClass: data.royalDecreeTeacher > 0 ? 'text-[#111827]' : 'text-[#9CA3AF]',
                        })}
                      </td>
                      <td className={`${cellPad} text-center`}>
                        {renderEditableNumericCell(data, 'contract_teacher', data.contractTeacher, {
                          editable: canEditRow,
                          textClass: data.contractTeacher > 0 ? 'text-[#111827]' : 'text-[#9CA3AF]',
                        })}
                      </td>
                      <td
                        className={`${cellPad} ${
                          includeSection73 ? '' : 'border-r border-[#E5E7EB]'
                        } text-center font-mono-num font-semibold ${
                          data.supplementTotal > 0 ? 'text-[#0F766E]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {formatNumber(data.supplementTotal)}
                      </td>

                      {includeSection73 && (
                        <>
                          <td className={`${cellPad} text-center`}>
                            {renderEditableNumericCell(data, 'support_criteria', data.supportCriteria, {
                              editable: canEditRow,
                              textClass: 'text-[#374151]',
                            })}
                          </td>
                          <td
                            className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num ${getDiffCellStyle(
                              data.diffSupport
                            )}`}
                          >
                            {formatSigned(data.diffSupport)}
                          </td>
                        </>
                      )}

                      {/* รวมสภาพจริง */}
                      <td
                        className={`${cellPad} text-center font-mono-num ${getDiffCellStyle(
                          data.realityTotal
                        )}`}
                      >
                        {formatSigned(data.realityTotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot className="sticky bottom-0 z-20 bg-[#F3F4F6] shadow-[0_-2px_0_0_#111827]">
                <tr className="font-semibold text-[#111827]">
                  <td colSpan={2} className="px-3 py-3">
                    รวมทั้งหมด ({formatNumber(computedSchools.length)} โรงเรียน)
                  </td>
                  <td className="px-2.5 py-3 text-center text-[#6B7280]">—</td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.students)}
                  </td>
                  <td className="border-r border-[#D1D5DB] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.rooms)}
                  </td>

                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.dir)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.dep)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.admin)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num whitespace-nowrap">
                    {formatNumber(grandTotals.critAdmin)}{' '}
                    <span className="font-normal text-[#4B5563]">
                      ({grandTotals.critDir}/{grandTotals.critDep})
                    </span>
                  </td>
                  <td
                    className={`border-r border-[#D1D5DB] px-2.5 py-3 text-center font-mono-num ${getDiffCellStyle(
                      grandTotals.diffAdmin
                    )}`}
                  >
                    {formatSigned(grandTotals.diffAdmin)}
                  </td>

                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.tea)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num text-[#D97706]">
                    {formatNumber(grandTotals.vacTea)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.paidTea)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.critTea)}
                  </td>
                  <td
                    className={`border-r border-[#D1D5DB] px-2.5 py-3 text-center font-mono-num ${getDiffCellStyle(
                      grandTotals.diffTea
                    )}`}
                  >
                    {formatSigned(grandTotals.diffTea)}
                  </td>

                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.royal)}
                  </td>
                  <td className="px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.contract)}
                  </td>
                  <td
                    className={`${
                      includeSection73 ? '' : 'border-r border-[#D1D5DB]'
                    } px-2.5 py-3 text-center font-mono-num text-[#0F766E]`}
                  >
                    {formatNumber(grandTotals.supp)}
                  </td>

                  {includeSection73 && (
                    <>
                      <td className="px-2.5 py-3 text-center font-mono-num">
                        {formatNumber(grandTotals.supCrit)}
                      </td>
                      <td
                        className={`border-r border-[#D1D5DB] px-2.5 py-3 text-center font-mono-num ${getDiffCellStyle(
                          grandTotals.diffSup
                        )}`}
                      >
                        {formatSigned(grandTotals.diffSup)}
                      </td>
                    </>
                  )}

                  <td
                    className={`px-2.5 py-3 text-center font-mono-num font-bold ${getDiffCellStyle(
                      grandTotals.reality
                    )}`}
                  >
                    {formatSigned(grandTotals.reality)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile Card List */}
          <div
            className="divide-y divide-[#F3F4F6] md:hidden overflow-y-auto flex-1"
            style={{ fontSize: `${fontSizePx}px` }}
          >
            {displayRows.map((rowItem) => {
              const isGroupSummary = rowItem.kind === 'group_summary';
              const data = isGroupSummary ? rowItem.combined : rowItem.item;
              return (
                <div
                  key={`m-${rowItem.key}`}
                  className={`px-4 py-3.5 ${
                    rowItem.kind === 'main_only' || rowItem.kind === 'branch'
                      ? 'bg-[#FEF9C3]/65'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSchool(data.record)}
                      className="min-w-0 text-left"
                    >
                      <p className="truncate text-sm font-semibold text-[#111827]">
                        {rowItem.kind === 'main_only'
                          ? `• เฉพาะโรงเรียนหลัก: ${data.schoolName}`
                          : rowItem.kind === 'branch'
                            ? `↳ สาขา: ${data.schoolName}`
                            : data.schoolName}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7280]">
                        {data.schoolCode} · อ.{data.district} · นร. {formatNumber(data.studentsCount)} ·{' '}
                        {formatNumber(data.classroomsCount)} ห้อง
                      </p>
                    </button>
                    <div className="shrink-0 text-right">
                      <p
                        className={`rounded px-1.5 py-0.5 font-mono-num text-sm ${getDiffCellStyle(
                          data.realityTotal
                        )}`}
                      >
                        {formatSigned(data.realityTotal)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B7280]">สภาพจริง</p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5563] tabular-nums">
                    <span>
                      บริหาร {data.adminActual}/{data.criteriaAdmin} ({formatSigned(data.diffAdmin)})
                    </span>
                    <span>
                      ครู {data.actualTeacher}/{data.criteriaTeacher} ({formatSigned(data.diffTeacher)})
                    </span>
                    <span>
                      พรก.{data.royalDecreeTeacher} + จ้าง{data.contractTeacher}
                    </span>
                    {includeSection73 && (
                      <span>
                        เกณฑ์ 7.3 {data.supportCriteria} ({formatSigned(data.diffSupport)})
                      </span>
                    )}
                    {isGroupSummary && (
                      <button
                        type="button"
                        onClick={() => toggleMainExpand(rowItem.main.schoolCode)}
                        className="font-medium text-[#1E3A8A] underline"
                      >
                        {rowItem.expanded ? 'ยุบสาขา' : `ดู ${rowItem.branches.length} สาขา`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="border-t-2 border-[#111827] bg-[#F3F4F6] px-4 py-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-[#111827]">
                <span>รวมทั้งหมด ({formatNumber(computedSchools.length)} โรงเรียน)</span>
                <span className={`rounded px-1.5 py-0.5 font-mono-num ${getDiffCellStyle(grandTotals.reality)}`}>
                  รวมสภาพจริง {formatSigned(grandTotals.reality)}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[#4B5563] tabular-nums">
                <span>นร. {formatNumber(grandTotals.students)}</span>
                <span>บริหาร {formatSigned(grandTotals.diffAdmin)}</span>
                <span>ครู {formatSigned(grandTotals.diffTea)}</span>
                <span>
                  พรก.{formatNumber(grandTotals.royal)} + จ้าง{formatNumber(grandTotals.contract)}
                </span>
                {includeSection73 && (
                  <span>
                    เกณฑ์ 7.3: {formatNumber(grandTotals.supCrit)} ({formatSigned(grandTotals.diffSup)})
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
