import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, Trash2, X } from 'lucide-react';
import type { ActivityLogEntry } from '../types/staffing';
import { parseJsonResponse } from '../utils/api';

interface ActivityLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  periodId: string;
  periodLabel: string;
  onOpenSetup?: () => void;
}

const ACTION_LABELS: Record<string, { label: string; cls: string }> = {
  sim_edit: { label: 'แก้ไขจำลอง', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  sim_reset: { label: 'รีเซ็ตจำลอง', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  position_transfer: { label: 'ตัดโอนตำแหน่ง', cls: 'bg-[#FEF3C7] text-[#92400E]' },
  position_transfer_undo: { label: 'ยกเลิกตัดโอน', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  position_number_add: { label: 'เพิ่มเลขที่ตำแหน่ง', cls: 'bg-[#DCFCE7] text-[#166534]' },
  position_number_edit: { label: 'แก้เลขที่ตำแหน่ง', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  position_number_delete: { label: 'ลบเลขที่ตำแหน่ง', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  position_number_import: { label: 'นำเข้าเลขที่ตำแหน่ง', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  school_note_edit: { label: 'บันทึกหมายเหตุ', cls: 'bg-[#EFF6FF] text-[#1E3A8A]' },
  section_73_toggle: { label: 'เกณฑ์ข้อ 7.3', cls: 'bg-[#E0E7FF] text-[#3730A3]' },
  excel_export: { label: 'ส่งออก Excel', cls: 'bg-[#DCFCE7] text-[#166534]' },
  table_layout_change: { label: 'ปรับตาราง', cls: 'bg-[#F3F4F6] text-[#374151]' },
  period_upload: { label: 'นำเข้า CSV', cls: 'bg-[#DCFCE7] text-[#166534]' },
  period_overwrite: { label: 'อัปเดต CSV', cls: 'bg-[#DBEAFE] text-[#1E40AF]' },
  period_delete: { label: 'ลบงวดข้อมูล', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  year_delete: { label: 'ลบข้อมูลรายปี', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
  periods_clear: { label: 'ล้างข้อมูลทั้งหมด', cls: 'bg-[#FEE2E2] text-[#B91C1C]' },
};

function formatThaiTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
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

export function ActivityLogDrawer({
  isOpen,
  onClose,
  periodId,
  periodLabel,
  onOpenSetup,
}: ActivityLogDrawerProps) {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [ready, setReady] = useState(true);
  const [loading, setLoading] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<'period' | 'all'>('period');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs =
        scopeFilter === 'period' && periodId
          ? `?periodId=${encodeURIComponent(periodId)}&limit=150`
          : '?limit=150';
      const res = await fetch(`/api/logs${qs}`);
      const data = await parseJsonResponse<{
        ready?: boolean;
        logs?: ActivityLogEntry[];
        error?: string;
      }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถโหลด Log ได้');
      }
      setReady(data.ready !== false);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลด Log');
    } finally {
      setLoading(false);
    }
  }, [periodId, scopeFilter]);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  async function handleClearLogs() {
    setLoading(true);
    try {
      const res = await fetch('/api/logs', { method: 'DELETE' });
      const data = await parseJsonResponse<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) {
        throw new Error(data.error || 'ไม่สามารถล้าง Log ได้');
      }
      setLogs([]);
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
      aria-label="ประวัติการใช้งานระบบ (Supabase Log)"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ประวัติการใช้งาน (Supabase Log)
              </h2>
              <p className="text-xs text-[#6B7280]">
                บันทึกการแก้ไขจำลอง การส่งออก Excel และการตั้งค่าตารางในฐานข้อมูล Supabase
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] bg-[#F9FAFB] px-6 py-2.5 text-xs">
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
              ทั้งหมด
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchLogs}
              disabled={loading}
              className="inline-flex h-7 items-center gap-1 rounded border border-[#D1D5DB] bg-white px-2.5 font-medium text-[#374151] hover:bg-[#F3F4F6]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>รีเฟรช</span>
            </button>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={handleClearLogs}
                disabled={loading}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#FECACA] bg-white px-2.5 font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>ล้าง Log</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!ready && (
            <div className="mb-4 rounded-md border border-[#FCD34D] bg-[#FFFBEB] p-4 text-xs text-[#92400E]">
              <p className="font-semibold">ยังไม่ได้สร้างตาราง activity_logs ใน Supabase</p>
              <p className="mt-1">
                กรุณากดเปิดคู่มือตั้งค่า Supabase เพื่อคัดลอกคำสั่ง SQL ล่าสุดไปรันใน SQL Editor ก่อนใช้งานระบบบันทึก Log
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

          {loading && logs.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6B7280]">กำลังโหลดประวัติจาก Supabase...</p>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-[#111827]">ยังไม่มีประวัติ Log ในช่วงที่เลือก</p>
              <p className="mt-1 text-xs text-[#6B7280]">
                เมื่อแก้ไขตัวเลขจำลอง ปรับรูปแบบตาราง หรือส่งออก Excel ระบบจะบันทึกลง Supabase อัตโนมัติ
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {logs.map((entry) => {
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
