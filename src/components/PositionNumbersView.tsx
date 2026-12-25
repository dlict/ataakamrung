import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileSpreadsheet,
  History,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ActivityLogDrawer } from './ActivityLogDrawer';
import type { SchoolStaffingRecord, SupabaseStatus } from '../types/staffing';
import { parseJsonResponse, staffFetch } from '../utils/api';
import { formatNumber, formatSigned } from '../utils/formatters';
import {
  buildTransferAdjustmentsMap,
  computeOverallSchool,
  TRANSFER_POSITION_LABELS,
  type ComputedOverallSchool,
  type OverallSimulationOverride,
  type PositionTransfer,
  type TransferPositionType,
} from '../utils/overallStaffingModel';
import {
  applyOverallOverrideToRecord,
  buildIncomingTransferLookup,
  buildMissingJ18ScaffoldItems,
  buildOutgoingTransferLookup,
  buildPositionVerificationSignature,
  classifyInternalTransferSync,
  computeSchoolPositionReconciliation,
  computeVerificationSummary,
  DEFAULT_TITLES_BY_CATEGORY,
  DISTRICT_OFFICE_CODE,
  DISTRICT_OFFICE_NAME,
  findIncomingTransferForItem,
  findOutgoingTransferForItem,
  getPositionVerificationState,
  mapPositionItemToTransferType,
  parsePayrollPositionNumbersCsv,
  POSITION_CATEGORIES_ORDER,
  POSITION_CATEGORY_LABELS,
  POSITION_CATEGORY_SHORT_LABELS,
  POSITION_GROUP_TABS,
  type PayrollCsvParseResult,
  type PositionCategory,
  type PositionCategoryGroup,
  type PositionStatus,
  type PositionVerificationRecord,
  type SchoolPositionItem,
  type SchoolPositionReconciliation,
} from '../utils/positionNumbersModel';
import { exportPositionNumbersExcel } from '../utils/positionNumbersExcelExport';

interface PositionNumbersViewProps {
  records: SchoolStaffingRecord[];
  periodId?: string;
  periodLabel: string;
  positionNumbers: SchoolPositionItem[];
  loading: boolean;
  saving: boolean;
  saveError: string;
  transfers: PositionTransfer[];
  simOverrides?: Record<string, OverallSimulationOverride>;
  schoolNotes?: Record<string, string>;
  supabaseStatus: SupabaseStatus | null;
  onReplacePositionNumbers: (
    nextItems: SchoolPositionItem[],
    logEntry?: {
      action_type: string;
      school_code?: string;
      school_name?: string;
      summary: string;
      details?: Record<string, unknown>;
    }
  ) => void;
  onImportPayrollPositions?: (payload: {
    items: SchoolPositionItem[];
    replaceScope: 'all' | 'matching_units' | 'merge';
    sourcePeriod: string;
    sourceFilename: string;
    genderSummary?: PayrollCsvParseResult['genderSummary'];
  }) => Promise<{ ok: boolean; importedCount?: number; totalCount?: number; error?: string }>;
  onQuickTransferFromPosition: (preset: {
    fromSchoolCode: string;
    positionType: TransferPositionType;
    positionNo: string;
    positionItemId?: string;
  }) => void;
  onGoToOverallTransfers: () => void;
  onSyncPendingTransfers?: (
    transferIds?: string[]
  ) => Promise<{ ok: boolean; movedCount?: number; error?: string }>;
  onOpenSetup: () => void;
  preferredSchoolCode?: string | null;
  onConsumePreferredSchool?: () => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
}

type SchoolFilterMode = 'all' | 'surplus' | 'has_vacant' | 'incomplete_j18';
type SchoolPositionRoleFilter = 'all' | 'director' | 'deputy' | 'teacher';

const SCHOOL_ROLE_FILTER_OPTIONS: ReadonlyArray<{
  id: SchoolPositionRoleFilter;
  label: string;
}> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'director', label: 'ผอ.' },
  { id: 'deputy', label: 'รอง ผอ.' },
  { id: 'teacher', label: 'ครู' },
];

function getSchoolRoleStatus(
  role: SchoolPositionRoleFilter,
  recon: SchoolPositionReconciliation,
  comp: ComputedOverallSchool | undefined,
  sItems: readonly SchoolPositionItem[]
) {
  if (role === 'director') {
    const expected = recon.directorActual + recon.directorVacant;
    const registered = recon.directorRegistered;
    const vacant = recon.directorVacant;
    const vacantReg = sItems.filter((x) => x.category === 'director' && x.status === 'vacant').length;
    const diff = comp ? comp.actualDirector + comp.vacantDirector - comp.criteriaDirector : 0;
    const hasCriteria = comp ? comp.criteriaDirector > 0 : false;
    return { label: 'ผอ.', expected, registered, vacant, vacantReg, diff, hasAny: expected > 0 || registered > 0 || hasCriteria };
  }
  if (role === 'deputy') {
    const expected = recon.deputyActual + recon.deputyVacant;
    const registered = recon.deputyRegistered;
    const vacant = recon.deputyVacant;
    const vacantReg = sItems.filter((x) => x.category === 'deputy' && x.status === 'vacant').length;
    const diff = comp ? comp.actualDeputy + comp.vacantDeputy - comp.criteriaDeputy : 0;
    const hasCriteria = comp ? comp.criteriaDeputy > 0 : false;
    return { label: 'รอง', expected, registered, vacant, vacantReg, diff, hasAny: expected > 0 || registered > 0 || hasCriteria };
  }
  if (role === 'teacher') {
    const expected = recon.teacherOccupiedJ18 + recon.teacherVacantJ18;
    const registered = recon.teacherOccupiedRegistered + recon.teacherVacantRegistered;
    const vacant = recon.teacherVacantJ18;
    const vacantReg = recon.teacherVacantRegistered;
    const diff = comp ? comp.diffTeacher : 0;
    const hasCriteria = comp ? comp.criteriaTeacher > 0 : false;
    return { label: 'ครู', expected, registered, vacant, vacantReg, diff, hasAny: expected > 0 || registered > 0 || hasCriteria };
  }
  const expected = recon.totalExpectedCore;
  const registered = recon.totalRegisteredCore;
  const vacant = recon.teacherVacantJ18 + recon.directorVacant + recon.deputyVacant;
  const vacantReg =
    recon.teacherVacantRegistered +
    sItems.filter((x) => (x.category === 'director' || x.category === 'deputy') && x.status === 'vacant').length;
  const diff = comp ? comp.diffTeacher : 0;
  return { label: 'ครู', expected, registered, vacant, vacantReg, diff, hasAny: true };
}

function matchesSchoolFilter(
  mode: SchoolFilterMode,
  role: SchoolPositionRoleFilter,
  roleStatus: ReturnType<typeof getSchoolRoleStatus>,
  comp: ComputedOverallSchool | undefined
) {
  if (mode === 'surplus') {
    if (role === 'all') {
      return Boolean(comp && (comp.diffTeacher > 0 || comp.diffAdmin > 0));
    }
    return roleStatus.diff > 0;
  }
  if (mode === 'has_vacant') {
    return roleStatus.vacant > 0 || roleStatus.vacantReg > 0;
  }
  if (mode === 'incomplete_j18') {
    return roleStatus.registered < roleStatus.expected;
  }
  return role === 'all' ? true : roleStatus.hasAny;
}
type PositionStatusFilter =
  | 'all'
  | 'occupied'
  | 'vacant'
  | 'transferred'
  | 'incoming'
  | 'placeholder'
  | 'unverified'
  | 'verified'
  | 'verify_changed'
  | 'verify_issue';

type PositionSortKey =
  | 'default'
  | 'verify'
  | 'positionNo'
  | 'positionTitle'
  | 'schoolName'
  | 'status'
  | 'note';
type SortDirection = 'asc' | 'desc';

function makeUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isPlaceholderPositionNo(posNo: string): boolean {
  return /^(ผอ|ผอว่าง|รองผอ|รองผอว่าง|ครู|ครูว่าง|พรก|จ้าง)-/.test(posNo.trim());
}

const EMPTY_OVERRIDES: Record<string, OverallSimulationOverride> = {};
const EMPTY_SCHOOL_NOTES: Record<string, string> = {};

interface QuickVacantDraftRow {
  rowKey: string;
  schoolCode: string;
  schoolName: string;
  district: string;
  slotIndex: number;
  totalSlots: number;
  positionNo: string;
  directPayNo: string;
  note: string;
}

function getCategoryStyle(category: PositionCategory): string {
  switch (category) {
    case 'director':
    case 'deputy':
      return 'bg-[#EEF2FF] text-[#3730A3] border border-[#C7D2FE]';
    case 'teacher':
      return 'bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]';
    case 'royal_decree':
    case 'contract':
      return 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]';
    case 'district_admin':
    case 'supervisor':
      return 'bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE]';
    default:
      return 'bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]';
  }
}

export function PositionNumbersView({
  records,
  periodId = '',
  periodLabel,
  positionNumbers,
  loading,
  saving,
  saveError,
  transfers,
  simOverrides = EMPTY_OVERRIDES,
  schoolNotes = EMPTY_SCHOOL_NOTES,
  supabaseStatus,
  onReplacePositionNumbers,
  onImportPayrollPositions,
  onQuickTransferFromPosition,
  onGoToOverallTransfers,
  onSyncPendingTransfers,
  onOpenSetup,
  preferredSchoolCode = null,
  onConsumePreferredSchool,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
}: PositionNumbersViewProps) {
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolFilterMode, setSchoolFilterMode] = useState<SchoolFilterMode>('all');
  const [schoolRoleFilter, setSchoolRoleFilter] = useState<SchoolPositionRoleFilter>('all');
  const [selectedSchoolCode, setSelectedSchoolCode] = useState<string>('all');
  const [syncingPending, setSyncingPending] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
    focusSchoolCode?: string;
  } | null>(null);

  const [groupTab, setGroupTab] = useState<PositionCategoryGroup>('all');
  const [posSearch, setPosSearch] = useState('');
  const [posStatusFilter, setPosStatusFilter] = useState<PositionStatusFilter>('all');
  const [posSortKey, setPosSortKey] = useState<PositionSortKey>('default');
  const [posSortDir, setPosSortDir] = useState<SortDirection>('asc');

  function handleTogglePosSort(key: Exclude<PositionSortKey, 'default'>) {
    if (posSortKey !== key) {
      setPosSortKey(key);
      setPosSortDir('asc');
      return;
    }
    if (posSortDir === 'asc') {
      setPosSortDir('desc');
      return;
    }
    setPosSortKey('default');
    setPosSortDir('asc');
  }

  useEffect(() => {
    if (!preferredSchoolCode) return;
    setSelectedSchoolCode(preferredSchoolCode);
    setSchoolFilterMode('all');
    setSchoolRoleFilter('all');
    setSchoolSearch('');
    setGroupTab('all');
    setPosSearch('');
    setPosStatusFilter('all');
    onConsumePreferredSchool?.();
  }, [preferredSchoolCode, onConsumePreferredSchool]);

  // Add / Edit state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addSchoolCode, setAddSchoolCode] = useState('');
  const [addDirectPayNo, setAddDirectPayNo] = useState('');
  const [addPosNo, setAddPosNo] = useState('');
  const [addCategory, setAddCategory] = useState<PositionCategory>('teacher');
  const [addStatus, setAddStatus] = useState<PositionStatus>('occupied');
  const [addTitle, setAddTitle] = useState(DEFAULT_TITLES_BY_CATEGORY.teacher);
  const [addAcademicRank, setAddAcademicRank] = useState('');
  const [addMajor, setAddMajor] = useState('');
  const [addNote, setAddNote] = useState('');
  const [addError, setAddError] = useState('');

  // Inline row edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFocusField, setEditFocusField] = useState<'positionNo' | 'note'>('positionNo');
  const [editDraft, setEditDraft] = useState<{
    directPayNo: string;
    positionNo: string;
    category: PositionCategory;
    status: PositionStatus;
    positionTitle: string;
    academicRank: string;
    majorSubject: string;
    note: string;
  } | null>(null);
  const [editError, setEditError] = useState('');

  // Two-step delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearSchool, setConfirmClearSchool] = useState(false);

  // Payroll import modal
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Payroll CSV import state
  const [payrollFilename, setPayrollFilename] = useState('');
  const [payrollCsvText, setPayrollCsvText] = useState('');
  const [payrollReplaceScope, setPayrollReplaceScope] = useState<'all' | 'matching_units' | 'merge'>('all');
  const [payrollImporting, setPayrollImporting] = useState(false);
  const [payrollImportError, setPayrollImportError] = useState('');
  const [importSuccessNotice, setImportSuccessNotice] = useState('');

  // Export indicator
  const [exporting, setExporting] = useState(false);
  const [scaffoldNotice, setScaffoldNotice] = useState('');

  // Quick batch vacant position entry modal (from amber sync banner)
  const [isQuickVacantOpen, setIsQuickVacantOpen] = useState(false);
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [showStaffingTable, setShowStaffingTable] = useState(true);
  const [verifications, setVerifications] = useState<Record<string, PositionVerificationRecord>>({});
  const [loadingVerifications, setLoadingVerifications] = useState(false);
  const [savingVerification, setSavingVerification] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [verifierName, setVerifierName] = useState<string>(() => {
    try {
      return window.localStorage.getItem('mhs1_position_verifier_name_v1') || '';
    } catch {
      return '';
    }
  });
  const [issueModal, setIssueModal] = useState<{
    item: SchoolPositionItem;
    note: string;
  } | null>(null);
  const [confirmClearVerifySchool, setConfirmClearVerifySchool] = useState(false);

  const loadVerifications = useCallback(async () => {
    setLoadingVerifications(true);
    try {
      const res = await fetch('/api/position-verifications');
      if (!res.ok) return;
      const data = await parseJsonResponse<{
        ready?: boolean;
        verifications?: Record<string, PositionVerificationRecord>;
      }>(res);
      if (data.verifications && typeof data.verifications === 'object') {
        setVerifications(data.verifications);
      }
    } catch {
      // Non-fatal: table remains usable
    } finally {
      setLoadingVerifications(false);
    }
  }, []);

  useEffect(() => {
    loadVerifications();
  }, [loadVerifications]);

  useEffect(() => {
    try {
      if (verifierName.trim()) {
        window.localStorage.setItem('mhs1_position_verifier_name_v1', verifierName.trim());
      } else {
        window.localStorage.removeItem('mhs1_position_verifier_name_v1');
      }
    } catch {
      // ignore
    }
  }, [verifierName]);
  const [quickVacantRows, setQuickVacantRows] = useState<QuickVacantDraftRow[]>([]);
  const [quickVacantSearch, setQuickVacantSearch] = useState('');
  const [quickVacantFilter, setQuickVacantFilter] = useState<'all' | 'active' | 'skipped'>('all');
  const [quickVacantError, setQuickVacantError] = useState('');
  const skippedStorageKey = `mhs1_skipped_quick_vacant_v1::${periodLabel || 'default'}`;
  const [skippedQuickVacantKeys, setSkippedQuickVacantKeys] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem(skippedStorageKey);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
        : new Set();
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(skippedStorageKey);
      if (!raw) {
        setSkippedQuickVacantKeys(new Set());
        return;
      }
      const parsed = JSON.parse(raw);
      setSkippedQuickVacantKeys(
        Array.isArray(parsed)
          ? new Set(parsed.filter((x): x is string => typeof x === 'string'))
          : new Set()
      );
    } catch {
      setSkippedQuickVacantKeys(new Set());
    }
  }, [skippedStorageKey]);

  function persistSkippedQuickVacantKeys(next: Set<string>) {
    setSkippedQuickVacantKeys(next);
    try {
      if (next.size === 0) {
        window.localStorage.removeItem(skippedStorageKey);
      } else {
        window.localStorage.setItem(skippedStorageKey, JSON.stringify(Array.from(next)));
      }
    } catch {
      // Non-fatal
    }
  }

  function toggleSkipQuickVacantRow(rowKey: string) {
    const next = new Set(skippedQuickVacantKeys);
    if (next.has(rowKey)) {
      next.delete(rowKey);
    } else {
      next.add(rowKey);
      setQuickVacantRows((prev) =>
        prev.map((row) =>
          row.rowKey === rowKey ? { ...row, positionNo: '', directPayNo: '' } : row
        )
      );
    }
    setQuickVacantError('');
    persistSkippedQuickVacantKeys(next);
  }

  function restoreAllSkippedQuickVacantRows() {
    setQuickVacantError('');
    persistSkippedQuickVacantKeys(new Set());
  }

  const recordByCode = useMemo(
    () => new Map(records.map((r) => [r.school_code, r])),
    [records]
  );

  const effectiveRecordByCode = useMemo(() => {
    const map = new Map<string, SchoolStaffingRecord>();
    for (const r of records) {
      map.set(r.school_code, applyOverallOverrideToRecord(r, simOverrides[r.school_code]));
    }
    return map;
  }, [records, simOverrides]);

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(transfers),
    [transfers]
  );

  const computedByCode = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeOverallSchool>>();
    for (const r of records) {
      map.set(
        r.school_code,
        computeOverallSchool(
          r,
          simOverrides[r.school_code],
          undefined,
          transferAdjMap.get(r.school_code)
        )
      );
    }
    return map;
  }, [records, simOverrides, transferAdjMap]);

  // Map transferred-out & transferred-in positionNos / directPayNos / ids in active period
  const outgoingTransferLookup = useMemo(
    () => buildOutgoingTransferLookup(transfers),
    [transfers]
  );

  const incomingTransferLookup = useMemo(
    () => buildIncomingTransferLookup(transfers),
    [transfers]
  );

  // Group position numbers by schoolCode
  const itemsBySchoolCode = useMemo(() => {
    const map = new Map<string, SchoolPositionItem[]>();
    for (const item of positionNumbers) {
      const list = map.get(item.schoolCode) ?? [];
      list.push(item);
      map.set(item.schoolCode, list);
    }
    return map;
  }, [positionNumbers]);

  const districtOfficeItems = useMemo(
    () =>
      positionNumbers.filter(
        (x) => x.unitType === 'district_office' || x.schoolCode === DISTRICT_OFFICE_CODE
      ),
    [positionNumbers]
  );

  // School directory with reconciliation status (synced with live simOverrides)
  const searchFilteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return records
      .map((rawRec) => {
        const effectiveRec = effectiveRecordByCode.get(rawRec.school_code) ?? rawRec;
        const sItems = itemsBySchoolCode.get(rawRec.school_code) ?? [];
        const recon = computeSchoolPositionReconciliation(effectiveRec, sItems);
        const rawRecon = computeSchoolPositionReconciliation(rawRec, sItems);
        const comp = computedByCode.get(rawRec.school_code);
        const hasOverride = Boolean(simOverrides[rawRec.school_code]);
        const vacantTotal = recon.teacherVacantJ18 + recon.directorVacant + recon.deputyVacant;
        const overrideDeltaVacant = recon.teacherVacantJ18 - rawRecon.teacherVacantJ18;
        return {
          rec: rawRec,
          effectiveRec,
          sItems,
          recon,
          rawRecon,
          comp,
          hasOverride,
          vacantTotal,
          overrideDeltaVacant,
        };
      })
      .filter(({ rec }) => {
        if (!q) return true;
        const hay = `${rec.school_code} ${rec.school_name} ${rec.district}`.toLowerCase();
        return hay.includes(q);
      });
  }, [
    records,
    effectiveRecordByCode,
    itemsBySchoolCode,
    computedByCode,
    simOverrides,
    schoolSearch,
  ]);

  const schoolRoleCounts = useMemo(() => {
    const countFor = (role: SchoolPositionRoleFilter) => {
      let c = 0;
      for (const entry of searchFilteredSchools) {
        const status = getSchoolRoleStatus(role, entry.recon, entry.comp, entry.sItems);
        if (matchesSchoolFilter(schoolFilterMode, role, status, entry.comp)) {
          c += 1;
        }
      }
      return c;
    };
    return {
      all: countFor('all'),
      director: countFor('director'),
      deputy: countFor('deputy'),
      teacher: countFor('teacher'),
    };
  }, [searchFilteredSchools, schoolFilterMode]);

  const filteredSchoolsList = useMemo(
    () =>
      searchFilteredSchools
        .map((entry) => ({
          ...entry,
          roleStatus: getSchoolRoleStatus(
            schoolRoleFilter,
            entry.recon,
            entry.comp,
            entry.sItems
          ),
        }))
        .filter((entry) =>
          matchesSchoolFilter(
            schoolFilterMode,
            schoolRoleFilter,
            entry.roleStatus,
            entry.comp
          )
        ),
    [searchFilteredSchools, schoolFilterMode, schoolRoleFilter]
  );

  const syncedMismatchSummary = useMemo(() => {
    let schoolsCount = 0;
    let extraVacantUnregistered = 0;
    const missingSlots: Array<{
      rowKey: string;
      schoolCode: string;
      schoolName: string;
      district: string;
      slotIndex: number;
      totalSlots: number;
      defaultNote: string;
    }> = [];
    for (const r of records) {
      if (!simOverrides[r.school_code]) continue;
      const eff = effectiveRecordByCode.get(r.school_code) ?? r;
      const sItems = itemsBySchoolCode.get(r.school_code) ?? [];
      const effRecon = computeSchoolPositionReconciliation(eff, sItems);
      const rawRecon = computeSchoolPositionReconciliation(r, sItems);
      const missingVac = Math.max(0, effRecon.teacherVacantJ18 - effRecon.teacherVacantRegistered);
      const changed =
        effRecon.teacherVacantJ18 !== rawRecon.teacherVacantJ18 ||
        effRecon.teacherOccupiedJ18 !== rawRecon.teacherOccupiedJ18 ||
        effRecon.directorActual !== rawRecon.directorActual ||
        effRecon.deputyActual !== rawRecon.deputyActual ||
        effRecon.royalDecreeJ18 !== rawRecon.royalDecreeJ18 ||
        effRecon.contractJ18 !== rawRecon.contractJ18;
      if (changed) {
        schoolsCount += 1;
        if (effRecon.teacherVacantJ18 > rawRecon.teacherVacantJ18 && missingVac > 0) {
          extraVacantUnregistered += missingVac;
          const noteFromTable = schoolNotes[r.school_code] ?? '';
          for (let i = 0; i < missingVac; i += 1) {
            missingSlots.push({
              rowKey: `${r.school_code}::${i + 1}`,
              schoolCode: r.school_code,
              schoolName: r.school_name,
              district: r.district,
              slotIndex: i + 1,
              totalSlots: missingVac,
              defaultNote: noteFromTable,
            });
          }
        }
      }
    }
    const activeMissingCount = missingSlots.filter(
      (slot) => !skippedQuickVacantKeys.has(slot.rowKey)
    ).length;
    const skippedMissingCount = missingSlots.length - activeMissingCount;
    return {
      schoolsCount,
      extraVacantUnregistered,
      activeMissingCount,
      skippedMissingCount,
      missingSlots,
    };
  }, [records, simOverrides, effectiveRecordByCode, itemsBySchoolCode, schoolNotes, skippedQuickVacantKeys]);

  const isDistrictOfficeSelected = selectedSchoolCode === DISTRICT_OFFICE_CODE;
  const selectedRecord =
    selectedSchoolCode !== 'all' && !isDistrictOfficeSelected
      ? recordByCode.get(selectedSchoolCode)
      : undefined;
  const selectedEffectiveRecord =
    selectedRecord ? effectiveRecordByCode.get(selectedRecord.school_code) ?? selectedRecord : undefined;
  const selectedSchoolItems =
    selectedSchoolCode !== 'all'
      ? itemsBySchoolCode.get(selectedSchoolCode) ?? []
      : positionNumbers;
  const selectedReconciliation = useMemo(
    () =>
      selectedEffectiveRecord
        ? computeSchoolPositionReconciliation(selectedEffectiveRecord, selectedSchoolItems)
        : null,
    [selectedEffectiveRecord, selectedSchoolItems]
  );
  const selectedRawReconciliation = useMemo(
    () =>
      selectedRecord
        ? computeSchoolPositionReconciliation(selectedRecord, selectedSchoolItems)
        : null,
    [selectedRecord, selectedSchoolItems]
  );

  // Global KPI stats (scoped to selected school/unit or all units)
  const kpiStats = useMemo(() => {
    const scopeItems = selectedSchoolCode === 'all' ? positionNumbers : selectedSchoolItems;
    const schoolsWithItems = new Set(
      scopeItems
        .filter((i) => i.unitType !== 'district_office' && i.schoolCode !== DISTRICT_OFFICE_CODE)
        .map((i) => i.schoolCode)
    ).size;
    let director = 0;
    let deputy = 0;
    let teacherOcc = 0;
    let teacherVac = 0;
    let royal = 0;
    let contract = 0;
    let districtAdmin = 0;
    let supervisor = 0;
    let supportOther = 0;
    let transferredMatched = 0;
    let incomingRateCount = 0;

    for (const item of scopeItems) {
      if (item.category === 'director') director += 1;
      else if (item.category === 'deputy') deputy += 1;
      else if (item.category === 'teacher') {
        if (item.status === 'vacant') teacherVac += 1;
        else teacherOcc += 1;
      } else if (item.category === 'royal_decree') royal += 1;
      else if (item.category === 'contract') contract += 1;
      else if (item.category === 'district_admin') districtAdmin += 1;
      else if (item.category === 'supervisor') supervisor += 1;
      else supportOther += 1;

      if (findOutgoingTransferForItem(outgoingTransferLookup, item)) {
        transferredMatched += 1;
      }
    }

    if (selectedSchoolCode === 'all') {
      incomingRateCount = transfers.reduce((sum, t) => sum + t.quantity, 0);
    } else {
      incomingRateCount = transferAdjMap.get(selectedSchoolCode)?.inCount ?? 0;
    }

    return {
      total: scopeItems.length,
      schoolsWithItems,
      director,
      deputy,
      teacherOcc,
      teacherVac,
      royal,
      contract,
      districtAdmin,
      supervisor,
      supportOther,
      transferredMatched,
      incomingRateCount,
    };
  }, [selectedSchoolCode, positionNumbers, selectedSchoolItems, outgoingTransferLookup, transfers, transferAdjMap]);

  const incomingTransfersForScope = useMemo(() => {
    if (selectedSchoolCode === 'all') return transfers;
    return transferAdjMap.get(selectedSchoolCode)?.incoming ?? [];
  }, [selectedSchoolCode, transfers, transferAdjMap]);

  const outgoingTransfersForScope = useMemo(() => {
    if (selectedSchoolCode === 'all') return transfers;
    return transferAdjMap.get(selectedSchoolCode)?.outgoing ?? [];
  }, [selectedSchoolCode, transfers, transferAdjMap]);

  const transferSyncStatus = useMemo(
    () => classifyInternalTransferSync(positionNumbers, transfers),
    [positionNumbers, transfers]
  );

  const selectedComputedSchool = useMemo(() => {
    if (!selectedRecord) return null;
    return computeOverallSchool(
      selectedRecord,
      simOverrides[selectedRecord.school_code],
      undefined,
      transferAdjMap.get(selectedRecord.school_code)
    );
  }, [selectedRecord, simOverrides, transferAdjMap]);

  const verificationSummaryBySchool = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeVerificationSummary>>();
    for (const [code, list] of itemsBySchoolCode.entries()) {
      map.set(code, computeVerificationSummary(list, verifications));
    }
    return map;
  }, [itemsBySchoolCode, verifications]);

  const scopeVerificationSummary = useMemo(
    () => computeVerificationSummary(selectedSchoolItems, verifications),
    [selectedSchoolItems, verifications]
  );

  const selectedVerificationByCategory = useMemo(() => {
    const counts: Record<string, { verified: number; total: number; issue: number; changed: number }> = {
      director: { verified: 0, total: 0, issue: 0, changed: 0 },
      deputy: { verified: 0, total: 0, issue: 0, changed: 0 },
      teacher_occ: { verified: 0, total: 0, issue: 0, changed: 0 },
      teacher_vac: { verified: 0, total: 0, issue: 0, changed: 0 },
      royal_decree: { verified: 0, total: 0, issue: 0, changed: 0 },
      contract: { verified: 0, total: 0, issue: 0, changed: 0 },
    };
    for (const item of selectedSchoolItems) {
      let bucket = '';
      if (item.category === 'director') bucket = 'director';
      else if (item.category === 'deputy') bucket = 'deputy';
      else if (item.category === 'teacher') {
        bucket = item.status === 'vacant' ? 'teacher_vac' : 'teacher_occ';
      } else if (item.category === 'royal_decree') bucket = 'royal_decree';
      else if (item.category === 'contract') bucket = 'contract';
      if (!bucket || !counts[bucket]) continue;
      counts[bucket].total += 1;
      const st = getPositionVerificationState(item, verifications);
      if (st === 'verified') counts[bucket].verified += 1;
      else if (st === 'issue') counts[bucket].issue += 1;
      else if (st === 'changed') counts[bucket].changed += 1;
    }
    return counts;
  }, [selectedSchoolItems, verifications]);

  function showVerificationNotice(kind: 'success' | 'error', message: string) {
    setVerificationNotice({ kind, message });
    window.setTimeout(() => {
      setVerificationNotice((curr) => (curr?.message === message ? null : curr));
    }, 4500);
  }

  async function postVerificationBatch(
    updates: Array<{
      positionId: string;
      status: 'verified' | 'issue' | 'clear';
      note?: string;
      verifiedBy?: string;
      signature?: string;
    }>,
    logEntry: {
      action_type: 'position_verify' | 'position_verify_issue' | 'position_verify_clear';
      school_code?: string;
      school_name?: string;
      summary: string;
      details?: Record<string, unknown>;
    }
  ): Promise<boolean> {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return false;
    }
    if (updates.length === 0) return false;
    setSavingVerification(true);
    try {
      const res = await staffFetch('/api/position-verifications/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates,
          logEntry: {
            ...logEntry,
            period_id: periodId || null,
          },
        }),
      });
      if (res.status === 401) {
        onRequireStaffAuth?.();
        showVerificationNotice('error', 'สิทธิ์เจ้าหน้าที่หมดอายุ กรุณาเข้าสู่ระบบใหม่');
        return false;
      }
      const data = await parseJsonResponse<{
        ok?: boolean;
        verifications?: Record<string, PositionVerificationRecord>;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'บันทึกสถานะการรับรองไม่สำเร็จ');
      }
      if (data.verifications) {
        setVerifications(data.verifications);
      }
      return true;
    } catch (err) {
      showVerificationNotice(
        'error',
        err instanceof Error ? err.message : 'บันทึกสถานะการรับรองไม่สำเร็จ'
      );
      return false;
    } finally {
      setSavingVerification(false);
    }
  }

  async function handleToggleVerifyItem(item: SchoolPositionItem) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    const state = getPositionVerificationState(item, verifications);
    const byName = verifierName.trim() || 'เจ้าหน้าที่';
    const sig = buildPositionVerificationSignature(item);
    if (state === 'verified') {
      const ok = await postVerificationBatch(
        [{ positionId: item.id, status: 'clear' }],
        {
          action_type: 'position_verify_clear',
          school_code: item.schoolCode,
          school_name: item.schoolName,
          summary: `ยกเลิกการรับรองตำแหน่งเลขที่ ${item.positionNo} (${item.schoolName})`,
          details: { positionId: item.id, positionNo: item.positionNo },
        }
      );
      if (ok) {
        showVerificationNotice('success', `ยกเลิกการรับรองเลขที่ ${item.positionNo} แล้ว`);
      }
    } else {
      const ok = await postVerificationBatch(
        [
          {
            positionId: item.id,
            status: 'verified',
            verifiedBy: byName,
            note: '',
            signature: sig,
          },
        ],
        {
          action_type: 'position_verify',
          school_code: item.schoolCode,
          school_name: item.schoolName,
          summary: `${state === 'changed' ? 'รับรองซ้ำหลังแก้ไข' : 'รับรองความถูกต้อง'}ตำแหน่งเลขที่ ${item.positionNo} (${item.schoolName})${item.directPayNo ? ` · จ่ายตรง ${item.directPayNo}` : ''} โดย ${byName}`,
          details: {
            positionId: item.id,
            positionNo: item.positionNo,
            directPayNo: item.directPayNo || '',
            verifiedBy: byName,
            previousState: state,
          },
        }
      );
      if (ok) {
        showVerificationNotice(
          'success',
          `${state === 'changed' ? 'รับรองซ้ำ' : 'รับรอง'}เลขที่ ${item.positionNo} เรียบร้อยแล้ว`
        );
      }
    }
  }

  async function handleSaveIssueNote() {
    if (!issueModal) return;
    const { item, note } = issueModal;
    const trimmed = note.trim();
    if (!trimmed) return;
    const byName = verifierName.trim() || 'เจ้าหน้าที่';
    const sig = buildPositionVerificationSignature(item);
    const ok = await postVerificationBatch(
      [
        {
          positionId: item.id,
          status: 'issue',
          verifiedBy: byName,
          note: trimmed,
          signature: sig,
        },
      ],
      {
        action_type: 'position_verify_issue',
        school_code: item.schoolCode,
        school_name: item.schoolName,
        summary: `แจ้งข้อสังเกตตำแหน่งเลขที่ ${item.positionNo} (${item.schoolName}): "${trimmed}"`,
        details: {
          positionId: item.id,
          positionNo: item.positionNo,
          note: trimmed,
          verifiedBy: byName,
        },
      }
    );
    if (ok) {
      setIssueModal(null);
      showVerificationNotice('success', `บันทึกข้อสังเกตเลขที่ ${item.positionNo} แล้ว`);
    }
  }

  async function handleBulkVerifyScope(targetItems: SchoolPositionItem[], scopeLabel: string) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    const candidates = targetItems.filter(
      (item) => getPositionVerificationState(item, verifications) !== 'verified'
    );
    if (candidates.length === 0) {
      showVerificationNotice('success', 'ตำแหน่งทั้งหมดในรายการนี้รับรองครบแล้วครับ');
      return;
    }
    const byName = verifierName.trim() || 'เจ้าหน้าที่';
    const ok = await postVerificationBatch(
      candidates.map((item) => ({
        positionId: item.id,
        status: 'verified' as const,
        verifiedBy: byName,
        note: '',
        signature: buildPositionVerificationSignature(item),
      })),
      {
        action_type: 'position_verify',
        school_code: selectedSchoolCode !== 'all' ? selectedSchoolCode : '',
        school_name:
          selectedSchoolCode === DISTRICT_OFFICE_CODE
            ? DISTRICT_OFFICE_NAME
            : selectedRecord?.school_name ?? '',
        summary: `รับรองความถูกต้องแบบชุด ${candidates.length} ตำแหน่ง (${scopeLabel}) โดย ${byName}`,
        details: { count: candidates.length, verifiedBy: byName, scopeLabel },
      }
    );
    if (ok) {
      showVerificationNotice(
        'success',
        `รับรองความถูกต้องเรียบร้อยแล้ว ${formatNumber(candidates.length)} ตำแหน่ง`
      );
    }
  }

  async function handleClearVerifyForScope(targetItems: SchoolPositionItem[], scopeLabel: string) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    const candidates = targetItems.filter((item) => Boolean(verifications[item.id]));
    if (candidates.length === 0) {
      setConfirmClearVerifySchool(false);
      return;
    }
    const ok = await postVerificationBatch(
      candidates.map((item) => ({ positionId: item.id, status: 'clear' as const })),
      {
        action_type: 'position_verify_clear',
        school_code: selectedSchoolCode !== 'all' ? selectedSchoolCode : '',
        school_name:
          selectedSchoolCode === DISTRICT_OFFICE_CODE
            ? DISTRICT_OFFICE_NAME
            : selectedRecord?.school_name ?? '',
        summary: `ยกเลิกการรับรอง ${candidates.length} ตำแหน่ง (${scopeLabel})`,
        details: { count: candidates.length, scopeLabel },
      }
    );
    setConfirmClearVerifySchool(false);
    if (ok) {
      showVerificationNotice(
        'success',
        `ยกเลิกการรับรองแล้ว ${formatNumber(candidates.length)} ตำแหน่ง`
      );
    }
  }

  const transferSyncById = useMemo(() => {
    const map = new Map<string, 'ready' | 'moved' | 'needs_selection'>();
    for (const e of transferSyncStatus.readyToMove) map.set(e.transfer.id, 'ready');
    for (const e of transferSyncStatus.alreadyMoved) map.set(e.transfer.id, 'moved');
    for (const e of transferSyncStatus.needsSelection) map.set(e.transfer.id, 'needs_selection');
    return map;
  }, [transferSyncStatus]);

  async function handleRunPendingSync(transferIds?: string[], focusSchoolCode?: string) {
    if (!onSyncPendingTransfers) return;
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    setSyncingPending(true);
    setSyncFeedback(null);
    try {
      const res = await onSyncPendingTransfers(transferIds);
      if (!res.ok) {
        setSyncFeedback({
          kind: 'error',
          message: res.error || 'ซิงค์ย้ายแถวตำแหน่งไม่สำเร็จ',
        });
        return;
      }
      setSyncFeedback({
        kind: 'success',
        message:
          (res.movedCount ?? 0) > 0
            ? `ย้ายแถวตำแหน่งเข้าโรงเรียนปลายทางเรียบร้อยแล้ว ${formatNumber(res.movedCount ?? 0)} อัตรา`
            : 'ข้อมูลปัจจุบันตรงกันแล้ว ไม่มีรายการค้างย้ายเพิ่มเติม',
        focusSchoolCode,
      });
    } finally {
      setSyncingPending(false);
    }
  }

  const groupTabCounts = useMemo(() => {
    const counts: Record<PositionCategoryGroup, number> = {
      all: selectedSchoolItems.length,
      admin: 0,
      teacher: 0,
      supplement: 0,
      district_office: 0,
      support_other: 0,
    };
    for (const item of selectedSchoolItems) {
      if (item.category === 'director' || item.category === 'deputy') counts.admin += 1;
      else if (item.category === 'teacher') counts.teacher += 1;
      else if (item.category === 'royal_decree' || item.category === 'contract') counts.supplement += 1;
      else if (item.category === 'district_admin' || item.category === 'supervisor') {
        counts.district_office += 1;
      } else counts.support_other += 1;
    }
    return counts;
  }, [selectedSchoolItems]);

  const visibleItems = useMemo(() => {
    const allowedCats = new Set(
      POSITION_GROUP_TABS.find((t) => t.id === groupTab)?.categories ?? POSITION_CATEGORIES_ORDER
    );
    const q = posSearch.trim().toLowerCase();

    return selectedSchoolItems
      .filter((item) => {
        if (!allowedCats.has(item.category)) return false;
        const isTxOut = Boolean(findOutgoingTransferForItem(outgoingTransferLookup, item));
        const isTxIn = Boolean(findIncomingTransferForItem(incomingTransferLookup, item));
        if (posStatusFilter === 'occupied' && item.status !== 'occupied') return false;
        if (posStatusFilter === 'vacant' && item.status !== 'vacant') return false;
        if (posStatusFilter === 'transferred' && !isTxOut) return false;
        if (posStatusFilter === 'incoming' && !isTxIn) return false;
        if (posStatusFilter === 'placeholder' && !isPlaceholderPositionNo(item.positionNo)) {
          return false;
        }
        if (
          posStatusFilter === 'unverified' ||
          posStatusFilter === 'verified' ||
          posStatusFilter === 'verify_changed' ||
          posStatusFilter === 'verify_issue'
        ) {
          const vState = getPositionVerificationState(item, verifications);
          if (posStatusFilter === 'unverified' && vState === 'verified') return false;
          if (posStatusFilter === 'verified' && vState !== 'verified') return false;
          if (posStatusFilter === 'verify_changed' && vState !== 'changed') return false;
          if (posStatusFilter === 'verify_issue' && vState !== 'issue') return false;
        }
        if (q) {
          const rec = recordByCode.get(item.schoolCode);
          const vNote = verifications[item.id]?.note ?? '';
          const hay = `${item.directPayNo ?? ''} ${item.positionNo} ${item.schoolCode} ${item.schoolName} ${rec?.district ?? ''} ${item.positionTitle} ${item.academicRank ?? ''} ${item.majorSubject} ${item.note} ${vNote}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const defaultCompare = () => {
          const isDistA = a.unitType === 'district_office' || a.schoolCode === DISTRICT_OFFICE_CODE;
          const isDistB = b.unitType === 'district_office' || b.schoolCode === DISTRICT_OFFICE_CODE;
          const seqA = isDistA ? 0 : recordByCode.get(a.schoolCode)?.seq_no ?? 9999;
          const seqB = isDistB ? 0 : recordByCode.get(b.schoolCode)?.seq_no ?? 9999;
          if (seqA !== seqB) return seqA - seqB;
          const catA = POSITION_CATEGORIES_ORDER.indexOf(a.category);
          const catB = POSITION_CATEGORIES_ORDER.indexOf(b.category);
          if (catA !== catB) return catA - catB;
          return a.positionNo.localeCompare(b.positionNo, 'th', { numeric: true });
        };

        if (posSortKey === 'default') return defaultCompare();

        const dir = posSortDir === 'asc' ? 1 : -1;
        let cmp = 0;

        if (posSortKey === 'verify') {
          const rank: Record<string, number> = {
            issue: 0,
            changed: 1,
            pending: 2,
            verified: 3,
          };
          const va = rank[getPositionVerificationState(a, verifications)] ?? 2;
          const vb = rank[getPositionVerificationState(b, verifications)] ?? 2;
          cmp = (va - vb) * dir;
        } else if (posSortKey === 'positionNo') {
          cmp =
            a.positionNo.localeCompare(b.positionNo, 'th', { numeric: true }) * dir ||
            (a.directPayNo ?? '').localeCompare(b.directPayNo ?? '', 'th', { numeric: true }) * dir;
        } else if (posSortKey === 'positionTitle') {
          const ta = `${a.academicRank ?? ''} ${a.positionTitle} ${a.majorSubject}`.trim();
          const tb = `${b.academicRank ?? ''} ${b.positionTitle} ${b.majorSubject}`.trim();
          cmp = ta.localeCompare(tb, 'th', { numeric: true }) * dir;
        } else if (posSortKey === 'schoolName') {
          cmp = a.schoolName.localeCompare(b.schoolName, 'th', { numeric: true }) * dir;
        } else if (posSortKey === 'status') {
          const getStatusText = (item: SchoolPositionItem) => {
            const base = item.status === 'vacant' ? 'ตำแหน่งว่าง' : 'มีผู้ครอง';
            const txIn = findIncomingTransferForItem(incomingTransferLookup, item);
            const txOut = findOutgoingTransferForItem(outgoingTransferLookup, item);
            const extra = txOut ? `โอนออก ${txOut.toSchoolName}` : txIn ? `รับโอน ${txIn.fromSchoolName}` : '';
            return `${base} ${extra}`.trim();
          };
          cmp = getStatusText(a).localeCompare(getStatusText(b), 'th', { numeric: true }) * dir;
        } else if (posSortKey === 'note') {
          const na = (a.note ?? '').trim();
          const nb = (b.note ?? '').trim();
          if (!na && nb) return 1;
          if (na && !nb) return -1;
          cmp = na.localeCompare(nb, 'th', { numeric: true }) * dir;
        }

        return cmp !== 0 ? cmp : defaultCompare();
      });
  }, [
    selectedSchoolItems,
    groupTab,
    posSearch,
    posStatusFilter,
    posSortKey,
    posSortDir,
    outgoingTransferLookup,
    incomingTransferLookup,
    recordByCode,
    verifications,
  ]);

  const parsedPayrollPreview = useMemo<PayrollCsvParseResult | null>(() => {
    if (!payrollCsvText.trim()) return null;
    return parsePayrollPositionNumbersCsv(payrollCsvText, records);
  }, [payrollCsvText, records]);

  function openAddModal() {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    const defaultSchool =
      selectedSchoolCode !== 'all'
        ? selectedSchoolCode
        : records[0]?.school_code ?? '';
    setAddSchoolCode(defaultSchool);
    setAddDirectPayNo('');
    setAddPosNo('');
    const defaultCat: PositionCategory =
      defaultSchool === DISTRICT_OFFICE_CODE
        ? 'supervisor'
        : groupTab === 'admin'
          ? 'director'
          : groupTab === 'supplement'
            ? 'royal_decree'
            : groupTab === 'district_office'
              ? 'supervisor'
              : groupTab === 'support_other'
                ? 'support'
                : 'teacher';
    setAddCategory(defaultCat);
    setAddStatus('occupied');
    setAddTitle(DEFAULT_TITLES_BY_CATEGORY[defaultCat]);
    setAddAcademicRank('');
    setAddMajor('');
    setAddNote('');
    setAddError('');
    setIsAddOpen(true);
  }

  function handleAddCategoryChange(nextCat: PositionCategory) {
    setAddCategory(nextCat);
    setAddTitle(DEFAULT_TITLES_BY_CATEGORY[nextCat]);
    if (nextCat === 'royal_decree' || nextCat === 'contract') {
      setAddStatus('occupied');
    }
  }

  function handleSaveNewPosition(keepOpen: boolean) {
    const trimmedPosNo = addPosNo.trim();
    const trimmedPayNo = addDirectPayNo.trim();
    const isDistrict = addSchoolCode === DISTRICT_OFFICE_CODE;
    const school = isDistrict ? undefined : recordByCode.get(addSchoolCode);
    if (!isDistrict && !school) {
      setAddError('กรุณาเลือกหน่วยงานหรือโรงเรียน');
      return;
    }
    const targetCode = isDistrict ? DISTRICT_OFFICE_CODE : school!.school_code;
    const targetName = isDistrict ? DISTRICT_OFFICE_NAME : school!.school_name;
    if (!trimmedPosNo) {
      setAddError('กรุณาระบุตำแหน่งเลขที่');
      return;
    }
    const duplicatePay = trimmedPayNo
      ? positionNumbers.find(
          (p) => (p.directPayNo ?? '').trim().toLowerCase() === trimmedPayNo.toLowerCase()
        )
      : undefined;
    if (duplicatePay) {
      setAddError(
        `เลขที่จ่ายตรง "${trimmedPayNo}" ซ้ำกับรายการที่มีอยู่แล้วใน${duplicatePay.schoolName} (ตำแหน่งเลขที่ ${duplicatePay.positionNo})`
      );
      return;
    }

    const newItem: SchoolPositionItem = {
      id: makeUuid(),
      schoolCode: targetCode,
      schoolName: targetName,
      unitType: isDistrict ? 'district_office' : 'school',
      directPayNo: trimmedPayNo,
      positionNo: trimmedPosNo,
      category: addCategory,
      positionTitle: addTitle.trim() || DEFAULT_TITLES_BY_CATEGORY[addCategory],
      academicRank: addAcademicRank.trim(),
      status: addStatus,
      holderName: '',
      majorSubject: addMajor.trim(),
      sourcePeriod: '',
      note: addNote.trim(),
      updatedAt: new Date().toISOString(),
    };

    onReplacePositionNumbers([...positionNumbers, newItem], {
      action_type: 'position_number_add',
      school_code: targetCode,
      school_name: targetName,
      summary: `เพิ่มตำแหน่งเลขที่ ${trimmedPosNo}${
        trimmedPayNo ? ` (จ่ายตรง ${trimmedPayNo})` : ''
      } (${POSITION_CATEGORY_SHORT_LABELS[addCategory]} · ${
        addStatus === 'vacant' ? 'ตำแหน่งว่าง' : 'มีผู้ครอง'
      }) ใน ${targetName}`,
      details: { item: newItem },
    });

    if (keepOpen) {
      setAddDirectPayNo('');
      setAddPosNo('');
      setAddAcademicRank('');
      setAddMajor('');
      setAddNote('');
      setAddError('');
    } else {
      setIsAddOpen(false);
    }
  }

  function handleScaffoldSchoolFromJ18() {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (!selectedEffectiveRecord) return;
    const created = buildMissingJ18ScaffoldItems(selectedEffectiveRecord, selectedSchoolItems);
    if (created.length === 0) {
      setScaffoldNotice('ตำแหน่งเลขที่ของโรงเรียนนี้ครบตามยอด จ.18 ล่าสุด (รวมค่าปรับจากตารางอัตรากำลัง) แล้ว');
      setTimeout(() => setScaffoldNotice(''), 3500);
      return;
    }
    onReplacePositionNumbers([...positionNumbers, ...created], {
      action_type: 'position_number_import',
      school_code: selectedEffectiveRecord.school_code,
      school_name: selectedEffectiveRecord.school_name,
      summary: `สร้างโครงตำแหน่งเลขที่ตามยอดปัจจุบัน จำนวน ${created.length} อัตรา ให้ ${selectedEffectiveRecord.school_name}`,
      details: { count: created.length },
    });
    setScaffoldNotice(`เพิ่มโครงตำแหน่งตามยอดปัจจุบันอีก ${created.length} รายการ (กดแก้ไขเพื่อกรอกเลขที่จริง)`);
    setTimeout(() => setScaffoldNotice(''), 4500);
  }

  function startInlineEdit(
    item: SchoolPositionItem,
    focusField: 'positionNo' | 'note' = 'positionNo'
  ) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    setEditingId(item.id);
    setEditFocusField(focusField);
    setEditError('');
    setEditDraft({
      directPayNo: item.directPayNo ?? '',
      positionNo: item.positionNo,
      category: item.category,
      status: item.status,
      positionTitle: item.positionTitle,
      academicRank: item.academicRank ?? '',
      majorSubject: item.majorSubject,
      note: item.note,
    });
  }

  function saveInlineEdit(original: SchoolPositionItem) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (!editDraft) return;
    const trimmedPosNo = editDraft.positionNo.trim();
    const trimmedPayNo = editDraft.directPayNo.trim();
    if (!trimmedPosNo) {
      setEditError('กรุณาระบุตำแหน่งเลขที่');
      return;
    }
    if (trimmedPayNo) {
      const duplicatePay = positionNumbers.find(
        (x) =>
          x.id !== original.id &&
          (x.directPayNo ?? '').trim().toLowerCase() === trimmedPayNo.toLowerCase()
      );
      if (duplicatePay) {
        setEditError(
          `เลขที่จ่ายตรง "${trimmedPayNo}" ซ้ำกับ${duplicatePay.schoolName} (ตำแหน่งเลขที่ ${duplicatePay.positionNo})`
        );
        return;
      }
    }

    const updatedItem: SchoolPositionItem = {
      ...original,
      directPayNo: trimmedPayNo,
      positionNo: trimmedPosNo,
      category: editDraft.category,
      status: editDraft.status,
      positionTitle: editDraft.positionTitle.trim(),
      academicRank: editDraft.academicRank.trim(),
      holderName: '',
      majorSubject: editDraft.majorSubject.trim(),
      note: editDraft.note.trim(),
      updatedAt: new Date().toISOString(),
    };

    const changes: string[] = [];
    if (original.positionNo !== updatedItem.positionNo) {
      changes.push(`เลขที่: ${original.positionNo} → ${updatedItem.positionNo}`);
    }
    if ((original.directPayNo ?? '') !== (updatedItem.directPayNo ?? '')) {
      changes.push(`จ่ายตรง: ${original.directPayNo || '-'} → ${updatedItem.directPayNo || '-'}`);
    }
    if (original.status !== updatedItem.status) {
      const sLabel = (s: PositionStatus) => (s === 'vacant' ? 'ตำแหน่งว่าง' : 'มีผู้ครอง');
      changes.push(`สถานะ: ${sLabel(original.status)} → ${sLabel(updatedItem.status)}`);
    }
    if (original.category !== updatedItem.category) {
      changes.push(
        `หมวด: ${POSITION_CATEGORY_SHORT_LABELS[original.category]} → ${POSITION_CATEGORY_SHORT_LABELS[updatedItem.category]}`
      );
    }
    if (original.positionTitle !== updatedItem.positionTitle) {
      changes.push(`ตำแหน่ง: ${original.positionTitle || '-'} → ${updatedItem.positionTitle || '-'}`);
    }
    if ((original.academicRank ?? '') !== (updatedItem.academicRank ?? '')) {
      changes.push(`อันดับ: ${original.academicRank || '-'} → ${updatedItem.academicRank || '-'}`);
    }
    if (original.majorSubject !== updatedItem.majorSubject) {
      changes.push(`วิชาเอก: ${original.majorSubject || '-'} → ${updatedItem.majorSubject || '-'}`);
    }
    if (original.note !== updatedItem.note) {
      changes.push(`หมายเหตุ: "${original.note || '-'}" → "${updatedItem.note || '-'}"`);
    }

    if (changes.length === 0) {
      setEditingId(null);
      setEditDraft(null);
      setEditError('');
      return;
    }

    onReplacePositionNumbers(
      positionNumbers.map((x) => (x.id === original.id ? updatedItem : x)),
      {
        action_type: 'position_number_edit',
        school_code: original.schoolCode,
        school_name: original.schoolName,
        summary: `แก้ไขตำแหน่งเลขที่ ${updatedItem.positionNo} (${original.schoolName}): ${changes.join(' · ')}`,
        details: { before: original, after: updatedItem, changes },
      }
    );
    setEditingId(null);
    setEditDraft(null);
    setEditError('');
  }

  function handleDeletePosition(item: SchoolPositionItem) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    onReplacePositionNumbers(
      positionNumbers.filter((x) => x.id !== item.id),
      {
        action_type: 'position_number_delete',
        school_code: item.schoolCode,
        school_name: item.schoolName,
        summary: `ลบตำแหน่งเลขที่ ${item.positionNo} (${POSITION_CATEGORY_SHORT_LABELS[item.category]}) ออกจาก ${item.schoolName}`,
        details: { deleted: item },
      }
    );
    setConfirmDeleteId(null);
  }

  function handleClearSelectedSchoolItems() {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (!selectedRecord || selectedSchoolItems.length === 0) return;
    const count = selectedSchoolItems.length;
    onReplacePositionNumbers(
      positionNumbers.filter((x) => x.schoolCode !== selectedRecord.school_code),
      {
        action_type: 'position_number_delete',
        school_code: selectedRecord.school_code,
        school_name: selectedRecord.school_name,
        summary: `ล้างรายการตำแหน่งเลขที่ทั้งหมด (${count} รายการ) ของ ${selectedRecord.school_name}`,
        details: { clearedCount: count },
      }
    );
    setConfirmClearSchool(false);
  }

  function handlePayrollFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPayrollImportError('');
    setPayrollFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setPayrollCsvText(content.replace(/^\uFEFF/, ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  async function handleConfirmPayrollImport() {
    if (!parsedPayrollPreview || parsedPayrollPreview.items.length === 0 || payrollImporting) return;
    setPayrollImporting(true);
    setPayrollImportError('');
    try {
      if (onImportPayrollPositions) {
        const res = await onImportPayrollPositions({
          items: parsedPayrollPreview.items,
          replaceScope: payrollReplaceScope,
          sourcePeriod: parsedPayrollPreview.summary.sourcePeriod,
          sourceFilename: payrollFilename || 'payroll.csv',
          genderSummary: parsedPayrollPreview.genderSummary,
        });
        if (!res.ok) {
          setPayrollImportError(res.error || 'นำเข้าข้อมูลลง Supabase ไม่สำเร็จ');
          return;
        }
        setImportSuccessNotice(
          `นำเข้าตำแหน่งเลขที่จากบัญชีถือจ่าย ${formatNumber(
            res.importedCount ?? parsedPayrollPreview.items.length
          )} ตำแหน่ง ลงฐานข้อมูล Supabase เรียบร้อยแล้ว (ปลอดข้อมูลส่วนบุคคล)`
        );
        setTimeout(() => setImportSuccessNotice(''), 6000);
      } else {
        onReplacePositionNumbers(parsedPayrollPreview.items, {
          action_type: 'position_number_import',
          summary: `นำเข้าตำแหน่งเลขที่จากบัญชีถือจ่าย ${parsedPayrollPreview.items.length} ตำแหน่ง`,
        });
      }
      setPayrollCsvText('');
      setPayrollFilename('');
      setIsImportOpen(false);
    } finally {
      setPayrollImporting(false);
    }
  }

  async function handleExportExcel() {
    if (exporting) return;
    setExporting(true);
    try {
      await exportPositionNumbersExcel(positionNumbers, records, transfers, periodLabel);
    } finally {
      setExporting(false);
    }
  }

  function openQuickVacantBatchModal() {
    if (syncedMismatchSummary.missingSlots.length === 0) {
      setSchoolFilterMode('has_vacant');
      return;
    }
    setQuickVacantSearch('');
    setQuickVacantFilter('all');
    setQuickVacantError('');
    setQuickVacantRows(
      syncedMismatchSummary.missingSlots.map((slot) => ({
        rowKey: slot.rowKey,
        schoolCode: slot.schoolCode,
        schoolName: slot.schoolName,
        district: slot.district,
        slotIndex: slot.slotIndex,
        totalSlots: slot.totalSlots,
        positionNo: '',
        directPayNo: '',
        note: slot.defaultNote,
      }))
    );
    setIsQuickVacantOpen(true);
  }

  function updateQuickVacantRow(
    rowKey: string,
    field: 'positionNo' | 'directPayNo' | 'note',
    value: string
  ) {
    setQuickVacantError('');
    setQuickVacantRows((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, [field]: value } : row))
    );
  }

  const quickVacantMeta = useMemo(() => {
    const existingPaySet = new Set(
      positionNumbers
        .map((p) => (p.directPayNo ?? '').trim().toLowerCase())
        .filter(Boolean)
    );
    const payCountsInBatch = new Map<string, number>();
    let activeCount = 0;
    let skippedCount = 0;
    for (const row of quickVacantRows) {
      if (skippedQuickVacantKeys.has(row.rowKey)) {
        skippedCount += 1;
        continue;
      }
      activeCount += 1;
      const cleanPay = row.directPayNo.trim().toLowerCase();
      if (cleanPay) {
        payCountsInBatch.set(cleanPay, (payCountsInBatch.get(cleanPay) ?? 0) + 1);
      }
    }
    const conflicts = new Set<string>();
    let filledCount = 0;
    for (const row of quickVacantRows) {
      if (skippedQuickVacantKeys.has(row.rowKey)) continue;
      const cleanPos = row.positionNo.trim();
      const cleanPay = row.directPayNo.trim();
      if (cleanPos || cleanPay) {
        filledCount += 1;
      }
      if (cleanPay) {
        const lowerPay = cleanPay.toLowerCase();
        if (existingPaySet.has(lowerPay) || (payCountsInBatch.get(lowerPay) ?? 0) > 1) {
          conflicts.add(row.rowKey);
        }
      }
    }
    const q = quickVacantSearch.trim().toLowerCase();
    const byTab = quickVacantRows.filter((row) => {
      const isSkipped = skippedQuickVacantKeys.has(row.rowKey);
      if (quickVacantFilter === 'active' && isSkipped) return false;
      if (quickVacantFilter === 'skipped' && !isSkipped) return false;
      return true;
    });
    const visibleRows = q
      ? byTab.filter((row) =>
          `${row.schoolName} ${row.schoolCode} ${row.district} ${row.note}`.toLowerCase().includes(q)
        )
      : byTab;
    return { conflicts, filledCount, activeCount, skippedCount, visibleRows };
  }, [quickVacantRows, positionNumbers, quickVacantSearch, quickVacantFilter, skippedQuickVacantKeys]);

  function handleSaveQuickVacantBatch() {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    const filled = quickVacantRows.filter(
      (r) =>
        !skippedQuickVacantKeys.has(r.rowKey) &&
        (r.positionNo.trim() !== '' || r.directPayNo.trim() !== '')
    );
    if (filled.length === 0) {
      setQuickVacantError('กรุณากรอกเลขที่ตำแหน่ง หรือเลขจ่ายตรง อย่างน้อย 1 แถว');
      return;
    }
    const missingPosNo = filled.filter((r) => r.positionNo.trim() === '');
    if (missingPosNo.length > 0) {
      setQuickVacantError(
        `มี ${missingPosNo.length} แถวที่กรอกเลขจ่ายตรงแล้ว แต่ยังไม่ได้กรอกเลขที่ตำแหน่ง`
      );
      return;
    }
    if (quickVacantMeta.conflicts.size > 0) {
      setQuickVacantError(
        `พบเลขที่จ่ายตรงซ้ำกับที่มีอยู่แล้วหรือซ้ำกันในรายการ (${quickVacantMeta.conflicts.size} แถว)`
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const newItems: SchoolPositionItem[] = filled.map((r) => ({
      id: makeUuid(),
      unitType: 'school',
      schoolCode: r.schoolCode,
      schoolName: r.schoolName,
      directPayNo: r.directPayNo.trim() || undefined,
      positionNo: r.positionNo.trim(),
      category: 'teacher',
      status: 'vacant',
      positionTitle: DEFAULT_TITLES_BY_CATEGORY.teacher,
      holderName: '',
      majorSubject: '',
      note: r.note.trim(),
      updatedAt: nowIso,
    }));

    const schoolNamesUnique = Array.from(new Set(filled.map((r) => r.schoolName)));
    onReplacePositionNumbers([...positionNumbers, ...newItems], {
      action_type: 'position_number_add',
      summary: `ลงทะเบียนตำแหน่งครูว่างแบบเรียงแถว ${newItems.length} ตำแหน่ง (${schoolNamesUnique.length} โรงเรียน)`,
      details: {
        count: newItems.length,
        schools: schoolNamesUnique,
        positionNos: newItems.map((i) => i.positionNo),
      },
    });
    setImportSuccessNotice(
      `บันทึกเลขที่ตำแหน่งครูว่างเรียบร้อยแล้ว ${formatNumber(newItems.length)} ตำแหน่ง (${formatNumber(schoolNamesUnique.length)} โรงเรียน)`
    );
    setTimeout(() => setImportSuccessNotice(''), 6000);
    setIsQuickVacantOpen(false);
    setQuickVacantRows([]);
  }

  return (
    <section className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#111827]">
            ทะเบียนตำแหน่งเลขที่รายโรงเรียน
          </h1>
          <p className="mt-0.5 text-sm text-[#6B7280]">
            งวด {periodLabel || 'ปัจจุบัน'} · แบ่งตามผู้บริหาร ข้าราชการครู พรก. อัตราจ้าง และบุคลากรอื่น เชื่อมโยงตรงกับตารางตัดโอนในอัตรากำลังภาพรวม
            {saving && <span className="ml-2 text-[#1E3A8A]">· กำลังบันทึกลง Supabase...</span>}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>เพิ่มตำแหน่งเลขที่</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isStaffAuthenticated) {
                onRequireStaffAuth?.();
                return;
              }
              setPayrollImportError('');
              setIsImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <span>นำเข้าบัญชีถือจ่าย (.csv)</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exporting || (positionNumbers.length === 0 && records.length === 0)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#15803D] bg-[#F0FDF4] px-3.5 py-2 text-sm font-medium text-[#15803D] transition-colors hover:bg-[#DCFCE7] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? 'กำลังสร้างไฟล์...' : 'ส่งออก Excel'}</span>
          </button>
          <button
            type="button"
            onClick={onGoToOverallTransfers}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-medium text-[#1E3A8A] transition-colors hover:bg-[#EFF6FF] whitespace-nowrap shrink-0"
          >
            <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
            <span>ตารางตัดโอนภาพรวม ({formatNumber(transfers.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isStaffAuthenticated) {
                onRequireStaffAuth?.();
                return;
              }
              setIsLogOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
          >
            <History className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <span>ประวัติแก้ไข</span>
          </button>
        </div>
      </div>

      {supabaseStatus && !supabaseStatus.positionNumbersReady && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">
          <span>
            ระบบกำลังรอการเชื่อมต่อตาราง Supabase สำหรับจัดเก็บทะเบียนตำแหน่งเลขที่
          </span>
          <button
            type="button"
            onClick={onOpenSetup}
            className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
          >
            ตั้งค่า Supabase
          </button>
        </div>
      )}

      {saveError && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          {saveError}
        </div>
      )}

      {importSuccessNotice && (
        <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#15803D]">
          {importSuccessNotice}
        </div>
      )}

      {syncedMismatchSummary.schoolsCount > 0 && (
        <div
          role={syncedMismatchSummary.extraVacantUnregistered > 0 ? 'button' : undefined}
          tabIndex={syncedMismatchSummary.extraVacantUnregistered > 0 ? 0 : undefined}
          onClick={
            syncedMismatchSummary.extraVacantUnregistered > 0
              ? openQuickVacantBatchModal
              : undefined
          }
          onKeyDown={(e) => {
            if (
              syncedMismatchSummary.extraVacantUnregistered > 0 &&
              (e.key === 'Enter' || e.key === ' ')
            ) {
              e.preventDefault();
              openQuickVacantBatchModal();
            }
          }}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-xs sm:text-sm text-[#78350F] ${
            syncedMismatchSummary.extraVacantUnregistered > 0
              ? 'cursor-pointer transition-colors hover:bg-[#FEF3C7]'
              : ''
          }`}
        >
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
            <span>
              เชื่อมโยงยอดล่าสุดจาก <strong>ตารางอัตรากำลัง</strong> แล้ว ({formatNumber(syncedMismatchSummary.schoolsCount)} โรงเรียนที่มีการปรับตัวเลขจำลอง)
              {syncedMismatchSummary.activeMissingCount > 0 ? (
                <>
                  {' '}· มีตำแหน่งว่างปรับเพิ่มที่ยังไม่ลงทะเบียนเลขที่{' '}
                  <strong className="rounded bg-[#FDE68A] px-1.5 py-0.5 text-[#78350F]">
                    {formatNumber(syncedMismatchSummary.activeMissingCount)} อัตรา
                  </strong>
                  {syncedMismatchSummary.skippedMissingCount > 0 && (
                    <span className="ml-1.5 text-xs text-[#92400E]">
                      (ข้ามไว้ {formatNumber(syncedMismatchSummary.skippedMissingCount)} อัตรา)
                    </span>
                  )}
                  <span className="ml-1.5 text-xs text-[#92400E] underline">
                    คลิกเพื่อกรอกเลขที่ตำแหน่งและเลขจ่ายตรง
                  </span>
                </>
              ) : syncedMismatchSummary.skippedMissingCount > 0 ? (
                <span className="ml-1.5 text-xs text-[#92400E]">
                  · ข้ามการกรอกไว้ {formatNumber(syncedMismatchSummary.skippedMissingCount)} อัตรา
                </span>
              ) : null}
            </span>
          </div>
          <div
            className="flex flex-wrap items-center gap-2 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            {syncedMismatchSummary.extraVacantUnregistered > 0 && (
              <button
                type="button"
                onClick={openQuickVacantBatchModal}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  syncedMismatchSummary.activeMissingCount > 0
                    ? 'bg-[#B45309] text-white hover:bg-[#92400E]'
                    : 'border border-[#D97706] bg-white text-[#92400E] hover:bg-[#FEF3C7]'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {syncedMismatchSummary.activeMissingCount > 0
                    ? `กรอกเลขที่ตำแหน่งทันที (${formatNumber(syncedMismatchSummary.activeMissingCount)})`
                    : `ดูรายการที่ข้ามไว้ (${formatNumber(syncedMismatchSummary.skippedMissingCount)})`}
                </span>
              </button>
            )}
            {schoolFilterMode !== 'has_vacant' && (
              <button
                type="button"
                onClick={() => setSchoolFilterMode('has_vacant')}
                className="rounded-md border border-[#D97706] bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap shrink-0"
              >
                กรองดูในรายการ
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Summary Strip (Color-coded for instant scannability) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-lg border border-[#BFDBFE] border-t-4 border-t-[#1E3A8A] bg-[#EFF6FF]/60 px-4 py-3.5">
          <div className="text-xs font-semibold text-[#1E3A8A]">
            {isDistrictOfficeSelected
              ? `ตำแหน่งเลขที่ (${DISTRICT_OFFICE_NAME})`
              : selectedRecord
                ? `ตำแหน่งเลขที่ (${selectedRecord.school_name})`
                : 'ตำแหน่งเลขที่ในระบบ'}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.total)}{' '}
            <span className="text-sm font-medium text-[#4B5563]">ตำแหน่ง</span>
          </div>
          <div className="mt-1 text-xs text-[#374151] tabular-nums">
            {isDistrictOfficeSelected
              ? `รหัสหน่วยงาน ${DISTRICT_OFFICE_CODE}`
              : selectedRecord
                ? `รหัส ${selectedRecord.school_code}`
                : `บันทึกแล้ว ${formatNumber(kpiStats.schoolsWithItems)} / ${formatNumber(records.length)} ร.ร.${
                    districtOfficeItems.length > 0
                      ? ` · สพป. ${formatNumber(districtOfficeItems.length)}`
                      : ''
                  }`}
          </div>
        </div>

        <div className="rounded-lg border border-[#C7D2FE] border-t-4 border-t-[#4338CA] bg-[#EEF2FF]/60 px-4 py-3.5">
          <div className="text-xs font-semibold text-[#3730A3]">ผู้บริหารสถานศึกษา</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.director + kpiStats.deputy)}{' '}
            <span className="text-sm font-medium text-[#4B5563]">อัตรา</span>
          </div>
          <div className="mt-1 text-xs text-[#374151] tabular-nums">
            ผอ.ร.ร. {formatNumber(kpiStats.director)} · รอง ผอ. {formatNumber(kpiStats.deputy)}
          </div>
        </div>

        <div
          className={`rounded-lg border border-t-4 px-4 py-3.5 ${
            kpiStats.teacherVac > 0
              ? 'border-[#FCD34D] border-t-[#D97706] bg-[#FFFBEB]'
              : 'border-[#BBF7D0] border-t-[#15803D] bg-[#F0FDF4]/60'
          }`}
        >
          <div
            className={`text-xs font-semibold ${
              kpiStats.teacherVac > 0 ? 'text-[#92400E]' : 'text-[#15803D]'
            }`}
          >
            ข้าราชการครู / ครูผู้ช่วย
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.teacherOcc + kpiStats.teacherVac)}{' '}
            <span className="text-sm font-medium text-[#4B5563]">อัตรา</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
            <span className="font-semibold text-[#15803D]">
              ครอง {formatNumber(kpiStats.teacherOcc)}
            </span>
            <span aria-hidden="true" className="text-[#9CA3AF]">·</span>
            <span
              className={
                kpiStats.teacherVac > 0
                  ? 'rounded bg-[#FDE68A] px-1.5 py-0.5 font-bold text-[#78350F]'
                  : 'text-[#6B7280]'
              }
            >
              ว่าง {formatNumber(kpiStats.teacherVac)}
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-[#99F6E4] border-t-4 border-t-[#0F766E] bg-[#F0FDFA]/70 px-4 py-3.5">
          <div className="text-xs font-semibold text-[#0F766E]">สพป. / ศน. / พรก. / อื่น ๆ</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#111827] tabular-nums">
            {formatNumber(
              kpiStats.districtAdmin +
                kpiStats.supervisor +
                kpiStats.royal +
                kpiStats.contract +
                kpiStats.supportOther
            )}{' '}
            <span className="text-sm font-medium text-[#4B5563]">อัตรา</span>
          </div>
          <div className="mt-1 text-xs text-[#374151] tabular-nums">
            สพป./ศน. {formatNumber(kpiStats.districtAdmin + kpiStats.supervisor)} · พรก./จ้าง{' '}
            {formatNumber(kpiStats.royal + kpiStats.contract)}
          </div>
        </div>

        <div className="col-span-2 rounded-lg border border-[#FED7AA] border-t-4 border-t-[#B45309] bg-[#FFF7ED]/70 px-4 py-3.5 lg:col-span-1">
          <div className="text-xs font-semibold text-[#9A3412]">เชื่อมโยงตัดโอนภาพรวม (งวดนี้)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold tabular-nums">
            <span className="text-[#B45309]">{formatNumber(kpiStats.transferredMatched)}</span>{' '}
            <span className="text-xs font-semibold text-[#9A3412]">โอนออก</span>
            {kpiStats.incomingRateCount > 0 && (
              <span className="ml-2 text-lg font-bold text-[#0F766E]">
                +{formatNumber(kpiStats.incomingRateCount)}{' '}
                <span className="text-xs font-semibold">รับเข้า</span>
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-[#4B5563] tabular-nums">
            จากคำสั่งตัดโอนทั้งหมด {formatNumber(transfers.length)} รายการ
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Left School Selector + Right Positions Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: School Directory */}
        <aside className="rounded-lg border border-[#E5E7EB] bg-white lg:col-span-4 flex flex-col max-h-[760px]">
          <div className="border-b border-[#E5E7EB] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111827]">
                รายชื่อโรงเรียน ({formatNumber(filteredSchoolsList.length)} แห่ง)
              </h2>
              <button
                type="button"
                onClick={() => setSelectedSchoolCode('all')}
                className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                  selectedSchoolCode === 'all'
                    ? 'text-[#1E3A8A] underline'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                ดูทุกโรงเรียน
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="ค้นหาชื่อโรงเรียน, รหัส, อำเภอ..."
                className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white pl-8 pr-3 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1 rounded-md border border-[#CBD5E1] bg-[#EEF2F6] p-1">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'surplus', label: 'เกินเกณฑ์' },
                  {
                    id: 'has_vacant',
                    label:
                      schoolRoleFilter === 'director'
                        ? 'มีผอ.ว่าง'
                        : schoolRoleFilter === 'deputy'
                          ? 'มีรองฯว่าง'
                          : schoolRoleFilter === 'teacher'
                            ? 'มีครูว่าง'
                            : 'มีตำแหน่งว่าง',
                  },
                  { id: 'incomplete_j18', label: 'ยังไม่ครบ จ.18' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSchoolFilterMode(f.id)}
                  className={`flex-1 rounded border px-2 py-1 text-[11px] font-semibold transition-all duration-150 whitespace-nowrap ${
                    schoolFilterMode === f.id
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="กรองตามตำแหน่งของสถานศึกษา"
              className="flex flex-wrap items-center gap-1"
            >
              <span className="mr-0.5 text-[11px] font-medium text-[#6B7280]">ตำแหน่ง:</span>
              {SCHOOL_ROLE_FILTER_OPTIONS.map((opt) => {
                const active = schoolRoleFilter === opt.id;
                const count = schoolRoleCounts[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSchoolRoleFilter(opt.id)}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:border-[#0F766E]/60 hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`font-mono-num text-[10px] ${
                        active ? 'text-[#CCFBF1]' : 'text-[#6B7280]'
                      }`}
                    >
                      ({formatNumber(count)})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F3F4F6]">
            <button
              type="button"
              onClick={() => {
                setSelectedSchoolCode('all');
                setConfirmClearSchool(false);
              }}
              className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                selectedSchoolCode === 'all'
                  ? 'bg-[#EFF6FF] text-[#1E3A8A]'
                  : 'bg-white text-[#111827] hover:bg-[#F9FAFB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                <span>รวมทุกหน่วยงานในเขตพื้นที่</span>
                <span className="font-mono-num text-xs tabular-nums">
                  {formatNumber(positionNumbers.length)} ตำแหน่ง
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[#6B7280]">
                ค้นหาตำแหน่งเลขที่จ่ายตรง / จ.18 ข้ามหน่วยงานได้พร้อมกัน
              </div>
            </button>

            {districtOfficeItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSchoolCode(DISTRICT_OFFICE_CODE);
                  setConfirmClearSchool(false);
                  setEditingId(null);
                }}
                className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                  isDistrictOfficeSelected ? 'bg-[#EFF6FF]' : 'bg-[#F9FAFB]/70 hover:bg-[#F3F4F6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className={`truncate text-sm font-medium ${
                        isDistrictOfficeSelected ? 'text-[#1E3A8A] font-semibold' : 'text-[#111827]'
                      }`}
                    >
                      {DISTRICT_OFFICE_NAME}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#6B7280]">
                      <span className="font-mono-num">{DISTRICT_OFFICE_CODE}</span>
                      <span aria-hidden="true">·</span>
                      <span>หน่วยงาน สพป. / ศึกษานิเทศก์</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono-num text-xs font-semibold text-[#1E3A8A] tabular-nums">
                    {formatNumber(districtOfficeItems.length)} อัตรา
                  </div>
                </div>
              </button>
            )}

            {filteredSchoolsList.map(({ rec, recon, comp, hasOverride, overrideDeltaVacant, roleStatus }) => {
              const isSelected = selectedSchoolCode === rec.school_code;
              const isComplete =
                roleStatus.expected > 0 && roleStatus.registered === roleStatus.expected;
              const isMissingVac =
                schoolRoleFilter === 'all'
                  ? recon.teacherVacantRegistered < recon.teacherVacantJ18
                  : roleStatus.vacantReg < roleStatus.vacant;
              const adj = transferAdjMap.get(rec.school_code);
              const outQty = adj?.outCount ?? 0;
              const inQty = adj?.inCount ?? 0;
              const vacantBreakdownTitle = [
                recon.directorVacant > 0 ? `ผอ. ${recon.directorVacant}` : '',
                recon.deputyVacant > 0 ? `รอง ${recon.deputyVacant}` : '',
                recon.teacherVacantJ18 > 0 ? `ครู ${recon.teacherVacantJ18}` : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <button
                  key={rec.school_code}
                  type="button"
                  onClick={() => {
                    setSelectedSchoolCode(rec.school_code);
                    setConfirmClearSchool(false);
                    setEditingId(null);
                  }}
                  className={`w-full px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#DBEAFE]/75 ring-1 ring-inset ring-[#93C5FD]'
                      : isMissingVac
                        ? 'bg-[#FFFBEB]/60 hover:bg-[#FEF3C7]/60'
                        : 'bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm ${
                          isSelected ? 'text-[#1E3A8A] font-bold' : 'text-[#111827] font-semibold'
                        }`}
                      >
                        {rec.seq_no}. {rec.school_name}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="font-mono-num text-[#6B7280]">{rec.school_code}</span>
                        <span className="text-[#4B5563]">อ.{rec.district}</span>
                        {comp && (
                          <span
                            className={`font-semibold ${
                              roleStatus.diff > 0
                                ? 'text-[#15803D]'
                                : roleStatus.diff < 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-[#6B7280]'
                            }`}
                          >
                            {roleStatus.label} {formatSigned(roleStatus.diff)}
                          </span>
                        )}
                        {roleStatus.vacant > 0 && (
                          <span
                            title={schoolRoleFilter === 'all' ? vacantBreakdownTitle : undefined}
                            className="rounded bg-[#FDE68A] px-1.5 py-0.5 font-bold text-[#78350F]"
                          >
                            ว่าง{schoolRoleFilter !== 'all' ? ` ${roleStatus.label}` : ''} {formatNumber(roleStatus.vacant)}
                          </span>
                        )}
                        {hasOverride && overrideDeltaVacant !== 0 && (
                          <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-semibold text-[#1E3A8A]">
                            ปรับล่าสุด
                          </span>
                        )}
                        {outQty > 0 && (
                          <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-semibold text-[#92400E]">
                            โอนออก -{outQty}
                          </span>
                        )}
                        {inQty > 0 && (
                          <span className="rounded bg-[#CCFBF1] px-1.5 py-0.5 font-semibold text-[#0F766E]">
                            รับเข้า +{inQty}
                          </span>
                        )}
                        {(() => {
                          const vSum = verificationSummaryBySchool.get(rec.school_code);
                          if (!vSum || vSum.total === 0) return null;
                          if (vSum.allCertified) {
                            return (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#DCFCE7] px-1.5 py-0.5 font-semibold text-[#15803D]">
                                <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                                <span>รับรองครบ</span>
                              </span>
                            );
                          }
                          if (vSum.issue > 0 || vSum.changed > 0) {
                            return (
                              <span className="rounded bg-[#FEE2E2] px-1.5 py-0.5 font-semibold text-[#B91C1C]">
                                ตรวจ {vSum.verified}/{vSum.total} · พบ {vSum.issue + vSum.changed}
                              </span>
                            );
                          }
                          if (vSum.verified > 0) {
                            return (
                              <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-semibold text-[#047857]">
                                ตรวจ {vSum.verified}/{vSum.total}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-xs tabular-nums">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 font-bold ${
                          isComplete
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : roleStatus.registered > 0
                              ? isMissingVac
                                ? 'bg-[#FDE68A] text-[#78350F]'
                                : 'bg-[#DBEAFE] text-[#1E3A8A]'
                              : 'bg-[#F3F4F6] text-[#6B7280]'
                        }`}
                      >
                        {formatNumber(roleStatus.registered)}/{formatNumber(roleStatus.expected)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Active School Reconciliation + Position Numbers Table */}
        <div className="space-y-4 lg:col-span-8">
          {isDistrictOfficeSelected && (
            <div className="rounded-lg border border-[#E5E7EB] bg-white p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    {DISTRICT_OFFICE_NAME}
                  </h2>
                  <p className="text-xs text-[#6B7280] tabular-nums">
                    รหัสหน่วยงาน {DISTRICT_OFFICE_CODE} · บันทึกทั้งหมด{' '}
                    {formatNumber(districtOfficeItems.length)} อัตรา (ผู้บริหาร สพป.{' '}
                    {formatNumber(kpiStats.districtAdmin)} · ศึกษานิเทศก์{' '}
                    {formatNumber(kpiStats.supervisor)} · ตำแหน่งว่าง{' '}
                    {formatNumber(districtOfficeItems.filter((x) => x.status === 'vacant').length)})
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Selected School J.18 Reconciliation Panel */}
          {selectedRecord && selectedReconciliation && (
            <div className="rounded-lg border border-[#E5E7EB] bg-white p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    {selectedRecord.school_name}
                  </h2>
                  <p className="text-xs text-[#6B7280] tabular-nums">
                    รหัส {selectedRecord.school_code} · อ.{selectedRecord.district} · นักเรียน{' '}
                    {formatNumber(selectedRecord.students_count)} คน · {formatNumber(selectedRecord.classrooms_count)} ห้องเรียน
                  </p>
                </div>

                {isStaffAuthenticated && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleScaffoldSchoolFromJ18}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#EFF6FF] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>สร้างโครงตามยอด จ.18</span>
                    </button>
                    {selectedSchoolItems.length > 0 && (
                      confirmClearSchool ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={handleClearSelectedSchoolItems}
                            className="font-semibold text-[#B91C1C] hover:underline"
                          >
                            ยืนยันล้างทั้งหมด
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearSchool(false)}
                            className="text-[#6B7280] hover:text-[#111827]"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmClearSchool(true)}
                          className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] whitespace-nowrap"
                        >
                          ล้างรายการโรงเรียนนี้
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              {scaffoldNotice && (
                <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
                  {scaffoldNotice}
                </div>
              )}

              {/* Selected School Official Staffing Table (ตารางอัตรากำลังของโรงเรียนที่เลือกตรวจสอบ) */}
              {selectedComputedSchool && (() => {
                const c = selectedComputedSchool;
                const adj = transferAdjMap.get(selectedRecord.school_code);
                const schoolNoteText = (schoolNotes[selectedRecord.school_code] ?? '').trim();
                const dirReg = selectedReconciliation.directorRegistered;
                const depReg = selectedReconciliation.deputyRegistered;
                const teaOccReg = selectedReconciliation.teacherOccupiedRegistered;
                const teaVacReg = selectedReconciliation.teacherVacantRegistered;
                const royalReg = selectedReconciliation.royalDecreeRegistered;
                const contractReg = selectedReconciliation.contractRegistered;
                const coreCriteriaTotal = c.criteriaDirector + c.criteriaDeputy + c.criteriaTeacher;
                const coreActualTotal = c.actualDirector + c.actualDeputy + c.actualTeacher;
                const coreVacantTotal = c.vacantDirector + c.vacantDeputy + c.vacantTeacher;
                const coreJ18Total = coreActualTotal + coreVacantTotal;
                const coreRegTotal = dirReg + depReg + teaOccReg + teaVacReg;
                const dirDiff = c.actualDirector + c.vacantDirector - c.criteriaDirector;
                const depDiff = c.actualDeputy + c.vacantDeputy - c.criteriaDeputy;
                const coreDiff = coreJ18Total - coreCriteriaTotal;

                const dirVer = selectedVerificationByCategory.director;
                const depVer = selectedVerificationByCategory.deputy;
                const teaVer = {
                  verified:
                    selectedVerificationByCategory.teacher_occ.verified +
                    selectedVerificationByCategory.teacher_vac.verified,
                  total:
                    selectedVerificationByCategory.teacher_occ.total +
                    selectedVerificationByCategory.teacher_vac.total,
                  issue:
                    selectedVerificationByCategory.teacher_occ.issue +
                    selectedVerificationByCategory.teacher_vac.issue,
                  changed:
                    selectedVerificationByCategory.teacher_occ.changed +
                    selectedVerificationByCategory.teacher_vac.changed,
                };
                const royalVer = selectedVerificationByCategory.royal_decree;
                const contractVer = selectedVerificationByCategory.contract;
                const coreVer = {
                  verified: dirVer.verified + depVer.verified + teaVer.verified,
                  total: dirVer.total + depVer.total + teaVer.total,
                  issue: dirVer.issue + depVer.issue + teaVer.issue,
                  changed: dirVer.changed + depVer.changed + teaVer.changed,
                };

                const rows = [
                  {
                    key: 'director',
                    label: 'ผอ.สถานศึกษา',
                    criteria: c.criteriaDirector as number | null,
                    actual: c.actualDirector,
                    vacant: c.vacantDirector as number | null,
                    j18: c.actualDirector + c.vacantDirector,
                    delta: (adj?.actual_director ?? 0) + (adj?.vacant_director ?? 0),
                    diff: dirDiff as number | null,
                    registered: dirReg,
                    ver: dirVer,
                  },
                  {
                    key: 'deputy',
                    label: 'รอง ผอ.สถานศึกษา',
                    criteria: c.criteriaDeputy as number | null,
                    actual: c.actualDeputy,
                    vacant: c.vacantDeputy as number | null,
                    j18: c.actualDeputy + c.vacantDeputy,
                    delta: (adj?.actual_deputy ?? 0) + (adj?.vacant_deputy ?? 0),
                    diff: depDiff as number | null,
                    registered: depReg,
                    ver: depVer,
                  },
                  {
                    key: 'teacher',
                    label: 'ครูผู้สอน (ข้าราชการครู)',
                    criteria: c.criteriaTeacher as number | null,
                    actual: c.actualTeacher,
                    vacant: c.vacantTeacher as number | null,
                    j18: c.j18PaidTeacher,
                    delta: (adj?.actual_teacher ?? 0) + (adj?.vacant_teacher ?? 0),
                    diff: c.diffTeacher as number | null,
                    registered: teaOccReg + teaVacReg,
                    ver: teaVer,
                  },
                  {
                    key: 'royal',
                    label: 'พนักงานราชการ (พรก.)',
                    criteria: null,
                    actual: c.royalDecreeTeacher,
                    vacant: null,
                    j18: c.royalDecreeTeacher,
                    delta: adj?.royal_decree_teacher ?? 0,
                    diff: null,
                    registered: royalReg,
                    ver: royalVer,
                  },
                  {
                    key: 'contract',
                    label: 'ครูอัตราจ้าง',
                    criteria: null,
                    actual: c.contractTeacher,
                    vacant: null,
                    j18: c.contractTeacher,
                    delta: adj?.contract_teacher ?? 0,
                    diff: null,
                    registered: contractReg,
                    ver: contractVer,
                  },
                ];

                return (
                  <div className="border-t border-[#E5E7EB] pt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowStaffingTable((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline"
                      >
                        {showStaffingTable ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>ตารางอัตรากำลังของ{selectedRecord.school_name}</span>
                        <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-medium text-[#1E3A8A]">
                          {c.sizeBracketLabel}
                        </span>
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#4B5563] tabular-nums">
                        {c.isModified && (
                          <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-semibold text-[#1E3A8A]">
                            มีค่าจำลองปรับล่าสุด
                          </span>
                        )}
                        {c.transferOutCount > 0 && (
                          <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 font-semibold text-[#92400E]">
                            โอนออก -{c.transferOutCount}
                          </span>
                        )}
                        {c.transferInCount > 0 && (
                          <span className="rounded bg-[#CCFBF1] px-1.5 py-0.5 font-semibold text-[#0F766E]">
                            รับเข้า +{c.transferInCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {showStaffingTable && (
                      <div className="overflow-x-auto rounded-md border border-[#E5E7EB]">
                        <table className="w-full table-auto border-collapse text-xs tabular-nums">
                          <thead>
                            <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#374151]">
                              <th className="px-2.5 py-2 text-left font-semibold">ประเภทตำแหน่ง</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">ตามเกณฑ์</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">คนครองจริง</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">ตำแหน่งว่าง</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">รวม จ.18</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">ขาด/เกิน</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">เลขที่ลงทะเบียน</th>
                              <th className="px-2 py-2 text-right font-semibold whitespace-nowrap">รับรองแล้ว</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9] bg-white">
                            {rows.map((row) => {
                              const expectedForReg = row.j18;
                              const regMatches = row.registered === expectedForReg;
                              const verComplete = row.ver.total > 0 && row.ver.verified === row.ver.total;
                              const verHasFlag = row.ver.issue > 0 || row.ver.changed > 0;
                              return (
                                <tr key={row.key} className="hover:bg-[#F9FAFB]">
                                  <td className="px-2.5 py-1.5 font-medium text-[#111827] whitespace-nowrap">
                                    {row.label}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono-num text-[#374151]">
                                    {row.criteria !== null ? formatNumber(row.criteria) : '—'}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono-num text-[#111827]">
                                    {formatNumber(row.actual)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono-num text-[#B45309]">
                                    {row.vacant !== null ? formatNumber(row.vacant) : '—'}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono-num font-semibold text-[#111827]">
                                    {formatNumber(row.j18)}
                                    {row.delta !== 0 && (
                                      <span
                                        className={`ml-1 text-[10px] font-semibold ${
                                          row.delta < 0 ? 'text-[#B45309]' : 'text-[#0F766E]'
                                        }`}
                                      >
                                        ({formatSigned(row.delta)})
                                      </span>
                                    )}
                                  </td>
                                  <td
                                    className={`px-2 py-1.5 text-right font-mono-num font-semibold ${
                                      row.diff === null
                                        ? 'text-[#9CA3AF]'
                                        : row.diff > 0
                                          ? 'text-[#15803D]'
                                          : row.diff < 0
                                            ? 'text-[#B91C1C]'
                                            : 'text-[#6B7280]'
                                    }`}
                                  >
                                    {row.diff !== null ? formatSigned(row.diff) : '—'}
                                  </td>
                                  <td
                                    className={`px-2 py-1.5 text-right font-mono-num font-semibold ${
                                      regMatches ? 'text-[#15803D]' : 'text-[#B45309]'
                                    }`}
                                  >
                                    {formatNumber(row.registered)} / {formatNumber(expectedForReg)}
                                  </td>
                                  <td className="px-2 py-1.5 text-right font-mono-num whitespace-nowrap">
                                    {row.ver.total === 0 ? (
                                      <span className="text-[#9CA3AF]">—</span>
                                    ) : (
                                      <span
                                        className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                          verComplete
                                            ? 'bg-[#DCFCE7] text-[#15803D]'
                                            : verHasFlag
                                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                              : 'bg-[#F3F4F6] text-[#374151]'
                                        }`}
                                      >
                                        {verComplete && <Check className="h-3 w-3" aria-hidden="true" />}
                                        {formatNumber(row.ver.verified)}/{formatNumber(row.ver.total)}
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-[#CBD5E1] bg-[#EFF6FF]/60 font-semibold text-[#111827]">
                              <td className="px-2.5 py-2 whitespace-nowrap">รวมข้าราชการครูและผู้บริหาร (จ.18)</td>
                              <td className="px-2 py-2 text-right font-mono-num">{formatNumber(coreCriteriaTotal)}</td>
                              <td className="px-2 py-2 text-right font-mono-num">{formatNumber(coreActualTotal)}</td>
                              <td className="px-2 py-2 text-right font-mono-num text-[#B45309]">{formatNumber(coreVacantTotal)}</td>
                              <td className="px-2 py-2 text-right font-mono-num">{formatNumber(coreJ18Total)}</td>
                              <td
                                className={`px-2 py-2 text-right font-mono-num ${
                                  coreDiff > 0
                                    ? 'text-[#15803D]'
                                    : coreDiff < 0
                                      ? 'text-[#B91C1C]'
                                      : 'text-[#6B7280]'
                                }`}
                              >
                                {formatSigned(coreDiff)}
                              </td>
                              <td className="px-2 py-2 text-right font-mono-num text-[#1E3A8A]">
                                {formatNumber(coreRegTotal)} / {formatNumber(coreJ18Total)}
                              </td>
                              <td className="px-2 py-2 text-right font-mono-num text-[#15803D]">
                                {formatNumber(coreVer.verified)}/{formatNumber(coreVer.total)}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                        {schoolNoteText && (
                          <div className="border-t border-[#E5E7EB] bg-[#FFFBEB]/60 px-3 py-1.5 text-[11px] text-[#92400E]">
                            <strong>หมายเหตุจากตารางอัตรากำลัง:</strong> {schoolNoteText}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Pending / Unmoved Internal Transfers Reconcile Banner */}
          {(transferSyncStatus.readyToMove.length > 0 || syncFeedback) && (
            <div
              className={`rounded-lg border p-4 space-y-2.5 ${
                transferSyncStatus.readyToMove.length > 0
                  ? 'border-[#F59E0B] bg-[#FFFBEB]'
                  : syncFeedback?.kind === 'error'
                    ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                    : 'border-[#86EFAC] bg-[#F0FDF4]'
              }`}
            >
              {transferSyncStatus.readyToMove.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#92400E]">
                        พบรายการตัดโอนเดิมที่ยังไม่ได้ย้ายแถวตำแหน่ง ({formatNumber(transferSyncStatus.readyToMove.length)} รายการ)
                      </h3>
                      <p className="text-xs text-[#B45309]">
                        แถวตำแหน่งเลขที่ยังอยู่ที่โรงเรียนต้นทาง สามารถกดซิงค์เพื่อย้ายไปโรงเรียนปลายทางให้ตรงกันได้ทันที
                      </p>
                    </div>
                    {onSyncPendingTransfers && (
                      <button
                        type="button"
                        disabled={syncingPending || saving}
                        onClick={() =>
                          handleRunPendingSync(
                            transferSyncStatus.readyToMove.map((e) => e.transfer.id),
                            transferSyncStatus.readyToMove.length === 1
                              ? transferSyncStatus.readyToMove[0].transfer.toSchoolCode
                              : undefined
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {syncingPending
                            ? 'กำลังย้ายตำแหน่ง...'
                            : isStaffAuthenticated
                              ? `ซิงค์ย้ายทั้งหมด (${formatNumber(transferSyncStatus.readyToMove.length)})`
                              : 'เข้าสู่โหมดเจ้าหน้าที่เพื่อซิงค์'}
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-[#FDE68A] rounded border border-[#FCD34D] bg-white">
                    {transferSyncStatus.readyToMove.map(({ transfer: t, matchedIds }) => (
                      <div
                        key={`sync-ready-${t.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-[#111827]">
                            {t.fromSchoolName} → {t.toSchoolName}
                            <span className="ml-2 font-mono-num text-[11px] font-medium text-[#B45309]">
                              ({formatNumber(matchedIds.length)} อัตรา)
                            </span>
                          </div>
                          <div className="text-[11px] text-[#4B5563]">
                            {t.positionNumbers && t.positionNumbers.length > 0 && (
                              <span className="font-mono-num font-semibold text-[#111827]">
                                เลขที่: {t.positionNumbers.join(', ')}
                              </span>
                            )}
                            {t.directPayNumbers && t.directPayNumbers.length > 0 && (
                              <span className="ml-1.5 font-mono-num text-[#6B7280]">
                                (จ่ายตรง: {t.directPayNumbers.join(', ')})
                              </span>
                            )}
                          </div>
                        </div>
                        {onSyncPendingTransfers && (
                          <button
                            type="button"
                            disabled={syncingPending || saving}
                            onClick={() => handleRunPendingSync([t.id], t.toSchoolCode)}
                            className="rounded border border-[#1E3A8A] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            ย้ายรายการนี้ →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {syncFeedback && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={
                      syncFeedback.kind === 'error'
                        ? 'font-semibold text-[#B91C1C]'
                        : 'font-semibold text-[#15803D]'
                    }
                  >
                    {syncFeedback.message}
                  </span>
                  {syncFeedback.kind === 'success' && syncFeedback.focusSchoolCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSchoolCode(syncFeedback.focusSchoolCode!);
                        setPosStatusFilter('all');
                        setPosSearch('');
                        setSyncFeedback(null);
                      }}
                      className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                    >
                      ไปดูที่โรงเรียนปลายทาง →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Incoming Transfers Banner (linked from อัตรากำลังภาพรวม) */}
          {incomingTransfersForScope.length > 0 && (
            <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#065F46]">
                    ตำแหน่งรับโอนเข้าจากตารางอัตรากำลังภาพรวม ({formatNumber(incomingTransfersForScope.length)} รายการ)
                  </h3>
                  <p className="text-xs text-[#047857]">
                    รายการที่ได้รับมติ/จำลองตัดโอนเข้ามาในงวด {periodLabel} (อัปเดตเชื่อมโยงอัตโนมัติ)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoToOverallTransfers}
                  className="text-xs font-semibold text-[#065F46] hover:underline whitespace-nowrap shrink-0"
                >
                  จัดการในตารางภาพรวม →
                </button>
              </div>
              <div className="divide-y divide-[#D1FAE5] rounded border border-[#A7F3D0] bg-white">
                {incomingTransfersForScope.map((t) => {
                  const syncState = transferSyncById.get(t.id);
                  return (
                    <div key={`in-card-${t.id}`} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 font-medium text-[#111827]">
                          <span className="font-semibold text-[#0F766E]">
                            +{formatNumber(t.quantity)} {TRANSFER_POSITION_LABELS[t.positionType]}
                          </span>
                          {selectedSchoolCode === 'all' && (
                            <span className="text-[#1E3A8A]">→ {t.toSchoolName}</span>
                          )}
                          <span className="text-[#4B5563]">← จาก {t.fromSchoolName}</span>
                          {syncState === 'moved' && (
                            <span className="rounded border border-[#86EFAC] bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                              ย้ายแถวแล้ว
                            </span>
                          )}
                          {syncState === 'ready' && (
                            <span className="rounded border border-[#FCD34D] bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                              ค้างย้าย (อยู่ต้นทาง)
                            </span>
                          )}
                          {syncState === 'needs_selection' && (
                            <span className="rounded border border-[#CBD5E1] bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                              ยังไม่ระบุเลขที่
                            </span>
                          )}
                        </div>
                        {(t.positionNumbers?.length || t.directPayNumbers?.length || t.note) && (
                          <div className="text-[11px] text-[#4B5563]">
                            {t.positionNumbers && t.positionNumbers.length > 0 && (
                              <span className="font-mono-num font-semibold text-[#111827]">
                                ตำแหน่งเลขที่: {t.positionNumbers.join(', ')}
                              </span>
                            )}
                            {t.directPayNumbers && t.directPayNumbers.length > 0 && (
                              <span className="ml-1.5 font-mono-num text-[#6B7280]">
                                (จ่ายตรง: {t.directPayNumbers.join(', ')})
                              </span>
                            )}
                            {t.note && <span className="ml-2">· {t.note}</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Table Card */}
          <div className="rounded-lg border border-[#E5E7EB] bg-white">
            {/* Category Tabs + Search Filters */}
            <div className="border-b border-[#E5E7EB] p-3.5 space-y-3">
              <div
                role="tablist"
                aria-label="กลุ่มตำแหน่ง"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#EEF2F6] p-1"
              >
                {POSITION_GROUP_TABS.map((tab) => {
                  const active = groupTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setGroupTab(tab.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs'
                          : 'border-[#E2E8F0] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                      }`}
                    >
                      {tab.label} ({formatNumber(groupTabCounts[tab.id])})
                    </button>
                  );
                })}
              </div>

              {/* Verification Progress & Bulk Certification Toolbar */}
              <div className="flex flex-col gap-2 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
                      <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      <span>
                        รับรองความถูกต้อง:{' '}
                        <span className="font-mono-num text-[#15803D]">
                          {formatNumber(scopeVerificationSummary.verified)} /{' '}
                          {formatNumber(scopeVerificationSummary.total)}
                        </span>
                      </span>
                    </span>
                    {loadingVerifications && (
                      <span className="text-[11px] text-[#6B7280]">กำลังโหลด...</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPosStatusFilter((p) => (p === 'verified' ? 'all' : 'verified'))
                      }
                      className={`rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                        posStatusFilter === 'verified'
                          ? 'border-[#15803D] bg-[#15803D] text-white'
                          : 'border-[#86EFAC] bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                      }`}
                    >
                      รับรองแล้ว {formatNumber(scopeVerificationSummary.verified)}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPosStatusFilter((p) => (p === 'unverified' ? 'all' : 'unverified'))
                      }
                      className={`rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                        posStatusFilter === 'unverified'
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      รอตรวจ {formatNumber(scopeVerificationSummary.pending)}
                    </button>
                    {scopeVerificationSummary.changed > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPosStatusFilter((p) =>
                            p === 'verify_changed' ? 'all' : 'verify_changed'
                          )
                        }
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          posStatusFilter === 'verify_changed'
                            ? 'border-[#B45309] bg-[#B45309] text-white'
                            : 'border-[#FCD34D] bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        ข้อมูลเปลี่ยน {formatNumber(scopeVerificationSummary.changed)}
                      </button>
                    )}
                    {scopeVerificationSummary.issue > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPosStatusFilter((p) =>
                            p === 'verify_issue' ? 'all' : 'verify_issue'
                          )
                        }
                        className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                          posStatusFilter === 'verify_issue'
                            ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                            : 'border-[#FCA5A5] bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        ข้อสังเกต {formatNumber(scopeVerificationSummary.issue)}
                      </button>
                    )}
                  </div>

                  {isStaffAuthenticated && selectedSchoolItems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={verifierName}
                        onChange={(e) => setVerifierName(e.target.value)}
                        placeholder="ชื่อผู้ตรวจสอบ (ไม่บังคับ)"
                        className="h-7 w-40 rounded border border-[#D1D5DB] bg-white px-2 text-[11px] text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={savingVerification || scopeVerificationSummary.allCertified}
                        onClick={() =>
                          handleBulkVerifyScope(
                            selectedSchoolCode === 'all' ? visibleItems : selectedSchoolItems,
                            selectedSchoolCode === 'all'
                              ? `รายการที่แสดง ${visibleItems.length} แถว`
                              : selectedRecord?.school_name || DISTRICT_OFFICE_NAME
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded bg-[#15803D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {selectedSchoolCode === 'all'
                            ? 'รับรองที่แสดงทั้งหมด'
                            : 'รับรองทั้งโรงเรียน'}
                        </span>
                      </button>
                      {scopeVerificationSummary.verified +
                        scopeVerificationSummary.changed +
                        scopeVerificationSummary.issue >
                        0 &&
                        (confirmClearVerifySchool ? (
                          <span className="inline-flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              disabled={savingVerification}
                              onClick={() =>
                                handleClearVerifyForScope(
                                  selectedSchoolCode === 'all' ? visibleItems : selectedSchoolItems,
                                  selectedSchoolCode === 'all'
                                    ? 'รายการที่แสดง'
                                    : selectedRecord?.school_name || DISTRICT_OFFICE_NAME
                                )
                              }
                              className="font-semibold text-[#B91C1C] hover:underline"
                            >
                              ยืนยันล้างรับรอง
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearVerifySchool(false)}
                              className="text-[#6B7280]"
                            >
                              ยกเลิก
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={savingVerification}
                            onClick={() => setConfirmClearVerifySchool(true)}
                            className="h-7 rounded border border-[#D1D5DB] bg-white px-2 text-[11px] font-medium text-[#4B5563] hover:bg-[#F3F4F6] whitespace-nowrap"
                          >
                            ยกเลิกทั้งหมด
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {scopeVerificationSummary.total > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full bg-[#15803D] transition-all duration-300"
                      style={{
                        width: `${Math.round(
                          (scopeVerificationSummary.verified / scopeVerificationSummary.total) * 100
                        )}%`,
                      }}
                    />
                  </div>
                )}

                {verificationNotice && (
                  <div
                    className={`text-[11px] font-semibold ${
                      verificationNotice.kind === 'error' ? 'text-[#B91C1C]' : 'text-[#15803D]'
                    }`}
                  >
                    {verificationNotice.message}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                    placeholder="ค้นหาตำแหน่งเลขที่, เลขที่จ่ายตรง 7 หลัก, อันดับ คศ., โรงเรียน..."
                    className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white pl-8 pr-3 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <select
                  aria-label="กรองตามสถานะตำแหน่ง"
                  value={posStatusFilter}
                  onChange={(e) => setPosStatusFilter(e.target.value as PositionStatusFilter)}
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                >
                  <option value="all">ทุกสถานะ</option>
                  <option value="occupied">มีผู้ครองตำแหน่ง</option>
                  <option value="vacant">ตำแหน่งว่าง</option>
                  <option value="transferred">ตัดโอนออกในงวดนี้</option>
                  <option value="incoming">รับโอนเข้าในงวดนี้</option>
                  <option value="placeholder">ยังเป็นเลขที่ชั่วคราว (โครง จ.18)</option>
                  <option value="unverified">รอตรวจสอบ / ยังไม่รับรอง</option>
                  <option value="verified">รับรองถูกต้องแล้ว</option>
                  <option value="verify_changed">ข้อมูลเปลี่ยนหลังรับรอง</option>
                  <option value="verify_issue">พบข้อสังเกต / ต้องแก้ไข</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#4B5563]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border border-[#F59E0B] bg-[#FDE68A]" aria-hidden="true" />
                  <span>ตำแหน่งว่าง</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border border-[#86EFAC] bg-[#DCFCE7]" aria-hidden="true" />
                  <span>มีผู้ครอง</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded border-l-4 border border-[#6EE7B7] border-l-[#10B981] bg-[#ECFDF5]" aria-hidden="true" />
                  <span>รับโอนเข้า</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>รับรองแล้ว</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ข้อสังเกต / ข้อมูลเปลี่ยน</span>
                </span>
                <span className="ml-auto text-[#6B7280]">ไม่แสดงชื่อบุคคล</span>
              </div>
            </div>

            {/* Table Body */}
            {loading ? (
              <div className="p-8 text-center text-sm text-[#6B7280]">
                กำลังโหลดข้อมูลทะเบียนตำแหน่งเลขที่จาก Supabase...
              </div>
            ) : posStatusFilter === 'incoming' && visibleItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#4B5563]">
                {incomingTransfersForScope.length > 0
                  ? `แสดงรายการรับโอนเข้า ${formatNumber(incomingTransfersForScope.length)} รายการในกล่องสีเขียวด้านบนแล้ว (รายการที่ยังไม่ได้ผูกแถวเลขที่ในทะเบียน)`
                  : 'ยังไม่มีรายการรับโอนเข้าสำหรับหน่วยงานที่เลือกในงวดนี้'}
              </div>
            ) : posStatusFilter === 'transferred' && visibleItems.length === 0 ? (
              outgoingTransfersForScope.length > 0 ? (
                <div className="p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-[#1E3A8A]">
                    ตำแหน่งที่ตัดโอนย้ายไปยังโรงเรียนปลายทางแล้ว ({formatNumber(outgoingTransfersForScope.length)} รายการ)
                  </div>
                  <div className="divide-y divide-[#DBEAFE] rounded border border-[#BFDBFE] bg-[#EFF6FF]/60">
                    {outgoingTransfersForScope.map((t) => (
                      <div
                        key={`out-card-${t.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-medium text-[#111827]">
                            <span className="font-semibold text-[#1E3A8A]">
                              -{formatNumber(t.quantity)} {TRANSFER_POSITION_LABELS[t.positionType]}
                            </span>
                            {selectedSchoolCode === 'all' && (
                              <span className="ml-1.5 text-[#374151]">{t.fromSchoolName}</span>
                            )}
                            <span className="ml-1.5 text-[#1E40AF]">→ {t.toSchoolName}</span>
                          </div>
                          {(t.positionNumbers?.length || t.directPayNumbers?.length || t.note) && (
                            <div className="text-[11px] text-[#4B5563]">
                              {t.positionNumbers && t.positionNumbers.length > 0 && (
                                <span className="font-mono-num font-semibold text-[#111827]">
                                  เลขที่: {t.positionNumbers.join(', ')}
                                </span>
                              )}
                              {t.directPayNumbers && t.directPayNumbers.length > 0 && (
                                <span className="ml-1.5 font-mono-num text-[#6B7280]">
                                  (จ่ายตรง: {t.directPayNumbers.join(', ')})
                                </span>
                              )}
                              {t.note && <span className="ml-2">· {t.note}</span>}
                            </div>
                          )}
                        </div>
                        {t.toSchoolCode && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSchoolCode(t.toSchoolCode);
                              setPosStatusFilter('all');
                              setPosSearch('');
                            }}
                            className="rounded border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] whitespace-nowrap shrink-0"
                          >
                            ไปดูที่{t.toSchoolName} →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-[#4B5563]">
                  ยังไม่มีรายการตัดโอนออกสำหรับหน่วยงานที่เลือกในงวดนี้
                </div>
              )
            ) : visibleItems.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#111827]">
                  {selectedSchoolItems.length === 0
                    ? selectedRecord
                      ? `ยังไม่ได้บันทึกตำแหน่งเลขที่ของ${selectedRecord.school_name}`
                      : 'ยังไม่มีข้อมูลตำแหน่งเลขที่ในระบบ'
                    : 'ไม่พบตำแหน่งเลขที่ตามเงื่อนไขที่กรอง'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-[#6B7280] leading-relaxed">
                  {selectedRecord
                    ? 'คุณสามารถกด "สร้างโครงตามยอด จ.18" ด้านบนเพื่อสร้างช่องตำแหน่งให้ครบตามบัญชี จ.18 ทันที หรือกดเพิ่มตำแหน่งเลขที่ / นำเข้าจากบัญชีถือจ่ายได้'
                    : 'เลือกโรงเรียนทางซ้าย หรือกด "เพิ่มตำแหน่งเลขที่" / "นำเข้าบัญชีถือจ่าย (.csv)" เพื่อเริ่มต้นบันทึกทะเบียนตำแหน่งเลขที่'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เพิ่มตำแหน่งเลขที่แรก</span>
                  </button>
                  {selectedRecord && (
                    <button
                      type="button"
                      onClick={handleScaffoldSchoolFromJ18}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#EFF6FF] px-3.5 py-2 text-xs font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>สร้างโครงตามยอด จ.18</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full table-auto border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#374151]">
                      <th className="w-8 px-1.5 py-2.5 font-semibold text-center">ที่</th>
                      {(
                        [
                          {
                            key: 'verify' as const,
                            label: 'รับรอง',
                            thClass: 'w-16 px-1.5 py-2.5 text-center whitespace-nowrap',
                            btnClass: 'justify-center',
                          },
                          {
                            key: 'positionNo' as const,
                            label: 'เลขที่ / จ่ายตรง',
                            thClass: 'px-2 py-2.5 whitespace-nowrap',
                            btnClass: 'justify-start',
                          },
                          {
                            key: 'positionTitle' as const,
                            label: 'ตำแหน่ง / อันดับ',
                            thClass: 'px-2 py-2.5',
                            btnClass: 'justify-start',
                          },
                          ...(selectedSchoolCode === 'all'
                            ? [
                                {
                                  key: 'schoolName' as const,
                                  label: 'โรงเรียน',
                                  thClass: 'px-2 py-2.5',
                                  btnClass: 'justify-start',
                                },
                              ]
                            : []),
                          {
                            key: 'status' as const,
                            label: 'สถานะ / ที่มา',
                            thClass: 'px-2 py-2.5 whitespace-nowrap',
                            btnClass: 'justify-start',
                          },
                          {
                            key: 'note' as const,
                            label: 'หมายเหตุ / เงื่อนไข',
                            thClass: 'px-2 py-2.5',
                            btnClass: 'justify-start',
                          },
                        ] as const
                      ).map((col) => {
                        const isActive = posSortKey === col.key;
                        return (
                          <th
                            key={col.key}
                            aria-sort={
                              isActive
                                ? posSortDir === 'asc'
                                  ? 'ascending'
                                  : 'descending'
                                : 'none'
                            }
                            className={`${col.thClass} font-semibold`}
                          >
                            <button
                              type="button"
                              onClick={() => handleTogglePosSort(col.key)}
                              title={`คลิกเพื่อเรียงตาม "${col.label}" (น้อย→มาก / มาก→น้อย / ค่าเริ่มต้น)`}
                              className={`inline-flex w-full items-center gap-1 rounded px-0.5 py-0.5 transition-colors hover:text-[#1E3A8A] ${col.btnClass} ${
                                isActive ? 'text-[#1E3A8A]' : 'text-[#374151]'
                              }`}
                            >
                              <span>{col.label}</span>
                              {isActive ? (
                                posSortDir === 'asc' ? (
                                  <ArrowUp className="h-3 w-3 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
                                ) : (
                                  <ArrowDown className="h-3 w-3 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
                                )
                              ) : (
                                <ArrowUpDown className="h-3 w-3 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                              )}
                            </button>
                          </th>
                        );
                      })}
                      <th className="px-2 py-2.5 font-semibold text-right whitespace-nowrap">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {visibleItems.map((item, idx) => {
                      const isEditing = editingId === item.id && editDraft !== null;
                      const txOut = findOutgoingTransferForItem(outgoingTransferLookup, item);
                      const txIn = findIncomingTransferForItem(incomingTransferLookup, item);
                      const transferType = mapPositionItemToTransferType(item);
                      const isPlaceholder = isPlaceholderPositionNo(item.positionNo);
                      const verifyState = getPositionVerificationState(item, verifications);
                      const verifyRec = verifications[item.id];

                      if (isEditing && editDraft) {
                        return (
                          <tr key={item.id} className="bg-[#EFF6FF]/60">
                            <td className="px-1.5 py-2 text-center font-mono-num text-[#6B7280]">
                              {idx + 1}
                            </td>
                            <td className="px-1.5 py-2 text-center text-[10px] text-[#6B7280]">
                              {verifyState === 'verified' ? '✓' : '—'}
                            </td>
                            <td className="px-2 py-2 space-y-1">
                              <input
                                type="text"
                                autoFocus={editFocusField === 'positionNo'}
                                value={editDraft.positionNo}
                                onChange={(e) => {
                                  setEditError('');
                                  setEditDraft({ ...editDraft, positionNo: e.target.value });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineEdit(item);
                                  else if (e.key === 'Escape') {
                                    setEditingId(null);
                                    setEditError('');
                                  }
                                }}
                                placeholder="เลขที่ จ.18"
                                className="h-7 w-24 rounded border border-[#1E3A8A] bg-white px-2 font-mono-num text-xs text-[#111827] focus:outline-none"
                              />
                              <input
                                type="text"
                                value={editDraft.directPayNo}
                                onChange={(e) => {
                                  setEditError('');
                                  setEditDraft({ ...editDraft, directPayNo: e.target.value });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineEdit(item);
                                  else if (e.key === 'Escape') {
                                    setEditingId(null);
                                    setEditError('');
                                  }
                                }}
                                placeholder="จ่ายตรง"
                                className={`h-7 w-24 rounded border bg-white px-2 font-mono-num text-[11px] text-[#374151] focus:outline-none ${
                                  editError ? 'border-[#DC2626]' : 'border-[#D1D5DB]'
                                }`}
                              />
                              {editError && (
                                <div className="max-w-[140px] text-[10px] leading-tight font-medium text-[#B91C1C]">
                                  {editError}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-2 space-y-1">
                              <div className="flex flex-wrap gap-1">
                                <select
                                  value={editDraft.category}
                                  onChange={(e) =>
                                    setEditDraft({
                                      ...editDraft,
                                      category: e.target.value as PositionCategory,
                                    })
                                  }
                                  className="h-7 rounded border border-[#D1D5DB] bg-white px-1 text-[11px] text-[#111827]"
                                >
                                  {POSITION_CATEGORIES_ORDER.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {POSITION_CATEGORY_SHORT_LABELS[cat]}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={editDraft.positionTitle}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, positionTitle: e.target.value })
                                  }
                                  placeholder="ตำแหน่ง"
                                  className="h-7 w-24 rounded border border-[#D1D5DB] bg-white px-1.5 text-[11px]"
                                />
                              </div>
                              <div className="flex flex-wrap gap-1">
                                <input
                                  type="text"
                                  value={editDraft.academicRank}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, academicRank: e.target.value })
                                  }
                                  placeholder="อันดับ คศ."
                                  className="h-7 w-24 rounded border border-[#D1D5DB] bg-white px-1.5 text-[11px]"
                                />
                                <input
                                  type="text"
                                  value={editDraft.majorSubject}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, majorSubject: e.target.value })
                                  }
                                  placeholder="วิชาเอก"
                                  className="h-7 w-24 rounded border border-[#D1D5DB] bg-white px-1.5 text-[11px]"
                                />
                              </div>
                            </td>
                            {selectedSchoolCode === 'all' && (
                              <td className="px-2 py-2 text-[#4B5563]">
                                {item.schoolName}
                              </td>
                            )}
                            <td className="px-2 py-2 space-y-1">
                              <select
                                value={editDraft.status}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    status: e.target.value as PositionStatus,
                                  })
                                }
                                className="h-7 rounded border border-[#D1D5DB] bg-white px-1.5 text-[11px] text-[#111827]"
                              >
                                <option value="occupied">มีผู้ครอง</option>
                                <option value="vacant">ตำแหน่งว่าง</option>
                              </select>
                              {txIn ? (
                                <div className="rounded border border-[#6EE7B7] bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] font-semibold text-[#065F46]">
                                  รับโอน ← {txIn.fromSchoolName}
                                </div>
                              ) : txOut ? (
                                <div className="rounded border border-[#93C5FD] bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A8A]">
                                  ตัดโอน → {txOut.toSchoolName}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-2 py-2 space-y-1">
                              <input
                                type="text"
                                autoFocus={editFocusField === 'note'}
                                value={editDraft.note}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, note: e.target.value })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineEdit(item);
                                  else if (e.key === 'Escape') setEditingId(null);
                                }}
                                placeholder="หมายเหตุ / เงื่อนไข"
                                className="h-8 w-full min-w-[140px] rounded border border-[#1E3A8A]/50 bg-white px-2 text-xs focus:border-[#1E3A8A] focus:outline-none"
                              />
                              {txIn?.note && !editDraft.note.includes(txIn.note) && (
                                <div className="text-[10px] leading-snug text-[#047857]">
                                  เงื่อนไขการโอน: {txIn.note}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => saveInlineEdit(item)}
                                  aria-label="บันทึก"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditDraft(null);
                                    setEditError('');
                                  }}
                                  aria-label="ยกเลิก"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={item.id}
                          className={
                            txOut
                              ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE]/60 border-l-4 border-l-[#3B82F6]'
                              : txIn
                                ? item.status === 'vacant'
                                  ? 'bg-[#FEF3C7]/75 hover:bg-[#FDE68A]/70 border-l-4 border-l-[#10B981]'
                                  : 'bg-[#ECFDF5]/60 hover:bg-[#D1FAE5]/60 border-l-4 border-l-[#10B981]'
                                : item.status === 'vacant'
                                  ? 'bg-[#FEF3C7]/75 hover:bg-[#FDE68A]/70'
                                  : idx % 2 === 1
                                    ? 'bg-[#F8FAFC] hover:bg-[#F1F5F9]'
                                    : 'bg-white hover:bg-[#F8FAFC]'
                          }
                        >
                          <td className="px-1.5 py-2 text-center font-mono-num text-[#6B7280] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-1.5 py-2 text-center align-middle">
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <button
                                type="button"
                                disabled={savingVerification}
                                onClick={() => handleToggleVerifyItem(item)}
                                title={
                                  verifyState === 'verified'
                                    ? `รับรองแล้ว${verifyRec?.verifiedBy ? ` โดย ${verifyRec.verifiedBy}` : ''}${verifyRec?.verifiedAt ? ` (${new Date(verifyRec.verifiedAt).toLocaleString('th-TH')})` : ''} — กดเพื่อยกเลิก`
                                    : verifyState === 'changed'
                                      ? 'ข้อมูลเปลี่ยนหลังรับรอง — กดเพื่อรับรองซ้ำ'
                                      : verifyState === 'issue'
                                        ? `พบข้อสังเกต: ${verifyRec?.note || ''} — กดเพื่อรับรองว่าแก้ไขแล้ว`
                                        : 'กดเพื่อรับรองความถูกต้อง'
                                }
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                                  verifyState === 'verified'
                                    ? 'border-[#15803D] bg-[#15803D] text-white hover:bg-[#166534]'
                                    : verifyState === 'changed'
                                      ? 'border-[#D97706] bg-[#FEF3C7] text-[#B45309] hover:bg-[#FDE68A]'
                                      : verifyState === 'issue'
                                        ? 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]'
                                        : 'border-[#CBD5E1] bg-white text-[#94A3B8] hover:border-[#15803D] hover:text-[#15803D]'
                                }`}
                              >
                                {verifyState === 'verified' ? (
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : verifyState === 'changed' || verifyState === 'issue' ? (
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Check className="h-3 w-3 opacity-35" aria-hidden="true" />
                                )}
                              </button>
                              {isStaffAuthenticated && verifyState !== 'issue' && (
                                <button
                                  type="button"
                                  disabled={savingVerification}
                                  onClick={() =>
                                    setIssueModal({
                                      item,
                                      note: verifyRec?.status === 'issue' ? verifyRec.note : '',
                                    })
                                  }
                                  className="text-[9px] font-medium text-[#6B7280] hover:text-[#B91C1C] hover:underline leading-none"
                                >
                                  {verifyState === 'changed' ? 'เปลี่ยน' : 'แจ้ง'}
                                </button>
                              )}
                              {verifyState === 'issue' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!isStaffAuthenticated) {
                                      onRequireStaffAuth?.();
                                      return;
                                    }
                                    setIssueModal({
                                      item,
                                      note: verifyRec?.note || '',
                                    });
                                  }}
                                  className="text-[9px] font-semibold text-[#B91C1C] hover:underline leading-none"
                                >
                                  ดู/แก้
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap">
                            <div
                              className={`font-mono-num font-bold leading-tight ${
                                isPlaceholder ? 'text-[#B45309]' : 'text-[#111827]'
                              }`}
                            >
                              {item.positionNo}
                            </div>
                            {isPlaceholder && (
                              <div className="text-[10px] font-semibold text-[#B45309]">
                                รอใส่เลขที่จริง
                              </div>
                            )}
                            {item.directPayNo && (
                              <div className="font-mono-num text-[11px] text-[#4B5563]">
                                จ่ายตรง: {item.directPayNo}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-2">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${getCategoryStyle(
                                  item.category
                                )}`}
                              >
                                {POSITION_CATEGORY_SHORT_LABELS[item.category]}
                              </span>
                              {item.positionTitle &&
                                item.positionTitle !== POSITION_CATEGORY_SHORT_LABELS[item.category] && (
                                  <span className="text-[11px] text-[#6B7280]">{item.positionTitle}</span>
                                )}
                            </div>
                            {item.academicRank ? (
                              <div className="mt-0.5 text-[11px] font-semibold text-[#111827] leading-snug">
                                {item.academicRank}
                              </div>
                            ) : item.status === 'vacant' ? (
                              <div className="mt-0.5 text-[10px] font-semibold text-[#92400E]">
                                พร้อมตรวจสอบ/ตัดโอน
                              </div>
                            ) : null}
                            {item.majorSubject && (
                              <div className="text-[11px] text-[#4B5563]">
                                เอก: {item.majorSubject}
                              </div>
                            )}
                          </td>
                          {selectedSchoolCode === 'all' && (
                            <td className="px-2.5 py-2">
                              <button
                                type="button"
                                onClick={() => setSelectedSchoolCode(item.schoolCode)}
                                className="text-left font-semibold text-[#1E3A8A] hover:underline leading-snug"
                              >
                                {item.schoolName}
                              </button>
                              <div className="font-mono-num text-[10px] text-[#6B7280]">
                                {item.schoolCode}
                              </div>
                            </td>
                          )}
                          <td className="px-2.5 py-2">
                            <div className="flex flex-col items-start gap-1">
                              {item.status === 'vacant' ? (
                                <span className="inline-block rounded border border-[#F59E0B] bg-[#FDE68A] px-2 py-0.5 text-[11px] font-bold text-[#78350F] whitespace-nowrap">
                                  ตำแหน่งว่าง
                                </span>
                              ) : (
                                <span className="inline-block rounded border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#15803D] whitespace-nowrap">
                                  มีผู้ครอง
                                </span>
                              )}
                              {txOut ? (
                                <span className="inline-block rounded border border-[#93C5FD] bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] leading-tight text-[#1E3A8A]">
                                  <strong>ตัดโอนออก</strong> → {txOut.toSchoolName}
                                </span>
                              ) : txIn ? (
                                <span className="inline-block rounded border border-[#6EE7B7] bg-[#D1FAE5] px-1.5 py-0.5 text-[10px] leading-tight text-[#065F46]">
                                  <strong>รับโอนเข้า</strong> ← {txIn.fromSchoolName}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-2.5 py-2 text-[#4B5563]">
                            <div className="space-y-1">
                              <div className="break-words text-[11px] leading-snug">
                                {item.note || (
                                  <span className="text-[#9CA3AF]">
                                    {item.sourcePeriod ? item.sourcePeriod : '—'}
                                  </span>
                                )}
                              </div>
                              {txIn?.note && !(item.note ?? '').includes(txIn.note) && (
                                <div className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] leading-snug text-[#065F46]">
                                  เงื่อนไข: {txIn.note}
                                </div>
                              )}
                              {verifyState === 'issue' && verifyRec?.note && (
                                <div className="rounded border border-[#FCA5A5] bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] leading-snug text-[#B91C1C]">
                                  <strong>ข้อสังเกต:</strong> {verifyRec.note}
                                </div>
                              )}
                              {verifyState === 'changed' && (
                                <div className="rounded border border-[#FCD34D] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] leading-snug text-[#92400E]">
                                  ข้อมูลเปลี่ยนหลังรับรอง กรุณากดรับรองซ้ำ
                                </div>
                              )}
                              {verifyState === 'verified' && verifyRec?.verifiedBy && (
                                <div className="text-[10px] text-[#15803D]">
                                  รับรองโดย {verifyRec.verifiedBy}
                                </div>
                              )}
                              {isStaffAuthenticated && (
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(item, 'note')}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium text-[#1E3A8A] hover:underline"
                                >
                                  <Edit3 className="h-2.5 w-2.5" aria-hidden="true" />
                                  <span>{item.note ? 'แก้ไขหมายเหตุ' : 'เพิ่มหมายเหตุ'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-right whitespace-nowrap">
                            {isStaffAuthenticated ? (
                              <div className="inline-flex items-center gap-1">
                                {transferType && !txOut && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onQuickTransferFromPosition({
                                        fromSchoolCode: item.schoolCode,
                                        positionType: transferType,
                                        positionNo: item.positionNo,
                                        positionItemId: item.id,
                                      })
                                    }
                                    title={`ตัดโอนตำแหน่งเลขที่ ${item.positionNo}`}
                                    className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-1 text-[11px] font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]"
                                  >
                                    <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                                    <span>ตัดโอน</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(item)}
                                  aria-label={`แก้ไข ${item.positionNo}`}
                                  className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
                                >
                                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                {confirmDeleteId === item.id ? (
                                  <span className="inline-flex items-center gap-1 text-[11px]">
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePosition(item)}
                                      className="font-semibold text-[#B91C1C] hover:underline"
                                    >
                                      ลบ
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="text-[#6B7280]"
                                    >
                                      ยกเลิก
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(item.id)}
                                    aria-label={`ลบ ${item.positionNo}`}
                                    className="rounded p-1 text-[#9CA3AF] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#9CA3AF]">ดูอย่างเดียว</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Single Position Modal */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มตำแหน่งเลขที่ใหม่"
          onClick={() => setIsAddOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-base font-semibold text-[#111827]">เพิ่มตำแหน่งเลขที่ใหม่</h2>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="ปิด"
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3.5 px-5 py-4 text-sm max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold text-[#374151]">หน่วยงาน / โรงเรียน</label>
                <select
                  value={addSchoolCode}
                  onChange={(e) => setAddSchoolCode(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827]"
                >
                  <option value={DISTRICT_OFFICE_CODE}>
                    {DISTRICT_OFFICE_NAME} ({DISTRICT_OFFICE_CODE})
                  </option>
                  {records.map((r) => (
                    <option key={r.school_code} value={r.school_code}>
                      {r.seq_no}. {r.school_name} ({r.school_code} · อ.{r.district})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    ตำแหน่งเลขที่ (จ.18) <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={addPosNo}
                    onChange={(e) => setAddPosNo(e.target.value)}
                    placeholder="เช่น 46499 หรือ 361 (พ)"
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 font-mono-num text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    ตำแหน่งเลขที่จ่ายตรง (7 หลัก)
                  </label>
                  <input
                    type="text"
                    value={addDirectPayNo}
                    onChange={(e) => setAddDirectPayNo(e.target.value)}
                    placeholder="เช่น 0179376"
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 font-mono-num text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">หมวดตำแหน่ง</label>
                  <select
                    value={addCategory}
                    onChange={(e) => handleAddCategoryChange(e.target.value as PositionCategory)}
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827]"
                  >
                    {POSITION_CATEGORIES_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {POSITION_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">สถานะตำแหน่ง</label>
                  <select
                    value={addStatus}
                    onChange={(e) => setAddStatus(e.target.value as PositionStatus)}
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827]"
                  >
                    <option value="occupied">มีผู้ครองตำแหน่ง</option>
                    <option value="vacant">ตำแหน่งว่าง</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">ชื่อตำแหน่ง</label>
                  <input
                    type="text"
                    value={addTitle}
                    onChange={(e) => setAddTitle(e.target.value)}
                    placeholder="เช่น ครู, ผอ.ร.ร."
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    อันดับ / วิทยฐานะ
                  </label>
                  <input
                    type="text"
                    value={addAcademicRank}
                    onChange={(e) => setAddAcademicRank(e.target.value)}
                    placeholder="เช่น คศ.3 · ครูชำนาญการพิเศษ"
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151]">
                  วิชาเอก / กลุ่มสาระ (ไม่เก็บข้อมูลส่วนบุคคล)
                </label>
                <input
                  type="text"
                  value={addMajor}
                  onChange={(e) => setAddMajor(e.target.value)}
                  placeholder="เช่น คณิตศาสตร์, ปฐมวัย"
                  className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151]">หมายเหตุ</label>
                <input
                  type="text"
                  value={addNote}
                  onChange={(e) => setAddNote(e.target.value)}
                  placeholder="ระบุรายละเอียดเพิ่มเติม (ถ้ามี)"
                  className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827]"
                />
              </div>

              {addError && (
                <p className="rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                  {addError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E7EB] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="h-9 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => handleSaveNewPosition(true)}
                className="h-9 rounded-md border border-[#1E3A8A] bg-[#EFF6FF] px-4 text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE]"
              >
                บันทึกและเพิ่มต่อ
              </button>
              <button
                type="button"
                onClick={() => handleSaveNewPosition(false)}
                className="h-9 rounded-md bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                บันทึกตำแหน่งเลขที่
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payroll CSV Import Modal (PDPA-stripped only) */}
      {isImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="นำเข้าตำแหน่งเลขที่จากบัญชีถือจ่าย"
          onClick={() => setIsImportOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  นำเข้าทะเบียนตำแหน่งเลขที่เข้าฐานข้อมูล Supabase
                </h2>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  ไฟล์บัญชีถือจ่าย (ดึงเฉพาะตำแหน่งเลขที่และตำแหน่งจ่ายตรง · ปลอดข้อมูลส่วนบุคคล)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                aria-label="ปิด"
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
              <div className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[#166534] leading-relaxed">
                <div className="font-semibold">
                  โหมดคัดกรองเฉพาะตำแหน่งเลขที่ (ปลอดข้อมูลส่วนบุคคล)
                </div>
                <p className="mt-0.5 text-[11px] text-[#15803D]">
                  ระบบจะดึงเฉพาะ หน่วยงาน/โรงเรียน, เลขที่จ่ายตรง 7 หลัก, ตำแหน่งเลขที่ (จ.18), ตำแหน่ง/อันดับ คศ. และสถานะ (มีผู้ครอง/ว่าง) โดยตัด ชื่อ-สกุล เลขบัตรประชาชน เงินเดือน และวุฒิการศึกษาออกทั้งหมดก่อนบันทึกลง Supabase
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 font-medium text-white hover:bg-[#1E40AF]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เลือกไฟล์บัญชีถือจ่าย (.csv)</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handlePayrollFileUpload}
                      className="hidden"
                    />
                  </label>
                  {payrollFilename && (
                    <span className="font-medium text-[#111827]">
                      ไฟล์: {payrollFilename}
                    </span>
                  )}
                </div>

                <select
                  aria-label="รูปแบบการบันทึกเข้าฐานข้อมูล"
                  value={payrollReplaceScope}
                  onChange={(e) =>
                    setPayrollReplaceScope(
                      e.target.value as 'all' | 'matching_units' | 'merge'
                    )
                  }
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs text-[#111827]"
                >
                  <option value="all">แทนที่ตำแหน่งเลขที่ทั้งหมดในระบบด้วยไฟล์นี้</option>
                  <option value="matching_units">แทนที่เฉพาะหน่วยงาน/โรงเรียนที่มีในไฟล์นี้</option>
                  <option value="merge">อัปเดตและเพิ่มเฉพาะเลขที่จ่ายตรงที่พบใหม่</option>
                </select>
              </div>

              {payrollImportError && (
                <div className="rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                  {payrollImportError}
                </div>
              )}

              {parsedPayrollPreview ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                      <div className="text-[11px] text-[#6B7280]">ตำแหน่งที่คัดกรองได้</div>
                      <div className="font-mono-num text-base font-semibold text-[#111827]">
                        {formatNumber(parsedPayrollPreview.summary.totalRows)}
                      </div>
                    </div>
                    <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                      <div className="text-[11px] text-[#6B7280]">โรงเรียนที่จับคู่ได้</div>
                      <div className="font-mono-num text-base font-semibold text-[#1E3A8A]">
                        {formatNumber(parsedPayrollPreview.summary.schoolUnitsCount)} แห่ง
                      </div>
                    </div>
                    <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                      <div className="text-[11px] text-[#6B7280]">สพป. เขต 1</div>
                      <div className="font-mono-num text-base font-semibold text-[#374151]">
                        {formatNumber(parsedPayrollPreview.summary.districtOfficeCount)} อัตรา
                      </div>
                    </div>
                    <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                      <div className="text-[11px] text-[#6B7280]">มีผู้ครอง</div>
                      <div className="font-mono-num text-base font-semibold text-[#15803D]">
                        {formatNumber(parsedPayrollPreview.summary.occupiedCount)}
                      </div>
                    </div>
                    <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                      <div className="text-[11px] text-[#6B7280]">ตำแหน่งว่าง</div>
                      <div className="font-mono-num text-base font-semibold text-[#B45309]">
                        {formatNumber(parsedPayrollPreview.summary.vacantCount)}
                      </div>
                    </div>
                  </div>

                  {parsedPayrollPreview.summary.unmatchedUnits.length > 0 && (
                    <div className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                      พบหน่วยงานที่ชื่อไม่ตรงกับงวดปัจจุบัน {parsedPayrollPreview.summary.unmatchedUnits.length} แห่ง:{' '}
                      {parsedPayrollPreview.summary.unmatchedUnits.join(', ')}
                    </div>
                  )}

                  <div className="max-h-60 overflow-auto rounded border border-[#E5E7EB]">
                    <table className="w-full border-collapse text-left text-[11px]">
                      <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E5E7EB]">
                        <tr>
                          <th className="px-2.5 py-2">หน่วยงาน / โรงเรียน</th>
                          <th className="px-2.5 py-2">เลขที่จ่ายตรง</th>
                          <th className="px-2.5 py-2">ตำแหน่งเลขที่</th>
                          <th className="px-2.5 py-2">หมวด / ตำแหน่ง</th>
                          <th className="px-2.5 py-2">อันดับ</th>
                          <th className="px-2.5 py-2">สถานะ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6]">
                        {parsedPayrollPreview.items.slice(0, 80).map((row) => (
                          <tr key={row.id}>
                            <td className="px-2.5 py-1.5">
                              {row.schoolName}{' '}
                              <span className="font-mono-num text-[#6B7280]">({row.schoolCode})</span>
                            </td>
                            <td className="px-2.5 py-1.5 font-mono-num">{row.directPayNo || '—'}</td>
                            <td className="px-2.5 py-1.5 font-mono-num font-semibold">{row.positionNo}</td>
                            <td className="px-2.5 py-1.5">{row.positionTitle}</td>
                            <td className="px-2.5 py-1.5">{row.academicRank || '—'}</td>
                            <td className="px-2.5 py-1.5">
                              {row.status === 'vacant' ? (
                                <span className="font-semibold text-[#B45309]">ว่าง</span>
                              ) : (
                                <span className="text-[#15803D]">มีผู้ครอง</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-4 py-8 text-center text-[#6B7280]">
                  เลือกไฟล์บัญชีแสดงรายชื่อและอัตราเงินเดือน (.csv) เพื่อดูตัวอย่างตำแหน่งเลขที่ที่คัดกรองได้ก่อนบันทึกลง Supabase
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className="h-9 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
              >
                ปิด
              </button>
              <button
                type="button"
                disabled={
                  payrollImporting ||
                  !parsedPayrollPreview ||
                  parsedPayrollPreview.items.length === 0
                }
                onClick={handleConfirmPayrollImport}
                className="h-9 rounded-md bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                {payrollImporting
                  ? 'กำลังบันทึกลง Supabase...'
                  : `นำเข้า ${formatNumber(
                      parsedPayrollPreview?.items.length ?? 0
                    )} ตำแหน่งเลขที่ลง Supabase`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Batch Vacant Position Entry Modal */}
      {isQuickVacantOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-3 sm:p-5 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="กรอกเลขที่ตำแหน่งว่างและเลขจ่ายตรงแบบเรียงแถว"
          onClick={() => setIsQuickVacantOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F59E0B] bg-[#FFFBEB] px-5 py-4">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-[#78350F]">
                  กรอกเลขที่ตำแหน่งว่างและเลขจ่ายตรง ({formatNumber(quickVacantRows.length)} อัตรา)
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-[#92400E]">
                  เรียงตามโรงเรียนที่มีตำแหน่งว่างปรับเพิ่มจากตารางอัตรากำลัง · ดึงหมายเหตุจากตารางมาให้อัตโนมัติ (กรอกเฉพาะแถวที่มีข้อมูลพร้อมแล้วได้ครับ)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickVacantOpen(false)}
                aria-label="ปิดหน้าต่างกรอกเลขที่ตำแหน่งว่าง"
                className="rounded-md p-1.5 text-[#92400E] hover:bg-[#FEF3C7]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Search & progress bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                <div className="relative w-full sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={quickVacantSearch}
                    onChange={(e) => setQuickVacantSearch(e.target.value)}
                    placeholder="ค้นหาโรงเรียน / อำเภอ / หมายเหตุ..."
                    className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white pl-8 pr-3 text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
                <div className="inline-flex items-center rounded-md border border-[#D1D5DB] bg-white p-0.5 text-xs">
                  {(
                    [
                      { id: 'all', label: `ทั้งหมด (${formatNumber(quickVacantRows.length)})` },
                      { id: 'active', label: `รอกรอก (${formatNumber(quickVacantMeta.activeCount)})` },
                      { id: 'skipped', label: `ไม่กรอก (${formatNumber(quickVacantMeta.skippedCount)})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setQuickVacantFilter(opt.id)}
                      className={`rounded px-2.5 py-1 font-medium whitespace-nowrap ${
                        quickVacantFilter === opt.id
                          ? 'bg-[#1E3A8A] text-white'
                          : 'text-[#4B5563] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#374151] tabular-nums">
                <span>
                  กรอกแล้ว{' '}
                  <strong className="rounded bg-[#FDE68A] px-1.5 py-0.5 font-bold text-[#78350F]">
                    {formatNumber(quickVacantMeta.filledCount)}
                  </strong>{' '}
                  / {formatNumber(quickVacantMeta.activeCount)} แถว
                </span>
                {quickVacantMeta.skippedCount > 0 && (
                  <button
                    type="button"
                    onClick={restoreAllSkippedQuickVacantRows}
                    className="text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap"
                  >
                    คืนค่าที่ข้ามไว้ทั้งหมด ({formatNumber(quickVacantMeta.skippedCount)})
                  </button>
                )}
                {quickVacantMeta.conflicts.size > 0 && (
                  <span className="font-semibold text-[#B91C1C]">
                    เลขที่จ่ายตรงซ้ำ {formatNumber(quickVacantMeta.conflicts.size)} แถว
                  </span>
                )}
              </div>
            </div>

            {quickVacantError && (
              <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-5 py-2.5 text-xs sm:text-sm font-medium text-[#B91C1C]">
                {quickVacantError}
              </div>
            )}

            {/* Rows table */}
            <div className="flex-1 overflow-auto">
              <table className="min-w-full border-collapse text-left text-xs sm:text-sm">
                <thead className="sticky top-0 z-10 bg-[#F3F4F6] text-xs font-semibold text-[#374151]">
                  <tr>
                    <th className="w-12 border-b border-[#E5E7EB] px-3 py-2.5 text-center">ที่</th>
                    <th className="min-w-[200px] border-b border-[#E5E7EB] px-3 py-2.5">
                      โรงเรียน / อำเภอ
                    </th>
                    <th className="w-28 border-b border-[#E5E7EB] px-3 py-2.5">ตำแหน่ง</th>
                    <th className="min-w-[155px] border-b border-[#E5E7EB] px-3 py-2.5">
                      เลขที่ตำแหน่ง (จ.18)
                    </th>
                    <th className="min-w-[150px] border-b border-[#E5E7EB] px-3 py-2.5">
                      เลขจ่ายตรง (7 หลัก)
                    </th>
                    <th className="min-w-[220px] border-b border-[#E5E7EB] px-3 py-2.5">
                      หมายเหตุ (ดึงจากตารางอัตรากำลัง)
                    </th>
                    <th className="w-28 border-b border-[#E5E7EB] px-3 py-2.5 text-center whitespace-nowrap">
                      จัดการ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {quickVacantMeta.visibleRows.map((row, idx) => {
                    const isSkipped = skippedQuickVacantKeys.has(row.rowKey);
                    const isConflict = !isSkipped && quickVacantMeta.conflicts.has(row.rowKey);
                    const hasValue = !isSkipped && Boolean(row.positionNo.trim() || row.directPayNo.trim());
                    return (
                      <tr
                        key={row.rowKey}
                        className={
                          isSkipped
                            ? 'bg-[#F3F4F6]/85 text-[#6B7280]'
                            : isConflict
                              ? 'bg-[#FEF2F2]'
                              : hasValue
                                ? 'bg-[#FEF3C7]/45'
                                : idx % 2 === 1
                                  ? 'bg-[#F9FAFB]/70'
                                  : 'bg-white'
                        }
                      >
                        <td className="px-3 py-2 text-center font-mono-num text-xs text-[#6B7280] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <div className={`font-medium ${isSkipped ? 'line-through text-[#6B7280]' : 'text-[#111827]'}`}>
                            {row.schoolName}
                            {row.totalSlots > 1 && (
                              <span className="ml-1.5 rounded bg-[#FDE68A] px-1.5 py-0.5 text-[10px] font-bold text-[#78350F]">
                                {row.slotIndex}/{row.totalSlots}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            อ.{row.district} · <span className="font-mono-num">{row.schoolCode}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {isSkipped ? (
                            <span className="rounded bg-[#E5E7EB] border border-[#D1D5DB] px-2 py-0.5 text-xs font-semibold text-[#4B5563]">
                              ไม่กรอก
                            </span>
                          ) : (
                            <span className="rounded bg-[#FEF3C7] border border-[#FCD34D] px-2 py-0.5 text-xs font-semibold text-[#92400E]">
                              ครู (ว่าง)
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            disabled={isSkipped}
                            value={row.positionNo}
                            onChange={(e) =>
                              updateQuickVacantRow(row.rowKey, 'positionNo', e.target.value)
                            }
                            data-quick-pos-idx={idx}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                for (let next = idx + 1; next < quickVacantMeta.visibleRows.length; next += 1) {
                                  const nextEl = document.querySelector<HTMLInputElement>(
                                    `input[data-quick-pos-idx="${next}"]:not(:disabled)`
                                  );
                                  if (nextEl) {
                                    nextEl.focus();
                                    break;
                                  }
                                }
                              }
                            }}
                            placeholder={isSkipped ? 'ข้ามการกรอก' : 'เช่น 123456'}
                            className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 font-mono-num text-xs sm:text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF]"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            disabled={isSkipped}
                            value={row.directPayNo}
                            onChange={(e) =>
                              updateQuickVacantRow(row.rowKey, 'directPayNo', e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                for (let next = idx + 1; next < quickVacantMeta.visibleRows.length; next += 1) {
                                  const nextEl = document.querySelector<HTMLInputElement>(
                                    `input[data-quick-pos-idx="${next}"]:not(:disabled)`
                                  );
                                  if (nextEl) {
                                    nextEl.focus();
                                    break;
                                  }
                                }
                              }
                            }}
                            placeholder={isSkipped ? 'ข้ามการกรอก' : 'เช่น 1234567'}
                            className={`h-9 w-full rounded-md border px-2.5 font-mono-num text-xs sm:text-sm text-[#111827] focus:outline-none disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF] ${
                              isConflict
                                ? 'border-[#DC2626] bg-white focus:border-[#B91C1C]'
                                : 'border-[#D1D5DB] bg-white focus:border-[#1E3A8A]'
                            }`}
                          />
                          {isConflict && (
                            <div className="mt-0.5 text-[11px] font-medium text-[#B91C1C]">
                              เลขที่จ่ายตรงซ้ำ
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            disabled={isSkipped}
                            value={row.note}
                            onChange={(e) =>
                              updateQuickVacantRow(row.rowKey, 'note', e.target.value)
                            }
                            placeholder="หมายเหตุ (ดึงจากตารางอัตโนมัติ)"
                            className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs sm:text-sm text-[#374151] focus:border-[#1E3A8A] focus:outline-none disabled:bg-[#F3F4F6] disabled:text-[#9CA3AF]"
                          />
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleSkipQuickVacantRow(row.rowKey)}
                            className={`inline-flex h-8 items-center justify-center rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              isSkipped
                                ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                                : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:border-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#111827]'
                            }`}
                          >
                            {isSkipped ? 'กรอกใหม่' : 'ไม่กรอก'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {quickVacantMeta.visibleRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-[#6B7280]">
                        {quickVacantFilter === 'skipped'
                          ? 'ยังไม่มีแถวที่เลือก "ไม่กรอก"'
                          : quickVacantFilter === 'active'
                            ? 'ไม่มีแถวที่รอกรอกเหลืออยู่แล้ว'
                            : 'ไม่พบโรงเรียนที่ตรงกับคำค้นหา'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] bg-white px-5 py-3.5">
              <div className="text-xs text-[#6B7280]">
                กด <kbd className="rounded border border-[#D1D5DB] bg-[#F3F4F6] px-1.5 py-0.5 text-[11px] font-medium">Enter</kbd> เพื่อเลื่อนลงแถวถัดไป · กด <strong>ไม่กรอก</strong> เพื่อข้ามและซ่อนจากยอดแจ้งเตือน (กด <strong>กรอกใหม่</strong> คืนได้ตลอด)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsQuickVacantOpen(false)}
                  className="h-9 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs sm:text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  ปิด
                </button>
                <button
                  type="button"
                  disabled={saving || quickVacantMeta.filledCount === 0}
                  onClick={handleSaveQuickVacantBatch}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-xs sm:text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {saving
                      ? 'กำลังบันทึก...'
                      : `บันทึกทั้งหมด (${formatNumber(quickVacantMeta.filledCount)} ตำแหน่ง)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {issueModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="แจ้งข้อสังเกตตำแหน่งเลขที่"
          onClick={() => setIssueModal(null)}
        >
          <div
            className="w-full max-w-md rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  แจ้งข้อสังเกตตำแหน่งเลขที่ {issueModal.item.positionNo}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  {issueModal.item.schoolName}
                  {issueModal.item.directPayNo ? ` · จ่ายตรง ${issueModal.item.directPayNo}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssueModal(null)}
                aria-label="ปิด"
                className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[#374151]">
                  ระบุข้อสังเกต / สิ่งที่ต้องแก้ไข
                </span>
                <textarea
                  rows={3}
                  autoFocus
                  value={issueModal.note}
                  onChange={(e) => setIssueModal({ ...issueModal, note: e.target.value })}
                  placeholder="เช่น เลขที่จ่ายตรงไม่ตรงบัญชีถือจ่าย / รอคำสั่งย้าย / ต้องแก้สถานะเป็นตำแหน่งว่าง"
                  className="w-full rounded-md border border-[#D1D5DB] px-2.5 py-2 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-[#4B5563]">ผู้ตรวจสอบ (ไม่บังคับ)</span>
                <input
                  type="text"
                  value={verifierName}
                  onChange={(e) => setVerifierName(e.target.value)}
                  placeholder="เช่น เจ้าหน้าที่บุคคล / กบค."
                  className="h-8 w-full rounded-md border border-[#D1D5DB] px-2.5 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5">
              <button
                type="button"
                onClick={() => setIssueModal(null)}
                className="rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6]"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={savingVerification || !issueModal.note.trim()}
                onClick={handleSaveIssueNote}
                className="rounded-md bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50"
              >
                {savingVerification ? 'กำลังบันทึก...' : 'บันทึกข้อสังเกต'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ActivityLogDrawer
        isOpen={isLogOpen}
        onClose={() => setIsLogOpen(false)}
        periodId={periodId}
        periodLabel={periodLabel}
        initialCategory="position_numbers"
        initialScope="all"
        schoolCodeFilter={selectedSchoolCode !== 'all' ? selectedSchoolCode : null}
        schoolNameFilter={
          selectedSchoolCode === DISTRICT_OFFICE_CODE
            ? DISTRICT_OFFICE_NAME
            : selectedRecord?.school_name ?? null
        }
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={onRequireStaffAuth}
        onOpenSetup={onOpenSetup}
      />
    </section>
  );
}
