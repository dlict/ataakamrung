import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Check,
  Edit3,
  Globe,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatNumber, formatSigned } from '../utils/formatters';
import {
  EXTERNAL_DISTRICT_CODE,
  TRANSFER_POSITION_LABELS,
  type ComputedOverallSchool,
  type PositionTransfer,
  type TransferPositionType,
  type TransferScope,
} from '../utils/overallStaffingModel';
import {
  buildOutgoingTransferLookup,
  doesPositionMatchTransferType,
  findOutgoingTransferForItem,
  type SchoolPositionItem,
} from '../utils/positionNumbersModel';

export interface InboundRegisterPositionsPayload {
  schoolCode: string;
  schoolName: string;
  positionType: TransferPositionType;
  positionNumbers: string[];
  directPayNumbers: string[];
  externalDistrictName: string;
}

export interface PendingTransferEditContext {
  schoolCode: string;
  schoolName: string;
  fieldLabel: string;
  positionType: TransferPositionType;
  prevValue: number;
  nextValue: number;
  delta: number;
}

interface PositionTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  periodLabel: string;
  schools: ComputedOverallSchool[];
  transfers: PositionTransfer[];
  positionNumbers?: SchoolPositionItem[];
  schoolNotes?: Record<string, string>;
  initialFromCode?: string | null;
  initialToCode?: string | null;
  initialPositionType?: TransferPositionType | null;
  initialQuantity?: number | null;
  initialPositionNumbers?: string[];
  initialPositionItemIds?: string[];
  pendingEdit?: PendingTransferEditContext | null;
  onFallbackSimOnly?: () => void;
  onCreateTransfer: (
    payload: Omit<PositionTransfer, 'id' | 'createdAt'>
  ) =>
    | Promise<{ ok: boolean; error?: string; movedCount?: number; toSchoolCode?: string; toSchoolName?: string } | void>
    | { ok: boolean; error?: string; movedCount?: number; toSchoolCode?: string; toSchoolName?: string }
    | void;
  onRegisterInboundPositions?: (payload: InboundRegisterPositionsPayload) => void;
  onUpdateTransferNote: (id: string, note: string) => void;
  onDeleteTransfer: (id: string) => void;
  onClearAllTransfers: () => void;
  onOpenPositionRegistry?: () => void;
  onViewDestinationSchool?: (schoolCode: string) => void;
  isStaffAuthenticated?: boolean;
  onRequireStaffAuth?: () => void;
}

const EMPTY_POSITIONS: SchoolPositionItem[] = [];
const EMPTY_POS_NOS: string[] = [];
const EMPTY_ITEM_IDS: string[] = [];
const EMPTY_SCHOOL_NOTES: Record<string, string> = {};

const VACANT_POSITION_TYPES: readonly TransferPositionType[] = [
  'vacant_teacher',
  'vacant_deputy',
  'vacant_director',
];

const POSITION_TYPES_ORDER: readonly TransferPositionType[] = [
  'vacant_teacher',
  'vacant_deputy',
  'vacant_director',
  'actual_teacher',
  'royal_decree_teacher',
  'contract_teacher',
  'actual_deputy',
  'actual_director',
];

const QUICK_EXTERNAL_DISTRICTS = [
  'สพป.แม่ฮ่องสอน เขต 2',
  'สพป.เชียงใหม่ เขต 1',
  'สพป.เชียงใหม่ เขต 4',
  'สพม. / เขตพื้นที่อื่น',
] as const;

const QUICK_NOTE_TEMPLATES = [
  'ตัดโอนอัตราเกินเกณฑ์ไปโรงเรียนขาดแคลน',
  'ตัดโอนอัตราว่าง จ.18 ตามมติ อ.ก.ค.ศ.',
  'รับโอน/ตัดโอนอัตรากำลังข้ามเขตพื้นที่ตามมติ ก.ค.ศ.',
  'ปรับเกลี่ยอัตรากำลังชั่วคราวตามสภาพจริง',
] as const;

function getAvailableForPosition(
  school: ComputedOverallSchool | undefined,
  pos: TransferPositionType
): number {
  if (!school) return 0;
  switch (pos) {
    case 'vacant_teacher':
      return school.vacantTeacher;
    case 'vacant_deputy':
      return school.vacantDeputy;
    case 'vacant_director':
      return school.vacantDirector;
    case 'actual_teacher':
      return school.actualTeacher;
    case 'royal_decree_teacher':
      return school.royalDecreeTeacher;
    case 'contract_teacher':
      return school.contractTeacher;
    case 'actual_deputy':
      return school.actualDeputy;
    case 'actual_director':
      return school.actualDirector;
  }
}

function hasAnyVacantPosition(school: ComputedOverallSchool): boolean {
  return school.vacantTeacher > 0 || school.vacantDeputy > 0 || school.vacantDirector > 0;
}

function getTotalVacantCount(school: ComputedOverallSchool): number {
  return school.vacantTeacher + school.vacantDeputy + school.vacantDirector;
}

function isVacantPositionType(pos: TransferPositionType): boolean {
  return pos === 'vacant_teacher' || pos === 'vacant_deputy' || pos === 'vacant_director';
}

function pickDefaultVacantType(school: ComputedOverallSchool | undefined): TransferPositionType {
  if (!school) return 'vacant_teacher';
  for (const pos of VACANT_POSITION_TYPES) {
    if (getAvailableForPosition(school, pos) > 0) return pos;
  }
  return 'vacant_teacher';
}

function pickDefaultPositionType(school: ComputedOverallSchool | undefined): TransferPositionType {
  if (!school) return 'vacant_teacher';
  if (school.diffTeacher > 0) {
    if (school.vacantTeacher > 0) return 'vacant_teacher';
    if (school.actualTeacher > 0) return 'actual_teacher';
  }
  if (school.diffAdmin > 0) {
    if (school.vacantDeputy > 0) return 'vacant_deputy';
    if (school.vacantDirector > 0) return 'vacant_director';
    if (school.actualDeputy > 0) return 'actual_deputy';
    if (school.actualDirector > 0) return 'actual_director';
  }
  for (const pos of POSITION_TYPES_ORDER) {
    if (getAvailableForPosition(school, pos) > 0) return pos;
  }
  return 'vacant_teacher';
}

function formatShortThaiDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('th-TH', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function resolveTransferScope(t: PositionTransfer): TransferScope {
  if (t.transferScope) return t.transferScope;
  if (t.fromSchoolCode === EXTERNAL_DISTRICT_CODE) return 'inbound_external';
  if (t.toSchoolCode === EXTERNAL_DISTRICT_CODE) return 'outbound_external';
  return 'internal';
}

export function PositionTransferModal({
  isOpen,
  onClose,
  periodLabel,
  schools,
  transfers,
  positionNumbers = EMPTY_POSITIONS,
  schoolNotes = EMPTY_SCHOOL_NOTES,
  initialFromCode = null,
  initialToCode = null,
  initialPositionType = null,
  initialQuantity = null,
  initialPositionNumbers = EMPTY_POS_NOS,
  initialPositionItemIds = EMPTY_ITEM_IDS,
  pendingEdit = null,
  onFallbackSimOnly,
  onCreateTransfer,
  onRegisterInboundPositions,
  onUpdateTransferNote,
  onDeleteTransfer,
  onClearAllTransfers,
  onOpenPositionRegistry,
  onViewDestinationSchool,
  isStaffAuthenticated = false,
  onRequireStaffAuth,
}: PositionTransferModalProps) {
  const [transferScope, setTransferScope] = useState<TransferScope>('internal');
  const [externalDistrictName, setExternalDistrictName] = useState('');
  const [autoRegisterInbound, setAutoRegisterInbound] = useState(true);
  const [onlyVacantMode, setOnlyVacantMode] = useState(true);
  const [fromSearch, setFromSearch] = useState('');
  const [toSearch, setToSearch] = useState('');
  const [fromCode, setFromCode] = useState('');
  const [toCode, setToCode] = useState('');
  const [positionType, setPositionType] = useState<TransferPositionType>('vacant_teacher');
  const [quantity, setQuantity] = useState(1);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [posFilterQuery, setPosFilterQuery] = useState('');
  const [customPosNosInput, setCustomPosNosInput] = useState('');
  const [customDirectPayInput, setCustomDirectPayInput] = useState('');
  const [note, setNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteDraft, setEditingNoteDraft] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    destSchoolCode?: string;
    destSchoolName?: string;
  } | null>(null);

  const schoolByCode = useMemo(
    () => new Map(schools.map((s) => [s.schoolCode, s])),
    [schools]
  );

  // Sorted source candidates: surplus schools first (respecting onlyVacantMode)
  const { surplusSources, otherSources, vacantSchoolsCount } = useMemo(() => {
    const q = fromSearch.trim().toLowerCase();
    const matches = (s: ComputedOverallSchool) => {
      if (!q) return true;
      return `${s.schoolCode} ${s.schoolName} ${s.district}`.toLowerCase().includes(q);
    };
    const totalVacantSchools = schools.filter(hasAnyVacantPosition).length;
    const registeredSchoolCodes = new Set(
      positionNumbers
        .filter((p) => !onlyVacantMode || p.status === 'vacant')
        .map((p) => p.schoolCode)
    );
    const allTransferable = schools.filter(
      (s) =>
        matches(s) &&
        (s.schoolCode === fromCode ||
          (onlyVacantMode
            ? hasAnyVacantPosition(s) || registeredSchoolCodes.has(s.schoolCode)
            : POSITION_TYPES_ORDER.some((pos) => getAvailableForPosition(s, pos) > 0) ||
              registeredSchoolCodes.has(s.schoolCode)))
    );
    const surplus = allTransferable
      .filter((s) =>
        onlyVacantMode
          ? s.diffTeacher > 0 || s.diffAdmin > 0 || s.diffTotal > 0
          : s.diffTeacher > 0 || s.diffAdmin > 0 || s.diffTotal > 0
      )
      .sort((a, b) =>
        onlyVacantMode
          ? b.diffTotal - a.diffTotal ||
            getTotalVacantCount(b) - getTotalVacantCount(a) ||
            a.seqNo - b.seqNo
          : b.diffTotal - a.diffTotal || b.diffTeacher - a.diffTeacher || a.seqNo - b.seqNo
      );
    const surplusSet = new Set(surplus.map((s) => s.schoolCode));
    const others = allTransferable
      .filter((s) => !surplusSet.has(s.schoolCode))
      .sort((a, b) =>
        onlyVacantMode
          ? getTotalVacantCount(b) - getTotalVacantCount(a) || a.seqNo - b.seqNo
          : a.seqNo - b.seqNo
      );
    return {
      surplusSources: surplus,
      otherSources: others,
      vacantSchoolsCount: totalVacantSchools,
    };
  }, [schools, fromSearch, onlyVacantMode, positionNumbers, fromCode]);

  // Sorted destination candidates: deficit schools first
  const { deficitDestinations, otherDestinations } = useMemo(() => {
    const q = toSearch.trim().toLowerCase();
    const isAdminPos =
      positionType === 'actual_director' ||
      positionType === 'actual_deputy' ||
      positionType === 'vacant_director' ||
      positionType === 'vacant_deputy';
    const matches = (s: ComputedOverallSchool) => {
      if (transferScope === 'internal' && s.schoolCode === fromCode) return false;
      if (!q) return true;
      return `${s.schoolCode} ${s.schoolName} ${s.district}`.toLowerCase().includes(q);
    };
    const eligible = schools.filter(matches);
    const deficit = eligible
      .filter((s) => (isAdminPos ? s.diffAdmin < 0 : s.diffTeacher < 0 || s.diffTotal < 0))
      .sort((a, b) =>
        isAdminPos
          ? a.diffAdmin - b.diffAdmin || a.diffTotal - b.diffTotal
          : a.diffTeacher - b.diffTeacher || a.realityTotal - b.realityTotal
      );
    const deficitSet = new Set(deficit.map((s) => s.schoolCode));
    const others = eligible
      .filter((s) => !deficitSet.has(s.schoolCode))
      .sort((a, b) => a.seqNo - b.seqNo);
    return { deficitDestinations: deficit, otherDestinations: others };
  }, [schools, fromCode, toSearch, positionType, transferScope]);

  // Track position numbers & directPayNos already transferred out per school in this period
  const outgoingLookup = useMemo(
    () => buildOutgoingTransferLookup(transfers),
    [transfers]
  );

  const wasOpenRef = useRef(false);

  // Initialize selections only when modal transitions from closed -> open
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setTransferScope('internal');
    setExternalDistrictName('');
    setAutoRegisterInbound(true);
    setFromSearch('');
    setToSearch('');
    setPosFilterQuery('');
    setNote(pendingEdit ? (schoolNotes[pendingEdit.schoolCode] ?? '') : '');
    setCustomPosNosInput('');
    setCustomDirectPayInput('');
    setConfirmClearAll(false);
    setEditingNoteId(null);
    setSubmitFeedback(null);

    const effectiveInitPosType = pendingEdit?.positionType ?? initialPositionType;
    const effectiveInitQty = pendingEdit
      ? Math.max(1, Math.abs(pendingEdit.delta))
      : initialQuantity && initialQuantity > 0
        ? Math.round(initialQuantity)
        : 1;

    const hasNonVacantPreset = Boolean(
      effectiveInitPosType && !isVacantPositionType(effectiveInitPosType)
    );
    const defaultVacantOnly = !hasNonVacantPreset;
    setOnlyVacantMode(defaultVacantOnly);

    const isAdminPosCheck = (pos: TransferPositionType) =>
      pos === 'actual_director' ||
      pos === 'actual_deputy' ||
      pos === 'vacant_director' ||
      pos === 'vacant_deputy';

    if (pendingEdit && pendingEdit.delta > 0) {
      // User INCREASED a school's count -> that school is the DESTINATION (receiver)
      const destCode = pendingEdit.schoolCode;
      const targetPos = pendingEdit.positionType;
      const isAdminPos = isAdminPosCheck(targetPos);
      const sourceCandidates = schools
        .filter(
          (s) =>
            s.schoolCode !== destCode &&
            getAvailableForPosition(s, targetPos) > 0
        )
        .sort((a, b) =>
          isAdminPos
            ? b.diffAdmin - a.diffAdmin || getAvailableForPosition(b, targetPos) - getAvailableForPosition(a, targetPos)
            : b.diffTeacher - a.diffTeacher || getAvailableForPosition(b, targetPos) - getAvailableForPosition(a, targetPos)
        );
      setToCode(destCode);
      setFromCode(sourceCandidates[0]?.schoolCode ?? '');
      setPositionType(targetPos);
      setSelectedItemIds([]);
      setQuantity(effectiveInitQty);
      return;
    }

    if (pendingEdit && pendingEdit.delta < 0) {
      // User DECREASED a school's count -> that school is the SOURCE (sender)
      const srcCode = pendingEdit.schoolCode;
      const targetPos = pendingEdit.positionType;
      const isAdminPos = isAdminPosCheck(targetPos);
      const destCandidates = schools
        .filter((s) => s.schoolCode !== srcCode)
        .sort((a, b) =>
          isAdminPos
            ? a.diffAdmin - b.diffAdmin || a.diffTotal - b.diffTotal
            : a.diffTeacher - b.diffTeacher || a.realityTotal - b.realityTotal
        );
      setFromCode(srcCode);
      setToCode(destCandidates[0]?.schoolCode ?? '');
      setPositionType(targetPos);
      setSelectedItemIds([]);
      setQuantity(effectiveInitQty);
      return;
    }

    const vacantPool = schools.filter(hasAnyVacantPosition);
    const preferredSource =
      (initialFromCode && schoolByCode.get(initialFromCode)) ||
      (defaultVacantOnly
        ? vacantPool
            .filter((s) => s.diffTeacher > 0 || s.diffAdmin > 0 || s.diffTotal > 0)
            .sort(
              (a, b) =>
                b.diffTotal - a.diffTotal || getTotalVacantCount(b) - getTotalVacantCount(a)
            )[0] ||
          vacantPool.sort(
            (a, b) => getTotalVacantCount(b) - getTotalVacantCount(a) || a.seqNo - b.seqNo
          )[0]
        : undefined) ||
      schools
        .filter((s) => s.diffTotal > 0 || s.diffTeacher > 0)
        .sort((a, b) => b.diffTotal - a.diffTotal || b.diffTeacher - a.diffTeacher)[0] ||
      schools[0];

    if (preferredSource) {
      setFromCode(preferredSource.schoolCode);
      const hasInitIds = (initialPositionItemIds ?? []).length > 0;
      const hasInitNos = (initialPositionNumbers ?? []).length > 0;
      const nextPos: TransferPositionType =
        effectiveInitPosType &&
        (hasInitIds ||
          hasInitNos ||
          getAvailableForPosition(preferredSource, effectiveInitPosType) > 0) &&
        (!defaultVacantOnly || isVacantPositionType(effectiveInitPosType))
          ? effectiveInitPosType
          : defaultVacantOnly
            ? pickDefaultVacantType(preferredSource)
            : pickDefaultPositionType(preferredSource);
      setPositionType(nextPos);
      const initIdSet = new Set(initialPositionItemIds ?? []);
      const initNoSet = new Set((initialPositionNumbers ?? []).map((n) => n.trim()).filter(Boolean));
      const matchedInitIds: string[] = [];
      for (const p of positionNumbers) {
        if (p.schoolCode !== preferredSource.schoolCode) continue;
        if (!doesPositionMatchTransferType(p, nextPos)) continue;
        if (findOutgoingTransferForItem(outgoingLookup, p)) continue;
        if (initIdSet.has(p.id)) {
          matchedInitIds.push(p.id);
        } else if (!hasInitIds && initNoSet.has(p.positionNo.trim())) {
          matchedInitIds.push(p.id);
        }
      }
      setSelectedItemIds(matchedInitIds);
      setQuantity(Math.max(effectiveInitQty, matchedInitIds.length));

      const isAdminPos = isAdminPosCheck(nextPos);
      const preferredDest =
        (initialToCode && initialToCode !== preferredSource.schoolCode
          ? schoolByCode.get(initialToCode)
          : undefined) ||
        schools
          .filter(
            (s) =>
              s.schoolCode !== preferredSource.schoolCode &&
              (isAdminPos ? s.diffAdmin < 0 : s.diffTeacher < 0)
          )
          .sort((a, b) =>
            isAdminPos
              ? a.diffAdmin - b.diffAdmin || a.diffTotal - b.diffTotal
              : a.diffTeacher - b.diffTeacher || a.realityTotal - b.realityTotal
          )[0] ||
        schools.find((s) => s.schoolCode !== preferredSource.schoolCode);
      setToCode(preferredDest?.schoolCode ?? '');
    }
  }, [
    isOpen,
    initialFromCode,
    initialToCode,
    initialPositionType,
    initialQuantity,
    initialPositionNumbers,
    initialPositionItemIds,
    pendingEdit,
    schoolNotes,
    schoolByCode,
    schools,
    outgoingLookup,
    positionNumbers,
  ]);

  const fromSchool = schoolByCode.get(fromCode);
  const toSchool = schoolByCode.get(toCode);
  const tableMaxAvailable =
    transferScope === 'inbound_external'
      ? 50
      : getAvailableForPosition(fromSchool, positionType);

  const matchingRegisteredPositions = useMemo(() => {
    if (transferScope === 'inbound_external') return [];
    if (!fromCode || positionNumbers.length === 0) return [];
    return positionNumbers.filter(
      (p) => p.schoolCode === fromCode && doesPositionMatchTransferType(p, positionType)
    );
  }, [transferScope, fromCode, positionNumbers, positionType]);

  const filteredRegisteredPositions = useMemo(() => {
    const q = posFilterQuery.trim().toLowerCase();
    if (!q) return matchingRegisteredPositions;
    return matchingRegisteredPositions.filter((p) =>
      `${p.positionNo} ${p.directPayNo ?? ''} ${p.positionTitle} ${p.academicRank ?? ''} ${p.majorSubject}`
        .toLowerCase()
        .includes(q)
    );
  }, [matchingRegisteredPositions, posFilterQuery]);

  const availableRegisteredCount = useMemo(
    () =>
      matchingRegisteredPositions.filter(
        (p) => !findOutgoingTransferForItem(outgoingLookup, p)
      ).length,
    [matchingRegisteredPositions, outgoingLookup]
  );

  const maxAvailable =
    transferScope === 'inbound_external'
      ? 50
      : Math.max(tableMaxAvailable, availableRegisteredCount);

  function handleChangeScope(nextScope: TransferScope) {
    setTransferScope(nextScope);
    setSelectedItemIds([]);
    setPosFilterQuery('');
    setCustomPosNosInput('');
    setCustomDirectPayInput('');
    setQuantity(1);
    setSubmitFeedback(null);
    if (nextScope === 'inbound_external') {
      if (!toCode || !schoolByCode.get(toCode)) {
        const isAdminPos =
          positionType === 'actual_director' ||
          positionType === 'actual_deputy' ||
          positionType === 'vacant_director' ||
          positionType === 'vacant_deputy';
        const defaultDest =
          schools
            .filter((s) => (isAdminPos ? s.diffAdmin < 0 : s.diffTeacher < 0))
            .sort((a, b) => a.diffTeacher - b.diffTeacher)[0] || schools[0];
        setToCode(defaultDest?.schoolCode ?? '');
      }
      if (onlyVacantMode && !isVacantPositionType(positionType)) {
        setPositionType('vacant_teacher');
      }
    } else if (nextScope === 'outbound_external') {
      if (!fromCode || !schoolByCode.get(fromCode)) {
        const fallback =
          schools.find((s) =>
            onlyVacantMode
              ? hasAnyVacantPosition(s)
              : POSITION_TYPES_ORDER.some((pos) => getAvailableForPosition(s, pos) > 0)
          ) || schools[0];
        if (fallback) {
          setFromCode(fallback.schoolCode);
          setPositionType(
            onlyVacantMode ? pickDefaultVacantType(fallback) : pickDefaultPositionType(fallback)
          );
        }
      }
    } else {
      if (fromCode && toCode === fromCode) {
        const fallback = schools.find((s) => s.schoolCode !== fromCode);
        setToCode(fallback?.schoolCode ?? '');
      }
    }
  }

  function handleChangeSource(nextCode: string) {
    setFromCode(nextCode);
    const nextSource = schoolByCode.get(nextCode);
    const nextPos = onlyVacantMode
      ? pickDefaultVacantType(nextSource)
      : pickDefaultPositionType(nextSource);
    setPositionType(nextPos);
    setSelectedItemIds([]);
    setPosFilterQuery('');
    setCustomPosNosInput('');
    setQuantity(1);
    setSubmitFeedback(null);
    if (transferScope === 'internal' && toCode === nextCode) {
      const fallback = schools.find((s) => s.schoolCode !== nextCode);
      setToCode(fallback?.schoolCode ?? '');
    }
  }

  function handleFromSearchChange(nextQuery: string) {
    setFromSearch(nextQuery);
    const q = nextQuery.trim().toLowerCase();
    const candidates = schools
      .filter((s) => {
        if (q && !`${s.schoolCode} ${s.schoolName} ${s.district}`.toLowerCase().includes(q)) {
          return false;
        }
        return onlyVacantMode
          ? hasAnyVacantPosition(s)
          : POSITION_TYPES_ORDER.some((pos) => getAvailableForPosition(s, pos) > 0);
      })
      .sort((a, b) => b.diffTotal - a.diffTotal || a.seqNo - b.seqNo);
    if (candidates.length === 0) {
      setFromCode('');
      return;
    }
    if (!candidates.some((s) => s.schoolCode === fromCode)) {
      handleChangeSource(candidates[0].schoolCode);
    }
  }

  function handleToSearchChange(nextQuery: string) {
    setToSearch(nextQuery);
    const q = nextQuery.trim().toLowerCase();
    const isAdminPos =
      positionType === 'actual_director' ||
      positionType === 'actual_deputy' ||
      positionType === 'vacant_director' ||
      positionType === 'vacant_deputy';
    const candidates = schools
      .filter((s) => {
        if (transferScope === 'internal' && s.schoolCode === fromCode) return false;
        if (!q) return true;
        return `${s.schoolCode} ${s.schoolName} ${s.district}`.toLowerCase().includes(q);
      })
      .sort((a, b) =>
        isAdminPos
          ? a.diffAdmin - b.diffAdmin || a.diffTotal - b.diffTotal
          : a.diffTeacher - b.diffTeacher || a.realityTotal - b.realityTotal
      );
    if (candidates.length === 0) {
      setToCode('');
      return;
    }
    if (!candidates.some((s) => s.schoolCode === toCode)) {
      setToCode(candidates[0].schoolCode);
    }
  }

  function handleToggleOnlyVacantMode(nextVacantOnly: boolean) {
    setOnlyVacantMode(nextVacantOnly);
    setSelectedItemIds([]);
    setPosFilterQuery('');
    setCustomPosNosInput('');
    setQuantity(1);
    setSubmitFeedback(null);
    if (transferScope === 'inbound_external') {
      if (nextVacantOnly && !isVacantPositionType(positionType)) {
        setPositionType('vacant_teacher');
      }
      return;
    }
    if (nextVacantOnly) {
      if (!fromSchool || !hasAnyVacantPosition(fromSchool)) {
        const vacantPool = schools.filter(hasAnyVacantPosition);
        const nextSource =
          vacantPool
            .filter((s) => s.diffTeacher > 0 || s.diffAdmin > 0 || s.diffTotal > 0)
            .sort(
              (a, b) =>
                b.diffTotal - a.diffTotal || getTotalVacantCount(b) - getTotalVacantCount(a)
            )[0] ||
          vacantPool.sort(
            (a, b) => getTotalVacantCount(b) - getTotalVacantCount(a) || a.seqNo - b.seqNo
          )[0];
        if (nextSource) {
          setFromCode(nextSource.schoolCode);
          setPositionType(pickDefaultVacantType(nextSource));
          if (transferScope === 'internal' && toCode === nextSource.schoolCode) {
            const fallback = schools.find((s) => s.schoolCode !== nextSource.schoolCode);
            setToCode(fallback?.schoolCode ?? '');
          }
        } else {
          setFromCode('');
          setPositionType('vacant_teacher');
        }
      } else {
        setPositionType(pickDefaultVacantType(fromSchool));
      }
    } else if (!fromSchool && schools.length > 0) {
      const fallbackSource =
        schools
          .filter((s) => s.diffTotal > 0 || s.diffTeacher > 0)
          .sort((a, b) => b.diffTotal - a.diffTotal || b.diffTeacher - a.diffTeacher)[0] ||
        schools[0];
      setFromCode(fallbackSource.schoolCode);
      setPositionType(pickDefaultPositionType(fallbackSource));
    }
  }

  function handleChangePositionType(nextPos: TransferPositionType) {
    setPositionType(nextPos);
    setSelectedItemIds([]);
    setPosFilterQuery('');
    setSubmitFeedback(null);
    if (transferScope === 'inbound_external') {
      setQuantity((prev) => Math.max(1, prev));
      return;
    }
    const avail = Math.max(
      getAvailableForPosition(fromSchool, nextPos),
      positionNumbers.filter(
        (p) =>
          p.schoolCode === fromCode &&
          doesPositionMatchTransferType(p, nextPos) &&
          !findOutgoingTransferForItem(outgoingLookup, p)
      ).length
    );
    setQuantity((prev) => Math.max(1, Math.min(avail || 1, prev)));
  }

  function toggleRegisteredPositionItem(itemId: string) {
    setSelectedItemIds((prev) => {
      if (prev.includes(itemId)) {
        const next = prev.filter((x) => x !== itemId);
        if (next.length > 0) {
          setQuantity(next.length);
        }
        return next;
      }
      if (maxAvailable > 0 && prev.length >= maxAvailable) {
        return prev;
      }
      const next = [...prev, itemId];
      if (next.length > quantity) {
        setQuantity(Math.min(maxAvailable || next.length, next.length));
      }
      return next;
    });
  }

  const effectiveQty = Math.max(1, Math.min(maxAvailable || 1, quantity));
  const cleanExternalName = externalDistrictName.trim();

  const canSubmit = useMemo(() => {
    if (effectiveQty < 1) return false;
    if (transferScope === 'inbound_external') {
      return Boolean(cleanExternalName) && Boolean(toSchool);
    }
    if (transferScope === 'outbound_external') {
      return (
        Boolean(fromSchool) &&
        Boolean(cleanExternalName) &&
        maxAvailable > 0 &&
        effectiveQty <= maxAvailable
      );
    }
    return (
      Boolean(fromSchool) &&
      Boolean(toSchool) &&
      fromCode !== toCode &&
      maxAvailable > 0 &&
      effectiveQty <= maxAvailable
    );
  }, [
    transferScope,
    effectiveQty,
    cleanExternalName,
    toSchool,
    fromSchool,
    fromCode,
    toCode,
    maxAvailable,
  ]);

  // Compute Before -> After preview numbers
  const preview = useMemo(() => {
    if (!canSubmit) return null;
    const isTeacherJ18 = positionType === 'vacant_teacher' || positionType === 'actual_teacher';
    const isAdmin =
      positionType === 'actual_director' ||
      positionType === 'actual_deputy' ||
      positionType === 'vacant_director' ||
      positionType === 'vacant_deputy';
    const isSupplement =
      positionType === 'royal_decree_teacher' || positionType === 'contract_teacher';

    const metricLabel = isTeacherJ18
      ? 'ขาด/เกิน ครู ว23'
      : isAdmin
        ? 'ขาด/เกิน บริหาร'
        : isSupplement
          ? 'รวมสภาพจริง'
          : '';
    if (!metricLabel) return null;

    const getVal = (s: ComputedOverallSchool) =>
      isTeacherJ18 ? s.diffTeacher : isAdmin ? s.diffAdmin : s.realityTotal;

    return {
      metricLabel,
      fromBefore: fromSchool ? getVal(fromSchool) : null,
      fromAfter: fromSchool ? getVal(fromSchool) - effectiveQty : null,
      toBefore: toSchool ? getVal(toSchool) : null,
      toAfter: toSchool ? getVal(toSchool) + effectiveQty : null,
    };
  }, [fromSchool, toSchool, canSubmit, positionType, effectiveQty]);

  const exceedsSurplusWarning = useMemo(() => {
    if (transferScope === 'inbound_external' || !fromSchool) return '';
    if (
      (positionType === 'vacant_teacher' || positionType === 'actual_teacher') &&
      fromSchool.diffTeacher >= 0 &&
      effectiveQty > fromSchool.diffTeacher
    ) {
      return `ต้นทางเกินเกณฑ์ครู ${formatSigned(fromSchool.diffTeacher)} การโอน ${effectiveQty} อัตราจะทำให้ต้นทางต่ำกว่าเกณฑ์ครู (${formatSigned(fromSchool.diffTeacher - effectiveQty)})`;
    }
    if (
      (positionType === 'actual_director' ||
        positionType === 'actual_deputy' ||
        positionType === 'vacant_director' ||
        positionType === 'vacant_deputy') &&
      fromSchool.diffAdmin >= 0 &&
      effectiveQty > fromSchool.diffAdmin
    ) {
      return `ต้นทางเกินเกณฑ์บริหาร ${formatSigned(fromSchool.diffAdmin)} การโอน ${effectiveQty} อัตราจะทำให้ต้นทางต่ำกว่าเกณฑ์บริหาร (${formatSigned(fromSchool.diffAdmin - effectiveQty)})`;
    }
    return '';
  }, [transferScope, fromSchool, positionType, effectiveQty]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isStaffAuthenticated) {
      onRequireStaffAuth?.();
      return;
    }
    if (!canSubmit || submitting) return;

    setSubmitFeedback(null);
    const manualNos = customPosNosInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const manualDirectPays = customDirectPayInput
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const selectedItems = selectedItemIds
      .map((id) => matchingRegisteredPositions.find((p) => p.id === id))
      .filter((p): p is SchoolPositionItem => Boolean(p));

    const combinedPosNos = [
      ...selectedItems.map((p) => p.positionNo.trim()).filter(Boolean),
      ...manualNos,
    ];
    const combinedDirectPayNos = Array.from(
      new Set([
        ...selectedItems.map((p) => (p.directPayNo ?? '').trim()).filter(Boolean),
        ...manualDirectPays,
      ])
    );
    const movedPositionIds = selectedItems.map((p) => p.id);

    setSubmitting(true);
    try {
      let result:
        | { ok: boolean; error?: string; movedCount?: number; toSchoolCode?: string; toSchoolName?: string }
        | void;

      if (transferScope === 'inbound_external' && toSchool) {
        result = await onCreateTransfer({
          transferScope: 'inbound_external',
          externalDistrictName: cleanExternalName,
          fromSchoolCode: EXTERNAL_DISTRICT_CODE,
          fromSchoolName: cleanExternalName,
          toSchoolCode: toSchool.schoolCode,
          toSchoolName: toSchool.schoolName,
          positionType,
          quantity: effectiveQty,
          ...(combinedPosNos.length > 0 ? { positionNumbers: combinedPosNos } : {}),
          ...(combinedDirectPayNos.length > 0 ? { directPayNumbers: combinedDirectPayNos } : {}),
          note: note.trim(),
        });
        if (result && result.ok === false) {
          setSubmitFeedback({
            type: 'error',
            text: result.error || 'บันทึกรายการรับโอนไม่สำเร็จ',
          });
          return;
        }
        if (autoRegisterInbound && combinedPosNos.length > 0 && onRegisterInboundPositions) {
          onRegisterInboundPositions({
            schoolCode: toSchool.schoolCode,
            schoolName: toSchool.schoolName,
            positionType,
            positionNumbers: combinedPosNos,
            directPayNumbers: combinedDirectPayNos,
            externalDistrictName: cleanExternalName,
          });
        }
        setSubmitFeedback({
          type: 'success',
          text: `รับโอนสำเร็จ: เพิ่ม ${TRANSFER_POSITION_LABELS[positionType]} ${formatNumber(effectiveQty)} อัตรา เข้า ${toSchool.schoolName} แล้ว`,
          destSchoolCode: toSchool.schoolCode,
          destSchoolName: toSchool.schoolName,
        });
      } else if (transferScope === 'outbound_external' && fromSchool) {
        result = await onCreateTransfer({
          transferScope: 'outbound_external',
          externalDistrictName: cleanExternalName,
          fromSchoolCode: fromSchool.schoolCode,
          fromSchoolName: fromSchool.schoolName,
          toSchoolCode: EXTERNAL_DISTRICT_CODE,
          toSchoolName: cleanExternalName,
          positionType,
          quantity: effectiveQty,
          ...(combinedPosNos.length > 0 ? { positionNumbers: combinedPosNos } : {}),
          ...(combinedDirectPayNos.length > 0 ? { directPayNumbers: combinedDirectPayNos } : {}),
          ...(movedPositionIds.length > 0 ? { movedPositionIds } : {}),
          note: note.trim(),
        });
        if (result && result.ok === false) {
          setSubmitFeedback({
            type: 'error',
            text: result.error || 'บันทึกรายการโอนออกนอกเขตไม่สำเร็จ',
          });
          return;
        }
        setSubmitFeedback({
          type: 'success',
          text: `โอนออกนอกเขตสำเร็จ: ${TRANSFER_POSITION_LABELS[positionType]} ${formatNumber(effectiveQty)} อัตรา จาก ${fromSchool.schoolName} → ${cleanExternalName}`,
        });
      } else if (fromSchool && toSchool) {
        result = await onCreateTransfer({
          transferScope: 'internal',
          fromSchoolCode: fromSchool.schoolCode,
          fromSchoolName: fromSchool.schoolName,
          toSchoolCode: toSchool.schoolCode,
          toSchoolName: toSchool.schoolName,
          positionType,
          quantity: effectiveQty,
          ...(combinedPosNos.length > 0 ? { positionNumbers: combinedPosNos } : {}),
          ...(combinedDirectPayNos.length > 0 ? { directPayNumbers: combinedDirectPayNos } : {}),
          ...(movedPositionIds.length > 0 ? { movedPositionIds } : {}),
          note: note.trim(),
        });
        if (result && result.ok === false) {
          setSubmitFeedback({
            type: 'error',
            text: result.error || 'บันทึกรายการตัดโอนไม่สำเร็จ',
          });
          return;
        }
        const movedInfo =
          result && typeof result.movedCount === 'number' && result.movedCount > 0
            ? ` (ย้ายตำแหน่งเลขที่ ${result.movedCount} รายการไปที่โรงเรียนปลายทางแล้ว)`
            : '';
        setSubmitFeedback({
          type: 'success',
          text: `ตัดโอนสำเร็จ: ${TRANSFER_POSITION_LABELS[positionType]} ${formatNumber(effectiveQty)} อัตรา จาก ${fromSchool.schoolName} → ${toSchool.schoolName}${movedInfo}`,
          destSchoolCode: toSchool.schoolCode,
          destSchoolName: toSchool.schoolName,
        });
      }

      setNote('');
      setSelectedItemIds([]);
      setCustomPosNosInput('');
      setCustomDirectPayInput('');
      setQuantity(1);
      if (pendingEdit) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!isOpen) return null;

  const positionOptionsList = onlyVacantMode ? VACANT_POSITION_TYPES : POSITION_TYPES_ORDER;
  const parsedManualNosCount = customPosNosInput
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-3 sm:p-5 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="ตัดโอนย้ายตำแหน่งภายในเขตและข้ามเขต"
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
              <ArrowRightLeft className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-semibold text-[#111827]">
                ตัดโอนย้ายตำแหน่ง (ภายในเขตและข้ามเขตพื้นที่)
              </h2>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B7280]">
              งวด {periodLabel} · รองรับทั้งตัดโอนภายใน สพป.มส.1 และรับโอน/โอนไปเขตพื้นที่อื่น พร้อมเชื่อมโยงทะเบียนตำแหน่งเลขที่
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตัดโอนตำแหน่ง"
            className="rounded-md p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pending table edit context banner */}
        {pendingEdit && (
          <div className="flex flex-col gap-2.5 border-b border-[#F59E0B] bg-[#FFFBEB] px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="text-xs sm:text-sm text-[#78350F]">
              <div className="font-semibold">
                กำลังปรับตัวเลขในตาราง: {pendingEdit.schoolName} · {pendingEdit.fieldLabel}{' '}
                <span className="font-mono-num">
                  {formatNumber(pendingEdit.prevValue)} → {formatNumber(pendingEdit.nextValue)}
                </span>{' '}
                <span className="rounded bg-[#FDE68A] px-1.5 py-0.5 font-mono-num text-xs font-bold text-[#78350F]">
                  {pendingEdit.delta > 0 ? `+${pendingEdit.delta}` : pendingEdit.delta} อัตรา
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[#92400E]">
                {pendingEdit.delta > 0
                  ? 'เลือกโรงเรียนต้นทาง (หรือรับโอนจากนอกเขต) และเลขที่ตำแหน่งที่ได้รับมา เพื่อเชื่อมข้อมูลอัตโนมัติโดยไม่นับเลขซ้ำ'
                  : 'เลือกโรงเรียนปลายทาง (หรือตัดโอนไปนอกเขต) และเลขที่ตำแหน่งที่ตัดโอนออก เพื่อเชื่อมข้อมูลอัตโนมัติโดยไม่นับเลขซ้ำ'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onFallbackSimOnly && (
                <button
                  type="button"
                  onClick={onFallbackSimOnly}
                  className="rounded-md border border-[#D97706] bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap"
                >
                  ปรับเฉพาะตัวเลขจำลอง (ไม่ผูกตัดโอน)
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap"
              >
                ยกเลิก (คงค่าเดิม)
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Transfer Form */}
            <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
              {/* Transfer Scope Switch */}
              <div className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                <div className="text-xs font-semibold text-[#111827]">รูปแบบการตัดโอนตำแหน่ง:</div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => handleChangeScope('internal')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      transferScope === 'internal'
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>ภายในเขตเดียวกัน</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeScope('inbound_external')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      transferScope === 'inbound_external'
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>รับโอนจากเขตอื่น</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeScope('outbound_external')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors ${
                      transferScope === 'outbound_external'
                        ? 'border-[#B45309] bg-[#B45309] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>โอนไปเขตอื่น</span>
                  </button>
                </div>
              </div>

              {/* Filter Mode Switch: Vacant Only (Default) vs All Positions */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DBEAFE] bg-[#EFF6FF]/60 px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[#1E3A8A]">
                  ตัวกรองตำแหน่ง:
                </span>
                <div className="inline-flex gap-1 rounded-md border border-[#93C5FD] bg-[#EEF2F6] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => handleToggleOnlyVacantMode(true)}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      onlyVacantMode
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'bg-white text-[#1F2937] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    เฉพาะตำแหน่งว่าง
                    {transferScope !== 'inbound_external'
                      ? ` (${formatNumber(vacantSchoolsCount)} ร.ร.)`
                      : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleOnlyVacantMode(false)}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                      !onlyVacantMode
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'bg-white text-[#1F2937] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    ทุกตำแหน่ง (ว่าง + ครอง)
                  </button>
                </div>
              </div>

              {/* 1. Source (School in district OR External District) */}
              {transferScope === 'inbound_external' ? (
                <div className="space-y-2.5 rounded-md border border-[#A7F3D0] bg-[#ECFDF5]/50 p-4">
                  <label
                    htmlFor="external-from-input"
                    className="flex items-center gap-1.5 text-sm font-semibold text-[#065F46]"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                    <span>1. ต้นทางจากเขตพื้นที่ / หน่วยงานอื่น</span>
                  </label>
                  <input
                    id="external-from-input"
                    type="text"
                    maxLength={140}
                    value={externalDistrictName}
                    onChange={(e) => setExternalDistrictName(e.target.value)}
                    placeholder="ระบุชื่อ สพท. หรือโรงเรียนต้นทางนอกเขต (เช่น สพป.แม่ฮ่องสอน เขต 2 / ร.ร....)"
                    className="h-10 w-full rounded-md border border-[#6EE7B7] bg-white px-3 text-sm text-[#111827] focus:border-[#0F766E] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#047857]">เลือกด่วน:</span>
                    {QUICK_EXTERNAL_DISTRICTS.map((preset) => (
                      <button
                        key={`in-ext-${preset}`}
                        type="button"
                        onClick={() => setExternalDistrictName(preset)}
                        className="rounded border border-[#A7F3D0] bg-white px-2 py-0.5 text-[11px] text-[#065F46] hover:bg-[#D1FAE5]/40"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-semibold text-[#111827]">
                      1. โรงเรียนต้นทาง (ผู้ตัดโอนออก)
                    </label>
                    <div className="relative w-full sm:w-52">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={fromSearch}
                        onChange={(e) => handleFromSearchChange(e.target.value)}
                        placeholder="ค้นหาต้นทาง (พิมพ์ชื่อ/รหัส/อำเภอ)..."
                        className="h-8 w-full rounded border border-[#D1D5DB] bg-white pl-8 pr-2 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <select
                    aria-label="เลือกโรงเรียนต้นทาง"
                    value={fromCode}
                    onChange={(e) => handleChangeSource(e.target.value)}
                    className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {surplusSources.length === 0 && otherSources.length === 0 ? (
                      <option value="">
                        {onlyVacantMode
                          ? 'ไม่พบโรงเรียนที่มีตำแหน่งว่าง จ.18 — กด "ทุกตำแหน่ง" ด้านบนเพื่อดูตำแหน่งมีผู้ครอง'
                          : 'ไม่พบโรงเรียนที่ตรงกับคำค้นหา'}
                      </option>
                    ) : null}
                    {surplusSources.length > 0 && (
                      <optgroup
                        label={
                          onlyVacantMode
                            ? `โรงเรียนเกินเกณฑ์ที่มีตำแหน่งว่าง (${surplusSources.length} แห่ง)`
                            : `โรงเรียนที่เกินเกณฑ์ (${surplusSources.length} แห่ง)`
                        }
                      >
                        {surplusSources.map((s) => (
                          <option key={s.schoolCode} value={s.schoolCode}>
                            {s.seqNo}. {s.schoolName} · ครู {formatSigned(s.diffTeacher)} (ว่าง{' '}
                            {s.vacantTeacher} / ครอง {s.actualTeacher}) · บริหาร{' '}
                            {formatSigned(s.diffAdmin)} (ว่าง {s.vacantAdmin}) · อ.{s.district}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherSources.length > 0 && (
                      <optgroup
                        label={
                          onlyVacantMode
                            ? `โรงเรียนอื่นที่มีตำแหน่งว่าง (${otherSources.length} แห่ง)`
                            : `โรงเรียนอื่น ๆ (${otherSources.length} แห่ง)`
                        }
                      >
                        {otherSources.map((s) => (
                          <option key={s.schoolCode} value={s.schoolCode}>
                            {s.seqNo}. {s.schoolName} · ครู {formatSigned(s.diffTeacher)} (ว่าง{' '}
                            {s.vacantTeacher} / ครอง {s.actualTeacher}) · บริหารว่าง {s.vacantAdmin}{' '}
                            · อ.{s.district}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>

                  {fromSchool && (
                    <p className="text-xs text-[#4B5563] tabular-nums">
                      สถานะปัจจุบัน: ขาด/เกินครู{' '}
                      <span
                        className={
                          fromSchool.diffTeacher > 0
                            ? 'font-semibold text-[#0F766E]'
                            : fromSchool.diffTeacher < 0
                              ? 'font-semibold text-[#B91C1C]'
                              : 'font-semibold text-[#374151]'
                        }
                      >
                        {formatSigned(fromSchool.diffTeacher)}
                      </span>{' '}
                      (ครอง {formatNumber(fromSchool.actualTeacher)} · ว่าง{' '}
                      {formatNumber(fromSchool.vacantTeacher)}) · บริหาร{' '}
                      <span className="font-semibold">
                        {formatSigned(fromSchool.diffAdmin)}
                      </span>{' '}
                      (ว่าง ผอ.{fromSchool.vacantDirector}/รอง.{fromSchool.vacantDeputy}) · พรก.{' '}
                      {formatNumber(fromSchool.royalDecreeTeacher)} · อัตราจ้าง{' '}
                      {formatNumber(fromSchool.contractTeacher)}
                    </p>
                  )}
                </div>
              )}

              {/* 2. Position Type & Quantity */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <label className="block text-sm font-semibold text-[#111827]">
                    2. ประเภทตำแหน่งที่ต้องการ{transferScope === 'inbound_external' ? 'รับโอน' : 'ตัดโอน'}
                  </label>
                  <select
                    aria-label="เลือกประเภทตำแหน่งที่ต้องการตัดโอน"
                    value={positionType}
                    onChange={(e) =>
                      handleChangePositionType(e.target.value as TransferPositionType)
                    }
                    className="mt-1.5 h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {positionOptionsList.map((pos) => {
                      if (transferScope === 'inbound_external') {
                        return (
                          <option key={pos} value={pos}>
                            {TRANSFER_POSITION_LABELS[pos]}
                          </option>
                        );
                      }
                      const avail = getAvailableForPosition(fromSchool, pos);
                      return (
                        <option key={pos} value={pos} disabled={avail <= 0}>
                          {TRANSFER_POSITION_LABELS[pos]} (คงเหลือ {formatNumber(avail)} อัตรา)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-sm font-semibold text-[#111827]">
                    จำนวน (อัตรา)
                  </label>
                  <div className="mt-1.5 flex h-10 items-center overflow-hidden rounded-md border border-[#D1D5DB] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={effectiveQty <= 1}
                      aria-label="ลดจำนวน"
                      className="flex h-full w-10 items-center justify-center border-r border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, maxAvailable)}
                      value={effectiveQty}
                      onChange={(e) => {
                        const parsed = Number.parseInt(e.target.value || '1', 10);
                        setQuantity(
                          Number.isFinite(parsed)
                            ? Math.max(1, Math.min(Math.max(1, maxAvailable), parsed))
                            : 1
                        );
                      }}
                      aria-label="จำนวนอัตราที่ตัดโอน"
                      className="h-full w-full text-center font-mono-num text-sm font-semibold text-[#111827] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, maxAvailable), q + 1))
                      }
                      disabled={effectiveQty >= maxAvailable}
                      aria-label="เพิ่มจำนวน"
                      className="flex h-full w-10 items-center justify-center border-l border-[#E5E7EB] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {exceedsSurplusWarning && (
                <p className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                  {exceedsSurplusWarning}
                </p>
              )}

              {/* 2.1 Position Number Selection (Linked with ตำแหน่งเลขที่ Registry) */}
              <div className="space-y-2 rounded-md border border-[#E5E7EB] bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#111827]">
                    {transferScope === 'inbound_external'
                      ? 'ระบุตำแหน่งเลขที่ / เลขที่จ่ายตรงที่รับโอนเข้า (ไม่บังคับ)'
                      : 'ระบุตำแหน่งเลขที่ที่จะตัดโอน (เชื่อมกับทะเบียนตำแหน่งเลขที่)'}
                    {selectedItemIds.length > 0 && (
                      <span className="ml-1.5 text-[#1E3A8A]">
                        · เลือกแล้ว {formatNumber(selectedItemIds.length)}/{formatNumber(effectiveQty)} อัตรา
                      </span>
                    )}
                  </span>
                  {onOpenPositionRegistry && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPositionRegistry();
                      }}
                      className="text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                    >
                      จัดการทะเบียนตำแหน่งเลขที่ →
                    </button>
                  )}
                </div>

                {transferScope !== 'inbound_external' ? (
                  matchingRegisteredPositions.length > 0 ? (
                    <div className="space-y-1.5">
                      {matchingRegisteredPositions.length > 5 && (
                        <input
                          type="search"
                          value={posFilterQuery}
                          onChange={(e) => setPosFilterQuery(e.target.value)}
                          placeholder="กรองด้วยตำแหน่งเลขที่ จ.18, เลขที่จ่ายตรง 7 หลัก, อันดับ คศ...."
                          className="h-8 w-full rounded border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 text-xs text-[#111827] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                        />
                      )}
                      <div className="max-h-36 overflow-y-auto rounded border border-[#E5E7EB] divide-y divide-[#F3F4F6]">
                        {filteredRegisteredPositions.map((pos) => {
                          const existingTx = findOutgoingTransferForItem(outgoingLookup, pos);
                          const alreadyUsed = Boolean(existingTx);
                          const checked = selectedItemIds.includes(pos.id);
                          const disabled =
                            alreadyUsed ||
                            (!checked && maxAvailable > 0 && selectedItemIds.length >= maxAvailable);
                          return (
                            <label
                              key={pos.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs ${
                                alreadyUsed
                                  ? 'bg-[#F9FAFB] text-[#9CA3AF] cursor-not-allowed'
                                  : checked
                                    ? 'bg-[#EFF6FF] text-[#1E3A8A] cursor-pointer'
                                    : 'hover:bg-[#F9FAFB] cursor-pointer text-[#374151]'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={disabled}
                                  onChange={() => toggleRegisteredPositionItem(pos.id)}
                                  className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                                />
                                <span className="font-mono-num font-semibold shrink-0">
                                  {pos.positionNo}
                                </span>
                                {pos.directPayNo && (
                                  <span className="font-mono-num text-[11px] text-[#4B5563] shrink-0">
                                    (จ่ายตรง {pos.directPayNo})
                                  </span>
                                )}
                                <span className="truncate text-[#6B7280]">
                                  {pos.positionTitle}
                                  {pos.academicRank ? ` · ${pos.academicRank}` : ''}
                                  {pos.majorSubject ? ` · ${pos.majorSubject}` : ''}
                                </span>
                              </span>
                              {existingTx && (
                                <span className="shrink-0 text-[11px] font-medium text-[#B45309]">
                                  ตัดโอนแล้ว → {existingTx.toSchoolName}
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                      {availableRegisteredCount > 0 &&
                        selectedItemIds.length !== effectiveQty && (
                          <p className="text-[11px] text-[#B45309]">
                            แนะนำ: เลือกตำแหน่งเลขที่ด้านบนให้ตรงกับจำนวน {formatNumber(effectiveQty)} อัตรา (เลือกแล้ว {formatNumber(selectedItemIds.length)} เลขที่) เพื่อให้อ้างอิงตรงกันทั้งสองหน้า
                          </p>
                        )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6B7280]">
                      โรงเรียนต้นทางยังไม่ได้บันทึกตำแหน่งเลขที่หมวด &ldquo;{TRANSFER_POSITION_LABELS[positionType]}&rdquo; (สามารถพิมพ์ตำแหน่งเลขที่ด้านล่าง หรือไปเพิ่มในหน้าตำแหน่งเลขที่ได้)
                    </p>
                  )
                ) : (
                  <p className="text-[11px] text-[#047857]">
                    หากทราบตำแหน่งเลขที่ที่ได้รับโอนมาจากเขตอื่น สามารถกรอกด้านล่างเพื่อให้ระบบแสดงผลและเพิ่มเข้าทะเบียนตำแหน่งเลขที่ของโรงเรียนปลายทางอัตโนมัติ
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={customPosNosInput}
                    onChange={(e) => setCustomPosNosInput(e.target.value)}
                    placeholder={
                      transferScope === 'inbound_external'
                        ? 'ตำแหน่งเลขที่ จ.18 (คั่นด้วย , เช่น 51204)'
                        : 'หรือพิมพ์ตำแหน่งเลขที่เพิ่มเติม (คั่นด้วย ,)'
                    }
                    className="h-8 w-full rounded border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 font-mono-num text-xs text-[#111827] placeholder:font-sans focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                  {transferScope === 'inbound_external' && (
                    <input
                      type="text"
                      value={customDirectPayInput}
                      onChange={(e) => setCustomDirectPayInput(e.target.value)}
                      placeholder="เลขที่จ่ายตรง 7 หลัก (ถ้ามี, คั่นด้วย ,)"
                      className="h-8 w-full rounded border border-[#D1D5DB] bg-[#F9FAFB] px-2.5 font-mono-num text-xs text-[#111827] placeholder:font-sans focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                    />
                  )}
                </div>

                {transferScope === 'inbound_external' &&
                  onRegisterInboundPositions &&
                  parsedManualNosCount > 0 && (
                    <label className="flex items-center gap-2 pt-1 text-xs text-[#065F46] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoRegisterInbound}
                        onChange={(e) => setAutoRegisterInbound(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-[#6EE7B7] text-[#0F766E]"
                      />
                      <span>
                        เพิ่มตำแหน่งเลขที่นี้ ({parsedManualNosCount} เลขที่) เข้าหน้าทะเบียน &ldquo;ตำแหน่งเลขที่&rdquo; ของโรงเรียนปลายทางอัตโนมัติ
                      </span>
                    </label>
                  )}
              </div>

              {/* 3. Destination (School in district OR External District) */}
              {transferScope === 'outbound_external' ? (
                <div className="space-y-2.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB]/60 p-4">
                  <label
                    htmlFor="external-to-input"
                    className="flex items-center gap-1.5 text-sm font-semibold text-[#92400E]"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                    <span>3. ปลายทางนอกเขตพื้นที่ (เขตพื้นที่ / หน่วยงานผู้รับโอน)</span>
                  </label>
                  <input
                    id="external-to-input"
                    type="text"
                    maxLength={140}
                    value={externalDistrictName}
                    onChange={(e) => setExternalDistrictName(e.target.value)}
                    placeholder="ระบุชื่อ สพท. หรือโรงเรียนปลายทางนอกเขต (เช่น สพป.เชียงใหม่ เขต 1)"
                    className="h-10 w-full rounded-md border border-[#FCD34D] bg-white px-3 text-sm text-[#111827] focus:border-[#B45309] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#B45309]">เลือกด่วน:</span>
                    {QUICK_EXTERNAL_DISTRICTS.map((preset) => (
                      <button
                        key={`out-ext-${preset}`}
                        type="button"
                        onClick={() => setExternalDistrictName(preset)}
                        className="rounded border border-[#FDE68A] bg-white px-2 py-0.5 text-[11px] text-[#92400E] hover:bg-[#FEF3C7]/60"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-sm font-semibold text-[#111827]">
                      3. โรงเรียนปลายทางในเขต (ผู้รับโอนเข้า)
                    </label>
                    <div className="relative w-full sm:w-52">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={toSearch}
                        onChange={(e) => handleToSearchChange(e.target.value)}
                        placeholder="ค้นหาปลายทาง (พิมพ์ชื่อ/รหัส/อำเภอ)..."
                        className="h-8 w-full rounded border border-[#D1D5DB] bg-white pl-8 pr-2 text-xs text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <select
                    aria-label="เลือกโรงเรียนปลายทาง"
                    value={toCode}
                    onChange={(e) => setToCode(e.target.value)}
                    className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
                  >
                    {deficitDestinations.length === 0 && otherDestinations.length === 0 && (
                      <option value="">ไม่พบโรงเรียนปลายทางที่ตรงกับคำค้นหา</option>
                    )}
                    {deficitDestinations.length > 0 && (
                      <optgroup
                        label={`โรงเรียนที่ต่ำกว่าเกณฑ์ / ขาดแคลน (${deficitDestinations.length} แห่ง)`}
                      >
                        {deficitDestinations.map((s) => (
                          <option key={s.schoolCode} value={s.schoolCode}>
                            {s.seqNo}. {s.schoolName} · ครู {formatSigned(s.diffTeacher)} · บริหาร{' '}
                            {formatSigned(s.diffAdmin)} · สภาพจริง {formatSigned(s.realityTotal)} · อ.
                            {s.district}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherDestinations.length > 0 && (
                      <optgroup label={`โรงเรียนอื่น ๆ (${otherDestinations.length} แห่ง)`}>
                        {otherDestinations.map((s) => (
                          <option key={s.schoolCode} value={s.schoolCode}>
                            {s.seqNo}. {s.schoolName} · ครู {formatSigned(s.diffTeacher)} · สภาพจริง{' '}
                            {formatSigned(s.realityTotal)} · อ.{s.district}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>

                  {toSchool && (
                    <p className="text-xs text-[#4B5563] tabular-nums">
                      สถานะปัจจุบัน: ขาด/เกินครู{' '}
                      <span
                        className={
                          toSchool.diffTeacher < 0
                            ? 'font-semibold text-[#B91C1C]'
                            : toSchool.diffTeacher > 0
                              ? 'font-semibold text-[#0F766E]'
                              : 'font-semibold text-[#374151]'
                        }
                      >
                        {formatSigned(toSchool.diffTeacher)}
                      </span>{' '}
                      (ครอง {formatNumber(toSchool.actualTeacher)} · ว่าง{' '}
                      {formatNumber(toSchool.vacantTeacher)}) · บริหาร{' '}
                      <span className="font-semibold">{formatSigned(toSchool.diffAdmin)}</span> · นักเรียน{' '}
                      {formatNumber(toSchool.studentsCount)} คน · {formatNumber(toSchool.classroomsCount)}{' '}
                      ห้อง
                    </p>
                  )}
                </div>
              )}

              {/* Impact Preview */}
              {preview && (
                <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 px-4 py-3 text-xs">
                  <p className="font-semibold text-[#1E3A8A]">
                    ผลลัพธ์หลัง{transferScope === 'inbound_external' ? 'รับโอน' : 'ตัดโอน'}{' '}
                    {TRANSFER_POSITION_LABELS[positionType]} จำนวน {formatNumber(effectiveQty)} อัตรา (
                    {preview.metricLabel})
                  </p>
                  <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2 tabular-nums">
                    <div className="text-[#374151]">
                      ต้นทาง{' '}
                      <span className="font-medium">
                        {fromSchool ? fromSchool.schoolName : cleanExternalName}
                      </span>
                      :{' '}
                      {preview.fromBefore !== null && preview.fromAfter !== null ? (
                        <span className="font-mono-num font-semibold">
                          {formatSigned(preview.fromBefore)} → {formatSigned(preview.fromAfter)}
                        </span>
                      ) : (
                        <span className="text-[#047857] font-medium">(จากนอกเขตพื้นที่)</span>
                      )}
                    </div>
                    <div className="text-[#374151]">
                      ปลายทาง{' '}
                      <span className="font-medium">
                        {toSchool ? toSchool.schoolName : cleanExternalName}
                      </span>
                      :{' '}
                      {preview.toBefore !== null && preview.toAfter !== null ? (
                        <span className="font-mono-num font-semibold text-[#0F766E]">
                          {formatSigned(preview.toBefore)} → {formatSigned(preview.toAfter)}
                        </span>
                      ) : (
                        <span className="text-[#B45309] font-medium">(ไปนอกเขตพื้นที่)</span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Note / Remark */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="transfer-note-input"
                    className="text-sm font-semibold text-[#111827]"
                  >
                    4. บันทึกหมายเหตุ / เหตุผลการตัดโอน
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_NOTE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setNote(tpl)}
                        className="rounded border border-[#D1D5DB] bg-white px-2 py-0.5 text-[11px] text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]"
                      >
                        + {tpl}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  id="transfer-note-input"
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="ระบุเหตุผล มติที่ประชุม หรือหมายเหตุประกอบการตัดโอน (จะแสดงในคอลัมน์หมายเหตุของตารางและ Excel)..."
                  className="mt-1.5 w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              {submitFeedback && (
                <div
                  role="status"
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
                    submitFeedback.type === 'success'
                      ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  <span>{submitFeedback.text}</span>
                  {submitFeedback.type === 'success' &&
                    submitFeedback.destSchoolCode &&
                    onViewDestinationSchool && (
                      <button
                        type="button"
                        onClick={() => {
                          onViewDestinationSchool(submitFeedback.destSchoolCode!);
                          onClose();
                        }}
                        className="shrink-0 rounded border border-[#16A34A] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#DCFCE7]"
                      >
                        ไปดูที่{submitFeedback.destSchoolName || 'โรงเรียนปลายทาง'} →
                      </button>
                    )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-md border border-[#D1D5DB] bg-white px-4 text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]"
                >
                  ปิดหน้าต่าง
                </button>
                {isStaffAuthenticated ? (
                  <button
                    type="submit"
                    disabled={!canSubmit || submitting}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'กำลังบันทึก...'
                        : transferScope === 'inbound_external'
                          ? 'ยืนยันรับโอนจากเขตอื่น'
                          : transferScope === 'outbound_external'
                            ? 'ยืนยันโอนไปเขตอื่น'
                            : 'ยืนยันตัดโอนย้ายตำแหน่ง'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequireStaffAuth?.()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E3A8A] px-5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF]"
                  >
                    <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                    <span>เข้าสู่โหมดเจ้าหน้าที่เพื่อตัดโอน</span>
                  </button>
                )}
              </div>
            </form>

            {/* Right: Saved Transfers List */}
            <div className="flex flex-col border-t border-[#E5E7EB] pt-5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                <div>
                  <h3 className="text-sm font-semibold text-[#111827]">
                    รายการตัดโอนที่บันทึกไว้ ({formatNumber(transfers.length)} รายการ)
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    สามารถแก้ไขหมายเหตุหรือยกเลิกคืนตำแหน่งได้ตลอดเวลา
                  </p>
                </div>
                {isStaffAuthenticated && transfers.length > 0 && (
                  confirmClearAll ? (
                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllTransfers();
                          setConfirmClearAll(false);
                        }}
                        className="font-semibold text-[#B91C1C] hover:underline"
                      >
                        ยืนยันล้างทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearAll(false)}
                        className="text-[#6B7280] hover:text-[#111827]"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearAll(true)}
                      className="inline-flex items-center gap-1 rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>ล้างทั้งหมด</span>
                    </button>
                  )
                )}
              </div>

              {transfers.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <p className="text-sm font-medium text-[#374151]">
                    ยังไม่มีรายการตัดโอนตำแหน่งในงวดนี้
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#6B7280]">
                    เลือกตัดโอนภายในเขต รับโอนจากเขตอื่น หรือโอนไปเขตอื่นด้านซ้าย เพื่อจำลองและบันทึกมติ
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E5E7EB] overflow-y-auto max-h-[56vh]">
                  {[...transfers].reverse().map((t) => {
                    const isEditingNote = editingNoteId === t.id;
                    const scope = resolveTransferScope(t);
                    return (
                      <li key={t.id} className="py-3.5 text-xs space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            {scope === 'inbound_external' && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#065F46]">
                                <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
                                รับโอนจากเขตอื่น
                              </span>
                            )}
                            {scope === 'outbound_external' && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                                โอนไปเขตอื่น
                              </span>
                            )}
                            <div className="font-semibold text-[#111827] leading-snug">
                              <span>{t.fromSchoolName}</span>
                              <span className="mx-1.5 text-[#1E3A8A]">→</span>
                              <span className="text-[#0F766E]">{t.toSchoolName}</span>
                            </div>
                          </div>
                          {isStaffAuthenticated && (
                            <button
                              type="button"
                              onClick={() => onDeleteTransfer(t.id)}
                              title="ยกเลิกการตัดโอนและคืนตำแหน่งกลับต้นทาง"
                              aria-label={`ยกเลิกการตัดโอนจาก ${t.fromSchoolName} ไป ${t.toSchoolName}`}
                              className="shrink-0 rounded p-1 text-[#9CA3AF] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 text-[#4B5563] tabular-nums">
                          <span className="font-medium text-[#1E3A8A]">
                            {TRANSFER_POSITION_LABELS[t.positionType]} จำนวน {formatNumber(t.quantity)}{' '}
                            อัตรา
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#6B7280]">{formatShortThaiDate(t.createdAt)}</span>
                        </div>
                        {t.positionNumbers && t.positionNumbers.length > 0 && (
                          <div className="font-mono-num text-[11px] text-[#374151]">
                            <span className="font-sans font-medium text-[#4B5563]">ตำแหน่งเลขที่:</span>{' '}
                            {t.positionNumbers.join(', ')}
                            {t.directPayNumbers && t.directPayNumbers.length > 0 && (
                              <span className="text-[#6B7280]">
                                {' '}(จ่ายตรง {t.directPayNumbers.join(', ')})
                              </span>
                            )}
                          </div>
                        )}

                        {isEditingNote ? (
                          <div className="flex items-center gap-1.5 pt-1">
                            <input
                              type="text"
                              autoFocus
                              maxLength={500}
                              value={editingNoteDraft}
                              onChange={(e) => setEditingNoteDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onUpdateTransferNote(t.id, editingNoteDraft.trim());
                                  setEditingNoteId(null);
                                } else if (e.key === 'Escape') {
                                  setEditingNoteId(null);
                                }
                              }}
                              placeholder="พิมพ์หมายเหตุ..."
                              className="h-8 flex-1 rounded border border-[#1E3A8A] px-2 text-xs text-[#111827] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateTransferNote(t.id, editingNoteDraft.trim());
                                setEditingNoteId(null);
                              }}
                              aria-label="บันทึกหมายเหตุ"
                              className="inline-flex h-8 w-8 items-center justify-center rounded bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2 text-[#4B5563]">
                            <p className="leading-relaxed">
                              <span className="font-medium text-[#374151]">หมายเหตุ:</span>{' '}
                              {t.note ? (
                                t.note
                              ) : (
                                <span className="italic text-[#9CA3AF]">ไม่ได้ระบุ</span>
                              )}
                            </p>
                            {isStaffAuthenticated && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteId(t.id);
                                  setEditingNoteDraft(t.note);
                                }}
                                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#1E3A8A] hover:underline"
                              >
                                <Edit3 className="h-3 w-3" aria-hidden="true" />
                                <span>แก้ไข</span>
                              </button>
                            )}
                          </div>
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
