import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Eye,
  Lock,
  LockOpen,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OverallMeetingRoundDetail,
  OverallMeetingRoundSummary,
  OverallMeetingRoundTotals,
  SupabaseStatus,
} from '../types/staffing';
import { formatNumber, formatSigned } from '../utils/formatters';
import type {
  OverallSimulationOverride,
  PositionTransfer,
} from '../utils/overallStaffingModel';
import { parseJsonResponse, staffFetch } from '../utils/api';

interface MeetingRoundsModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodId: string;
  periodLabel: string;
  currentSnapshot: {
    simOverrides: Record<string, OverallSimulationOverride>;
    uiSettings: Record<string, unknown>;
    transfers: PositionTransfer[];
    specialAreas: Record<string, string[]>;
    totalsSummary: OverallMeetingRoundTotals;
  };
  activeRoundId: string | null;
  onPreviewRound: (round: OverallMeetingRoundDetail | null) => void;
  onRoundsCountChange?: (count: number) => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
  supabaseStatus?: SupabaseStatus | null;
  onOpenSetup?: () => void;
}

function formatThaiTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function MeetingRoundsModal({
  isOpen,
  onClose,
  periodId,
  periodLabel,
  currentSnapshot,
  activeRoundId,
  onPreviewRound,
  onRoundsCountChange,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
  supabaseStatus,
  onOpenSetup,
}: MeetingRoundsModalProps) {
  const [rounds, setRounds] = useState<OverallMeetingRoundSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [tableReady, setTableReady] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // New round form
  const [roundTitle, setRoundTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summaryNote, setSummaryNote] = useState('');
  const [lockImmediately, setLockImmediately] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyRoundId, setBusyRoundId] = useState<string | null>(null);

  const fetchRounds = useCallback(async () => {
    if (!periodId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/overall-rounds/${encodeURIComponent(periodId)}`);
      const data = await parseJsonResponse<{
        ready?: boolean;
        rounds?: OverallMeetingRoundSummary[];
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || 'โหลดประวัติรอบประชุมไม่สำเร็จ');
      setTableReady(data.ready !== false);
      const list = data.rounds ?? [];
      setRounds(list);
      onRoundsCountChange?.(list.length);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดรอบประชุมได้');
    } finally {
      setLoading(false);
    }
  }, [periodId, onRoundsCountChange]);

  useEffect(() => {
    if (!isOpen) return;
    setSuccessMsg('');
    setErrorMsg('');
    fetchRounds();
  }, [isOpen, fetchRounds]);

  useEffect(() => {
    if (!isOpen) return;
    const nextNo =
      rounds.length > 0 ? Math.max(...rounds.map((r) => r.round_no)) + 1 : 1;
    setRoundTitle((prev) =>
      prev.trim() ? prev : `มติประชุมรอบที่ ${nextNo} (${periodLabel})`
    );
  }, [isOpen, rounds, periodLabel]);

  if (!isOpen) return null;

  const missingSchema = !tableReady || supabaseStatus?.meetingRoundsReady === false;

  async function handleSaveRound(e: React.FormEvent) {
    e.preventDefault();
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (!periodId || saving) return;
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const cleanTitle =
        roundTitle.trim() ||
        `มติประชุมรอบที่ ${(rounds.length > 0 ? Math.max(...rounds.map((r) => r.round_no)) + 1 : 1)}`;
      const res = await staffFetch(`/api/overall-rounds/${encodeURIComponent(periodId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          round_title: cleanTitle,
          meeting_date: meetingDate || new Date().toISOString().slice(0, 10),
          summary_note: summaryNote.trim(),
          sim_overrides: currentSnapshot.simOverrides,
          ui_settings: currentSnapshot.uiSettings,
          transfers: currentSnapshot.transfers,
          special_areas: currentSnapshot.specialAreas,
          totals_summary: currentSnapshot.totalsSummary,
          is_locked: lockImmediately,
        }),
      });
      const data = await parseJsonResponse<{
        ok?: boolean;
        round?: OverallMeetingRoundSummary;
        error?: string;
      }>(res);
      if (!res.ok) throw new Error(data.error || 'บันทึกรอบประชุมไม่สำเร็จ');
      setSummaryNote('');
      setRoundTitle('');
      setLockImmediately(false);
      setSuccessMsg(
        `บันทึกรอบที่ ${data.round?.round_no ?? ''} "${cleanTitle}" ลง Supabase เรียบร้อยแล้ว`
      );
      await fetchRounds();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'บันทึกรอบประชุมไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  async function handleOpenRound(roundId: string) {
    setBusyRoundId(roundId);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/overall-rounds/detail/${encodeURIComponent(roundId)}`);
      const data = await parseJsonResponse<{
        round?: OverallMeetingRoundDetail;
        error?: string;
      }>(res);
      if (!res.ok || !data.round) {
        throw new Error(data.error || 'ไม่สามารถเปิดข้อมูลรอบนี้ได้');
      }
      onPreviewRound(data.round);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเปิดรอบประชุมได้');
    } finally {
      setBusyRoundId(null);
    }
  }

  async function handleToggleLock(r: OverallMeetingRoundSummary) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    setBusyRoundId(r.id);
    setErrorMsg('');
    try {
      const res = await staffFetch(`/api/overall-rounds/${encodeURIComponent(r.id)}/lock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_locked: !r.is_locked }),
      });
      const data = await parseJsonResponse<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'ปรับสถานะล็อกไม่สำเร็จ');
      await fetchRounds();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ปรับสถานะล็อกไม่สำเร็จ');
    } finally {
      setBusyRoundId(null);
    }
  }

  async function handleDeleteRound(r: OverallMeetingRoundSummary) {
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (r.is_locked) return;
    setBusyRoundId(r.id);
    setErrorMsg('');
    try {
      const res = await staffFetch(`/api/overall-rounds/${encodeURIComponent(r.id)}`, {
        method: 'DELETE',
      });
      const data = await parseJsonResponse<{ error?: string }>(res);
      if (!res.ok) throw new Error(data.error || 'ลบรอบประชุมไม่สำเร็จ');
      if (activeRoundId === r.id) {
        onPreviewRound(null);
      }
      await fetchRounds();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ลบรอบประชุมไม่สำเร็จ');
    } finally {
      setBusyRoundId(null);
    }
  }

  const totals = currentSnapshot.totalsSummary;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="บันทึกรอบประชุมตารางอัตรากำลัง"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <Archive className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
                บันทึกและตรวจสอบตารางอัตรากำลังเป็นรอบๆ (Supabase)
              </h2>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280]">
              งวด {periodLabel} · เก็บภาพรวมตัวเลขจำลอง รายการตัดโอน และพื้นที่พิเศษไว้เป็นหลักฐานตรวจสอบย้อนหลังเพื่อความโปร่งใส
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างรอบประชุม"
            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {missingSchema && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold">
                    ยังไม่ได้สร้างตาราง <code className="font-mono-num">overall_meeting_rounds</code> ใน Supabase
                  </p>
                  <p className="mt-0.5">
                    กรุณาคัดลอกสคริปต์ SQL ล่าสุดจากเมนู &ldquo;ตั้งค่า Supabase&rdquo; ไปรันใน SQL Editor ครั้งเดียว
                  </p>
                </div>
              </div>
              {onOpenSetup && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSetup();
                  }}
                  className="rounded border border-[#D97706] bg-white px-3 py-1.5 font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                >
                  เปิดหน้าตั้งค่า Supabase →
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-md border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-2.5 text-xs text-[#065F46]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Save New Round Snapshot */}
            <form
              onSubmit={handleSaveRound}
              className="space-y-3.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] p-4 lg:col-span-5"
            >
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  บันทึกสถานะตารางปัจจุบันเป็นรอบใหม่
                </h3>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  ระบบจะรันเลขรอบให้อัตโนมัติ (รอบที่ 1, 2, 3...) พร้อมบันทึกยอดสรุปและรายการตัดโอนทั้งหมด
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-md border border-[#DBEAFE] bg-white p-3 text-xs tabular-nums">
                <div>
                  <span className="text-[#6B7280]">โรงเรียน:</span>{' '}
                  <span className="font-mono-num font-semibold text-[#111827]">
                    {formatNumber(totals.schoolsCount)} แห่ง
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280]">ดุลครูรวม:</span>{' '}
                  <span
                    className={`font-mono-num font-semibold ${
                      totals.diffTeacher >= 0 ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatSigned(totals.diffTeacher)}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280]">รายการตัดโอน:</span>{' '}
                  <span className="font-mono-num font-semibold text-[#1E3A8A]">
                    {formatNumber(totals.transfersCount)} รายการ
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280]">พื้นที่พิเศษ:</span>{' '}
                  <span className="font-mono-num font-semibold text-[#111827]">
                    {formatNumber(totals.specialAreaSchoolsCount)} ร.ร.
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="round-title-input"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  ชื่อรอบการบันทึก / ครั้งที่ประชุม *
                </label>
                <input
                  id="round-title-input"
                  type="text"
                  required
                  maxLength={140}
                  value={roundTitle}
                  onChange={(e) => setRoundTitle(e.target.value)}
                  placeholder="เช่น ประชุมคณะทำงานกลั่นกรอง ครั้งที่ 1/2569"
                  className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="round-date-input"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  วันที่ประชุม / วันที่บันทึก
                </label>
                <input
                  id="round-date-input"
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="round-note-input"
                  className="block text-xs font-semibold text-[#374151]"
                >
                  สรุปสาระสำคัญ / มติเพิ่มเติม
                </label>
                <textarea
                  id="round-note-input"
                  rows={3}
                  maxLength={600}
                  value={summaryNote}
                  onChange={(e) => setSummaryNote(e.target.value)}
                  placeholder="บันทึกเหตุผล ผลการพิจารณา หรือหมายเหตุประจำรอบเพื่อใช้อ้างอิงตรวจสอบ..."
                  className="mt-1 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockImmediately}
                  onChange={(e) => setLockImmediately(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                />
                <span>ล็อกมติรอบนี้ทันที (ป้องกันการลบโดยไม่ตั้งใจ)</span>
              </label>

              {isStaffAuthenticated ? (
                <button
                  type="submit"
                  disabled={saving || missingSchema}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'กำลังบันทึกรอบลง Supabase...' : 'บันทึกรอบประชุมใหม่'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequireStaffAuth?.()}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-sm font-medium text-white hover:bg-[#1E40AF]"
                >
                  <span>เข้าสู่โหมดเจ้าหน้าที่เพื่อบันทึกรอบ</span>
                </button>
              )}
            </form>

            {/* Right: Saved Rounds Timeline */}
            <div className="flex flex-col lg:col-span-7">
              <div className="flex items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">
                    ประวัติรอบที่บันทึกไว้ ({formatNumber(rounds.length)} รอบ)
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    คลิก &ldquo;เปิดดูตารางรอบนี้&rdquo; เพื่อตรวจสอบเทียบข้อมูลแบบอ่านอย่างเดียว
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeRoundId && (
                    <button
                      type="button"
                      onClick={() => {
                        onPreviewRound(null);
                        onClose();
                      }}
                      className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE]"
                    >
                      กลับสู่สถานะปัจจุบัน
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={fetchRounds}
                    disabled={loading}
                    title="รีเฟรชรายการรอบ"
                    className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs text-[#374151] hover:bg-[#F9FAFB]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>รีเฟรช</span>
                  </button>
                </div>
              </div>

              {loading && rounds.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#6B7280]">
                  กำลังโหลดรายการรอบประชุมจาก Supabase...
                </div>
              ) : rounds.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-md border border-dashed border-[#D1D5DB] bg-[#F9FAFB] my-3 p-8 text-center">
                  <Archive className="h-7 w-7 text-[#9CA3AF]" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-[#374151]">
                    ยังไม่มีรอบการบันทึกในงวดนี้
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#6B7280]">
                    กรอกชื่อรอบด้านซ้ายแล้วกด &ldquo;บันทึกรอบประชุมใหม่&rdquo; เพื่อเก็บหลักฐานการประชุมแต่ละครั้งไว้ใน Supabase
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E7EB] max-h-[54vh] overflow-y-auto pr-1">
                  {rounds.map((r) => {
                    const isViewing = activeRoundId === r.id;
                    const isBusy = busyRoundId === r.id;
                    const tSum = r.totals_summary;
                    return (
                      <li
                        key={r.id}
                        className={`py-3.5 px-2.5 space-y-2 rounded transition-colors ${
                          isViewing ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-[#1E3A8A] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white">
                                รอบที่ {r.round_no}
                              </span>
                              {r.is_locked && (
                                <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                                  <Lock className="h-3 w-3" aria-hidden="true" />
                                  ล็อกมติแล้ว
                                </span>
                              )}
                              {isViewing && (
                                <span className="rounded border border-[#93C5FD] bg-[#DBEAFE] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                                  กำลังเปิดดู
                                </span>
                              )}
                              <span className="text-sm font-semibold text-[#111827]">
                                {r.round_title}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#6B7280] tabular-nums">
                              {r.meeting_date && <span>วันที่ประชุม: {r.meeting_date}</span>}
                              <span>· บันทึกเมื่อ {formatThaiTimestamp(r.created_at)}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenRound(r.id)}
                              className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-white px-2.5 py-1 text-xs font-medium text-[#1E3A8A] hover:bg-[#EFF6FF] disabled:opacity-50"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>เปิดดูตาราง</span>
                            </button>
                            {isStaffAuthenticated && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleLock(r)}
                                  title={r.is_locked ? 'ปลดล็อกรอบนี้' : 'ล็อกมติรอบนี้'}
                                  className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2 py-1 text-xs text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-50"
                                >
                                  {r.is_locked ? (
                                    <LockOpen className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                                  ) : (
                                    <Lock className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                                  )}
                                  <span>{r.is_locked ? 'ปลดล็อก' : 'ล็อก'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || r.is_locked}
                                  onClick={() => handleDeleteRound(r)}
                                  title={
                                    r.is_locked
                                      ? 'รอบที่ถูกล็อกไม่สามารถลบได้ (กรุณาปลดล็อกก่อน)'
                                      : 'ลบรอบการบันทึกนี้'
                                  }
                                  className="rounded border border-[#FECACA] bg-white p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {tSum && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#374151] tabular-nums">
                            <span>นร. {formatNumber(tSum.studentsCount ?? 0)}</span>
                            <span>
                              ดุลครู{' '}
                              <span
                                className={`font-mono-num font-semibold ${
                                  (tSum.diffTeacher ?? 0) >= 0
                                    ? 'text-[#0F766E]'
                                    : 'text-[#B91C1C]'
                                }`}
                              >
                                {formatSigned(tSum.diffTeacher ?? 0)}
                              </span>
                            </span>
                            <span>
                              สภาพจริง{' '}
                              <span className="font-mono-num font-semibold">
                                {formatSigned(tSum.realityTotal ?? 0)}
                              </span>
                            </span>
                            <span>ตัดโอน {formatNumber(tSum.transfersCount ?? 0)} รายการ</span>
                            {(tSum.specialAreaSchoolsCount ?? 0) > 0 && (
                              <span>
                                พื้นที่พิเศษ {formatNumber(tSum.specialAreaSchoolsCount ?? 0)} ร.ร.
                              </span>
                            )}
                          </div>
                        )}

                        {r.summary_note && (
                          <p className="text-xs text-[#4B5563] bg-white rounded border border-[#E5E7EB] px-2.5 py-1.5">
                            {r.summary_note}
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
      </div>
    </div>
  );
}
