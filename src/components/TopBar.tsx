import { Download, Eye, Lock, ShieldCheck, Upload } from 'lucide-react';
import type { ActiveTab } from '../types/staffing';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  isStaffAuthenticated: boolean;
  onOpenStaffAuth: () => void;
  onLockStaff: () => void;
  onOpenUpload: () => void;
  onDownloadBackup: () => void;
  downloadingBackup?: boolean;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: 'ภาพรวมผู้บริหาร' },
  { id: 'overall-meeting', label: 'ตารางอัตรากำลัง' },
  { id: 'position-numbers', label: 'ตำแหน่งเลขที่' },
  { id: 'workload', label: 'ปริมาณงาน & นักเรียน' },
  { id: 'compare', label: 'เปรียบเทียบข้อมูล' },
];

export function TopBar({
  activeTab,
  onTabChange,
  isStaffAuthenticated,
  onOpenStaffAuth,
  onLockStaff,
  onOpenUpload,
  onDownloadBackup,
  downloadingBackup = false,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 sm:gap-5 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="text-left text-base font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
        >
          อัตรากำลัง สพป.มส.1
        </button>

        <nav
          aria-label="หลัก"
          className="hidden md:flex items-center gap-3 lg:gap-5 text-[14px] lg:text-[15px] font-medium overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-5 text-[14px] lg:text-[15px] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                  isActive
                    ? 'font-semibold text-[#1E3A8A]'
                    : 'font-medium text-[#374151] hover:text-[#1E3A8A]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#1E3A8A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {isStaffAuthenticated ? (
            <>
              <span className="hidden lg:inline-flex items-center gap-1 rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-xs font-medium text-[#15803D] whitespace-nowrap">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>โหมดเจ้าหน้าที่</span>
              </span>
              <button
                type="button"
                onClick={onDownloadBackup}
                disabled={downloadingBackup}
                title="สำรองข้อมูลทั้งระบบเป็นไฟล์ JSON"
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F9FAFB] disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                <span>{downloadingBackup ? 'กำลังสำรอง...' : 'สำรองข้อมูล'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 text-xs sm:text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1E40AF] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>นำเข้า CSV</span>
              </button>
              <button
                type="button"
                onClick={onLockStaff}
                title="กลับสู่โหมดผู้บริหาร (ดูอย่างเดียว)"
                className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D1D5DB] bg-white px-2.5 text-xs font-medium text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] whitespace-nowrap"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">ล็อกสิทธิ์</span>
              </button>
            </>
          ) : (
            <>
              <span className="hidden lg:inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-[#4B5563] whitespace-nowrap">
                <Eye className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
                <span>โหมดผู้บริหาร (ดูอย่างเดียว)</span>
              </span>
              <button
                type="button"
                onClick={onOpenStaffAuth}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#EFF6FF] px-3.5 text-xs sm:text-sm font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>เข้าสู่โหมดเจ้าหน้าที่</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="เมนูมือถือ"
        className="flex md:hidden overflow-x-auto border-t border-[#F3F4F6] bg-white px-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative flex-1 px-2.5 py-2.5 text-center text-[13px] transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'font-semibold text-[#1E3A8A] bg-[#EFF6FF]/60'
                  : 'font-medium text-[#374151] hover:text-[#1E3A8A]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2.5px] bg-[#1E3A8A]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
