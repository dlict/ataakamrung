import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowDownUp,
  ArrowRight,
  ArrowRightLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Columns3,
  Edit3,
  Eye,
  FileSpreadsheet,
  Hash,
  History,
  ListOrdered,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CriteriaStatusFilter,
  OverallMeetingRoundDetail,
  ReportPeriod,
  SchoolStaffingRecord,
  SupabaseStatus,
} from '../types/staffing';
import { parseJsonResponse, staffFetch } from '../utils/api';
import { getRelatedBranchGroupCodes } from '../utils/branchGrouping';
import {
  CRITERIA_FILTER_OPTIONS,
  isCriteriaStatusFilter,
  matchesCriteriaFilterValues,
} from '../utils/criteriaFilter';
import { formatNumber, formatSigned } from '../utils/formatters';
import { exportOverallStaffingExcel } from '../utils/overallExcelExport';
import {
  buildTransferAdjustmentsMap,
  computeOverallSchool,
  EXTERNAL_DISTRICT_CODE,
  flattenOverallUnitsToDisplayRows,
  getUnitDisplayItem,
  groupOverallSchools,
  TRANSFER_POSITION_LABELS,
  type ComputedOverallSchool,
  type OverallSimulationOverride,
  type PositionTransfer,
  type TransferPositionType,
} from '../utils/overallStaffingModel';
import type { SchoolPositionItem } from '../utils/positionNumbersModel';
import { ActivityLogDrawer } from './ActivityLogDrawer';
import { MeetingRoundsModal } from './MeetingRoundsModal';
import {
  PositionTransferModal,
  type InboundRegisterPositionsPayload,
  type PendingTransferEditContext,
} from './PositionTransferModal';
import { SpecialAreaModal } from './SpecialAreaModal';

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
  selectedCriteriaFilter: CriteriaStatusFilter;
  onSelectCriteriaFilter: (filter: CriteriaStatusFilter) => void;
  onSelectSchool: (school: SchoolStaffingRecord) => void;
  positionNumbers?: SchoolPositionItem[];
  transfers: PositionTransfer[];
  onTransfersChange: (next: PositionTransfer[]) => void;
  onSimOverridesChange?: (next: Record<string, OverallSimulationOverride>) => void;
  onSchoolNotesChange?: (next: Record<string, string>) => void;
  onRegisterInboundPositions?: (payload: InboundRegisterPositionsPayload) => void;
  onPersistTransfers?: (nextTransfers: PositionTransfer[]) => Promise<{ ok: boolean; error?: string }>;
  onMovePositionsOnTransfer?: (transfer: PositionTransfer) => Promise<string[]> | string[];
  onRevertPositionsOnTransfer?: (transfer: PositionTransfer) => void;
  onClearPositionsOnTransfers?: (transfersToClear: PositionTransfer[]) => void;
  onOpenPositionRegistry?: () => void;
  onViewDestinationSchool?: (schoolCode: string) => void;
  supabaseStatus?: SupabaseStatus | null;
  onOpenSetup?: () => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
  compareCodes?: string[];
  onToggleCompareCode?: (code: string) => void;
  onGoToCompare?: () => void;
}

type ExtraMeetingStatusFilter =
  | 'has_branch'
  | 'diff_admin_neg'
  | 'vacant_teacher'
  | 'has_supplement'
  | 'diff_support_neg'
  | 'reality_neg';

type StatusFilter = CriteriaStatusFilter | ExtraMeetingStatusFilter;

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
  | 'diffTeacherPct'
  | 'royalDecreeTeacher'
  | 'contractTeacher'
  | 'supplementTotal'
  | 'supportCriteria'
  | 'diffSupport'
  | 'realityTotal'
  | 'realityTeacherPct'
  | 'specialArea'
  | 'note';

type SortDirection = 'asc' | 'desc';

interface SortRule {
  field: SortField;
  dir: SortDirection;
}

const DEFAULT_SORT_RULES: SortRule[] = [{ field: 'seqNo', dir: 'asc' }];

const SORT_FIELD_OPTIONS: ReadonlyArray<{
  field: SortField;
  label: string;
  isText?: boolean;
  section73Only?: boolean;
}> = [
  { field: 'seqNo', label: 'ที่ (ลำดับโรงเรียน)' },
  { field: 'schoolName', label: 'ชื่อโรงเรียน (ตัวอักษร)', isText: true },
  { field: 'district', label: 'อำเภอ (ตัวอักษร)', isText: true },
  { field: 'studentsCount', label: 'จำนวนนักเรียน' },
  { field: 'classroomsCount', label: 'ห้อง ว23' },
  { field: 'actualDirector', label: 'ผอ. (ครอง)' },
  { field: 'actualDeputy', label: 'รอง ผอ. (ครอง)' },
  { field: 'adminActual', label: 'รวมบริหาร' },
  { field: 'criteriaAdmin', label: 'เกณฑ์บริหาร (ผอ./รอง)' },
  { field: 'diffAdmin', label: 'ขาด/เกิน บริหาร' },
  { field: 'actualTeacher', label: 'ครู (ครอง) — ครูผู้สอน' },
  { field: 'vacantTeacher', label: 'ครู (ว่าง)' },
  { field: 'j18PaidTeacher', label: 'รวมถือจ่าย (ครู)' },
  { field: 'criteriaTeacher', label: 'เกณฑ์ครู ว23' },
  { field: 'diffTeacher', label: 'ขาด/เกิน ครู' },
  { field: 'diffTeacherPct', label: '% ขาด/เกินครู (จ.18)' },
  { field: 'royalDecreeTeacher', label: 'พรก.' },
  { field: 'contractTeacher', label: 'อัตราจ้าง' },
  { field: 'supplementTotal', label: 'รวมอัตราเสริม' },
  { field: 'supportCriteria', label: 'เกณฑ์ข้อ 7.3', section73Only: true },
  { field: 'diffSupport', label: 'ขาด/เกิน อัตราเสริม', section73Only: true },
  { field: 'realityTotal', label: 'รวมสภาพจริง' },
  { field: 'realityTeacherPct', label: '% สภาพจริงสุทธิ (เทียบ ว23)' },
  { field: 'specialArea', label: 'พื้นที่พิเศษ', isText: true },
  { field: 'note', label: 'หมายเหตุ / บันทึก', isText: true },
];

function isTextSortField(field: SortField): boolean {
  return (
    field === 'schoolName' ||
    field === 'district' ||
    field === 'specialArea' ||
    field === 'note'
  );
}

function getSortFieldLabel(field: SortField): string {
  return SORT_FIELD_OPTIONS.find((o) => o.field === field)?.label ?? field;
}

function getSortDirectionLabel(field: SortField, dir: SortDirection): string {
  if (field === 'specialArea' || field === 'note') {
    return dir === 'desc' ? 'มีข้อมูลอยู่บนสุด (ก → ฮ)' : 'ไม่มีข้อมูลอยู่บนสุด';
  }
  if (isTextSortField(field)) {
    return dir === 'asc' ? 'ก → ฮ (ตัวอักษร)' : 'ฮ → ก (ย้อนกลับ)';
  }
  return dir === 'asc' ? 'น้อย → มาก' : 'มาก → น้อย';
}

function formatSortRulesSummary(rules: readonly SortRule[]): string {
  return rules
    .map(
      (r, idx) =>
        `${idx + 1}) ${getSortFieldLabel(r.field)} (${getSortDirectionLabel(r.field, r.dir)})`
    )
    .join(' → ');
}

type EditableField = keyof OverallSimulationOverride;

const EXTRA_MEETING_STATUS_OPTIONS: ReadonlyArray<{
  value: ExtraMeetingStatusFilter;
  label: string;
}> = [
  { value: 'has_branch', label: 'โรงเรียนที่มีสาขา (แม่+สาขา)' },
  { value: 'diff_admin_neg', label: 'ขาดฝ่ายบริหาร (< 0)' },
  { value: 'vacant_teacher', label: 'มีครูว่าง (จ.18)' },
  { value: 'has_supplement', label: 'มี พรก. / อัตราจ้าง' },
  { value: 'reality_neg', label: 'รวมสภาพจริงขาด (< 0)' },
];

type BorderThickness = 0 | 1 | 2 | 3;

const DEFAULT_COL_WIDTHS: Record<string, number> = {
  seq: 66,
  school: 270,
  district: 112,
  students: 82,
  rooms: 68,
  dir: 74,
  dep: 84,
  admin: 74,
  critAdmin: 102,
  diffAdmin: 84,
  tea: 74,
  vacTea: 74,
  paidTea: 78,
  critTea: 80,
  diffTea: 84,
  pctJ18: 98,
  royal: 68,
  contract: 78,
  supp: 82,
  crit73: 80,
  diffSup: 90,
  reality: 124,
  pctReality: 108,
  specialArea: 220,
  note: 230,
};

const EDITABLE_FIELD_LABELS: Record<EditableField, string> = {
  actual_director: 'ผอ. (ครอง)',
  actual_deputy: 'รอง ผอ. (ครอง)',
  actual_teacher: 'ครู (ครอง)',
  vacant_teacher: 'ครู (ว่าง)',
  criteria_teacher: 'เกณฑ์ครู ว23',
  royal_decree_teacher: 'พรก.',
  contract_teacher: 'อัตราจ้าง',
  support_criteria: 'เกณฑ์ข้อ 7.3',
};

const FIELD_TO_TRANSFER_TYPE: Record<EditableField, TransferPositionType | null> = {
  actual_director: 'actual_director',
  actual_deputy: 'actual_deputy',
  actual_teacher: 'actual_teacher',
  vacant_teacher: 'vacant_teacher',
  royal_decree_teacher: 'royal_decree_teacher',
  contract_teacher: 'contract_teacher',
  criteria_teacher: null,
  support_criteria: null,
};

const AUTO_PROMPT_TRANSFER_KEY = 'mhs_auto_prompt_transfer_v1';

const BORDER_OPTIONS: ReadonlyArray<{ value: BorderThickness; label: string }> = [
  { value: 0, label: 'ไม่มี' },
  { value: 1, label: 'บาง' },
  { value: 2, label: 'กลาง' },
  { value: 3, label: 'หนา' },
];

type ZebraColorKey = 'slate' | 'blue' | 'emerald' | 'amber' | 'orange' | 'rose' | 'violet';

const ZEBRA_COLOR_OPTIONS: ReadonlyArray<{
  key: ZebraColorKey;
  label: string;
  swatchClass: string;
  rowClass: string;
}> = [
  {
    key: 'slate',
    label: 'เทาฟ้า',
    swatchClass: 'bg-[#CBD5E1]',
    rowClass: 'bg-[#F1F5F9]/85 hover:bg-[#E2E8F0]/75',
  },
  {
    key: 'blue',
    label: 'ฟ้าอ่อน',
    swatchClass: 'bg-[#93C5FD]',
    rowClass: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]/80',
  },
  {
    key: 'emerald',
    label: 'เขียวอ่อน',
    swatchClass: 'bg-[#6EE7B7]',
    rowClass: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/80',
  },
  {
    key: 'amber',
    label: 'เหลืองครีม',
    swatchClass: 'bg-[#FCD34D]',
    rowClass: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]/80',
  },
  {
    key: 'orange',
    label: 'ส้มพีช',
    swatchClass: 'bg-[#FDBA74]',
    rowClass: 'bg-[#FFF7ED] hover:bg-[#FFEDD5]/80',
  },
  {
    key: 'rose',
    label: 'ชมพูอ่อน',
    swatchClass: 'bg-[#FDA4AF]',
    rowClass: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80',
  },
  {
    key: 'violet',
    label: 'ม่วงอ่อน',
    swatchClass: 'bg-[#C4B5FD]',
    rowClass: 'bg-[#F5F3FF] hover:bg-[#EDE9FE]/80',
  },
];

function isValidZebraColor(value: unknown): value is ZebraColorKey {
  return ZEBRA_COLOR_OPTIONS.some((c) => c.key === value);
}

function getDiffCellStyle(val: number): string {
  if (val < 0) return 'bg-[#FEE2E2]/85 text-[#B91C1C] font-semibold';
  if (val > 0) return 'bg-[#DCFCE7]/85 text-[#15803D] font-semibold';
  return 'text-[#4B5563]';
}

function getVacantCellStyle(val: number): string {
  if (val >= 2) return 'bg-[#FDE68A] text-[#78350F] font-bold';
  if (val > 0) return 'bg-[#FEF3C7] text-[#92400E] font-bold';
  return 'text-[#9CA3AF]';
}

function getPctCellStyle(val: number): string {
  if (val <= -20) return 'bg-[#FEE2E2] text-[#991B1B] font-bold';
  if (val < 0) return 'bg-[#FEF2F2] text-[#B91C1C] font-semibold';
  if (val > 0) return 'bg-[#ECFDF5] text-[#065F46] font-semibold';
  return 'text-[#6B7280] font-medium';
}

function formatPctSigned(val: number): string {
  const normalized = Object.is(val, -0) || Math.abs(val) < 0.05 ? 0 : val;
  if (normalized > 0) return `+${normalized.toFixed(1)}%`;
  if (normalized < 0) return `${normalized.toFixed(1)}%`;
  return '0.0%';
}

function getFooterDiffCellStyle(val: number): string {
  if (val < 0) return 'bg-[#FCA5A5] text-[#991B1B] font-bold';
  if (val > 0) return 'bg-[#86EFAC] text-[#14532D] font-bold';
  return 'bg-[#BFDBFE] text-[#1E3A8A] font-semibold';
}

function getTableGridBorderClass(thickness: BorderThickness): string {
  if (thickness === 0) return '';
  if (thickness === 2) {
    return '[&_th]:border-2 [&_th]:border-[#94A3B8] [&_td]:border-2 [&_td]:border-[#94A3B8]';
  }
  if (thickness === 3) {
    return '[&_th]:border-[3px] [&_th]:border-[#64748B] [&_td]:border-[3px] [&_td]:border-[#64748B]';
  }
  return '[&_th]:border [&_th]:border-[#CBD5E1] [&_td]:border [&_td]:border-[#CBD5E1]';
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
  selectedCriteriaFilter,
  onSelectCriteriaFilter,
  onSelectSchool,
  positionNumbers = [],
  transfers,
  onTransfersChange,
  onSimOverridesChange,
  onSchoolNotesChange,
  onRegisterInboundPositions,
  onPersistTransfers,
  onMovePositionsOnTransfer,
  onRevertPositionsOnTransfer,
  onClearPositionsOnTransfers,
  onOpenPositionRegistry,
  onViewDestinationSchool,
  supabaseStatus = null,
  onOpenSetup,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
  compareCodes = [],
  onToggleCompareCode,
  onGoToCompare,
}: OverallMeetingViewProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewDataMode, setViewDataMode] = useState<'meeting' | 'raw'>('meeting');
  const [showTransferSummaryBanner, setShowTransferSummaryBanner] = useState(true);
  const [search, setSearch] = useState('');
  const [extraStatusFilter, setExtraStatusFilter] =
    useState<ExtraMeetingStatusFilter | null>(null);
  const [sortRules, setSortRules] = useState<SortRule[]>(DEFAULT_SORT_RULES);
  const [showSortBuilder, setShowSortBuilder] = useState(false);
  const [zebraStripes, setZebraStripes] = useState(true);
  const [zebraColor, setZebraColor] = useState<ZebraColorKey>('slate');
  const [density, setDensity] = useState<DensityMode>('normal');
  const [tableZoom, setTableZoom] = useState<number>(100);
  const [fontSizePx, setFontSizePx] = useState<number>(13);
  const [borderThickness, setBorderThickness] = useState<BorderThickness>(1);
  const [colWidths, setColWidths] = useState<Record<string, number>>({});
  const [showFilters, setShowFilters] = useState(true);
  const [includeSection73, setIncludeSection73] = useState(false);
  const [applySection73Criteria, setApplySection73Criteria] = useState(false);
  const [quickStepperMode, setQuickStepperMode] = useState(false);
  const [expandedMainCodes, setExpandedMainCodes] = useState<Set<string>>(() => new Set());
  const [simOverrides, setSimOverrides] = useState<Record<string, OverallSimulationOverride>>({});
  const simOverridesRef = useRef<Record<string, OverallSimulationOverride>>({});
  const [schoolNotes, setSchoolNotes] = useState<Record<string, string>>({});
  const schoolNotesRef = useRef<Record<string, string>>({});
  const [specialAreas, setSpecialAreas] = useState<Record<string, string[]>>({});
  const [showSpecialAreaCol, setShowSpecialAreaCol] = useState(false);
  const [showPctJ18Col, setShowPctJ18Col] = useState(false);
  const [showPctRealityCol, setShowPctRealityCol] = useState(false);
  const [showPctMenu, setShowPctMenu] = useState(false);
  const pctMenuRef = useRef<HTMLDivElement | null>(null);
  const [specialAreaModalTarget, setSpecialAreaModalTarget] = useState<{
    schoolCode: string;
    schoolName: string;
  } | null>(null);
  const [isRoundsOpen, setIsRoundsOpen] = useState(false);
  const [roundsCount, setRoundsCount] = useState<number>(0);
  const [activeRoundPreview, setActiveRoundPreview] = useState<OverallMeetingRoundDetail | null>(null);
  const [editingCell, setEditingCell] = useState<{
    schoolCode: string;
    field: EditableField;
    draft: string;
  } | null>(null);
  const [editingNoteCell, setEditingNoteCell] = useState<{
    schoolCode: string;
    schoolName: string;
    draft: string;
  } | null>(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferPreselectCode, setTransferPreselectCode] = useState<string | null>(null);
  const [pendingTransferEdit, setPendingTransferEdit] = useState<
    (PendingTransferEditContext & { field: EditableField }) | null
  >(null);
  const [autoPromptTransfer, setAutoPromptTransfer] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(AUTO_PROMPT_TRANSFER_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [supabaseStateReady, setSupabaseStateReady] = useState(true);

  const hydratedPeriodRef = useRef<string | null>(null);
  const hasStateEditsRef = useRef(false);

  useEffect(() => {
    if (!showPctMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (pctMenuRef.current && !pctMenuRef.current.contains(e.target as Node)) {
        setShowPctMenu(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showPctMenu]);

  useEffect(() => {
    setExtraStatusFilter(null);
  }, [selectedCriteriaFilter]);

  const statusFilter: StatusFilter = extraStatusFilter ?? selectedCriteriaFilter;

  function handleStatusSelectChange(val: StatusFilter) {
    if (isCriteriaStatusFilter(val)) {
      setExtraStatusFilter(null);
      onSelectCriteriaFilter(val);
    } else {
      setExtraStatusFilter(val);
      if (selectedCriteriaFilter !== 'all') {
        onSelectCriteriaFilter('all');
      }
    }
  }

  function handleQuickCriteriaClick(target: CriteriaStatusFilter) {
    setExtraStatusFilter(null);
    if (target === 'all') {
      onSelectCriteriaFilter('all');
    } else {
      onSelectCriteriaFilter(selectedCriteriaFilter === target ? 'all' : target);
    }
  }

  const availableSortFields = useMemo(
    () => SORT_FIELD_OPTIONS.filter((o) => includeSection73 || !o.section73Only),
    [includeSection73]
  );

  const extraStatusOptions = useMemo(() => {
    if (!includeSection73) return EXTRA_MEETING_STATUS_OPTIONS;
    return [
      ...EXTRA_MEETING_STATUS_OPTIONS.slice(0, -1),
      {
        value: 'diff_support_neg' as const,
        label: 'ขาดอัตราเสริมเทียบเกณฑ์ 7.3 (< 0)',
      },
      EXTRA_MEETING_STATUS_OPTIONS[EXTRA_MEETING_STATUS_OPTIONS.length - 1],
    ];
  }, [includeSection73]);

  // Reset status filter or section-7.3 sort rules if 7.3 was turned off
  useEffect(() => {
    if (!includeSection73 && extraStatusFilter === 'diff_support_neg') {
      setExtraStatusFilter(null);
    }
    if (!includeSection73) {
      setSortRules((prev) => {
        const filtered = prev.filter(
          (r) => r.field !== 'supportCriteria' && r.field !== 'diffSupport'
        );
        if (filtered.length === prev.length) return prev;
        return filtered.length > 0 ? filtered : DEFAULT_SORT_RULES;
      });
    }
  }, [includeSection73, extraStatusFilter]);

  // Exit fullscreen cleanly on Escape (unless inline input is actively editing)
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingCell) {
          setEditingCell(null);
        } else if (editingNoteCell) {
          setEditingNoteCell(null);
        } else {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, editingCell, editingNoteCell]);

  // Load persisted simulation overrides and UI settings from Supabase when period changes
  useEffect(() => {
    if (!selectedPeriodId) return;
    let cancelled = false;
    hydratedPeriodRef.current = null;
    hasStateEditsRef.current = false;
    setActiveRoundPreview(null);
    setEditingCell(null);
    setEditingNoteCell(null);
    simOverridesRef.current = {};
    setSimOverrides({});
    schoolNotesRef.current = {};
    setSchoolNotes({});
    setSpecialAreas({});
    setShowSpecialAreaCol(false);
    setShowPctJ18Col(false);
    setShowPctRealityCol(false);

    async function loadOverallState() {
      try {
        const res = await fetch(`/api/overall-state/${encodeURIComponent(selectedPeriodId)}`);
        if (!res.ok) {
          if (!cancelled) {
            hydratedPeriodRef.current = selectedPeriodId;
          }
          return;
        }
        const data = await parseJsonResponse<{
          ready?: boolean;
          sim_overrides?: Record<string, OverallSimulationOverride>;
          ui_settings?: {
            fontSizePx?: number;
            tableZoom?: number;
            borderThickness?: number;
            density?: DensityMode;
            zebraStripes?: boolean;
            zebraColor?: string;
            sortRules?: Array<{ field?: string; dir?: string }>;
            includeSection73?: boolean;
            applySection73Criteria?: boolean;
            colWidths?: Record<string, number>;
            transfers?: PositionTransfer[];
            schoolNotes?: Record<string, string>;
            specialAreas?: Record<string, string[]>;
            showSpecialAreaCol?: boolean;
            showPctJ18Col?: boolean;
            showPctRealityCol?: boolean;
          };
        }>(res);
        if (cancelled) return;

        const isReady = data.ready !== false;
        setSupabaseStateReady(isReady);

        if (isReady && !hasStateEditsRef.current) {
          if (data.sim_overrides && typeof data.sim_overrides === 'object') {
            simOverridesRef.current = data.sim_overrides;
            setSimOverrides(data.sim_overrides);
            onSimOverridesChange?.(data.sim_overrides);
          } else {
            simOverridesRef.current = {};
            onSimOverridesChange?.({});
          }
          const ui = data.ui_settings;
          if (ui && typeof ui === 'object') {
            if (typeof ui.fontSizePx === 'number') {
              setFontSizePx(Math.max(10, Math.min(24, Math.round(ui.fontSizePx))));
            }
            if (typeof ui.tableZoom === 'number') {
              setTableZoom(Math.max(50, Math.min(160, Math.round(ui.tableZoom))));
            }
            if (
              ui.borderThickness === 0 ||
              ui.borderThickness === 1 ||
              ui.borderThickness === 2 ||
              ui.borderThickness === 3
            ) {
              setBorderThickness(ui.borderThickness);
            }
            if (ui.density === 'compact' || ui.density === 'normal' || ui.density === 'wide') {
              setDensity(ui.density);
            }
            if (typeof ui.zebraStripes === 'boolean') {
              setZebraStripes(ui.zebraStripes);
            }
            if (isValidZebraColor(ui.zebraColor)) {
              setZebraColor(ui.zebraColor);
            }
            if (Array.isArray(ui.sortRules) && ui.sortRules.length > 0) {
              const validFields = new Set(SORT_FIELD_OPTIONS.map((o) => o.field));
              const loadedRules: SortRule[] = [];
              for (const item of ui.sortRules) {
                if (
                  item &&
                  typeof item.field === 'string' &&
                  validFields.has(item.field as SortField) &&
                  !loadedRules.some((r) => r.field === item.field)
                ) {
                  loadedRules.push({
                    field: item.field as SortField,
                    dir: item.dir === 'desc' ? 'desc' : 'asc',
                  });
                }
              }
              if (loadedRules.length > 0) {
                setSortRules(loadedRules);
              }
            }
            if (typeof ui.includeSection73 === 'boolean') {
              setIncludeSection73(ui.includeSection73);
            }
            if (typeof ui.applySection73Criteria === 'boolean') {
              setApplySection73Criteria(ui.applySection73Criteria);
            }
            if (ui.colWidths && typeof ui.colWidths === 'object' && !Array.isArray(ui.colWidths)) {
              setColWidths(ui.colWidths);
            }
            if (Array.isArray(ui.transfers)) {
              onTransfersChange(ui.transfers);
            } else {
              onTransfersChange([]);
            }
            if (ui.schoolNotes && typeof ui.schoolNotes === 'object' && !Array.isArray(ui.schoolNotes)) {
              schoolNotesRef.current = ui.schoolNotes;
              setSchoolNotes(ui.schoolNotes);
              onSchoolNotesChange?.(ui.schoolNotes);
            } else {
              schoolNotesRef.current = {};
              onSchoolNotesChange?.({});
            }
            if (
              ui.specialAreas &&
              typeof ui.specialAreas === 'object' &&
              !Array.isArray(ui.specialAreas)
            ) {
              setSpecialAreas(ui.specialAreas);
            }
            if (typeof ui.showSpecialAreaCol === 'boolean') {
              setShowSpecialAreaCol(ui.showSpecialAreaCol);
            }
            if (typeof ui.showPctJ18Col === 'boolean') {
              setShowPctJ18Col(ui.showPctJ18Col);
            }
            if (typeof ui.showPctRealityCol === 'boolean') {
              setShowPctRealityCol(ui.showPctRealityCol);
            }
          }
        }
        hydratedPeriodRef.current = selectedPeriodId;
      } catch {
        if (!cancelled) {
          hydratedPeriodRef.current = selectedPeriodId;
        }
      }
    }

    async function loadRoundsCount() {
      try {
        const res = await fetch(`/api/overall-rounds/${encodeURIComponent(selectedPeriodId)}`);
        if (!res.ok || cancelled) return;
        const data = await parseJsonResponse<{ rounds?: unknown[] }>(res);
        if (!cancelled) {
          setRoundsCount(Array.isArray(data.rounds) ? data.rounds.length : 0);
        }
      } catch {
        // Non-fatal
      }
    }

    loadOverallState();
    loadRoundsCount();
    return () => {
      cancelled = true;
    };
  }, [selectedPeriodId, supabaseStatus?.overallStateReady]);

  const isRoundPreview = Boolean(activeRoundPreview);

  // Auto-save simulation overrides and UI settings to Supabase (debounced)
  useEffect(() => {
    if (
      !isStaffAuthenticated ||
      !selectedPeriodId ||
      !supabaseStateReady ||
      hydratedPeriodRef.current !== selectedPeriodId ||
      !hasStateEditsRef.current ||
      isRoundPreview
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      staffFetch(`/api/overall-state/${encodeURIComponent(selectedPeriodId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sim_overrides: simOverrides,
          ui_settings: {
            fontSizePx,
            tableZoom,
            borderThickness,
            density,
            zebraStripes,
            zebraColor,
            sortRules,
            includeSection73,
            applySection73Criteria,
            colWidths,
            transfers,
            schoolNotes,
            specialAreas,
            showSpecialAreaCol,
            showPctJ18Col,
            showPctRealityCol,
          },
        }),
      }).catch(() => {
        // Ignore transient network errors
      });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    isStaffAuthenticated,
    selectedPeriodId,
    supabaseStateReady,
    isRoundPreview,
    simOverrides,
    fontSizePx,
    tableZoom,
    borderThickness,
    density,
    zebraStripes,
    zebraColor,
    sortRules,
    includeSection73,
    applySection73Criteria,
    colWidths,
    transfers,
    schoolNotes,
    specialAreas,
    showSpecialAreaCol,
    showPctJ18Col,
    showPctRealityCol,
  ]);

  const recordLog = useCallback(
    (payload: {
      action_type: string;
      summary: string;
      school_code?: string;
      school_name?: string;
      details?: Record<string, unknown>;
    }) => {
      if (!isStaffAuthenticated) return;
      staffFetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_id: selectedPeriodId || null,
          target_scope: 'overall_meeting',
          ...payload,
        }),
      }).catch(() => {
        // Non-blocking audit log write
      });
    },
    [selectedPeriodId, isStaffAuthenticated]
  );

  const effectiveSimOverrides = activeRoundPreview ? activeRoundPreview.sim_overrides : simOverrides;
  const effectiveTransfers = activeRoundPreview ? activeRoundPreview.transfers : transfers;
  const effectiveSpecialAreas = activeRoundPreview
    ? activeRoundPreview.special_areas
    : specialAreas;
  const effectiveSchoolNotes = useMemo(() => {
    const roundNotes = activeRoundPreview?.ui_settings?.schoolNotes;
    if (
      activeRoundPreview &&
      roundNotes &&
      typeof roundNotes === 'object' &&
      !Array.isArray(roundNotes)
    ) {
      return roundNotes as Record<string, string>;
    }
    return schoolNotes;
  }, [activeRoundPreview, schoolNotes]);
  const effectiveIncludeSection73 =
    activeRoundPreview && typeof activeRoundPreview.ui_settings?.includeSection73 === 'boolean'
      ? activeRoundPreview.ui_settings.includeSection73
      : includeSection73;
  const effectiveApplySection73Criteria =
    activeRoundPreview &&
    typeof activeRoundPreview.ui_settings?.applySection73Criteria === 'boolean'
      ? activeRoundPreview.ui_settings.applySection73Criteria
      : applySection73Criteria;

  const relatedBranchCodes = useMemo(
    () => getRelatedBranchGroupCodes(allPeriodRecords),
    [allPeriodRecords]
  );

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(effectiveTransfers),
    [effectiveTransfers]
  );

  const isRawView = viewDataMode === 'raw';

  const allPeriodComputedSchools = useMemo(
    () =>
      allPeriodRecords.map((r) =>
        computeOverallSchool(
          r,
          effectiveSimOverrides[r.school_code],
          {
            includeSection73: effectiveIncludeSection73,
            applySection73Criteria: effectiveApplySection73Criteria,
          },
          transferAdjMap.get(r.school_code)
        )
      ),
    [
      allPeriodRecords,
      effectiveSimOverrides,
      effectiveIncludeSection73,
      effectiveApplySection73Criteria,
      transferAdjMap,
    ]
  );

  // 1) คำนวณข้อมูลรายโรงเรียน + รวมโรงเรียนหลักกับโรงเรียนสาขาเข้าด้วยกันก่อนทุกครั้ง
  const groupedUnits = useMemo(() => {
    const computedAll = records.map((r) =>
      computeOverallSchool(
        r,
        isRawView ? undefined : effectiveSimOverrides[r.school_code],
        {
          includeSection73: effectiveIncludeSection73,
          applySection73Criteria: effectiveApplySection73Criteria,
        },
        isRawView ? undefined : transferAdjMap.get(r.school_code)
      )
    );
    return groupOverallSchools(computedAll);
  }, [
    records,
    isRawView,
    effectiveSimOverrides,
    effectiveIncludeSection73,
    effectiveApplySection73Criteria,
    transferAdjMap,
  ]);

  const unitCriteriaCounts = useMemo(() => {
    let surplus = 0;
    let deficit = 0;
    let balanced = 0;
    let surplusTeacher = 0;
    let deficitTeacher = 0;
    let overallSurplus = 0;
    let overallDeficit = 0;
    for (const unit of groupedUnits) {
      const item = getUnitDisplayItem(unit);
      if (item.diffTotal > 0) surplus += 1;
      else if (item.diffTotal < 0) deficit += 1;
      else balanced += 1;
      if (item.diffTeacher > 0) surplusTeacher += 1;
      else if (item.diffTeacher < 0) deficitTeacher += 1;
      const overallVal = includeSection73
        ? item.diffTotal + item.diffSupport
        : item.diffTotal + item.supplementTotal;
      if (overallVal > 0) overallSurplus += 1;
      else if (overallVal < 0) overallDeficit += 1;
    }
    return {
      total: groupedUnits.length,
      surplus,
      deficit,
      balanced,
      surplus_teacher: surplusTeacher,
      deficit_teacher: deficitTeacher,
      overall_surplus: overallSurplus,
      overall_deficit: overallDeficit,
    };
  }, [groupedUnits, includeSection73]);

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
        if (extraStatusFilter === 'has_branch') {
          return unit.kind === 'group' || relatedBranchCodes.has(item.schoolCode);
        }
        if (extraStatusFilter === 'diff_admin_neg') return item.diffAdmin < 0;
        if (extraStatusFilter === 'vacant_teacher') return item.vacantTeacher > 0;
        if (extraStatusFilter === 'has_supplement') return item.supplementTotal > 0;
        if (extraStatusFilter === 'diff_support_neg') return item.diffSupport < 0;
        if (extraStatusFilter === 'reality_neg') return item.realityTotal < 0;

        const overallTotal = includeSection73
          ? item.diffTotal + item.diffSupport
          : item.diffTotal + item.supplementTotal;
        return matchesCriteriaFilterValues(
          {
            diffTotal: item.diffTotal,
            diffTeacher: item.diffTeacher,
            overallTotal,
          },
          selectedCriteriaFilter
        );
      })
      .sort((ua, ub) => {
        const a = getUnitDisplayItem(ua);
        const b = getUnitDisplayItem(ub);
        const getCodes = (u: typeof ua) =>
          u.kind === 'group'
            ? [u.main.schoolCode, ...u.branches.map((br) => br.schoolCode)]
            : [u.item.schoolCode];
        const getSpecialList = (codes: readonly string[]) => {
          const out: string[] = [];
          for (const code of codes) {
            const items = effectiveSpecialAreas[code];
            if (items && items.length > 0) out.push(...items);
          }
          return out;
        };
        const getNoteSortText = (codes: readonly string[]) => {
          const parts: string[] = [];
          for (const code of codes) {
            const adj = transferAdjMap.get(code);
            if (adj) {
              for (const t of adj.outgoing) {
                parts.push(
                  `โอนออก ${TRANSFER_POSITION_LABELS[t.positionType]} ${t.toSchoolName} ${t.note}`.trim()
                );
              }
              for (const t of adj.incoming) {
                parts.push(
                  `รับโอน ${TRANSFER_POSITION_LABELS[t.positionType]} ${t.fromSchoolName} ${t.note}`.trim()
                );
              }
            }
            const custom = effectiveSchoolNotes[code];
            if (custom) parts.push(custom);
          }
          return parts.join(' ').trim();
        };

        for (const rule of sortRules) {
          let cmp = 0;
          if (rule.field === 'schoolName') {
            cmp = a.schoolName.localeCompare(b.schoolName, 'th');
          } else if (rule.field === 'district') {
            cmp = a.district.localeCompare(b.district, 'th');
          } else if (rule.field === 'specialArea') {
            const aItems = getSpecialList(getCodes(ua));
            const bItems = getSpecialList(getCodes(ub));
            if (aItems.length !== bItems.length) {
              cmp = aItems.length - bItems.length;
            } else if (aItems.length > 0) {
              cmp = bItems.join(' | ').localeCompare(aItems.join(' | '), 'th');
            }
          } else if (rule.field === 'note') {
            const aNote = getNoteSortText(getCodes(ua));
            const bNote = getNoteSortText(getCodes(ub));
            const aHas = aNote.length > 0 ? 1 : 0;
            const bHas = bNote.length > 0 ? 1 : 0;
            if (aHas !== bHas) {
              cmp = aHas - bHas;
            } else if (aHas && bHas) {
              cmp = bNote.localeCompare(aNote, 'th');
            }
          } else {
            cmp = a[rule.field] - b[rule.field];
          }
          if (cmp !== 0) {
            return rule.dir === 'asc' ? cmp : -cmp;
          }
        }
        return a.seqNo - b.seqNo;
      });
  }, [
    groupedUnits,
    search,
    extraStatusFilter,
    selectedCriteriaFilter,
    includeSection73,
    relatedBranchCodes,
    sortRules,
    effectiveSpecialAreas,
    effectiveSchoolNotes,
    transferAdjMap,
  ]);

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
        acc.vacDir += x.vacantDirector;
        acc.dep += x.actualDeputy;
        acc.vacDep += x.vacantDeputy;
        acc.admin += x.adminActual;
        acc.vacAdmin += x.vacantAdmin;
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
        vacDir: 0,
        dep: 0,
        vacDep: 0,
        admin: 0,
        vacAdmin: 0,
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

  const specialAreaSchoolsCount = useMemo(
    () =>
      allPeriodRecords.filter((r) => (effectiveSpecialAreas[r.school_code]?.length ?? 0) > 0)
        .length,
    [allPeriodRecords, effectiveSpecialAreas]
  );

  const getFlatSpecialAreaItems = useCallback(
    (schoolCodes: readonly string[]): string[] => {
      const result: string[] = [];
      for (const code of schoolCodes) {
        const items = effectiveSpecialAreas[code] ?? [];
        if (items.length === 0) continue;
        const matched = allPeriodRecords.find((r) => r.school_code === code);
        const prefix =
          schoolCodes.length > 1 && code !== schoolCodes[0]
            ? `[${matched?.school_name ?? code}] `
            : '';
        for (const txt of items) {
          result.push(`${prefix}${txt}`);
        }
      }
      return result;
    },
    [effectiveSpecialAreas, allPeriodRecords]
  );

  const maxSpecialAreaCols = useMemo(() => {
    if (!showSpecialAreaCol) return 0;
    let maxCount = 1;
    for (const rowItem of displayRows) {
      const codes =
        rowItem.kind === 'group_summary'
          ? [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)]
          : [rowItem.item.schoolCode];
      const count = getFlatSpecialAreaItems(codes).length;
      if (count > maxCount) maxCount = count;
    }
    return maxCount;
  }, [showSpecialAreaCol, displayRows, getFlatSpecialAreaItems]);

  const modifiedCount = Object.keys(effectiveSimOverrides).length;
  const hasCustomColWidths = Object.keys(colWidths).length > 0;

  const visibleColKeys = useMemo(() => {
    const base = [
      'seq',
      'school',
      'district',
      'students',
      'rooms',
      'dir',
      'dep',
      'admin',
      'critAdmin',
      'diffAdmin',
      'tea',
      'vacTea',
      'paidTea',
      'critTea',
      'diffTea',
      ...(showPctJ18Col ? ['pctJ18'] : []),
      'royal',
      'contract',
      'supp',
    ];
    const specialKeys = showSpecialAreaCol
      ? Array.from({ length: maxSpecialAreaCols }, (_, idx) => `specialArea_${idx}`)
      : [];
    const tail = [
      'reality',
      ...(showPctRealityCol ? ['pctReality'] : []),
      ...specialKeys,
      'note',
    ];
    return effectiveIncludeSection73 ? [...base, 'crit73', 'diffSup', ...tail] : [...base, ...tail];
  }, [
    effectiveIncludeSection73,
    showPctJ18Col,
    showPctRealityCol,
    showSpecialAreaCol,
    maxSpecialAreaCols,
  ]);

  function getColWidth(key: string): number {
    if (colWidths[key] !== undefined) return colWidths[key];
    if (key.startsWith('specialArea_')) return 190;
    return DEFAULT_COL_WIDTHS[key] ?? 84;
  }

  const totalTableWidth = useMemo(
    () =>
      visibleColKeys.reduce(
        (sum, key) =>
          sum +
          (colWidths[key] ??
            (key.startsWith('specialArea_') ? 190 : DEFAULT_COL_WIDTHS[key] ?? 84)),
        0
      ),
    [visibleColKeys, colWidths]
  );

  function handleStartColResize(colKey: string, e: React.MouseEvent<HTMLSpanElement>) {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = getColWidth(colKey);
    const zoomScale = Math.max(0.5, tableZoom / 100);
    let latestWidth = startWidth;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const delta = (moveEvent.clientX - startX) / zoomScale;
      latestWidth = Math.max(44, Math.min(520, Math.round(startWidth + delta)));
      hasStateEditsRef.current = true;
      setColWidths((prev) => ({
        ...prev,
        [colKey]: latestWidth,
      }));
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      if (latestWidth !== startWidth) {
        recordLog({
          action_type: 'table_layout_change',
          summary: `ปรับความกว้างคอลัมน์ "${colKey}" เป็น ${latestWidth}px`,
          details: { colKey, from: startWidth, to: latestWidth },
        });
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }

  function handleResetSingleColWidth(colKey: string) {
    if (colWidths[colKey] === undefined) return;
    hasStateEditsRef.current = true;
    setColWidths((prev) => {
      const next = { ...prev };
      delete next[colKey];
      return next;
    });
    recordLog({
      action_type: 'table_layout_change',
      summary: `คืนค่าความกว้างคอลัมน์ "${colKey}" เป็นค่าเริ่มต้น`,
      details: { colKey },
    });
  }

  const isCustomSort =
    sortRules.length > 1 ||
    sortRules[0]?.field !== 'seqNo' ||
    sortRules[0]?.dir !== 'asc';

  function commitSortRules(nextRules: SortRule[], shouldLog = true) {
    const normalized = nextRules.length > 0 ? nextRules : DEFAULT_SORT_RULES;
    hasStateEditsRef.current = true;
    setSortRules(normalized);
    if (shouldLog) {
      recordLog({
        action_type: 'table_layout_change',
        summary: `เรียงลำดับข้อมูล: ${formatSortRulesSummary(normalized)}`,
        details: { sortRules: normalized },
      });
    }
  }

  function getDefaultDirForField(field: SortField): SortDirection {
    if (field === 'schoolName' || field === 'district' || field === 'seqNo') return 'asc';
    if (
      field === 'diffAdmin' ||
      field === 'diffTeacher' ||
      field === 'diffSupport' ||
      field === 'realityTotal'
    ) {
      return 'asc';
    }
    return 'desc';
  }

  function handleSort(field: SortField, appendMulti = false) {
    if (appendMulti) {
      const existingIdx = sortRules.findIndex((r) => r.field === field);
      if (existingIdx >= 0) {
        const next = sortRules.map((r, i) =>
          i === existingIdx ? { ...r, dir: r.dir === 'asc' ? ('desc' as const) : ('asc' as const) } : r
        );
        commitSortRules(next);
      } else if (sortRules.length < 6) {
        const base =
          sortRules.length === 1 && sortRules[0].field === 'seqNo' ? [] : sortRules;
        commitSortRules([...base, { field, dir: getDefaultDirForField(field) }]);
      }
      return;
    }

    if (sortRules.length === 1 && sortRules[0].field === field) {
      const nextDir: SortDirection = sortRules[0].dir === 'asc' ? 'desc' : 'asc';
      commitSortRules([{ field, dir: nextDir }]);
    } else {
      commitSortRules([{ field, dir: getDefaultDirForField(field) }]);
    }
  }

  function handleAddSortRule() {
    if (sortRules.length >= 6) return;
    const used = new Set(sortRules.map((r) => r.field));
    const preferredOrder: SortField[] = [
      'actualTeacher',
      'vacantTeacher',
      'studentsCount',
      'diffTeacher',
      'realityTotal',
      'schoolName',
      'district',
    ];
    const nextOption =
      preferredOrder.find(
        (f) => !used.has(f) && availableSortFields.some((o) => o.field === f)
      ) ??
      availableSortFields.find((o) => !used.has(o.field))?.field;
    if (!nextOption) return;
    commitSortRules([...sortRules, { field: nextOption, dir: getDefaultDirForField(nextOption) }]);
  }

  function handleUpdateSortRuleField(index: number, nextField: SortField) {
    const duplicateIdx = sortRules.findIndex((r, i) => i !== index && r.field === nextField);
    if (duplicateIdx >= 0) {
      const next = [...sortRules];
      const currentRule = next[index];
      next[index] = { field: nextField, dir: next[duplicateIdx].dir };
      next[duplicateIdx] = currentRule;
      commitSortRules(next);
      return;
    }
    const next = sortRules.map((r, i) =>
      i === index ? { field: nextField, dir: getDefaultDirForField(nextField) } : r
    );
    commitSortRules(next);
  }

  function handleUpdateSortRuleDir(index: number, dir: SortDirection) {
    const next = sortRules.map((r, i) => (i === index ? { ...r, dir } : r));
    commitSortRules(next);
  }

  function handleMoveSortRule(index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sortRules.length) return;
    const next = [...sortRules];
    const [item] = next.splice(index, 1);
    next.splice(targetIdx, 0, item);
    commitSortRules(next);
  }

  function handleRemoveSortRule(index: number) {
    if (sortRules.length <= 1) {
      commitSortRules(DEFAULT_SORT_RULES);
      return;
    }
    const next = sortRules.filter((_, i) => i !== index);
    commitSortRules(next);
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

  function updateSimField(
    schoolCode: string,
    field: EditableField,
    value: number,
    schoolName?: string,
    prevValue?: number
  ) {
    const safeVal = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    hasStateEditsRef.current = true;
    const prev = simOverridesRef.current;
    const next = {
      ...prev,
      [schoolCode]: {
        ...prev[schoolCode],
        [field]: safeVal,
      },
    };
    simOverridesRef.current = next;
    setSimOverrides(next);
    onSimOverridesChange?.(next);

    if (prevValue === undefined || prevValue !== safeVal) {
      const targetName =
        schoolName ||
        records.find((r) => r.school_code === schoolCode)?.school_name ||
        schoolCode;
      const fieldLabel = EDITABLE_FIELD_LABELS[field] ?? field;
      recordLog({
        action_type: 'sim_edit',
        school_code: schoolCode,
        school_name: targetName,
        summary: `ปรับค่าจำลอง "${fieldLabel}" ของ ${targetName}: ${
          prevValue !== undefined ? `${prevValue} → ` : ''
        }${safeVal}`,
        details: { field, from: prevValue ?? null, to: safeVal },
      });
    }
  }

  function applyOrPromptPositionEdit(
    schoolCode: string,
    field: EditableField,
    value: number,
    schoolName?: string,
    prevValue?: number
  ) {
    const safeVal = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    const currentPrev = prevValue ?? safeVal;
    const delta = safeVal - currentPrev;
    const mappedType = FIELD_TO_TRANSFER_TYPE[field];

    if (
      autoPromptTransfer &&
      !isRoundPreview &&
      !isRawView &&
      mappedType &&
      delta !== 0
    ) {
      const targetName =
        schoolName ||
        allPeriodRecords.find((r) => r.school_code === schoolCode)?.school_name ||
        schoolCode;
      setTransferPreselectCode(null);
      setPendingTransferEdit({
        schoolCode,
        schoolName: targetName,
        field,
        fieldLabel: EDITABLE_FIELD_LABELS[field] ?? field,
        positionType: mappedType,
        prevValue: currentPrev,
        nextValue: safeVal,
        delta,
      });
      setIsTransferOpen(true);
      return;
    }

    updateSimField(schoolCode, field, safeVal, schoolName, prevValue);
  }

  function toggleAutoPromptTransfer() {
    setAutoPromptTransfer((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_PROMPT_TRANSFER_KEY, next ? '1' : '0');
      } catch {
        // Non-fatal
      }
      return next;
    });
  }

  function commitInlineEdit() {
    if (!editingCell) return;
    const parsed = Number(editingCell.draft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      const rec = records.find((r) => r.school_code === editingCell.schoolCode);
      const computedPrev = rec
        ? computeOverallSchool(
            rec,
            simOverrides[rec.school_code],
            {
              includeSection73,
              applySection73Criteria,
            },
            transferAdjMap.get(rec.school_code)
          )
        : null;
      const prevMap: Partial<Record<EditableField, number>> = computedPrev
        ? {
            actual_director: computedPrev.actualDirector,
            actual_deputy: computedPrev.actualDeputy,
            actual_teacher: computedPrev.actualTeacher,
            vacant_teacher: computedPrev.vacantTeacher,
            criteria_teacher: computedPrev.criteriaTeacher,
            royal_decree_teacher: computedPrev.royalDecreeTeacher,
            contract_teacher: computedPrev.contractTeacher,
            support_criteria: computedPrev.supportCriteria,
          }
        : {};
      applyOrPromptPositionEdit(
        editingCell.schoolCode,
        editingCell.field,
        parsed,
        rec?.school_name,
        prevMap[editingCell.field]
      );
    }
    setEditingCell(null);
  }

  function commitNoteEdit() {
    if (!editingNoteCell) return;
    const trimmed = editingNoteCell.draft.trim();
    const prevText = schoolNotesRef.current[editingNoteCell.schoolCode] ?? '';
    if (trimmed !== prevText) {
      hasStateEditsRef.current = true;
      const next = { ...schoolNotesRef.current };
      if (trimmed) {
        next[editingNoteCell.schoolCode] = trimmed;
      } else {
        delete next[editingNoteCell.schoolCode];
      }
      schoolNotesRef.current = next;
      setSchoolNotes(next);
      onSchoolNotesChange?.(next);
      recordLog({
        action_type: 'school_note_edit',
        school_code: editingNoteCell.schoolCode,
        school_name: editingNoteCell.schoolName,
        summary: trimmed
          ? `บันทึกหมายเหตุ "${editingNoteCell.schoolName}": ${trimmed}`
          : `ล้างหมายเหตุ "${editingNoteCell.schoolName}"`,
        details: { from: prevText, to: trimmed },
      });
    }
    setEditingNoteCell(null);
  }

  async function handleCreateTransfer(payload: Omit<PositionTransfer, 'id' | 'createdAt'>) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return { ok: false, error: 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนตัดโอนตำแหน่ง' };
    }
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const draftItem: PositionTransfer = {
      ...payload,
      id,
      createdAt: new Date().toISOString(),
    };
    const nextListDraft = [...transfers, draftItem];
    if (onPersistTransfers) {
      const saveRes = await onPersistTransfers(nextListDraft);
      if (!saveRes.ok) {
        return {
          ok: false,
          error: saveRes.error || 'บันทึกรายการตัดโอนลงฐานข้อมูลไม่สำเร็จ',
        };
      }
    } else {
      hasStateEditsRef.current = true;
      onTransfersChange(nextListDraft);
    }

    let movedIds: string[] = [];
    if (
      (payload.transferScope ?? 'internal') === 'internal' &&
      onMovePositionsOnTransfer
    ) {
      try {
        const moved = await onMovePositionsOnTransfer(draftItem);
        movedIds = Array.isArray(moved) ? moved : [];
      } catch (err) {
        // Roll back transfer list so transfers & position registry stay consistent
        if (onPersistTransfers) {
          await onPersistTransfers(transfers);
        } else {
          onTransfersChange(transfers);
        }
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'ย้ายตำแหน่งไปยังโรงเรียนปลายทางไม่สำเร็จ',
        };
      }
    }
    const nextItem: PositionTransfer =
      movedIds.length > 0 ? { ...draftItem, movedPositionIds: movedIds } : draftItem;

    if (movedIds.length > 0) {
      const finalList = [...transfers, nextItem];
      if (onPersistTransfers) {
        const patchRes = await onPersistTransfers(finalList);
        if (!patchRes.ok) {
          onRevertPositionsOnTransfer?.(nextItem);
          await onPersistTransfers(transfers);
          return {
            ok: false,
            error: patchRes.error || 'อัปเดตรหัสตำแหน่งที่ย้ายไม่สำเร็จ',
          };
        }
      } else {
        hasStateEditsRef.current = true;
        onTransfersChange(finalList);
      }
    }

    hasStateEditsRef.current = true;
    const posParts: string[] = [];
    if (payload.positionNumbers && payload.positionNumbers.length > 0) {
      posParts.push(`ตำแหน่งเลขที่ ${payload.positionNumbers.join(', ')}`);
    }
    if (payload.directPayNumbers && payload.directPayNumbers.length > 0) {
      posParts.push(`จ่ายตรง ${payload.directPayNumbers.join(', ')}`);
    }
    const posNoText = posParts.length > 0 ? ` [${posParts.join(' · ')}]` : '';
    recordLog({
      action_type: 'position_transfer',
      school_code: payload.fromSchoolCode,
      school_name: payload.fromSchoolName,
      summary: `ตัดโอน ${TRANSFER_POSITION_LABELS[payload.positionType]}${posNoText} ${payload.quantity} อัตรา: ${payload.fromSchoolName} → ${payload.toSchoolName}${
        payload.note ? ` (หมายเหตุ: ${payload.note})` : ''
      }`,
      details: { transfer: nextItem, movedPositionIds: movedIds },
    });
    return {
      ok: true,
      movedCount: movedIds.length,
      toSchoolCode: payload.toSchoolCode,
      toSchoolName: payload.toSchoolName,
    };
  }

  function handleUpdateTransferNote(id: string, nextNote: string) {
    const target = transfers.find((t) => t.id === id);
    if (!target || target.note === nextNote) return;
    hasStateEditsRef.current = true;
    onTransfersChange(
      transfers.map((t) => (t.id === id ? { ...t, note: nextNote } : t))
    );
    recordLog({
      action_type: 'school_note_edit',
      school_code: target.fromSchoolCode,
      school_name: target.fromSchoolName,
      summary: `แก้ไขหมายเหตุการตัดโอน (${target.fromSchoolName} → ${target.toSchoolName}): ${
        nextNote || 'ล้างหมายเหตุ'
      }`,
      details: { transferId: id, from: target.note, to: nextNote },
    });
  }

  async function handleDeleteTransfer(id: string) {
    const target = transfers.find((t) => t.id === id);
    if (!target) return;
    const nextList = transfers.filter((t) => t.id !== id);
    hasStateEditsRef.current = true;
    if (onPersistTransfers) {
      const saveRes = await onPersistTransfers(nextList);
      if (!saveRes.ok) return;
    } else {
      onTransfersChange(nextList);
    }
    onRevertPositionsOnTransfer?.(target);
    recordLog({
      action_type: 'position_transfer_undo',
      school_code: target.fromSchoolCode,
      school_name: target.fromSchoolName,
      summary: `ยกเลิกตัดโอน ${TRANSFER_POSITION_LABELS[target.positionType]} ${target.quantity} อัตรา (${target.fromSchoolName} → ${target.toSchoolName})`,
      details: { deletedTransfer: target },
    });
  }

  async function handleClearAllTransfers() {
    if (transfers.length === 0) return;
    const prevList = [...transfers];
    const count = prevList.length;
    hasStateEditsRef.current = true;
    if (onPersistTransfers) {
      const saveRes = await onPersistTransfers([]);
      if (!saveRes.ok) return;
    } else {
      onTransfersChange([]);
    }
    onClearPositionsOnTransfers?.(prevList);
    recordLog({
      action_type: 'position_transfer_undo',
      summary: `ล้างรายการตัดโอนย้ายตำแหน่งทั้งหมด (${count} รายการ)`,
      details: { clearedCount: count },
    });
  }

  function openTransferModalForSchool(schoolCode?: string | null) {
    setPendingTransferEdit(null);
    setTransferPreselectCode(schoolCode ?? null);
    setIsTransferOpen(true);
  }

  function handleSaveSpecialAreas(schoolCode: string, items: string[]) {
    if (!isStaffAuthenticated || isRoundPreview) return;
    hasStateEditsRef.current = true;
    setSpecialAreas((prev) => {
      const next = { ...prev };
      if (items.length === 0) {
        delete next[schoolCode];
      } else {
        next[schoolCode] = items;
      }
      return next;
    });
    const matched = allPeriodRecords.find((r) => r.school_code === schoolCode);
    recordLog({
      action_type: 'school_note_edit',
      school_code: schoolCode,
      school_name: matched?.school_name ?? schoolCode,
      summary: `บันทึกพื้นที่พิเศษ (${matched?.school_name ?? schoolCode}): ${items.length} ข้อ`,
      details: { items },
    });
  }

  function getSpecialAreaDisplayForCodes(schoolCodes: readonly string[]) {
    const entries: Array<{ code: string; schoolName: string; items: string[] }> = [];
    for (const code of schoolCodes) {
      const items = effectiveSpecialAreas[code] ?? [];
      if (items.length === 0) continue;
      const matched = allPeriodRecords.find((r) => r.school_code === code);
      entries.push({
        code,
        schoolName: matched?.school_name ?? code,
        items,
      });
    }
    return entries;
  }

  function getNoteDisplayForCodes(schoolCodes: readonly string[]) {
    const transferLines: Array<{ id: string; dir: 'out' | 'in'; text: string; note: string }> = [];
    const customNotes: Array<{ code: string; schoolName: string; text: string }> = [];

    for (const code of schoolCodes) {
      const adj = transferAdjMap.get(code);
      if (adj) {
        for (const t of adj.outgoing) {
          const parts: string[] = [];
          if (t.positionNumbers && t.positionNumbers.length > 0) {
            parts.push(`ตำแหน่งเลขที่ ${t.positionNumbers.join(', ')}`);
          }
          if (t.directPayNumbers && t.directPayNumbers.length > 0) {
            parts.push(`จ่ายตรง ${t.directPayNumbers.join(', ')}`);
          }
          const posTxt = parts.length > 0 ? ` · ${parts.join(' / ')}` : '';
          const destText =
            t.toSchoolCode === EXTERNAL_DISTRICT_CODE
              ? `เขตอื่น (${t.toSchoolName})`
              : t.toSchoolName;
          transferLines.push({
            id: `out-${t.id}`,
            dir: 'out',
            text: `โอนออก -${t.quantity} (${TRANSFER_POSITION_LABELS[t.positionType]}${posTxt}) → ${destText}`,
            note: t.note,
          });
        }
        for (const t of adj.incoming) {
          const parts: string[] = [];
          if (t.positionNumbers && t.positionNumbers.length > 0) {
            parts.push(`ตำแหน่งเลขที่ ${t.positionNumbers.join(', ')}`);
          }
          if (t.directPayNumbers && t.directPayNumbers.length > 0) {
            parts.push(`จ่ายตรง ${t.directPayNumbers.join(', ')}`);
          }
          const posTxt = parts.length > 0 ? ` · ${parts.join(' / ')}` : '';
          const srcText =
            t.fromSchoolCode === EXTERNAL_DISTRICT_CODE
              ? `เขตอื่น (${t.fromSchoolName})`
              : t.fromSchoolName;
          transferLines.push({
            id: `in-${t.id}`,
            dir: 'in',
            text: `รับโอน +${t.quantity} (${TRANSFER_POSITION_LABELS[t.positionType]}${posTxt}) ← ${srcText}`,
            note: t.note,
          });
        }
      }
      const custom = effectiveSchoolNotes[code];
      if (custom) {
        const matched = allPeriodRecords.find((r) => r.school_code === code);
        customNotes.push({
          code,
          schoolName: matched?.school_name ?? code,
          text: custom,
        });
      }
    }
    return { transferLines, customNotes };
  }

  async function handleExportExcel() {
    if (computedSchools.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      const statusLabel =
        CRITERIA_FILTER_OPTIONS.find((s) => s.value === statusFilter)?.label ??
        extraStatusOptions.find((s) => s.value === statusFilter)?.label ??
        'ทุกสถานะ';
      await exportOverallStaffingExcel(displayRows, computedSchools, {
        periodLabel: activeRoundPreview
          ? `${periodLabel} · รอบที่ ${activeRoundPreview.round_no} (${activeRoundPreview.round_title})`
          : periodLabel,
        buddhistYear,
        districtFilter: selectedDistrict,
        statusLabel: statusFilter === 'all' ? undefined : statusLabel,
        zebraStripes,
        zebraColor,
        includeSection73: effectiveIncludeSection73,
        applySection73Criteria: effectiveApplySection73Criteria,
        borderThickness,
        colWidths,
        totalSchoolsCount: computedSchools.length,
        transfers: effectiveTransfers,
        schoolNotes: effectiveSchoolNotes,
        showSpecialAreaCol,
        showPctJ18Col,
        showPctRealityCol,
        specialAreas: effectiveSpecialAreas,
      });
      recordLog({
        action_type: 'excel_export',
        summary: `ส่งออกไฟล์ Excel ตารางอัตรากำลังภาพรวม (${formatNumber(
          computedSchools.length
        )} โรงเรียน · ${periodLabel})`,
        details: {
          schoolsCount: computedSchools.length,
          includeSection73: effectiveIncludeSection73,
          showSpecialAreaCol,
          showPctJ18Col,
          showPctRealityCol,
          borderThickness,
          districtFilter: selectedDistrict,
          transfersCount: effectiveTransfers.length,
        },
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
    const ruleIndex = sortRules.findIndex((r) => r.field === field);
    const activeRule = ruleIndex >= 0 ? sortRules[ruleIndex] : null;
    const isActive = activeRule !== null;
    const alignClass =
      align === 'right'
        ? 'justify-end text-right'
        : align === 'left'
          ? 'justify-start text-left'
          : 'justify-center text-center';
    return (
      <button
        type="button"
        onClick={(e) => handleSort(field, e.shiftKey)}
        title="คลิกเพื่อเรียงลำดับ · กด Shift+คลิก เพื่อเพิ่มเป็นเงื่อนไขเรียงลำดับถัดไป"
        className={`inline-flex w-full items-center gap-1 leading-tight font-medium transition-colors ${alignClass} ${
          isActive ? 'text-[#1E3A8A]' : 'text-[#374151] hover:text-[#111827]'
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[#1E3A8A]">
            {sortRules.length > 1 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DBEAFE] px-1 font-mono-num text-[10px] font-bold text-[#1E3A8A]">
                {ruleIndex + 1}
              </span>
            )}
            {activeRule.dir === 'asc' ? (
              <ArrowUp className="h-3 w-3 shrink-0" aria-hidden="true" />
            ) : (
              <ArrowDown className="h-3 w-3 shrink-0" aria-hidden="true" />
            )}
          </span>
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

    if (!editable || isRawView || isRoundPreview) {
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
        {quickStepperMode && isStaffAuthenticated && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              applyOrPromptPositionEdit(
                item.schoolCode,
                field,
                Math.max(0, value - 1),
                item.schoolName,
                value
              );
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
            if (!isStaffAuthenticated) {
              onRequireStaffAuth?.();
              return;
            }
            setEditingCell({
              schoolCode: item.schoolCode,
              field,
              draft: String(value),
            });
          }}
          title={
            isStaffAuthenticated
              ? 'คลิกเพื่อแก้ไขตัวเลขจำลอง'
              : 'โหมดผู้บริหาร (ดูอย่างเดียว) · คลิกเพื่อเข้าสู่โหมดเจ้าหน้าที่'
          }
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
              applyOrPromptPositionEdit(item.schoolCode, field, value + 1, item.schoolName, value);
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

  function renderResizeHandle(colKey: string) {
    return (
      <span
        role="separator"
        aria-orientation="vertical"
        title="ลากเพื่อปรับขนาดคอลัมน์ · ดับเบิลคลิกเพื่อคืนค่าเริ่มต้น"
        onMouseDown={(e) => handleStartColResize(colKey, e)}
        onDoubleClick={(e) => {
          e.stopPropagation();
          handleResetSingleColWidth(colKey);
        }}
        className="absolute top-0 right-0 z-10 h-full w-2 cursor-col-resize select-none transition-colors hover:bg-[#1E3A8A]/35"
      />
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
            <div
              role="tablist"
              aria-label="โหมดข้อมูลตาราง"
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#EEF2F6] p-0.5 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewDataMode === 'meeting'}
                onClick={() => setViewDataMode('meeting')}
                className={`h-7 rounded px-2.5 font-semibold transition-all duration-150 whitespace-nowrap ${
                  viewDataMode === 'meeting'
                    ? 'bg-[#1E3A8A] text-white shadow-xs'
                    : 'bg-white text-[#1F2937] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                }`}
              >
                หลังจำลอง & ตัดโอน
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewDataMode === 'raw'}
                onClick={() => setViewDataMode('raw')}
                className={`h-7 rounded px-2.5 font-semibold transition-all duration-150 whitespace-nowrap ${
                  viewDataMode === 'raw'
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'bg-white text-[#1F2937] hover:bg-[#F3F4F6] hover:text-[#111827]'
                }`}
              >
                ข้อมูลจริง (จ.18 เดิม)
              </button>
            </div>

            {onGoToCompare && compareCodes.length >= 2 && (
              <button
                type="button"
                onClick={onGoToCompare}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#EFF6FF] px-3 text-xs sm:text-sm font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] whitespace-nowrap"
              >
                <span>เทียบ {formatNumber(compareCodes.length)} ร.ร.</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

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

            {isStaffAuthenticated && !isRawView && !isRoundPreview && modifiedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const count = Object.keys(simOverrides).length;
                  hasStateEditsRef.current = true;
                  simOverridesRef.current = {};
                  setSimOverrides({});
                  onSimOverridesChange?.({});
                  recordLog({
                    action_type: 'sim_reset',
                    summary: `ล้างค่าจำลองทั้งหมด (${count} โรงเรียน)`,
                    details: { resetCount: count },
                  });
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-3 text-xs sm:text-sm font-medium text-[#92400E] transition-colors hover:bg-[#FEF3C7] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>รีเซ็ตค่าจำลอง ({modifiedCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleAutoPromptTransfer}
              title="เมื่อเปิดไว้ การเพิ่ม/ลดตัวเลขตำแหน่งในตารางจะเด้งหน้าต่างตัดโอนขึ้นมาให้อัตโนมัติ"
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                autoPromptTransfer
                  ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7]'
                  : 'border-[#D1D5DB] bg-white text-[#6B7280] hover:bg-[#F9FAFB]'
              }`}
            >
              <span
                className={`inline-flex h-2 w-2 rounded-full ${
                  autoPromptTransfer ? 'bg-[#15803D]' : 'bg-[#9CA3AF]'
                }`}
                aria-hidden="true"
              />
              <span>ถามตัดโอนอัตโนมัติ</span>
            </button>

            <button
              type="button"
              onClick={() => openTransferModalForSchool(null)}
              disabled={isRoundPreview}
              title={isRoundPreview ? 'โหมดตรวจสอบรอบย้อนหลัง — กลับสู่สถานะปัจจุบันก่อนแก้ไขตัดโอน' : undefined}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                effectiveTransfers.length > 0
                  ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                  : 'border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              <ArrowRightLeft className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>
                {effectiveTransfers.length > 0
                  ? `ตัดโอนตำแหน่ง (${formatNumber(effectiveTransfers.length)})`
                  : 'ตัดโอนตำแหน่ง'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isStaffAuthenticated && !isRoundPreview) {
                  hasStateEditsRef.current = true;
                }
                setShowSpecialAreaCol((prev) => !prev);
              }}
              title="แสดงหรือซ่อนคอลัมน์พื้นที่พิเศษ (เป็นข้อๆ) ในตาราง"
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                showSpecialAreaCol
                  ? 'border-[#D97706] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
                  : 'border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              <MapPin
                className={`h-4 w-4 ${showSpecialAreaCol ? 'text-[#B45309]' : 'text-[#6B7280]'}`}
                aria-hidden="true"
              />
              <span>
                {specialAreaSchoolsCount > 0
                  ? `พื้นที่พิเศษ (${formatNumber(specialAreaSchoolsCount)})`
                  : 'พื้นที่พิเศษ'}
              </span>
            </button>

            <div className="relative" ref={pctMenuRef}>
              <button
                type="button"
                onClick={() => setShowPctMenu((prev) => !prev)}
                title="เพิ่มหรือซ่อนคอลัมน์ % ความจำเป็นต้องการครู"
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                  showPctJ18Col || showPctRealityCol
                    ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                    : 'border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
                }`}
              >
                <Percent
                  className={`h-4 w-4 ${
                    showPctJ18Col || showPctRealityCol ? 'text-[#1E3A8A]' : 'text-[#6B7280]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {showPctJ18Col && showPctRealityCol
                    ? '% ความจำเป็นครู (2)'
                    : showPctJ18Col || showPctRealityCol
                      ? '% ความจำเป็นครู (1)'
                      : '+ คอลัมน์ % ครู'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
              </button>

              {showPctMenu && (
                <div className="absolute right-0 z-40 mt-1.5 w-80 rounded-lg border border-[#D1D5DB] bg-white p-3.5 shadow-lg text-left">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      เลือกคอลัมน์ % ความจำเป็นต้องการครู
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPctMenu(false)}
                      className="text-[#6B7280] hover:text-[#111827]"
                      aria-label="ปิดเมนูคอลัมน์เปอร์เซ็นต์"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-2.5 space-y-2.5 text-xs">
                    <label className="flex items-start gap-2.5 rounded-md border border-[#E5E7EB] p-2.5 cursor-pointer hover:bg-[#F9FAFB]">
                      <input
                        type="checkbox"
                        checked={showPctJ18Col}
                        onChange={(e) => {
                          if (isStaffAuthenticated && !isRoundPreview) {
                            hasStateEditsRef.current = true;
                          }
                          setShowPctJ18Col(e.target.checked);
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
                      />
                      <div>
                        <p className="font-semibold text-[#111827]">
                          แบบที่ 1: % ขาด/เกิน (จ.18)
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B7280]">
                          สูตร: (ขาด/เกินครู ÷ เกณฑ์ครู ว23) × 100 — เหมาะดูจัดสรร/ตัดโอน จ.18
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 rounded-md border border-[#E5E7EB] p-2.5 cursor-pointer hover:bg-[#F9FAFB]">
                      <input
                        type="checkbox"
                        checked={showPctRealityCol}
                        onChange={(e) => {
                          if (isStaffAuthenticated && !isRoundPreview) {
                            hasStateEditsRef.current = true;
                          }
                          setShowPctRealityCol(e.target.checked);
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
                      />
                      <div>
                        <p className="font-semibold text-[#111827]">
                          แบบที่ 2: % สภาพจริงสุทธิ (รวม พรก./จ้าง)
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#6B7280]">
                          สูตร: (รวมสภาพจริง ÷ เกณฑ์ครู ว23) × 100 — เหมาะดูความขาดแคลนหน้างานจริง
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (isStaffAuthenticated && !isRoundPreview) {
                          hasStateEditsRef.current = true;
                        }
                        setShowPctJ18Col(true);
                        setShowPctRealityCol(true);
                      }}
                      className="font-semibold text-[#1E3A8A] hover:underline"
                    >
                      แสดงทั้ง 2 แบบ
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isStaffAuthenticated && !isRoundPreview) {
                          hasStateEditsRef.current = true;
                        }
                        setShowPctJ18Col(false);
                        setShowPctRealityCol(false);
                      }}
                      className="font-medium text-[#6B7280] hover:text-[#111827] hover:underline"
                    >
                      ซ่อนทั้งหมด
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsRoundsOpen(true)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                isRoundPreview
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                  : roundsCount > 0
                    ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                    : 'border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              <Archive
                className={`h-4 w-4 ${isRoundPreview ? 'text-white' : 'text-[#1E3A8A]'}`}
                aria-hidden="true"
              />
              <span>
                {roundsCount > 0
                  ? `บันทึกรอบประชุม (${formatNumber(roundsCount)})`
                  : 'บันทึกรอบประชุม'}
              </span>
            </button>

            {onOpenPositionRegistry && (
              <button
                type="button"
                onClick={onOpenPositionRegistry}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs sm:text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
              >
                <Hash className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>
                  {positionNumbers.length > 0
                    ? `ตำแหน่งเลขที่ (${formatNumber(positionNumbers.length)})`
                    : 'ตำแหน่งเลขที่'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsLogOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs sm:text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
            >
              <History className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>บันทึกรายวัน</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs sm:text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap print:hidden"
            >
              <Printer className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
              <span>พิมพ์ A4</span>
            </button>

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

        {/* Active Saved Round Preview Banner (Read-only Audit Mode) */}
        {activeRoundPreview && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#93C5FD] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]">
            <div className="flex items-start gap-2">
              <Eye className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="flex flex-wrap items-center gap-2 font-semibold">
                  <span>
                    โหมดตรวจสอบมติย้อนหลัง: รอบที่ {activeRoundPreview.round_no} &ldquo;{activeRoundPreview.round_title}&rdquo;
                  </span>
                  {activeRoundPreview.is_locked && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[11px] text-[#065F46]">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      ล็อกมติแล้ว
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[#1E40AF]">
                  กำลังแสดงตัวเลขจำลอง รายการตัดโอน และพื้นที่พิเศษ ณ วันที่ {activeRoundPreview.meeting_date || '—'} (อ่านอย่างเดียว)
                  {activeRoundPreview.summary_note ? ` · ${activeRoundPreview.summary_note}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsRoundsOpen(true)}
                className="rounded border border-[#BFDBFE] bg-white px-3 py-1.5 font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE]"
              >
                เปลี่ยนรอบ
              </button>
              <button
                type="button"
                onClick={() => setActiveRoundPreview(null)}
                className="rounded bg-[#1E3A8A] px-3 py-1.5 font-semibold text-white hover:bg-[#1E40AF]"
              >
                กลับสู่สถานะปัจจุบัน
              </button>
            </div>
          </div>
        )}

        {/* Filters & Table Appearance Bar */}
        {showFilters && (
          <div className="space-y-2.5">
            {/* Quick Criteria Selection (แม่+สาขา รวมแล้ว) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-medium text-[#374151]">
                  เลือกสถานะเทียบเกณฑ์ (กลุ่มแม่+สาขา):
                </span>
                <button
                  type="button"
                  onClick={() => handleQuickCriteriaClick('all')}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    extraStatusFilter === null && selectedCriteriaFilter === 'all'
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                      : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                  }`}
                >
                  ทั้งหมด ({formatNumber(unitCriteriaCounts.total)})
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCriteriaClick('surplus')}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    extraStatusFilter === null && selectedCriteriaFilter === 'surplus'
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
                  }`}
                >
                  เกินเกณฑ์ ({formatNumber(unitCriteriaCounts.surplus)})
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCriteriaClick('deficit')}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    extraStatusFilter === null && selectedCriteriaFilter === 'deficit'
                      ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                  }`}
                >
                  ต่ำกว่าเกณฑ์ ({formatNumber(unitCriteriaCounts.deficit)})
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickCriteriaClick('balanced')}
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    extraStatusFilter === null && selectedCriteriaFilter === 'balanced'
                      ? 'border-[#374151] bg-[#374151] text-white'
                      : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                  }`}
                >
                  พอดีเกณฑ์ ({formatNumber(unitCriteriaCounts.balanced)})
                </button>
              </div>
              <span className="text-[11px] text-[#6B7280]">
                คำนวณจากยอดรวมแม่+สาขาแล้ว · เชื่อมกับตัวกรองทั้งระบบ
              </span>
            </div>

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
                  onChange={(e) =>
                    handleStatusSelectChange(e.target.value as StatusFilter)
                  }
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                >
                  <optgroup label="กรองตามเกณฑ์ (เชื่อมทั้งระบบ)">
                    {CRITERIA_FILTER_OPTIONS.map((opt) => {
                      const countVal =
                        opt.value === 'all'
                          ? unitCriteriaCounts.total
                          : unitCriteriaCounts[opt.value];
                      return (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} ({formatNumber(countVal)})
                        </option>
                      );
                    })}
                  </optgroup>
                  <optgroup label="กรองเฉพาะตารางนี้">
                    {extraStatusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <button
                  type="button"
                  onClick={() => setShowSortBuilder((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    showSortBuilder || isCustomSort
                      ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB]'
                  }`}
                >
                  <ListOrdered className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {sortRules.length > 1
                      ? `เรียงหลายขั้น (${sortRules.length})`
                      : isCustomSort
                        ? `เรียง: ${getSortFieldLabel(sortRules[0].field)}`
                        : 'เรียงข้อมูลหลายขั้น'}
                  </span>
                </button>

                {isCustomSort && (
                  <button
                    type="button"
                    onClick={() => commitSortRules(DEFAULT_SORT_RULES)}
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

                <div className="inline-flex h-9 items-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-2.5 select-none">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={zebraStripes}
                      onChange={(e) => {
                        const next = e.target.checked;
                        hasStateEditsRef.current = true;
                        setZebraStripes(next);
                        recordLog({
                          action_type: 'table_layout_change',
                          summary: next ? 'เปิดใช้สีแถวสลับตาราง' : 'ปิดสีแถวสลับตาราง',
                          details: { zebraStripes: next, zebraColor },
                        });
                      }}
                      className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                    />
                    <span>สีแถวสลับ</span>
                  </label>
                  <div className="flex items-center gap-1 border-l border-[#E5E7EB] pl-2" role="group" aria-label="เลือกสีแถวสลับ">
                    {ZEBRA_COLOR_OPTIONS.map((opt) => {
                      const active = zebraStripes && zebraColor === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          title={`สีแถวสลับ: ${opt.label}`}
                          aria-label={`เลือกสีแถวสลับ ${opt.label}`}
                          aria-pressed={active}
                          onClick={() => {
                            hasStateEditsRef.current = true;
                            setZebraStripes(true);
                            setZebraColor(opt.key);
                            recordLog({
                              action_type: 'table_layout_change',
                              summary: `เลือกสีแถวสลับตารางเป็น "${opt.label}"`,
                              details: { zebraStripes: true, zebraColor: opt.key },
                            });
                          }}
                          className={`h-4 w-4 rounded-full border border-[#94A3B8]/70 transition-transform ${
                            opt.swatchClass
                          } ${
                            active
                              ? 'scale-110 ring-2 ring-[#1E3A8A] ring-offset-1'
                              : 'opacity-80 hover:scale-110 hover:opacity-100'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Border Thickness Control */}
                <div className="inline-flex h-9 items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#EEF2F6] p-0.5">
                  <span className="px-1.5 text-xs font-medium text-[#374151]">เส้นตาราง:</span>
                  {BORDER_OPTIONS.map((b) => (
                    <button
                      key={b.value}
                      type="button"
                      onClick={() => {
                        if (borderThickness === b.value) return;
                        hasStateEditsRef.current = true;
                        setBorderThickness(b.value);
                        recordLog({
                          action_type: 'table_layout_change',
                          summary: `ปรับความหนาเส้นตารางเป็น "${b.label}"`,
                          details: { borderThickness: b.value },
                        });
                      }}
                      className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
                        borderThickness === b.value
                          ? 'bg-[#1E3A8A] text-white shadow-xs'
                          : 'bg-white text-[#374151] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                {/* Font Size Control */}
                <div className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5">
                  <span className="px-1 text-xs text-[#6B7280]">ตัวหนังสือ:</span>
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setFontSizePx((s) => Math.max(10, s - 1));
                    }}
                    disabled={fontSizePx <= 10}
                    title="ลดขนาดตัวหนังสือ"
                    className="inline-flex h-6 items-center justify-center rounded border border-[#D1D5DB] bg-white px-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    ก-
                  </button>
                  <span className="min-w-[30px] text-center font-mono-num text-xs font-semibold text-[#111827]">
                    {fontSizePx}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setFontSizePx((s) => Math.min(24, s + 1));
                    }}
                    disabled={fontSizePx >= 24}
                    title="ขยายขนาดตัวหนังสือ"
                    className="inline-flex h-6 items-center justify-center rounded border border-[#D1D5DB] bg-white px-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    ก+
                  </button>
                </div>

                {/* Table Scale / Zoom Slider + Stepper Control */}
                <div className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2">
                  <span className="text-xs text-[#6B7280]">ย่อ/ขยาย:</span>
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setTableZoom((z) => Math.max(50, z - 5));
                    }}
                    disabled={tableZoom <= 50}
                    title="ย่อตาราง"
                    aria-label="ย่อตาราง"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    type="range"
                    min={50}
                    max={160}
                    step={5}
                    aria-label="เลื่อนย่อขยายตาราง"
                    value={tableZoom}
                    onChange={(e) => {
                      hasStateEditsRef.current = true;
                      setTableZoom(Number(e.target.value));
                    }}
                    className="h-1.5 w-20 cursor-pointer accent-[#1E3A8A]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setTableZoom(100);
                    }}
                    title="รีเซ็ตขนาดตาราง 100%"
                    className="min-w-[38px] text-center font-mono-num text-xs font-semibold text-[#111827] hover:text-[#1E3A8A]"
                  >
                    {tableZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setTableZoom((z) => Math.min(160, z + 5));
                    }}
                    disabled={tableZoom >= 160}
                    title="ขยายตาราง"
                    aria-label="ขยายตาราง"
                    className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                {/* Density / Cell Padding */}
                <div className="hidden sm:inline-flex h-9 items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#EEF2F6] p-0.5">
                  <span className="px-1.5 text-xs font-medium text-[#374151]">ระยะช่อง:</span>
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
                      onClick={() => {
                        hasStateEditsRef.current = true;
                        setDensity(d.id);
                      }}
                      className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
                        density === d.id
                          ? 'bg-[#1E3A8A] text-white shadow-xs'
                          : 'bg-white text-[#374151] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>

                {hasCustomColWidths && (
                  <button
                    type="button"
                    onClick={() => {
                      hasStateEditsRef.current = true;
                      setColWidths({});
                      recordLog({
                        action_type: 'table_layout_change',
                        summary: 'รีเซ็ตความกว้างคอลัมน์ทั้งหมดกลับเป็นค่าเริ่มต้น',
                      });
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]"
                  >
                    <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>รีเซ็ตขนาดคอลัมน์</span>
                  </button>
                )}
              </div>
            </div>

            {/* Multi-Column Custom Sort Builder */}
            {showSortBuilder && (
              <div className="rounded-md border border-[#BFDBFE] bg-[#F8FAFC] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#1E3A8A]">
                      จัดเรียงข้อมูลตามลำดับที่กำหนด (สูงสุด 6 ขั้น)
                    </span>
                    <span className="ml-2 text-[#6B7280]">
                      (หรือกด Shift+คลิก ที่หัวคอลัมน์ในตารางเพื่อเพิ่มเงื่อนไขเรียงต่อท้ายได้)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {sortRules.length < 6 && (
                      <button
                        type="button"
                        onClick={handleAddSortRule}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#1E3A8A] bg-[#1E3A8A] px-2.5 font-medium text-white hover:bg-[#1E40AF]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>เพิ่มเงื่อนไขเรียงถัดไป</span>
                      </button>
                    )}
                    {isCustomSort && (
                      <button
                        type="button"
                        onClick={() => commitSortRules(DEFAULT_SORT_RULES)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 font-medium text-[#374151] hover:bg-[#F3F4F6]"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>รีเซ็ตเรียงตามที่</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowSortBuilder(false)}
                      aria-label="ปิดแผงเรียงข้อมูล"
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#6B7280] hover:text-[#111827]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 space-y-2">
                  {sortRules.map((rule, idx) => {
                    return (
                      <div
                        key={`${rule.field}-${idx}`}
                        className="flex flex-wrap items-center gap-2 rounded border border-[#E2E8F0] bg-white px-2.5 py-1.5"
                      >
                        <span className="min-w-[92px] font-semibold text-[#1E3A8A]">
                          {idx === 0 ? '1. เรียงหลักด้วย' : `${idx + 1}. แล้วตามด้วย`}
                        </span>

                        <select
                          aria-label={`เลือกคอลัมน์ลำดับที่ ${idx + 1}`}
                          value={rule.field}
                          onChange={(e) =>
                            handleUpdateSortRuleField(idx, e.target.value as SortField)
                          }
                          className="h-8 min-w-[190px] rounded border border-[#D1D5DB] bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                        >
                          {availableSortFields.map((opt) => (
                            <option key={opt.field} value={opt.field}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`เลือกทิศทางการเรียงลำดับที่ ${idx + 1}`}
                          value={rule.dir}
                          onChange={(e) =>
                            handleUpdateSortRuleDir(idx, e.target.value as SortDirection)
                          }
                          className="h-8 min-w-[180px] rounded border border-[#D1D5DB] bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                        >
                          <option value="desc">
                            {getSortDirectionLabel(rule.field, 'desc')}
                          </option>
                          <option value="asc">
                            {getSortDirectionLabel(rule.field, 'asc')}
                          </option>
                        </select>

                        <div className="ml-auto flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveSortRule(idx, -1)}
                            disabled={idx === 0}
                            title="เลื่อนขึ้นความสำคัญก่อนหน้า"
                            aria-label="เลื่อนขึ้น"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35"
                          >
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSortRule(idx, 1)}
                            disabled={idx === sortRules.length - 1}
                            title="เลื่อนลงความสำคัญถัดไป"
                            aria-label="เลื่อนลง"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#E5E7EB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-35"
                          >
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSortRule(idx)}
                            title={sortRules.length <= 1 ? 'คืนค่าลำดับที่' : 'ลบเงื่อนไขนี้'}
                            aria-label="ลบเงื่อนไข"
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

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
                      hasStateEditsRef.current = true;
                      setIncludeSection73(next);
                      setApplySection73Criteria(next);
                      recordLog({
                        action_type: 'section_73_toggle',
                        summary: next
                          ? 'เปิดนำเกณฑ์ข้อ 7.3 มารวมคิดในอัตราเสริม'
                          : 'ปิดการนำเกณฑ์ข้อ 7.3 มาคำนวณ',
                        details: { includeSection73: next, applySection73Criteria: next },
                      });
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
                      onChange={(e) => {
                        const next = e.target.checked;
                        hasStateEditsRef.current = true;
                        setApplySection73Criteria(next);
                        recordLog({
                          action_type: 'section_73_toggle',
                          summary: next
                            ? 'เปิดใช้เกณฑ์ข้อ 7.3 อัตโนมัติ (1/2/3 อัตราตามขนาด)'
                            : 'เปลี่ยนเกณฑ์ข้อ 7.3 เป็นกำหนดเอง',
                          details: { includeSection73, applySection73Criteria: next },
                        });
                      }}
                      className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                    />
                    <span>ใช้เกณฑ์อัตโนมัติ (1/2/3 อัตราตามขนาด)</span>
                  </label>
                )}
              </div>

              <span className="text-xs text-[#6B7280]">
                {isRawView
                  ? 'กำลังดูข้อมูลจริงตาม จ.18 ต้นฉบับ (ยังไม่รวมจำลองและตัดโอน)'
                  : 'ลากเส้นขอบขวาของหัวคอลัมน์เพื่อปรับขนาด · ' +
                    (includeSection73
                      ? applySection73Criteria
                        ? 'นำเกณฑ์ข้อ 7.3 (1/2/3 อัตรา) เทียบกับอัตราเสริมแล้ว'
                        : 'เกณฑ์ข้อ 7.3 กำหนดเอง'
                      : 'ไม่ใช้เกณฑ์ข้อ 7.3')}
              </span>
            </div>
          </div>
        )}

        {/* Origin -> Destination Transfer Summary Banner */}
        {effectiveTransfers.length > 0 && (
          <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/65 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTransferSummaryBanner((prev) => !prev)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] hover:underline"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  เส้นทางตัดโอนตำแหน่งงวดนี้ (ต้นทาง → ปลายทาง): {formatNumber(effectiveTransfers.length)} รายการ (รวม{' '}
                  {formatNumber(effectiveTransfers.reduce((sum, t) => sum + t.quantity, 0))} อัตรา)
                </span>
                {showTransferSummaryBanner ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {!isRoundPreview && (
                <button
                  type="button"
                  onClick={() => openTransferModalForSchool(null)}
                  className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap"
                >
                  {isStaffAuthenticated ? 'จัดการ / เพิ่มรายการตัดโอน →' : 'ดูรายละเอียดตัดโอนทั้งหมด →'}
                </button>
              )}
            </div>
            {showTransferSummaryBanner && (
              <div className="mt-2 grid grid-cols-1 gap-1.5 md:grid-cols-2">
                {effectiveTransfers.map((t) => (
                  <div
                    key={`banner-tx-${t.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#DBEAFE] bg-white px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-[#B45309]">
                        {t.fromSchoolCode === EXTERNAL_DISTRICT_CODE
                          ? `[จากเขตอื่น] ${t.fromSchoolName}`
                          : t.fromSchoolName}
                      </span>
                      <span className="mx-1.5 font-bold text-[#1E3A8A]">→</span>
                      <span className="font-semibold text-[#0F766E]">
                        {t.toSchoolCode === EXTERNAL_DISTRICT_CODE
                          ? `[ไปเขตอื่น] ${t.toSchoolName}`
                          : t.toSchoolName}
                      </span>
                      {t.note && <span className="ml-1.5 text-[#6B7280]">({t.note})</span>}
                    </div>
                    <div className="shrink-0 font-mono-num font-semibold text-[#1E3A8A]">
                      {TRANSFER_POSITION_LABELS[t.positionType]} {formatNumber(t.quantity)} อัตรา
                      {t.positionNumbers && t.positionNumbers.length > 0
                        ? ` · เลขที่ ${t.positionNumbers.join(', ')}`
                        : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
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
              className={`table-fixed border-collapse text-left ${getTableGridBorderClass(
                borderThickness
              )}`}
              style={{
                width: `${totalTableWidth}px`,
                minWidth: '100%',
                fontSize: `${fontSizePx}px`,
                zoom: tableZoom / 100,
              }}
            >
              <colgroup>
                {visibleColKeys.map((colKey) => (
                  <col key={colKey} style={{ width: `${getColWidth(colKey)}px` }} />
                ))}
              </colgroup>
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
                    colSpan={showPctJ18Col ? 6 : 5}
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
                  <th
                    colSpan={showPctRealityCol ? 2 : 1}
                    className="border-r border-[#D1D5DB] bg-[#E2E8F0] px-3 py-2 text-center text-[#111827]"
                  >
                    สภาพจริง
                  </th>
                  {showSpecialAreaCol && (
                    <th
                      colSpan={maxSpecialAreaCols}
                      className="border-r border-[#D1D5DB] bg-[#FEF3C7]/75 px-3 py-2 text-center text-[#92400E]"
                    >
                      {maxSpecialAreaCols > 1
                        ? `ข้อมูลเสริม · พื้นที่พิเศษ (${formatNumber(maxSpecialAreaCols)} คอลัมน์)`
                        : 'ข้อมูลเสริม · พื้นที่พิเศษ'}
                    </th>
                  )}
                  <th className="bg-[#F8FAFC] px-3 py-2 text-center text-[#374151]">
                    หมายเหตุ
                  </th>
                </tr>

                {/* Tier 2: Column Headers (Excel-like draggable right edges) */}
                <tr className="border-b border-[#D1D5DB] bg-[#F8FAFC] text-[#374151]">
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader('seqNo', 'ที่', 'center')}
                    {renderResizeHandle('seq')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader('schoolName', 'โรงเรียน / รหัส', 'left')}
                    {renderResizeHandle('school')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader('district', 'อำเภอ', 'center')}
                    {renderResizeHandle('district')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'studentsCount',
                      <span className="block text-center">
                        จำนวน
                        <br />
                        นักเรียน
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('students')}
                  </th>
                  <th className={`${headerPad} relative border-r border-[#E5E7EB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'classroomsCount',
                      <span className="block text-center">
                        ห้อง
                        <br />
                        ว23
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('rooms')}
                  </th>

                  {/* ฝ่ายบริหาร */}
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualDirector',
                      <span className="block text-center">
                        ผอ.
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('dir')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualDeputy',
                      <span className="block text-center">
                        รอง ผอ.
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('dep')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'adminActual',
                      <span className="block text-center">
                        รวม
                        <br />
                        บริหาร
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('admin')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'criteriaAdmin',
                      <span className="block text-center">
                        เกณฑ์บริหาร
                        <br />
                        (ผอ./รอง)
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('critAdmin')}
                  </th>
                  <th className={`${headerPad} relative border-r border-[#E5E7EB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'diffAdmin',
                      <span className="block text-center">
                        ขาด/เกิน
                        <br />
                        บริหาร
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('diffAdmin')}
                  </th>

                  {/* ครูผู้สอน */}
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'actualTeacher',
                      <span className="block text-center">
                        ครู
                        <br />
                        (ครอง)
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('tea')}
                  </th>
                  <th className={`${headerPad} relative bg-[#FFFBEB] whitespace-nowrap`}>
                    {renderSortHeader(
                      'vacantTeacher',
                      <span className="block text-center text-[#92400E]">
                        ครู
                        <br />
                        (ว่าง)
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('vacTea')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'j18PaidTeacher',
                      <span className="block text-center">
                        รวม
                        <br />
                        ถือจ่าย
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('paidTea')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader(
                      'criteriaTeacher',
                      <span className="block text-center">
                        เกณฑ์ครู
                        <br />
                        ว23
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('critTea')}
                  </th>
                  <th
                    className={`${headerPad} relative ${
                      showPctJ18Col ? '' : 'border-r border-[#E5E7EB]'
                    } whitespace-nowrap`}
                  >
                    {renderSortHeader(
                      'diffTeacher',
                      <span className="block text-center">
                        ขาด/เกิน
                        <br />
                        ครู
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('diffTea')}
                  </th>
                  {showPctJ18Col && (
                    <th className={`${headerPad} relative border-r border-[#E5E7EB] bg-[#F8FAFC] whitespace-nowrap`}>
                      {renderSortHeader(
                        'diffTeacherPct',
                        <span className="block text-center">
                          % ขาด/เกิน
                          <br />
                          (จ.18)
                        </span>,
                        'center'
                      )}
                      {renderResizeHandle('pctJ18')}
                    </th>
                  )}

                  {/* อัตราเสริม (พรก./จ้าง + เกณฑ์ 7.3 เมื่อเปิดใช้) */}
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader('royalDecreeTeacher', 'พรก.', 'center')}
                    {renderResizeHandle('royal')}
                  </th>
                  <th className={`${headerPad} relative whitespace-nowrap`}>
                    {renderSortHeader('contractTeacher', 'อัตราจ้าง', 'center')}
                    {renderResizeHandle('contract')}
                  </th>
                  <th
                    className={`${headerPad} relative ${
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
                    {renderResizeHandle('supp')}
                  </th>

                  {includeSection73 && (
                    <>
                      <th className={`${headerPad} relative whitespace-nowrap`}>
                        {renderSortHeader(
                          'supportCriteria',
                          <span className="block text-center">
                            เกณฑ์
                            <br />
                            ข้อ 7.3
                          </span>,
                          'center'
                        )}
                        {renderResizeHandle('crit73')}
                      </th>
                      <th className={`${headerPad} relative border-r border-[#E5E7EB] whitespace-nowrap`}>
                        {renderSortHeader(
                          'diffSupport',
                          <span className="block text-center">
                            ขาด/เกิน
                            <br />
                            อัตราเสริม
                          </span>,
                          'center'
                        )}
                        {renderResizeHandle('diffSup')}
                      </th>
                    </>
                  )}

                  {/* สภาพจริง */}
                  <th
                    className={`${headerPad} relative ${
                      showPctRealityCol ? '' : 'border-r border-[#E5E7EB]'
                    } bg-[#F1F5F9] whitespace-nowrap`}
                  >
                    {renderSortHeader(
                      'realityTotal',
                      <span className="block text-center">
                        รวมสภาพจริง
                        <br />
                        {effectiveIncludeSection73 ? '(ครู+เสริม-เกณฑ์7.3)' : '(ครู+พรก.+จ้าง)'}
                      </span>,
                      'center'
                    )}
                    {renderResizeHandle('reality')}
                  </th>
                  {showPctRealityCol && (
                    <th className={`${headerPad} relative border-r border-[#E5E7EB] bg-[#F1F5F9] whitespace-nowrap`}>
                      {renderSortHeader(
                        'realityTeacherPct',
                        <span className="block text-center">
                          % สภาพจริง
                          <br />
                          (เทียบ ว23)
                        </span>,
                        'center'
                      )}
                      {renderResizeHandle('pctReality')}
                    </th>
                  )}

                  {/* พื้นที่พิเศษ (ขยายเป็นคอลัมน์ตามจำนวนข้อ เลื่อนดูแนวนอนได้) */}
                  {showSpecialAreaCol &&
                    Array.from({ length: maxSpecialAreaCols }, (_, idx) => {
                      const colKey = `specialArea_${idx}`;
                      return (
                        <th
                          key={colKey}
                          className={`${headerPad} relative border-r border-[#E5E7EB] bg-[#FFFBEB] text-left font-medium text-[#92400E] whitespace-nowrap`}
                        >
                          {renderSortHeader(
                            'specialArea',
                            <span className="text-[#92400E]">พื้นที่พิเศษ {idx + 1}</span>,
                            'left'
                          )}
                          {renderResizeHandle(colKey)}
                        </th>
                      );
                    })}

                  {/* หมายเหตุ / บันทึก */}
                  <th className={`${headerPad} relative bg-[#F8FAFC] text-left font-medium text-[#374151] whitespace-nowrap`}>
                    {renderSortHeader('note', 'หมายเหตุ / บันทึก', 'left')}
                    {renderResizeHandle('note')}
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

                  const activeZebraClass =
                    ZEBRA_COLOR_OPTIONS.find((c) => c.key === zebraColor)?.rowClass ??
                    ZEBRA_COLOR_OPTIONS[0].rowClass;

                  const rowBgClass =
                    isMainOnly || isBranch
                      ? 'bg-[#FEF9C3]/75 hover:bg-[#FEF08A]/65'
                      : isZebra
                        ? activeZebraClass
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
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            {onToggleCompareCode && (
                              <input
                                type="checkbox"
                                checked={compareCodes.includes(data.schoolCode)}
                                onChange={() => onToggleCompareCode(data.schoolCode)}
                                onClick={(e) => e.stopPropagation()}
                                title="เลือกเพื่อเปรียบเทียบโรงเรียน"
                                aria-label={`เลือก ${data.schoolName} เพื่อเปรียบเทียบ`}
                                className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-[#D1D5DB] text-[#1E3A8A]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectSchool(data.record)}
                              className="min-w-0 text-left group"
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
                                {data.transferOutCount > 0 && (
                                  <span className="ml-1.5 font-semibold text-[#B45309]">
                                    · โอนออก -{data.transferOutCount}
                                  </span>
                                )}
                                {data.transferInCount > 0 && (
                                  <span className="ml-1.5 font-semibold text-[#0F766E]">
                                    · รับโอน +{data.transferInCount}
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>

                          {!isRawView && (data.diffTeacher > 0 || data.diffAdmin > 0 || data.diffTotal > 0) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const targetCode = isGroupSummary
                                  ? rowItem.main.diffTeacher > 0 || rowItem.main.diffAdmin > 0
                                    ? rowItem.main.schoolCode
                                    : rowItem.branches.find(
                                        (b) => b.diffTeacher > 0 || b.diffAdmin > 0
                                      )?.schoolCode ?? rowItem.main.schoolCode
                                  : data.schoolCode;
                                openTransferModalForSchool(targetCode);
                              }}
                              title="ตัดโอนตำแหน่งที่เกินเกณฑ์ไปยังโรงเรียนอื่น"
                              className="shrink-0 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] whitespace-nowrap"
                            >
                              ตัดโอน
                            </button>
                          )}
                        </div>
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
                      <td
                        className={`${cellPad} text-center font-mono-num font-semibold text-[#111827]`}
                        title={
                          data.vacantAdmin > 0
                            ? `รวมถือจ่ายบริหาร ${data.j18PaidAdmin} (ครอง ${data.adminActual} + ว่าง ${data.vacantAdmin})`
                            : undefined
                        }
                      >
                        {formatNumber(data.adminActual)}
                        {data.vacantAdmin > 0 && (
                          <span className="ml-1 text-[11px] font-medium text-[#D97706]">
                            (+ว่าง{data.vacantAdmin})
                          </span>
                        )}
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
                        title={`ถือจ่ายบริหาร ${data.j18PaidAdmin} − เกณฑ์บริหาร ${data.criteriaAdmin}`}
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
                      <td className={`${cellPad} text-center ${getVacantCellStyle(data.vacantTeacher)}`}>
                        {renderEditableNumericCell(data, 'vacant_teacher', data.vacantTeacher, {
                          editable: canEditRow,
                          bold: data.vacantTeacher > 0,
                          textClass:
                            data.vacantTeacher >= 2
                              ? 'text-[#78350F] font-bold'
                              : data.vacantTeacher > 0
                                ? 'text-[#92400E] font-bold'
                                : 'text-[#9CA3AF]',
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
                        title={`รวมถือจ่าย ${data.j18PaidTeacher} − เกณฑ์ครู ว23 ${data.criteriaTeacher}`}
                        className={`${cellPad} ${
                          showPctJ18Col ? '' : 'border-r border-[#E5E7EB]'
                        } text-center font-mono-num ${getDiffCellStyle(data.diffTeacher)}`}
                      >
                        {formatSigned(data.diffTeacher)}
                      </td>
                      {showPctJ18Col && (
                        <td
                          title={`ขาด/เกินครู (${formatSigned(data.diffTeacher)}) ÷ เกณฑ์ครู ว23 (${data.criteriaTeacher}) × 100`}
                          className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num ${getPctCellStyle(
                            data.diffTeacherPct
                          )}`}
                        >
                          {formatPctSigned(data.diffTeacherPct)}
                        </td>
                      )}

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
                        className={`${cellPad} ${
                          showPctRealityCol ? '' : 'border-r border-[#E5E7EB]'
                        } text-center font-mono-num ${getDiffCellStyle(data.realityTotal)}`}
                      >
                        {formatSigned(data.realityTotal)}
                      </td>
                      {showPctRealityCol && (
                        <td
                          title={`รวมสภาพจริง (${formatSigned(data.realityTotal)}) ÷ เกณฑ์ครู ว23 (${data.criteriaTeacher}) × 100`}
                          className={`${cellPad} border-r border-[#E5E7EB] text-center font-mono-num ${getPctCellStyle(
                            data.realityTeacherPct
                          )}`}
                        >
                          {formatPctSigned(data.realityTeacherPct)}
                        </td>
                      )}

                      {/* พื้นที่พิเศษ (ขยายเป็นคอลัมน์ตามจำนวนข้อ เลื่อนดูแนวนอนได้) */}
                      {showSpecialAreaCol &&
                        (() => {
                          const targetCode = isGroupSummary
                            ? rowItem.main.schoolCode
                            : data.schoolCode;
                          const targetName = isGroupSummary
                            ? rowItem.main.schoolName
                            : data.schoolName;
                          const rowScopeCodes = isGroupSummary
                            ? [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)]
                            : [data.schoolCode];
                          const flatItems = getFlatSpecialAreaItems(rowScopeCodes);
                          const canEditSpecial = isStaffAuthenticated && !isRawView && !isRoundPreview;

                          return Array.from({ length: maxSpecialAreaCols }, (_, idx) => {
                            const itemText = flatItems[idx];
                            const isFirstEmptySlot = idx === flatItems.length;

                            return (
                              <td
                                key={`sa-col-${data.schoolCode}-${idx}`}
                                className={`${cellPad} border-r border-[#E5E7EB] align-middle text-left`}
                              >
                                {itemText ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSpecialAreaModalTarget({
                                        schoolCode: targetCode,
                                        schoolName: targetName,
                                      });
                                    }}
                                    title={
                                      canEditSpecial
                                        ? `${itemText} (คลิกเพื่อแก้ไขรายการพื้นที่พิเศษ)`
                                        : itemText
                                    }
                                    className="group flex w-full items-center justify-between gap-1.5 rounded px-1 py-0.5 text-left text-xs text-[#111827] hover:bg-[#FEF3C7]/60"
                                  >
                                    <span className="line-clamp-2 leading-snug">{itemText}</span>
                                    {canEditSpecial && (
                                      <Edit3
                                        className="h-3 w-3 shrink-0 text-[#B45309] opacity-0 transition-opacity group-hover:opacity-100"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </button>
                                ) : isFirstEmptySlot && !isRoundPreview ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSpecialAreaModalTarget({
                                        schoolCode: targetCode,
                                        schoolName: targetName,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] font-medium text-[#B45309] hover:bg-[#FEF3C7]/60 hover:text-[#92400E]"
                                  >
                                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {idx === 0
                                        ? canEditSpecial
                                          ? '+ กรอกพื้นที่พิเศษ'
                                          : '—'
                                        : canEditSpecial
                                          ? `+ เพิ่มข้อ ${idx + 1}`
                                          : '—'}
                                    </span>
                                  </button>
                                ) : (
                                  <div className="text-center text-xs text-[#D1D5DB]">—</div>
                                )}
                              </td>
                            );
                          });
                        })()}

                      {/* หมายเหตุ / บันทึก */}
                      <td className={`${cellPad} align-top text-left`}>
                        {(() => {
                          const targetNoteCode = isGroupSummary
                            ? rowItem.main.schoolCode
                            : data.schoolCode;
                          const targetNoteName = isGroupSummary
                            ? rowItem.main.schoolName
                            : data.schoolName;
                          const rowScopeCodes = isGroupSummary
                            ? [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)]
                            : [data.schoolCode];
                          const { transferLines, customNotes } = getNoteDisplayForCodes(rowScopeCodes);
                          const isEditingNote =
                            !isRoundPreview && editingNoteCell?.schoolCode === targetNoteCode;

                          if (isEditingNote) {
                            return (
                              <textarea
                                rows={2}
                                autoFocus
                                maxLength={500}
                                value={editingNoteCell.draft}
                                onChange={(e) =>
                                  setEditingNoteCell((prev) =>
                                    prev ? { ...prev, draft: e.target.value } : null
                                  )
                                }
                                onBlur={commitNoteEdit}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    commitNoteEdit();
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditingNoteCell(null);
                                  }
                                }}
                                placeholder="พิมพ์หมายเหตุ..."
                                className="w-full rounded border border-[#1E3A8A] bg-white px-2 py-1 text-xs text-[#111827] focus:outline-none"
                              />
                            );
                          }

                          return (
                            <div className="space-y-1 text-xs leading-snug">
                              {transferLines.map((line) => (
                                <div
                                  key={line.id}
                                  className={
                                    line.dir === 'out'
                                      ? 'font-medium text-[#B45309]'
                                      : 'font-medium text-[#0F766E]'
                                  }
                                >
                                  {line.text}
                                  {line.note ? (
                                    <span className="font-normal text-[#4B5563]">
                                      {' '}
                                      · {line.note}
                                    </span>
                                  ) : null}
                                </div>
                              ))}
                              {customNotes.map((cn) => (
                                <div key={cn.code} className="text-[#111827]">
                                  {isGroupSummary && cn.code !== rowItem.main.schoolCode ? (
                                    <span className="font-medium text-[#6B7280]">
                                      ({cn.schoolName}):{' '}
                                    </span>
                                  ) : null}
                                  <span>{cn.text}</span>
                                </div>
                              ))}
                              {isStaffAuthenticated && !isRawView && !isRoundPreview && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingNoteCell({
                                      schoolCode: targetNoteCode,
                                      schoolName: targetNoteName,
                                      draft: schoolNotes[targetNoteCode] ?? '',
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-[#6B7280] hover:text-[#1E3A8A] hover:underline"
                                >
                                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                                  <span>
                                    {schoolNotes[targetNoteCode] ? 'แก้ไขบันทึก' : 'เขียนหมายเหตุ'}
                                  </span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot className="sticky bottom-0 z-20 bg-[#DBEAFE] shadow-[0_-2px_0_0_#1E3A8A]">
                <tr className="font-semibold text-[#0F172A]">
                  <td colSpan={2} className="bg-[#DBEAFE] px-3 py-3 text-[#1E3A8A]">
                    รวมทั้งหมด ({formatNumber(computedSchools.length)} โรงเรียน)
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center text-[#334155]">—</td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.students)}
                  </td>
                  <td className="border-r border-[#93C5FD] bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.rooms)}
                  </td>

                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num whitespace-nowrap">
                    {formatNumber(grandTotals.dir)}
                    {grandTotals.vacDir > 0 && (
                      <span className="ml-1 text-[11px] font-medium text-[#B45309]">
                        (+ว่าง{grandTotals.vacDir})
                      </span>
                    )}
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num whitespace-nowrap">
                    {formatNumber(grandTotals.dep)}
                    {grandTotals.vacDep > 0 && (
                      <span className="ml-1 text-[11px] font-medium text-[#B45309]">
                        (+ว่าง{grandTotals.vacDep})
                      </span>
                    )}
                  </td>
                  <td
                    className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num whitespace-nowrap"
                    title={
                      grandTotals.vacAdmin > 0
                        ? `รวมถือจ่ายบริหาร ${grandTotals.admin + grandTotals.vacAdmin} (ครอง ${grandTotals.admin} + ว่าง ${grandTotals.vacAdmin})`
                        : undefined
                    }
                  >
                    {formatNumber(grandTotals.admin)}
                    {grandTotals.vacAdmin > 0 && (
                      <span className="ml-1 text-[11px] font-medium text-[#B45309]">
                        (+ว่าง{grandTotals.vacAdmin})
                      </span>
                    )}
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num whitespace-nowrap">
                    {formatNumber(grandTotals.critAdmin)}{' '}
                    <span className="font-normal text-[#334155]">
                      ({grandTotals.critDir}/{grandTotals.critDep})
                    </span>
                  </td>
                  <td
                    className={`border-r border-[#93C5FD] px-2.5 py-3 text-center font-mono-num ${getFooterDiffCellStyle(
                      grandTotals.diffAdmin
                    )}`}
                  >
                    {formatSigned(grandTotals.diffAdmin)}
                  </td>

                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.tea)}
                  </td>
                  <td
                    className={`px-2.5 py-3 text-center font-mono-num ${
                      grandTotals.vacTea > 0
                        ? 'bg-[#FDE68A] text-[#78350F] font-bold'
                        : 'bg-[#DBEAFE] text-[#4B5563]'
                    }`}
                  >
                    {formatNumber(grandTotals.vacTea)}
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.paidTea)}
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.critTea)}
                  </td>
                  <td
                    className={`${
                      showPctJ18Col ? '' : 'border-r border-[#93C5FD]'
                    } px-2.5 py-3 text-center font-mono-num ${getFooterDiffCellStyle(
                      grandTotals.diffTea
                    )}`}
                  >
                    {formatSigned(grandTotals.diffTea)}
                  </td>
                  {showPctJ18Col && (
                    <td
                      className={`border-r border-[#93C5FD] px-2.5 py-3 text-center font-mono-num ${getFooterDiffCellStyle(
                        grandTotals.diffTea
                      )}`}
                    >
                      {formatPctSigned(
                        grandTotals.critTea > 0
                          ? Number(((grandTotals.diffTea / grandTotals.critTea) * 100).toFixed(1))
                          : 0
                      )}
                    </td>
                  )}

                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.royal)}
                  </td>
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                    {formatNumber(grandTotals.contract)}
                  </td>
                  <td
                    className={`${
                      includeSection73 ? '' : 'border-r border-[#93C5FD]'
                    } bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num text-[#0F766E]`}
                  >
                    {formatNumber(grandTotals.supp)}
                  </td>

                  {includeSection73 && (
                    <>
                      <td className="bg-[#DBEAFE] px-2.5 py-3 text-center font-mono-num">
                        {formatNumber(grandTotals.supCrit)}
                      </td>
                      <td
                        className={`border-r border-[#93C5FD] px-2.5 py-3 text-center font-mono-num ${getFooterDiffCellStyle(
                          grandTotals.diffSup
                        )}`}
                      >
                        {formatSigned(grandTotals.diffSup)}
                      </td>
                    </>
                  )}

                  <td
                    className={`${
                      showPctRealityCol ? '' : 'border-r border-[#93C5FD]'
                    } px-2.5 py-3 text-center font-mono-num font-bold ${getFooterDiffCellStyle(
                      grandTotals.reality
                    )}`}
                  >
                    {formatSigned(grandTotals.reality)}
                  </td>
                  {showPctRealityCol && (
                    <td
                      className={`border-r border-[#93C5FD] px-2.5 py-3 text-center font-mono-num font-bold ${getFooterDiffCellStyle(
                        grandTotals.reality
                      )}`}
                    >
                      {formatPctSigned(
                        grandTotals.critTea > 0
                          ? Number(((grandTotals.reality / grandTotals.critTea) * 100).toFixed(1))
                          : 0
                      )}
                    </td>
                  )}
                  {showSpecialAreaCol && (
                    <td
                      colSpan={maxSpecialAreaCols}
                      className="border-r border-[#93C5FD] bg-[#FEF3C7]/60 px-2.5 py-3 text-center text-xs font-medium text-[#92400E]"
                    >
                      {specialAreaSchoolsCount > 0
                        ? `พื้นที่พิเศษ ${formatNumber(specialAreaSchoolsCount)} ร.ร.${
                            maxSpecialAreaCols > 1
                              ? ` (สูงสุด ${formatNumber(maxSpecialAreaCols)} ข้อ)`
                              : ''
                          }`
                        : '—'}
                    </td>
                  )}
                  <td className="bg-[#DBEAFE] px-2.5 py-3 text-left text-xs font-medium text-[#1E3A8A]">
                    {effectiveTransfers.length > 0
                      ? `ตัดโอนรวม ${formatNumber(effectiveTransfers.length)} รายการ (${formatNumber(
                          effectiveTransfers.reduce((sum, t) => sum + t.quantity, 0)
                        )} อัตรา)`
                      : '—'}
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
                      บริหาร {data.adminActual}
                      {data.vacantAdmin > 0 ? ` (+ว่าง${data.vacantAdmin})` : ''}/{data.criteriaAdmin} (
                      {formatSigned(data.diffAdmin)})
                    </span>
                    <span>
                      ครูถือจ่าย {data.j18PaidTeacher}/{data.criteriaTeacher} ({formatSigned(data.diffTeacher)}
                      {showPctJ18Col ? ` · ${formatPctSigned(data.diffTeacherPct)}` : ''})
                    </span>
                    {data.vacantTeacher > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-num ${getVacantCellStyle(
                          data.vacantTeacher
                        )}`}
                      >
                        ครูว่าง {formatNumber(data.vacantTeacher)}
                      </span>
                    )}
                    {showPctRealityCol && (
                      <span className={`rounded px-1.5 py-0.5 font-mono-num ${getPctCellStyle(data.realityTeacherPct)}`}>
                        สภาพจริง {formatPctSigned(data.realityTeacherPct)}
                      </span>
                    )}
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
                    {(data.diffTeacher > 0 || data.diffAdmin > 0 || data.diffTotal > 0) && (
                      <button
                        type="button"
                        onClick={() =>
                          openTransferModalForSchool(
                            isGroupSummary ? rowItem.main.schoolCode : data.schoolCode
                          )
                        }
                        className="font-medium text-[#0F766E] underline"
                      >
                        ตัดโอนตำแหน่ง
                      </button>
                    )}
                  </div>
                  {(() => {
                    const mobileCodes = isGroupSummary
                      ? [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)]
                      : [data.schoolCode];
                    const { transferLines, customNotes } = getNoteDisplayForCodes(mobileCodes);
                    const specialEntries = showSpecialAreaCol
                      ? getSpecialAreaDisplayForCodes(mobileCodes)
                      : [];
                    if (
                      transferLines.length === 0 &&
                      customNotes.length === 0 &&
                      !showSpecialAreaCol
                    ) {
                      return null;
                    }
                    return (
                      <div className="mt-2 space-y-1 border-t border-[#F3F4F6] pt-1.5 text-xs">
                        {showSpecialAreaCol && (
                          <div className="rounded bg-[#FFFBEB] px-2 py-1.5 text-[#92400E]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold">พื้นที่พิเศษ:</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSpecialAreaModalTarget({
                                    schoolCode: isGroupSummary
                                      ? rowItem.main.schoolCode
                                      : data.schoolCode,
                                    schoolName: isGroupSummary
                                      ? rowItem.main.schoolName
                                      : data.schoolName,
                                  })
                                }
                                className="font-medium underline"
                              >
                                {specialEntries.length > 0 ? 'แก้ไข/ดูข้อ' : '+ เพิ่มข้อ'}
                              </button>
                            </div>
                            {specialEntries.map((entry) => (
                              <ol key={`msa-${entry.code}`} className="mt-1 space-y-0.5 text-[#111827]">
                                {entry.items.map((txt, idx) => (
                                  <li key={`${entry.code}-${idx}`}>
                                    {idx + 1}. {txt}
                                  </li>
                                ))}
                              </ol>
                            ))}
                          </div>
                        )}
                        {transferLines.map((line) => (
                          <p
                            key={line.id}
                            className={
                              line.dir === 'out'
                                ? 'font-medium text-[#B45309]'
                                : 'font-medium text-[#0F766E]'
                            }
                          >
                            {line.text}
                            {line.note ? ` · ${line.note}` : ''}
                          </p>
                        ))}
                        {customNotes.map((cn) => (
                          <p key={cn.code} className="text-[#374151]">
                            หมายเหตุ: {cn.text}
                          </p>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              );
            })}

            <div className="border-t-2 border-[#1E3A8A] bg-[#DBEAFE] px-4 py-3.5 text-xs text-[#0F172A]">
              <div className="flex items-center justify-between font-semibold text-[#1E3A8A]">
                <span>รวมทั้งหมด ({formatNumber(computedSchools.length)} โรงเรียน)</span>
                <span className={`rounded px-1.5 py-0.5 font-mono-num ${getFooterDiffCellStyle(grandTotals.reality)}`}>
                  รวมสภาพจริง {formatSigned(grandTotals.reality)}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[#1E293B] tabular-nums">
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

      <PositionTransferModal
        isOpen={isTransferOpen}
        onClose={() => {
          setIsTransferOpen(false);
          setPendingTransferEdit(null);
          setTransferPreselectCode(null);
        }}
        periodLabel={periodLabel}
        schools={allPeriodComputedSchools}
        transfers={transfers}
        positionNumbers={positionNumbers}
        schoolNotes={effectiveSchoolNotes}
        initialFromCode={transferPreselectCode}
        pendingEdit={pendingTransferEdit}
        onFallbackSimOnly={
          pendingTransferEdit
            ? () => {
                updateSimField(
                  pendingTransferEdit.schoolCode,
                  pendingTransferEdit.field,
                  pendingTransferEdit.nextValue,
                  pendingTransferEdit.schoolName,
                  pendingTransferEdit.prevValue
                );
                setPendingTransferEdit(null);
                setIsTransferOpen(false);
              }
            : undefined
        }
        onCreateTransfer={handleCreateTransfer}
        onRegisterInboundPositions={onRegisterInboundPositions}
        onUpdateTransferNote={handleUpdateTransferNote}
        onDeleteTransfer={handleDeleteTransfer}
        onClearAllTransfers={handleClearAllTransfers}
        onOpenPositionRegistry={onOpenPositionRegistry}
        onViewDestinationSchool={onViewDestinationSchool}
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={onRequireStaffAuth}
      />

      <SpecialAreaModal
        isOpen={Boolean(specialAreaModalTarget)}
        onClose={() => setSpecialAreaModalTarget(null)}
        schoolCode={specialAreaModalTarget?.schoolCode ?? ''}
        schoolName={specialAreaModalTarget?.schoolName ?? ''}
        initialItems={
          specialAreaModalTarget
            ? effectiveSpecialAreas[specialAreaModalTarget.schoolCode] ?? []
            : []
        }
        onSaveItems={handleSaveSpecialAreas}
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={onRequireStaffAuth}
        readOnly={isRoundPreview || isRawView}
      />

      <MeetingRoundsModal
        isOpen={isRoundsOpen}
        onClose={() => setIsRoundsOpen(false)}
        periodId={selectedPeriodId}
        periodLabel={periodLabel}
        currentSnapshot={{
          simOverrides,
          uiSettings: {
            fontSizePx,
            tableZoom,
            borderThickness,
            density,
            zebraStripes,
            zebraColor,
            sortRules,
            includeSection73,
            applySection73Criteria,
            colWidths,
            schoolNotes,
            showSpecialAreaCol,
            showPctJ18Col,
            showPctRealityCol,
          },
          transfers,
          specialAreas,
          totalsSummary: {
            schoolsCount: computedSchools.length,
            studentsCount: grandTotals.students,
            diffTeacher: grandTotals.diffTea,
            diffAdmin: grandTotals.diffAdmin,
            realityTotal: grandTotals.reality,
            transfersCount: transfers.length,
            transfersSeats: transfers.reduce((sum, t) => sum + t.quantity, 0),
            specialAreaSchoolsCount,
          },
        }}
        activeRoundId={activeRoundPreview?.id ?? null}
        onPreviewRound={(round) => setActiveRoundPreview(round)}
        onRoundsCountChange={(count) => setRoundsCount(count)}
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={onRequireStaffAuth}
        supabaseStatus={supabaseStatus}
        onOpenSetup={onOpenSetup}
      />

      <ActivityLogDrawer
        isOpen={isLogOpen}
        onClose={() => setIsLogOpen(false)}
        periodId={selectedPeriodId}
        periodLabel={periodLabel}
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={onRequireStaffAuth}
        onOpenSetup={onOpenSetup}
      />
    </section>
  );
}
