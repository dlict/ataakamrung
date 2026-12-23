import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  History,
  List,
  Lock,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { ActivityLogEntry } from '../types/staffing';
import { parseJsonResponse, staffFetch } from '../utils/api';
import { sanitizeSpreadsheetCell } from '../utils/formatters';

interface ActivityLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  periodId: string;
  periodLabel: string;
  initialCategory?: CategoryFilter;
  initialScope?: 'period' | 'all';
  schoolCodeFilter?: string | null;
  schoolNameFilter?: string | null;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
  onOpenSetup?: () => void;
}

type CategoryFilter =
  | 'important'
  | 'all'
  | 'sim'
  | 'transfer'
  | 'note'
  | 'position_numbers';

type ViewMode = 'daily' | 'timeline';

const ACTION_LABELS: Record<string, { label: string; cls: string }> = {
  sim_edit: { label: 'แก้ไขจำลอง', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  sim_reset: { label: 'รีเซ็ตจำลอง', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  position_transfer: { label: 'ตัดโอนตำแหน่ง', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  position_transfer_undo: { label: 'ยกเลิกตัดโอน', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  position_number_add: { label: 'เพิ่มตำแหน่งเลขที่', cls: 'bg-[#DCFCE7] text-[#166534]' },
  position_number_edit: { label: 'แก้ตำแหน่งเลขที่', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  position_number_delete: { label: 'ลบตำแหน่งเลขที่', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  position_number_import: { label: 'นำเข้าตำแหน่งเลขที่', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  position_move: { label: 'ย้ายตำแหน่ง (ตัดโอน)', cls: 'bg-[#D1FAE5] text-[#065F46]' },
  position_move_undo: { label: 'คืนตำแหน่งที่ย้าย', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  position_verify: { label: 'รับรองตำแหน่ง', cls: 'bg-[#DCFCE7] text-[#15803D]' },
  position_verify_issue: { label: 'แจ้งข้อสังเกตตำแหน่ง', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  position_verify_clear: { label: 'ยกเลิกรับรองตำแหน่ง', cls: 'bg-[#F3F4F6] text-[#374151]' },
  school_note_edit: { label: 'บันทึกหมายเหตุ', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  section_73_toggle: { label: 'เกณฑ์ข้อ 7.3', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  excel_export: { label: 'ส่งออก Excel', cls: 'bg-[#DCFCE7] text-[#166534]' },
  table_layout_change: { label: 'ปรับตาราง', cls: 'bg-[#F3F4F6] text-[#374151]' },
  period_upload: { label: 'นำเข้า CSV', cls: 'bg-[#DCFCE7] text-[#166534]' },
  period_overwrite: { label: 'อัปเดต CSV', cls: 'bg-[#DBEAFE] text-[#1E40AF]' },
  period_delete: { label: 'ลบงวดข้อมูล', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  year_delete: { label: 'ลบข้อมูลรายปี', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  periods_clear: { label: 'ล้างข้อมูลทั้งหมด', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  logs_cleared: { label: 'ล้างประวัติ Log', cls: 'bg-[#FEF3C7] text-[#92400E]' },
};

function getThaiDateKey(iso: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(iso));
    const y = parts.find((p) => p.type === 'year')?.value ?? '';
    const m = parts.find((p) => p.type === 'month')?.value ?? '';
    const d = parts.find((p) => p.type === 'day')?.value ?? '';
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback
  }
  return iso.slice(0, 10);
}

function getTodayAndYesterdayThaiKeys(): { todayKey: string; yesterdayKey: string } {
  const now = Date.now();
  return {
    todayKey: getThaiDateKey(new Date(now).toISOString()),
    yesterdayKey: getThaiDateKey(new Date(now - 86_400_000).toISOString()),
  };
}

function formatThaiDayHeading(dateKey: string): string {
  try {
    const dt = new Date(`${dateKey}T12:00:00+07:00`);
    return dt.toLocaleDateString('th-TH', {
      timeZone: 'Asia/Bangkok',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return dateKey;
  }
}

function formatThaiTimeOnly(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('th-TH', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatThaiTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function matchesCategoryFilter(entry: ActivityLogEntry, filter: CategoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'important') {
    return entry.action_type !== 'table_layout_change' && entry.action_type !== 'excel_export';
  }
  if (filter === 'sim') {
    return (
      entry.action_type === 'sim_edit' ||
      entry.action_type === 'sim_reset' ||
      entry.action_type === 'section_73_toggle'
    );
  }
  if (filter === 'transfer') {
    return (
      entry.action_type === 'position_transfer' ||
      entry.action_type === 'position_transfer_undo' ||
      entry.action_type === 'position_move' ||
      entry.action_type === 'position_move_undo'
    );
  }
  if (filter === 'note') {
    return entry.action_type === 'school_note_edit';
  }
  if (filter === 'position_numbers') {
    return (
      entry.action_type.startsWith('position_number_') ||
      entry.action_type.startsWith('position_verify') ||
      entry.action_type === 'position_move' ||
      entry.action_type === 'position_move_undo' ||
      entry.action_type === 'position_transfer' ||
      entry.action_type === 'position_transfer_undo' ||
      entry.target_scope === 'position_numbers'
    );
  }
  return true;
}

function escapeCsvCell(value: string): string {
  const safe = sanitizeSpreadsheetCell(value).replace(/"/g, '""');
  return `"${safe}"`;
}

export function ActivityLogDrawer({
  isOpen,
  onClose,
  periodId,
  periodLabel,
  initialCategory = 'important',
  initialScope = 'period',
  schoolCodeFilter = null,
  schoolNameFilter = null,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
  onOpenSetup,
}: ActivityLogDrawerProps) {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [ready, setReady] = useState(true);
  const [loading, setLoading] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<'period' | 'all'>(initialScope);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>(initialCategory);
  const [onlySelectedSchool, setOnlySelectedSchool] = useState<boolean>(Boolean(schoolCodeFilter));
  const [selectedDateKey, setSelectedDateKey] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [collapsedDays, setCollapsedDays] = useState<Set<string>>(() => new Set());
  const [copiedDayKey, setCopiedDayKey] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCategoryFilter(initialCategory);
    setScopeFilter(initialScope);
    setOnlySelectedSchool(Boolean(schoolCodeFilter));
    setSelectedDateKey('all');
  }, [isOpen, initialCategory, initialScope, schoolCodeFilter]);

  const fetchLogs = useCallback(async () => {
    if (!isStaffAuthenticated) {
      setLogs([]);
      setErrorMsg('');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const qs =
        scopeFilter === 'period' && periodId
          ? `?periodId=${encodeURIComponent(periodId)}&limit=500`
          : '?limit=500';
      const res = await staffFetch(`/api/logs${qs}`);
      const data = await parseJsonResponse<{
        ready?: boolean;
        logs?: ActivityLogEntry[];
        error?: string;
      }>(res);
      if (res.status === 401) {
        setLogs([]);
        onRequireStaffAuth?.();
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถโหลดบันทึกการเปลี่ยนแปลงได้');
      }
      setReady(data.ready !== false);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดบันทึกการเปลี่ยนแปลง'
      );
    } finally {
      setLoading(false);
    }
  }, [periodId, scopeFilter, isStaffAuthenticated, onRequireStaffAuth]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  const categoryFilteredLogs = useMemo(
    () =>
      logs.filter((entry) => {
        if (!matchesCategoryFilter(entry, categoryFilter)) return false;
        if (onlySelectedSchool && schoolCodeFilter) {
          const matchesCode = entry.school_code === schoolCodeFilter;
          const matchesName = Boolean(
            schoolNameFilter && entry.summary?.includes(schoolNameFilter)
          );
          if (!matchesCode && !matchesName) return false;
        }
        return true;
      }),
    [logs, categoryFilter, onlySelectedSchool, schoolCodeFilter, schoolNameFilter]
  );

  const availableDateKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const entry of categoryFilteredLogs) {
      keys.add(getThaiDateKey(entry.created_at));
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [categoryFilteredLogs]);

  useEffect(() => {
    if (selectedDateKey !== 'all' && !availableDateKeys.includes(selectedDateKey)) {
      setSelectedDateKey('all');
    }
  }, [availableDateKeys, selectedDateKey]);

  const filteredLogs = useMemo(() => {
    if (selectedDateKey === 'all') return categoryFilteredLogs;
    return categoryFilteredLogs.filter(
      (entry) => getThaiDateKey(entry.created_at) === selectedDateKey
    );
  }, [categoryFilteredLogs, selectedDateKey]);

  const dailyGroups = useMemo(() => {
    const map = new Map<string, ActivityLogEntry[]>();
    for (const entry of filteredLogs) {
      const key = getThaiDateKey(entry.created_at);
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([dateKey, entries]) => {
        let simCount = 0;
        let transferCount = 0;
        let noteCount = 0;
        let positionCount = 0;
        for (const item of entries) {
          if (
            item.action_type === 'sim_edit' ||
            item.action_type === 'sim_reset' ||
            item.action_type === 'section_73_toggle'
          ) {
            simCount += 1;
          } else if (
            item.action_type === 'position_transfer' ||
            item.action_type === 'position_transfer_undo' ||
            item.action_type === 'position_move' ||
            item.action_type === 'position_move_undo'
          ) {
            transferCount += 1;
          } else if (item.action_type === 'school_note_edit') {
            noteCount += 1;
          } else if (
            item.action_type.startsWith('position_number_') ||
            item.action_type.startsWith('position_verify')
          ) {
            positionCount += 1;
          }
        }
        return {
          dateKey,
          heading: formatThaiDayHeading(dateKey),
          entries,
          simCount,
          transferCount,
          noteCount,
          positionCount,
        };
      });
  }, [filteredLogs]);

  const { todayKey, yesterdayKey } = useMemo(getTodayAndYesterdayThaiKeys, [logs]);

  function toggleDayCollapsed(dateKey: string) {
    setCollapsedDays((prev) => {
      const next = new Set(prev);
      if (next.has(dateKey)) next.delete(dateKey);
      else next.add(dateKey);
      return next;
    });
  }

  async function handleCopyDaySummary(dateKey: string, heading: string, entries: ActivityLogEntry[]) {
    const lines = [
      `สรุปการเปลี่ยนแปลงอัตรากำลังภาพรวม · ${heading} (งวด ${periodLabel})`,
      `จำนวนทั้งหมด ${entries.length} รายการ`,
      ...entries.map((entry, idx) => {
        const label = ACTION_LABELS[entry.action_type]?.label ?? entry.action_type;
        const time = formatThaiTimeOnly(entry.created_at);
        const school = entry.school_name ? ` [${entry.school_name}]` : '';
        return `${idx + 1}. (${time}) [${label}]${school} ${entry.summary}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedDayKey(dateKey);
      window.setTimeout(() => setCopiedDayKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleExportCsv(entries: ActivityLogEntry[], suffix: string) {
    if (entries.length === 0) return;
    const headers = ['วันที่', 'เวลา', 'ประเภท', 'รหัสโรงเรียน', 'โรงเรียน', 'รายละเอียดการเปลี่ยนแปลง'];
    const rows = entries.map((entry) => {
      const dateKey = getThaiDateKey(entry.created_at);
      const time = formatThaiTimeOnly(entry.created_at);
      const label = ACTION_LABELS[entry.action_type]?.label ?? entry.action_type;
      return [
        escapeCsvCell(dateKey),
        escapeCsvCell(time),
        escapeCsvCell(label),
        escapeCsvCell(entry.school_code || ''),
        escapeCsvCell(entry.school_name || ''),
        escapeCsvCell(entry.summary),
      ].join(',');
    });
    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeSuffix = suffix.replace(/[^\w\u0E00-\u0E7F-]+/g, '_');
    link.download = `บันทึกการเปลี่ยนแปลง_${safeSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleClearLogs() {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await staffFetch('/api/logs', { method: 'DELETE' });
      const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (res.status === 401) {
        setConfirmClearLogs(false);
        onRequireStaffAuth?.();
        throw new Error(data.error || 'กรุณาเข้าสู่โหมดเจ้าหน้าที่ก่อนล้างบันทึก');
      }
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถล้าง Log ได้');
      }
      setConfirmClearLogs(false);
      await fetchLogs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ล้าง Log ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111827]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="บันทึกการเปลี่ยนแปลงรายวัน (Supabase)"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                บันทึกการเปลี่ยนแปลงรายวัน (Supabase)
              </h2>
              <p className="text-xs text-[#6B7280]">
                รวบรวมการแก้ไขจำลอง การตัดโอนตำแหน่ง และหมายเหตุแยกตามรายวัน (บันทึกอย่างเดียว · ไม่ย้อนกลับค่าเดิม)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="space-y-2.5 border-b border-[#E5E7EB] bg-[#F9FAFB] px-6 py-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-md border border-[#E5E7EB] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setScopeFilter('period')}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    scopeFilter === 'period'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  งวดปัจจุบัน ({periodLabel})
                </button>
                <button
                  type="button"
                  onClick={() => setScopeFilter('all')}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    scopeFilter === 'all'
                      ? 'bg-[#1E3A8A] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  ทุกงวด
                </button>
              </div>

              <div className="inline-flex rounded-md border border-[#E5E7EB] bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('daily')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                    viewMode === 'daily'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>แยกตามวัน</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors ${
                    viewMode === 'timeline'
                      ? 'bg-[#111827] text-white'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เรียงตามเวลา</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {filteredLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    handleExportCsv(
                      filteredLogs,
                      selectedDateKey === 'all' ? periodLabel : selectedDateKey
                    )
                  }
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 font-medium text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <Download className="h-3.5 w-3.5 text-[#15803D]" />
                  <span>ส่งออก CSV</span>
                </button>
              )}
              <button
                type="button"
                onClick={fetchLogs}
                disabled={loading}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 font-medium text-[#374151] hover:bg-[#F3F4F6]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>รีเฟรช</span>
              </button>
              {logs.length > 0 && isStaffAuthenticated && (
                confirmClearLogs ? (
                  <div className="inline-flex h-7 items-center gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-2.5 text-xs">
                    <button
                      type="button"
                      onClick={handleClearLogs}
                      disabled={loading}
                      className="font-semibold text-[#B91C1C] hover:underline disabled:opacity-50"
                    >
                      ยืนยันล้าง Log ทั้งระบบ
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(false)}
                      className="text-[#6B7280] hover:text-[#111827]"
                    >
                      ยกเลิก
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLogs(true)}
                    disabled={loading}
                    className="inline-flex h-7 items-center gap-1 rounded border border-[#FECACA] bg-white px-2.5 font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ล้าง Log</span>
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="กรองประเภทการเปลี่ยนแปลง"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
              className="h-8 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              <option value="important">เฉพาะการเปลี่ยนแปลงข้อมูล (ไม่รวมปรับตาราง)</option>
              <option value="sim">เฉพาะแก้ไขจำลอง & เกณฑ์ข้อ 7.3</option>
              <option value="transfer">เฉพาะตัดโอน / ยกเลิกตัดโอน</option>
              <option value="note">เฉพาะหมายเหตุ</option>
              <option value="position_numbers">เฉพาะตำแหน่งเลขที่</option>
              <option value="all">ทั้งหมด (รวมปรับคอลัมน์ / ส่งออก)</option>
            </select>

            <select
              aria-label="เลือกดูเฉพาะวันที่"
              value={selectedDateKey}
              onChange={(e) => setSelectedDateKey(e.target.value)}
              className="h-8 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              <option value="all">
                ทุกวัน ({formatNumberOrZero(availableDateKeys.length)} วัน · {categoryFilteredLogs.length} รายการ)
              </option>
              {availableDateKeys.map((dk) => (
                <option key={dk} value={dk}>
                  {dk === todayKey ? 'วันนี้ · ' : dk === yesterdayKey ? 'เมื่อวาน · ' : ''}
                  {formatThaiDayHeading(dk)}
                </option>
              ))}
            </select>

            {schoolCodeFilter && (
              <button
                type="button"
                onClick={() => setOnlySelectedSchool((prev) => !prev)}
                className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  onlySelectedSchool
                    ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                    : 'border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6]'
                }`}
              >
                {onlySelectedSchool
                  ? `เฉพาะ ${schoolNameFilter || schoolCodeFilter} ✓`
                  : `กรองเฉพาะ ${schoolNameFilter || schoolCodeFilter}`}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!ready && (
            <div className="mb-4 rounded-md border border-[#FCD34D] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
              <p className="font-semibold">ยังไม่ได้สร้างตาราง activity_logs ใน Supabase</p>
              <p className="mt-1">
                กรุณากดเปิดคู่มือตั้งค่า Supabase เพื่อคัดลอกคำสั่ง SQL ล่าสุดไปรันใน SQL Editor ก่อนใช้งานระบบบันทึกรายวัน
              </p>
              {onOpenSetup && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSetup();
                  }}
                  className="mt-2 rounded bg-[#92400E] px-3 py-1 font-medium text-white hover:bg-[#78350F]"
                >
                  เปิดคำสั่ง SQL ตั้งค่า Supabase
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {!isStaffAuthenticated ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-6 py-12 text-center">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1E3A8A]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-[#111827]">
                ประวัติการทำงานสงวนสิทธิ์เฉพาะเจ้าหน้าที่
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#6B7280]">
                เพื่อความปลอดภัยของบันทึกภายใน กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อนดูรายละเอียดหรือส่งออกประวัติการเปลี่ยนแปลง
              </p>
              {onRequireStaffAuth && (
                <button
                  type="button"
                  onClick={onRequireStaffAuth}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เข้าสู่ระบบเจ้าหน้าที่</span>
                </button>
              )}
            </div>
          ) : loading && logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6B7280]">
              กำลังโหลดบันทึกการเปลี่ยนแปลงจาก Supabase...
            </p>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#111827]">
                ยังไม่มีบันทึกการเปลี่ยนแปลงตามเงื่อนไขที่เลือก
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                เมื่อแก้ไขตัวเลขจำลอง ตัดโอนตำแหน่ง หรือบันทึกหมายเหตุ ระบบจะบันทึกแยกวันให้อัตโนมัติใน Supabase
              </p>
            </div>
          ) : viewMode === 'daily' ? (
            <div className="space-y-4">
              {dailyGroups.map((group) => {
                const isCollapsed = collapsedDays.has(group.dateKey);
                const dayBadge =
                  group.dateKey === todayKey
                    ? 'วันนี้'
                    : group.dateKey === yesterdayKey
                      ? 'เมื่อวาน'
                      : null;

                return (
                  <div
                    key={group.dateKey}
                    className="overflow-hidden rounded-lg border border-[#E5E7EB] bg-white"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleDayCollapsed(group.dateKey)}
                        className="flex items-center gap-2 text-left"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold text-[#111827]">
                              {group.heading}
                            </span>
                            {dayBadge && (
                              <span className="rounded bg-[#1E3A8A] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                {dayBadge}
                              </span>
                            )}
                            <span className="font-mono-num text-xs font-medium text-[#4B5563]">
                              ({group.entries.length} รายการ)
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#4B5563]">
                            {group.simCount > 0 && (
                              <span>แก้ไขจำลอง/เกณฑ์ {group.simCount}</span>
                            )}
                            {group.transferCount > 0 && (
                              <span className="text-[#92400E]">ตัดโอน {group.transferCount}</span>
                            )}
                            {group.noteCount > 0 && (
                              <span className="text-[#1E3A8A]">หมายเหตุ {group.noteCount}</span>
                            )}
                            {group.positionCount > 0 && (
                              <span className="text-[#166534]">
                                ตำแหน่งเลขที่ {group.positionCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyDaySummary(group.dateKey, group.heading, group.entries)
                          }
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2 font-medium text-[#374151] hover:bg-[#F3F4F6]"
                        >
                          {copiedDayKey === group.dateKey ? (
                            <>
                              <Check className="h-3 w-3 text-[#15803D]" />
                              <span className="text-[#15803D]">คัดลอกแล้ว</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>คัดลอกสรุปวันนี้</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportCsv(group.entries, group.dateKey)}
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2 font-medium text-[#374151] hover:bg-[#F3F4F6]"
                          title="ดาวน์โหลดรายการวันนี้เป็น CSV"
                        >
                          <Download className="h-3 w-3" />
                          <span>CSV</span>
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <ul className="divide-y divide-[#F3F4F6] px-4">
                        {group.entries.map((entry) => {
                          const badge = ACTION_LABELS[entry.action_type] ?? {
                            label: entry.action_type,
                            cls: 'bg-[#F3F4F6] text-[#374151]',
                          };
                          return (
                            <li key={entry.id} className="py-2.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-block rounded px-2 py-0.5 font-medium ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                                <span className="font-mono-num text-[11px] text-[#6B7280]">
                                  {formatThaiTimeOnly(entry.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 text-[13px] font-medium text-[#111827] leading-snug">
                                {entry.summary}
                              </p>
                              {(entry.school_name || entry.school_code) && (
                                <p className="mt-0.5 text-[11px] text-[#4B5563]">
                                  โรงเรียน: {entry.school_name || '—'}{' '}
                                  {entry.school_code ? `(${entry.school_code})` : ''}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {filteredLogs.map((entry) => {
                const badge = ACTION_LABELS[entry.action_type] ?? {
                  label: entry.action_type,
                  cls: 'bg-[#F3F4F6] text-[#374151]',
                };
                return (
                  <li key={entry.id} className="py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-block rounded px-2 py-0.5 font-medium ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#6B7280]">
                        {formatThaiTimestamp(entry.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#111827]">{entry.summary}</p>
                    {(entry.school_name || entry.school_code) && (
                      <p className="mt-0.5 text-[#4B5563]">
                        โรงเรียน: {entry.school_name || '—'}{' '}
                        {entry.school_code ? `(${entry.school_code})` : ''}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function formatNumberOrZero(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString('th-TH') : '0';
}
