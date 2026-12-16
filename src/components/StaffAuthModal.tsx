import { useEffect, useState, type FormEvent } from 'react';
import { Eye, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { StaffAuthStatus } from '../types/staffing';
import { parseJsonResponse, setStaffAuthToken } from '../utils/api';

interface StaffAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  authStatus: StaffAuthStatus | null;
  onAuthenticated: (nextStatus: StaffAuthStatus) => void;
}

export function StaffAuthModal({
  isOpen,
  onClose,
  authStatus,
  onAuthenticated,
}: StaffAuthModalProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPasscode('');
      setConfirmPasscode('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isSetup = authStatus?.mode === 'unclaimed';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const trimmed = passcode.trim();
    if (isSetup) {
      if (trimmed.length < 6) {
        setErrorMsg('กรุณาตั้งรหัสผ่านเจ้าหน้าที่อย่างน้อย 6 ตัวอักษร');
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setErrorMsg('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
        return;
      }
    } else if (!trimmed) {
      setErrorMsg('กรุณากรอกรหัสผ่านเจ้าหน้าที่');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetup ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = await parseJsonResponse<{
        ok?: boolean;
        token?: string;
        expiresAt?: number;
        mode?: StaffAuthStatus['mode'];
        error?: string;
      }>(res);
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'ไม่สามารถยืนยันสิทธิ์เจ้าหน้าที่ได้');
      }
      setStaffAuthToken(data.token);
      onAuthenticated({
        mode: data.mode ?? (isSetup ? 'claimed' : authStatus?.mode ?? 'claimed'),
        authenticated: true,
        expiresAt: data.expiresAt ?? null,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการยืนยันสิทธิ์');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={isSetup ? 'ตั้งค่ารหัสผ่านเจ้าหน้าที่ครั้งแรก' : 'เข้าสู่โหมดเจ้าหน้าที่'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {isSetup ? (
              <ShieldCheck className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            ) : (
              <KeyRound className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
            )}
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                {isSetup ? 'ตั้งรหัสผ่านเจ้าหน้าที่ครั้งแรก' : 'ปลดล็อกโหมดเจ้าหน้าที่'}
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                {isSetup
                  ? 'กำหนดรหัสผ่านสำหรับสิทธิ์แก้ไข นำเข้า และลบข้อมูล (ผู้บริหารเข้าดูได้โดยไม่ต้องใส่รหัส)'
                  : 'กรอกรหัสผ่านเจ้าหน้าที่เพื่อแก้ไขตัวเลข ตัดโอนตำแหน่ง นำเข้า CSV หรือจัดการข้อมูล'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4 text-sm">
          <div className="flex items-start gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-xs text-[#4B5563]">
            <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
            <span>
              หากต้องการเปิดดูข้อมูล รายงาน และกราฟเพียงอย่างเดียว สามารถปิดหน้าต่างนี้เพื่อใช้งานใน{' '}
              <strong className="text-[#111827]">โหมดผู้บริหาร (ดูอย่างเดียว)</strong> ได้ทันที
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#374151]">
              {isSetup ? 'กำหนดรหัสผ่านเจ้าหน้าที่ (อย่างน้อย 6 ตัวอักษร)' : 'รหัสผ่านเจ้าหน้าที่'}
            </label>
            <input
              type="password"
              autoFocus
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={isSetup ? 'ตั้งรหัสผ่านอย่างน้อย 6 ตัวอักษร' : 'กรอกรหัสผ่านเจ้าหน้าที่'}
              className="mt-1.5 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          {isSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#374151]">
                ยืนยันรหัสผ่านเจ้าหน้าที่อีกครั้ง
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="พิมพ์รหัสผ่านซ้ำอีกครั้ง"
                className="mt-1.5 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
              />
            </div>
          )}

          {errorMsg && (
            <div className="rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#F3F4F6] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-md border border-[#D1D5DB] bg-white px-4 text-xs font-medium text-[#374151] hover:bg-[#F9FAFB]"
            >
              ดูอย่างเดียว
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {submitting
                  ? 'กำลังตรวจสอบ...'
                  : isSetup
                    ? 'บันทึกรหัสผ่านและปลดล็อก'
                    : 'ปลดล็อกโหมดเจ้าหน้าที่'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
