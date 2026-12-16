import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SchoolStaffingRecord, SupabaseStatus } from '../types/staffing';
import { formatNumber, formatSigned } from '../utils/formatters';
import {
  buildTransferAdjustmentsMap,
  computeOverallSchool,
  TRANSFER_POSITION_LABELS,
  type PositionTransfer,
  type TransferPositionType,
} from '../utils/overallStaffingModel';
import {
  buildMissingJ18ScaffoldItems,
  computeSchoolPositionReconciliation,
  DEFAULT_TITLES_BY_CATEGORY,
  DISTRICT_OFFICE_CODE,
  DISTRICT_OFFICE_NAME,
  doesPositionMatchTransferType,
  mapPositionItemToTransferType,
  parsePayrollPositionNumbersCsv,
  parsePositionCategoryInput,
  parsePositionStatusInput,
  POSITION_CATEGORIES_ORDER,
  POSITION_CATEGORY_LABELS,
  POSITION_CATEGORY_SHORT_LABELS,
  POSITION_GROUP_TABS,
  type PayrollCsvParseResult,
  type PositionCategory,
  type PositionCategoryGroup,
  type PositionStatus,
  type SchoolPositionItem,
} from '../utils/positionNumbersModel';
import { exportPositionNumbersExcel } from '../utils/positionNumbersExcelExport';

interface PositionNumbersViewProps {
  records: SchoolStaffingRecord[];
  periodLabel: string;
  positionNumbers: SchoolPositionItem[];
  loading: boolean;
  saving: boolean;
  saveError: string;
  transfers: PositionTransfer[];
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
  }) => Promise<{ ok: boolean; importedCount?: number; totalCount?: number; error?: string }>;
  onQuickTransferFromPosition: (preset: {
    fromSchoolCode: string;
    positionType: TransferPositionType;
    positionNo: string;
  }) => void;
  onGoToOverallTransfers: () => void;
  onOpenSetup: () => void;
}

type SchoolFilterMode = 'all' | 'surplus' | 'has_vacant' | 'incomplete_j18';
type PositionStatusFilter = 'all' | 'occupied' | 'vacant' | 'transferred' | 'placeholder';
type ImportModeTab = 'payroll' | 'general';

interface ParsedImportRow {
  schoolCode: string;
  schoolName: string;
  positionNo: string;
  category: PositionCategory;
  status: PositionStatus;
  positionTitle: string;
  holderName: string;
  majorSubject: string;
  note: string;
  valid: boolean;
  error?: string;
}

function splitDelimitedLine(line: string, delimiter: '\t' | ','): string[] {
  if (delimiter === '\t') {
    return line.split('\t').map((c) => c.trim());
  }
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function makeUuid(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `pos-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isPlaceholderPositionNo(posNo: string): boolean {
  return /^(ผอ|ผอว่าง|รองผอ|รองผอว่าง|ครู|ครูว่าง|พรก|จ้าง)-/.test(posNo.trim());
}

export function PositionNumbersView({
  records,
  periodLabel,
  positionNumbers,
  loading,
  saving,
  saveError,
  transfers,
  supabaseStatus,
  onReplacePositionNumbers,
  onImportPayrollPositions,
  onQuickTransferFromPosition,
  onGoToOverallTransfers,
  onOpenSetup,
}: PositionNumbersViewProps) {
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolFilterMode, setSchoolFilterMode] = useState<SchoolFilterMode>('all');
  const [selectedSchoolCode, setSelectedSchoolCode] = useState<string>('all');

  const [groupTab, setGroupTab] = useState<PositionCategoryGroup>('all');
  const [posSearch, setPosSearch] = useState('');
  const [posStatusFilter, setPosStatusFilter] = useState<PositionStatusFilter>('all');

  // Add / Edit state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addSchoolCode, setAddSchoolCode] = useState('');
  const [addDirectPayNo, setAddDirectPayNo] = useState('');
  const [addPosNo, setAddPosNo] = useState('');
  const [addCategory, setAddCategory] = useState<PositionCategory>('teacher');
  const [addStatus, setAddStatus] = useState<PositionStatus>('occupied');
  const [addTitle, setAddTitle] = useState(DEFAULT_TITLES_BY_CATEGORY.teacher);
  const [addAcademicRank, setAddAcademicRank] = useState('');
  const [addHolder, setAddHolder] = useState('');
  const [addMajor, setAddMajor] = useState('');
  const [addNote, setAddNote] = useState('');
  const [addError, setAddError] = useState('');

  // Inline row edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    directPayNo: string;
    positionNo: string;
    category: PositionCategory;
    status: PositionStatus;
    positionTitle: string;
    academicRank: string;
    holderName: string;
    majorSubject: string;
    note: string;
  } | null>(null);

  // Two-step delete confirm
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearSchool, setConfirmClearSchool] = useState(false);

  // Batch import modal
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importModeTab, setImportModeTab] = useState<ImportModeTab>('payroll');
  const [importText, setImportText] = useState('');
  const [importReplaceSchool, setImportReplaceSchool] = useState(false);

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

  const recordByCode = useMemo(
    () => new Map(records.map((r) => [r.school_code, r])),
    [records]
  );

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(transfers),
    [transfers]
  );

  const computedByCode = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeOverallSchool>>();
    for (const r of records) {
      map.set(
        r.school_code,
        computeOverallSchool(r, undefined, undefined, transferAdjMap.get(r.school_code))
      );
    }
    return map;
  }, [records, transferAdjMap]);

  // Map transferred positionNos in active period
  const transferredOutByKey = useMemo(() => {
    const map = new Map<string, PositionTransfer>();
    for (const t of transfers) {
      for (const posNo of t.positionNumbers ?? []) {
        map.set(`${t.fromSchoolCode}::${posNo.trim()}`, t);
      }
    }
    return map;
  }, [transfers]);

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

  // School directory with reconciliation status
  const filteredSchoolsList = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return records
      .map((rec) => {
        const sItems = itemsBySchoolCode.get(rec.school_code) ?? [];
        const recon = computeSchoolPositionReconciliation(rec, sItems);
        const comp = computedByCode.get(rec.school_code);
        return { rec, sItems, recon, comp };
      })
      .filter(({ rec, recon, comp }) => {
        if (q) {
          const hay = `${rec.school_code} ${rec.school_name} ${rec.district}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (schoolFilterMode === 'surplus') {
          return Boolean(comp && (comp.diffTeacher > 0 || comp.diffAdmin > 0));
        }
        if (schoolFilterMode === 'has_vacant') {
          return recon.teacherVacantJ18 > 0 || recon.directorVacant > 0 || recon.deputyVacant > 0;
        }
        if (schoolFilterMode === 'incomplete_j18') {
          return recon.totalRegisteredCore < recon.totalExpectedCore;
        }
        return true;
      });
  }, [records, itemsBySchoolCode, computedByCode, schoolSearch, schoolFilterMode]);

  const isDistrictOfficeSelected = selectedSchoolCode === DISTRICT_OFFICE_CODE;
  const selectedRecord =
    selectedSchoolCode !== 'all' && !isDistrictOfficeSelected
      ? recordByCode.get(selectedSchoolCode)
      : undefined;
  const selectedSchoolItems =
    selectedSchoolCode !== 'all'
      ? itemsBySchoolCode.get(selectedSchoolCode) ?? []
      : positionNumbers;
  const selectedReconciliation = useMemo(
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

      if (transferredOutByKey.has(`${item.schoolCode}::${item.positionNo.trim()}`)) {
        transferredMatched += 1;
      }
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
    };
  }, [selectedSchoolCode, positionNumbers, selectedSchoolItems, transferredOutByKey]);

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
        const isTxOut = transferredOutByKey.has(`${item.schoolCode}::${item.positionNo.trim()}`);
        if (posStatusFilter === 'occupied' && item.status !== 'occupied') return false;
        if (posStatusFilter === 'vacant' && item.status !== 'vacant') return false;
        if (posStatusFilter === 'transferred' && !isTxOut) return false;
        if (posStatusFilter === 'placeholder' && !isPlaceholderPositionNo(item.positionNo)) {
          return false;
        }
        if (q) {
          const rec = recordByCode.get(item.schoolCode);
          const hay = `${item.directPayNo ?? ''} ${item.positionNo} ${item.schoolCode} ${item.schoolName} ${rec?.district ?? ''} ${item.positionTitle} ${item.academicRank ?? ''} ${item.holderName} ${item.majorSubject} ${item.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const isDistA = a.unitType === 'district_office' || a.schoolCode === DISTRICT_OFFICE_CODE;
        const isDistB = b.unitType === 'district_office' || b.schoolCode === DISTRICT_OFFICE_CODE;
        const seqA = isDistA ? 0 : recordByCode.get(a.schoolCode)?.seq_no ?? 9999;
        const seqB = isDistB ? 0 : recordByCode.get(b.schoolCode)?.seq_no ?? 9999;
        if (seqA !== seqB) return seqA - seqB;
        const catA = POSITION_CATEGORIES_ORDER.indexOf(a.category);
        const catB = POSITION_CATEGORIES_ORDER.indexOf(b.category);
        if (catA !== catB) return catA - catB;
        return a.positionNo.localeCompare(b.positionNo, 'th', { numeric: true });
      });
  }, [selectedSchoolItems, groupTab, posSearch, posStatusFilter, transferredOutByKey, recordByCode]);

  const parsedPayrollPreview = useMemo<PayrollCsvParseResult | null>(() => {
    if (!payrollCsvText.trim()) return null;
    return parsePayrollPositionNumbersCsv(payrollCsvText, records);
  }, [payrollCsvText, records]);

  // Parsed batch import preview
  const parsedImportRows = useMemo<ParsedImportRow[]>(() => {
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    const first = lines[0].toLowerCase();
    const hasHeader =
      first.includes('รหัสโรงเรียน') ||
      first.includes('เลขที่ตำแหน่ง') ||
      first.includes('school_code') ||
      first.includes('position');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    return dataLines.slice(0, 1500).map((line) => {
      const delimiter: '\t' | ',' = line.includes('\t') ? '\t' : ',';
      const cols = splitDelimitedLine(line, delimiter);
      const schoolCode = (cols[0] ?? '').trim();
      const positionNo = (cols[1] ?? '').trim();
      const category = parsePositionCategoryInput(cols[2] ?? '');
      const status = parsePositionStatusInput(cols[3] ?? '');
      const positionTitle = (cols[4] ?? '').trim() || DEFAULT_TITLES_BY_CATEGORY[category];
      const holderName = status === 'vacant' ? '' : (cols[5] ?? '').trim();
      const majorSubject = (cols[6] ?? '').trim();
      const note = (cols[7] ?? '').trim();

      const matchedSchool = recordByCode.get(schoolCode);
      const valid = Boolean(schoolCode && positionNo && matchedSchool);
      const error = !schoolCode
        ? 'ไม่มีรหัสโรงเรียน'
        : !matchedSchool
          ? `ไม่พบรหัสโรงเรียน ${schoolCode} ในงวดนี้`
          : !positionNo
            ? 'ไม่มีเลขที่ตำแหน่ง'
            : undefined;

      return {
        schoolCode,
        schoolName: matchedSchool?.school_name ?? schoolCode,
        positionNo,
        category,
        status,
        positionTitle,
        holderName,
        majorSubject,
        note,
        valid,
        error,
      };
    });
  }, [importText, recordByCode]);

  function openAddModal() {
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
    setAddHolder('');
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
      setAddError('กรุณาระบุเลขที่ตำแหน่ง');
      return;
    }
    const duplicate = positionNumbers.some(
      (p) =>
        (trimmedPayNo && p.directPayNo && p.directPayNo.trim() === trimmedPayNo) ||
        (p.schoolCode === targetCode &&
          p.positionNo.trim().toLowerCase() === trimmedPosNo.toLowerCase())
    );
    if (duplicate) {
      setAddError(`เลขที่ตำแหน่ง "${trimmedPosNo}" หรือเลขที่จ่ายตรง "${trimmedPayNo}" มีอยู่แล้วใน${targetName}`);
      return;
    }

    const newItem: SchoolPositionItem = {
      id: trimmedPayNo ? `pay-${trimmedPayNo}` : makeUuid(),
      schoolCode: targetCode,
      schoolName: targetName,
      unitType: isDistrict ? 'district_office' : 'school',
      directPayNo: trimmedPayNo,
      positionNo: trimmedPosNo,
      category: addCategory,
      positionTitle: addTitle.trim() || DEFAULT_TITLES_BY_CATEGORY[addCategory],
      academicRank: addAcademicRank.trim(),
      status: addStatus,
      holderName: addStatus === 'vacant' ? '' : addHolder.trim(),
      majorSubject: addMajor.trim(),
      sourcePeriod: '',
      note: addNote.trim(),
      updatedAt: new Date().toISOString(),
    };

    onReplacePositionNumbers([...positionNumbers, newItem], {
      action_type: 'position_number_add',
      school_code: targetCode,
      school_name: targetName,
      summary: `เพิ่มเลขที่ตำแหน่ง ${trimmedPosNo}${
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
      setAddHolder('');
      setAddMajor('');
      setAddNote('');
      setAddError('');
    } else {
      setIsAddOpen(false);
    }
  }

  function handleScaffoldSchoolFromJ18() {
    if (!selectedRecord) return;
    const created = buildMissingJ18ScaffoldItems(selectedRecord, selectedSchoolItems);
    if (created.length === 0) {
      setScaffoldNotice('เลขที่ตำแหน่งของโรงเรียนนี้ครบตามยอด จ.18 และอัตราเสริมแล้ว');
      setTimeout(() => setScaffoldNotice(''), 3500);
      return;
    }
    onReplacePositionNumbers([...positionNumbers, ...created], {
      action_type: 'position_number_import',
      school_code: selectedRecord.school_code,
      school_name: selectedRecord.school_name,
      summary: `สร้างโครงเลขที่ตำแหน่งตามยอด จ.18 จำนวน ${created.length} อัตรา ให้ ${selectedRecord.school_name}`,
      details: { count: created.length },
    });
    setScaffoldNotice(`เพิ่มโครงตำแหน่งตามยอด จ.18 อีก ${created.length} รายการ (กดแก้ไขเพื่อกรอกเลขที่จริง)`);
    setTimeout(() => setScaffoldNotice(''), 4500);
  }

  function startInlineEdit(item: SchoolPositionItem) {
    setEditingId(item.id);
    setEditDraft({
      directPayNo: item.directPayNo ?? '',
      positionNo: item.positionNo,
      category: item.category,
      status: item.status,
      positionTitle: item.positionTitle,
      academicRank: item.academicRank ?? '',
      holderName: item.holderName,
      majorSubject: item.majorSubject,
      note: item.note,
    });
  }

  function saveInlineEdit(original: SchoolPositionItem) {
    if (!editDraft) return;
    const trimmedPosNo = editDraft.positionNo.trim();
    if (!trimmedPosNo) return;

    const updatedItem: SchoolPositionItem = {
      ...original,
      directPayNo: editDraft.directPayNo.trim(),
      positionNo: trimmedPosNo,
      category: editDraft.category,
      status: editDraft.status,
      positionTitle: editDraft.positionTitle.trim(),
      academicRank: editDraft.academicRank.trim(),
      holderName: editDraft.status === 'vacant' ? '' : editDraft.holderName.trim(),
      majorSubject: editDraft.majorSubject.trim(),
      note: editDraft.note.trim(),
      updatedAt: new Date().toISOString(),
    };

    onReplacePositionNumbers(
      positionNumbers.map((x) => (x.id === original.id ? updatedItem : x)),
      {
        action_type: 'position_number_edit',
        school_code: original.schoolCode,
        school_name: original.schoolName,
        summary: `แก้ไขเลขที่ตำแหน่ง ${original.positionNo} → ${updatedItem.positionNo} (${original.schoolName})`,
        details: { before: original, after: updatedItem },
      }
    );
    setEditingId(null);
    setEditDraft(null);
  }

  function handleDeletePosition(item: SchoolPositionItem) {
    onReplacePositionNumbers(
      positionNumbers.filter((x) => x.id !== item.id),
      {
        action_type: 'position_number_delete',
        school_code: item.schoolCode,
        school_name: item.schoolName,
        summary: `ลบเลขที่ตำแหน่ง ${item.positionNo} (${POSITION_CATEGORY_SHORT_LABELS[item.category]}) ออกจาก ${item.schoolName}`,
        details: { deleted: item },
      }
    );
    setConfirmDeleteId(null);
  }

  function handleClearSelectedSchoolItems() {
    if (!selectedRecord || selectedSchoolItems.length === 0) return;
    const count = selectedSchoolItems.length;
    onReplacePositionNumbers(
      positionNumbers.filter((x) => x.schoolCode !== selectedRecord.school_code),
      {
        action_type: 'position_number_delete',
        school_code: selectedRecord.school_code,
        school_name: selectedRecord.school_name,
        summary: `ล้างรายการเลขที่ตำแหน่งทั้งหมด (${count} รายการ) ของ ${selectedRecord.school_name}`,
        details: { clearedCount: count },
      }
    );
    setConfirmClearSchool(false);
  }

  function handleDownloadCsvTemplate() {
    const sample1 = records[0];
    const sample2 = records[1] ?? records[0];
    const lines = [
      'รหัสโรงเรียน,เลขที่ตำแหน่ง,หมวดตำแหน่ง,สถานะ,ตำแหน่ง/วิทยฐานะ,ชื่อ-สกุลผู้ดำรงตำแหน่ง,วิชาเอก,หมายเหตุ',
      `${sample1?.school_code ?? '1058420001'},อ 5801-0001,ผู้อำนวยการสถานศึกษา,มีผู้ครอง,ผู้อำนวยการชำนาญการพิเศษ,นายตัวอย่าง ผู้อำนวยการ,,`,
      `${sample1?.school_code ?? '1058420001'},ค 5801-0002,ข้าราชการครู,มีผู้ครอง,ครู ชำนาญการ,นางสาวตัวอย่าง ครู,คณิตศาสตร์,`,
      `${sample1?.school_code ?? '1058420001'},ค 5801-0003,ข้าราชการครู,ตำแหน่งว่าง,ครู (ว่าง จ.18),,,เกินเกณฑ์ เตรียมตัดโอน`,
      `${sample2?.school_code ?? '1058420002'},พ 5801-0004,พรก.,มีผู้ครอง,พนักงานราชการ,นายตัวอย่าง พนักงานราชการ,ปฐมวัย,`,
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'แม่แบบ_เลขที่ตำแหน่งรายโรงเรียน.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleImportFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content.replace(/^\uFEFF/, ''));
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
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
        });
        if (!res.ok) {
          setPayrollImportError(res.error || 'นำเข้าข้อมูลลง Supabase ไม่สำเร็จ');
          return;
        }
        setImportSuccessNotice(
          `นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่าย ${formatNumber(
            res.importedCount ?? parsedPayrollPreview.items.length
          )} ตำแหน่ง ลงฐานข้อมูล Supabase เรียบร้อยแล้ว (ปลอดข้อมูลส่วนบุคคล)`
        );
        setTimeout(() => setImportSuccessNotice(''), 6000);
      } else {
        onReplacePositionNumbers(parsedPayrollPreview.items, {
          action_type: 'position_number_import',
          summary: `นำเข้าเลขที่ตำแหน่งจากบัญชีถือจ่าย ${parsedPayrollPreview.items.length} ตำแหน่ง`,
        });
      }
      setPayrollCsvText('');
      setPayrollFilename('');
      setIsImportOpen(false);
    } finally {
      setPayrollImporting(false);
    }
  }

  function handleConfirmBatchImport() {
    const validRows = parsedImportRows.filter((r) => r.valid);
    if (validRows.length === 0) return;
    const now = new Date().toISOString();

    const importedSchoolCodes = new Set(validRows.map((r) => r.schoolCode));
    const baseList = importReplaceSchool
      ? positionNumbers.filter((x) => !importedSchoolCodes.has(x.schoolCode))
      : [...positionNumbers];

    const existingKeys = new Set(
      baseList.map((x) => `${x.schoolCode}::${x.positionNo.trim().toLowerCase()}`)
    );

    const added: SchoolPositionItem[] = [];
    for (const r of validRows) {
      const key = `${r.schoolCode}::${r.positionNo.trim().toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      added.push({
        id: makeUuid(),
        schoolCode: r.schoolCode,
        schoolName: r.schoolName,
        unitType: 'school',
        directPayNo: '',
        positionNo: r.positionNo,
        category: r.category,
        positionTitle: r.positionTitle,
        academicRank: '',
        status: r.status,
        holderName: r.holderName,
        majorSubject: r.majorSubject,
        sourcePeriod: '',
        note: r.note,
        updatedAt: now,
      });
    }

    if (added.length === 0) {
      setIsImportOpen(false);
      return;
    }

    onReplacePositionNumbers([...baseList, ...added], {
      action_type: 'position_number_import',
      summary: `นำเข้าทะเบียนเลขที่ตำแหน่ง ${added.length} รายการ (${importedSchoolCodes.size} โรงเรียน)`,
      details: {
        importedCount: added.length,
        schoolsCount: importedSchoolCodes.size,
        replaceSchool: importReplaceSchool,
      },
    });
    setImportText('');
    setIsImportOpen(false);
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

  return (
    <section className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[#111827]">
            ทะเบียนเลขที่ตำแหน่งรายโรงเรียน
          </h1>
          <p className="mt-0.5 text-sm text-[#6B7280]">
            งวด {periodLabel || 'ปัจจุบัน'} · แบ่งตามผู้บริหาร ข้าราชการครู พรก. อัตราจ้าง และบุคลากรอื่น เพื่อตรวจสอบความครบถ้วนตาม จ.18 และอ้างอิงตัดโอนเลขที่ตำแหน่งได้ถูกต้อง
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
            <span>เพิ่มเลขที่ตำแหน่ง</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportModeTab('payroll');
              setPayrollImportError('');
              setIsImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <span>นำเข้าบัญชีถือจ่าย / CSV</span>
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
        </div>
      </div>

      {supabaseStatus && !supabaseStatus.positionNumbersReady && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">
          <span>
            ระบบกำลังรอการเชื่อมต่อตาราง Supabase สำหรับจัดเก็บทะเบียนเลขที่ตำแหน่ง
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

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[#E5E7EB] bg-[#E5E7EB] lg:grid-cols-5">
        <div className="bg-white px-4 py-3.5">
          <div className="text-xs text-[#6B7280]">
            {isDistrictOfficeSelected
              ? `เลขที่ตำแหน่ง (${DISTRICT_OFFICE_NAME})`
              : selectedRecord
                ? `เลขที่ตำแหน่ง (${selectedRecord.school_name})`
                : 'เลขที่ตำแหน่งในระบบ'}
          </div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.total)} <span className="text-sm font-normal text-[#6B7280]">ตำแหน่ง</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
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

        <div className="bg-white px-4 py-3.5">
          <div className="text-xs text-[#6B7280]">ผู้บริหารสถานศึกษา</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.director + kpiStats.deputy)} <span className="text-sm font-normal text-[#6B7280]">อัตรา</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            ผอ.ร.ร. {formatNumber(kpiStats.director)} · รอง ผอ. {formatNumber(kpiStats.deputy)}
          </div>
        </div>

        <div className="bg-white px-4 py-3.5">
          <div className="text-xs text-[#6B7280]">ข้าราชการครู / ครูผู้ช่วย</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-[#111827] tabular-nums">
            {formatNumber(kpiStats.teacherOcc + kpiStats.teacherVac)}{' '}
            <span className="text-sm font-normal text-[#6B7280]">อัตรา</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            ครอง {formatNumber(kpiStats.teacherOcc)} ·{' '}
            <span className={kpiStats.teacherVac > 0 ? 'font-semibold text-[#B45309]' : ''}>
              ว่าง {formatNumber(kpiStats.teacherVac)}
            </span>
          </div>
        </div>

        <div className="bg-white px-4 py-3.5">
          <div className="text-xs text-[#6B7280]">สพป. / ศน. / พรก. / อื่น ๆ</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-[#111827] tabular-nums">
            {formatNumber(
              kpiStats.districtAdmin +
                kpiStats.supervisor +
                kpiStats.royal +
                kpiStats.contract +
                kpiStats.supportOther
            )}{' '}
            <span className="text-sm font-normal text-[#6B7280]">อัตรา</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
            สพป./ศน. {formatNumber(kpiStats.districtAdmin + kpiStats.supervisor)} · พรก./จ้าง{' '}
            {formatNumber(kpiStats.royal + kpiStats.contract)}
          </div>
        </div>

        <div className="col-span-2 bg-white px-4 py-3.5 lg:col-span-1">
          <div className="text-xs text-[#6B7280]">เชื่อมโยงการตัดโอนงวดนี้</div>
          <div className="mt-1 font-mono-num text-xl font-semibold text-[#1E3A8A] tabular-nums">
            {formatNumber(kpiStats.transferredMatched)}{' '}
            <span className="text-sm font-normal text-[#6B7280]">เลขที่</span>
          </div>
          <div className="mt-1 text-xs text-[#6B7280] tabular-nums">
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

            <div className="flex flex-wrap gap-1 rounded-md bg-[#F3F4F6] p-1">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'surplus', label: 'เกินเกณฑ์' },
                  { id: 'has_vacant', label: 'มีครูว่าง' },
                  { id: 'incomplete_j18', label: 'ยังไม่ครบ จ.18' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSchoolFilterMode(f.id)}
                  className={`flex-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    schoolFilterMode === f.id
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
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
                ค้นหาเลขที่ตำแหน่งจ่ายตรง / จ.18 ข้ามหน่วยงานได้พร้อมกัน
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

            {filteredSchoolsList.map(({ rec, recon, comp }) => {
              const isSelected = selectedSchoolCode === rec.school_code;
              const isComplete =
                recon.totalExpectedCore > 0 && recon.totalRegisteredCore === recon.totalExpectedCore;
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
                      ? 'bg-[#EFF6FF]'
                      : 'bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm font-medium ${
                          isSelected ? 'text-[#1E3A8A] font-semibold' : 'text-[#111827]'
                        }`}
                      >
                        {rec.seq_no}. {rec.school_name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#6B7280] tabular-nums">
                        <span className="font-mono-num">{rec.school_code}</span>
                        <span aria-hidden="true">·</span>
                        <span>อ.{rec.district}</span>
                        {comp && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                comp.diffTeacher > 0
                                  ? 'font-semibold text-[#0F766E]'
                                  : comp.diffTeacher < 0
                                    ? 'font-semibold text-[#B91C1C]'
                                    : 'text-[#6B7280]'
                              }
                            >
                              ครู {formatSigned(comp.diffTeacher)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono-num text-xs tabular-nums">
                      <span
                        className={
                          isComplete
                            ? 'font-semibold text-[#15803D]'
                            : recon.totalRegisteredCore > 0
                              ? 'font-semibold text-[#1E3A8A]'
                              : 'text-[#9CA3AF]'
                        }
                      >
                        {formatNumber(recon.totalRegisteredCore)}/{formatNumber(recon.totalExpectedCore)}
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
              </div>

              {scaffoldNotice && (
                <div className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
                  {scaffoldNotice}
                </div>
              )}

              {/* Category-by-category count vs J.18 */}
              <div className="grid grid-cols-2 gap-2 border-t border-[#F3F4F6] pt-3 sm:grid-cols-3 lg:grid-cols-6 text-xs tabular-nums">
                {[
                  {
                    label: 'ผอ.สถานศึกษา',
                    reg: selectedReconciliation.directorRegistered,
                    exp: selectedReconciliation.directorActual + selectedReconciliation.directorVacant,
                  },
                  {
                    label: 'รอง ผอ.',
                    reg: selectedReconciliation.deputyRegistered,
                    exp: selectedReconciliation.deputyActual + selectedReconciliation.deputyVacant,
                  },
                  {
                    label: 'ครู (ครอง จ.18)',
                    reg: selectedReconciliation.teacherOccupiedRegistered,
                    exp: selectedReconciliation.teacherOccupiedJ18,
                  },
                  {
                    label: 'ครู (ว่าง จ.18)',
                    reg: selectedReconciliation.teacherVacantRegistered,
                    exp: selectedReconciliation.teacherVacantJ18,
                  },
                  {
                    label: 'พรก.',
                    reg: selectedReconciliation.royalDecreeRegistered,
                    exp: selectedReconciliation.royalDecreeJ18,
                  },
                  {
                    label: 'อัตราจ้าง',
                    reg: selectedReconciliation.contractRegistered,
                    exp: selectedReconciliation.contractJ18,
                  },
                ].map((cell) => {
                  const matched = cell.reg === cell.exp;
                  return (
                    <div key={cell.label} className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-2">
                      <div className="text-[11px] text-[#6B7280]">{cell.label}</div>
                      <div
                        className={`mt-0.5 font-mono-num text-sm font-semibold ${
                          matched
                            ? 'text-[#15803D]'
                            : cell.reg > cell.exp
                              ? 'text-[#B45309]'
                              : 'text-[#1E3A8A]'
                        }`}
                      >
                        {formatNumber(cell.reg)} / {formatNumber(cell.exp)}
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
              <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#F3F4F6] p-1">
                {POSITION_GROUP_TABS.map((tab) => {
                  const active = groupTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setGroupTab(tab.id)}
                      className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#111827] shadow-xs font-semibold'
                          : 'text-[#6B7280] hover:text-[#111827]'
                      }`}
                    >
                      {tab.label} ({formatNumber(groupTabCounts[tab.id])})
                    </button>
                  );
                })}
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
                    placeholder="ค้นหาเลขที่ตำแหน่ง, เลขที่จ่ายตรง 7 หลัก, อันดับ คศ., โรงเรียน..."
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
                  <option value="placeholder">ยังเป็นเลขที่ชั่วคราว (โครง จ.18)</option>
                </select>
              </div>
            </div>

            {/* Table Body */}
            {loading ? (
              <div className="p-8 text-center text-sm text-[#6B7280]">
                กำลังโหลดข้อมูลทะเบียนเลขที่ตำแหน่งจาก Supabase...
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#111827]">
                  {selectedSchoolItems.length === 0
                    ? selectedRecord
                      ? `ยังไม่ได้บันทึกเลขที่ตำแหน่งของ${selectedRecord.school_name}`
                      : 'ยังไม่มีข้อมูลเลขที่ตำแหน่งในระบบ'
                    : 'ไม่พบเลขที่ตำแหน่งตามเงื่อนไขที่กรอง'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-[#6B7280] leading-relaxed">
                  {selectedRecord
                    ? 'คุณสามารถกด "สร้างโครงตามยอด จ.18" ด้านบนเพื่อสร้างช่องตำแหน่งให้ครบตามบัญชี จ.18 ทันที หรือกดเพิ่มเลขที่ตำแหน่ง / นำเข้าจาก Excel ได้'
                    : 'เลือกโรงเรียนทางซ้าย หรือกด "เพิ่มเลขที่ตำแหน่ง" / "นำเข้าเป็นชุด (Excel/CSV)" เพื่อเริ่มต้นบันทึกทะเบียนเลขที่ตำแหน่ง'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เพิ่มเลขที่ตำแหน่งแรก</span>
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
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[#374151]">
                      <th className="px-3 py-2.5 font-semibold text-center w-10">ที่</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">เลขที่ตำแหน่ง / จ่ายตรง</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">หมวดตำแหน่ง</th>
                      {selectedSchoolCode === 'all' && (
                        <th className="px-3 py-2.5 font-semibold">หน่วยงาน / โรงเรียน</th>
                      )}
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">สถานะ</th>
                      <th className="px-3 py-2.5 font-semibold">ตำแหน่ง / อันดับ / ข้อมูลเพิ่มเติม</th>
                      <th className="px-3 py-2.5 font-semibold">หมายเหตุ</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {visibleItems.map((item, idx) => {
                      const isEditing = editingId === item.id && editDraft !== null;
                      const txOut = transferredOutByKey.get(
                        `${item.schoolCode}::${item.positionNo.trim()}`
                      );
                      const transferType = mapPositionItemToTransferType(item);
                      const isPlaceholder = isPlaceholderPositionNo(item.positionNo);

                      if (isEditing && editDraft) {
                        return (
                          <tr key={item.id} className="bg-[#EFF6FF]/60">
                            <td className="px-3 py-2 text-center font-mono-num text-[#6B7280]">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-2 space-y-1">
                              <input
                                type="text"
                                autoFocus
                                value={editDraft.positionNo}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, positionNo: e.target.value })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineEdit(item);
                                  else if (e.key === 'Escape') setEditingId(null);
                                }}
                                placeholder="เลขที่ตำแหน่ง จ.18"
                                className="h-7 w-32 rounded border border-[#1E3A8A] bg-white px-2 font-mono-num text-xs text-[#111827] focus:outline-none"
                              />
                              <input
                                type="text"
                                value={editDraft.directPayNo}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, directPayNo: e.target.value })
                                }
                                placeholder="จ่ายตรง 7 หลัก"
                                className="h-7 w-32 rounded border border-[#D1D5DB] bg-white px-2 font-mono-num text-[11px] text-[#374151] focus:outline-none"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <select
                                value={editDraft.category}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    category: e.target.value as PositionCategory,
                                  })
                                }
                                className="h-8 rounded border border-[#D1D5DB] bg-white px-1.5 text-xs text-[#111827]"
                              >
                                {POSITION_CATEGORIES_ORDER.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {POSITION_CATEGORY_SHORT_LABELS[cat]}
                                  </option>
                                ))}
                              </select>
                            </td>
                            {selectedSchoolCode === 'all' && (
                              <td className="px-3 py-2 text-[#4B5563]">
                                {item.schoolName}
                              </td>
                            )}
                            <td className="px-2 py-2">
                              <select
                                value={editDraft.status}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    status: e.target.value as PositionStatus,
                                  })
                                }
                                className="h-8 rounded border border-[#D1D5DB] bg-white px-1.5 text-xs text-[#111827]"
                              >
                                <option value="occupied">มีผู้ครอง</option>
                                <option value="vacant">ตำแหน่งว่าง</option>
                              </select>
                            </td>
                            <td className="px-2 py-2 space-y-1">
                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  value={editDraft.positionTitle}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, positionTitle: e.target.value })
                                  }
                                  placeholder="ตำแหน่ง"
                                  className="h-7 w-1/2 rounded border border-[#D1D5DB] bg-white px-2 text-xs"
                                />
                                <input
                                  type="text"
                                  value={editDraft.academicRank}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, academicRank: e.target.value })
                                  }
                                  placeholder="อันดับ / วิทยฐานะ"
                                  className="h-7 w-1/2 rounded border border-[#D1D5DB] bg-white px-2 text-xs"
                                />
                              </div>
                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  disabled={editDraft.status === 'vacant'}
                                  value={editDraft.status === 'vacant' ? '' : editDraft.holderName}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, holderName: e.target.value })
                                  }
                                  placeholder={editDraft.status === 'vacant' ? 'ตำแหน่งว่าง' : 'ชื่อ-สกุล (ไม่บังคับ)'}
                                  className="h-7 w-1/2 rounded border border-[#D1D5DB] bg-white px-2 text-xs disabled:bg-[#F3F4F6]"
                                />
                                <input
                                  type="text"
                                  value={editDraft.majorSubject}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, majorSubject: e.target.value })
                                  }
                                  placeholder="วิชาเอก"
                                  className="h-7 w-1/2 rounded border border-[#D1D5DB] bg-white px-2 text-xs"
                                />
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={editDraft.note}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, note: e.target.value })
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveInlineEdit(item);
                                  else if (e.key === 'Escape') setEditingId(null);
                                }}
                                placeholder="หมายเหตุ"
                                className="h-8 w-full rounded border border-[#D1D5DB] bg-white px-2 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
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
                              ? 'bg-[#EFF6FF]/40'
                              : idx % 2 === 1
                                ? 'bg-[#F9FAFB]/60 hover:bg-[#F3F4F6]/60'
                                : 'bg-white hover:bg-[#F9FAFB]'
                          }
                        >
                          <td className="px-3 py-2.5 text-center font-mono-num text-[#6B7280] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div
                              className={`font-mono-num font-semibold ${
                                isPlaceholder ? 'text-[#B45309]' : 'text-[#111827]'
                              }`}
                            >
                              {item.positionNo}
                            </div>
                            {item.directPayNo && (
                              <div className="font-mono-num text-[11px] text-[#4B5563]">
                                จ่ายตรง: {item.directPayNo}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-[#374151]">
                            <div>{POSITION_CATEGORY_SHORT_LABELS[item.category]}</div>
                            {item.positionTitle &&
                              item.positionTitle !== POSITION_CATEGORY_SHORT_LABELS[item.category] && (
                                <div className="text-[11px] text-[#6B7280]">{item.positionTitle}</div>
                              )}
                          </td>
                          {selectedSchoolCode === 'all' && (
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => setSelectedSchoolCode(item.schoolCode)}
                                className="text-left font-medium text-[#1E3A8A] hover:underline"
                              >
                                {item.schoolName}
                              </button>
                              <div className="font-mono-num text-[11px] text-[#6B7280]">
                                {item.schoolCode}
                              </div>
                            </td>
                          )}
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {txOut ? (
                              <div className="text-[#1E3A8A] font-medium">
                                ตัดโอนออกแล้ว
                                <div className="text-[11px] text-[#4B5563]">
                                  → {txOut.toSchoolName}
                                </div>
                              </div>
                            ) : item.status === 'vacant' ? (
                              <span className="font-semibold text-[#B45309]">ตำแหน่งว่าง</span>
                            ) : (
                              <span className="text-[#15803D] font-medium">มีผู้ครอง</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[#374151]">
                            {item.academicRank ? (
                              <div className="font-medium text-[#111827]">{item.academicRank}</div>
                            ) : null}
                            {item.status === 'vacant' ? (
                              <span className="text-[11px] text-[#B45309]">
                                อัตราว่างพร้อมตรวจสอบ/ตัดโอน
                              </span>
                            ) : item.holderName ? (
                              <div className="text-xs text-[#374151]">{item.holderName}</div>
                            ) : (
                              <span className="text-[11px] text-[#6B7280]">
                                เฉพาะเลขที่ตำแหน่ง (ปลอดข้อมูลส่วนบุคคล)
                              </span>
                            )}
                            {item.majorSubject && (
                              <div className="text-[11px] text-[#6B7280]">
                                วิชาเอก: {item.majorSubject}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563] max-w-[200px]">
                            {item.note || (
                              <span className="text-[#9CA3AF]">
                                {item.sourcePeriod ? item.sourcePeriod : '—'}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {transferType && !txOut && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onQuickTransferFromPosition({
                                      fromSchoolCode: item.schoolCode,
                                      positionType: transferType,
                                      positionNo: item.positionNo,
                                    })
                                  }
                                  title={`ตัดโอนเลขที่ตำแหน่ง ${item.positionNo}`}
                                  className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 text-[11px] font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]"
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
          aria-label="เพิ่มเลขที่ตำแหน่งใหม่"
          onClick={() => setIsAddOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h2 className="text-base font-semibold text-[#111827]">เพิ่มเลขที่ตำแหน่งใหม่</h2>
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
                    เลขที่ตำแหน่ง (จ.18) <span className="text-[#B91C1C]">*</span>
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
                    เลขที่ตำแหน่งจ่ายตรง (7 หลัก)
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    ชื่อ-สกุลผู้ดำรงตำแหน่ง (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    disabled={addStatus === 'vacant'}
                    value={addStatus === 'vacant' ? '' : addHolder}
                    onChange={(e) => setAddHolder(e.target.value)}
                    placeholder={addStatus === 'vacant' ? 'ตำแหน่งว่าง (ไม่ต้องระบุ)' : 'เว้นว่างได้เพื่อความปลอดภัย'}
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827] disabled:bg-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151]">
                    วิชาเอก / กลุ่มสาระ
                  </label>
                  <input
                    type="text"
                    value={addMajor}
                    onChange={(e) => setAddMajor(e.target.value)}
                    placeholder="เช่น คณิตศาสตร์, ปฐมวัย"
                    className="mt-1 h-10 w-full rounded-md border border-[#D1D5DB] px-3 text-sm text-[#111827]"
                  />
                </div>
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
                บันทึกเลขที่ตำแหน่ง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Import Modal */}
      {isImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="นำเข้าเลขที่ตำแหน่ง"
          onClick={() => setIsImportOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E7EB] px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  นำเข้าทะเบียนเลขที่ตำแหน่งเข้าฐานข้อมูล Supabase
                </h2>
                <div className="mt-2 inline-flex rounded-md bg-[#F3F4F6] p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setImportModeTab('payroll')}
                    className={`rounded px-3 py-1 font-medium transition-colors ${
                      importModeTab === 'payroll'
                        ? 'bg-white text-[#1E3A8A] shadow-xs font-semibold'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    ไฟล์บัญชีถือจ่าย (ดึงเฉพาะเลขที่ตำแหน่ง)
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportModeTab('general')}
                    className={`rounded px-3 py-1 font-medium transition-colors ${
                      importModeTab === 'general'
                        ? 'bg-white text-[#1E3A8A] shadow-xs font-semibold'
                        : 'text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    วางตารางจาก Excel / CSV ทั่วไป
                  </button>
                </div>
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

            {importModeTab === 'payroll' ? (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
                  <div className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-[#166534] leading-relaxed">
                    <div className="font-semibold">
                      โหมดคัดกรองเฉพาะเลขที่ตำแหน่ง (ปลอดข้อมูลส่วนบุคคล)
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#15803D]">
                      ระบบจะดึงเฉพาะ หน่วยงาน/โรงเรียน, เลขที่ตำแหน่งจ่ายตรง, เลขที่ตำแหน่ง (จ.18), ตำแหน่ง/อันดับ คศ. และสถานะ (มีผู้ครอง/ว่าง) โดยตัด ชื่อ-สกุล เลขบัตรประชาชน เงินเดือน และวุฒิการศึกษาออกทั้งหมดก่อนบันทึกลง Supabase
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
                      <option value="all">แทนที่เลขที่ตำแหน่งทั้งหมดในระบบด้วยไฟล์นี้</option>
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
                              <th className="px-2.5 py-2">เลขที่ตำแหน่ง</th>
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
                      เลือกไฟล์บัญชีแสดงรายชื่อและอัตราเงินเดือน (.csv) เพื่อดูตัวอย่างเลขที่ตำแหน่งที่คัดกรองได้ก่อนบันทึกลง Supabase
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
                        )} เลขที่ตำแหน่งลง Supabase`}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
                  <p className="text-xs text-[#6B7280]">
                    คอลัมน์เรียงตามลำดับ: รหัสโรงเรียน · เลขที่ตำแหน่ง · หมวดตำแหน่ง (ผอ./รอง ผอ./ครู/พรก./อัตราจ้าง/ลูกจ้าง/อื่น ๆ) · สถานะ (ครอง/ว่าง) · ตำแหน่ง/วิทยฐานะ · ชื่อ-สกุล · วิชาเอก · หมายเหตุ
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadCsvTemplate}
                        className="inline-flex items-center gap-1.5 rounded border border-[#D1D5DB] bg-white px-3 py-1.5 font-medium text-[#111827] hover:bg-[#F9FAFB]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ดาวน์โหลดไฟล์แม่แบบ CSV</span>
                      </button>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#1E3A8A] bg-[#EFF6FF] px-3 py-1.5 font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>เลือกไฟล์ CSV</span>
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleImportFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <label className="inline-flex items-center gap-2 text-[#374151]">
                      <input
                        type="checkbox"
                        checked={importReplaceSchool}
                        onChange={(e) => setImportReplaceSchool(e.target.checked)}
                        className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
                      />
                      <span>แทนที่ข้อมูลเดิมเฉพาะโรงเรียนที่นำเข้าในรอบนี้</span>
                    </label>
                  </div>

                  <textarea
                    rows={7}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={`คัดลอกแถวจาก Excel แล้ววางที่นี่ได้เลย (คั่นด้วย Tab หรือ Comma)\nตัวอย่าง:\n${records[0]?.school_code ?? '1058420001'}\tอ 5801-0001\tผู้อำนวยการสถานศึกษา\tมีผู้ครอง\tผู้อำนวยการชำนาญการพิเศษ\tนายตัวอย่าง ผอ.\t\t\n${records[0]?.school_code ?? '1058420001'}\tค 5801-0010\tข้าราชการครู\tตำแหน่งว่าง\tครู\t\tคณิตศาสตร์\tเตรียมตัดโอน`}
                    className="w-full rounded-md border border-[#D1D5DB] p-3 font-mono-num text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  />

                  {parsedImportRows.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#111827]">
                        <span>
                          ตรวจสอบตัวอย่างก่อนนำเข้า: ถูกต้อง{' '}
                          <span className="text-[#15803D]">
                            {formatNumber(parsedImportRows.filter((r) => r.valid).length)}
                          </span>{' '}
                          แถว · พบข้อผิดพลาด{' '}
                          <span className="text-[#B91C1C]">
                            {formatNumber(parsedImportRows.filter((r) => !r.valid).length)}
                          </span>{' '}
                          แถว
                        </span>
                      </div>
                      <div className="max-h-52 overflow-auto rounded border border-[#E5E7EB]">
                        <table className="w-full border-collapse text-left text-[11px]">
                          <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E5E7EB]">
                            <tr>
                              <th className="px-2.5 py-2">โรงเรียน</th>
                              <th className="px-2.5 py-2">เลขที่ตำแหน่ง</th>
                              <th className="px-2.5 py-2">หมวด</th>
                              <th className="px-2.5 py-2">สถานะ</th>
                              <th className="px-2.5 py-2">ผู้ครอง/วิชาเอก</th>
                              <th className="px-2.5 py-2">ผลตรวจ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F3F4F6]">
                            {parsedImportRows.slice(0, 60).map((row, idx) => (
                              <tr key={`${row.schoolCode}-${row.positionNo}-${idx}`} className={!row.valid ? 'bg-[#FEF2F2]' : ''}>
                                <td className="px-2.5 py-1.5">
                                  {row.schoolName} ({row.schoolCode})
                                </td>
                                <td className="px-2.5 py-1.5 font-mono-num font-semibold">{row.positionNo || '—'}</td>
                                <td className="px-2.5 py-1.5">{POSITION_CATEGORY_SHORT_LABELS[row.category]}</td>
                                <td className="px-2.5 py-1.5">{row.status === 'vacant' ? 'ตำแหน่งว่าง' : 'มีผู้ครอง'}</td>
                                <td className="px-2.5 py-1.5">{row.holderName || row.majorSubject || '—'}</td>
                                <td className="px-2.5 py-1.5">
                                  {row.valid ? (
                                    <span className="text-[#15803D] font-medium">พร้อมนำเข้า</span>
                                  ) : (
                                    <span className="text-[#B91C1C] font-medium">{row.error}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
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
                    disabled={parsedImportRows.filter((r) => r.valid).length === 0}
                    onClick={handleConfirmBatchImport}
                    className="h-9 rounded-md bg-[#1E3A8A] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    นำเข้า {formatNumber(parsedImportRows.filter((r) => r.valid).length)} รายการลง Supabase
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
