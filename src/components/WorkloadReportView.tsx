import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRightLeft,
  Calculator,
  CalendarDays,
  Database,
  FileSpreadsheet,
  Maximize2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Type,
  Upload,
} from 'lucide-react';
import { SCHOOLMIS_2569_2_RECORDS } from '../data/schoolmis2569_2';
import {
  THAI_MONTHS,
  type CriteriaStatusFilter,
  type SchoolStaffingRecord,
  type SchoolStudentBreakdown,
  type SupabaseStatus,
} from '../types/staffing';
import { parseJsonResponse, staffFetch } from '../utils/api';
import {
  CRITERIA_FILTER_OPTIONS,
  getCriteriaCountForFilter,
  getCriteriaFilterLabel,
  isCriteriaStatusFilter,
  type CriteriaStatusCounts,
} from '../utils/criteriaFilter';
import { decodeCsvFile } from '../utils/csvParser';
import { formatNumber, formatSigned, getDiffLabel, getDiffToneClass } from '../utils/formatters';
import {
  buildTransferAdjustmentsMap,
  type OverallSimulationOverride,
  type PositionTransfer,
} from '../utils/overallStaffingModel';
import {
  breakdownToGradeCounts,
  normalizeSchoolName,
  parseSchoolMisCsv,
} from '../utils/schoolmisParser';
import { exportWorkloadExcel } from '../utils/workloadExcelExport';
import {
  ALL_GRADES,
  autoComputeRoomsFromStudents,
  buildDefaultStaffingFromRecord,
  buildTransferSummaryLines,
  computeEffectiveJ18Deltas,
  computeRoomsForGrade,
  computeWorkloadTotals,
  createEmptyGradeCounts,
  formatSchoolFullName,
  formatWorkloadTransferLine,
  isJ18TransferPosition,
  LOWER_SECONDARY_GRADES,
  PRE_PRIMARY_GRADES,
  PRIMARY_GRADES,
  UPPER_SECONDARY_GRADES,
  type GradeCountsMap,
  type GradeKey,
  type SavedSchoolWorkload,
  type WorkloadSignOffMeta,
  type WorkloadStaffingInput,
} from '../utils/workloadFormTypes';

interface WorkloadReportViewProps {
  records: SchoolStaffingRecord[];
  buddhistYear?: number;
  supabaseStatus?: SupabaseStatus | null;
  selectedCriteriaFilter?: CriteriaStatusFilter;
  onSelectCriteriaFilter?: (filter: CriteriaStatusFilter) => void;
  criteriaCounts?: CriteriaStatusCounts;
  initialBreakdowns?: SchoolStudentBreakdown[] | null;
  initialBreakdownMode?: 'supabase' | 'preview';
  preferredSchoolCode?: string | null;
  onConsumePreferredSchool?: () => void;
  onBreakdownsUpdated?: (
    records: SchoolStudentBreakdown[],
    mode: 'supabase' | 'preview'
  ) => void;
  onOpenSetup?: () => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
  transfers?: PositionTransfer[];
  simOverrides?: Record<string, OverallSimulationOverride>;
}

function formatThaiTodayDate(): string {
  const now = new Date();
  const day = now.getDate();
  const monthLabel =
    THAI_MONTHS.find((m) => m.value === now.getMonth() + 1)?.label ?? 'มกราคม';
  const buddhistYear = now.getFullYear() + 543;
  return `วันที่ ${day} เดือน ${monthLabel} พ.ศ. ${buddhistYear}`;
}

function buildDefaultWorkloadMeta(defaultYear: number): WorkloadSignOffMeta {
  return {
    note: `ข้อมูลนักเรียนและข้อมูลอัตรากำลังครู ณ ปัจจุบัน ทั้งนี้ ให้หักอัตราเกษียณอายุราชการ ปี ${defaultYear}`,
    signerName: 'นางสาวกชนิภา คำมาสาร',
    signerPosition: 'ผู้อำนวยการกลุ่มบริหารงานบุคคล',
    signDate: formatThaiTodayDate(),
    fontSize: 16,
    a4Scale: 100,
  };
}

function parseWorkloadMeta(raw: unknown, defaultYear: number): WorkloadSignOffMeta {
  const fallback = buildDefaultWorkloadMeta(defaultYear);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const parsed = raw as Partial<WorkloadSignOffMeta>;
  const storedSignDate = typeof parsed.signDate === 'string' ? parsed.signDate.trim() : '';
  const isLegacyDefault =
    !storedSignDate || /^วันที่ 21 เดือน ตุลาคม พ\.ศ\. \d+$/.test(storedSignDate);
  return {
    note: typeof parsed.note === 'string' ? parsed.note : fallback.note,
    signerName: typeof parsed.signerName === 'string' ? parsed.signerName : fallback.signerName,
    signerPosition:
      typeof parsed.signerPosition === 'string' ? parsed.signerPosition : fallback.signerPosition,
    signDate: isLegacyDefault ? fallback.signDate : storedSignDate,
    fontSize:
      typeof parsed.fontSize === 'number' && parsed.fontSize >= 12 && parsed.fontSize <= 22
        ? parsed.fontSize
        : 16,
    a4Scale:
      typeof parsed.a4Scale === 'number' && parsed.a4Scale >= 75 && parsed.a4Scale <= 130
        ? parsed.a4Scale
        : 100,
  };
}

function hasAnyGradeCount(grades?: GradeCountsMap): boolean {
  if (!grades) return false;
  return ALL_GRADES.some(
    (g) => (grades[g.key]?.students ?? 0) > 0 || (grades[g.key]?.rooms ?? 0) > 0
  );
}

export function WorkloadReportView({
  records,
  buddhistYear = 2569,
  supabaseStatus = null,
  selectedCriteriaFilter = 'all',
  onSelectCriteriaFilter,
  criteriaCounts,
  initialBreakdowns = null,
  initialBreakdownMode = 'preview',
  preferredSchoolCode = null,
  onConsumePreferredSchool,
  onBreakdownsUpdated,
  onOpenSetup,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
  transfers = [],
  simOverrides = {},
}: WorkloadReportViewProps) {
  const [schoolSearch, setSchoolSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [storedByCode, setStoredByCode] = useState<Record<string, SavedSchoolWorkload>>({});
  const [studentBreakdowns, setStudentBreakdowns] = useState<SchoolStudentBreakdown[]>(() => {
    if (initialBreakdownMode === 'supabase' && initialBreakdowns !== null) {
      return initialBreakdowns;
    }
    return initialBreakdowns && initialBreakdowns.length > 0
      ? initialBreakdowns
      : SCHOOLMIS_2569_2_RECORDS;
  });
  const [breakdownSource, setBreakdownSource] = useState<'supabase' | 'preview'>(initialBreakdownMode);
  const [uploadingMis, setUploadingMis] = useState(false);
  const [meta, setMeta] = useState<WorkloadSignOffMeta>(() =>
    buildDefaultWorkloadMeta(buddhistYear)
  );
  const [workloadStateReady, setWorkloadStateReady] = useState(true);
  const [workloadHydrated, setWorkloadHydrated] = useState(false);
  const hasWorkloadEditsRef = useRef(false);
  const [showMetaEditor, setShowMetaEditor] = useState(true);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [calcFeedback, setCalcFeedback] = useState<{
    type: 'success' | 'warning';
    text: string;
  } | null>(null);
  const firstStudentInputRef = useRef<HTMLInputElement | null>(null);
  const formSheetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadWorkloadState() {
      try {
        const res = await fetch('/api/workload-state');
        if (!res.ok) return;
        const data = await parseJsonResponse<{
          ready?: boolean;
          schools_data?: Record<string, SavedSchoolWorkload>;
          signoff_meta?: Partial<WorkloadSignOffMeta>;
        }>(res);
        if (cancelled) return;
        const isReady = data.ready !== false;
        setWorkloadStateReady(isReady);
        if (isReady && !hasWorkloadEditsRef.current) {
          if (data.schools_data && typeof data.schools_data === 'object') {
            setStoredByCode(data.schools_data);
          }
          if (data.signoff_meta && typeof data.signoff_meta === 'object') {
            setMeta(parseWorkloadMeta(data.signoff_meta, buddhistYear));
          }
        }
      } catch {
        // Non-blocking fallback
      } finally {
        if (!cancelled) {
          setWorkloadHydrated(true);
        }
      }
    }
    loadWorkloadState();
    return () => {
      cancelled = true;
    };
  }, [buddhistYear, supabaseStatus?.workloadStateReady]);

  useEffect(() => {
    if (
      !isStaffAuthenticated ||
      !workloadHydrated ||
      !workloadStateReady ||
      !hasWorkloadEditsRef.current
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      staffFetch('/api/workload-state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schools_data: storedByCode,
          signoff_meta: meta,
        }),
      }).catch(() => {
        // Ignore transient network errors
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [storedByCode, meta, workloadHydrated, workloadStateReady, isStaffAuthenticated]);

  useEffect(() => {
    if (initialBreakdowns === null) return;
    if (initialBreakdownMode === 'supabase') {
      setStudentBreakdowns(initialBreakdowns);
      setBreakdownSource('supabase');
    } else if (initialBreakdowns.length > 0) {
      setStudentBreakdowns(initialBreakdowns);
      setBreakdownSource(initialBreakdownMode);
    }
  }, [initialBreakdowns, initialBreakdownMode]);

  useEffect(() => {
    if (initialBreakdowns !== null) return;
    let cancelled = false;
    async function loadBreakdowns() {
      try {
        const res = await fetch('/api/student-breakdowns?semester=2569-2');
        if (!res.ok) return;
        const data = await parseJsonResponse<{
          mode?: 'supabase' | 'preview';
          records?: SchoolStudentBreakdown[];
        }>(res);
        if (!cancelled && Array.isArray(data.records)) {
          if (data.mode === 'supabase') {
            setStudentBreakdowns(data.records);
            setBreakdownSource('supabase');
          } else if (data.records.length > 0) {
            setStudentBreakdowns(data.records);
            setBreakdownSource('preview');
          }
        }
      } catch {
        // Keep bundled SchoolMIS 2569/2 fallback records silently
      }
    }
    loadBreakdowns();
    return () => {
      cancelled = true;
    };
  }, [initialBreakdowns, supabaseStatus?.studentBreakdownReady]);

  const breakdownByCode = useMemo(
    () => new Map(studentBreakdowns.map((b) => [b.school_code, b])),
    [studentBreakdowns]
  );

  const breakdownByName = useMemo(
    () => new Map(studentBreakdowns.map((b) => [normalizeSchoolName(b.school_name), b])),
    [studentBreakdowns]
  );

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const bd =
        breakdownByCode.get(r.school_code) ??
        breakdownByName.get(normalizeSchoolName(r.school_name));
      const haystack = `${r.seq_no} ${r.school_code} ${bd?.school_code ?? ''} ${r.school_name} ${formatSchoolFullName(r.school_name)} ต.${r.subdistrict} อ.${r.district} ${r.subdistrict} ${r.district}`
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, schoolSearch, breakdownByCode, breakdownByName]);

  useEffect(() => {
    if (preferredSchoolCode && records.some((r) => r.school_code === preferredSchoolCode)) {
      setSelectedCode(preferredSchoolCode);
      setSchoolSearch('');
      setCalcFeedback(null);
      onConsumePreferredSchool?.();
    }
  }, [preferredSchoolCode, records, onConsumePreferredSchool]);

  useEffect(() => {
    if (schoolSearch.trim() && filteredSchools.length > 0) {
      if (!filteredSchools.some((r) => r.school_code === selectedCode)) {
        setSelectedCode(filteredSchools[0].school_code);
        setCalcFeedback(null);
      }
    }
  }, [schoolSearch, filteredSchools, selectedCode]);

  useEffect(() => {
    if (records.length === 0) {
      setSelectedCode('');
      return;
    }
    if (!selectedCode || !records.some((r) => r.school_code === selectedCode)) {
      setSelectedCode(records[0].school_code);
      setCalcFeedback(null);
    }
  }, [records, selectedCode]);

  const school = useMemo(
    () =>
      records.find((r) => r.school_code === selectedCode) ?? records[0] ?? null,
    [records, selectedCode]
  );

  const schoolBreakdown = school
    ? breakdownByCode.get(school.school_code) ??
      breakdownByName.get(normalizeSchoolName(school.school_name))
    : undefined;
  const savedEntry = school ? storedByCode[school.school_code] : undefined;
  const grades: GradeCountsMap = hasAnyGradeCount(savedEntry?.grades)
    ? savedEntry!.grades
    : schoolBreakdown
      ? breakdownToGradeCounts(schoolBreakdown)
      : createEmptyGradeCounts();
  const deductRetire = savedEntry?.deductRetire ?? false;

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(transfers),
    [transfers]
  );

  const schoolTransferAdj = school ? transferAdjMap.get(school.school_code) : undefined;
  const schoolSimOverride = school ? simOverrides[school.school_code] : undefined;

  const effectiveDeltas = useMemo(
    () =>
      school
        ? computeEffectiveJ18Deltas(school, schoolTransferAdj, schoolSimOverride)
        : null,
    [school, schoolTransferAdj, schoolSimOverride]
  );

  const transferSummaryLines = useMemo(
    () => buildTransferSummaryLines(schoolTransferAdj),
    [schoolTransferAdj]
  );

  const simSummaryNote = useMemo(() => {
    if (!effectiveDeltas) return '';
    const parts: string[] = [];
    if (effectiveDeltas.sim.director !== 0) {
      parts.push(`ผอ. ${formatSigned(effectiveDeltas.sim.director)}`);
    }
    if (effectiveDeltas.sim.deputy !== 0) {
      parts.push(`รอง ผอ. ${formatSigned(effectiveDeltas.sim.deputy)}`);
    }
    if (effectiveDeltas.sim.teacher !== 0) {
      parts.push(`ครูผู้สอน ${formatSigned(effectiveDeltas.sim.teacher)}`);
    }
    if (effectiveDeltas.criteriaTeacherDelta !== 0) {
      parts.push(`ครูตามเกณฑ์ ${formatSigned(effectiveDeltas.criteriaTeacherDelta)}`);
    }
    return parts.length > 0
      ? `หมายเหตุตัวเลขปรับจำลองจากตารางอัตรากำลัง: ${parts.join(' · ')}`
      : '';
  }, [effectiveDeltas]);

  const staffing: WorkloadStaffingInput = useMemo(() => {
    if (!school) {
      return {
        j18Director: 0,
        j18Deputy: 0,
        j18Teacher: 0,
        criteriaDirector: 0,
        criteriaDeputy: 0,
        criteriaTeacher: 0,
      };
    }
    const base = buildDefaultStaffingFromRecord(
      school,
      deductRetire,
      schoolTransferAdj,
      schoolSimOverride
    );
    const manual = savedEntry?.staffingOverride;
    const totalDelta = effectiveDeltas?.total ?? { director: 0, deputy: 0, teacher: 0, total: 0 };
    const criteriaDelta = effectiveDeltas?.criteriaTeacherDelta ?? 0;

    return {
      j18Director:
        manual?.j18Director !== undefined
          ? Math.max(0, manual.j18Director + totalDelta.director)
          : base.j18Director,
      j18Deputy:
        manual?.j18Deputy !== undefined
          ? Math.max(0, manual.j18Deputy + totalDelta.deputy)
          : base.j18Deputy,
      j18Teacher:
        manual?.j18Teacher !== undefined
          ? Math.max(0, manual.j18Teacher + totalDelta.teacher)
          : base.j18Teacher,
      criteriaDirector: manual?.criteriaDirector ?? base.criteriaDirector,
      criteriaDeputy: manual?.criteriaDeputy ?? base.criteriaDeputy,
      criteriaTeacher:
        manual?.criteriaTeacher !== undefined
          ? Math.max(0, manual.criteriaTeacher + criteriaDelta)
          : base.criteriaTeacher,
    };
  }, [
    school,
    deductRetire,
    savedEntry?.staffingOverride,
    schoolTransferAdj,
    schoolSimOverride,
    effectiveDeltas,
  ]);

  const totals = useMemo(() => computeWorkloadTotals(grades), [grades]);

  function updateSchoolState(
    updater: (prev: SavedSchoolWorkload) => SavedSchoolWorkload
  ) {
    if (!school) return;
    const fallbackGrades = schoolBreakdown
      ? breakdownToGradeCounts(schoolBreakdown)
      : createEmptyGradeCounts();

    hasWorkloadEditsRef.current = true;
    setStoredByCode((prev) => {
      const existing = prev[school.school_code];
      const current: SavedSchoolWorkload = existing
        ? {
            ...existing,
            grades: hasAnyGradeCount(existing.grades) ? existing.grades : fallbackGrades,
          }
        : {
            grades: fallbackGrades,
            deductRetire: false,
          };
      return {
        ...prev,
        [school.school_code]: updater(current),
      };
    });
  }

  function handleGradeChange(
    key: GradeKey,
    field: 'students' | 'rooms',
    rawValue: string
  ) {
    const val = Math.max(0, Number.parseInt(rawValue || '0', 10) || 0);

    setCalcFeedback(null);
    updateSchoolState((prev) => {
      const current = prev.grades[key];
      const nextGrade =
        field === 'students'
          ? {
              students: val,
              rooms: computeRoomsForGrade(key, val),
            }
          : {
              ...current,
              rooms: val,
            };

      return {
        ...prev,
        grades: {
          ...prev.grades,
          [key]: nextGrade,
        },
      };
    });
  }

  function handleAutoComputeRooms() {
    if (!school) return;
    if (totals.grandTotal.students === 0) {
      setCalcFeedback({
        type: 'warning',
        text: `${formatSchoolFullName(school.school_name)}: ยังไม่ได้กรอกจำนวนนักเรียนรายชั้น (ทุกชั้นเป็น 0) — กรุณากรอกจำนวนนักเรียนในช่องสีขาวรายชั้น ระบบจะคำนวณจำนวนห้องเรียนให้อัตโนมัติทันที (ยอดในระบบ: ${formatNumber(school.students_count)} นร. / ${formatNumber(school.classrooms_count)} ห้อง)`,
      });
      firstStudentInputRef.current?.focus();
      firstStudentInputRef.current?.select();
      return;
    }

    const nextGrades = autoComputeRoomsFromStudents(grades);
    const nextTotals = computeWorkloadTotals(nextGrades);
    updateSchoolState((prev) => ({
      ...prev,
      grades: autoComputeRoomsFromStudents(prev.grades),
    }));
    setCalcFeedback({
      type: 'success',
      text: `คำนวณจำนวนห้องเรียน "${formatSchoolFullName(school.school_name)}" ตามเกณฑ์เรียบร้อยแล้ว (รวม ${formatNumber(nextTotals.grandTotal.students)} นร. · ${formatNumber(nextTotals.grandTotal.rooms)} ห้องเรียน)`,
    });
    formSheetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function handleToggleDeductRetire(checked: boolean) {
    updateSchoolState((prev) => ({
      ...prev,
      deductRetire: checked,
      staffingOverride: undefined,
    }));
  }

  function handleStaffingChange(
    field: keyof WorkloadStaffingInput,
    rawValue: string
  ) {
    const val = Math.max(0, Number.parseInt(rawValue || '0', 10) || 0);
    const totalDelta = effectiveDeltas?.total ?? { director: 0, deputy: 0, teacher: 0, total: 0 };
    const criteriaDelta = effectiveDeltas?.criteriaTeacherDelta ?? 0;
    const storedVal =
      field === 'j18Director'
        ? val - totalDelta.director
        : field === 'j18Deputy'
          ? val - totalDelta.deputy
          : field === 'j18Teacher'
            ? val - totalDelta.teacher
            : field === 'criteriaTeacher'
              ? val - criteriaDelta
              : val;

    updateSchoolState((prev) => ({
      ...prev,
      staffingOverride: {
        ...(prev.staffingOverride ?? {}),
        [field]: storedVal,
      },
    }));
  }

  function handleResetCurrentSchool() {
    if (!school) return;
    setCalcFeedback(null);
    hasWorkloadEditsRef.current = true;
    setStoredByCode((prev) => {
      const next = { ...prev };
      delete next[school.school_code];
      return next;
    });
  }

  function updateMeta(patch: Partial<WorkloadSignOffMeta>) {
    hasWorkloadEditsRef.current = true;
    setMeta((prev) => ({ ...prev, ...patch }));
  }

  async function handleExportExcel() {
    if (!school || exportingExcel) return;
    setExportingExcel(true);
    try {
      await exportWorkloadExcel({
        school,
        grades,
        staffing,
        meta,
        transferSummaryLines,
        simSummaryNote,
      });
    } finally {
      setExportingExcel(false);
    }
  }

  function handlePrintPdf() {
    window.print();
  }

  async function handleUploadSchoolMisCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || uploadingMis) return;

    setUploadingMis(true);
    setCalcFeedback(null);
    try {
      const text = await decodeCsvFile(file);
      const parsed = parseSchoolMisCsv(text, {
        semester: '2569-2',
        sourceFilename: file.name,
      });

      setStudentBreakdowns(parsed.records);

      // Clear cached manual grade overrides for schools in the newly imported CSV
      const importedCodes = new Set(parsed.records.map((r) => r.school_code));
      const importedNames = new Set(parsed.records.map((r) => normalizeSchoolName(r.school_name)));
      const matchedRecordCodes = new Set(
        records
          .filter(
            (r) =>
              importedCodes.has(r.school_code) ||
              importedNames.has(normalizeSchoolName(r.school_name))
          )
          .map((r) => r.school_code)
      );
      hasWorkloadEditsRef.current = true;
      setStoredByCode((prev) => {
        const next: Record<string, SavedSchoolWorkload> = {};
        for (const [code, entry] of Object.entries(prev)) {
          if (importedCodes.has(code) || matchedRecordCodes.has(code)) {
            if (entry.deductRetire || entry.staffingOverride) {
              next[code] = {
                grades: createEmptyGradeCounts(),
                deductRetire: entry.deductRetire,
                staffingOverride: entry.staffingOverride,
              };
            }
          } else {
            next[code] = entry;
          }
        }
        return next;
      });

      const res = await staffFetch('/api/student-breakdowns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          semester: '2569-2',
          source_filename: file.name,
          records: parsed.records,
        }),
      });
      const data = await parseJsonResponse<{
        mode?: 'supabase' | 'preview';
        records?: SchoolStudentBreakdown[];
        error?: string;
        detail?: string;
      }>(res);

      if (res.status === 401) {
        onRequireStaffAuth?.();
        throw new Error(data.error || 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนนำเข้า SchoolMIS');
      }
      if (!res.ok) {
        throw new Error(data.error || data.detail || 'ไม่สามารถบันทึกข้อมูล SchoolMIS ลงฐานข้อมูลได้');
      }

      const savedList =
        Array.isArray(data.records) && data.records.length > 0
          ? data.records
          : parsed.records;
      setStudentBreakdowns(savedList);
      const mode = data.mode === 'supabase' ? 'supabase' : 'preview';
      setBreakdownSource(mode);
      onBreakdownsUpdated?.(savedList, mode);

      setCalcFeedback({
        type: mode === 'supabase' ? 'success' : 'warning',
        text:
          mode === 'supabase'
            ? `นำเข้าข้อมูลนักเรียนแยกชั้นแยกห้อง ${formatNumber(parsed.totalSchools)} โรงเรียน (${formatNumber(parsed.totalStudents)} คน · ${formatNumber(parsed.totalRooms)} ห้อง) และบันทึกลง Supabase เรียบร้อยแล้ว`
            : `นำเข้าข้อมูล ${formatNumber(parsed.totalSchools)} โรงเรียน (${formatNumber(parsed.totalStudents)} คน · ${formatNumber(parsed.totalRooms)} ห้อง) ในหน้าจอแล้ว แต่ยังไม่ได้บันทึกลง Supabase (กรุณาสร้างตาราง school_student_breakdowns ใน Supabase SQL Editor)`,
      });
    } catch (err) {
      setCalcFeedback({
        type: 'warning',
        text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ SchoolMIS ได้',
      });
    } finally {
      setUploadingMis(false);
    }
  }

  if (!school) {
    return (
      <section className="rounded-lg border border-[#E5E7EB] bg-white p-10 text-center">
        <p className="text-base font-medium text-[#111827]">
          ไม่พบรายชื่อโรงเรียนตามตัวกรองที่เลือก
          {selectedCriteriaFilter !== 'all'
            ? ` (${getCriteriaFilterLabel(selectedCriteriaFilter)})`
            : ''}
        </p>
        <p className="mt-1 text-sm text-[#6B7280]">
          กรุณาเลือกอำเภอ สถานะเกณฑ์ หรือรีเซ็ตตัวกรองด้านบนเพื่อดูแบบรายงานปริมาณงานของสถานศึกษา
        </p>
        {selectedCriteriaFilter !== 'all' && onSelectCriteriaFilter && (
          <button
            type="button"
            onClick={() => onSelectCriteriaFilter('all')}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
          >
            <RotateCcw className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
            <span>ดูทุกโรงเรียน</span>
          </button>
        )}
      </section>
    );
  }

  const j18Total =
    staffing.j18Director + staffing.j18Deputy + staffing.j18Teacher;
  const criteriaTotal =
    staffing.criteriaDirector +
    staffing.criteriaDeputy +
    staffing.criteriaTeacher;
  const diffDir = staffing.j18Director - staffing.criteriaDirector;
  const diffDep = staffing.j18Deputy - staffing.criteriaDeputy;
  const diffTea = staffing.j18Teacher - staffing.criteriaTeacher;
  const diffTot = diffDir + diffDep + diffTea;

  const fontSize = Math.min(22, Math.max(12, Math.round(meta.fontSize ?? 16)));
  const a4Scale = Math.min(130, Math.max(75, Math.round(meta.a4Scale ?? 100)));

  return (
    <div className="space-y-5">
      {/* Dynamic font-size (default 16) + A4 zoom scaling for screen & 1-page portrait print */}
      <style>{`
        #workload-a4-sheet {
          font-size: ${fontSize}px;
          zoom: ${a4Scale / 100};
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm;
          }
          #workload-a4-sheet {
            font-size: ${fontSize}px;
            zoom: ${a4Scale / 100};
            width: 100%;
          }
        }
      `}</style>

      {/* Top Controls (hidden when printing / saving PDF) */}
      <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6 print:hidden">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[#111827]">
              แบบรายงานปริมาณงานของสถานศึกษา (รายโรงเรียน)
            </h1>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              เลือกโรงเรียนและกรอกจำนวนนักเรียน/ห้องเรียนรายชั้น ระบบคำนวณยอดรวมให้อัตโนมัติและส่งออก Excel หรือ PDF 1 หน้าได้ทันที
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isStaffAuthenticated ? (
              <label
                className={`inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0 ${
                  uploadingMis ? 'pointer-events-none opacity-50' : ''
                }`}
                title="นำเข้าไฟล์ CSV รายงาน SchoolMIS แยกชั้นแยกห้อง (เช่น 2569-2-schoolmis-58010000.csv)"
              >
                <Upload className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>{uploadingMis ? 'กำลังนำเข้า...' : 'นำเข้า SchoolMIS (.csv)'}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleUploadSchoolMisCsv}
                  disabled={uploadingMis}
                  className="sr-only"
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={() => onRequireStaffAuth?.()}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                <span>นำเข้า SchoolMIS (.csv)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-[#15803D] bg-[#16A34A] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#15803D] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>{exportingExcel ? 'กำลังสร้าง...' : 'ส่งออก Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>ดาวน์โหลด / พิมพ์ PDF (1 หน้า)</span>
            </button>
          </div>
        </div>

        {onSelectCriteriaFilter && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#F3F4F6] pt-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-[#4B5563]">
                กรองเกณฑ์ (เชื่อมทั้งระบบ):
              </span>
              {(['all', 'surplus', 'deficit', 'balanced'] as const).map((key) => {
                const opt = CRITERIA_FILTER_OPTIONS.find((item) => item.value === key);
                const count = criteriaCounts
                  ? getCriteriaCountForFilter(criteriaCounts, key)
                  : null;
                const active = selectedCriteriaFilter === key;
                const activeClass =
                  key === 'surplus'
                    ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                    : key === 'deficit'
                      ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                      : key === 'balanced'
                        ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                        : 'border-[#111827] bg-[#111827] text-white';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectCriteriaFilter(key)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? activeClass
                        : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    {opt?.shortLabel ?? key}
                    {count !== null ? ` (${formatNumber(count)})` : ''}
                  </button>
                );
              })}
              <select
                aria-label="เลือกเกณฑ์รายละเอียดในแบบรายงานปริมาณงาน"
                value={selectedCriteriaFilter}
                onChange={(e) => {
                  if (isCriteriaStatusFilter(e.target.value)) {
                    onSelectCriteriaFilter(e.target.value);
                  }
                }}
                className="h-7 rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              >
                {CRITERIA_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                    {criteriaCounts
                      ? ` (${formatNumber(getCriteriaCountForFilter(criteriaCounts, opt.value))})`
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563]">
              <span>
                สถานะโรงเรียนนี้:{' '}
                <span className={`font-semibold ${getDiffToneClass(diffTot)}`}>
                  {getDiffLabel(diffTot)}{' '}
                  {diffTot !== 0 ? formatSigned(diffTot) : ''}
                </span>
                <span className="ml-1.5 text-[#6B7280]">
                  (ครู ว23: {getDiffLabel(diffTea)}{' '}
                  {diffTea !== 0 ? formatSigned(diffTea) : ''})
                </span>
              </span>
              {effectiveDeltas && effectiveDeltas.transfer.total !== 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-medium tabular-nums ${
                    effectiveDeltas.transfer.total > 0
                      ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  <ArrowRightLeft className="h-3 w-3" aria-hidden="true" />
                  <span>
                    ตัดโอน จ.18 {formatSigned(effectiveDeltas.transfer.total)}
                  </span>
                </span>
              )}
              {effectiveDeltas && effectiveDeltas.sim.total !== 0 && (
                <span className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-medium text-[#1E3A8A] tabular-nums">
                  ปรับจำลอง {formatSigned(effectiveDeltas.sim.total)}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F3F4F6] pt-4 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="relative h-10">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
                placeholder="ค้นหาชื่อโรงเรียน รหัส หรือตำบล..."
                className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <select
              aria-label="เลือกสถานศึกษา"
              value={
                filteredSchools.some((r) => r.school_code === school.school_code)
                  ? school.school_code
                  : filteredSchools[0]?.school_code ?? school.school_code
              }
              onChange={(e) => {
                setSelectedCode(e.target.value);
                setCalcFeedback(null);
              }}
              className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              {filteredSchools.length === 0 ? (
                <option value={school.school_code}>
                  {school.school_name} (ไม่พบตามคำค้นหา)
                </option>
              ) : (
                filteredSchools.map((r) => {
                  const adj = transferAdjMap.get(r.school_code);
                  const ov = simOverrides[r.school_code];
                  const d = computeEffectiveJ18Deltas(r, adj, ov);
                  const liveDiffTotal =
                    r.diff_total + d.total.total - d.criteriaTeacherDelta;
                  const statusSuffix =
                    liveDiffTotal > 0
                      ? `เกินเกณฑ์ +${liveDiffTotal}`
                      : liveDiffTotal < 0
                        ? `ต่ำกว่าเกณฑ์ ${liveDiffTotal}`
                        : 'พอดีเกณฑ์';
                  const transferTag =
                    d.transfer.total !== 0
                      ? ` · ตัดโอน ${formatSigned(d.transfer.total)}`
                      : adj && (adj.inCount > 0 || adj.outCount > 0)
                        ? ` · มีรายการตัดโอน`
                        : '';
                  return (
                    <option key={r.school_code} value={r.school_code}>
                      {r.seq_no}. {r.school_name} · {statusSuffix}
                      {transferTag} · อ.{r.district}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:col-span-3 lg:justify-end">
            <button
              type="button"
              onClick={handleAutoComputeRooms}
              title="คำนวณจำนวนห้องเรียนตามเกณฑ์ (อนุบาล/ประถม 30 คน/ห้อง เศษ ≥10 นับ 1 ห้อง · มัธยม 40 คน/ห้อง เศษ ≥5 นับ 1 ห้อง)"
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
            >
              <Calculator className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
              <span>คำนวณห้องอัตโนมัติ</span>
            </button>
            <button
              type="button"
              onClick={handleResetCurrentSchool}
              title={
                schoolBreakdown
                  ? 'คืนค่าข้อมูลนักเรียน/ห้องเรียนกลับเป็นข้อมูล SchoolMIS เริ่มต้น'
                  : 'ล้างข้อมูลที่กรอกสำหรับโรงเรียนนี้'
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-sm font-medium text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827] whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{schoolBreakdown ? 'คืนค่า SchoolMIS' : 'รีเซ็ต'}</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#374151]">
              <input
                type="checkbox"
                checked={deductRetire}
                onChange={(e) => handleToggleDeductRetire(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span>
                หักอัตราเกษียณอายุราชการออกจาก จ.18
                {school.retire_total > 0
                  ? ` (เกษียณ ${formatNumber(school.retire_total)} อัตรา)`
                  : ' (ไม่มีผู้เกษียณ)'}
              </span>
            </label>

            <span className="text-xs text-[#6B7280] tabular-nums">
              {schoolBreakdown ? (
                <>
                  SchoolMIS 2569/2: {formatNumber(schoolBreakdown.total_students)} นร.
                  (ช {formatNumber(schoolBreakdown.total_male)} / ญ {formatNumber(schoolBreakdown.total_female)}) ·{' '}
                  {formatNumber(schoolBreakdown.total_rooms)} ห้อง
                </>
              ) : (
                <>
                  ยอดในระบบ: {formatNumber(school.students_count)} นร. ·{' '}
                  {formatNumber(school.classrooms_count)} ห้องเรียน
                </>
              )}
              {totals.grandTotal.students > 0 && (
                <>
                  {' '}
                  | ในฟอร์ม: {formatNumber(totals.grandTotal.students)} นร. ·{' '}
                  {formatNumber(totals.grandTotal.rooms)} ห้อง
                  {totals.grandTotal.students === school.students_count &&
                  totals.grandTotal.rooms === school.classrooms_count ? (
                    <span className="ml-1.5 font-medium text-[#15803D]">
                      (ตรงกับ จ.18 ✓)
                    </span>
                  ) : (
                    <span className="ml-1.5 font-medium text-[#B45309]">
                      (ต่างจาก จ.18 นร. {totals.grandTotal.students - school.students_count > 0 ? '+' : ''}
                      {formatNumber(totals.grandTotal.students - school.students_count)}, ห้อง{' '}
                      {totals.grandTotal.rooms - school.classrooms_count > 0 ? '+' : ''}
                      {formatNumber(totals.grandTotal.rooms - school.classrooms_count)})
                    </span>
                  )}
                </>
              )}
            </span>

            {breakdownSource === 'supabase' ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ข้อมูลแยกชั้นจาก Supabase</span>
              </span>
            ) : supabaseStatus?.tablesReady && !supabaseStatus?.studentBreakdownReady && onOpenSetup ? (
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] hover:underline"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ยังไม่ได้สร้างตาราง SchoolMIS ใน Supabase (ดู SQL)</span>
              </button>
            ) : null}

            {supabaseStatus?.tablesReady && !workloadStateReady && onOpenSetup && (
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] hover:underline"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ยังไม่ได้สร้างตารางบันทึกแบบฟอร์มปริมาณงานใน Supabase (ดู SQL)</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMetaEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A8A] hover:underline"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{showMetaEditor ? 'ซ่อนการตั้งค่าผู้ลงนามรับรอง' : 'แก้ไขผู้ลงนามและวันที่รับรอง'}</span>
          </button>
        </div>

        {calcFeedback && (
          <div
            role="status"
            className={`mt-3 rounded-md border px-3 py-2 text-xs font-medium ${
              calcFeedback.type === 'warning'
                ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]'
                : 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
            }`}
          >
            {calcFeedback.text}
          </div>
        )}

        {showMetaEditor && (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#F3F4F6] pt-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-[#4B5563]">
                ชื่อผู้ลงนามรับรอง
              </label>
              <input
                type="text"
                value={meta.signerName}
                onChange={(e) => updateMeta({ signerName: e.target.value })}
                placeholder="เช่น นางสาวกชนิภา คำมาสาร"
                className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-[#4B5563]">ตำแหน่ง</label>
              <input
                type="text"
                value={meta.signerPosition}
                onChange={(e) => updateMeta({ signerPosition: e.target.value })}
                placeholder="เช่น ผู้อำนวยการกลุ่มบริหารงานบุคคล"
                className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium text-[#4B5563]">
                  วันที่ลงนามรับรอง
                </label>
                <button
                  type="button"
                  onClick={() => updateMeta({ signDate: formatThaiTodayDate() })}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline"
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ใช้วันที่วันนี้</span>
                </button>
              </div>
              <input
                type="text"
                value={meta.signDate}
                onChange={(e) => updateMeta({ signDate: e.target.value })}
                placeholder="เช่น วันที่ 21 เดือน ตุลาคม พ.ศ. 2569"
                className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Font Size & A4 Scaling Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-3 text-xs text-[#374151]">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
              <span className="font-medium text-[#374151]">ขนาดตัวหนังสือ:</span>
              <button
                type="button"
                onClick={() => updateMeta({ fontSize: Math.max(12, fontSize - 1) })}
                disabled={fontSize <= 12}
                aria-label="ลดขนาดตัวหนังสือ"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <select
                aria-label="เลือกขนาดตัวหนังสือ"
                value={fontSize}
                onChange={(e) => updateMeta({ fontSize: Number(e.target.value) })}
                className="h-7 rounded border border-[#D1D5DB] bg-white px-2 text-xs font-medium text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              >
                {[12, 13, 14, 15, 16, 17, 18, 19, 20].map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} {sz === 16 ? '(ค่าเริ่มต้น)' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => updateMeta({ fontSize: Math.min(20, fontSize + 1) })}
                disabled={fontSize >= 20}
                aria-label="เพิ่มขนาดตัวหนังสือ"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Maximize2 className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
              <span className="font-medium text-[#374151]">ขนาดเอกสาร A4:</span>
              <button
                type="button"
                onClick={() => updateMeta({ a4Scale: Math.max(75, a4Scale - 5) })}
                disabled={a4Scale <= 75}
                aria-label="ลดขนาดเอกสาร A4"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                type="range"
                min={75}
                max={130}
                step={5}
                aria-label="ปรับสัดส่วนเอกสาร A4"
                value={a4Scale}
                onChange={(e) => updateMeta({ a4Scale: Number(e.target.value) })}
                className="h-1.5 w-24 cursor-pointer accent-[#1E3A8A]"
              />
              <span className="w-10 text-center font-mono-num font-semibold text-[#111827]">
                {a4Scale}%
              </span>
              <button
                type="button"
                onClick={() => updateMeta({ a4Scale: Math.min(130, a4Scale + 5) })}
                disabled={a4Scale >= 130}
                aria-label="ขยายขนาดเอกสาร A4"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#D1D5DB] bg-white text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateMeta({ fontSize: 16, a4Scale: 110 })}
              className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE]"
            >
              ขยายเต็ม A4 (110%)
            </button>
            {(fontSize !== 16 || a4Scale !== 100) && (
              <button
                type="button"
                onClick={() => updateMeta({ fontSize: 16, a4Scale: 100 })}
                className="rounded border border-[#D1D5DB] bg-white px-2.5 py-1 font-medium text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
              >
                ค่าเริ่มต้น (16 / 100%)
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Official Single-Page A4 Portrait Form Sheet */}
      <section
        id="workload-a4-sheet"
        key={school.school_code}
        ref={formSheetRef}
        aria-label="แบบฟอร์มรายงานปริมาณงานของสถานศึกษา"
        className="font-sarabun mx-auto w-full max-w-[794px] rounded-lg border border-[#D1D5DB] bg-white p-5 text-[#000000] shadow-xs sm:p-8 print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none"
      >
        {/* Title Banner */}
        <div className="bg-[#B7DEE8] py-1.5 text-center text-[1.15em] font-bold tracking-tight print:py-1">
          แบบรายงานปริมาณงานของสถานศึกษา
        </div>

        {/* Section 1: School Identity */}
        <div className="mt-3.5 space-y-0.5 text-[1em] leading-[1.35] print:mt-2.5 print:leading-[1.25]">
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-12 sm:col-span-5 print:col-span-5">
              <span className="mr-3">1.</span>
              <span>{formatSchoolFullName(school.school_name)}</span>
            </div>
            <div className="col-span-6 sm:col-span-3 print:col-span-3">
              ตำบล{school.subdistrict || '—'}
            </div>
            <div className="col-span-6 sm:col-span-4 print:col-span-4">
              อำเภอ{school.district || '—'}
            </div>
          </div>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-12 sm:col-span-5 print:col-span-5">
              <span className="mr-3 opacity-0 select-none">1.</span>
              <span>จังหวัด{school.province || 'แม่ฮ่องสอน'}</span>
            </div>
            <div className="col-span-12 sm:col-span-7 print:col-span-7">
              สำนักงานเขตพื้นที่การศึกษาประถมศึกษาแม่ฮ่องสอน เขต 1
            </div>
          </div>
        </div>

        {/* Section 2: Classrooms & Students */}
        <div className="mt-2.5 print:mt-2">
          <p className="text-[1em] leading-[1.35] print:leading-[1.25]">
            2. รายละเอียดเกี่ยวกับห้องเรียนและนักเรียน
          </p>

          <div className="mt-2 grid grid-cols-1 items-start gap-5 md:grid-cols-2 print:mt-1.5 print:grid-cols-2 print:gap-5">
            {/* Left Table: Pre-Primary & Primary */}
            <table className="w-full border-collapse border border-black text-center text-[1em] leading-[1.2] tabular-nums print:leading-[1.18]">
              <thead>
                <tr className="border-b border-black font-bold">
                  <th className="w-[52%] border-r border-black px-2 py-1 print:py-0.5">
                    ชั้นเรียน
                  </th>
                  <th className="w-[24%] border-r border-black px-1.5 py-1 leading-tight print:py-0.5">
                    จำนวน
                    <br />
                    นักเรียน
                  </th>
                  <th className="w-[24%] px-1.5 py-1 leading-tight print:py-0.5">
                    จำนวน
                    <br />
                    ห้องเรียน
                  </th>
                </tr>
              </thead>
              <tbody>
                {PRE_PRIMARY_GRADES.map((g, idx) => (
                  <tr
                    key={g.key}
                    className={`h-[28px] print:h-[22px] ${
                      idx < PRE_PRIMARY_GRADES.length - 1
                        ? 'border-b border-dotted border-black'
                        : 'border-b border-black'
                    }`}
                  >
                    <td className="border-r border-black px-2 py-0 align-middle">
                      {g.label}
                    </td>
                    <td className="border-r border-black p-0 align-middle">
                      <input
                        ref={idx === 0 ? firstStudentInputRef : undefined}
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนนักเรียน`}
                        value={grades[g.key].students}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'students', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].students)}
                      </span>
                    </td>
                    <td className="bg-[#FFFF00] p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนห้องเรียน`}
                        value={grades[g.key].rooms}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'rooms', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].rooms)}
                      </span>
                    </td>
                  </tr>
                ))}

                <tr className="h-[28px] border-b border-black bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมก่อนประถมศึกษา
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.prePrimary.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.prePrimary.rooms)}
                  </td>
                </tr>

                {PRIMARY_GRADES.map((g, idx) => (
                  <tr
                    key={g.key}
                    className={`h-[28px] print:h-[22px] ${
                      idx < PRIMARY_GRADES.length - 1
                        ? 'border-b border-dotted border-black'
                        : 'border-b border-black'
                    }`}
                  >
                    <td className="border-r border-black px-2 py-0 align-middle">
                      {g.label}
                    </td>
                    <td className="border-r border-black p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนนักเรียน`}
                        value={grades[g.key].students}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'students', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].students)}
                      </span>
                    </td>
                    <td className="bg-[#FFFF00] p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนห้องเรียน`}
                        value={grades[g.key].rooms}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'rooms', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].rooms)}
                      </span>
                    </td>
                  </tr>
                ))}

                <tr className="h-[28px] border-b border-black bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมประถมศึกษา
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.primary.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.primary.rooms)}
                  </td>
                </tr>

                <tr className="h-[28px] bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมประถมศึกษาทั้งสิ้น
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.primaryAll.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.primaryAll.rooms)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Right Table: Secondary & Grand Total */}
            <table className="w-full border-collapse border border-black text-center text-[1em] leading-[1.2] tabular-nums print:leading-[1.18]">
              <thead>
                <tr className="border-b border-black font-bold">
                  <th className="w-[52%] border-r border-black px-2 py-1 print:py-0.5">
                    ชั้นเรียน
                  </th>
                  <th className="w-[24%] border-r border-black px-1.5 py-1 leading-tight print:py-0.5">
                    จำนวน
                    <br />
                    นักเรียน
                  </th>
                  <th className="w-[24%] px-1.5 py-1 leading-tight print:py-0.5">
                    จำนวน
                    <br />
                    ห้องเรียน
                  </th>
                </tr>
              </thead>
              <tbody>
                {LOWER_SECONDARY_GRADES.map((g, idx) => (
                  <tr
                    key={g.key}
                    className={`h-[28px] print:h-[22px] ${
                      idx < LOWER_SECONDARY_GRADES.length - 1
                        ? 'border-b border-dotted border-black'
                        : 'border-b border-black'
                    }`}
                  >
                    <td className="border-r border-black px-2 py-0 align-middle">
                      {g.label}
                    </td>
                    <td className="border-r border-black p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนนักเรียน`}
                        value={grades[g.key].students}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'students', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].students)}
                      </span>
                    </td>
                    <td className="bg-[#FFFF00] p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนห้องเรียน`}
                        value={grades[g.key].rooms}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'rooms', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].rooms)}
                      </span>
                    </td>
                  </tr>
                ))}

                <tr className="h-[28px] border-b border-black bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมมัธยมต้น
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.lowerSec.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.lowerSec.rooms)}
                  </td>
                </tr>

                {UPPER_SECONDARY_GRADES.map((g, idx) => (
                  <tr
                    key={g.key}
                    className={`h-[28px] print:h-[22px] ${
                      idx < UPPER_SECONDARY_GRADES.length - 1
                        ? 'border-b border-dotted border-black'
                        : 'border-b border-black'
                    }`}
                  >
                    <td className="border-r border-black px-2 py-0 align-middle">
                      {g.label}
                    </td>
                    <td className="border-r border-black p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนนักเรียน`}
                        value={grades[g.key].students}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'students', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].students)}
                      </span>
                    </td>
                    <td className="bg-[#FFFF00] p-0 align-middle">
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${g.label} จำนวนห้องเรียน`}
                        value={grades[g.key].rooms}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) =>
                          handleGradeChange(g.key, 'rooms', e.target.value)
                        }
                        className="no-spinner h-full w-full bg-transparent px-1.5 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                      />
                      <span className="hidden tabular-nums print:inline">
                        {formatNumber(grades[g.key].rooms)}
                      </span>
                    </td>
                  </tr>
                ))}

                <tr className="h-[28px] border-b border-black bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมมัธยมปลาย
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.upperSec.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.upperSec.rooms)}
                  </td>
                </tr>

                <tr className="h-[28px] border-b border-black bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมมัธยมศึกษาทั้งสิ้น
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.secondaryAll.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.secondaryAll.rooms)}
                  </td>
                </tr>

                <tr className="h-[28px] bg-[#FFFF00] font-bold print:h-[22px]">
                  <td className="border-r border-black px-2 py-0 align-middle">
                    รวมทั้งสิ้น
                  </td>
                  <td className="border-r border-black px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.grandTotal.students)}
                  </td>
                  <td className="px-1.5 py-0 align-middle tabular-nums">
                    {formatNumber(totals.grandTotal.rooms)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3: Teacher Staffing */}
        <div className="mt-3 print:mt-2.5">
          <p className="text-[1em] leading-[1.35] print:leading-[1.25]">
            3. อัตรากำลังข้าราชการครูฯ
          </p>

          <div className="mt-1.5 overflow-x-auto print:mt-1">
            <table className="w-full max-w-[540px] border-collapse text-center text-[1em] leading-[1.2] tabular-nums print:max-w-[500px] print:leading-[1.18]">
              <thead>
                <tr>
                  <th className="w-[26%] px-2 py-1 text-left font-normal print:py-0.5" />
                  <th className="w-[19%] border border-black px-2 py-1 font-bold leading-tight print:py-0.5">
                    ผอ.
                    <br />
                    สถานศึกษา
                  </th>
                  <th className="w-[19%] border border-black px-2 py-1 font-bold leading-tight print:py-0.5">
                    รอง ผอ.
                    <br />
                    สถานศึกษา
                  </th>
                  <th className="w-[18%] border border-black px-2 py-1 font-bold print:py-0.5">
                    ครูผู้สอน
                  </th>
                  <th className="w-[18%] border border-black px-2 py-1 font-bold print:py-0.5">
                    รวม
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="h-[30px] print:h-[24px]">
                  <td className="px-2 py-0 text-left align-middle">ครูตาม จ.18</td>
                  <td className="relative border border-black p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตาม จ.18 ผอ."
                      value={staffing.j18Director}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('j18Director', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                    />
                    {effectiveDeltas && effectiveDeltas.total.director !== 0 && (
                      <span
                        title="รวมยอดปรับจากตัดโอน/ตารางอัตรากำลัง"
                        className={`pointer-events-none absolute right-1 top-0.5 text-[10px] font-bold leading-none tabular-nums print:hidden ${
                          effectiveDeltas.total.director > 0
                            ? 'text-[#0F766E]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatSigned(effectiveDeltas.total.director)}
                      </span>
                    )}
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.j18Director)}
                    </span>
                  </td>
                  <td className="relative border border-black p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตาม จ.18 รอง ผอ."
                      value={staffing.j18Deputy}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('j18Deputy', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                    />
                    {effectiveDeltas && effectiveDeltas.total.deputy !== 0 && (
                      <span
                        title="รวมยอดปรับจากตัดโอน/ตารางอัตรากำลัง"
                        className={`pointer-events-none absolute right-1 top-0.5 text-[10px] font-bold leading-none tabular-nums print:hidden ${
                          effectiveDeltas.total.deputy > 0
                            ? 'text-[#0F766E]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatSigned(effectiveDeltas.total.deputy)}
                      </span>
                    )}
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.j18Deputy)}
                    </span>
                  </td>
                  <td className="relative border border-black p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตาม จ.18 ครูผู้สอน"
                      value={staffing.j18Teacher}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('j18Teacher', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#EFF6FF] focus:outline-none print:hidden"
                    />
                    {effectiveDeltas && effectiveDeltas.total.teacher !== 0 && (
                      <span
                        title="รวมยอดปรับจากตัดโอน/ตารางอัตรากำลัง"
                        className={`pointer-events-none absolute right-1 top-0.5 text-[10px] font-bold leading-none tabular-nums print:hidden ${
                          effectiveDeltas.total.teacher > 0
                            ? 'text-[#0F766E]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatSigned(effectiveDeltas.total.teacher)}
                      </span>
                    )}
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.j18Teacher)}
                    </span>
                  </td>
                  <td className="relative border border-black bg-[#FFFF00] px-2 py-0 align-middle font-bold tabular-nums">
                    {formatNumber(j18Total)}
                    {effectiveDeltas && effectiveDeltas.total.total !== 0 && (
                      <span
                        title="รวมยอดปรับสุทธิจากตัดโอน/ตารางอัตรากำลัง"
                        className={`pointer-events-none absolute right-1 top-0.5 text-[10px] font-bold leading-none tabular-nums print:hidden ${
                          effectiveDeltas.total.total > 0
                            ? 'text-[#0F766E]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatSigned(effectiveDeltas.total.total)}
                      </span>
                    )}
                  </td>
                </tr>

                <tr className="h-[30px] print:h-[24px]">
                  <td className="px-2 py-0 text-left align-middle">ครูตามเกณฑ์</td>
                  <td className="border border-black bg-[#FFFF00] p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตามเกณฑ์ ผอ."
                      value={staffing.criteriaDirector}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('criteriaDirector', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                    />
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.criteriaDirector)}
                    </span>
                  </td>
                  <td className="border border-black bg-[#FFFF00] p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตามเกณฑ์ รอง ผอ."
                      value={staffing.criteriaDeputy}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('criteriaDeputy', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                    />
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.criteriaDeputy)}
                    </span>
                  </td>
                  <td className="border border-black bg-[#FFFF00] p-0 align-middle">
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label="ครูตามเกณฑ์ ครูผู้สอน"
                      value={staffing.criteriaTeacher}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) =>
                        handleStaffingChange('criteriaTeacher', e.target.value)
                      }
                      className="no-spinner h-full w-full bg-transparent px-2 py-0 text-center tabular-nums leading-none focus:bg-[#FEF08A] focus:outline-none print:hidden"
                    />
                    <span className="hidden tabular-nums print:inline">
                      {formatNumber(staffing.criteriaTeacher)}
                    </span>
                  </td>
                  <td className="border border-black bg-[#FFFF00] px-2 py-0 align-middle font-bold tabular-nums">
                    {formatNumber(criteriaTotal)}
                  </td>
                </tr>

                <tr className="h-[30px] print:h-[24px]">
                  <td className="px-2 py-0 text-left align-middle">-ขาด/+เกิน</td>
                  <td className="border border-black bg-[#FFFF00] px-2 py-0 align-middle tabular-nums">
                    {diffDir}
                  </td>
                  <td className="border border-black bg-[#FFFF00] px-2 py-0 align-middle tabular-nums">
                    {diffDep}
                  </td>
                  <td className="border border-black bg-[#FFFF00] px-2 py-0 align-middle tabular-nums">
                    {diffTea}
                  </td>
                  <td className="border border-black bg-[#FFFF00] px-2 py-0 align-middle font-bold tabular-nums">
                    {diffTot}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {((schoolTransferAdj &&
            (schoolTransferAdj.incoming.length > 0 ||
              schoolTransferAdj.outgoing.length > 0)) ||
            Boolean(simSummaryNote)) && (
            <div className="mt-2.5 max-w-[540px] rounded-md border border-[#BFDBFE] bg-[#F8FAFC] px-3 py-2 text-[0.82em] leading-[1.4] text-[#1F2937] print:mt-1.5 print:max-w-none print:rounded-none print:border-0 print:bg-transparent print:px-0 print:py-0 print:text-[0.78em] print:text-[#111827]">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#1E3A8A] print:mb-0.5 print:text-[#000000]">
                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0 print:hidden" aria-hidden="true" />
                <span>รายการตัดโอนที่เชื่อมต่ออัตโนมัติ (เรียลไทม์)</span>
              </div>
              {schoolTransferAdj && (
                <ul className="space-y-0.5 print:space-y-0">
                  {schoolTransferAdj.incoming.map((t) => (
                    <li
                      key={`in-${t.id}`}
                      className="flex items-start gap-1.5"
                    >
                      <span
                        className={`mt-0.5 inline-block shrink-0 rounded px-1 py-0 text-[0.85em] font-semibold tabular-nums print:bg-transparent print:px-0 print:text-[#000000] ${
                          isJ18TransferPosition(t.positionType)
                            ? 'bg-[#CCFBF1] text-[#0F766E]'
                            : 'bg-[#E5E7EB] text-[#4B5563]'
                        }`}
                      >
                        +{t.quantity}
                      </span>
                      <span>{formatWorkloadTransferLine(t, 'in')}</span>
                    </li>
                  ))}
                  {schoolTransferAdj.outgoing.map((t) => (
                    <li
                      key={`out-${t.id}`}
                      className="flex items-start gap-1.5"
                    >
                      <span
                        className={`mt-0.5 inline-block shrink-0 rounded px-1 py-0 text-[0.85em] font-semibold tabular-nums print:bg-transparent print:px-0 print:text-[#000000] ${
                          isJ18TransferPosition(t.positionType)
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#E5E7EB] text-[#4B5563]'
                        }`}
                      >
                        -{t.quantity}
                      </span>
                      <span>{formatWorkloadTransferLine(t, 'out')}</span>
                    </li>
                  ))}
                </ul>
              )}
              {simSummaryNote && (
                <p className="mt-1 text-[0.95em] text-[#1E40AF] print:mt-0.5 print:text-[#374151]">
                  {simSummaryNote}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Certification Signature Box (inline editable name, position, date) */}
        <div className="mt-4 flex justify-end print:mt-3">
          <div className="w-full max-w-[320px] border border-black px-4 py-2.5 text-center text-[1em] leading-[1.35] print:max-w-[290px] print:py-2 print:leading-[1.25]">
            <p>ขอรับรองว่าข้อมูลถูกต้อง</p>
            <div className="h-6 print:h-5" />
            <p>ลงชื่อ ................................................</p>
            <div className="flex items-center justify-center">
              <span>(</span>
              <input
                type="text"
                aria-label="ชื่อผู้ลงนามในกล่องรับรอง"
                value={meta.signerName}
                onChange={(e) => updateMeta({ signerName: e.target.value })}
                className="w-[210px] border-b border-dashed border-transparent bg-transparent px-1 text-center text-[1em] text-[#000000] hover:border-[#9CA3AF] focus:border-[#1E3A8A] focus:bg-[#EFF6FF] focus:outline-none print:hidden"
              />
              <span className="hidden print:inline">{meta.signerName}</span>
              <span>)</span>
            </div>
            <div className="flex items-center justify-center gap-1">
              <span className="shrink-0">ตำแหน่ง</span>
              <input
                type="text"
                aria-label="ตำแหน่งผู้ลงนามในกล่องรับรอง"
                value={meta.signerPosition}
                onChange={(e) => updateMeta({ signerPosition: e.target.value })}
                className="min-w-0 flex-1 border-b border-dashed border-transparent bg-transparent px-1 text-center text-[1em] text-[#000000] hover:border-[#9CA3AF] focus:border-[#1E3A8A] focus:bg-[#EFF6FF] focus:outline-none print:hidden"
              />
              <span className="hidden print:inline">{meta.signerPosition}</span>
            </div>
            <div>
              <input
                type="text"
                aria-label="วันที่ในกล่องรับรอง"
                value={meta.signDate}
                onChange={(e) => updateMeta({ signDate: e.target.value })}
                className="w-full border-b border-dashed border-transparent bg-transparent px-1 text-center text-[1em] text-[#000000] hover:border-[#9CA3AF] focus:border-[#1E3A8A] focus:bg-[#EFF6FF] focus:outline-none print:hidden"
              />
              <span className="hidden print:inline">{meta.signDate}</span>
            </div>
          </div>
        </div>

        {/* Yellow Formula Legend */}
        <div className="mt-2.5 flex items-center gap-3 text-[1em] print:mt-2">
          <span
            className="inline-block h-5 w-20 shrink-0 border border-black bg-[#FFFF00] print:h-4 print:w-16"
            aria-hidden="true"
          />
          <span>คือ แถบสูตรการคำนวณ ห้ามลบหรือแก้ไข</span>
        </div>
      </section>
    </div>
  );
}
