import ExcelJS from 'exceljs';
import { sanitizeSpreadsheetCell } from './formatters';
import {
  buildTransferAdjustmentsMap,
  EXTERNAL_DISTRICT_CODE,
  TRANSFER_POSITION_LABELS,
  type ComputedOverallSchool,
  type OverallDisplayRow,
  type PositionTransfer,
} from './overallStaffingModel';

export interface OverallExcelExportOptions {
  periodLabel: string;
  buddhistYear?: number;
  districtFilter?: string;
  statusLabel?: string;
  zebraStripes?: boolean;
  zebraColor?: string;
  includeSection73?: boolean;
  applySection73Criteria?: boolean;
  borderThickness?: 0 | 1 | 2 | 3;
  colWidths?: Record<string, number>;
  totalSchoolsCount: number;
  transfers?: readonly PositionTransfer[];
  schoolNotes?: Record<string, string>;
  showSpecialAreaCol?: boolean;
  showPctJ18Col?: boolean;
  showPctRealityCol?: boolean;
  specialAreas?: Record<string, string[]>;
}

const ZEBRA_EXCEL_FILLS: Record<string, string> = {
  slate: 'FFF1F5F9',
  blue: 'FFEFF6FF',
  emerald: 'FFECFDF5',
  amber: 'FFFFFBEB',
  orange: 'FFFFF7ED',
  rose: 'FFFFF1F2',
  violet: 'FFF5F3FF',
};

function getDataCellBorder(thickness: 0 | 1 | 2 | 3): Partial<ExcelJS.Borders> {
  if (thickness === 0) {
    return {
      bottom: { style: 'hair', color: { argb: 'FFE5E7EB' } },
    };
  }
  const style: ExcelJS.BorderStyle =
    thickness === 3 ? 'thick' : thickness === 2 ? 'medium' : 'thin';
  const color =
    thickness === 3 ? 'FF64748B' : thickness === 2 ? 'FF94A3B8' : 'FFCBD5E1';
  return {
    top: { style, color: { argb: color } },
    left: { style, color: { argb: color } },
    bottom: { style, color: { argb: color } },
    right: { style, color: { argb: color } },
  };
}

function getHeaderCellBorder(thickness: 0 | 1 | 2 | 3): Partial<ExcelJS.Borders> {
  const style: ExcelJS.BorderStyle =
    thickness === 3 ? 'thick' : thickness === 2 ? 'medium' : 'thin';
  const color =
    thickness === 3 ? 'FF475569' : thickness === 2 ? 'FF64748B' : 'FF94A3B8';
  return {
    top: { style, color: { argb: color } },
    left: { style, color: { argb: color } },
    bottom: { style, color: { argb: color } },
    right: { style, color: { argb: color } },
  };
}

function colNumToLetter(col1Based: number): string {
  let n = col1Based;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result || 'A';
}

export async function exportOverallStaffingExcel(
  displayRows: readonly OverallDisplayRow[],
  uniqueSchools: readonly ComputedOverallSchool[],
  options: OverallExcelExportOptions
): Promise<void> {
  const with73 = Boolean(options.includeSection73);
  const withSpecial = Boolean(options.showSpecialAreaCol);
  const withPctJ18 = Boolean(options.showPctJ18Col);
  const withPctReality = Boolean(options.showPctRealityCol);
  const transfers = options.transfers ?? [];
  const schoolNotes = options.schoolNotes ?? {};
  const specialAreas = options.specialAreas ?? {};
  const transferAdjMap = buildTransferAdjustmentsMap(transfers);

  const schoolNameByCode = new Map<string, string>();
  for (const s of uniqueSchools) {
    schoolNameByCode.set(s.schoolCode, s.schoolName);
  }

  function buildExcelSpecialAreaList(codes: string[]): string[] {
    const result: string[] = [];
    for (const code of codes) {
      const items = specialAreas[code] ?? [];
      if (items.length === 0) continue;
      const prefix =
        codes.length > 1 && code !== codes[0]
          ? `[${schoolNameByCode.get(code) ?? code}] `
          : '';
      for (const txt of items) {
        result.push(`${prefix}${txt}`);
      }
    }
    return result;
  }

  let maxSpecialCols = 0;
  if (withSpecial) {
    maxSpecialCols = 1;
    for (const rowItem of displayRows) {
      const codes =
        rowItem.kind === 'group_summary'
          ? [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)]
          : [rowItem.item.schoolCode];
      const count = buildExcelSpecialAreaList(codes).length;
      if (count > maxSpecialCols) maxSpecialCols = count;
    }
  }

  const diffTeaCol = 15;
  const pctJ18Col = withPctJ18 ? 16 : -1;
  const royalCol = withPctJ18 ? 17 : 16;
  const contractCol = royalCol + 1;
  const suppCol = royalCol + 2;
  const crit73Col = with73 ? suppCol + 1 : -1;
  const diffSupCol = with73 ? suppCol + 2 : -1;
  const realityCol = (with73 ? diffSupCol : suppCol) + 1;
  const pctRealityCol = withPctReality ? realityCol + 1 : -1;
  const specialAreaStartCol = withSpecial
    ? (withPctReality ? pctRealityCol : realityCol) + 1
    : -1;
  const specialAreaEndCol = withSpecial ? specialAreaStartCol + maxSpecialCols - 1 : -1;
  const noteCol = withSpecial
    ? specialAreaEndCol + 1
    : (withPctReality ? pctRealityCol : realityCol) + 1;
  const totalCols = noteCol;
  const lastColLetter = colNumToLetter(totalCols);

  const royalLetter = colNumToLetter(royalCol);
  const contractLetter = colNumToLetter(contractCol);
  const suppLetter = colNumToLetter(suppCol);
  const crit73Letter = with73 ? colNumToLetter(crit73Col) : '';
  const diffSupLetter = with73 ? colNumToLetter(diffSupCol) : '';
  const realityLetter = colNumToLetter(realityCol);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'สพป.แม่ฮ่องสอน เขต 1';
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  const sheet = workbook.addWorksheet('อัตรากำลังภาพรวม', {
    views: [{ state: 'frozen', xSplit: 3, ySplit: 4 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.3,
        right: 0.3,
        top: 0.35,
        bottom: 0.35,
        header: 0.15,
        footer: 0.15,
      },
    },
  });

  const borderThickness: 0 | 1 | 2 | 3 = options.borderThickness ?? 1;
  const dataCellBorder = getDataCellBorder(borderThickness);
  const headerCellBorder = getHeaderCellBorder(borderThickness);

  const baseColEntries: Array<[string, number]> = [
    ['seq', 6.5],
    ['school', 34],
    ['district', 16],
    ['students', 11.5],
    ['rooms', 9],
    ['dir', 10],
    ['dep', 11],
    ['admin', 10],
    ['critAdmin', 14],
    ['diffAdmin', 12],
    ['tea', 10],
    ['vacTea', 10],
    ['paidTea', 10.5],
    ['critTea', 11],
    ['diffTea', 11.5],
    ...(withPctJ18 ? [['pctJ18', 13] as [string, number]] : []),
    ['royal', 10],
    ['contract', 10.5],
    ['supp', 11.5],
  ];
  const specialTailEntries: Array<[string, number]> = withSpecial
    ? Array.from({ length: maxSpecialCols }, (_, idx) => [`specialArea_${idx}`, 24])
    : [];
  const tailColEntries: Array<[string, number]> = [
    ['reality', 16],
    ...(withPctReality ? [['pctReality', 14] as [string, number]] : []),
    ...specialTailEntries,
    ['note', 34],
  ];
  const colEntries: Array<[string, number]> = with73
    ? [...baseColEntries, ['crit73', 11], ['diffSup', 12.5], ...tailColEntries]
    : [...baseColEntries, ...tailColEntries];

  colEntries.forEach(([key, defaultW], idx) => {
    const customPx = options.colWidths?.[key];
    const excelWidth =
      typeof customPx === 'number' && Number.isFinite(customPx)
        ? Math.max(6, Number((customPx / 7.2).toFixed(1)))
        : defaultW;
    sheet.getColumn(idx + 1).width = excelWidth;
  });

  const yearLabel = options.buddhistYear ? `ปี พ.ศ. ${options.buddhistYear}` : options.periodLabel;
  const districtText =
    options.districtFilter && options.districtFilter !== 'all'
      ? `อำเภอ${options.districtFilter}`
      : 'ทุกอำเภอ';
  const mode73Text = with73
    ? options.applySection73Criteria
      ? 'รวมเกณฑ์ข้อ 7.3 (1/2/3 อัตรา) ในอัตราเสริม'
      : 'เปิดช่องเกณฑ์ข้อ 7.3 ในอัตราเสริม (ค่าเริ่มต้น 0)'
    : 'ไม่รวมเกณฑ์ข้อ 7.3';

  // Row 1: Title
  sheet.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = sheet.getCell('A1');
  titleCell.value = `ตารางสรุปอัตรากำลังภาพรวม ${yearLabel} · สพป.แม่ฮ่องสอน เขต 1`;
  titleCell.font = { name: 'TH Sarabun New', size: 18, bold: true, color: { argb: 'FF111827' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 28;

  // Row 2: Subtitle
  sheet.mergeCells(`A2:${lastColLetter}2`);
  const subCell = sheet.getCell('A2');
  subCell.value = `งวด ${options.periodLabel} · ${districtText}${
    options.statusLabel ? ` · ${options.statusLabel}` : ''
  } · ${mode73Text} · แสดง ${options.totalSchoolsCount} โรงเรียน`;
  subCell.font = { name: 'TH Sarabun New', size: 14, color: { argb: 'FF4B5563' } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(2).height = 22;

  // Row 3: Tier 1 Group Headers
  const teacherEndLetter = colNumToLetter(withPctJ18 ? pctJ18Col : diffTeaCol);
  const suppEndLetter = colNumToLetter(with73 ? diffSupCol : suppCol);
  const realityEndLetter = colNumToLetter(withPctReality ? pctRealityCol : realityCol);
  const specialStartLetter = withSpecial ? colNumToLetter(specialAreaStartCol) : '';
  const specialEndLetter = withSpecial ? colNumToLetter(specialAreaEndCol) : '';
  const noteColLetter = colNumToLetter(noteCol);
  const tier1Groups: Array<{ range: string; label: string }> = [
    { range: 'A3:E3', label: 'ข้อมูลพื้นฐานสถานศึกษา' },
    { range: 'F3:J3', label: 'ฝ่ายบริหารสถานศึกษา' },
    { range: `K3:${teacherEndLetter}3`, label: 'ครูผู้สอน' },
    {
      range: `${royalLetter}3:${suppEndLetter}3`,
      label: with73 ? 'อัตราเสริม (พรก./จ้าง + เกณฑ์ 7.3)' : 'อัตราเสริม (พรก./จ้าง)',
    },
    { range: `${realityLetter}3:${realityEndLetter}3`, label: 'สภาพจริง' },
    ...(withSpecial
      ? [{ range: `${specialStartLetter}3:${specialEndLetter}3`, label: 'ข้อมูลเสริม · พื้นที่พิเศษ' }]
      : []),
    { range: `${noteColLetter}3:${noteColLetter}3`, label: 'หมายเหตุ' },
  ];

  for (const grp of tier1Groups) {
    const [startRef, endRef] = grp.range.split(':');
    if (startRef !== endRef) {
      sheet.mergeCells(grp.range);
    }
    const cell = sheet.getCell(startRef);
    cell.value = grp.label;
    cell.font = { name: 'TH Sarabun New', size: 14, bold: true, color: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  }
  for (let c = 1; c <= totalCols; c += 1) {
    const cell = sheet.getCell(3, c);
    let fillArgb = 'FFEBF3FA';
    if (c >= 6 && c <= 10) fillArgb = 'FFE8F0FE';
    else if (c >= royalCol && c <= (with73 ? diffSupCol : suppCol)) fillArgb = 'FFE8F0FE';
    else if (c === realityCol || c === pctRealityCol) fillArgb = 'FFE2E8F0';
    else if (withSpecial && c >= specialAreaStartCol && c <= specialAreaEndCol) fillArgb = 'FFFEF3C7';
    else if (c === noteCol) fillArgb = 'FFF8FAFC';
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
    cell.border = headerCellBorder;
  }
  sheet.getRow(3).height = 24;

  // Row 4: Tier 2 Column Headers
  const baseHeaders = [
    'ที่',
    'โรงเรียน / รหัส',
    'อำเภอ',
    'จำนวน\nนักเรียน',
    'ห้อง\nว23',
    'ผอ.\n(ครอง)',
    'รอง ผอ.\n(ครอง)',
    'รวม\nบริหาร',
    'เกณฑ์บริหาร\n(ผอ./รอง)',
    'ขาด/เกิน\nบริหาร',
    'ครู\n(ครอง)',
    'ครู\n(ว่าง)',
    'รวม\nถือจ่าย',
    'เกณฑ์ครู\nว23',
    'ขาด/เกิน\nครู',
    ...(withPctJ18 ? ['% ขาด/เกิน\n(จ.18)'] : []),
    'พรก.',
    'อัตราจ้าง',
    'รวม\nอัตราเสริม',
  ];
  const specialColHeaders = withSpecial
    ? Array.from({ length: maxSpecialCols }, (_, idx) => `พื้นที่พิเศษ ${idx + 1}`)
    : [];
  const colHeaders = with73
    ? [
        ...baseHeaders,
        'เกณฑ์\nข้อ 7.3',
        'ขาด/เกิน\nอัตราเสริม',
        'รวมสภาพจริง\n(ครู+เสริม-เกณฑ์7.3)',
        ...(withPctReality ? ['% สภาพจริง\n(เทียบ ว23)'] : []),
        ...specialColHeaders,
        'หมายเหตุ / บันทึก',
      ]
    : [
        ...baseHeaders,
        'รวมสภาพจริง\n(ครู+พรก.+จ้าง)',
        ...(withPctReality ? ['% สภาพจริง\n(เทียบ ว23)'] : []),
        ...specialColHeaders,
        'หมายเหตุ / บันทึก',
      ];

  colHeaders.forEach((h, idx) => {
    const cell = sheet.getCell(4, idx + 1);
    cell.value = h;
    cell.font = { name: 'TH Sarabun New', size: 13, bold: true, color: { argb: 'FF111827' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    cell.border = headerCellBorder;
  });
  sheet.getRow(4).height = 34;

  const firstDataRow = 5;
  let currentRow = firstDataRow;
  let leafDisplayIndex = 0;
  const leafRowNumbers: number[] = [];

  function buildExcelNoteText(codes: string[]): string {
    const lines: string[] = [];
    for (const code of codes) {
      const adj = transferAdjMap.get(code);
      if (adj) {
        for (const t of adj.outgoing) {
          const posTxt =
            t.positionNumbers && t.positionNumbers.length > 0
              ? ` [เลขที่ ${t.positionNumbers.join(', ')}]`
              : '';
          const reason = t.note ? ` (${t.note})` : '';
          lines.push(
            `โอนออก -${t.quantity} ${TRANSFER_POSITION_LABELS[t.positionType]}${posTxt} → ${t.toSchoolName}${reason}`
          );
        }
        for (const t of adj.incoming) {
          const posTxt =
            t.positionNumbers && t.positionNumbers.length > 0
              ? ` [เลขที่ ${t.positionNumbers.join(', ')}]`
              : '';
          const reason = t.note ? ` (${t.note})` : '';
          lines.push(
            `รับโอน +${t.quantity} ${TRANSFER_POSITION_LABELS[t.positionType]}${posTxt} ← ${t.fromSchoolName}${reason}`
          );
        }
      }
      const custom = schoolNotes[code]?.trim();
      if (custom) {
        const prefix = codes.length > 1 ? `[${schoolNameByCode.get(code) ?? code}] ` : '';
        lines.push(`${prefix}${custom}`);
      }
    }
    return lines.join('\n');
  }

  function writeDataRow(
    rowNum: number,
    opts: {
      seqLabel: string | number;
      nameLine: string;
      district: string;
      data: ComputedOverallSchool;
      rowTone: 'normal' | 'zebra' | 'main_only' | 'branch' | 'group_expanded';
      isLeaf: boolean;
      formulaSourceRows?: number[];
      noteText?: string;
      specialItems?: string[];
    }
  ) {
    const d = opts.data;
    const row = sheet.getRow(rowNum);
    const noteLineCount = opts.noteText ? opts.noteText.split('\n').length : 0;
    row.height = noteLineCount > 1 ? Math.max(24, noteLineCount * 16 + 8) : 24;
    if (opts.isLeaf) {
      leafRowNumbers.push(rowNum);
    }

    const zebraFillArgb =
      ZEBRA_EXCEL_FILLS[options.zebraColor ?? 'slate'] ?? ZEBRA_EXCEL_FILLS.slate;

    const baseFillArgb =
      opts.rowTone === 'main_only' || opts.rowTone === 'branch'
        ? 'FFFEF9C3'
        : opts.rowTone === 'group_expanded'
          ? 'FFF1F5F9'
          : opts.rowTone === 'zebra'
            ? zebraFillArgb
            : 'FFFFFFFF';

    const dirFmt = d.vacantDirector > 0 ? `#,##0" (+ว่าง${d.vacantDirector})"` : '#,##0';
    const depFmt = d.vacantDeputy > 0 ? `#,##0" (+ว่าง${d.vacantDeputy})"` : '#,##0';
    const adminFmt = d.vacantAdmin > 0 ? `#,##0" (+ว่าง${d.vacantAdmin})"` : '#,##0';
    const critAdminFmt = `#,##0" (${d.criteriaDirector}/${d.criteriaDeputy})"`;

    const setCell = (col: number, val: ExcelJS.CellValue, align: 'left' | 'center' | 'right', numFmt?: string) => {
      const cell = row.getCell(col);
      cell.value = val;
      const isSpecialCol = withSpecial && col >= specialAreaStartCol && col <= specialAreaEndCol;
      const isTextMetaCol = col === noteCol || isSpecialCol;
      const hasMetaVal =
        col === noteCol
          ? Boolean(opts.noteText)
          : isSpecialCol
            ? Boolean(opts.specialItems?.[col - specialAreaStartCol])
            : true;
      cell.font = {
        name: 'TH Sarabun New',
        size: isTextMetaCol ? 12 : 13,
        bold:
          !isTextMetaCol &&
          (opts.rowTone === 'group_expanded' ||
            col === 8 ||
            col === 10 ||
            col === 15 ||
            col === pctJ18Col ||
            col === suppCol ||
            col === realityCol ||
            col === pctRealityCol),
        color: { argb: isTextMetaCol && !hasMetaVal ? 'FF9CA3AF' : 'FF111827' },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: align,
        wrapText: col === 2 || isTextMetaCol,
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: baseFillArgb } };
      cell.border = dataCellBorder;
      if (numFmt) cell.numFmt = numFmt;
      return cell;
    };

    const setSignedTone = (cell: ExcelJS.Cell, value: number) => {
      if (value < 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        cell.font = { ...cell.font, bold: true, color: { argb: 'FFB91C1C' } };
      } else if (value > 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
        cell.font = { ...cell.font, bold: true, color: { argb: 'FF15803D' } };
      }
      cell.numFmt = '+#,##0;-#,##0;0';
    };

    const setPctTone = (cell: ExcelJS.Cell, pctVal: number) => {
      if (pctVal <= -20) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
        cell.font = { ...cell.font, bold: true, color: { argb: 'FF991B1B' } };
      } else if (pctVal < 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
        cell.font = { ...cell.font, bold: true, color: { argb: 'FFB91C1C' } };
      } else if (pctVal > 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
        cell.font = { ...cell.font, bold: true, color: { argb: 'FF065F46' } };
      } else {
        cell.font = { ...cell.font, color: { argb: 'FF4B5563' } };
      }
      cell.numFmt = '+0.0%;-0.0%;0.0%';
    };

    setCell(1, opts.seqLabel, 'center');
    setCell(2, opts.nameLine, 'left');
    setCell(3, opts.district, 'center');

    if (opts.formulaSourceRows && opts.formulaSourceRows.length > 0) {
      const startR = opts.formulaSourceRows[0];
      const endR = opts.formulaSourceRows[opts.formulaSourceRows.length - 1];
      setCell(4, { formula: `SUM(D${startR}:D${endR})`, result: d.studentsCount }, 'center', '#,##0');
      setCell(5, { formula: `SUM(E${startR}:E${endR})`, result: d.classroomsCount }, 'center', '#,##0');
      setCell(6, { formula: `SUM(F${startR}:F${endR})`, result: d.actualDirector }, 'center', dirFmt);
      setCell(7, { formula: `SUM(G${startR}:G${endR})`, result: d.actualDeputy }, 'center', depFmt);
      setCell(8, { formula: `SUM(H${startR}:H${endR})`, result: d.adminActual }, 'center', adminFmt);
      setCell(9, { formula: `SUM(I${startR}:I${endR})`, result: d.criteriaAdmin }, 'center', critAdminFmt);
      const diffAdminCell = setCell(10, { formula: `SUM(J${startR}:J${endR})`, result: d.diffAdmin }, 'center');
      setSignedTone(diffAdminCell, d.diffAdmin);
    } else {
      setCell(4, d.studentsCount, 'center', '#,##0');
      setCell(5, d.classroomsCount, 'center', '#,##0');
      setCell(6, d.actualDirector, 'center', dirFmt);
      setCell(7, d.actualDeputy, 'center', depFmt);
      setCell(8, { formula: `F${rowNum}+G${rowNum}`, result: d.adminActual }, 'center', adminFmt);
      setCell(9, d.criteriaAdmin, 'center', critAdminFmt);
      const adminFormula =
        d.vacantAdmin > 0 ? `H${rowNum}+${d.vacantAdmin}-I${rowNum}` : `H${rowNum}-I${rowNum}`;
      const diffAdminCell = setCell(10, { formula: adminFormula, result: d.diffAdmin }, 'center');
      setSignedTone(diffAdminCell, d.diffAdmin);
    }

    if (opts.formulaSourceRows && opts.formulaSourceRows.length > 0) {
      const startR = opts.formulaSourceRows[0];
      const endR = opts.formulaSourceRows[opts.formulaSourceRows.length - 1];
      setCell(11, { formula: `SUM(K${startR}:K${endR})`, result: d.actualTeacher }, 'center', '#,##0');
      const vacCell = setCell(
        12,
        { formula: `SUM(L${startR}:L${endR})`, result: d.vacantTeacher },
        'center',
        '#,##0'
      );
      if (d.vacantTeacher > 0) {
        vacCell.font = {
          ...vacCell.font,
          bold: true,
          color: { argb: d.vacantTeacher >= 2 ? 'FF78350F' : 'FF92400E' },
        };
        vacCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: d.vacantTeacher >= 2 ? 'FFFDE68A' : 'FFFEF3C7' },
        };
      }
      setCell(13, { formula: `K${rowNum}+L${rowNum}`, result: d.j18PaidTeacher }, 'center', '#,##0');
      setCell(14, { formula: `SUM(N${startR}:N${endR})`, result: d.criteriaTeacher }, 'center', '#,##0');
    } else {
      setCell(11, d.actualTeacher, 'center', '#,##0');
      const vacCell = setCell(12, d.vacantTeacher, 'center', '#,##0');
      if (d.vacantTeacher > 0) {
        vacCell.font = {
          ...vacCell.font,
          bold: true,
          color: { argb: d.vacantTeacher >= 2 ? 'FF78350F' : 'FF92400E' },
        };
        vacCell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: d.vacantTeacher >= 2 ? 'FFFDE68A' : 'FFFEF3C7' },
        };
      }
      setCell(13, { formula: `K${rowNum}+L${rowNum}`, result: d.j18PaidTeacher }, 'center', '#,##0');
      setCell(14, d.criteriaTeacher, 'center', '#,##0');
    }

    const diffTeaCell = setCell(
      15,
      { formula: `M${rowNum}-N${rowNum}`, result: d.diffTeacher },
      'center'
    );
    setSignedTone(diffTeaCell, d.diffTeacher);

    if (withPctJ18) {
      const pctJ18Cell = setCell(
        pctJ18Col,
        { formula: `IF(N${rowNum}>0,O${rowNum}/N${rowNum},0)`, result: d.diffTeacherPct / 100 },
        'center'
      );
      setPctTone(pctJ18Cell, d.diffTeacherPct);
    }

    // พรก. / อัตราจ้าง / รวมอัตราเสริม (+ เกณฑ์ 7.3)
    if (opts.formulaSourceRows && opts.formulaSourceRows.length > 0) {
      const startR = opts.formulaSourceRows[0];
      const endR = opts.formulaSourceRows[opts.formulaSourceRows.length - 1];
      setCell(
        royalCol,
        { formula: `SUM(${royalLetter}${startR}:${royalLetter}${endR})`, result: d.royalDecreeTeacher },
        'center',
        '#,##0'
      );
      setCell(
        contractCol,
        { formula: `SUM(${contractLetter}${startR}:${contractLetter}${endR})`, result: d.contractTeacher },
        'center',
        '#,##0'
      );
    } else {
      setCell(royalCol, d.royalDecreeTeacher, 'center', '#,##0');
      setCell(contractCol, d.contractTeacher, 'center', '#,##0');
    }
    setCell(
      suppCol,
      { formula: `${royalLetter}${rowNum}+${contractLetter}${rowNum}`, result: d.supplementTotal },
      'center',
      '#,##0'
    );

    if (with73) {
      if (opts.formulaSourceRows && opts.formulaSourceRows.length > 0) {
        const startR = opts.formulaSourceRows[0];
        const endR = opts.formulaSourceRows[opts.formulaSourceRows.length - 1];
        setCell(
          crit73Col,
          { formula: `SUM(${crit73Letter}${startR}:${crit73Letter}${endR})`, result: d.supportCriteria },
          'center',
          '#,##0'
        );
      } else {
        setCell(crit73Col, d.supportCriteria, 'center', '#,##0');
      }
      const diffSupCell = setCell(
        diffSupCol,
        { formula: `${suppLetter}${rowNum}-${crit73Letter}${rowNum}`, result: d.diffSupport },
        'center'
      );
      setSignedTone(diffSupCell, d.diffSupport);

      const realityCell = setCell(
        realityCol,
        { formula: `O${rowNum}+${diffSupLetter}${rowNum}`, result: d.realityTotal },
        'center'
      );
      setSignedTone(realityCell, d.realityTotal);
    } else {
      const realityCell = setCell(
        realityCol,
        { formula: `O${rowNum}+${suppLetter}${rowNum}`, result: d.realityTotal },
        'center'
      );
      setSignedTone(realityCell, d.realityTotal);
    }

    if (withPctReality) {
      const pctRealityCell = setCell(
        pctRealityCol,
        {
          formula: `IF(N${rowNum}>0,${realityLetter}${rowNum}/N${rowNum},0)`,
          result: d.realityTeacherPct / 100,
        },
        'center'
      );
      setPctTone(pctRealityCell, d.realityTeacherPct);
    }

    if (withSpecial) {
      for (let i = 0; i < maxSpecialCols; i += 1) {
        const val = opts.specialItems?.[i];
        setCell(
          specialAreaStartCol + i,
          val ? sanitizeSpreadsheetCell(val) : '—',
          val ? 'left' : 'center'
        );
      }
    }
    setCell(
      noteCol,
      opts.noteText ? sanitizeSpreadsheetCell(opts.noteText) : '—',
      opts.noteText ? 'left' : 'center'
    );
  }

  for (const rowItem of displayRows) {
    if (rowItem.kind === 'group_summary') {
      leafDisplayIndex += 1;
      const isZebra = Boolean(options.zebraStripes) && leafDisplayIndex % 2 === 0;
      const branchLabel = `รวม ${rowItem.branches.length} สาขา`;
      const groupCodes = [rowItem.main.schoolCode, ...rowItem.branches.map((b) => b.schoolCode)];
      const groupNoteText = buildExcelNoteText(groupCodes);
      const groupSpecialItems = withSpecial ? buildExcelSpecialAreaList(groupCodes) : [];
      if (rowItem.expanded) {
        const subRowStart = currentRow + 1;
        const subRowEnd = currentRow + 1 + rowItem.branches.length;
        const subRows: number[] = [];
        for (let r = subRowStart; r <= subRowEnd; r += 1) subRows.push(r);
        writeDataRow(currentRow, {
          seqLabel: rowItem.main.isFlagged ? `*${rowItem.main.seqNo}` : rowItem.main.seqNo,
          nameLine: `${rowItem.main.schoolName} (${rowItem.main.schoolCode} · ${branchLabel})`,
          district: rowItem.main.district,
          data: rowItem.combined,
          rowTone: 'group_expanded',
          isLeaf: false,
          formulaSourceRows: subRows,
          noteText: groupNoteText,
          specialItems: groupSpecialItems,
        });
      } else {
        writeDataRow(currentRow, {
          seqLabel: rowItem.main.isFlagged ? `*${rowItem.main.seqNo}` : rowItem.main.seqNo,
          nameLine: `${rowItem.main.schoolName} (${rowItem.main.schoolCode} · ${branchLabel})`,
          district: rowItem.main.district,
          data: rowItem.combined,
          rowTone: isZebra ? 'zebra' : 'normal',
          isLeaf: true,
          noteText: groupNoteText,
          specialItems: groupSpecialItems,
        });
      }
      currentRow += 1;
    } else if (rowItem.kind === 'main_only') {
      writeDataRow(currentRow, {
        seqLabel: '•',
        nameLine: `เฉพาะโรงเรียนหลัก: ${rowItem.item.schoolName} (${rowItem.item.schoolCode})`,
        district: rowItem.item.district,
        data: rowItem.item,
        rowTone: 'main_only',
        isLeaf: true,
        noteText: buildExcelNoteText([rowItem.item.schoolCode]),
        specialItems: withSpecial ? buildExcelSpecialAreaList([rowItem.item.schoolCode]) : [],
      });
      currentRow += 1;
    } else if (rowItem.kind === 'branch') {
      writeDataRow(currentRow, {
        seqLabel: '↳',
        nameLine: `สาขา: ${rowItem.item.schoolName} (${rowItem.item.schoolCode})`,
        district: rowItem.item.district,
        data: rowItem.item,
        rowTone: 'branch',
        isLeaf: true,
        noteText: buildExcelNoteText([rowItem.item.schoolCode]),
        specialItems: withSpecial ? buildExcelSpecialAreaList([rowItem.item.schoolCode]) : [],
      });
      currentRow += 1;
    } else {
      leafDisplayIndex += 1;
      const isZebra = Boolean(options.zebraStripes) && leafDisplayIndex % 2 === 0;
      writeDataRow(currentRow, {
        seqLabel: rowItem.item.isFlagged ? `*${rowItem.item.seqNo}` : rowItem.item.seqNo,
        nameLine: `${rowItem.item.schoolName} (${rowItem.item.schoolCode})`,
        district: rowItem.item.district,
        data: rowItem.item,
        rowTone: isZebra ? 'zebra' : 'normal',
        isLeaf: true,
        noteText: buildExcelNoteText([rowItem.item.schoolCode]),
        specialItems: withSpecial ? buildExcelSpecialAreaList([rowItem.item.schoolCode]) : [],
      });
      currentRow += 1;
    }
  }

  // Grand Total Row
  const totalRowNum = currentRow;
  const grandRow = sheet.getRow(totalRowNum);
  grandRow.height = 26;

  const grandTotals = uniqueSchools.reduce(
    (acc, x) => {
      acc.students += x.studentsCount;
      acc.rooms += x.classroomsCount;
      acc.dir += x.actualDirector;
      acc.vacDir += x.vacantDirector;
      acc.dep += x.actualDeputy;
      acc.vacDep += x.vacantDeputy;
      acc.admin += x.adminActual;
      acc.vacAdmin += x.vacantAdmin;
      acc.critDir += x.criteriaDirector;
      acc.critDep += x.criteriaDeputy;
      acc.critAdmin += x.criteriaAdmin;
      acc.diffAdmin += x.diffAdmin;
      acc.tea += x.actualTeacher;
      acc.vacTea += x.vacantTeacher;
      acc.paidTea += x.j18PaidTeacher;
      acc.critTea += x.criteriaTeacher;
      acc.diffTea += x.diffTeacher;
      acc.royal += x.royalDecreeTeacher;
      acc.contract += x.contractTeacher;
      acc.supp += x.supplementTotal;
      acc.supCrit += x.supportCriteria;
      acc.diffSup += x.diffSupport;
      acc.reality += x.realityTotal;
      return acc;
    },
    {
      students: 0,
      rooms: 0,
      dir: 0,
      vacDir: 0,
      dep: 0,
      vacDep: 0,
      admin: 0,
      vacAdmin: 0,
      critDir: 0,
      critDep: 0,
      critAdmin: 0,
      diffAdmin: 0,
      tea: 0,
      vacTea: 0,
      paidTea: 0,
      critTea: 0,
      diffTea: 0,
      royal: 0,
      contract: 0,
      supp: 0,
      supCrit: 0,
      diffSup: 0,
      reality: 0,
    }
  );

  function buildLeafSumFormula(colLetter: string): string {
    if (leafRowNumbers.length === 0) return '0';
    const ranges: string[] = [];
    let start = leafRowNumbers[0];
    let prev = leafRowNumbers[0];
    for (let i = 1; i < leafRowNumbers.length; i += 1) {
      const n = leafRowNumbers[i];
      if (n === prev + 1) {
        prev = n;
      } else {
        ranges.push(start === prev ? `${colLetter}${start}` : `${colLetter}${start}:${colLetter}${prev}`);
        start = n;
        prev = n;
      }
    }
    ranges.push(start === prev ? `${colLetter}${start}` : `${colLetter}${start}:${colLetter}${prev}`);
    return `SUM(${ranges.join(',')})`;
  }

  sheet.mergeCells(`A${totalRowNum}:B${totalRowNum}`);
  grandRow.getCell(1).value = `รวมทั้งหมด (${uniqueSchools.length} โรงเรียน)`;
  grandRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
  grandRow.getCell(3).value = '—';
  grandRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };

  const grandDiffTeaPct =
    grandTotals.critTea > 0
      ? Number(((grandTotals.diffTea / grandTotals.critTea) * 100).toFixed(1))
      : 0;
  const grandRealityPct =
    grandTotals.critTea > 0
      ? Number(((grandTotals.reality / grandTotals.critTea) * 100).toFixed(1))
      : 0;

  const numericTotalValues: Record<number, number> = {
    4: grandTotals.students,
    5: grandTotals.rooms,
    6: grandTotals.dir,
    7: grandTotals.dep,
    8: grandTotals.admin,
    9: grandTotals.critAdmin,
    10: grandTotals.diffAdmin,
    11: grandTotals.tea,
    12: grandTotals.vacTea,
    13: grandTotals.paidTea,
    14: grandTotals.critTea,
    15: grandTotals.diffTea,
    [royalCol]: grandTotals.royal,
    [contractCol]: grandTotals.contract,
    [suppCol]: grandTotals.supp,
    ...(with73
      ? {
          [crit73Col]: grandTotals.supCrit,
          [diffSupCol]: grandTotals.diffSup,
        }
      : {}),
    [realityCol]: grandTotals.reality,
  };

  const signedCols = new Set([10, 15, ...(with73 ? [diffSupCol] : []), realityCol]);
  const lastNumericCol = withPctReality ? pctRealityCol : realityCol;

  for (let c = 1; c <= totalCols; c += 1) {
    const cell = grandRow.getCell(c);
    cell.font = { name: 'TH Sarabun New', size: 14, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
    cell.border = {
      top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
      bottom: { style: 'double', color: { argb: 'FF1E3A8A' } },
      left: dataCellBorder.left ?? { style: 'thin', color: { argb: 'FF93C5FD' } },
      right: dataCellBorder.right ?? { style: 'thin', color: { argb: 'FF93C5FD' } },
    };
    if (c >= 4 && c <= lastNumericCol) {
      const colLetter = colNumToLetter(c);
      if (withPctJ18 && c === pctJ18Col) {
        cell.value = { formula: `IF(N${totalRowNum}>0,O${totalRowNum}/N${totalRowNum},0)`, result: grandDiffTeaPct / 100 };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        if (grandTotals.diffTea < 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFECACA' } };
          cell.font = { ...cell.font, color: { argb: 'FF991B1B' } };
        } else if (grandTotals.diffTea > 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBBF7D0' } };
          cell.font = { ...cell.font, color: { argb: 'FF14532D' } };
        }
        continue;
      }
      if (withPctReality && c === pctRealityCol) {
        cell.value = {
          formula: `IF(N${totalRowNum}>0,${realityLetter}${totalRowNum}/N${totalRowNum},0)`,
          result: grandRealityPct / 100,
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.numFmt = '+0.0%;-0.0%;0.0%';
        if (grandTotals.reality < 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFECACA' } };
          cell.font = { ...cell.font, color: { argb: 'FF991B1B' } };
        } else if (grandTotals.reality > 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBBF7D0' } };
          cell.font = { ...cell.font, color: { argb: 'FF14532D' } };
        }
        continue;
      }

      const resVal = numericTotalValues[c] ?? 0;
      if (c === 8) {
        cell.value = { formula: `F${totalRowNum}+G${totalRowNum}`, result: resVal };
      } else if (c === 13) {
        cell.value = { formula: `K${totalRowNum}+L${totalRowNum}`, result: resVal };
      } else if (c === 15) {
        cell.value = { formula: `M${totalRowNum}-N${totalRowNum}`, result: resVal };
      } else if (c === suppCol) {
        cell.value = { formula: `${royalLetter}${totalRowNum}+${contractLetter}${totalRowNum}`, result: resVal };
      } else if (with73 && c === diffSupCol) {
        cell.value = { formula: `${suppLetter}${totalRowNum}-${crit73Letter}${totalRowNum}`, result: resVal };
      } else if (with73 && c === realityCol) {
        cell.value = { formula: `O${totalRowNum}+${diffSupLetter}${totalRowNum}`, result: resVal };
      } else if (!with73 && c === realityCol) {
        cell.value = { formula: `O${totalRowNum}+${suppLetter}${totalRowNum}`, result: resVal };
      } else {
        cell.value = { formula: buildLeafSumFormula(colLetter), result: resVal };
      }
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      if (c === 12 && resVal > 0) {
        cell.numFmt = '#,##0';
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE68A' } };
        cell.font = { ...cell.font, color: { argb: 'FF78350F' } };
      } else if (signedCols.has(c)) {
        cell.numFmt = '+#,##0;-#,##0;0';
        if (resVal < 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFECACA' } };
          cell.font = { ...cell.font, color: { argb: 'FF991B1B' } };
        } else if (resVal > 0) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBBF7D0' } };
          cell.font = { ...cell.font, color: { argb: 'FF14532D' } };
        }
      } else if (c === 6 && grandTotals.vacDir > 0) {
        cell.numFmt = `#,##0" (+ว่าง${grandTotals.vacDir})"`;
      } else if (c === 7 && grandTotals.vacDep > 0) {
        cell.numFmt = `#,##0" (+ว่าง${grandTotals.vacDep})"`;
      } else if (c === 8 && grandTotals.vacAdmin > 0) {
        cell.numFmt = `#,##0" (+ว่าง${grandTotals.vacAdmin})"`;
      } else if (c === 9) {
        cell.numFmt = `#,##0" (${grandTotals.critDir}/${grandTotals.critDep})"`;
      } else {
        cell.numFmt = '#,##0';
      }
    } else if (withSpecial && c === specialAreaStartCol) {
      if (maxSpecialCols > 1) {
        sheet.mergeCells(
          `${colNumToLetter(specialAreaStartCol)}${totalRowNum}:${colNumToLetter(
            specialAreaEndCol
          )}${totalRowNum}`
        );
      }
      const count = uniqueSchools.filter((s) => (specialAreas[s.schoolCode]?.length ?? 0) > 0).length;
      cell.value = count > 0 ? `พื้นที่พิเศษ ${count} โรงเรียน` : '—';
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else if (c === noteCol) {
      const totalQty = transfers.reduce((sum, t) => sum + t.quantity, 0);
      cell.value =
        transfers.length > 0
          ? `ตัดโอนรวม ${transfers.length} รายการ (${totalQty} อัตรา)`
          : '—';
      cell.alignment = { vertical: 'middle', horizontal: transfers.length > 0 ? 'left' : 'center' };
    }
  }

  if (transfers.length > 0) {
    const transferSheet = workbook.addWorksheet('รายการตัดโอนตำแหน่ง', {
      views: [{ state: 'frozen', ySplit: 3 }],
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });

    transferSheet.columns = [
      { width: 7 },
      { width: 30 },
      { width: 30 },
      { width: 20 },
      { width: 24 },
      { width: 14 },
      { width: 34 },
      { width: 20 },
    ];

    transferSheet.mergeCells('A1:H1');
    const tTitle = transferSheet.getCell('A1');
    tTitle.value = `รายการตัดโอนย้ายตำแหน่ง · ${yearLabel} (${options.periodLabel})`;
    tTitle.font = { name: 'TH Sarabun New', size: 17, bold: true, color: { argb: 'FF111827' } };
    tTitle.alignment = { vertical: 'middle', horizontal: 'left' };
    transferSheet.getRow(1).height = 26;

    transferSheet.mergeCells('A2:H2');
    const tSub = transferSheet.getCell('A2');
    const totalTransferQty = transfers.reduce((sum, t) => sum + t.quantity, 0);
    tSub.value = `รวมทั้งสิ้น ${transfers.length} รายการ (${totalTransferQty} อัตรา) · สพป.แม่ฮ่องสอน เขต 1`;
    tSub.font = { name: 'TH Sarabun New', size: 13, color: { argb: 'FF4B5563' } };
    tSub.alignment = { vertical: 'middle', horizontal: 'left' };
    transferSheet.getRow(2).height = 20;

    const tHeaders = [
      'ที่',
      'โรงเรียนต้นทาง (โอนออก)',
      'โรงเรียนปลายทาง (รับโอน)',
      'ประเภทตำแหน่ง',
      'ตำแหน่งเลขที่ / จ่ายตรง',
      'จำนวน (อัตรา)',
      'หมายเหตุ / เหตุผล',
      'วันที่บันทึก',
    ];
    tHeaders.forEach((h, idx) => {
      const cell = transferSheet.getCell(3, idx + 1);
      cell.value = h;
      cell.font = { name: 'TH Sarabun New', size: 13, bold: true, color: { argb: 'FF111827' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FE' } };
      cell.border = headerCellBorder;
    });
    transferSheet.getRow(3).height = 28;

    transfers.forEach((t, idx) => {
      const rNum = 4 + idx;
      const r = transferSheet.getRow(rNum);
      r.height = 24;
      const createdText = (() => {
        try {
          return new Date(t.createdAt).toLocaleString('th-TH', {
            dateStyle: 'short',
            timeStyle: 'short',
          });
        } catch {
          return t.createdAt;
        }
      })();
      const posParts: string[] = [];
      if (t.positionNumbers && t.positionNumbers.length > 0) {
        posParts.push(t.positionNumbers.join(', '));
      }
      if (t.directPayNumbers && t.directPayNumbers.length > 0) {
        posParts.push(`จ่ายตรง: ${t.directPayNumbers.join(', ')}`);
      }
      const posNosText = posParts.length > 0 ? posParts.join(' / ') : '—';
      const vals: Array<[ExcelJS.CellValue, 'left' | 'center']> = [
        [idx + 1, 'center'],
        [
          sanitizeSpreadsheetCell(
            t.fromSchoolCode === EXTERNAL_DISTRICT_CODE
              ? `[รับโอนจากเขตอื่น] ${t.fromSchoolName}`
              : `${t.fromSchoolName} (${t.fromSchoolCode})`
          ),
          'left',
        ],
        [
          sanitizeSpreadsheetCell(
            t.toSchoolCode === EXTERNAL_DISTRICT_CODE
              ? `[โอนไปเขตอื่น] ${t.toSchoolName}`
              : `${t.toSchoolName} (${t.toSchoolCode})`
          ),
          'left',
        ],
        [TRANSFER_POSITION_LABELS[t.positionType], 'center'],
        [sanitizeSpreadsheetCell(posNosText), posParts.length > 0 ? 'left' : 'center'],
        [t.quantity, 'center'],
        [t.note ? sanitizeSpreadsheetCell(t.note) : '—', t.note ? 'left' : 'center'],
        [createdText, 'center'],
      ];
      vals.forEach(([val, align], cIdx) => {
        const cell = r.getCell(cIdx + 1);
        cell.value = val;
        cell.font = { name: 'TH Sarabun New', size: 13, color: { argb: 'FF111827' } };
        cell.alignment = { vertical: 'middle', horizontal: align, wrapText: true };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF' },
        };
        cell.border = dataCellBorder;
        if (cIdx === 5) {
          cell.numFmt = '#,##0';
          cell.font = { ...cell.font, bold: true, color: { argb: 'FF1D4ED8' } };
        }
      });
    });

    const tTotalRowNum = 4 + transfers.length;
    const tTotalRow = transferSheet.getRow(tTotalRowNum);
    tTotalRow.height = 24;
    transferSheet.mergeCells(`A${tTotalRowNum}:E${tTotalRowNum}`);
    tTotalRow.getCell(1).value = `รวมทั้งหมด (${transfers.length} รายการ)`;
    tTotalRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
    tTotalRow.getCell(6).value = {
      formula: `SUM(F4:F${tTotalRowNum - 1})`,
      result: totalTransferQty,
    };
    tTotalRow.getCell(6).numFmt = '#,##0';
    tTotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' };
    tTotalRow.getCell(7).value = '—';
    tTotalRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };
    tTotalRow.getCell(8).value = '—';
    tTotalRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };
    for (let c = 1; c <= 8; c += 1) {
      const cell = tTotalRow.getCell(c);
      cell.font = { name: 'TH Sarabun New', size: 13, bold: true, color: { argb: 'FF0F172A' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
        bottom: { style: 'double', color: { argb: 'FF1E3A8A' } },
        left: dataCellBorder.left ?? { style: 'thin', color: { argb: 'FF93C5FD' } },
        right: dataCellBorder.right ?? { style: 'thin', color: { argb: 'FF93C5FD' } },
      };
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safePeriod = (options.periodLabel || 'ล่าสุด').replace(/\s+/g, '_');
  link.download = `อัตรากำลังภาพรวม_${safePeriod}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
