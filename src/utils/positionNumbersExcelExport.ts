import ExcelJS from 'exceljs';
import type { SchoolStaffingRecord } from '../types/staffing';
import { sanitizeSpreadsheetCell } from './formatters';
import type { PositionTransfer } from './overallStaffingModel';
import {
  buildOutgoingTransferLookup,
  computeSchoolPositionReconciliation,
  findOutgoingTransferForItem,
  POSITION_CATEGORY_LABELS,
  type SchoolPositionItem,
} from './positionNumbersModel';

export async function exportPositionNumbersExcel(
  items: readonly SchoolPositionItem[],
  records: readonly SchoolStaffingRecord[],
  transfers: readonly PositionTransfer[],
  periodLabel: string
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'สพป.แม่ฮ่องสอน เขต 1';
  workbook.created = new Date();

  const headerBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF94A3B8' } },
    left: { style: 'thin', color: { argb: 'FF94A3B8' } },
    bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
    right: { style: 'thin', color: { argb: 'FF94A3B8' } },
  };
  const cellBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };

  // Map transferred positionNos & directPayNos in active period
  const outgoingLookup = buildOutgoingTransferLookup(transfers);
  const incomingCountBySchool = new Map<string, number>();
  const outgoingCountBySchool = new Map<string, number>();
  for (const t of transfers) {
    outgoingCountBySchool.set(
      t.fromSchoolCode,
      (outgoingCountBySchool.get(t.fromSchoolCode) ?? 0) + t.quantity
    );
    incomingCountBySchool.set(
      t.toSchoolCode,
      (incomingCountBySchool.get(t.toSchoolCode) ?? 0) + t.quantity
    );
  }

  const recordByCode = new Map(records.map((r) => [r.school_code, r]));

  // Sheet 1: Full Registry
  const sheet = workbook.addWorksheet('ทะเบียนตำแหน่งเลขที่', {
    views: [{ state: 'frozen', ySplit: 3 }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  sheet.columns = [
    { width: 7 },
    { width: 14 },
    { width: 28 },
    { width: 15 },
    { width: 15 },
    { width: 16 },
    { width: 24 },
    { width: 14 },
    { width: 22 },
    { width: 20 },
    { width: 18 },
    { width: 26 },
    { width: 26 },
  ];

  sheet.mergeCells('A1:M1');
  const title = sheet.getCell('A1');
  title.value = `ทะเบียนตำแหน่งเลขที่รายโรงเรียน · สพป.แม่ฮ่องสอน เขต 1 (${periodLabel || 'ทั้งหมด'})`;
  title.font = { name: 'TH Sarabun New', size: 17, bold: true, color: { argb: 'FF111827' } };
  title.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells('A2:M2');
  const sub = sheet.getCell('A2');
  sub.value = `จำนวนทั้งหมด ${items.length} ตำแหน่ง · รองรับเลขที่จ่ายตรง ตำแหน่งเลขที่ จ.18 และแบ่งหมวดผู้บริหาร ข้าราชการครู พรก. อัตราจ้าง`;
  sub.font = { name: 'TH Sarabun New', size: 13, color: { argb: 'FF4B5563' } };
  sub.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(2).height = 20;

  const headers = [
    'ที่',
    'รหัสหน่วยงาน/ร.ร.',
    'หน่วยงาน / โรงเรียน',
    'อำเภอ',
    'เลขที่จ่ายตรง',
    'ตำแหน่งเลขที่ (จ.18)',
    'หมวดตำแหน่ง',
    'สถานะ',
    'ตำแหน่ง',
    'อันดับ / วิทยฐานะ',
    'วิชาเอก',
    'สถานะตัดโอน (งวดนี้)',
    'หมายเหตุ',
  ];
  headers.forEach((h, idx) => {
    const cell = sheet.getCell(3, idx + 1);
    cell.value = h;
    cell.font = { name: 'TH Sarabun New', size: 13, bold: true, color: { argb: 'FF111827' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FE' } };
    cell.border = headerBorder;
  });
  sheet.getRow(3).height = 28;

  items.forEach((item, idx) => {
    const r = sheet.getRow(4 + idx);
    r.height = 22;
    const rec = recordByCode.get(item.schoolCode);
    const tx = findOutgoingTransferForItem(outgoingLookup, item);
    const txText = tx ? `ตัดโอนออก → ${tx.toSchoolName}` : 'ปกติ';
    const rowVals: Array<[string | number, 'left' | 'center']> = [
      [idx + 1, 'center'],
      [sanitizeSpreadsheetCell(item.schoolCode), 'center'],
      [sanitizeSpreadsheetCell(item.schoolName || rec?.school_name || item.schoolCode), 'left'],
      [
        sanitizeSpreadsheetCell(
          item.unitType === 'district_office' ? 'สพป.มส.1' : rec?.district ?? '—'
        ),
        'center',
      ],
      [item.directPayNo ? sanitizeSpreadsheetCell(item.directPayNo) : '—', 'center'],
      [sanitizeSpreadsheetCell(item.positionNo), 'center'],
      [POSITION_CATEGORY_LABELS[item.category], 'left'],
      [item.status === 'vacant' ? 'ตำแหน่งว่าง' : 'มีผู้ครอง', 'center'],
      [item.positionTitle ? sanitizeSpreadsheetCell(item.positionTitle) : '—', 'left'],
      [item.academicRank ? sanitizeSpreadsheetCell(item.academicRank) : '—', 'left'],
      [item.majorSubject ? sanitizeSpreadsheetCell(item.majorSubject) : '—', 'left'],
      [sanitizeSpreadsheetCell(txText), tx ? 'left' : 'center'],
      [item.note ? sanitizeSpreadsheetCell(item.note) : '—', 'left'],
    ];

    rowVals.forEach(([val, align], cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = val;
      cell.font = {
        name: 'TH Sarabun New',
        size: 12.5,
        bold: cIdx === 4 || cIdx === 5,
        color: {
          argb:
            cIdx === 7 && item.status === 'vacant'
              ? 'FFB45309'
              : cIdx === 11 && tx
                ? 'FF1E3A8A'
                : 'FF111827',
        },
      };
      cell.alignment = { vertical: 'middle', horizontal: align, wrapText: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: idx % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF' },
      };
      cell.border = cellBorder;
    });
  });

  // Sheet 2: J.18 Reconciliation by School
  if (records.length > 0) {
    const recSheet = workbook.addWorksheet('ตรวจสอบยอดเทียบ จ.18', {
      views: [{ state: 'frozen', ySplit: 3 }],
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
      },
    });
    recSheet.columns = [
      { width: 7 },
      { width: 14 },
      { width: 30 },
      { width: 14 },
      { width: 15 },
      { width: 15 },
      { width: 16 },
      { width: 16 },
      { width: 14 },
      { width: 14 },
      { width: 18 },
      { width: 22 },
    ];
    recSheet.mergeCells('A1:L1');
    const rt = recSheet.getCell('A1');
    rt.value = `สรุปการลงทะเบียนตำแหน่งเลขที่เทียบยอด จ.18 · ${periodLabel}`;
    rt.font = { name: 'TH Sarabun New', size: 17, bold: true, color: { argb: 'FF111827' } };
    recSheet.getRow(1).height = 26;

    recSheet.mergeCells('A2:L2');
    recSheet.getCell('A2').value = 'เปรียบเทียบจำนวนตำแหน่งเลขที่ที่บันทึกไว้ กับยอดถือจ่ายจริงตามบัญชี จ.18 อัตราเสริม และการตัดโอนงวดนี้';
    recSheet.getCell('A2').font = { name: 'TH Sarabun New', size: 13, color: { argb: 'FF4B5563' } };
    recSheet.getRow(2).height = 20;

    const rHeaders = [
      'ที่',
      'รหัสโรงเรียน',
      'โรงเรียน',
      'อำเภอ',
      'ผอ. (บันทึก/จ.18)',
      'รอง ผอ. (บันทึก/จ.18)',
      'ครูครอง (บันทึก/จ.18)',
      'ครูว่าง (บันทึก/จ.18)',
      'พรก. (บันทึก/จริง)',
      'จ้าง (บันทึก/จริง)',
      'สรุปรวม (บันทึก/เป้า)',
      'ตัดโอนงวดนี้ (เข้า/ออก)',
    ];
    rHeaders.forEach((h, idx) => {
      const c = recSheet.getCell(3, idx + 1);
      c.value = h;
      c.font = { name: 'TH Sarabun New', size: 12.5, bold: true, color: { argb: 'FF111827' } };
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FE' } };
      c.border = headerBorder;
    });
    recSheet.getRow(3).height = 28;

    const itemsBySchool = new Map<string, SchoolPositionItem[]>();
    for (const item of items) {
      const list = itemsBySchool.get(item.schoolCode) ?? [];
      list.push(item);
      itemsBySchool.set(item.schoolCode, list);
    }

    records.forEach((rec, idx) => {
      const sItems = itemsBySchool.get(rec.school_code) ?? [];
      const cmp = computeSchoolPositionReconciliation(rec, sItems);
      const inQty = incomingCountBySchool.get(rec.school_code) ?? 0;
      const outQty = outgoingCountBySchool.get(rec.school_code) ?? 0;
      const txSummary =
        inQty === 0 && outQty === 0
          ? '—'
          : [inQty > 0 ? `เข้า +${inQty}` : '', outQty > 0 ? `ออก -${outQty}` : '']
              .filter(Boolean)
              .join(' · ');
      const r = recSheet.getRow(4 + idx);
      r.height = 22;
      const vals: Array<[string | number, 'left' | 'center']> = [
        [rec.seq_no, 'center'],
        [sanitizeSpreadsheetCell(rec.school_code), 'center'],
        [sanitizeSpreadsheetCell(rec.school_name), 'left'],
        [sanitizeSpreadsheetCell(rec.district), 'center'],
        [`${cmp.directorRegistered}/${cmp.directorActual + cmp.directorVacant}`, 'center'],
        [`${cmp.deputyRegistered}/${cmp.deputyActual + cmp.deputyVacant}`, 'center'],
        [`${cmp.teacherOccupiedRegistered}/${cmp.teacherOccupiedJ18}`, 'center'],
        [`${cmp.teacherVacantRegistered}/${cmp.teacherVacantJ18}`, 'center'],
        [`${cmp.royalDecreeRegistered}/${cmp.royalDecreeJ18}`, 'center'],
        [`${cmp.contractRegistered}/${cmp.contractJ18}`, 'center'],
        [`${cmp.totalRegisteredCore}/${cmp.totalExpectedCore}`, 'center'],
        [txSummary, 'center'],
      ];
      const complete = cmp.totalRegisteredCore === cmp.totalExpectedCore && cmp.totalExpectedCore > 0;
      vals.forEach(([val, align], cIdx) => {
        const cell = r.getCell(cIdx + 1);
        cell.value = val;
        cell.font = {
          name: 'TH Sarabun New',
          size: 12.5,
          bold: cIdx === 10 || (cIdx === 11 && txSummary !== '—'),
          color: {
            argb:
              cIdx === 10 && complete
                ? 'FF15803D'
                : cIdx === 11 && txSummary !== '—'
                  ? 'FF1E3A8A'
                  : 'FF111827',
          },
        };
        cell.alignment = { vertical: 'middle', horizontal: align };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: {
            argb:
              cIdx === 10 && complete
                ? 'FFDCFCE7'
                : idx % 2 === 1
                  ? 'FFF8FAFC'
                  : 'FFFFFFFF',
          },
        };
        cell.border = cellBorder;
      });
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safePeriod = (periodLabel || 'ล่าสุด').replace(/\s+/g, '_');
  link.download = `ทะเบียนตำแหน่งเลขที่_${safePeriod}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
