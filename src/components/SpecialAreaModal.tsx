import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';

interface SpecialAreaModalProps {
  isOpen: boolean;
  onClose: () => void;
  schoolCode: string;
  schoolName: string;
  initialItems: string[];
  onSaveItems: (schoolCode: string, items: string[]) => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
  readOnly?: boolean;
}

const SPECIAL_AREA_PRESETS = [
  'พื้นที่สูง / ทุรกันดาร (ยากลำบากพิเศษ)',
  'พื้นที่ชายแดน / เขตความมั่นคง',
  'ไม่มีไฟฟ้าถาวร (ใช้ระบบโซลาร์เซลล์)',
  'เส้นทางคมนาคมลำบาก / ดินลูกรังช่วงฤดูฝน',
  'มีห้องเรียนสาขา / โรงเรียนสาขาห่างไกล',
  'นักเรียนกลุ่มชาติพันธุ์ (ต้องดูแลภาษาไทยเป็นพิเศษ)',
  'ไม่มีสัญญาณโทรศัพท์ / อินเทอร์เน็ตความเร็วสูง',
] as const;

export function SpecialAreaModal({
  isOpen,
  onClose,
  schoolCode,
  schoolName,
  initialItems,
  onSaveItems,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
  readOnly = false,
}: SpecialAreaModalProps) {
  const [items, setItems] = useState<string[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const lastOpenedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      lastOpenedKeyRef.current = null;
      return;
    }
    if (lastOpenedKeyRef.current === schoolCode) return;
    lastOpenedKeyRef.current = schoolCode;
    setItems(initialItems.map((s) => s.trim()).filter(Boolean));
    setNewItemText('');
  }, [isOpen, schoolCode, initialItems]);

  if (!isOpen) return null;

  const canEdit = isStaffAuthenticated && !readOnly;

  function handleAddCustomItem() {
    const clean = newItemText.trim();
    if (!clean) return;
    setItems((prev) => [...prev, clean]);
    setNewItemText('');
  }

  function handleAddPreset(preset: string) {
    setItems((prev) => (prev.includes(preset) ? prev : [...prev, preset]));
  }

  function handleMove(index: number, delta: -1 | 1) {
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      copy.splice(target, 0, removed);
      return copy;
    });
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (readOnly) return;
    const cleaned = items.map((s) => s.trim()).filter(Boolean);
    onSaveItems(schoolCode, cleaned);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`ข้อมูลพื้นที่พิเศษ ${schoolName}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#111827]">
                พื้นที่พิเศษ (กรอกเป็นข้อๆ): {schoolName}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              รหัสโรงเรียน {schoolCode} · ระบุเงื่อนไข/ลักษณะพื้นที่พิเศษของโรงเรียนเป็นรายข้อ เพื่อใช้ประกอบการพิจารณาในที่ประชุมและส่งออก Excel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างพื้นที่พิเศษ"
            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {canEdit && (
              <>
                <div>
                  <span className="text-xs font-semibold text-[#374151]">
                    เลือกเพิ่มหัวข้อมาตรฐานด่วน:
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {SPECIAL_AREA_PRESETS.map((preset) => {
                      const exists = items.includes(preset);
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={exists}
                          onClick={() => handleAddPreset(preset)}
                          className={`rounded border px-2 py-1 text-xs transition-colors ${
                            exists
                              ? 'border-[#D1D5DB] bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed'
                              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] hover:bg-[#DBEAFE]'
                          }`}
                        >
                          + {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomItem();
                      }
                    }}
                    placeholder="พิมพ์รายละเอียดพื้นที่พิเศษเพิ่มเติม แล้วกด Enter หรือปุ่มเพิ่มข้อ..."
                    className="h-9 flex-1 rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomItem}
                    disabled={!newItemText.trim()}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-[#1E3A8A] bg-white px-3 text-xs font-semibold text-[#1E3A8A] hover:bg-[#EFF6FF] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เพิ่มข้อ</span>
                  </button>
                </div>
              </>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#374151]">
                <span>รายการพื้นที่พิเศษของโรงเรียน ({items.length} ข้อ)</span>
                {canEdit && items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setItems([])}
                    className="text-[#B91C1C] hover:underline"
                  >
                    ล้างทั้งหมด
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="rounded-md border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-4 py-6 text-center text-xs text-[#6B7280]">
                  ยังไม่มีข้อมูลพื้นที่พิเศษสำหรับโรงเรียนนี้
                  {canEdit ? ' — เลือกหัวข้อมาตรฐานด้านบนหรือพิมพ์เพิ่มเป็นข้อๆ ได้เลย' : ''}
                </div>
              ) : (
                <ol className="space-y-2">
                  {items.map((text, idx) => (
                    <li
                      key={`${idx}-${text.slice(0, 12)}`}
                      className="flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2"
                    >
                      <span className="font-mono-num text-xs font-bold text-[#1E3A8A] w-6 shrink-0">
                        {idx + 1}.
                      </span>
                      {canEdit ? (
                        <input
                          type="text"
                          maxLength={240}
                          value={text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setItems((prev) => prev.map((it, i) => (i === idx ? val : it)));
                          }}
                          className="h-8 flex-1 rounded border border-[#D1D5DB] bg-white px-2.5 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                        />
                      ) : (
                        <span className="flex-1 text-sm text-[#111827]">{text}</span>
                      )}

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMove(idx, -1)}
                            aria-label={`เลื่อนข้อที่ ${idx + 1} ขึ้น`}
                            className="rounded p-1 text-[#6B7280] hover:bg-white hover:text-[#111827] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => handleMove(idx, 1)}
                            aria-label={`เลื่อนข้อที่ ${idx + 1} ลง`}
                            className="rounded p-1 text-[#6B7280] hover:bg-white hover:text-[#111827] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`ลบข้อที่ ${idx + 1}`}
                            className="rounded p-1 text-[#9CA3AF] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-md border border-[#D1D5DB] bg-white px-4 text-sm font-medium text-[#374151] hover:bg-[#F3F4F6]"
            >
              {readOnly ? 'ปิด' : 'ยกเลิก'}
            </button>
            {!readOnly &&
              (isStaffAuthenticated ? (
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-sm font-medium text-white hover:bg-[#1E40AF]"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>บันทึกข้อมูลพื้นที่พิเศษ</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequireStaffAuth?.()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 text-sm font-medium text-white hover:bg-[#1E40AF]"
                >
                  <span>เข้าสู่โหมดเจ้าหน้าที่เพื่อแก้ไข</span>
                </button>
              ))}
          </div>
        </form>
      </div>
    </div>
  );
}
