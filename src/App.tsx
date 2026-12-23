import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Calculator,
  FileText,
  GitCompareArrows,
  GraduationCap,
} from 'lucide-react';
import { ComparePeriodsView } from './components/ComparePeriodsView';
import { CompareSchoolsView } from './components/CompareSchoolsView';
import { OverallMeetingView } from './components/OverallMeetingView';
import { OverviewView } from './components/OverviewView';
import { PositionNumbersView } from './components/PositionNumbersView';
import { PositionTransferModal, type InboundRegisterPositionsPayload } from './components/PositionTransferModal';
import { SchoolDetailDrawer } from './components/SchoolDetailDrawer';
import { StaffAuthModal } from './components/StaffAuthModal';
import { StaffingCalculatorView } from './components/StaffingCalculatorView';
import { StudentBreakdownsView } from './components/StudentBreakdownsView';
import { SupabaseSetupDrawer } from './components/SupabaseSetupDrawer';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import { UploadModal } from './components/UploadModal';
import { WorkloadReportView } from './components/WorkloadReportView';
import type {
  ActiveTab,
  CriteriaStatusFilter,
  ReportPeriod,
  SchoolStaffingRecord,
  SchoolStudentBreakdown,
  StaffAuthStatus,
  SupabaseStatus,
} from './types/staffing';
import {
  computeDistrictBreakdown,
  computeSummaryFromRecords,
} from './utils/csvParser';
import {
  computeCriteriaStatusCounts,
  matchesCriteriaFilter,
} from './utils/criteriaFilter';
import { parseJsonResponse, setStaffAuthToken, staffFetch } from './utils/api';
import { normalizeSchoolName } from './utils/schoolmisParser';
import {
  applyLiveOverallToSchoolRecord,
  buildTransferAdjustmentsMap,
  computeOverallSchool,
  TRANSFER_POSITION_LABELS,
  type OverallSimulationOverride,
  type PositionTransfer,
  type TransferPositionType,
} from './utils/overallStaffingModel';
import {
  applyAllInternalTransferMoves,
  applyTransferMoveToPositions,
  revertTransferMoveInPositions,
  type PositionCategory,
  type PositionStatus,
  type SchoolPositionItem,
} from './utils/positionNumbersModel';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [workloadSubTab, setWorkloadSubTab] = useState<'report' | 'students' | 'calculator'>('report');
  const [compareSubTab, setCompareSubTab] = useState<'schools' | 'periods'>('schools');
  const [staffAuthStatus, setStaffAuthStatus] = useState<StaffAuthStatus | null>(null);
  const [isStaffAuthOpen, setIsStaffAuthOpen] = useState<boolean>(false);
  const [downloadingBackup, setDownloadingBackup] = useState<boolean>(false);

  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus | null>(null);
  const [periods, setPeriods] = useState<ReportPeriod[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [records, setRecords] = useState<SchoolStaffingRecord[]>([]);
  const [loadingPeriods, setLoadingPeriods] = useState<boolean>(true);
  const [loadingRecords, setLoadingRecords] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [studentBreakdowns, setStudentBreakdowns] = useState<SchoolStudentBreakdown[] | null>(null);
  const [studentBreakdownMode, setStudentBreakdownMode] = useState<'supabase' | 'preview'>('preview');
  const [breakdownSemesters, setBreakdownSemesters] = useState<string[]>([]);
  const [selectedBreakdownSemester, setSelectedBreakdownSemester] = useState<string>('2569-2');
  const [loadingBreakdowns, setLoadingBreakdowns] = useState<boolean>(false);

  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedCriteriaFilter, setSelectedCriteriaFilter] =
    useState<CriteriaStatusFilter>('all');

  const [compareSchoolCodes, setCompareSchoolCodes] = useState<string[]>([]);
  const [selectedSchool, setSelectedSchool] = useState<SchoolStaffingRecord | null>(null);
  const [preferredWorkloadCode, setPreferredWorkloadCode] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [uploadModalMode, setUploadModalMode] = useState<'staffing' | 'students'>('staffing');
  const [isSetupOpen, setIsSetupOpen] = useState<boolean>(false);

  const [positionNumbers, setPositionNumbers] = useState<SchoolPositionItem[]>([]);
  const [loadingPositionNumbers, setLoadingPositionNumbers] = useState<boolean>(false);
  const [savingPositionNumbers, setSavingPositionNumbers] = useState<boolean>(false);
  const [positionSaveError, setPositionSaveError] = useState<string>('');
  const [periodTransfers, setPeriodTransfers] = useState<PositionTransfer[]>([]);
  const [periodSimOverrides, setPeriodSimOverrides] = useState<
    Record<string, OverallSimulationOverride>
  >({});
  const [periodSchoolNotes, setPeriodSchoolNotes] = useState<Record<string, string>>({});
  const [quickTransferPreset, setQuickTransferPreset] = useState<{
    fromSchoolCode: string;
    positionType: TransferPositionType;
    positionNo: string;
    positionItemId?: string;
  } | null>(null);
  const [positionRegistryFocusCode, setPositionRegistryFocusCode] = useState<string | null>(null);
  const savingTransfersRef = useRef(false);
  const activePeriodIdRef = useRef('');
  activePeriodIdRef.current = selectedPeriodId;
  const positionNumbersRef = useRef<SchoolPositionItem[]>([]);
  positionNumbersRef.current = positionNumbers;
  const autoSyncedTransferSigRef = useRef<string>('');

  const isStaffAuthenticated = Boolean(staffAuthStatus?.authenticated);

  const handleUnauthorizedResponse = useCallback(() => {
    setStaffAuthToken(null);
    setStaffAuthStatus((prev) =>
      prev ? { ...prev, authenticated: false, expiresAt: null } : { mode: 'claimed', authenticated: false, expiresAt: null }
    );
    setIsStaffAuthOpen(true);
  }, []);

  const loadInitialData = useCallback(async (preferredPeriodId?: string) => {
    setLoadingPeriods(true);
    setLoadingPositionNumbers(true);
    setErrorMessage('');
    try {
      const [statusRes, periodsRes, breakdownsRes, positionsRes, authRes] = await Promise.all([
        fetch('/api/status'),
        fetch('/api/periods'),
        fetch('/api/student-breakdowns?semester=2569-2').catch(() => null),
        fetch('/api/position-numbers').catch(() => null),
        staffFetch('/api/auth/status').catch(() => null),
      ]);
      const statusData = await parseJsonResponse<SupabaseStatus>(statusRes);
      const periodsData = await parseJsonResponse<{
        periods?: ReportPeriod[];
        error?: string;
      }>(periodsRes);

      if (!periodsRes.ok) {
        throw new Error(periodsData.error || 'ไม่สามารถโหลดข้อมูลได้');
      }

      if (authRes && authRes.ok) {
        try {
          const authData = await parseJsonResponse<StaffAuthStatus>(authRes);
          setStaffAuthStatus(authData);
        } catch {
          // Non-fatal
        }
      }

      if (breakdownsRes && breakdownsRes.ok) {
        try {
          const bdData = await parseJsonResponse<{
            mode?: 'supabase' | 'preview';
            semester?: string;
            semesters?: string[];
            records?: SchoolStudentBreakdown[];
          }>(breakdownsRes);
          if (Array.isArray(bdData.records)) {
            setStudentBreakdowns(bdData.records);
            setStudentBreakdownMode(bdData.mode === 'supabase' ? 'supabase' : 'preview');
          }
          if (Array.isArray(bdData.semesters)) {
            setBreakdownSemesters(bdData.semesters);
          }
          if (bdData.semester) {
            setSelectedBreakdownSemester(bdData.semester);
          }
        } catch {
          // Non-fatal; WorkloadReportView still keeps bundled fallback
        }
      }

      if (positionsRes && positionsRes.ok) {
        try {
          const posData = await parseJsonResponse<{
            ready?: boolean;
            items?: SchoolPositionItem[];
          }>(positionsRes);
          if (Array.isArray(posData.items)) {
            setPositionNumbers(posData.items);
          }
        } catch {
          // Non-fatal
        }
      }

      setSupabaseStatus(statusData);
      const list = periodsData.periods ?? [];
      setPeriods(list);

      if (list.length > 0) {
        const target =
          preferredPeriodId && list.some((p) => p.id === preferredPeriodId)
            ? preferredPeriodId
            : list[0].id;
        setSelectedPeriodId(target);
      } else {
        setSelectedPeriodId('');
        setRecords([]);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล'
      );
    } finally {
      setLoadingPeriods(false);
      setLoadingPositionNumbers(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (!selectedPeriodId) return;
    let active = true;
    setLoadingRecords(true);
    setErrorMessage('');

    fetch(`/api/periods/${selectedPeriodId}/records`)
      .then(async (res) => {
        const data = await parseJsonResponse<{ records: SchoolStaffingRecord[]; error?: string }>(
          res
        );
        if (!res.ok) throw new Error(data.error || 'โหลดข้อมูลโรงเรียนไม่สำเร็จ');
        return data;
      })
      .then((data) => {
        if (!active) return;
        const loaded = data.records ?? [];
        setRecords(loaded);
        setCompareSchoolCodes((prev) =>
          prev.filter((code) => loaded.some((r) => r.school_code === code))
        );
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลโรงเรียนได้'
        );
      })
      .finally(() => {
        if (active) setLoadingRecords(false);
      });

    return () => {
      active = false;
    };
  }, [selectedPeriodId]);

  // Keep periodTransfers, periodSimOverrides & periodSchoolNotes synced in real time for the active period
  const refreshOverallState = useCallback(async (periodId: string) => {
    if (!periodId) {
      setPeriodTransfers([]);
      setPeriodSimOverrides({});
      setPeriodSchoolNotes({});
      return;
    }
    try {
      const res = await fetch(`/api/overall-state/${encodeURIComponent(periodId)}`);
      if (!res.ok) return;
      if (savingTransfersRef.current || activePeriodIdRef.current !== periodId) {
        return;
      }
      const data = await parseJsonResponse<{
        sim_overrides?: Record<string, OverallSimulationOverride>;
        ui_settings?: {
          transfers?: PositionTransfer[];
          schoolNotes?: Record<string, string>;
        };
      }>(res);
      if (savingTransfersRef.current || activePeriodIdRef.current !== periodId) {
        return;
      }
      const list = data.ui_settings?.transfers;
      setPeriodTransfers(Array.isArray(list) ? list : []);
      const overrides = data.sim_overrides;
      setPeriodSimOverrides(
        overrides && typeof overrides === 'object' && !Array.isArray(overrides)
          ? overrides
          : {}
      );
      const notes = data.ui_settings?.schoolNotes;
      setPeriodSchoolNotes(
        notes && typeof notes === 'object' && !Array.isArray(notes) ? notes : {}
      );
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    refreshOverallState(selectedPeriodId);
  }, [selectedPeriodId, refreshOverallState]);

  useEffect(() => {
    if (!selectedPeriodId) return;
    if (
      activeTab !== 'overview' &&
      activeTab !== 'workload' &&
      activeTab !== 'position-numbers'
    )
      return;

    refreshOverallState(selectedPeriodId);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        refreshOverallState(selectedPeriodId);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshOverallState(selectedPeriodId);
      }
    }, 10000);

    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [activeTab, selectedPeriodId, refreshOverallState]);

  const effectiveTransferState = useMemo(
    () => applyAllInternalTransferMoves(positionNumbers, periodTransfers),
    [positionNumbers, periodTransfers]
  );
  const effectivePositionNumbers = effectiveTransferState.items;

  // Auto-persist any unmoved internal transfers straight to Supabase once authenticated staff is loaded
  useEffect(() => {
    if (
      !isStaffAuthenticated ||
      loadingPositionNumbers ||
      savingPositionNumbers ||
      savingTransfersRef.current ||
      !selectedPeriodId ||
      effectiveTransferState.movedCount === 0
    ) {
      return;
    }
    const sig = `${selectedPeriodId}::${effectiveTransferState.updatedTransfers
      .map((t) => `${t.id}:${(t.movedPositionIds ?? []).join(',')}`)
      .join('|')}`;
    if (autoSyncedTransferSigRef.current === sig) return;
    autoSyncedTransferSigRef.current = sig;
    void handleSyncPendingTransfers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isStaffAuthenticated,
    loadingPositionNumbers,
    savingPositionNumbers,
    selectedPeriodId,
    effectiveTransferState,
  ]);

  const computedSchoolsForTransfers = useMemo(() => {
    const adjMap = buildTransferAdjustmentsMap(periodTransfers);
    return records.map((r) =>
      computeOverallSchool(
        r,
        periodSimOverrides[r.school_code],
        undefined,
        adjMap.get(r.school_code)
      )
    );
  }, [records, periodTransfers, periodSimOverrides]);

  async function handleReplacePositionNumbers(
    nextItems: SchoolPositionItem[],
    logEntry?: {
      action_type: string;
      school_code?: string;
      school_name?: string;
      summary: string;
      details?: Record<string, unknown>;
    }
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return { ok: false, error: 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนบันทึกข้อมูล' };
    }
    const previousItems = positionNumbers;
    setPositionNumbers(nextItems);
    setSavingPositionNumbers(true);
    setPositionSaveError('');
    try {
      const res = await staffFetch('/api/position-numbers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: nextItems }),
      });
      if (res.status === 401) {
        setPositionNumbers(previousItems);
        handleUnauthorizedResponse();
        return { ok: false, error: 'สิทธิ์เจ้าหน้าที่หมดอายุ กรุณายืนยันรหัสผ่านใหม่' };
      }
      const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'บันทึกทะเบียนเลขที่ตำแหน่งลง Supabase ไม่สำเร็จ');
      }
      positionNumbersRef.current = nextItems;
      if (logEntry) {
        staffFetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            period_id: selectedPeriodId || null,
            target_scope: 'position_numbers',
            ...logEntry,
          }),
        }).catch(() => {});
      }
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'บันทึกทะเบียนเลขที่ตำแหน่งไม่สำเร็จ';
      setPositionNumbers(previousItems);
      setPositionSaveError(msg);
      return { ok: false, error: msg };
    } finally {
      setSavingPositionNumbers(false);
    }
  }

  async function handleImportPayrollPositions(payload: {
    items: SchoolPositionItem[];
    replaceScope: 'all' | 'matching_units' | 'merge';
    sourcePeriod: string;
    sourceFilename: string;
    genderSummary?: unknown;
  }): Promise<{ ok: boolean; importedCount?: number; totalCount?: number; error?: string }> {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return { ok: false, error: 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนนำเข้าข้อมูล' };
    }
    setSavingPositionNumbers(true);
    setPositionSaveError('');
    try {
      const res = await staffFetch('/api/position-numbers/import-payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorizedResponse();
        return { ok: false, error: 'สิทธิ์เจ้าหน้าที่หมดอายุ กรุณายืนยันรหัสผ่านใหม่' };
      }
      const data = await parseJsonResponse<{
        ok?: boolean;
        items?: SchoolPositionItem[];
        importedCount?: number;
        totalCount?: number;
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่ายลง Supabase ไม่สำเร็จ');
      }
      if (Array.isArray(data.items)) {
        setPositionNumbers(data.items);
      }
      return {
        ok: true,
        importedCount: data.importedCount,
        totalCount: data.totalCount,
      };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่ายไม่สำเร็จ';
      setPositionSaveError(msg);
      return { ok: false, error: msg };
    } finally {
      setSavingPositionNumbers(false);
    }
  }

  async function persistPeriodTransfersFromRegistry(
    nextTransfers: PositionTransfer[],
    logEntry?: {
      action_type: string;
      school_code?: string;
      school_name?: string;
      summary: string;
      details?: Record<string, unknown>;
    }
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return { ok: false, error: 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนตัดโอนตำแหน่ง' };
    }
    const previousTransfers = periodTransfers;
    savingTransfersRef.current = true;
    setPeriodTransfers(nextTransfers);
    if (!selectedPeriodId) {
      savingTransfersRef.current = false;
      return { ok: true };
    }
    try {
      const res = await staffFetch(
        `/api/overall-state/${encodeURIComponent(selectedPeriodId)}/transfers`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transfers: nextTransfers }),
        }
      );
      if (res.status === 401) {
        setPeriodTransfers(previousTransfers);
        handleUnauthorizedResponse();
        return { ok: false, error: 'สิทธิ์เจ้าหน้าที่หมดอายุ กรุณายืนยันรหัสผ่านใหม่' };
      }
      const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) {
        setPeriodTransfers(previousTransfers);
        return {
          ok: false,
          error: data.error || 'บันทึกรายการตัดโอนลงฐานข้อมูลไม่สำเร็จ',
        };
      }
      if (logEntry) {
        staffFetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            period_id: selectedPeriodId,
            target_scope: 'overall_meeting',
            ...logEntry,
          }),
        }).catch(() => {});
      }
      return { ok: true };
    } catch (err) {
      setPeriodTransfers(previousTransfers);
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'เชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกรายการตัดโอนไม่สำเร็จ',
      };
    } finally {
      savingTransfersRef.current = false;
    }
  }

  async function handleMovePositionsOnTransfer(transfer: PositionTransfer): Promise<string[]> {
    const { nextItems, movedIds } = applyTransferMoveToPositions(
      positionNumbersRef.current,
      transfer
    );
    if (movedIds.length === 0) return [];
    const res = await handleReplacePositionNumbers(nextItems, {
      action_type: 'position_move',
      school_code: transfer.toSchoolCode,
      school_name: transfer.toSchoolName,
      summary: `ย้ายทะเบียนเลขที่ตำแหน่ง ${movedIds.length} อัตรา: ${transfer.fromSchoolName} → ${transfer.toSchoolName}`,
      details: { transferId: transfer.id, movedIds },
    });
    if (!res.ok) {
      throw new Error(res.error || 'ย้ายตำแหน่งไปยังโรงเรียนปลายทางไม่สำเร็จ');
    }
    positionNumbersRef.current = nextItems;
    return movedIds;
  }

  async function handleRevertPositionsOnTransfer(transfer: PositionTransfer) {
    const { nextItems, revertedIds } = revertTransferMoveInPositions(
      positionNumbersRef.current,
      transfer
    );
    if (revertedIds.length === 0) return;
    const res = await handleReplacePositionNumbers(nextItems, {
      action_type: 'position_move_undo',
      school_code: transfer.fromSchoolCode,
      school_name: transfer.fromSchoolName,
      summary: `คืนทะเบียนเลขที่ตำแหน่ง ${revertedIds.length} อัตรา กลับไปยัง ${transfer.fromSchoolName}`,
      details: { transferId: transfer.id, revertedIds },
    });
    if (res.ok) {
      positionNumbersRef.current = nextItems;
    }
  }

  async function handleClearPositionsOnTransfers(transfersToClear: PositionTransfer[]) {
    let working = positionNumbersRef.current;
    let totalReverted = 0;
    for (const tx of transfersToClear) {
      const { nextItems, revertedIds } = revertTransferMoveInPositions(working, tx);
      if (revertedIds.length > 0) {
        working = nextItems;
        totalReverted += revertedIds.length;
      }
    }
    if (totalReverted === 0) return;
    const res = await handleReplacePositionNumbers(working, {
      action_type: 'position_move_undo',
      summary: `คืนทะเบียนเลขที่ตำแหน่งทั้งหมด ${totalReverted} อัตรา จากการล้างรายการตัดโอน`,
      details: { totalReverted },
    });
    if (res.ok) {
      positionNumbersRef.current = working;
    }
  }

  async function handleSyncPendingTransfers(
    transferIds?: string[]
  ): Promise<{ ok: boolean; movedCount?: number; error?: string }> {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return { ok: false, error: 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนซิงค์การตัดโอน' };
    }
    const filterSet = transferIds && transferIds.length > 0 ? new Set(transferIds) : null;
    let workingItems = positionNumbersRef.current;
    let totalMoved = 0;
    const prevTransfers = periodTransfers;
    const updatedTransfers = periodTransfers.map((tx) => {
      if (filterSet && !filterSet.has(tx.id)) return tx;
      if ((tx.transferScope ?? 'internal') !== 'internal') return tx;
      const { nextItems, movedIds } = applyTransferMoveToPositions(workingItems, tx);
      if (movedIds.length === 0) return tx;
      workingItems = nextItems;
      totalMoved += movedIds.length;
      const mergedIds = Array.from(new Set([...(tx.movedPositionIds ?? []), ...movedIds]));
      return { ...tx, movedPositionIds: mergedIds };
    });

    if (totalMoved === 0) {
      return { ok: true, movedCount: 0 };
    }

    const txSave = await persistPeriodTransfersFromRegistry(updatedTransfers, {
      action_type: 'position_move',
      summary: `ซิงค์ย้ายแถวตำแหน่งจากรายการตัดโอนเดิมจำนวน ${totalMoved} อัตรา`,
      details: { totalMoved, transferIds: transferIds ?? null },
    });
    if (!txSave.ok) {
      return { ok: false, error: txSave.error || 'อัปเดตรายการตัดโอนไม่สำเร็จ' };
    }

    const posSave = await handleReplacePositionNumbers(workingItems, {
      action_type: 'position_move',
      summary: `ย้ายทะเบียนเลขที่ตำแหน่งที่ค้างอยู่ ${totalMoved} อัตรา ไปยังโรงเรียนปลายทาง`,
      details: { totalMoved, transferIds: transferIds ?? null },
    });
    if (!posSave.ok) {
      await persistPeriodTransfersFromRegistry(prevTransfers);
      return {
        ok: false,
        error: posSave.error || 'บันทึกการย้ายแถวตำแหน่งไปยังโรงเรียนปลายทางไม่สำเร็จ',
      };
    }

    positionNumbersRef.current = workingItems;
    return { ok: true, movedCount: totalMoved };
  }

  async function handleRegisterInboundPositions(payload: InboundRegisterPositionsPayload) {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    if (!payload.positionNumbers || payload.positionNumbers.length === 0) return;

    const mapTypeToRegistry = (
      posType: TransferPositionType
    ): { category: PositionCategory; status: PositionStatus; positionTitle: string } => {
      switch (posType) {
        case 'vacant_teacher':
          return { category: 'teacher', status: 'vacant', positionTitle: 'ครู (ว่าง จ.18 รับโอน)' };
        case 'actual_teacher':
          return { category: 'teacher', status: 'occupied', positionTitle: 'ครู' };
        case 'vacant_deputy':
          return {
            category: 'deputy',
            status: 'vacant',
            positionTitle: 'รองผู้อำนวยการสถานศึกษา (ว่าง จ.18 รับโอน)',
          };
        case 'actual_deputy':
          return { category: 'deputy', status: 'occupied', positionTitle: 'รองผู้อำนวยการสถานศึกษา' };
        case 'vacant_director':
          return {
            category: 'director',
            status: 'vacant',
            positionTitle: 'ผู้อำนวยการสถานศึกษา (ว่าง จ.18 รับโอน)',
          };
        case 'actual_director':
          return { category: 'director', status: 'occupied', positionTitle: 'ผู้อำนวยการสถานศึกษา' };
        case 'royal_decree_teacher':
          return { category: 'royal_decree', status: 'occupied', positionTitle: 'พนักงานราชการ (พรก.)' };
        case 'contract_teacher':
          return { category: 'contract', status: 'occupied', positionTitle: 'ครูอัตราจ้าง' };
      }
    };

    const meta = mapTypeToRegistry(payload.positionType);
    const existingPayNoSet = new Set(
      positionNumbers
        .map((p) => (p.directPayNo ?? '').trim().toLowerCase())
        .filter(Boolean)
    );
    const nowIso = new Date().toISOString();
    const newItems: SchoolPositionItem[] = [];

    payload.positionNumbers.forEach((rawNo, idx) => {
      const cleanNo = rawNo.trim();
      if (!cleanNo) return;
      const directPayNo = (payload.directPayNumbers[idx] ?? '').trim();
      const lowerPay = directPayNo.toLowerCase();
      if (lowerPay && existingPayNoSet.has(lowerPay)) return;
      if (lowerPay) existingPayNoSet.add(lowerPay);
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${idx}`;
      newItems.push({
        id,
        schoolCode: payload.schoolCode,
        schoolName: payload.schoolName,
        unitType: 'school',
        directPayNo,
        positionNo: cleanNo,
        category: meta.category,
        positionTitle: meta.positionTitle,
        academicRank: '',
        status: meta.status,
        holderName: '',
        majorSubject: '',
        sourcePeriod: currentPeriodLabel || 'รับโอนจากเขตอื่น',
        note: `รับโอนจาก ${payload.externalDistrictName}`,
        updatedAt: nowIso,
      });
    });

    if (newItems.length === 0) return;

    await handleReplacePositionNumbers([...positionNumbers, ...newItems], {
      action_type: 'position_numbers_edit',
      school_code: payload.schoolCode,
      school_name: payload.schoolName,
      summary: `ขึ้นทะเบียนตำแหน่งเลขที่รับโอนจาก ${payload.externalDistrictName} เข้า ${payload.schoolName} (${newItems.map((i) => i.positionNo).join(', ')})`,
      details: {
        externalDistrictName: payload.externalDistrictName,
        addedCount: newItems.length,
        positionNumbers: newItems.map((i) => i.positionNo),
      },
    });
  }

  const districts = useMemo(
    () =>
      Array.from(new Set(records.map((r) => r.district).filter(Boolean))).sort(),
    [records]
  );

  const sizes = useMemo(() => {
    const order = ['ขนาดเล็ก', 'ขนาดกลาง', 'ขนาดใหญ่'];
    return Array.from(new Set(records.map((r) => r.school_size).filter(Boolean))).sort(
      (a, b) => {
        const ia = order.indexOf(a);
        const ib = order.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      }
    );
  }, [records]);

  const types = useMemo(
    () =>
      Array.from(new Set(records.map((r) => r.school_type).filter(Boolean))).sort(),
    [records]
  );

  const recordsBySizeAndType = useMemo(
    () =>
      records.filter((r) => {
        if (selectedSize !== 'all' && r.school_size !== selectedSize) return false;
        if (selectedType !== 'all' && r.school_type !== selectedType) return false;
        return true;
      }),
    [records, selectedSize, selectedType]
  );

  const recordsByDimensions = useMemo(
    () =>
      recordsBySizeAndType.filter(
        (r) => selectedDistrict === 'all' || r.district === selectedDistrict
      ),
    [recordsBySizeAndType, selectedDistrict]
  );

  const criteriaCounts = useMemo(
    () => computeCriteriaStatusCounts(recordsByDimensions),
    [recordsByDimensions]
  );

  const filteredRecords = useMemo(
    () =>
      recordsByDimensions.filter((r) =>
        matchesCriteriaFilter(r, selectedCriteriaFilter)
      ),
    [recordsByDimensions, selectedCriteriaFilter]
  );

  const summary = useMemo(
    () => computeSummaryFromRecords(filteredRecords),
    [filteredRecords]
  );

  const districtBreakdown = useMemo(
    () =>
      computeDistrictBreakdown(
        recordsBySizeAndType.filter((r) =>
          matchesCriteriaFilter(r, selectedCriteriaFilter)
        )
      ),
    [recordsBySizeAndType, selectedCriteriaFilter]
  );

  // Real-time live records for Overview (merged with simulation overrides & transfers from ตารางอัตรากำลัง)
  const effectiveOverviewRecords = useMemo(() => {
    const adjMap = buildTransferAdjustmentsMap(periodTransfers);
    return records.map((r) =>
      applyLiveOverallToSchoolRecord(
        r,
        periodSimOverrides[r.school_code],
        adjMap.get(r.school_code)
      )
    );
  }, [records, periodTransfers, periodSimOverrides]);

  const overviewRecordsBySizeAndType = useMemo(
    () =>
      effectiveOverviewRecords.filter((r) => {
        if (selectedSize !== 'all' && r.school_size !== selectedSize) return false;
        if (selectedType !== 'all' && r.school_type !== selectedType) return false;
        return true;
      }),
    [effectiveOverviewRecords, selectedSize, selectedType]
  );

  const overviewRecordsByDimensions = useMemo(
    () =>
      overviewRecordsBySizeAndType.filter(
        (r) => selectedDistrict === 'all' || r.district === selectedDistrict
      ),
    [overviewRecordsBySizeAndType, selectedDistrict]
  );

  const overviewCriteriaCounts = useMemo(
    () => computeCriteriaStatusCounts(overviewRecordsByDimensions),
    [overviewRecordsByDimensions]
  );

  const overviewFilteredRecords = useMemo(
    () =>
      overviewRecordsByDimensions.filter((r) =>
        matchesCriteriaFilter(r, selectedCriteriaFilter)
      ),
    [overviewRecordsByDimensions, selectedCriteriaFilter]
  );

  const overviewSummary = useMemo(
    () => computeSummaryFromRecords(overviewFilteredRecords),
    [overviewFilteredRecords]
  );

  const overviewDistrictBreakdown = useMemo(
    () =>
      computeDistrictBreakdown(
        overviewRecordsBySizeAndType.filter((r) =>
          matchesCriteriaFilter(r, selectedCriteriaFilter)
        )
      ),
    [overviewRecordsBySizeAndType, selectedCriteriaFilter]
  );

  const currentPeriod = periods.find((p) => p.id === selectedPeriodId);
  const currentPeriodLabel = currentPeriod
    ? `${currentPeriod.month_label} ${currentPeriod.buddhist_year}`
    : '';

  const hasActiveFilters =
    selectedDistrict !== 'all' ||
    selectedSize !== 'all' ||
    selectedType !== 'all' ||
    selectedCriteriaFilter !== 'all';

  function handleResetFilters() {
    setSelectedDistrict('all');
    setSelectedSize('all');
    setSelectedType('all');
    setSelectedCriteriaFilter('all');
  }

  function handleToggleCompareCode(code: string) {
    setCompareSchoolCodes((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 6) return prev;
      return [...prev, code];
    });
  }

  async function handleLockStaff() {
    try {
      await staffFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Non-fatal
    }
    setStaffAuthToken(null);
    setStaffAuthStatus((prev) =>
      prev ? { ...prev, authenticated: false, expiresAt: null } : null
    );
  }

  async function handleDownloadBackup() {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    setDownloadingBackup(true);
    setErrorMessage('');
    try {
      const res = await staffFetch('/api/backup');
      if (res.status === 401) {
        handleUnauthorizedResponse();
        return;
      }
      if (!res.ok) {
        const errData = await parseJsonResponse<{ error?: string }>(res).catch(
          (): { error?: string } => ({})
        );
        throw new Error(errData.error || 'ไม่สามารถสร้างไฟล์สำรองข้อมูลได้');
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const todayStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `สำรองข้อมูล_สพป_มส1_${todayStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถสำรองข้อมูลทั้งระบบได้'
      );
    } finally {
      setDownloadingBackup(false);
    }
  }

  async function handleDeletePeriod(periodId: string) {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const res = await staffFetch(`/api/periods/${periodId}`, { method: 'DELETE' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
    if (!res.ok) {
      setErrorMessage(data.error || 'ไม่สามารถลบงวดข้อมูลได้');
      return;
    }
    const nextFallback = periods.find((p) => p.id !== periodId)?.id;
    await loadInitialData(nextFallback);
  }

  async function handleDeleteYear(buddhistYear: number) {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const res = await staffFetch(`/api/years/${buddhistYear}`, { method: 'DELETE' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
    if (!res.ok) {
      setErrorMessage(data.error || 'ไม่สามารถลบข้อมูลรายปีได้');
      return;
    }
    const nextFallback = periods.find((p) => p.buddhist_year !== buddhistYear)?.id;
    await loadInitialData(nextFallback);
  }

  async function handleDeleteAllPeriods() {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const res = await staffFetch('/api/periods', { method: 'DELETE' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
    if (!res.ok) {
      setErrorMessage(data.error || 'ไม่สามารถลบข้อมูลทั้งหมดได้');
      return;
    }
    setSelectedPeriodId('');
    setRecords([]);
    setCompareSchoolCodes([]);
    await loadInitialData();
  }

  function handleOpenUpload(mode: 'staffing' | 'students' = 'staffing') {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    setUploadModalMode(mode);
    setIsUploadOpen(true);
  }

  function handleUploadSuccess(savedPeriod: ReportPeriod) {
    setIsUploadOpen(false);
    loadInitialData(savedPeriod.id);
    setActiveTab('overview');
  }

  async function refreshBreakdowns(semester = selectedBreakdownSemester) {
    setLoadingBreakdowns(true);
    try {
      const qs = semester ? `?semester=${encodeURIComponent(semester)}` : '';
      const res = await fetch(`/api/student-breakdowns${qs}`);
      if (!res.ok) return;
      const bdData = await parseJsonResponse<{
        mode?: 'supabase' | 'preview';
        semester?: string;
        semesters?: string[];
        records?: SchoolStudentBreakdown[];
      }>(res);
      if (Array.isArray(bdData.records)) {
        setStudentBreakdowns(bdData.records);
        setStudentBreakdownMode(bdData.mode === 'supabase' ? 'supabase' : 'preview');
      }
      if (Array.isArray(bdData.semesters)) {
        setBreakdownSemesters(bdData.semesters);
      }
      if (bdData.semester) {
        setSelectedBreakdownSemester(bdData.semester);
      }
    } finally {
      setLoadingBreakdowns(false);
    }
  }

  async function handleSelectBreakdownSemester(sem: string) {
    setSelectedBreakdownSemester(sem);
    await refreshBreakdowns(sem);
  }

  async function handleDeleteStudentBreakdown(id: string) {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const res = await staffFetch(`/api/student-breakdowns/${id}`, { method: 'DELETE' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
    if (!res.ok) {
      throw new Error(data.error || 'ไม่สามารถลบข้อมูลโรงเรียนได้');
    }
    setStudentBreakdowns((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
    await refreshBreakdowns(selectedBreakdownSemester);
  }

  async function handleDeleteStudentSemester(semester: string) {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const qs =
      semester && semester !== 'all' ? `?semester=${encodeURIComponent(semester)}` : '';
    const res = await staffFetch(`/api/student-breakdowns${qs}`, { method: 'DELETE' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
    if (!res.ok) {
      throw new Error(data.error || 'ไม่สามารถลบข้อมูลนักเรียนแยกชั้นได้');
    }
    await refreshBreakdowns(semester === 'all' ? '' : semester);
  }

  async function handleSeedDefaultBreakdowns() {
    if (!isStaffAuthenticated) {
      setIsStaffAuthOpen(true);
      return;
    }
    const res = await staffFetch('/api/student-breakdowns/seed', { method: 'POST' });
    if (res.status === 401) {
      handleUnauthorizedResponse();
      return;
    }
    const data = await parseJsonResponse<{
      ok?: boolean;
      mode?: 'supabase' | 'preview';
      semester?: string;
      records?: SchoolStudentBreakdown[];
      error?: string;
    }>(res);
    if (!res.ok) {
      throw new Error(data.error || 'ไม่สามารถกู้คืนข้อมูลเริ่มต้น SchoolMIS ได้');
    }
    setSelectedBreakdownSemester(data.semester || '2569-2');
    await refreshBreakdowns(data.semester || '2569-2');
  }

  function handleStudentBreakdownSuccess(
    savedRecords: SchoolStudentBreakdown[],
    mode: 'supabase' | 'preview'
  ) {
    const uploadedSem = savedRecords[0]?.semester || '2569-2';
    setStudentBreakdowns(savedRecords);
    setStudentBreakdownMode(mode);
    setSelectedBreakdownSemester(uploadedSem);
    setBreakdownSemesters((prev) =>
      prev.includes(uploadedSem) ? prev : [uploadedSem, ...prev].sort((a, b) => b.localeCompare(a))
    );
    setIsUploadOpen(false);
    setWorkloadSubTab('students');
    setActiveTab('workload');
  }

  function handleOpenWorkloadFromBreakdown(row: SchoolStudentBreakdown) {
    const match =
      records.find((r) => r.school_code === row.school_code) ??
      records.find(
        (r) => normalizeSchoolName(r.school_name) === normalizeSchoolName(row.school_name)
      );
    if (match) {
      if (!filteredRecords.some((r) => r.school_code === match.school_code)) {
        handleResetFilters();
      }
      setPreferredWorkloadCode(match.school_code);
    }
    setWorkloadSubTab('report');
    setActiveTab('workload');
  }

  function renderWorkloadSubTabs() {
    const items = [
      {
        id: 'report' as const,
        label: 'แบบรายงานปริมาณงานรายโรงเรียน (A4)',
        icon: FileText,
      },
      {
        id: 'students' as const,
        label: 'ข้อมูลนักเรียนแยกชั้น (SchoolMIS)',
        icon: GraduationCap,
      },
      {
        id: 'calculator' as const,
        label: 'คำนวณอัตรากำลัง (ทีละขั้นตอน)',
        icon: Calculator,
      },
    ];

    return (
      <div
        role="tablist"
        aria-label="เมนูย่อยปริมาณงานและนักเรียน"
        className="inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#EEF2F6] p-1.5 shadow-xs print:hidden"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = workloadSubTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setWorkloadSubTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                isActive
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm'
                  : 'border-[#D1D5DB] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-[#4B5563]'}`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#111827] print:bg-white">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isStaffAuthenticated={isStaffAuthenticated}
        onOpenStaffAuth={() => setIsStaffAuthOpen(true)}
        onLockStaff={handleLockStaff}
        onOpenUpload={() => handleOpenUpload('staffing')}
        onDownloadBackup={handleDownloadBackup}
        downloadingBackup={downloadingBackup}
      />

      {periods.length > 0 && (
        <Toolbar
          periods={periods}
          selectedPeriodId={selectedPeriodId}
          onSelectPeriod={setSelectedPeriodId}
          districts={districts}
          selectedDistrict={selectedDistrict}
          onSelectDistrict={setSelectedDistrict}
          sizes={sizes}
          selectedSize={selectedSize}
          onSelectSize={setSelectedSize}
          types={types}
          selectedType={selectedType}
          onSelectType={setSelectedType}
          selectedCriteriaFilter={selectedCriteriaFilter}
          onSelectCriteriaFilter={setSelectedCriteriaFilter}
          criteriaCounts={activeTab === 'overview' ? overviewCriteriaCounts : criteriaCounts}
          onResetFilters={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          supabaseStatus={supabaseStatus}
          onOpenSetup={() => setIsSetupOpen(true)}
        />
      )}

      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 print:max-w-none print:px-0 print:py-0">
        {/* Discreet Supabase setup notice only when not yet connected */}
        {supabaseStatus && !supabaseStatus.tablesReady && (
          <div className="mb-6 flex flex-col gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between print:hidden">
            <p className="text-[#4B5563]">
              <strong className="font-semibold text-[#111827]">สถานะฐานข้อมูล:</strong>{' '}
              {supabaseStatus.message}
            </p>
            <button
              type="button"
              onClick={() => setIsSetupOpen(true)}
              className="self-start font-medium text-[#1E3A8A] hover:underline sm:self-auto whitespace-nowrap shrink-0"
            >
              ตั้งค่า Supabase และดู Schema SQL
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-sm text-[#B91C1C] print:hidden">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => loadInitialData(selectedPeriodId)}
              className="font-semibold underline whitespace-nowrap shrink-0"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {loadingPeriods || loadingRecords ? (
          <div className="space-y-6" aria-busy="true" aria-label="กำลังโหลดข้อมูล">
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#E5E7EB] sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="bg-white p-5">
                  <div className="h-3.5 w-28 animate-pulse rounded bg-[#F3F4F6]" />
                  <div className="mt-3 h-8 w-24 animate-pulse rounded bg-[#F3F4F6]" />
                  <div className="mt-3 h-3.5 w-40 animate-pulse rounded bg-[#F3F4F6]" />
                </div>
              ))}
            </div>
            <div className="h-72 animate-pulse rounded-lg border border-[#E5E7EB] bg-white" />
          </div>
        ) : activeTab === 'workload' && (workloadSubTab === 'students' || workloadSubTab === 'calculator') ? (
          <div className="space-y-4">
            {renderWorkloadSubTabs()}
            {workloadSubTab === 'students' ? (
              <StudentBreakdownsView
                records={studentBreakdowns ?? []}
                staffingRecords={records}
                semesters={breakdownSemesters}
                selectedSemester={selectedBreakdownSemester}
                mode={studentBreakdownMode}
                supabaseStatus={supabaseStatus}
                loading={loadingBreakdowns}
                selectedCriteriaFilter={selectedCriteriaFilter}
                onSelectCriteriaFilter={setSelectedCriteriaFilter}
                onSelectSemester={handleSelectBreakdownSemester}
                onOpenUploadStudents={() => handleOpenUpload('students')}
                onDeleteRecord={handleDeleteStudentBreakdown}
                onDeleteSemester={handleDeleteStudentSemester}
                onSeedDefault={handleSeedDefaultBreakdowns}
                onOpenWorkload={handleOpenWorkloadFromBreakdown}
                onOpenSetup={() => setIsSetupOpen(true)}
                isStaffAuthenticated={isStaffAuthenticated}
                onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
              />
            ) : (
              <StaffingCalculatorView
                records={records}
                studentBreakdowns={studentBreakdowns}
                transfers={periodTransfers}
                preferredSchoolCode={preferredWorkloadCode}
                periodLabel={currentPeriodLabel}
              />
            )}
          </div>
        ) : periods.length === 0 ? (
          <section className="rounded-lg border border-dashed border-[#D1D5DB] bg-white px-6 py-14 text-center">
            <h1 className="text-xl font-semibold text-[#111827]">
              ยังไม่มีข้อมูลอัตรากำลังในระบบ
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[#6B7280] leading-relaxed">
              ระบบพร้อมสำหรับเริ่มต้นใหม่แบบว่างเปล่า กรุณาอัปโหลดไฟล์ CSV รายงานอัตรากำลังตามปี พ.ศ. และเดือนที่ต้องการเพื่อแสดงผลแดชบอร์ด
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleOpenUpload('staffing')}
                className="rounded-md bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF]"
              >
                {isStaffAuthenticated ? 'นำเข้าไฟล์ CSV ใหม่' : 'เข้าสู่โหมดเจ้าหน้าที่เพื่อนำเข้า CSV'}
              </button>
              {!supabaseStatus?.tablesReady && (
                <button
                  type="button"
                  onClick={() => setIsSetupOpen(true)}
                  className="rounded-md border border-[#D1D5DB] bg-white px-5 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
                >
                  ตั้งค่าการเชื่อมต่อ Supabase
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewView
                records={overviewFilteredRecords}
                allDimensionRecords={overviewRecordsByDimensions}
                allPeriodRecords={effectiveOverviewRecords}
                rawPeriodRecords={records}
                summary={overviewSummary}
                districtBreakdown={overviewDistrictBreakdown}
                periods={periods}
                selectedPeriodId={selectedPeriodId}
                selectedDistrict={selectedDistrict}
                selectedSize={selectedSize}
                selectedType={selectedType}
                selectedCriteriaFilter={selectedCriteriaFilter}
                onSelectCriteriaFilter={setSelectedCriteriaFilter}
                onSelectPeriod={setSelectedPeriodId}
                onSelectDistrict={setSelectedDistrict}
                onSelectSchool={setSelectedSchool}
                onNavigateToSchools={() => setActiveTab('overall-meeting')}
                transfers={periodTransfers}
                simOverrides={periodSimOverrides}
                positionNumbers={effectivePositionNumbers}
                studentBreakdowns={studentBreakdowns}
                onNavigateToOverallTransfers={() => setActiveTab('overall-meeting')}
              />
            )}

            {activeTab === 'overall-meeting' && (
              <OverallMeetingView
                records={recordsByDimensions}
                allPeriodRecords={records}
                periods={periods}
                selectedPeriodId={selectedPeriodId}
                onSelectPeriod={setSelectedPeriodId}
                periodLabel={currentPeriodLabel}
                buddhistYear={currentPeriod?.buddhist_year}
                districts={districts}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={setSelectedDistrict}
                selectedCriteriaFilter={selectedCriteriaFilter}
                onSelectCriteriaFilter={setSelectedCriteriaFilter}
                onSelectSchool={setSelectedSchool}
                positionNumbers={effectivePositionNumbers}
                transfers={periodTransfers}
                onTransfersChange={setPeriodTransfers}
                onSimOverridesChange={setPeriodSimOverrides}
                onSchoolNotesChange={setPeriodSchoolNotes}
                onRegisterInboundPositions={handleRegisterInboundPositions}
                onPersistTransfers={(next) => persistPeriodTransfersFromRegistry(next)}
                onMovePositionsOnTransfer={handleMovePositionsOnTransfer}
                onRevertPositionsOnTransfer={handleRevertPositionsOnTransfer}
                onClearPositionsOnTransfers={handleClearPositionsOnTransfers}
                onOpenPositionRegistry={() => setActiveTab('position-numbers')}
                onViewDestinationSchool={(code) => {
                  setPositionRegistryFocusCode(code);
                  setActiveTab('position-numbers');
                }}
                supabaseStatus={supabaseStatus}
                onOpenSetup={() => setIsSetupOpen(true)}
                isStaffAuthenticated={isStaffAuthenticated}
                onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
                compareCodes={compareSchoolCodes}
                onToggleCompareCode={handleToggleCompareCode}
                onGoToCompare={() => {
                  setCompareSubTab('schools');
                  setActiveTab('compare');
                }}
              />
            )}

            {activeTab === 'position-numbers' && (
              <PositionNumbersView
                records={records}
                periodId={selectedPeriodId}
                periodLabel={currentPeriodLabel}
                positionNumbers={effectivePositionNumbers}
                loading={loadingPositionNumbers}
                saving={savingPositionNumbers}
                saveError={positionSaveError}
                transfers={periodTransfers}
                simOverrides={periodSimOverrides}
                schoolNotes={periodSchoolNotes}
                supabaseStatus={supabaseStatus}
                onReplacePositionNumbers={handleReplacePositionNumbers}
                onImportPayrollPositions={handleImportPayrollPositions}
                onQuickTransferFromPosition={(preset) => setQuickTransferPreset(preset)}
                onGoToOverallTransfers={() => setActiveTab('overall-meeting')}
                onSyncPendingTransfers={handleSyncPendingTransfers}
                onOpenSetup={() => setIsSetupOpen(true)}
                preferredSchoolCode={positionRegistryFocusCode}
                onConsumePreferredSchool={() => setPositionRegistryFocusCode(null)}
                isStaffAuthenticated={isStaffAuthenticated}
                onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
              />
            )}

            {activeTab === 'workload' && (
              <div className="space-y-4">
                {renderWorkloadSubTabs()}
                <WorkloadReportView
                  records={filteredRecords}
                  buddhistYear={currentPeriod?.buddhist_year}
                  supabaseStatus={supabaseStatus}
                  selectedCriteriaFilter={selectedCriteriaFilter}
                  onSelectCriteriaFilter={setSelectedCriteriaFilter}
                  criteriaCounts={criteriaCounts}
                  initialBreakdowns={studentBreakdowns}
                  initialBreakdownMode={studentBreakdownMode}
                  preferredSchoolCode={preferredWorkloadCode}
                  onConsumePreferredSchool={() => setPreferredWorkloadCode(null)}
                  onBreakdownsUpdated={(updated, mode) => {
                    setStudentBreakdowns(updated);
                    setStudentBreakdownMode(mode);
                    refreshBreakdowns(updated[0]?.semester || selectedBreakdownSemester);
                  }}
                  onOpenSetup={() => setIsSetupOpen(true)}
                  isStaffAuthenticated={isStaffAuthenticated}
                  onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
                  transfers={periodTransfers}
                  simOverrides={periodSimOverrides}
                />
              </div>
            )}

            {activeTab === 'compare' && (
              <div className="space-y-4">
                <div
                  role="tablist"
                  aria-label="เมนูย่อยเปรียบเทียบข้อมูล"
                  className="inline-flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#EEF2F6] p-1.5 shadow-xs print:hidden"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={compareSubTab === 'schools'}
                    onClick={() => setCompareSubTab('schools')}
                    className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                      compareSubTab === 'schools'
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm'
                        : 'border-[#D1D5DB] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    <GitCompareArrows
                      className={`h-4 w-4 shrink-0 ${compareSubTab === 'schools' ? 'text-white' : 'text-[#4B5563]'}`}
                      aria-hidden="true"
                    />
                    <span>เปรียบเทียบระหว่างโรงเรียน</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={compareSubTab === 'periods'}
                    onClick={() => setCompareSubTab('periods')}
                    className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                      compareSubTab === 'periods'
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm'
                        : 'border-[#D1D5DB] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    <Archive
                      className={`h-4 w-4 shrink-0 ${compareSubTab === 'periods' ? 'text-white' : 'text-[#4B5563]'}`}
                      aria-hidden="true"
                    />
                    <span>คลังงวดข้อมูล & เทียบรายเดือน</span>
                  </button>
                </div>

                {compareSubTab === 'schools' ? (
                  <CompareSchoolsView
                    allRecords={records}
                    filteredRecords={filteredRecords}
                    districts={districts}
                    selectedDistrict={selectedDistrict}
                    onSelectDistrict={setSelectedDistrict}
                    selectedCriteriaFilter={selectedCriteriaFilter}
                    onSelectCriteriaFilter={setSelectedCriteriaFilter}
                    criteriaCounts={criteriaCounts}
                    selectedSchoolCodes={compareSchoolCodes}
                    onChangeSelectedCodes={setCompareSchoolCodes}
                    periodLabel={currentPeriodLabel}
                  />
                ) : (
                  <ComparePeriodsView
                    periods={periods}
                    supabaseStatus={supabaseStatus}
                    onSelectPeriod={(id) => {
                      setSelectedPeriodId(id);
                      setActiveTab('overview');
                    }}
                    onDeletePeriod={handleDeletePeriod}
                    onDeleteYear={handleDeleteYear}
                    onDeleteAll={handleDeleteAllPeriods}
                    onOpenUpload={() => handleOpenUpload('staffing')}
                    isStaffAuthenticated={isStaffAuthenticated}
                    onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
                  />
                )}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#E5E7EB] bg-white print:hidden">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-1 px-4 py-4 text-sm text-[#6B7280] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>ข้อมูลอัตรากำลังข้าราชการครูและบุคลากรทางการศึกษา · สพป.แม่ฮ่องสอน เขต 1</span>
          <span>เกณฑ์เปรียบเทียบตาม จ.18 คำนวณอัตรา และเกณฑ์ ก.ค.ศ.</span>
        </div>
      </footer>

      <SchoolDetailDrawer
        school={selectedSchool}
        allRecords={records}
        transfers={periodTransfers}
        onClose={() => setSelectedSchool(null)}
      />

      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        existingPeriods={periods}
        supabaseStatus={supabaseStatus}
        initialMode={uploadModalMode}
        onSuccess={handleUploadSuccess}
        onStudentBreakdownSuccess={handleStudentBreakdownSuccess}
        onOpenSetup={() => setIsSetupOpen(true)}
        onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
      />

      <SupabaseSetupDrawer
        isOpen={isSetupOpen}
        onClose={() => setIsSetupOpen(false)}
        status={supabaseStatus}
        onRefreshStatus={() => loadInitialData(selectedPeriodId)}
      />

      <StaffAuthModal
        isOpen={isStaffAuthOpen}
        onClose={() => setIsStaffAuthOpen(false)}
        authStatus={staffAuthStatus}
        onAuthenticated={(nextStatus) => setStaffAuthStatus(nextStatus)}
      />

      <PositionTransferModal
        isOpen={Boolean(quickTransferPreset)}
        onClose={() => setQuickTransferPreset(null)}
        periodLabel={currentPeriodLabel}
        schools={computedSchoolsForTransfers}
        transfers={periodTransfers}
        positionNumbers={effectivePositionNumbers}
        initialFromCode={quickTransferPreset?.fromSchoolCode ?? null}
        initialPositionType={quickTransferPreset?.positionType ?? null}
        initialPositionNumbers={
          quickTransferPreset?.positionNo ? [quickTransferPreset.positionNo] : []
        }
        initialPositionItemIds={
          quickTransferPreset?.positionItemId ? [quickTransferPreset.positionItemId] : []
        }
        onViewDestinationSchool={(code) => {
          setPositionRegistryFocusCode(code);
          setActiveTab('position-numbers');
        }}
        isStaffAuthenticated={isStaffAuthenticated}
        onRequireStaffAuth={() => setIsStaffAuthOpen(true)}
        onRegisterInboundPositions={handleRegisterInboundPositions}
        onCreateTransfer={async (payload) => {
          const id =
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? crypto.randomUUID()
              : `tr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          const draftItem: PositionTransfer = {
            ...payload,
            id,
            createdAt: new Date().toISOString(),
          };
          const basePositions = effectivePositionNumbers;
          const movePlan =
            (payload.transferScope ?? 'internal') === 'internal'
              ? applyTransferMoveToPositions(basePositions, draftItem)
              : { nextItems: basePositions, movedIds: [] as string[] };
          const nextItem: PositionTransfer =
            movePlan.movedIds.length > 0
              ? { ...draftItem, movedPositionIds: movePlan.movedIds }
              : draftItem;

          const posParts: string[] = [];
          if (payload.positionNumbers && payload.positionNumbers.length > 0) {
            posParts.push(`ตำแหน่งเลขที่ ${payload.positionNumbers.join(', ')}`);
          }
          if (payload.directPayNumbers && payload.directPayNumbers.length > 0) {
            posParts.push(`จ่ายตรง ${payload.directPayNumbers.join(', ')}`);
          }
          const posNoText = posParts.length > 0 ? ` [${posParts.join(' · ')}]` : '';

          // Persist transfer record first; only move registry rows if transfer save succeeds
          const transferSave = await persistPeriodTransfersFromRegistry(
            [...periodTransfers, nextItem],
            {
              action_type: 'position_transfer',
              school_code: payload.fromSchoolCode,
              school_name: payload.fromSchoolName,
              summary: `ตัดโอน ${TRANSFER_POSITION_LABELS[payload.positionType]}${posNoText} ${payload.quantity} อัตรา: ${payload.fromSchoolName} → ${payload.toSchoolName}${
                payload.note ? ` (หมายเหตุ: ${payload.note})` : ''
              }`,
              details: { transfer: nextItem, movedPositionIds: movePlan.movedIds },
            }
          );
          if (!transferSave.ok) {
            return {
              ok: false,
              error: transferSave.error || 'บันทึกรายการตัดโอนไม่สำเร็จ',
            };
          }

          if (movePlan.movedIds.length > 0) {
            const moveSave = await handleReplacePositionNumbers(movePlan.nextItems, {
              action_type: 'position_move',
              school_code: payload.toSchoolCode,
              school_name: payload.toSchoolName,
              summary: `ย้ายทะเบียนเลขที่ตำแหน่ง ${movePlan.movedIds.length} อัตรา: ${payload.fromSchoolName} → ${payload.toSchoolName}`,
              details: { transferId: nextItem.id, movedIds: movePlan.movedIds },
            });
            if (!moveSave.ok) {
              // Roll back transfer list so registry & transfers stay consistent
              await persistPeriodTransfersFromRegistry(periodTransfers);
              return {
                ok: false,
                error:
                  moveSave.error ||
                  'บันทึกการย้ายแถวตำแหน่งไปยังโรงเรียนปลายทางไม่สำเร็จ',
              };
            }
          }

          return {
            ok: true,
            movedCount: movePlan.movedIds.length,
            toSchoolCode: payload.toSchoolCode,
            toSchoolName: payload.toSchoolName,
          };
        }}
        onUpdateTransferNote={(id, nextNote) => {
          const target = periodTransfers.find((t) => t.id === id);
          if (!target || target.note === nextNote) return;
          void persistPeriodTransfersFromRegistry(
            periodTransfers.map((t) => (t.id === id ? { ...t, note: nextNote } : t)),
            {
              action_type: 'school_note_edit',
              school_code: target.fromSchoolCode,
              school_name: target.fromSchoolName,
              summary: `แก้ไขหมายเหตุการตัดโอน (${target.fromSchoolName} → ${target.toSchoolName}): ${
                nextNote || 'ล้างหมายเหตุ'
              }`,
              details: { transferId: id, from: target.note, to: nextNote },
            }
          );
        }}
        onDeleteTransfer={async (id) => {
          const target = periodTransfers.find((t) => t.id === id);
          if (!target) return;
          const res = await persistPeriodTransfersFromRegistry(
            periodTransfers.filter((t) => t.id !== id),
            {
              action_type: 'position_transfer_undo',
              school_code: target.fromSchoolCode,
              school_name: target.fromSchoolName,
              summary: `ยกเลิกตัดโอน ${TRANSFER_POSITION_LABELS[target.positionType]} ${target.quantity} อัตรา (${target.fromSchoolName} → ${target.toSchoolName})`,
              details: { deletedTransfer: target },
            }
          );
          if (res.ok) {
            await handleRevertPositionsOnTransfer(target);
          }
        }}
        onClearAllTransfers={async () => {
          if (periodTransfers.length === 0) return;
          const prevList = [...periodTransfers];
          const count = prevList.length;
          const res = await persistPeriodTransfersFromRegistry([], {
            action_type: 'position_transfer_undo',
            summary: `ล้างรายการตัดโอนย้ายตำแหน่งทั้งหมด (${count} รายการ)`,
            details: { clearedCount: count },
          });
          if (res.ok) {
            await handleClearPositionsOnTransfers(prevList);
          }
        }}
      />
    </div>
  );
}
