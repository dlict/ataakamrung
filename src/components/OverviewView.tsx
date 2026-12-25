import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  HelpCircle,
  Printer,
  Sparkles,
} from 'lucide-react';
import type {
  AggregateSummary,
  CriteriaStatusFilter,
  DistrictSummary,
  ReportPeriod,
  SchoolStaffingRecord,
  SchoolStudentBreakdown,
} from '../types/staffing';
import {
  computeCriteriaStatusCounts,
  getCriteriaFilterLabel,
} from '../utils/criteriaFilter';
import {
  formatDeficitPositionsText,
  formatNumber,
  formatPercent,
  formatSigned,
  formatSurplusPositionsText,
  formatVacantPositionsText,
  getDiffLabel,
  getDiffToneClass,
  getVacantCounts,
} from '../utils/formatters';
import {
  buildTransferAdjustmentsMap,
  computeOverallSchool,
  EXTERNAL_DISTRICT_CODE,
  TRANSFER_POSITION_LABELS,
  type OverallSimulationOverride,
  type PositionTransfer,
} from '../utils/overallStaffingModel';
import {
  STAFF_GENDER_BASELINE,
  type StaffGenderSummaryData,
  type UnitStaffGenderRecord,
} from '../data/staffGender2569';
import type { SchoolPositionItem } from '../utils/positionNumbersModel';
import { normalizeSchoolName } from '../utils/schoolmisParser';
import { DistrictComparisonChart } from './DistrictComparisonChart';
import { DistrictPositionChart } from './DistrictPositionChart';
import { SchoolDistributionCharts } from './SchoolDistributionCharts';
import { TeacherTrendChart } from './TeacherTrendChart';

interface OverviewViewProps {
  records: SchoolStaffingRecord[];
  allDimensionRecords: SchoolStaffingRecord[];
  allPeriodRecords: SchoolStaffingRecord[];
  rawPeriodRecords?: SchoolStaffingRecord[];
  summary: AggregateSummary;
  districtBreakdown: DistrictSummary[];
  periods: ReportPeriod[];
  selectedPeriodId: string;
  selectedDistrict: string;
  selectedSize: string;
  selectedType: string;
  selectedCriteriaFilter: CriteriaStatusFilter;
  onSelectCriteriaFilter: (filter: CriteriaStatusFilter) => void;
  onSelectPeriod: (periodId: string) => void;
  onSelectDistrict: (district: string) => void;
  onSelectSchool: (school: SchoolStaffingRecord) => void;
  onNavigateToSchools: () => void;
  transfers?: PositionTransfer[];
  simOverrides?: Record<string, OverallSimulationOverride>;
  positionNumbers?: SchoolPositionItem[];
  studentBreakdowns?: SchoolStudentBreakdown[] | null;
  onNavigateToOverallTransfers?: () => void;
}

type PriorityMode = 'deficit' | 'surplus' | 'vacant' | 'vacant_director' | 'retiring';
type PositionRoleFilter = 'all' | 'director' | 'deputy' | 'teacher';

const ROLE_FILTER_OPTIONS: ReadonlyArray<{ id: PositionRoleFilter; label: string; shortLabel: string }> = [
  { id: 'all', label: 'ทั้งหมด (ผอ./รอง/ครู)', shortLabel: 'รวม' },
  { id: 'director', label: 'ผอ.', shortLabel: 'ผอ.' },
  { id: 'deputy', label: 'รอง ผอ.', shortLabel: 'รอง ผอ.' },
  { id: 'teacher', label: 'ครู', shortLabel: 'ครู' },
];

function getRoleMetrics(s: SchoolStaffingRecord, role: PositionRoleFilter) {
  const vacantCounts = getVacantCounts(s);
  if (role === 'director') {
    const pct =
      s.criteria_director > 0
        ? Number(((s.diff_director / s.criteria_director) * 100).toFixed(1))
        : 0;
    return {
      actual: s.actual_director,
      criteria: s.criteria_director,
      diff: s.diff_director,
      diffPct: pct,
      vacant: vacantCounts.director,
      retire: s.retire_director,
      deficitText: s.diff_director < 0 ? `ขาด ผอ. ${formatNumber(Math.abs(s.diff_director))}` : '',
      surplusText: s.diff_director > 0 ? `เกิน ผอ. ${formatNumber(s.diff_director)}` : '',
      vacantText: vacantCounts.director > 0 ? `ว่าง ผอ. ${formatNumber(vacantCounts.director)}` : '',
    };
  }
  if (role === 'deputy') {
    const pct =
      s.criteria_deputy > 0
        ? Number(((s.diff_deputy / s.criteria_deputy) * 100).toFixed(1))
        : 0;
    return {
      actual: s.actual_deputy,
      criteria: s.criteria_deputy,
      diff: s.diff_deputy,
      diffPct: pct,
      vacant: vacantCounts.deputy,
      retire: s.retire_deputy,
      deficitText: s.diff_deputy < 0 ? `ขาด รอง ผอ. ${formatNumber(Math.abs(s.diff_deputy))}` : '',
      surplusText: s.diff_deputy > 0 ? `เกิน รอง ผอ. ${formatNumber(s.diff_deputy)}` : '',
      vacantText: vacantCounts.deputy > 0 ? `ว่าง รอง ${formatNumber(vacantCounts.deputy)}` : '',
    };
  }
  if (role === 'teacher') {
    return {
      actual: s.actual_teacher,
      criteria: s.criteria_teacher,
      diff: s.diff_teacher,
      diffPct: s.diff_teacher_pct,
      vacant: vacantCounts.teacher,
      retire: s.retire_teacher,
      deficitText: s.diff_teacher < 0 ? `ขาด ครู ${formatNumber(Math.abs(s.diff_teacher))}` : '',
      surplusText: s.diff_teacher > 0 ? `เกิน ครู ${formatNumber(s.diff_teacher)}` : '',
      vacantText: vacantCounts.teacher > 0 ? `ว่าง ครู ${formatNumber(vacantCounts.teacher)}` : '',
    };
  }
  return {
    actual: s.actual_total,
    criteria: s.criteria_total,
    diff: s.diff_total,
    diffPct: s.diff_teacher_pct,
    vacant: vacantCounts.total,
    retire: s.retire_total,
    deficitText: formatDeficitPositionsText(s),
    surplusText: formatSurplusPositionsText(s),
    vacantText: formatVacantPositionsText(s),
  };
}

export function OverviewView({
  records,
  allDimensionRecords,
  allPeriodRecords,
  rawPeriodRecords,
  summary,
  districtBreakdown,
  periods,
  selectedPeriodId,
  selectedDistrict,
  selectedSize,
  selectedType,
  selectedCriteriaFilter,
  onSelectCriteriaFilter,
  onSelectPeriod,
  onSelectDistrict,
  onSelectSchool,
  onNavigateToSchools,
  transfers = [],
  simOverrides = {},
  positionNumbers = [],
  studentBreakdowns = null,
  onNavigateToOverallTransfers,
}: OverviewViewProps) {
  const [priorityMode, setPriorityMode] = useState<PriorityMode>('deficit');
  const [roleFilter, setRoleFilter] = useState<PositionRoleFilter>('all');
  const [openTooltip, setOpenTooltip] = useState<'diff' | 'reality' | 'overall' | null>(null);
  const [staffGenderData, setStaffGenderData] = useState<StaffGenderSummaryData>(
    STAFF_GENDER_BASELINE
  );

  useEffect(() => {
    let active = true;
    fetch('/api/staff-gender-summary')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: StaffGenderSummaryData | null } | null) => {
        if (active && json?.data && Array.isArray(json.data.units) && json.data.units.length > 0) {
          setStaffGenderData(json.data);
        }
      })
      .catch(() => {
        // Keep baseline anonymous counts on transient fetch error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (
      selectedCriteriaFilter === 'surplus' ||
      selectedCriteriaFilter === 'surplus_teacher' ||
      selectedCriteriaFilter === 'overall_surplus'
    ) {
      setPriorityMode('surplus');
    } else if (
      selectedCriteriaFilter === 'deficit' ||
      selectedCriteriaFilter === 'deficit_teacher' ||
      selectedCriteriaFilter === 'overall_deficit'
    ) {
      setPriorityMode('deficit');
    }
  }, [selectedCriteriaFilter]);

  const dimensionCounts = useMemo(
    () => computeCriteriaStatusCounts(allDimensionRecords),
    [allDimensionRecords]
  );

  const { breakdownByCode, breakdownByName } = useMemo(() => {
    const byCode = new Map<string, SchoolStudentBreakdown>();
    const byName = new Map<string, SchoolStudentBreakdown>();
    for (const b of studentBreakdowns ?? []) {
      byCode.set(b.school_code, b);
      byName.set(normalizeSchoolName(b.school_name), b);
    }
    return { breakdownByCode: byCode, breakdownByName: byName };
  }, [studentBreakdowns]);

  const genderSummary = useMemo(() => {
    let male = 0;
    let female = 0;
    let matchedSchools = 0;
    const byDistrict = new Map<string, { male: number; female: number; total: number }>();

    for (const r of records) {
      const bd =
        breakdownByCode.get(r.school_code) ??
        breakdownByName.get(normalizeSchoolName(r.school_name));
      if (!bd) continue;
      matchedSchools += 1;
      const m = bd.total_male || 0;
      const f = bd.total_female || 0;
      male += m;
      female += f;
      const dKey = r.district || 'ไม่ระบุ';
      const prev = byDistrict.get(dKey) ?? { male: 0, female: 0, total: 0 };
      prev.male += m;
      prev.female += f;
      prev.total += m + f;
      byDistrict.set(dKey, prev);
    }
    const total = male + female;
    return {
      male,
      female,
      total,
      matchedSchools,
      totalSchools: records.length,
      malePct: total > 0 ? (male / total) * 100 : 0,
      femalePct: total > 0 ? (female / total) * 100 : 0,
      hasData: matchedSchools > 0 && total > 0,
      byDistrict,
    };
  }, [records, breakdownByCode, breakdownByName]);

  const { staffUnitByNormName, districtOfficeGender } = useMemo(() => {
    const map = new Map<string, UnitStaffGenderRecord>();
    let distUnit: UnitStaffGenderRecord | null = null;
    for (const u of staffGenderData.units) {
      if (u.unitType === 'district_office') {
        distUnit = u;
      } else {
        map.set(normalizeSchoolName(u.schoolName), u);
      }
    }
    return { staffUnitByNormName: map, districtOfficeGender: distUnit };
  }, [staffGenderData]);

  const staffGenderSummary = useMemo(() => {
    let male = 0;
    let female = 0;
    let matchedSchools = 0;
    const director = { male: 0, female: 0 };
    const deputy = { male: 0, female: 0 };
    const teacher = { male: 0, female: 0 };
    const byDistrict = new Map<
      string,
      {
        schools: number;
        male: number;
        female: number;
        total: number;
        director: { male: number; female: number };
        deputy: { male: number; female: number };
        teacher: { male: number; female: number };
      }
    >();

    for (const r of records) {
      const u = staffUnitByNormName.get(normalizeSchoolName(r.school_name));
      if (!u) continue;
      matchedSchools += 1;
      male += u.totalMale;
      female += u.totalFemale;
      director.male += u.director.male;
      director.female += u.director.female;
      deputy.male += u.deputy.male;
      deputy.female += u.deputy.female;
      teacher.male += u.teacher.male;
      teacher.female += u.teacher.female;
      const dKey = r.district || 'ไม่ระบุ';
      const prev = byDistrict.get(dKey) ?? {
        schools: 0,
        male: 0,
        female: 0,
        total: 0,
        director: { male: 0, female: 0 },
        deputy: { male: 0, female: 0 },
        teacher: { male: 0, female: 0 },
      };
      prev.schools += 1;
      prev.male += u.totalMale;
      prev.female += u.totalFemale;
      prev.total += u.totalMale + u.totalFemale;
      prev.director.male += u.director.male;
      prev.director.female += u.director.female;
      prev.deputy.male += u.deputy.male;
      prev.deputy.female += u.deputy.female;
      prev.teacher.male += u.teacher.male;
      prev.teacher.female += u.teacher.female;
      byDistrict.set(dKey, prev);
    }

    const total = male + female;
    const includeDistrictOffice =
      selectedDistrict === 'all' &&
      selectedSize === 'all' &&
      selectedType === 'all' &&
      selectedCriteriaFilter === 'all' &&
      districtOfficeGender !== null;

    const officeMale = includeDistrictOffice ? districtOfficeGender.totalMale : 0;
    const officeFemale = includeDistrictOffice ? districtOfficeGender.totalFemale : 0;

    return {
      sourcePeriod: staffGenderData.sourcePeriod,
      male,
      female,
      total,
      matchedSchools,
      totalSchools: records.length,
      malePct: total > 0 ? (male / total) * 100 : 0,
      femalePct: total > 0 ? (female / total) * 100 : 0,
      director,
      deputy,
      teacher,
      includeDistrictOffice,
      officeMale,
      officeFemale,
      officeAdmin: districtOfficeGender?.districtAdmin ?? { male: 0, female: 0 },
      officeSupervisor: districtOfficeGender?.supervisor ?? { male: 0, female: 0 },
      grandMale: male + officeMale,
      grandFemale: female + officeFemale,
      hasData: matchedSchools > 0 && total > 0,
      byDistrict,
    };
  }, [
    records,
    staffUnitByNormName,
    staffGenderData.sourcePeriod,
    districtOfficeGender,
    selectedDistrict,
    selectedSize,
    selectedType,
    selectedCriteriaFilter,
  ]);

  const sizeBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        students: number;
        male: number;
        female: number;
        staffMale: number;
        staffFemale: number;
        diff: number;
      }
    >();
    for (const r of records) {
      const key = r.school_size || 'ไม่ระบุ';
      const prev = map.get(key) ?? {
        count: 0,
        students: 0,
        male: 0,
        female: 0,
        staffMale: 0,
        staffFemale: 0,
        diff: 0,
      };
      prev.count += 1;
      prev.students += r.students_count;
      const bd =
        breakdownByCode.get(r.school_code) ??
        breakdownByName.get(normalizeSchoolName(r.school_name));
      if (bd) {
        prev.male += bd.total_male || 0;
        prev.female += bd.total_female || 0;
      }
      const su = staffUnitByNormName.get(normalizeSchoolName(r.school_name));
      if (su) {
        prev.staffMale += su.totalMale;
        prev.staffFemale += su.totalFemale;
      }
      prev.diff += r.diff_total;
      map.set(key, prev);
    }
    const order = ['ขนาดเล็ก', 'ขนาดกลาง', 'ขนาดใหญ่'];
    return Array.from(map.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [records, breakdownByCode, breakdownByName, staffUnitByNormName]);

  const featureBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      const key = r.special_feature || 'โรงเรียนทั่วไป (ไม่ระบุลักษณะพิเศษ)';
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [records]);

  const positionDeficitSummary = useMemo(() => {
    let dirSchools = 0;
    let dirSeats = 0;
    let depSchools = 0;
    let depSeats = 0;
    let teaSchools = 0;
    let teaSeats = 0;

    for (const r of records) {
      if (r.diff_director < 0) {
        dirSchools += 1;
        dirSeats += Math.abs(r.diff_director);
      }
      if (r.diff_deputy < 0) {
        depSchools += 1;
        depSeats += Math.abs(r.diff_deputy);
      }
      if (r.diff_teacher < 0) {
        teaSchools += 1;
        teaSeats += Math.abs(r.diff_teacher);
      }
    }

    return [
      { label: 'ขาดเกณฑ์ตำแหน่ง ผอ.', schools: dirSchools, seats: dirSeats },
      { label: 'ขาดเกณฑ์ตำแหน่ง รอง ผอ.', schools: depSchools, seats: depSeats },
      { label: 'ขาดเกณฑ์ตำแหน่ง ครูผู้สอน', schools: teaSchools, seats: teaSeats },
    ];
  }, [records]);

  const roleCounts = useMemo(() => {
    let deficit = 0;
    let surplus = 0;
    let vacant = 0;
    let retiring = 0;
    for (const r of records) {
      const m = getRoleMetrics(r, roleFilter);
      if (m.diff < 0) deficit += 1;
      else if (m.diff > 0) surplus += 1;
      if (m.vacant > 0) vacant += 1;
      if (m.retire > 0) retiring += 1;
    }
    return { deficit, surplus, vacant, retiring };
  }, [records, roleFilter]);

  const roleOptionCounts = useMemo(() => {
    const countFor = (role: PositionRoleFilter) => {
      let c = 0;
      for (const r of records) {
        const m = getRoleMetrics(r, role);
        if (priorityMode === 'deficit' && m.diff < 0) c += 1;
        else if (priorityMode === 'surplus' && m.diff > 0) c += 1;
        else if (priorityMode === 'vacant' && m.vacant > 0) c += 1;
        else if (priorityMode === 'vacant_director' && r.criteria_director > r.actual_director) c += 1;
        else if (priorityMode === 'retiring' && m.retire > 0) c += 1;
      }
      return c;
    };
    return {
      all: countFor('all'),
      director: countFor('director'),
      deputy: countFor('deputy'),
      teacher: countFor('teacher'),
    };
  }, [records, priorityMode]);

  const prioritySchools = useMemo(() => {
    if (priorityMode === 'deficit') {
      return [...records]
        .filter((r) => getRoleMetrics(r, roleFilter).diff < 0)
        .sort((a, b) => {
          const ma = getRoleMetrics(a, roleFilter);
          const mb = getRoleMetrics(b, roleFilter);
          return ma.diff - mb.diff || ma.diffPct - mb.diffPct;
        })
        .slice(0, roleFilter === 'all' ? 10 : 25);
    }
    if (priorityMode === 'surplus') {
      return [...records]
        .filter((r) => getRoleMetrics(r, roleFilter).diff > 0)
        .sort((a, b) => {
          const ma = getRoleMetrics(a, roleFilter);
          const mb = getRoleMetrics(b, roleFilter);
          return mb.diff - ma.diff || mb.diffPct - ma.diffPct;
        })
        .slice(0, roleFilter === 'all' ? 10 : 25);
    }
    if (priorityMode === 'vacant') {
      return [...records]
        .filter((r) => getRoleMetrics(r, roleFilter).vacant > 0)
        .sort(
          (a, b) =>
            getRoleMetrics(b, roleFilter).vacant - getRoleMetrics(a, roleFilter).vacant ||
            b.students_count - a.students_count
        );
    }
    if (priorityMode === 'vacant_director') {
      return [...records]
        .filter((r) => r.criteria_director > r.actual_director)
        .sort((a, b) => b.students_count - a.students_count)
        .slice(0, 10);
    }
    return [...records]
      .filter((r) => getRoleMetrics(r, roleFilter).retire > 0)
      .sort(
        (a, b) =>
          getRoleMetrics(b, roleFilter).retire - getRoleMetrics(a, roleFilter).retire ||
          a.post_retire_total - b.post_retire_total
      )
      .slice(0, roleFilter === 'all' ? 10 : 25);
  }, [records, priorityMode, roleFilter]);

  const activeRoleShortLabel =
    ROLE_FILTER_OPTIONS.find((opt) => opt.id === roleFilter)?.shortLabel ?? 'รวม';

  const maxDistrictCriteria = useMemo(
    () => Math.max(1, ...districtBreakdown.map((d) => Math.max(d.criteriaTotal, d.actualTotal))),
    [districtBreakdown]
  );

  const transferAdjMap = useMemo(
    () => buildTransferAdjustmentsMap(transfers),
    [transfers]
  );

  const baselineRecords = rawPeriodRecords ?? allPeriodRecords;

  const rawRecordByCode = useMemo(() => {
    const map = new Map<string, SchoolStaffingRecord>();
    for (const r of baselineRecords) {
      map.set(r.school_code, r);
    }
    return map;
  }, [baselineRecords]);

  const transferInsights = useMemo(() => {
    const totalSeats = transfers.reduce((s, t) => s + Math.max(0, t.quantity), 0);
    const fromSchoolSet = new Set(transfers.map((t) => t.fromSchoolCode));
    const toSchoolSet = new Set(transfers.map((t) => t.toSchoolCode));

    const preDeficitSchools = baselineRecords.filter((r) => r.diff_teacher < 0).length;
    const postDeficitSchools = baselineRecords.filter((r) => {
      const comp = computeOverallSchool(
        r,
        simOverrides[r.school_code],
        undefined,
        transferAdjMap.get(r.school_code)
      );
      return comp.diffTeacher < 0;
    }).length;

    const routes = transfers.map((t) => {
      const fromRec = rawRecordByCode.get(t.fromSchoolCode);
      const toRec = rawRecordByCode.get(t.toSchoolCode);
      const fromPost = fromRec
        ? computeOverallSchool(
            fromRec,
            simOverrides[t.fromSchoolCode],
            undefined,
            transferAdjMap.get(t.fromSchoolCode)
          )
        : null;
      const toPost = toRec
        ? computeOverallSchool(
            toRec,
            simOverrides[t.toSchoolCode],
            undefined,
            transferAdjMap.get(t.toSchoolCode)
          )
        : null;
      return {
        transfer: t,
        fromRec,
        toRec,
        fromPost,
        toPost,
      };
    });

    return {
      totalSeats,
      fromSchoolCount: fromSchoolSet.size,
      toSchoolCount: toSchoolSet.size,
      preDeficitSchools,
      postDeficitSchools,
      routes,
    };
  }, [transfers, baselineRecords, rawRecordByCode, transferAdjMap, simOverrides]);

  const postRetireMetrics = useMemo(() => {
    let retiringSchools = 0;
    let postRetireDeficitSchools = 0;
    let postRetireDeficitSeats = 0;
    for (const r of records) {
      if (r.retire_total > 0) retiringSchools += 1;
      if (r.post_retire_total < 0) {
        postRetireDeficitSchools += 1;
        postRetireDeficitSeats += Math.abs(r.post_retire_total);
      }
    }
    return {
      retiringSchools,
      postRetireDeficitSchools,
      postRetireDeficitSeats,
    };
  }, [records]);

  const consistencyAlert = useMemo(() => {
    if (allPeriodRecords.length === 0) return null;
    const totalJ18Paid = allPeriodRecords.reduce((s, r) => s + r.j18_paid_total, 0);
    const activePositionsCount = positionNumbers.filter(
      (p) =>
        p.unitType !== 'district_office' &&
        (p.category === 'director' || p.category === 'deputy' || p.category === 'teacher')
    ).length;
    const posDiff = positionNumbers.length > 0 ? totalJ18Paid - activePositionsCount : totalJ18Paid;

    let studentMismatchSchools = 0;
    if (studentBreakdowns && studentBreakdowns.length > 0) {
      const bdMap = new Map<string, number>();
      for (const b of studentBreakdowns) {
        bdMap.set(b.school_code, b.total_students);
      }
      for (const r of allPeriodRecords) {
        const bdTotal = bdMap.get(r.school_code);
        if (bdTotal !== undefined && bdTotal !== r.students_count) {
          studentMismatchSchools += 1;
        }
      }
    }

    const posIncomplete = positionNumbers.length === 0 || Math.abs(posDiff) > 0;
    if (!posIncomplete && studentMismatchSchools === 0) return null;

    return {
      hasPositionData: positionNumbers.length > 0,
      activePositionsCount,
      totalJ18Paid,
      posDiff,
      studentMismatchSchools,
    };
  }, [allPeriodRecords, positionNumbers, studentBreakdowns]);

  const totalForBar = Math.max(1, dimensionCounts.total);
  const deficitPct = (dimensionCounts.deficit / totalForBar) * 100;
  const balancedPct = (dimensionCounts.balanced / totalForBar) * 100;
  const surplusPct = (dimensionCounts.surplus / totalForBar) * 100;
  const realityTeacherTotal =
    summary.diffTeacher + summary.royalDecreeTeacher + summary.contractTeacher;
  const overallTotal =
    summary.diffTotal + summary.royalDecreeTeacher + summary.contractTeacher;
  const selectedPeriodLabel = useMemo(() => {
    const found = periods.find((p) => p.id === selectedPeriodId);
    return found ? `${found.month_label} ${found.buddhist_year}` : '';
  }, [periods, selectedPeriodId]);

  return (
    <div className="space-y-6">
      {/* Executive Key Takeaways + A4 Print */}
      <section
        aria-label="สรุปสำคัญสำหรับผู้บริหาร"
        className="rounded-lg border border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF]/90 via-white to-white p-5 sm:px-6 print:border-[#111827] print:bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-[#DBEAFE] pb-3.5 sm:flex-row sm:items-center sm:justify-between print:border-[#E5E7EB]">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <h1 className="text-base font-semibold text-[#111827]">
                สรุปภาพรวมผู้บริหาร · สพป.แม่ฮ่องสอน เขต 1
                {selectedPeriodLabel ? ` (${selectedPeriodLabel})` : ''}
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              สรุปสถานะอัตรากำลัง ผลกระทบหลังเกษียณ 1 ต.ค. และความคืบหน้าการตัดโอนตำแหน่งเพื่อช่วยโรงเรียนขาดแคลน
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-[#1E3A8A] bg-white px-3.5 py-2 text-xs font-medium text-[#1E3A8A] transition-colors hover:bg-[#EFF6FF] sm:self-auto print:hidden whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>พิมพ์สรุปผู้บริหาร (A4)</span>
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#E5E7EB] bg-white/90 px-3.5 py-3">
            <p className="text-xs font-medium text-[#6B7280]">1. ภาพรวมครูตาม จ.18 เทียบเกณฑ์</p>
            <p className={`mt-1 font-mono-num text-lg font-semibold ${getDiffToneClass(summary.diffTeacher)}`}>
              {formatSigned(summary.diffTeacher)} อัตรา ({getDiffLabel(summary.diffTeacher)})
            </p>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              ถ้ารวม พรก. และอัตราจ้าง สภาพจริงครูอยู่ที่{' '}
              <strong className={getDiffToneClass(realityTeacherTotal)}>
                {formatSigned(realityTeacherTotal)}
              </strong>{' '}
              อัตรา
            </p>
          </div>

          <div className="rounded-md border border-[#E5E7EB] bg-white/90 px-3.5 py-3">
            <p className="text-xs font-medium text-[#6B7280]">2. ผลกระทบหลังเกษียณ 1 ต.ค.</p>
            <p className="mt-1 font-mono-num text-lg font-semibold text-[#B45309]">
              เกษียณ {formatNumber(summary.retireTotal)} คน ({formatNumber(postRetireMetrics.retiringSchools)} ร.ร.)
            </p>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              หลังเกษียณจะมีโรงเรียนต่ำกว่าเกณฑ์{' '}
              <strong className="text-[#B91C1C]">
                {formatNumber(postRetireMetrics.postRetireDeficitSchools)} แห่ง
              </strong>{' '}
              (ขาดรวม {formatNumber(postRetireMetrics.postRetireDeficitSeats)} อัตรา)
            </p>
          </div>

          <div className="rounded-md border border-[#E5E7EB] bg-white/90 px-3.5 py-3">
            <p className="text-xs font-medium text-[#6B7280]">3. อัตราว่าง จ.18 ที่พร้อมจัดสรร</p>
            <p className="mt-1 font-mono-num text-lg font-semibold text-[#15803D]">
              ว่าง {formatNumber(summary.vacantTotal)} อัตรา ({formatNumber(summary.vacantSchools)} ร.ร.)
            </p>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              ครูผู้สอน {formatNumber(summary.vacantTeacher)} · ผอ. {formatNumber(summary.vacantDirector)} · รอง{' '}
              {formatNumber(summary.vacantDeputy)}
            </p>
          </div>

          <div className="rounded-md border border-[#E5E7EB] bg-white/90 px-3.5 py-3">
            <p className="text-xs font-medium text-[#6B7280]">4. การตัดโอนตำแหน่งในงวดนี้</p>
            {transfers.length > 0 ? (
              <>
                <p className="mt-1 font-mono-num text-lg font-semibold text-[#1E3A8A]">
                  ตัดโอน {formatNumber(transferInsights.totalSeats)} อัตรา ({formatNumber(transfers.length)} รายการ)
                </p>
                <p className="mt-0.5 text-xs text-[#4B5563]">
                  จาก {formatNumber(transferInsights.fromSchoolCount)} ต้นทาง →{' '}
                  {formatNumber(transferInsights.toSchoolCount)} ปลายทาง (ร.ร.ขาดครู {transferInsights.preDeficitSchools} ➔{' '}
                  {transferInsights.postDeficitSchools} แห่ง)
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-base font-semibold text-[#4B5563]">ยังไม่มีรายการตัดโอน</p>
                <p className="mt-0.5 text-xs text-[#6B7280]">
                  เจ้าหน้าที่สามารถบันทึกการตัดโอนได้ที่เมนู ตารางอัตรากำลัง
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Subtle Data Consistency Alert */}
      {consistencyAlert && (
        <div className="flex flex-col gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E] sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">แจ้งเตือนความสอดคล้องของข้อมูล (Data Check)</p>
              <p>
                {!consistencyAlert.hasPositionData
                  ? `ยังไม่ได้นำเข้าทะเบียนตำแหน่งเลขที่จากบัญชีถือจ่าย (ตาม จ.18 มี ${formatNumber(
                      consistencyAlert.totalJ18Paid
                    )} อัตรา)`
                  : consistencyAlert.posDiff !== 0
                    ? `ทะเบียนตำแหน่งเลขที่ (${formatNumber(
                        consistencyAlert.activePositionsCount
                      )} รายการ) ต่างจากบัญชีถือจ่าย จ.18 (${formatNumber(
                        consistencyAlert.totalJ18Paid
                      )} อัตรา) อยู่ ${formatNumber(Math.abs(consistencyAlert.posDiff))} อัตรา`
                    : null}
                {(!consistencyAlert.hasPositionData || consistencyAlert.posDiff !== 0) &&
                consistencyAlert.studentMismatchSchools > 0
                  ? ' · '
                  : ''}
                {consistencyAlert.studentMismatchSchools > 0
                  ? `จำนวนนักเรียน SchoolMIS ต่างจากไฟล์ จ.18 อยู่ ${formatNumber(
                      consistencyAlert.studentMismatchSchools
                    )} โรงเรียน`
                  : ''}
              </p>
            </div>
          </div>
          {onNavigateToOverallTransfers && (
            <button
              type="button"
              onClick={onNavigateToOverallTransfers}
              className="self-start font-semibold text-[#92400E] underline hover:text-[#78350F] sm:self-auto whitespace-nowrap shrink-0"
            >
              ตรวจสอบในตารางอัตรากำลัง →
            </button>
          )}
        </div>
      )}
      {/* Linked Quick Criteria Filter Bar */}
      <section
        aria-label="ตัวเลือกโรงเรียนเกินเกณฑ์และต่ำกว่าเกณฑ์"
        className="flex flex-col gap-3 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 print:hidden"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[#374151] mr-1">
            เลือกกลุ่มสถานะเกณฑ์ (เชื่อมทั้งระบบ):
          </span>
          <button
            type="button"
            onClick={() => onSelectCriteriaFilter('all')}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              selectedCriteriaFilter === 'all'
                ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                : 'border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            ทั้งหมด ({formatNumber(dimensionCounts.total)})
          </button>
          <button
            type="button"
            onClick={() =>
              onSelectCriteriaFilter(selectedCriteriaFilter === 'surplus' ? 'all' : 'surplus')
            }
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              selectedCriteriaFilter === 'surplus'
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1]'
            }`}
          >
            เกินเกณฑ์ ({formatNumber(dimensionCounts.surplus)})
          </button>
          <button
            type="button"
            onClick={() =>
              onSelectCriteriaFilter(selectedCriteriaFilter === 'deficit' ? 'all' : 'deficit')
            }
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              selectedCriteriaFilter === 'deficit'
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
            }`}
          >
            ต่ำกว่าเกณฑ์ ({formatNumber(dimensionCounts.deficit)})
          </button>
          <button
            type="button"
            onClick={() =>
              onSelectCriteriaFilter(selectedCriteriaFilter === 'balanced' ? 'all' : 'balanced')
            }
            className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              selectedCriteriaFilter === 'balanced'
                ? 'border-[#374151] bg-[#374151] text-white'
                : 'border-[#E5E7EB] bg-[#F9FAFB] text-[#4B5563] hover:bg-[#F3F4F6]'
            }`}
          >
            พอดีเกณฑ์ ({formatNumber(dimensionCounts.balanced)})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          {selectedCriteriaFilter !== 'all' && (
            <span className="text-xs font-medium text-[#4B5563]">
              กำลังแสดง: <strong className="text-[#111827]">{getCriteriaFilterLabel(selectedCriteriaFilter)}</strong>{' '}
              ({formatNumber(records.length)} แห่ง)
            </span>
          )}
          <button
            type="button"
            onClick={onNavigateToSchools}
            className="inline-flex items-center gap-1 font-medium text-[#1E3A8A] hover:underline whitespace-nowrap"
          >
            <span>ดูรายชื่อในตาราง</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4-Column Hairline KPI Strip */}
      <section
        aria-label="สรุปตัวชี้วัดหลัก"
        className="grid grid-cols-1 divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-r lg:border-b-0 lg:border-r-0 border-[#E5E7EB]">
          <p className="text-sm font-medium text-[#6B7280]">โรงเรียนและนักเรียน</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-3xl font-semibold tracking-tight text-[#111827]">
              {formatNumber(summary.totalSchools)}
            </span>
            <span className="text-sm text-[#6B7280]">แห่ง</span>
          </div>
          <p className="mt-2 text-sm text-[#4B5563] tabular-nums">
            {formatNumber(summary.totalStudents)} นักเรียน · {formatNumber(summary.totalClassrooms)} ห้องเรียน
          </p>
          {genderSummary.hasData && (
            <div className="mt-2 space-y-1 border-t border-[#F3F4F6] pt-2 text-xs tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span className="font-medium text-[#1D4ED8]">
                  ชาย {formatNumber(genderSummary.male)}{' '}
                  <span className="font-normal text-[#6B7280]">
                    ({genderSummary.malePct.toFixed(1)}%)
                  </span>
                </span>
                <span className="font-medium text-[#BE185D]">
                  หญิง {formatNumber(genderSummary.female)}{' '}
                  <span className="font-normal text-[#6B7280]">
                    ({genderSummary.femalePct.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                <div
                  className="bg-[#2563EB]"
                  style={{ width: `${genderSummary.malePct}%` }}
                  title={`นักเรียนชาย ${formatNumber(genderSummary.male)} คน`}
                />
                <div
                  className="bg-[#EC4899]"
                  style={{ width: `${genderSummary.femalePct}%` }}
                  title={`นักเรียนหญิง ${formatNumber(genderSummary.female)} คน`}
                />
              </div>
              <div className="text-[10px] text-[#9CA3AF]">
                ข้อมูลชาย/หญิงจาก SchoolMIS ({formatNumber(genderSummary.matchedSchools)}/{formatNumber(genderSummary.totalSchools)} แห่ง)
              </div>
            </div>
          )}
        </div>

        <div className="p-5 sm:border-b lg:border-b-0 border-[#E5E7EB]">
          <p className="text-sm font-medium text-[#6B7280]">ครูมีตัวจริง / เกณฑ์ ก.ค.ศ.</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-3xl font-semibold tracking-tight text-[#111827]">
              {formatNumber(summary.actualTotal)}
            </span>
            <span className="font-mono-num text-base text-[#6B7280]">
              / {formatNumber(summary.criteriaTotal)}
            </span>
          </div>
          <p className="mt-2 text-sm text-[#4B5563] tabular-nums">
            จ.18 ถือจ่าย {formatNumber(summary.j18PaidTotal)} ·{' '}
            <span className={summary.vacantTotal > 0 ? 'font-medium text-[#15803D]' : ''}>
              ตำแหน่งว่าง {formatNumber(summary.vacantTotal)} อัตรา
            </span>
          </p>
          {staffGenderSummary.hasData && (
            <div className="mt-2 space-y-1 border-t border-[#F3F4F6] pt-2 text-xs tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                <span className="font-medium text-[#1D4ED8]">
                  ชาย {formatNumber(staffGenderSummary.male)}{' '}
                  <span className="font-normal text-[#6B7280]">
                    ({staffGenderSummary.malePct.toFixed(1)}%)
                  </span>
                </span>
                <span className="font-medium text-[#BE185D]">
                  หญิง {formatNumber(staffGenderSummary.female)}{' '}
                  <span className="font-normal text-[#6B7280]">
                    ({staffGenderSummary.femalePct.toFixed(1)}%)
                  </span>
                </span>
              </div>
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                <div
                  className="bg-[#2563EB]"
                  style={{ width: `${staffGenderSummary.malePct}%` }}
                  title={`ข้าราชการชาย ${formatNumber(staffGenderSummary.male)} คน`}
                />
                <div
                  className="bg-[#EC4899]"
                  style={{ width: `${staffGenderSummary.femalePct}%` }}
                  title={`ข้าราชการหญิง ${formatNumber(staffGenderSummary.female)} คน`}
                />
              </div>
              <div className="text-[10px] text-[#9CA3AF]">
                ข้าราชการในโรงเรียน ({formatNumber(staffGenderSummary.matchedSchools)}/{formatNumber(staffGenderSummary.totalSchools)} แห่ง)
              </div>
            </div>
          )}
        </div>

        <div className="relative p-5 sm:border-r lg:border-r-0 border-[#E5E7EB]">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-medium text-[#6B7280]">ดุลอัตรากำลัง (จ.18 เทียบเกณฑ์)</p>
            <button
              type="button"
              onClick={() => setOpenTooltip((prev) => (prev === 'diff' ? null : 'diff'))}
              title="ดุล จ.18 = (คนครองจริง + ตำแหน่งว่าง จ.18) − เกณฑ์ ก.ค.ศ."
              aria-label="คำอธิบายสูตรดุลอัตรากำลัง"
              className="text-[#9CA3AF] hover:text-[#1E3A8A] print:hidden"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {openTooltip === 'diff' && (
            <div className="mt-1.5 rounded border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] text-[#1E3A8A]">
              <strong>สูตรคำนวณ:</strong> ดุล จ.18 = บัญชีถือจ่าย จ.18 (คนครอง + อัตราว่าง) ลบด้วย เกณฑ์ ก.ค.ศ. (ว23)
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span
              className={`font-mono-num text-3xl font-semibold tracking-tight ${getDiffToneClass(
                summary.diffTotal
              )}`}
            >
              {formatSigned(summary.diffTotal)}
            </span>
            <span className={`font-mono-num text-sm font-medium ${getDiffToneClass(summary.diffTotal)}`}>
              ({formatPercent(summary.diffTeacherPct)}) · {getDiffLabel(summary.diffTotal)}
            </span>
          </div>
          <p className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-sm tabular-nums">
            <span className={getDiffToneClass(summary.diffDirector)}>
              ผอ. {formatSigned(summary.diffDirector)}
            </span>
            <span className="text-[#D1D5DB]">·</span>
            <span className={getDiffToneClass(summary.diffDeputy)}>
              รอง ผอ. {formatSigned(summary.diffDeputy)}
            </span>
            <span className="text-[#D1D5DB]">·</span>
            <span className={getDiffToneClass(summary.diffTeacher)}>
              ครู {formatSigned(summary.diffTeacher)}
            </span>
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-[#F3F4F6] pt-1.5 text-xs text-[#4B5563] tabular-nums">
            <span>สภาพจริงครู</span>
            <button
              type="button"
              onClick={() => setOpenTooltip((prev) => (prev === 'reality' ? null : 'reality'))}
              title="สภาพจริงครู = ดุลครู จ.18 + ครู พรก. + ครูอัตราจ้าง (สะท้อนกำลังสอนจริงหน้างาน)"
              aria-label="คำอธิบายสภาพจริงครู"
              className="text-[#9CA3AF] hover:text-[#1E3A8A] print:hidden"
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
            </button>
            <span className={`font-semibold ${getDiffToneClass(realityTeacherTotal)}`}>
              {formatSigned(realityTeacherTotal)}
            </span>
            <span>· สภาพรวมทั้งหมด</span>
            <button
              type="button"
              onClick={() => setOpenTooltip((prev) => (prev === 'overall' ? null : 'overall'))}
              title="สภาพรวมทั้งหมด = ดุลรวม (ผอ.+รอง+ครู) + พรก. + อัตราจ้าง"
              aria-label="คำอธิบายสภาพรวมทั้งหมด"
              className="text-[#9CA3AF] hover:text-[#1E3A8A] print:hidden"
            >
              <HelpCircle className="h-3 w-3" aria-hidden="true" />
            </button>
            <span className={`font-semibold ${getDiffToneClass(overallTotal)}`}>
              {formatSigned(overallTotal)}
            </span>
          </p>
          {(openTooltip === 'reality' || openTooltip === 'overall') && (
            <div className="mt-1.5 rounded border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] text-[#1E3A8A]">
              {openTooltip === 'reality'
                ? 'สภาพจริงครู = ดุลครูตาม จ.18 + ครู พรก. + ครูอัตราจ้าง เพื่อดูจำนวนผู้สอนจริงเทียบเกณฑ์'
                : 'สภาพรวมทั้งหมด = ดุลรวมทุกตำแหน่ง (ผอ. + รอง + ครู) + ครู พรก. + ครูอัตราจ้าง'}
            </div>
          )}
        </div>

        <div className="p-5">
          <p className="text-sm font-medium text-[#6B7280]">ครูอัตราจ้าง พรก. และเกษียณ</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-3xl font-semibold tracking-tight text-[#111827]">
              {formatNumber(summary.contractTeacher + summary.royalDecreeTeacher)}
            </span>
            <span className="text-sm text-[#6B7280]">อัตราเสริม</span>
          </div>
          <p className="mt-2 text-sm text-[#4B5563] tabular-nums">
            อัตราจ้าง {formatNumber(summary.contractTeacher)} · พรก. {formatNumber(summary.royalDecreeTeacher)} · เกษียณ{' '}
            {formatNumber(summary.retireTotal)}
          </p>
        </div>
      </section>

      {/* Civil Servant Gender Breakdown Section (Anonymous Aggregated from Payroll J.18) */}
      {staffGenderSummary.hasData && (
        <section
          aria-label="สรุปข้าราชการครูและบุคลากร แยกชาย หญิง"
          className="rounded-lg border border-[#E5E7EB] bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] px-5 py-3.5 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                ข้าราชการครูและบุคลากรทางการศึกษา (แยกชาย – หญิง)
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">
                สรุปยอดรวมจากบัญชีถือจ่าย จ.18 ({staffGenderSummary.sourcePeriod}) · แสดงเฉพาะจำนวนรวม ไม่เก็บหรือแสดงข้อมูลส่วนบุคคล
              </p>
            </div>
            <div className="text-xs font-mono-num text-[#374151] tabular-nums">
              ในโรงเรียน{' '}
              <strong className="text-[#1D4ED8]">
                ชาย {formatNumber(staffGenderSummary.male)}
              </strong>{' '}
              ·{' '}
              <strong className="text-[#BE185D]">
                หญิง {formatNumber(staffGenderSummary.female)}
              </strong>{' '}
              (รวม {formatNumber(staffGenderSummary.total)} คน)
              {staffGenderSummary.includeDistrictOffice && (
                <span className="ml-2 text-[#6B7280]">
                  · รวม สพป./ศน. ชาย {formatNumber(staffGenderSummary.grandMale)} / หญิง{' '}
                  {formatNumber(staffGenderSummary.grandFemale)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#E5E7EB] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x text-xs tabular-nums">
            {[
              {
                key: 'dir',
                label: 'ผู้อำนวยการสถานศึกษา',
                male: staffGenderSummary.director.male,
                female: staffGenderSummary.director.female,
              },
              {
                key: 'dep',
                label: 'รองผู้อำนวยการสถานศึกษา',
                male: staffGenderSummary.deputy.male,
                female: staffGenderSummary.deputy.female,
              },
              {
                key: 'tea',
                label: 'ครู / ครูผู้ช่วย',
                male: staffGenderSummary.teacher.male,
                female: staffGenderSummary.teacher.female,
              },
              {
                key: 'office',
                label: staffGenderSummary.includeDistrictOffice
                  ? 'สพป. / ศึกษานิเทศก์'
                  : 'รวมข้าราชการในโรงเรียน',
                male: staffGenderSummary.includeDistrictOffice
                  ? staffGenderSummary.officeMale
                  : staffGenderSummary.male,
                female: staffGenderSummary.includeDistrictOffice
                  ? staffGenderSummary.officeFemale
                  : staffGenderSummary.female,
                sub: staffGenderSummary.includeDistrictOffice
                  ? `ผู้บริหาร สพป. ช ${staffGenderSummary.officeAdmin.male}/ญ ${staffGenderSummary.officeAdmin.female} · ศน. ช ${staffGenderSummary.officeSupervisor.male}/ญ ${staffGenderSummary.officeSupervisor.female}`
                  : `${formatNumber(staffGenderSummary.matchedSchools)} โรงเรียนตามตัวกรอง`,
              },
            ].map((item) => {
              const sum = item.male + item.female;
              const mPct = sum > 0 ? (item.male / sum) * 100 : 0;
              const fPct = sum > 0 ? (item.female / sum) * 100 : 0;
              return (
                <div key={item.key} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#374151]">{item.label}</span>
                    <span className="font-mono-num text-[#6B7280]">{formatNumber(sum)} คน</span>
                  </div>
                  <div className="flex items-center justify-between font-mono-num text-sm">
                    <span className="font-semibold text-[#1D4ED8]">
                      ช {formatNumber(item.male)}{' '}
                      <span className="text-[11px] font-normal text-[#6B7280]">
                        ({mPct.toFixed(0)}%)
                      </span>
                    </span>
                    <span className="font-semibold text-[#BE185D]">
                      ญ {formatNumber(item.female)}{' '}
                      <span className="text-[11px] font-normal text-[#6B7280]">
                        ({fPct.toFixed(0)}%)
                      </span>
                    </span>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                    <div className="bg-[#2563EB]" style={{ width: `${mPct}%` }} />
                    <div className="bg-[#EC4899]" style={{ width: `${fPct}%` }} />
                  </div>
                  {'sub' in item && item.sub && (
                    <div className="text-[10px] text-[#6B7280]">{item.sub}</div>
                  )}
                </div>
              );
            })}
          </div>

          {staffGenderSummary.byDistrict.size > 0 && (
            <div className="border-t border-[#E5E7EB] p-4 sm:px-6 sm:py-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#374151]">
                  แยกตามอำเภอ (คลิกการ์ดเพื่อกรองอำเภอ)
                </span>
                {selectedDistrict !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectDistrict('all')}
                    className="text-xs font-medium text-[#1E3A8A] hover:underline"
                  >
                    แสดงทุกอำเภอ
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from(staffGenderSummary.byDistrict.entries())
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([dist, info]) => {
                    const isSelected = selectedDistrict === dist;
                    const mPct = info.total > 0 ? (info.male / info.total) * 100 : 0;
                    const fPct = info.total > 0 ? (info.female / info.total) * 100 : 0;

                    return (
                      <button
                        key={dist}
                        type="button"
                        onClick={() => onSelectDistrict(isSelected ? 'all' : dist)}
                        className={`flex flex-col rounded-lg border p-3.5 text-left transition-colors tabular-nums ${
                          isSelected
                            ? 'border-[#1E3A8A] bg-[#EFF6FF]/60 ring-1 ring-[#1E3A8A]'
                            : 'border-[#E5E7EB] bg-[#F9FAFB]/50 hover:border-[#93C5FD] hover:bg-white'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[#111827]">
                            อ.{dist}
                          </span>
                          <span className="font-mono-num text-xs text-[#6B7280] whitespace-nowrap">
                            {formatNumber(info.total)} คน
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-sm font-mono-num">
                            <span className="font-semibold text-[#1D4ED8]">
                              ช {formatNumber(info.male)}{' '}
                              <span className="text-[11px] font-normal text-[#6B7280]">
                                ({mPct.toFixed(0)}%)
                              </span>
                            </span>
                            <span className="font-semibold text-[#BE185D]">
                              ญ {formatNumber(info.female)}{' '}
                              <span className="text-[11px] font-normal text-[#6B7280]">
                                ({fPct.toFixed(0)}%)
                              </span>
                            </span>
                          </div>
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                            <div className="bg-[#2563EB]" style={{ width: `${mPct}%` }} />
                            <div className="bg-[#EC4899]" style={{ width: `${fPct}%` }} />
                          </div>
                          <div className="text-[11px] text-[#6B7280]">
                            {formatNumber(info.schools)} โรงเรียน
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Vacant Positions Summary Panel (J.18 Paid minus Actual) */}
      <section
        aria-label="สรุปตำแหน่งว่างตามบัญชีถือจ่าย"
        className="rounded-lg border border-[#E5E7EB] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] px-5 py-3.5 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              สรุปตำแหน่งว่าง (จ.18 บัญชีถือจ่าย − คนครองจริง)
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              คำนวณจากอัตราที่มีในบัญชีถือจ่าย (จ.18) แต่ยังไม่มีผู้ดำรงตำแหน่งจริงในแต่ละโรงเรียน
            </p>
          </div>
          {summary.vacantSchools > 0 && (
            <button
              type="button"
              onClick={() => {
                setPriorityMode('vacant');
                document
                  .getElementById('priority-schools-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D] hover:underline whitespace-nowrap shrink-0"
            >
              <span>ดูรายชื่อ {formatNumber(summary.vacantSchools)} โรงเรียนที่มีตำแหน่งว่าง</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 divide-y divide-[#E5E7EB] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          <div className="px-5 py-4 sm:border-b sm:border-r lg:border-b-0 lg:border-r-0 border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">ตำแหน่งว่างรวมทั้งหมด</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={`font-mono-num text-2xl font-semibold ${
                  summary.vacantTotal > 0 ? 'text-[#15803D]' : 'text-[#111827]'
                }`}
              >
                {formatNumber(summary.vacantTotal)}
              </span>
              <span className="text-sm text-[#6B7280]">
                อัตรา · {formatNumber(summary.vacantSchools)} โรงเรียน
              </span>
            </div>
          </div>
          <div className="px-5 py-4 sm:border-b lg:border-b-0 border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">ว่างตำแหน่ง ผอ.</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono-num text-2xl font-semibold text-[#111827]">
                {formatNumber(summary.vacantDirector)}
              </span>
              <span className="text-sm text-[#6B7280]">
                อัตรา · {formatNumber(summary.vacantDirectorByJ18Schools)} แห่ง
              </span>
            </div>
          </div>
          <div className="px-5 py-4 sm:border-r lg:border-r-0 border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">ว่างตำแหน่ง รอง ผอ.</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono-num text-2xl font-semibold text-[#111827]">
                {formatNumber(summary.vacantDeputy)}
              </span>
              <span className="text-sm text-[#6B7280]">
                อัตรา · {formatNumber(summary.vacantDeputyByJ18Schools)} แห่ง
              </span>
            </div>
          </div>
          <div className="px-5 py-4">
            <p className="text-sm text-[#6B7280]">ว่างตำแหน่ง ครูผู้สอน</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span
                className={`font-mono-num text-2xl font-semibold ${
                  summary.vacantTeacher > 0 ? 'text-[#15803D]' : 'text-[#111827]'
                }`}
              >
                {formatNumber(summary.vacantTeacher)}
              </span>
              <span className="text-sm text-[#6B7280]">
                อัตรา · {formatNumber(summary.vacantTeacherByJ18Schools)} แห่ง
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Origin -> Destination Position Transfers Section */}
      <section
        aria-label="สรุปการตัดโอนตำแหน่งจากโรงเรียนต้นทางไปโรงเรียนปลายทาง"
        className="rounded-lg border border-[#E5E7EB] bg-white"
      >
        <div className="flex flex-col gap-2.5 border-b border-[#F3F4F6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#111827]">
                สรุปการตัดโอนตำแหน่ง (โรงเรียนต้นทาง → โรงเรียนปลายทาง)
              </h2>
              {transfers.length > 0 && (
                <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono-num text-xs font-semibold text-[#1E3A8A]">
                  {formatNumber(transfers.length)} รายการ · {formatNumber(transferInsights.totalSeats)} อัตรา
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              แสดงเส้นทางการตัดโอนอัตรากำลังระหว่างโรงเรียน พร้อมผลต่างดุลครู (ก่อนตัดโอน ➔ หลังตัดโอน) และหมายเหตุ
            </p>
          </div>
          {onNavigateToOverallTransfers && (
            <button
              type="button"
              onClick={onNavigateToOverallTransfers}
              className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-[#1E3A8A] hover:underline sm:self-auto print:hidden whitespace-nowrap shrink-0"
            >
              <span>จัดการตัดโอนในตารางอัตรากำลัง</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {transferInsights.routes.length === 0 ? (
          <div className="px-6 py-5 text-sm text-[#6B7280]">
            ยังไม่มีรายการตัดโอนตำแหน่งในงวดนี้ — เมื่อเจ้าหน้าที่บันทึกการตัดโอน ระบบจะแสดงคู่โรงเรียนต้นทาง → ปลายทาง และผลกระทบต่ออัตรากำลังที่หน้านี้โดยอัตโนมัติ
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-xs text-[#6B7280]">
                  <th className="py-2.5 pl-6 pr-3 font-medium">โรงเรียนต้นทาง (ตัดโอนออก)</th>
                  <th className="px-3 py-2.5 font-medium">ประเภท / จำนวน / ตำแหน่งเลขที่</th>
                  <th className="px-3 py-2.5 font-medium">โรงเรียนปลายทาง (รับโอนเข้า)</th>
                  <th className="py-2.5 pl-3 pr-6 font-medium">หมายเหตุประกอบมติ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {transferInsights.routes.map(({ transfer: t, fromRec, toRec, fromPost, toPost }) => (
                  <tr key={t.id} className="align-top transition-colors hover:bg-[#F9FAFB]">
                    <td className="py-3 pl-6 pr-3">
                      {t.fromSchoolCode === EXTERNAL_DISTRICT_CODE ? (
                        <div>
                          <span className="inline-block rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#065F46]">
                            รับโอนจากเขตอื่น
                          </span>
                          <div className="mt-0.5 font-semibold text-[#065F46]">
                            {t.fromSchoolName}
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => fromRec && onSelectSchool(fromRec)}
                            disabled={!fromRec}
                            className="text-left font-semibold text-[#B91C1C] hover:underline disabled:no-underline"
                          >
                            {t.fromSchoolName}
                          </button>
                          {fromRec && fromPost && (
                            <div className="mt-0.5 font-mono-num text-xs text-[#6B7280]">
                              อ.{fromRec.district} · ดุลครู{' '}
                              <span className={getDiffToneClass(fromRec.diff_teacher)}>
                                {formatSigned(fromRec.diff_teacher)}
                              </span>{' '}
                              ➔{' '}
                              <span className={`font-semibold ${getDiffToneClass(fromPost.diffTeacher)}`}>
                                {formatSigned(fromPost.diffTeacher)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="inline-flex items-center gap-1.5 rounded border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1E3A8A]">
                        <span>{TRANSFER_POSITION_LABELS[t.positionType]}</span>
                        <span className="font-mono-num">{formatNumber(t.quantity)} อัตรา</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      {((t.positionNumbers && t.positionNumbers.length > 0) ||
                        (t.directPayNumbers && t.directPayNumbers.length > 0)) && (
                        <div className="mt-1 font-mono-num text-[11px] text-[#4B5563]">
                          {t.positionNumbers && t.positionNumbers.length > 0 && (
                            <div>เลขที่: {t.positionNumbers.join(', ')}</div>
                          )}
                          {t.directPayNumbers && t.directPayNumbers.length > 0 && (
                            <div>จ่ายตรง: {t.directPayNumbers.join(', ')}</div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {t.toSchoolCode === EXTERNAL_DISTRICT_CODE ? (
                        <div>
                          <span className="inline-block rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
                            โอนไปเขตอื่น
                          </span>
                          <div className="mt-0.5 font-semibold text-[#92400E]">
                            {t.toSchoolName}
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => toRec && onSelectSchool(toRec)}
                            disabled={!toRec}
                            className="text-left font-semibold text-[#15803D] hover:underline disabled:no-underline"
                          >
                            {t.toSchoolName}
                          </button>
                          {toRec && toPost && (
                            <div className="mt-0.5 font-mono-num text-xs text-[#6B7280]">
                              อ.{toRec.district} · ดุลครู{' '}
                              <span className={getDiffToneClass(toRec.diff_teacher)}>
                                {formatSigned(toRec.diff_teacher)}
                              </span>{' '}
                              ➔{' '}
                              <span className={`font-semibold ${getDiffToneClass(toPost.diffTeacher)}`}>
                                {formatSigned(toPost.diffTeacher)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-xs text-[#4B5563]">
                      {t.note || <span className="text-[#9CA3AF]">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recharts Historical Teacher Trend Line Chart */}
      <TeacherTrendChart
        periods={periods}
        selectedPeriodId={selectedPeriodId}
        currentPeriodRecords={allPeriodRecords}
        selectedDistrict={selectedDistrict}
        selectedSize={selectedSize}
        selectedType={selectedType}
        selectedCriteriaFilter={selectedCriteriaFilter}
        onSelectPeriod={onSelectPeriod}
      />

      {/* Recharts Actual vs Criteria per District */}
      <DistrictComparisonChart
        districts={districtBreakdown}
        selectedDistrict={selectedDistrict}
        onSelectDistrict={onSelectDistrict}
      />

      {/* Recharts Position-by-District Deficit/Surplus Visualization */}
      <DistrictPositionChart
        districts={districtBreakdown}
        selectedDistrict={selectedDistrict}
        onSelectDistrict={onSelectDistrict}
      />

      {/* Recharts Pie Charts: School Size & Type Distribution */}
      <SchoolDistributionCharts records={records} />

      {/* Main Analytical Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* District Breakdown */}
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F3F4F6] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                สรุปอัตรากำลังรายอำเภอ
              </h2>
              <p className="mt-0.5 text-sm text-[#6B7280]">
                เปรียบเทียบคนครองจริงกับเกณฑ์ ก.ค.ศ. (คลิกชื่ออำเภอเพื่อกรองข้อมูล)
              </p>
            </div>
            {selectedDistrict !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectDistrict('all')}
                className="text-sm font-medium text-[#1E3A8A] hover:underline"
              >
                แสดงทุกอำเภอ
              </button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {districtBreakdown.map((d) => {
              const actualWidth = (d.actualTotal / maxDistrictCriteria) * 100;
              const criteriaWidth = (d.criteriaTotal / maxDistrictCriteria) * 100;
              const isSelected = selectedDistrict === d.district;

              return (
                <button
                  key={d.district}
                  type="button"
                  onClick={() =>
                    onSelectDistrict(isSelected ? 'all' : d.district)
                  }
                  className={`block w-full rounded-md border p-4 text-left transition-colors duration-150 ${
                    isSelected
                      ? 'border-[#1E3A8A] bg-[#F8FAFC]'
                      : 'border-[#F3F4F6] bg-white hover:border-[#D1D5DB] hover:bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-[15px] font-semibold text-[#111827]">
                        อ.{d.district}
                      </span>
                      <span className="text-sm text-[#6B7280] tabular-nums">
                        {formatNumber(d.schools)} ร.ร. · {formatNumber(d.students)} นร.
                        {(() => {
                          const gd = genderSummary.byDistrict.get(d.district);
                          const sd = staffGenderSummary.byDistrict.get(d.district);
                          return (
                            <>
                              {gd && gd.total > 0 && (
                                <span className="ml-1.5 text-xs">
                                  (<span className="text-[#1D4ED8]">ช {formatNumber(gd.male)}</span> /{' '}
                                  <span className="text-[#BE185D]">ญ {formatNumber(gd.female)}</span>)
                                </span>
                              )}
                              {sd && sd.total > 0 && (
                                <span className="ml-1.5 text-xs">
                                  · ขรก. <span className="text-[#1D4ED8]">ช {formatNumber(sd.male)}</span> /{' '}
                                  <span className="text-[#BE185D]">ญ {formatNumber(sd.female)}</span>
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2.5 font-mono-num text-sm">
                      <span className="text-[#4B5563]">
                        คนครอง {formatNumber(d.actualTotal)} / เกณฑ์ {formatNumber(d.criteriaTotal)}
                      </span>
                      <span className={`font-semibold ${getDiffToneClass(d.diffTotal)}`}>
                        {formatSigned(d.diffTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Minimalist Precision Comparative Track */}
                  <div className="mt-3 space-y-2">
                    <div className="relative h-2.5 w-full overflow-hidden rounded-sm bg-[#F3F4F6]">
                      <div
                        className="absolute inset-y-0 left-0 bg-[#D1D5DB]"
                        style={{ width: `${Math.min(100, criteriaWidth)}%` }}
                        title={`เกณฑ์ ก.ค.ศ. ${d.criteriaTotal}`}
                      />
                      <div
                        className="absolute inset-y-0 left-0 bg-[#1E3A8A]"
                        style={{ width: `${Math.min(100, actualWidth)}%` }}
                        title={`ครูมีตัวจริง ${d.actualTotal}`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#6B7280] tabular-nums">
                      <span>
                        ขาด {d.deficitSchools} · พอดี {d.balancedSchools} · เกิน {d.surplusSchools} โรงเรียน
                        {d.vacantTotal > 0 && (
                          <span className="ml-2 font-medium text-[#15803D]">
                            · ว่าง {formatNumber(d.vacantTotal)} อัตรา
                          </span>
                        )}
                      </span>
                      <span>
                        ผอ. {formatSigned(d.diffDirector)} · รอง {formatSigned(d.diffDeputy)} · ครู {formatSigned(d.diffTeacher)} ·{' '}
                        <span className={`font-medium ${getDiffToneClass(d.diffTotal + d.contractAndRoyal)}`}>
                          สภาพรวม {formatSigned(d.diffTotal + d.contractAndRoyal)}
                        </span>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-[#F3F4F6] pt-3.5 text-[13px] text-[#6B7280]">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 bg-[#1E3A8A]" aria-hidden="true" />
              ครูมีตัวจริง (คนครอง)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2.5 w-3.5 bg-[#D1D5DB]" aria-hidden="true" />
              เกณฑ์ ก.ค.ศ.
            </span>
          </div>
        </section>

        {/* Right Column: School Status & Structure */}
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="border-b border-[#F3F4F6] pb-4">
            <h2 className="text-lg font-semibold text-[#111827]">
              สัดส่วนสถานะและโครงสร้างโรงเรียน
            </h2>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              จำแนกตามเกณฑ์อัตรากำลัง ขนาดโรงเรียน และพื้นที่พิเศษ
            </p>
          </div>

          {/* Segmented Bar (clickable to filter system-wide) */}
          <div className="mt-5">
            <div className="flex h-3.5 w-full overflow-hidden rounded-sm bg-[#F3F4F6]">
              {deficitPct > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectCriteriaFilter(selectedCriteriaFilter === 'deficit' ? 'all' : 'deficit')
                  }
                  className="bg-[#B91C1C] transition-opacity hover:opacity-85"
                  style={{ width: `${deficitPct}%` }}
                  title={`คลิกเพื่อดูโรงเรียนต่ำกว่าเกณฑ์ ${dimensionCounts.deficit} แห่ง`}
                  aria-label={`กรองโรงเรียนต่ำกว่าเกณฑ์ ${dimensionCounts.deficit} แห่ง`}
                />
              )}
              {balancedPct > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectCriteriaFilter(selectedCriteriaFilter === 'balanced' ? 'all' : 'balanced')
                  }
                  className="bg-[#9CA3AF] transition-opacity hover:opacity-85"
                  style={{ width: `${balancedPct}%` }}
                  title={`คลิกเพื่อดูโรงเรียนพอดีเกณฑ์ ${dimensionCounts.balanced} แห่ง`}
                  aria-label={`กรองโรงเรียนพอดีเกณฑ์ ${dimensionCounts.balanced} แห่ง`}
                />
              )}
              {surplusPct > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onSelectCriteriaFilter(selectedCriteriaFilter === 'surplus' ? 'all' : 'surplus')
                  }
                  className="bg-[#0F766E] transition-opacity hover:opacity-85"
                  style={{ width: `${surplusPct}%` }}
                  title={`คลิกเพื่อดูโรงเรียนเกินเกณฑ์ ${dimensionCounts.surplus} แห่ง`}
                  aria-label={`กรองโรงเรียนเกินเกณฑ์ ${dimensionCounts.surplus} แห่ง`}
                />
              )}
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 text-sm tabular-nums">
              <button
                type="button"
                onClick={() =>
                  onSelectCriteriaFilter(selectedCriteriaFilter === 'deficit' ? 'all' : 'deficit')
                }
                className={`rounded-md border p-2.5 text-left transition-colors ${
                  selectedCriteriaFilter === 'deficit'
                    ? 'border-[#B91C1C] bg-[#FEF2F2]'
                    : 'border-transparent hover:border-[#E5E7EB] hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[#6B7280]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#B91C1C]" aria-hidden="true" />
                  <span>ต่ำกว่าเกณฑ์</span>
                </div>
                <p className="mt-1 font-mono-num text-base font-semibold text-[#111827]">
                  {formatNumber(dimensionCounts.deficit)} แห่ง
                </p>
                <p className="text-[13px] text-[#6B7280]">{deficitPct.toFixed(1)}%</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectCriteriaFilter(selectedCriteriaFilter === 'balanced' ? 'all' : 'balanced')
                }
                className={`rounded-md border p-2.5 text-left transition-colors ${
                  selectedCriteriaFilter === 'balanced'
                    ? 'border-[#4B5563] bg-[#F3F4F6]'
                    : 'border-transparent hover:border-[#E5E7EB] hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[#6B7280]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#9CA3AF]" aria-hidden="true" />
                  <span>พอดีเกณฑ์</span>
                </div>
                <p className="mt-1 font-mono-num text-base font-semibold text-[#111827]">
                  {formatNumber(dimensionCounts.balanced)} แห่ง
                </p>
                <p className="text-[13px] text-[#6B7280]">{balancedPct.toFixed(1)}%</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectCriteriaFilter(selectedCriteriaFilter === 'surplus' ? 'all' : 'surplus')
                }
                className={`rounded-md border p-2.5 text-left transition-colors ${
                  selectedCriteriaFilter === 'surplus'
                    ? 'border-[#0F766E] bg-[#F0FDFA]'
                    : 'border-transparent hover:border-[#E5E7EB] hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[#6B7280]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" aria-hidden="true" />
                  <span>เกินเกณฑ์</span>
                </div>
                <p className="mt-1 font-mono-num text-base font-semibold text-[#111827]">
                  {formatNumber(dimensionCounts.surplus)} แห่ง
                </p>
                <p className="text-[13px] text-[#6B7280]">{surplusPct.toFixed(1)}%</p>
              </button>
            </div>

            <div className="mt-4 border-t border-[#F3F4F6] pt-3.5">
              <h3 className="text-sm font-semibold text-[#374151]">
                โรงเรียนที่ขาดเกณฑ์ แยกตามตำแหน่ง (ผอ. / รอง ผอ. / ครู)
              </h3>
              <div className="mt-2 space-y-2 text-sm tabular-nums">
                {positionDeficitSummary.map((item, idx) => {
                  const isTeacherRow = idx === 2;
                  return (
                    <div key={item.label} className="flex items-center justify-between">
                      {isTeacherRow ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectCriteriaFilter(
                              selectedCriteriaFilter === 'deficit_teacher'
                                ? 'all'
                                : 'deficit_teacher'
                            )
                          }
                          className={`text-left hover:underline ${
                            selectedCriteriaFilter === 'deficit_teacher'
                              ? 'font-semibold text-[#B91C1C]'
                              : 'text-[#4B5563]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ) : (
                        <span className="text-[#4B5563]">{item.label}</span>
                      )}
                      <span className="font-mono-num">
                        <span className="font-medium text-[#111827]">
                          {formatNumber(item.schools)} แห่ง
                        </span>
                        <span
                          className={`ml-2 font-semibold ${
                            item.seats > 0 ? 'text-[#B91C1C]' : 'text-[#6B7280]'
                          }`}
                        >
                          ({item.seats > 0 ? `ขาด ${formatNumber(item.seats)} อัตรา` : 'ไม่ขาด'})
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* School Sizes */}
          <div className="mt-6 border-t border-[#F3F4F6] pt-4">
            <h3 className="text-sm font-semibold text-[#374151]">จำแนกตามขนาดโรงเรียน</h3>
            <div className="mt-2.5 divide-y divide-[#F3F4F6] text-sm">
              {sizeBreakdown.map(([size, info]) => (
                <div key={size} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-medium text-[#111827]">{size}</span>
                    <span className="ml-2 text-[#6B7280] tabular-nums">
                      {formatNumber(info.students)} นร.
                      {info.male + info.female > 0 && (
                        <span className="ml-1 text-xs">
                          (<span className="text-[#1D4ED8]">ช {formatNumber(info.male)}</span> /{' '}
                          <span className="text-[#BE185D]">ญ {formatNumber(info.female)}</span>)
                        </span>
                      )}
                      {info.staffMale + info.staffFemale > 0 && (
                        <span className="ml-1.5 text-xs">
                          · ขรก. <span className="text-[#1D4ED8]">ช {formatNumber(info.staffMale)}</span> /{' '}
                          <span className="text-[#BE185D]">ญ {formatNumber(info.staffFemale)}</span>
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono-num">
                    <span className="text-[#4B5563]">{formatNumber(info.count)} แห่ง</span>
                    <span className={`w-12 text-right font-semibold ${getDiffToneClass(info.diff)}`}>
                      {formatSigned(info.diff)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Special Features & Position Summary */}
          <div className="mt-5 border-t border-[#F3F4F6] pt-4">
            <h3 className="text-sm font-semibold text-[#374151]">ลักษณะพื้นที่และอัตรากำลังเพิ่มเติม</h3>
            <div className="mt-2.5 space-y-2 text-sm">
              {featureBreakdown.map(([feat, count]) => (
                <div key={feat} className="flex items-center justify-between text-[#4B5563]">
                  <span className="truncate pr-3">{feat}</span>
                  <span className="font-mono-num font-medium text-[#111827]">
                    {formatNumber(count)} แห่ง
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-[#F9FAFB] pt-2.5 text-[#4B5563]">
                <span>โรงเรียนที่ยังไม่มี ผอ. (คนครอง)</span>
                <span className="font-mono-num font-medium text-[#111827]">
                  {formatNumber(summary.vacantDirectorSchools)} แห่ง
                </span>
              </div>
              <div className="flex items-center justify-between text-[#4B5563]">
                <span>ช่วยราชการ (ไป / มา)</span>
                <span className="font-mono-num font-medium text-[#111827]">
                  ไป {formatNumber(summary.secondmentOut)} / มา {formatNumber(summary.secondmentIn)} คน
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Priority Schools List */}
      <section
        id="priority-schools-section"
        className="rounded-lg border border-[#E5E7EB] bg-white"
      >
        <div className="flex flex-col gap-3 border-b border-[#E5E7EB] p-5 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#111827]">
                รายการโรงเรียนที่ควรติดตาม
              </h2>
              <p className="mt-0.5 text-sm text-[#6B7280]">
                คำนวณขาด/เกินตามเกณฑ์ ก.ค.ศ. (จ.18 ถือจ่าย − เกณฑ์ · ไม่รวม พรก./อัตราจ้าง) · เชื่อมโยงเรียลไทม์กับตารางอัตรากำลังและรายการตัดโอน
              </p>
            </div>

            <div
              role="tablist"
              aria-label="มุมมองโรงเรียนที่ควรติดตาม"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#EEF2F6] p-1"
            >
              {(
                [
                  { id: 'deficit', label: `ขาดแคลนมากที่สุด (${formatNumber(roleCounts.deficit)})` },
                  { id: 'vacant', label: `มีตำแหน่งว่าง (${formatNumber(roleCounts.vacant)})` },
                  { id: 'surplus', label: `เกินเกณฑ์มากที่สุด (${formatNumber(roleCounts.surplus)})` },
                  { id: 'vacant_director', label: 'ว่างตำแหน่ง ผอ.' },
                  { id: 'retiring', label: `มีผู้เกษียณ 1 ต.ค. (${formatNumber(roleCounts.retiring)})` },
                ] as const
              ).map((tab) => {
                const active = priorityMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setPriorityMode(tab.id);
                      if (tab.id === 'vacant_director') {
                        setRoleFilter('director');
                      }
                    }}
                    className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs'
                        : 'border-[#E2E8F0] bg-white text-[#1F2937] hover:border-[#93C5FD] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#F3F4F6] pt-3">
            <span className="text-xs font-semibold text-[#4B5563]">แสดงตำแหน่ง:</span>
            <div
              role="group"
              aria-label="เลือกตำแหน่งที่ต้องการแสดง"
              className="flex flex-wrap items-center gap-1.5"
            >
              {ROLE_FILTER_OPTIONS.map((opt) => {
                const active = roleFilter === opt.id;
                const count = roleOptionCounts[opt.id];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setRoleFilter(opt.id);
                      if (priorityMode === 'vacant_director' && opt.id !== 'director') {
                        setPriorityMode('vacant');
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D1D5DB] bg-white text-[#374151] hover:border-[#0F766E]/60 hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`font-mono-num text-[11px] ${
                        active ? 'text-[#CCFBF1]' : 'text-[#6B7280]'
                      }`}
                    >
                      ({formatNumber(count)})
                    </span>
                  </button>
                );
              })}
            </div>
            {roleFilter !== 'all' && (
              <span className="text-xs text-[#0F766E]">
                กำลังคำนวณเฉพาะตำแหน่ง <strong>{activeRoleShortLabel}</strong>
              </span>
            )}
          </div>
        </div>

        {prioritySchools.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#6B7280]">
            ไม่พบโรงเรียนในกลุ่มนี้ตามตัวกรองที่เลือก
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[13px] text-[#6B7280]">
                  <th className="py-3 pl-6 pr-3 font-medium">รหัส</th>
                  <th className="px-3 py-3 font-medium">โรงเรียน</th>
                  <th className="hidden md:table-cell px-3 py-3 font-medium">ตำบล / อำเภอ</th>
                  <th className="hidden sm:table-cell px-3 py-3 font-medium">ขนาด</th>
                  <th className="px-3 py-3 text-right font-medium">นร.</th>
                  <th className="px-3 py-3 text-right font-medium">
                    คนครอง{roleFilter !== 'all' ? ` (${activeRoleShortLabel})` : ''}
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    เกณฑ์ ก.ค.ศ.{roleFilter !== 'all' ? ` (${activeRoleShortLabel})` : ''}
                  </th>
                  <th className="px-3 py-3 text-right font-medium">
                    <div>ขาด/เกิน{roleFilter !== 'all' ? ` (${activeRoleShortLabel})` : ''}</div>
                    <div className="text-[11px] font-normal text-[#9CA3AF]">ตาม ก.ค.ศ.</div>
                  </th>
                  <th className="hidden lg:table-cell px-3 py-3 font-medium">
                    {roleFilter === 'all' ? 'จำแนกตำแหน่ง (ผอ./รอง/ครู)' : `สถานะ${activeRoleShortLabel}`}
                  </th>
                  <th className="px-3 py-3 font-medium whitespace-nowrap">
                    ตำแหน่งว่าง{roleFilter !== 'all' ? ` (${activeRoleShortLabel} จ.18)` : ' (จ.18)'}
                  </th>
                  <th className="hidden sm:table-cell py-3 pl-3 pr-6 text-right font-medium">
                    {priorityMode === 'retiring'
                      ? `เกษียณ${roleFilter !== 'all' ? ` (${activeRoleShortLabel})` : ''}`
                      : roleFilter === 'director' || roleFilter === 'deputy'
                        ? `เกษียณ (${activeRoleShortLabel})`
                        : 'อัตราจ้าง+พรก.'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {prioritySchools.map((s) => {
                  const m = getRoleMetrics(s, roleFilter);
                  const deficitText = m.deficitText;
                  const surplusText = m.surplusText;
                  const vacantText = m.vacantText;
                  return (
                    <tr
                      key={s.school_code}
                      onClick={() => onSelectSchool(s)}
                      className="cursor-pointer transition-colors hover:bg-[#F9FAFB]"
                    >
                      <td className="py-3.5 pl-6 pr-3 font-mono-num text-[#6B7280]">
                        {s.school_code}
                      </td>
                      <td className="px-3 py-3.5 font-medium text-[#111827]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{s.school_name}</span>
                          {s.is_flagged && (
                            <span className="text-[13px] font-normal text-[#6B7280]">
                              (มีสาขา/หมายเหตุ)
                            </span>
                          )}
                          {(() => {
                            const override = simOverrides[s.school_code];
                            const isModified = Boolean(override && Object.keys(override).length > 0);
                            const adj = transferAdjMap.get(s.school_code);
                            const inCount = adj?.inCount ?? 0;
                            const outCount = adj?.outCount ?? 0;
                            return (
                              <>
                                {isModified && (
                                  <span className="inline-flex items-center rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[11px] font-medium text-[#1D4ED8] whitespace-nowrap">
                                    ปรับล่าสุด
                                  </span>
                                )}
                                {inCount > 0 && (
                                  <span className="inline-flex items-center rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 text-[11px] font-medium text-[#15803D] whitespace-nowrap">
                                    รับโอน +{formatNumber(inCount)}
                                  </span>
                                )}
                                {outCount > 0 && (
                                  <span className="inline-flex items-center rounded border border-[#FED7AA] bg-[#FFF7ED] px-1.5 py-0.5 text-[11px] font-medium text-[#C2410C] whitespace-nowrap">
                                    โอนออก -{formatNumber(outCount)}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <div className="mt-0.5 text-[13px] font-normal lg:hidden">
                          {deficitText && (
                            <span className="font-medium text-[#B91C1C]">{deficitText}</span>
                          )}
                          {deficitText && surplusText && <span className="text-[#9CA3AF]"> · </span>}
                          {surplusText && (
                            <span className="font-medium text-[#0F766E]">{surplusText}</span>
                          )}
                          {!deficitText && !surplusText && (
                            <span className="text-[#6B7280]">
                              {roleFilter === 'all' ? 'พอดีทุกตำแหน่ง' : `พอดีเกณฑ์ ${activeRoleShortLabel}`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-3 py-3.5 text-[#4B5563]">
                        ต.{s.subdistrict} · อ.{s.district}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-3.5 text-[#4B5563]">
                        {s.school_size}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num text-[#111827]">
                        <div>{formatNumber(s.students_count)}</div>
                        {(() => {
                          const bd =
                            breakdownByCode.get(s.school_code) ??
                            breakdownByName.get(normalizeSchoolName(s.school_name));
                          if (!bd || bd.total_male + bd.total_female === 0) return null;
                          return (
                            <div className="mt-0.5 text-[11px] font-normal whitespace-nowrap">
                              <span className="text-[#1D4ED8]">ช {formatNumber(bd.total_male)}</span>
                              <span className="text-[#9CA3AF]"> / </span>
                              <span className="text-[#BE185D]">ญ {formatNumber(bd.total_female)}</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num text-[#111827]">
                        <div>{formatNumber(m.actual)}</div>
                        {(() => {
                          const su = staffUnitByNormName.get(normalizeSchoolName(s.school_name));
                          if (!su) return null;
                          const g =
                            roleFilter === 'director'
                              ? su.director
                              : roleFilter === 'deputy'
                                ? su.deputy
                                : roleFilter === 'teacher'
                                  ? su.teacher
                                  : { male: su.totalMale, female: su.totalFemale };
                          if (g.male + g.female === 0) return null;
                          return (
                            <div className="mt-0.5 text-[11px] font-normal whitespace-nowrap">
                              <span className="text-[#1D4ED8]">ช {formatNumber(g.male)}</span>
                              <span className="text-[#9CA3AF]"> / </span>
                              <span className="text-[#BE185D]">ญ {formatNumber(g.female)}</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono-num text-[#4B5563]">
                        {formatNumber(m.criteria)}
                      </td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono-num font-semibold ${getDiffToneClass(
                          m.diff
                        )}`}
                      >
                        <div>
                          {formatSigned(m.diff)}
                          <span className="ml-1 font-normal text-[13px]">
                            ({formatPercent(m.diffPct)})
                          </span>
                        </div>
                        {m.vacant > 0 && (
                          <div className="mt-0.5 text-[11px] font-normal text-[#6B7280] whitespace-nowrap">
                            จ.18 {formatNumber(m.actual + m.vacant)} − {formatNumber(m.criteria)}
                          </div>
                        )}
                      </td>
                      <td className="hidden lg:table-cell px-3 py-3.5 text-[13px]">
                        {deficitText && (
                          <div className="font-medium text-[#B91C1C]">{deficitText}</div>
                        )}
                        {surplusText && (
                          <div className="font-medium text-[#0F766E]">{surplusText}</div>
                        )}
                        {!deficitText && !surplusText && (
                          <span className="text-[#6B7280]">
                            {roleFilter === 'all' ? 'พอดีทุกตำแหน่ง' : `พอดีเกณฑ์ ${activeRoleShortLabel}`}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-[13px] whitespace-nowrap">
                        {vacantText ? (
                          <span className="font-medium text-[#15803D]">{vacantText}</span>
                        ) : (
                          <span className="text-[#9CA3AF]">—</span>
                        )}
                      </td>
                      <td className="hidden sm:table-cell py-3.5 pl-3 pr-6 text-right font-mono-num text-[#4B5563]">
                        {priorityMode === 'retiring' ||
                        roleFilter === 'director' ||
                        roleFilter === 'deputy' ? (
                          m.retire > 0 ? (
                            <span className="font-semibold text-[#B45309]">
                              {formatNumber(m.retire)}
                            </span>
                          ) : (
                            <span className="text-[#9CA3AF]">—</span>
                          )
                        ) : (
                          formatNumber(s.contract_teacher + s.royal_decree_teacher)
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-end border-t border-[#F3F4F6] px-6 py-3.5">
          <button
            type="button"
            onClick={onNavigateToSchools}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A8A] hover:underline"
          >
            <span>ดูรายชื่อโรงเรียนทั้งหมด ({formatNumber(records.length)} แห่ง)</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
