import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Printer,
  RotateCcw,
  School,
  SlidersHorizontal,
} from 'lucide-react';
import type { SchoolStaffingRecord, SchoolStudentBreakdown } from '../types/staffing';
import { formatNumber, formatSigned } from '../utils/formatters';
import {
  buildTransferAdjustmentsMap,
  getDefaultSupportCriteria,
  getW23SizeBracketLabel,
  type PositionTransfer,
} from '../utils/overallStaffingModel';
import {
  ALL_GRADES,
  computeWorkloadTotals,
  createEmptyGradeCounts,
  formatSchoolFullName,
  LOWER_SECONDARY_GRADES,
  PRE_PRIMARY_GRADES,
  PRIMARY_GRADES,
  UPPER_SECONDARY_GRADES,
  type GradeCountsMap,
  type GradeKey,
} from '../utils/workloadFormTypes';

interface StaffingCalculatorViewProps {
  records: SchoolStaffingRecord[];
  studentBreakdowns?: SchoolStudentBreakdown[] | null;
  transfers: PositionTransfer[];
  preferredSchoolCode?: string | null;
  periodLabel: string;
}

type StudentSourceMode = 'schoolmis' | 'j18_total' | 'custom_grades';
type RoomFormulaMode = 'standard_w23' | 'small_special' | 'j18_rooms' | 'custom_rooms';
type TeacherFormulaMode =
  | 'j18_criteria'
  | 'w23_ratio_20'
  | 'w23_ratio_25'
  | 'one_per_room'
  | 'custom_ratio';
type AdminCriteriaMode = 'auto_w23' | 'j18_admin' | 'none';

function computeRoomsByCustomRule(
  studentsInput: number,
  basePerRoom: number,
  remainderThreshold: number
): number {
  const students = Math.max(0, Math.round(studentsInput || 0));
  if (students <= 0) return 0;
  if (students < basePerRoom + remainderThreshold) return 1;
  return Math.floor((students + (basePerRoom - remainderThreshold)) / basePerRoom);
}

function buildGradesFromBreakdown(bd?: SchoolStudentBreakdown): GradeCountsMap {
  const map = createEmptyGradeCounts();
  if (!bd) return map;
  const keys: GradeKey[] = [
    'k0', 'k1', 'k2', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6',
    'm1', 'm2', 'm3', 'm4', 'm5', 'm6',
  ];
  for (const k of keys) {
    const stuKey = `${k}_students` as keyof SchoolStudentBreakdown;
    const roomKey = `${k}_rooms` as keyof SchoolStudentBreakdown;
    map[k] = {
      students: Math.max(0, Math.round(Number(bd[stuKey]) || 0)),
      rooms: Math.max(0, Math.round(Number(bd[roomKey]) || 0)),
    };
  }
  return map;
}

function getAutoW23DeputyCriteria(students: number): number {
  if (students >= 1500) return 4;
  if (students >= 1080) return 3;
  if (students >= 720) return 2;
  if (students >= 360) return 1;
  return 0;
}

export function StaffingCalculatorView({
  records,
  studentBreakdowns,
  transfers,
  preferredSchoolCode = null,
  periodLabel,
}: StaffingCalculatorViewProps) {
  const [selectedSchoolCode, setSelectedSchoolCode] = useState<string>(() => {
    if (preferredSchoolCode && records.some((r) => r.school_code === preferredSchoolCode)) {
      return preferredSchoolCode;
    }
    return records[0]?.school_code ?? '__sandbox__';
  });
  const [schoolSearch, setSchoolSearch] = useState('');

  // Step 1 state
  const [studentSourceMode, setStudentSourceMode] = useState<StudentSourceMode>('schoolmis');
  const [grades, setGrades] = useState<GradeCountsMap>(() => createEmptyGradeCounts());
  const [customStudentsTotal, setCustomStudentsTotal] = useState<number>(120);

  // Step 2 state
  const [roomFormulaMode, setRoomFormulaMode] = useState<RoomFormulaMode>('standard_w23');
  const [customRoomsTotal, setCustomRoomsTotal] = useState<number>(8);

  // Step 3 state
  const [teacherFormulaMode, setTeacherFormulaMode] = useState<TeacherFormulaMode>('j18_criteria');
  const [customRatioPerTeacher, setCustomRatioPerTeacher] = useState<number>(20);
  const [roomMultiplierBonus, setRoomMultiplierBonus] = useState<number>(0);
  const [adminCriteriaMode, setAdminCriteriaMode] = useState<AdminCriteriaMode>('j18_admin');
  const [includeSection73, setIncludeSection73] = useState<boolean>(false);

  // Step 4 state (actual staffing inclusion toggles)
  const [includeActualTeachers, setIncludeActualTeachers] = useState(true);
  const [includeVacantJ18, setIncludeVacantJ18] = useState(true);
  const [deductRetireOct1, setDeductRetireOct1] = useState(false);
  const [includeRoyalDecree, setIncludeRoyalDecree] = useState(true);
  const [includeContract, setIncludeContract] = useState(true);
  const [includeSecondment, setIncludeSecondment] = useState(false);
  const [includeTransfers, setIncludeTransfers] = useState(true);
  const [simExtraTeacherDelta, setSimExtraTeacherDelta] = useState<number>(0);

  const breakdownByCode = useMemo(() => {
    const map = new Map<string, SchoolStudentBreakdown>();
    for (const bd of studentBreakdowns ?? []) {
      map.set(bd.school_code, bd);
    }
    return map;
  }, [studentBreakdowns]);

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(transfers),
    [transfers]
  );

  useEffect(() => {
    if (preferredSchoolCode && records.some((r) => r.school_code === preferredSchoolCode)) {
      setSelectedSchoolCode(preferredSchoolCode);
    }
  }, [preferredSchoolCode, records]);

  const selectedSchool = useMemo(
    () => records.find((r) => r.school_code === selectedSchoolCode),
    [records, selectedSchoolCode]
  );

  const selectedBreakdown = useMemo(
    () => (selectedSchool ? breakdownByCode.get(selectedSchool.school_code) : undefined),
    [selectedSchool, breakdownByCode]
  );

  // Sync Step 1 & defaults whenever selected school changes
  useEffect(() => {
    if (!selectedSchool) {
      setStudentSourceMode('custom_grades');
      return;
    }
    const bd = breakdownByCode.get(selectedSchool.school_code);
    if (bd) {
      setGrades(buildGradesFromBreakdown(bd));
      setStudentSourceMode('schoolmis');
    } else {
      setGrades(createEmptyGradeCounts());
      setStudentSourceMode('j18_total');
    }
    setCustomStudentsTotal(selectedSchool.students_count);
    setCustomRoomsTotal(selectedSchool.classrooms_count);
    setSimExtraTeacherDelta(0);
  }, [selectedSchool, breakdownByCode]);

  const filteredSchoolOptions = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) =>
      `${r.school_code} ${r.school_name} ${r.district}`.toLowerCase().includes(q)
    );
  }, [records, schoolSearch]);

  // Step 1 Computed Students
  const step1Result = useMemo(() => {
    const gradeTotals = computeWorkloadTotals(grades);
    if (studentSourceMode === 'j18_total' && selectedSchool) {
      return {
        studentsTotal: selectedSchool.students_count,
        gradeTotals,
        sourceLabel: 'ยอดนักเรียนรวมตาม จ.18',
        hasGradeDetail: false,
      };
    }
    if (studentSourceMode === 'schoolmis' && selectedBreakdown) {
      const bdGrades = buildGradesFromBreakdown(selectedBreakdown);
      const bdTotals = computeWorkloadTotals(bdGrades);
      return {
        studentsTotal: bdTotals.grandTotal.students,
        gradeTotals: bdTotals,
        sourceLabel: `SchoolMIS แยกชั้น (${selectedBreakdown.semester})`,
        hasGradeDetail: true,
      };
    }
    return {
      studentsTotal:
        gradeTotals.grandTotal.students > 0 ? gradeTotals.grandTotal.students : customStudentsTotal,
      gradeTotals,
      sourceLabel:
        gradeTotals.grandTotal.students > 0
          ? 'กรอกจำนวนนักเรียนรายชั้นเอง'
          : 'กำหนดยอดนักเรียนรวมเอง',
      hasGradeDetail: gradeTotals.grandTotal.students > 0,
    };
  }, [studentSourceMode, selectedSchool, selectedBreakdown, grades, customStudentsTotal]);

  // Step 2 Computed Classrooms
  const step2Result = useMemo(() => {
    const activeGrades =
      studentSourceMode === 'schoolmis' && selectedBreakdown
        ? buildGradesFromBreakdown(selectedBreakdown)
        : grades;

    const calcForGroup = (keys: ReadonlyArray<GradeKey>, isSec: boolean) => {
      const base =
        roomFormulaMode === 'small_special' ? (isSec ? 35 : 25) : isSec ? 40 : 30;
      const rem =
        roomFormulaMode === 'small_special' ? (isSec ? 5 : 8) : isSec ? 5 : 10;
      let s = 0;
      let r = 0;
      for (const k of keys) {
        const cnt = activeGrades[k]?.students ?? 0;
        s += cnt;
        r += computeRoomsByCustomRule(cnt, base, rem);
      }
      return { students: s, rooms: r };
    };

    const prePrimary = calcForGroup(
      PRE_PRIMARY_GRADES.map((g) => g.key),
      false
    );
    const primary = calcForGroup(
      PRIMARY_GRADES.map((g) => g.key),
      false
    );
    const lowerSec = calcForGroup(
      LOWER_SECONDARY_GRADES.map((g) => g.key),
      true
    );
    const upperSec = calcForGroup(
      UPPER_SECONDARY_GRADES.map((g) => g.key),
      true
    );

    const computedGradeRooms =
      prePrimary.rooms + primary.rooms + lowerSec.rooms + upperSec.rooms;

    let totalRooms = computedGradeRooms;
    let formulaDesc = 'อนุบาล/ประถม 30 คน/ห้อง (เศษ≥10) · มัธยม 40 คน/ห้อง (เศษ≥5)';

    if (roomFormulaMode === 'small_special') {
      formulaDesc = 'เกณฑ์พื้นที่พิเศษ: อนุบาล/ประถม 25 คน/ห้อง (เศษ≥8) · มัธยม 35 คน/ห้อง (เศษ≥5)';
    } else if (roomFormulaMode === 'j18_rooms') {
      totalRooms = selectedSchool?.classrooms_count ?? customRoomsTotal;
      formulaDesc = 'ใช้จำนวนห้องเรียนรวมตามข้อมูล จ.18';
    } else if (roomFormulaMode === 'custom_rooms') {
      totalRooms = Math.max(0, customRoomsTotal);
      formulaDesc = 'กำหนดจำนวนห้องเรียนรวมเอง';
    } else if (!step1Result.hasGradeDetail) {
      // Fallback estimate from total students when no grade detail exists
      totalRooms = computeRoomsByCustomRule(step1Result.studentsTotal, 30, 10);
      formulaDesc = 'ประมาณจากยอดนักเรียนรวม ÷ 30 (เศษ≥10)';
    }

    if (roomFormulaMode === 'small_special' && !step1Result.hasGradeDetail) {
      totalRooms = computeRoomsByCustomRule(step1Result.studentsTotal, 25, 8);
      formulaDesc = 'ประมาณพื้นที่พิเศษจากยอดนักเรียนรวม ÷ 25 (เศษ≥8)';
    }

    return {
      totalRooms,
      prePrimary,
      primary,
      lowerSec,
      upperSec,
      formulaDesc,
    };
  }, [
    studentSourceMode,
    selectedBreakdown,
    grades,
    roomFormulaMode,
    selectedSchool,
    customRoomsTotal,
    step1Result,
  ]);

  // Step 3 Computed Criteria (Teachers, Admin, Section 7.3)
  const step3Result = useMemo(() => {
    const stu = step1Result.studentsTotal;
    const rooms = step2Result.totalRooms;

    let criteriaTeacher = 0;
    let teacherFormulaNote = '';

    if (teacherFormulaMode === 'j18_criteria') {
      criteriaTeacher = selectedSchool?.criteria_teacher ?? Math.max(1, Math.round(stu / 20));
      teacherFormulaNote = selectedSchool
        ? `ใช้เกณฑ์ครู ว23 ตาม จ.18 (${getW23SizeBracketLabel(stu)})`
        : 'ใช้สัดส่วน 20:1 (ไม่มีข้อมูล จ.18)';
    } else if (teacherFormulaMode === 'w23_ratio_20') {
      if (stu <= 0) {
        criteriaTeacher = 0;
      } else {
        const byRatio = Math.round(stu / 20);
        criteriaTeacher = Math.max(2, stu <= 40 ? Math.max(2, byRatio) : Math.max(4, byRatio));
      }
      teacherFormulaNote = `สัดส่วน 20:1 (${formatNumber(stu)} ÷ 20 = ${(stu / 20).toFixed(2)})`;
    } else if (teacherFormulaMode === 'w23_ratio_25') {
      criteriaTeacher = stu > 0 ? Math.max(1, Math.round(stu / 25)) : 0;
      teacherFormulaNote = `สัดส่วน 25:1 (${formatNumber(stu)} ÷ 25 = ${(stu / 25).toFixed(2)})`;
    } else if (teacherFormulaMode === 'one_per_room') {
      criteriaTeacher = Math.max(0, rooms + roomMultiplierBonus);
      teacherFormulaNote = `1 ครูต่อ 1 ห้องเรียน (${formatNumber(rooms)} ห้อง${
        roomMultiplierBonus !== 0 ? ` ${formatSigned(roomMultiplierBonus)} เพิ่มเติม` : ''
      })`;
    } else {
      const safeRatio = Math.max(5, customRatioPerTeacher);
      criteriaTeacher = stu > 0 ? Math.max(1, Math.round(stu / safeRatio)) : 0;
      teacherFormulaNote = `สัดส่วนกำหนดเอง ${safeRatio}:1 (${formatNumber(stu)} ÷ ${safeRatio} = ${(
        stu / safeRatio
      ).toFixed(2)})`;
    }

    let criteriaDirector = 0;
    let criteriaDeputy = 0;
    if (adminCriteriaMode === 'auto_w23') {
      criteriaDirector = stu > 0 ? 1 : 0;
      criteriaDeputy = getAutoW23DeputyCriteria(stu);
    } else if (adminCriteriaMode === 'j18_admin' && selectedSchool) {
      criteriaDirector = selectedSchool.criteria_director;
      criteriaDeputy = selectedSchool.criteria_deputy;
    }
    const criteriaAdmin = criteriaDirector + criteriaDeputy;
    const supportCriteria = includeSection73 ? getDefaultSupportCriteria(stu) : 0;

    return {
      criteriaTeacher,
      teacherFormulaNote,
      criteriaDirector,
      criteriaDeputy,
      criteriaAdmin,
      supportCriteria,
    };
  }, [
    step1Result.studentsTotal,
    step2Result.totalRooms,
    teacherFormulaMode,
    selectedSchool,
    roomMultiplierBonus,
    customRatioPerTeacher,
    adminCriteriaMode,
    includeSection73,
  ]);

  // Step 4 Computed Available Supply
  const step4Result = useMemo(() => {
    const r = selectedSchool;
    const adj = r ? transferAdjMap.get(r.school_code) : undefined;

    const baseActualTeacher = r?.actual_teacher ?? 0;
    const baseVacantTeacher = r ? Math.max(0, r.j18_paid_teacher - r.actual_teacher) : 0;
    const retireTeacher = r?.retire_teacher ?? 0;
    const royalDecree = r?.royal_decree_teacher ?? 0;
    const contractTeacher = r?.contract_teacher ?? 0;
    const secondmentNet = r ? r.secondment_in - r.secondment_out : 0;
    const transferTeacherNet = adj
      ? adj.actual_teacher + adj.vacant_teacher + adj.royal_decree_teacher + adj.contract_teacher
      : 0;

    const actualContribution = includeActualTeachers ? baseActualTeacher : 0;
    const vacantContribution = includeVacantJ18 ? baseVacantTeacher : 0;
    const retireContribution = deductRetireOct1 ? -retireTeacher : 0;
    const royalContribution = includeRoyalDecree ? royalDecree : 0;
    const contractContribution = includeContract ? contractTeacher : 0;
    const secondmentContribution = includeSecondment ? secondmentNet : 0;
    const transferContribution = includeTransfers ? transferTeacherNet : 0;

    const j18TeachersAfterOptions = Math.max(
      0,
      actualContribution + vacantContribution + retireContribution
    );
    const totalTeachersAndSupplement =
      j18TeachersAfterOptions +
      royalContribution +
      contractContribution +
      secondmentContribution +
      transferContribution +
      simExtraTeacherDelta;

    const actualAdminBase = r ? r.actual_director + r.actual_deputy : 0;
    const vacantAdminBase = r
      ? Math.max(0, r.j18_paid_director - r.actual_director) +
        Math.max(0, r.j18_paid_deputy - r.actual_deputy)
      : 0;
    const retireAdmin = r ? r.retire_director + r.retire_deputy : 0;
    const transferAdminNet = adj
      ? adj.actual_director + adj.vacant_director + adj.actual_deputy + adj.vacant_deputy
      : 0;
    const adminSupply = Math.max(
      0,
      actualAdminBase +
        (includeVacantJ18 ? vacantAdminBase : 0) +
        (deductRetireOct1 ? -retireAdmin : 0) +
        (includeTransfers ? transferAdminNet : 0)
    );

    const diffTeacherOnly = j18TeachersAfterOptions - step3Result.criteriaTeacher;
    const diffTeacherWithFactors =
      totalTeachersAndSupplement - step3Result.criteriaTeacher - step3Result.supportCriteria;
    const diffAdmin =
      adminCriteriaMode === 'none' ? 0 : adminSupply - step3Result.criteriaAdmin;

    return {
      baseActualTeacher,
      baseVacantTeacher,
      retireTeacher,
      royalDecree,
      contractTeacher,
      secondmentNet,
      transferTeacherNet,
      actualContribution,
      vacantContribution,
      retireContribution,
      royalContribution,
      contractContribution,
      secondmentContribution,
      transferContribution,
      j18TeachersAfterOptions,
      totalTeachersAndSupplement,
      adminSupply,
      diffTeacherOnly,
      diffTeacherWithFactors,
      diffAdmin,
    };
  }, [
    selectedSchool,
    transferAdjMap,
    includeActualTeachers,
    includeVacantJ18,
    deductRetireOct1,
    includeRoyalDecree,
    includeContract,
    includeSecondment,
    includeTransfers,
    simExtraTeacherDelta,
    step3Result,
    adminCriteriaMode,
  ]);

  function handleResetAllSteps() {
    setRoomFormulaMode('standard_w23');
    setTeacherFormulaMode('j18_criteria');
    setAdminCriteriaMode('j18_admin');
    setIncludeSection73(false);
    setIncludeActualTeachers(true);
    setIncludeVacantJ18(true);
    setDeductRetireOct1(false);
    setIncludeRoyalDecree(true);
    setIncludeContract(true);
    setIncludeSecondment(false);
    setIncludeTransfers(true);
    setSimExtraTeacherDelta(0);
    setRoomMultiplierBonus(0);
  }

  return (
    <section className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-[#1E3A8A]" aria-hidden="true" />
              <h1 className="text-lg font-semibold text-[#111827]">
                คำนวณอัตรากำลังอย่างละเอียด (ทีละขั้นตอน)
              </h1>
            </div>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              งวด {periodLabel} · เลือกรูปแบบการคำนวณทีละขั้น (นักเรียน → ห้องเรียน → เกณฑ์ครู/บริหาร → ปัจจัยปรับลด/เพิ่ม → สรุปทีละบรรทัด)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handleResetAllSteps}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-3 text-xs sm:text-sm font-medium text-[#374151] hover:bg-[#F9FAFB]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>คืนค่ามาตรฐาน</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#111827] px-3.5 text-xs sm:text-sm font-medium text-white hover:bg-[#1F2937]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>พิมพ์ผลคำนวณ (A4)</span>
            </button>
          </div>
        </div>

        {/* School Selector */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 sm:grid-cols-12 print:hidden">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#374151]">
              ค้นหาโรงเรียน
            </label>
            <input
              type="search"
              value={schoolSearch}
              onChange={(e) => setSchoolSearch(e.target.value)}
              placeholder="พิมพ์ชื่อโรงเรียน รหัส หรืออำเภอ..."
              className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-8">
            <label className="block text-xs font-semibold text-[#374151]">
              เลือกโรงเรียนที่ต้องการคำนวณ (หรือเลือกโหมดจำลองอิสระ)
            </label>
            <select
              aria-label="เลือกโรงเรียนสำหรับคำนวณอัตรากำลัง"
              value={selectedSchoolCode}
              onChange={(e) => setSelectedSchoolCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#1E3A8A] focus:outline-none"
            >
              <option value="__sandbox__">โหมดจำลองอิสระ (ไม่ผูกโรงเรียน — กรอกข้อมูลเองทั้งหมด)</option>
              {filteredSchoolOptions.map((r) => (
                <option key={r.school_code} value={r.school_code}>
                  {r.seq_no}. {r.school_name} (อ.{r.district}) · นร. {formatNumber(r.students_count)} · เกณฑ์ครู {formatNumber(r.criteria_teacher)} · ขาด/เกิน {formatSigned(r.diff_teacher)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Step 1: Student Input */}
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A8A] font-mono-num text-xs font-bold text-white">
              1
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ขั้นที่ 1: เลือกแหล่งข้อมูลและจำนวนนักเรียน
              </h2>
              <p className="text-xs text-[#6B7280]">
                {selectedSchool
                  ? `${formatSchoolFullName(selectedSchool.school_name)} · อ.${selectedSchool.district} (${selectedSchool.school_code})`
                  : 'โหมดจำลองอิสระ'}
              </p>
            </div>
          </div>
          <div className="rounded-md bg-[#EFF6FF] px-3 py-1.5 text-sm font-semibold text-[#1E3A8A] tabular-nums">
            ยอดนักเรียนที่ใช้คำนวณ: {formatNumber(step1Result.studentsTotal)} คน
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 print:hidden">
          <button
            type="button"
            disabled={!selectedBreakdown}
            onClick={() => setStudentSourceMode('schoolmis')}
            className={`rounded-md border p-3 text-left transition-colors disabled:opacity-45 ${
              studentSourceMode === 'schoolmis'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">1.1 ใช้ข้อมูลแยกชั้น SchoolMIS</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              {selectedBreakdown
                ? `พร้อมใช้: ${formatNumber(selectedBreakdown.total_students)} คน (อ.1–ม.6)`
                : 'ไม่พบข้อมูล SchoolMIS ของโรงเรียนนี้'}
            </div>
          </button>

          <button
            type="button"
            disabled={!selectedSchool}
            onClick={() => setStudentSourceMode('j18_total')}
            className={`rounded-md border p-3 text-left transition-colors disabled:opacity-45 ${
              studentSourceMode === 'j18_total'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">1.2 ใช้ยอดนักเรียนรวมตาม จ.18</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              {selectedSchool
                ? `ตามบัญชี จ.18: ${formatNumber(selectedSchool.students_count)} คน`
                : 'เลือกโรงเรียนก่อนใช้ตัวเลือกนี้'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStudentSourceMode('custom_grades')}
            className={`rounded-md border p-3 text-left transition-colors ${
              studentSourceMode === 'custom_grades'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">1.3 กรอก / ปรับจำลองจำนวนนักเรียนเอง</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              แก้ตัวเลขรายชั้น อ.3 ขวบ – ม.6 หรือกรอกยอดรวมเอง
            </div>
          </button>
        </div>

        {studentSourceMode === 'custom_grades' && (
          <div className="space-y-3 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3.5 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#374151]">ยอดนักเรียนรวม (กรณีไม่กรอกรายชั้น):</span>
                <input
                  type="number"
                  min={0}
                  value={customStudentsTotal}
                  onChange={(e) =>
                    setCustomStudentsTotal(Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0))
                  }
                  className="h-8 w-24 rounded border border-[#D1D5DB] bg-white px-2 text-center font-mono-num text-sm font-semibold"
                />
                <span className="text-[#6B7280]">คน</span>
              </div>
              {selectedBreakdown && (
                <button
                  type="button"
                  onClick={() => setGrades(buildGradesFromBreakdown(selectedBreakdown))}
                  className="text-xs font-medium text-[#1E3A8A] hover:underline"
                >
                  ดึงค่าตั้งต้นจาก SchoolMIS มาแก้ไข
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
              {ALL_GRADES.map((g) => (
                <div key={g.key} className="rounded border border-[#E5E7EB] bg-white p-2">
                  <label className="block text-[11px] font-medium text-[#4B5563] truncate">
                    {g.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={grades[g.key].students}
                    onChange={(e) => {
                      const val = Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0);
                      setGrades((prev) => ({
                        ...prev,
                        [g.key]: { ...prev[g.key], students: val },
                      }));
                    }}
                    className="mt-1 h-7 w-full rounded border border-[#D1D5DB] px-1.5 text-center font-mono-num text-xs font-semibold"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Step 2: Classrooms */}
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A8A] font-mono-num text-xs font-bold text-white">
              2
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ขั้นที่ 2: เลือกวิธีคำนวณจำนวนห้องเรียน
              </h2>
              <p className="text-xs text-[#6B7280]">{step2Result.formulaDesc}</p>
            </div>
          </div>
          <div className="rounded-md bg-[#EFF6FF] px-3 py-1.5 text-sm font-semibold text-[#1E3A8A] tabular-nums">
            จำนวนห้องเรียนรวม: {formatNumber(step2Result.totalRooms)} ห้อง
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
          <button
            type="button"
            onClick={() => setRoomFormulaMode('standard_w23')}
            className={`rounded-md border p-3 text-left transition-colors ${
              roomFormulaMode === 'standard_w23'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">2.1 เกณฑ์มาตรฐาน ว23</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">อ./ป. 30 เศษ≥10 · ม. 40 เศษ≥5</div>
          </button>

          <button
            type="button"
            onClick={() => setRoomFormulaMode('small_special')}
            className={`rounded-md border p-3 text-left transition-colors ${
              roomFormulaMode === 'small_special'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">2.2 เกณฑ์พื้นที่พิเศษ / ลดเกณฑ์</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">อ./ป. 25 เศษ≥8 · ม. 35 เศษ≥5</div>
          </button>

          <button
            type="button"
            disabled={!selectedSchool}
            onClick={() => setRoomFormulaMode('j18_rooms')}
            className={`rounded-md border p-3 text-left transition-colors disabled:opacity-45 ${
              roomFormulaMode === 'j18_rooms'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">2.3 ใช้ห้องเรียนตาม จ.18</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              {selectedSchool
                ? `ตาม จ.18: ${formatNumber(selectedSchool.classrooms_count)} ห้อง`
                : 'เลือกโรงเรียนก่อนใช้ตัวเลือกนี้'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRoomFormulaMode('custom_rooms')}
            className={`rounded-md border p-3 text-left transition-colors ${
              roomFormulaMode === 'custom_rooms'
                ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
            }`}
          >
            <div className="text-xs font-semibold">2.4 กำหนดจำนวนห้องเอง</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">กรอกจำนวนห้องรวมตามสภาพจริง</div>
          </button>
        </div>

        {roomFormulaMode === 'custom_rooms' && (
          <div className="flex items-center gap-2 text-xs print:hidden">
            <span className="font-semibold text-[#374151]">กำหนดจำนวนห้องเรียนรวม:</span>
            <input
              type="number"
              min={0}
              value={customRoomsTotal}
              onChange={(e) =>
                setCustomRoomsTotal(Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0))
              }
              className="h-8 w-24 rounded border border-[#D1D5DB] px-2 text-center font-mono-num text-sm font-semibold"
            />
            <span className="text-[#6B7280]">ห้อง</span>
          </div>
        )}

        {step1Result.hasGradeDetail &&
          (roomFormulaMode === 'standard_w23' || roomFormulaMode === 'small_special') && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs tabular-nums">
              <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                <div className="text-[#6B7280]">ปฐมวัย (อ.3 ขวบ–อ.2)</div>
                <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step2Result.prePrimary.students)} คน →{' '}
                  {formatNumber(step2Result.prePrimary.rooms)} ห้อง
                </div>
              </div>
              <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                <div className="text-[#6B7280]">ประถมศึกษา (ป.1–ป.6)</div>
                <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step2Result.primary.students)} คน →{' '}
                  {formatNumber(step2Result.primary.rooms)} ห้อง
                </div>
              </div>
              <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                <div className="text-[#6B7280]">มัธยมต้น (ม.1–ม.3)</div>
                <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step2Result.lowerSec.students)} คน →{' '}
                  {formatNumber(step2Result.lowerSec.rooms)} ห้อง
                </div>
              </div>
              <div className="rounded border border-[#E5E7EB] bg-[#F9FAFB] p-2.5">
                <div className="text-[#6B7280]">มัธยมปลาย (ม.4–ม.6)</div>
                <div className="mt-0.5 font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step2Result.upperSec.students)} คน →{' '}
                  {formatNumber(step2Result.upperSec.rooms)} ห้อง
                </div>
              </div>
            </div>
          )}
      </div>

      {/* Step 3: Criteria Formula */}
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A8A] font-mono-num text-xs font-bold text-white">
              3
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ขั้นที่ 3: เลือกเกณฑ์คำนวณความต้องการครูและผู้บริหาร
              </h2>
              <p className="text-xs text-[#6B7280]">{step3Result.teacherFormulaNote}</p>
            </div>
          </div>
          <div className="rounded-md bg-[#EFF6FF] px-3 py-1.5 text-sm font-semibold text-[#1E3A8A] tabular-nums">
            ความต้องการตามเกณฑ์: ครู {formatNumber(step3Result.criteriaTeacher)} · บริหาร{' '}
            {formatNumber(step3Result.criteriaAdmin)} อัตรา
          </div>
        </div>

        <div className="space-y-3 print:hidden">
          <div>
            <div className="text-xs font-semibold text-[#374151] mb-1.5">
              3.1 สูตรคำนวณเกณฑ์ครูผู้สอน:
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  id: 'j18_criteria' as const,
                  title: 'ตามเกณฑ์ ว23 ใน จ.18',
                  sub: selectedSchool
                    ? `ค่าจริง ${formatNumber(selectedSchool.criteria_teacher)} อัตรา`
                    : 'ใช้ค่า 20:1',
                },
                {
                  id: 'w23_ratio_20' as const,
                  title: 'สัดส่วน 20:1 (รร.เล็ก)',
                  sub: 'นร. ÷ 20 (ขั้นต่ำ 4 อัตรา)',
                },
                {
                  id: 'w23_ratio_25' as const,
                  title: 'สัดส่วน 25:1 (ทั่วไป)',
                  sub: 'นร. ÷ 25 (ปัดตามมาตรฐาน)',
                },
                {
                  id: 'one_per_room' as const,
                  title: '1 ครู ต่อ 1 ห้องเรียน',
                  sub: `${formatNumber(step2Result.totalRooms)} ห้องเรียน`,
                },
                {
                  id: 'custom_ratio' as const,
                  title: 'กำหนดสัดส่วน นร./ครู เอง',
                  sub: `${customRatioPerTeacher}:1`,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTeacherFormulaMode(opt.id)}
                  className={`rounded-md border p-2.5 text-left transition-colors ${
                    teacherFormulaMode === opt.id
                      ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#6B7280]">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {teacherFormulaMode === 'custom_ratio' && (
            <div className="flex items-center gap-2 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs">
              <span className="font-semibold text-[#374151]">กำหนดจำนวนนักเรียนต่อครู 1 คน:</span>
              <input
                type="number"
                min={5}
                max={60}
                value={customRatioPerTeacher}
                onChange={(e) =>
                  setCustomRatioPerTeacher(
                    Math.max(5, Math.min(60, Number.parseInt(e.target.value || '20', 10) || 20))
                  )
                }
                className="h-8 w-20 rounded border border-[#D1D5DB] bg-white px-2 text-center font-mono-num font-semibold"
              />
              <span className="text-[#6B7280]">คน : ครู 1 คน</span>
            </div>
          )}

          {teacherFormulaMode === 'one_per_room' && (
            <div className="flex items-center gap-2 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs">
              <span className="font-semibold text-[#374151]">บวก/ลบครูกลุ่มสาระเพิ่มเติมจากห้องเรียน:</span>
              <input
                type="number"
                min={-10}
                max={30}
                value={roomMultiplierBonus}
                onChange={(e) =>
                  setRoomMultiplierBonus(Number.parseInt(e.target.value || '0', 10) || 0)
                }
                className="h-8 w-20 rounded border border-[#D1D5DB] bg-white px-2 text-center font-mono-num font-semibold"
              />
              <span className="text-[#6B7280]">อัตรา</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold text-[#374151] mb-1.5">
                3.2 เกณฑ์ฝ่ายบริหาร (ผอ. / รอง ผอ.):
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'j18_admin' as const, label: 'ตาม จ.18 โรงเรียน' },
                  { id: 'auto_w23' as const, label: 'คำนวณตามช่วง นร. ว23' },
                  { id: 'none' as const, label: 'ไม่นับรวมผู้บริหาร' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAdminCriteriaMode(opt.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                      adminCriteriaMode === opt.id
                        ? 'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A]'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#374151] mb-1.5">
                3.3 เกณฑ์อัตรากำลังสนับสนุน (ข้อ 7.3):
              </div>
              <label className="inline-flex items-center gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-xs text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSection73}
                  onChange={(e) => setIncludeSection73(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D1D5DB] text-[#1E3A8A]"
                />
                <span>
                  เปิดใช้เกณฑ์ข้อ 7.3 (คิดเกณฑ์ {formatNumber(getDefaultSupportCriteria(step1Result.studentsTotal))} อัตราตามขนาดโรงเรียน)
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Step 4: Actual Supply Factors */}
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A8A] font-mono-num text-xs font-bold text-white">
              4
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ขั้นที่ 4: เลือกปัจจัยอัตรากำลังที่มีอยู่จริง (เพิ่ม / หักทีละรายการ)
              </h2>
              <p className="text-xs text-[#6B7280]">
                ติ๊กเลือกได้อิสระว่าจะนำตำแหน่งว่าง, ผู้เกษียณ 1 ต.ค., พรก., อัตราจ้าง, ช่วยราชการ หรือผลตัดโอนมาร่วมคำนวณหรือไม่
              </p>
            </div>
          </div>
          <div className="rounded-md bg-[#ECFDF5] px-3 py-1.5 text-sm font-semibold text-[#065F46] tabular-nums">
            รวมอัตรากำลังครูสุทธิ: {formatNumber(step4Result.totalTeachersAndSupplement)} อัตรา
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <label className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeActualTeachers}
                onChange={(e) => setIncludeActualTeachers(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#111827]">ครูมีตัวจริง (คนครอง จ.18)</span>
            </span>
            <span className="font-mono-num font-semibold text-[#1E3A8A]">
              +{formatNumber(step4Result.baseActualTeacher)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeVacantJ18}
                onChange={(e) => setIncludeVacantJ18(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#111827]">อัตราว่าง จ.18</span>
            </span>
            <span className="font-mono-num font-semibold text-[#0F766E]">
              +{formatNumber(step4Result.baseVacantTeacher)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#FECACA] bg-[#FEF2F2]/60 p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={deductRetireOct1}
                onChange={(e) => setDeductRetireOct1(e.target.checked)}
                className="h-4 w-4 rounded border-[#FCA5A5] text-[#B91C1C]"
              />
              <span className="font-medium text-[#991B1B]">หักผู้เกษียณ 1 ต.ค.</span>
            </span>
            <span className="font-mono-num font-semibold text-[#B91C1C]">
              −{formatNumber(step4Result.retireTeacher)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeRoyalDecree}
                onChange={(e) => setIncludeRoyalDecree(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#111827]">พนักงานราชการ (พรก.)</span>
            </span>
            <span className="font-mono-num font-semibold text-[#0F766E]">
              +{formatNumber(step4Result.royalDecree)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeContract}
                onChange={(e) => setIncludeContract(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#111827]">ครูอัตราจ้าง</span>
            </span>
            <span className="font-mono-num font-semibold text-[#0F766E]">
              +{formatNumber(step4Result.contractTeacher)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeSecondment}
                onChange={(e) => setIncludeSecondment(e.target.checked)}
                className="h-4 w-4 rounded border-[#D1D5DB] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#111827]">ช่วยราชการ (มา − ไป)</span>
            </span>
            <span className="font-mono-num font-semibold text-[#374151]">
              {formatSigned(step4Result.secondmentNet)}
            </span>
          </label>

          <label className="flex items-center justify-between gap-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={includeTransfers}
                onChange={(e) => setIncludeTransfers(e.target.checked)}
                className="h-4 w-4 rounded border-[#93C5FD] text-[#1E3A8A]"
              />
              <span className="font-medium text-[#1E3A8A]">ผลตัดโอนงวดนี้</span>
            </span>
            <span className="font-mono-num font-semibold text-[#1E3A8A]">
              {formatSigned(step4Result.transferTeacherNet)}
            </span>
          </label>

          <div className="flex items-center justify-between gap-2 rounded-md border border-[#D1D5DB] bg-white p-2.5 print:hidden">
            <span className="font-medium text-[#374151]">จำลองเพิ่ม/ลดครู:</span>
            <input
              type="number"
              min={-20}
              max={50}
              value={simExtraTeacherDelta}
              onChange={(e) =>
                setSimExtraTeacherDelta(Number.parseInt(e.target.value || '0', 10) || 0)
              }
              className="h-7 w-16 rounded border border-[#D1D5DB] px-1.5 text-center font-mono-num font-semibold"
            />
          </div>
        </div>
      </div>

      {/* Step 5: Audit Line-by-Line Summary */}
      <div className="rounded-lg border-2 border-[#1E3A8A] bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A8A] font-mono-num text-xs font-bold text-white">
              5
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ขั้นที่ 5: สรุปผลการคำนวณอัตรากำลังทีละบรรทัด (Audit Summary)
              </h2>
              <p className="text-xs text-[#6B7280]">
                ตรวจสอบที่มาของตัวเลขทุกขั้นตอนได้โปร่งใสครบถ้วน พร้อมพิมพ์แนบประกอบการพิจารณา
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#374151]">
            <School className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
            <span>
              {selectedSchool
                ? formatSchoolFullName(selectedSchool.school_name)
                : 'โหมดจำลองอิสระ'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#D1D5DB] bg-[#F8FAFC] text-xs font-semibold text-[#374151]">
                <th className="px-3 py-2.5 text-left w-36">ขั้นตอน</th>
                <th className="px-3 py-2.5 text-left">รายการคำนวณและเงื่อนไขที่เลือก</th>
                <th className="px-3 py-2.5 text-right w-40">ผลลัพธ์</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] tabular-nums">
              <tr>
                <td className="px-3 py-2.5 font-medium text-[#1E3A8A]">ขั้นที่ 1</td>
                <td className="px-3 py-2.5 text-[#374151]">
                  จำนวนนักเรียนตั้งต้น ({step1Result.sourceLabel})
                </td>
                <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step1Result.studentsTotal)} คน
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-medium text-[#1E3A8A]">ขั้นที่ 2</td>
                <td className="px-3 py-2.5 text-[#374151]">
                  จำนวนห้องเรียน ({step2Result.formulaDesc})
                </td>
                <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step2Result.totalRooms)} ห้อง
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-medium text-[#1E3A8A]">ขั้นที่ 3 (ครู)</td>
                <td className="px-3 py-2.5 text-[#374151]">
                  ความต้องการครูผู้สอนตามเกณฑ์ — {step3Result.teacherFormulaNote}
                </td>
                <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step3Result.criteriaTeacher)} อัตรา
                </td>
              </tr>
              {adminCriteriaMode !== 'none' && (
                <tr>
                  <td className="px-3 py-2.5 font-medium text-[#1E3A8A]">ขั้นที่ 3 (บริหาร)</td>
                  <td className="px-3 py-2.5 text-[#374151]">
                    เกณฑ์ผู้บริหารสถานศึกษา (ผอ. {formatNumber(step3Result.criteriaDirector)} + รอง ผอ.{' '}
                    {formatNumber(step3Result.criteriaDeputy)})
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                    {formatNumber(step3Result.criteriaAdmin)} อัตรา
                  </td>
                </tr>
              )}
              {includeSection73 && (
                <tr>
                  <td className="px-3 py-2.5 font-medium text-[#1E3A8A]">ขั้นที่ 3 (ข้อ 7.3)</td>
                  <td className="px-3 py-2.5 text-[#374151]">
                    เกณฑ์อัตรากำลังสนับสนุนตามข้อ 7.3 (หักออกจากอัตราเสริม)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                    {formatNumber(step3Result.supportCriteria)} อัตรา
                  </td>
                </tr>
              )}
              <tr className="bg-[#F9FAFB]">
                <td className="px-3 py-2.5 font-medium text-[#0F766E]">ขั้นที่ 4 (จ.18)</td>
                <td className="px-3 py-2.5 text-[#374151]">
                  อัตรากำลังครูตาม จ.18 สุทธิ (ครอง{' '}
                  {formatNumber(step4Result.actualContribution)} + ว่าง{' '}
                  {formatNumber(step4Result.vacantContribution)}
                  {deductRetireOct1 ? ` − เกษียณ ${formatNumber(step4Result.retireTeacher)}` : ''})
                </td>
                <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#111827]">
                  {formatNumber(step4Result.j18TeachersAfterOptions)} อัตรา
                </td>
              </tr>
              <tr className="bg-[#F9FAFB]">
                <td className="px-3 py-2.5 font-medium text-[#0F766E]">ขั้นที่ 4 (รวมจริง)</td>
                <td className="px-3 py-2.5 text-[#374151]">
                  รวมอัตรากำลังครู + อัตราเสริม + ปัจจัยที่เลือก (พรก.{' '}
                  {formatNumber(step4Result.royalContribution)}, จ้าง{' '}
                  {formatNumber(step4Result.contractContribution)}, ช่วยราชการ{' '}
                  {formatSigned(step4Result.secondmentContribution)}, ตัดโอน{' '}
                  {formatSigned(step4Result.transferContribution)}
                  {simExtraTeacherDelta !== 0
                    ? `, จำลองเพิ่ม/ลด ${formatSigned(simExtraTeacherDelta)}`
                    : ''}
                  )
                </td>
                <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[#0F766E]">
                  {formatNumber(step4Result.totalTeachersAndSupplement)} อัตรา
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Summary Result Cards */}
        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
          <div className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-4">
            <div className="text-xs font-medium text-[#6B7280]">ดุลครู จ.18 เทียบเกณฑ์ที่เลือก</div>
            <div
              className={`mt-1 font-mono-num text-2xl font-bold ${
                step4Result.diffTeacherOnly > 0
                  ? 'text-[#15803D]'
                  : step4Result.diffTeacherOnly < 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#111827]'
              }`}
            >
              {formatSigned(step4Result.diffTeacherOnly)} อัตรา
            </div>
            <div className="mt-0.5 text-xs text-[#6B7280]">
              {step4Result.diffTeacherOnly > 0
                ? 'เกินเกณฑ์ (มีอัตราพร้อมตัดโอน/เกลี่ย)'
                : step4Result.diffTeacherOnly < 0
                  ? 'ต่ำกว่าเกณฑ์ (ขาดแคลนครูตาม จ.18)'
                  : 'พอดีเกณฑ์มาตรฐาน'}
            </div>
          </div>

          <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4">
            <div className="text-xs font-medium text-[#1E3A8A]">
              ดุลสภาพจริงสุทธิ (รวมปัจจัยที่เลือกทั้งหมด)
            </div>
            <div
              className={`mt-1 font-mono-num text-2xl font-bold ${
                step4Result.diffTeacherWithFactors > 0
                  ? 'text-[#15803D]'
                  : step4Result.diffTeacherWithFactors < 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#1E3A8A]'
              }`}
            >
              {formatSigned(step4Result.diffTeacherWithFactors)} อัตรา
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-xs text-[#374151]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1E3A8A]" aria-hidden="true" />
              <span>
                {step4Result.diffTeacherWithFactors > 0
                  ? 'อัตรากำลังรวมสภาพจริงเกินเกณฑ์'
                  : step4Result.diffTeacherWithFactors < 0
                    ? 'อัตรากำลังรวมสภาพจริงยังขาด'
                    : 'อัตรากำลังรวมสภาพจริงสมดุล'}
              </span>
            </div>
          </div>

          <div className="rounded-md border border-[#E5E7EB] bg-[#F8FAFC] p-4">
            <div className="text-xs font-medium text-[#6B7280]">ดุลฝ่ายบริหาร (ผอ. / รอง ผอ.)</div>
            <div
              className={`mt-1 font-mono-num text-2xl font-bold ${
                step4Result.diffAdmin > 0
                  ? 'text-[#15803D]'
                  : step4Result.diffAdmin < 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#111827]'
              }`}
            >
              {adminCriteriaMode === 'none' ? 'ไม่คำนวณ' : `${formatSigned(step4Result.diffAdmin)} อัตรา`}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-xs text-[#6B7280]">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {adminCriteriaMode === 'none'
                  ? 'เลือกเฉพาะสายผู้สอน'
                  : `มีอยู่ ${formatNumber(step4Result.adminSupply)} / เกณฑ์ ${formatNumber(step3Result.criteriaAdmin)} อัตรา`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
