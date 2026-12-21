import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import Decimal from 'decimal.js';
import type { ReportResult } from '../../shared/types';

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
const reportPeriod = (report: ReportResult) => ['balance-sheet', 'net-worth', 'debt'].includes(report.type) ? `As of ${report.to}` : `${report.from} to ${report.to}`;
function convertedAmount(report:ReportResult,amount:string|null):string {
  if(amount===null)return 'Unavailable: missing rates';
  const currency=report.conversion!.currency;
  let places=2;try{places=new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits??2;}catch{/* Use two places for unknown codes. */}
  return `${new Decimal(amount).toDecimalPlaces(places,Decimal.ROUND_HALF_UP).toFixed(places)} ${currency}`;
}
function conversionRows(report:ReportResult):string[][] {
  if(!report.conversion)return [];
  const {currency,basis,groups,failedYears}=report.conversion;
  const output=[['Estimated conversion',currency],['Rate basis',basis==='closing-date'?'Closing date':'Entry dates'],['Disclosure','Reference estimates; not official accounting rates.']];
  for(const group of groups){
    const value=group.valuation;
    output.push([group.label,convertedAmount(report,value.total)]);
    for(const missing of value.missing)output.push(['Missing rate',`${missing.currency} on ${missing.date}`]);
    for(const rate of value.ratesUsed)output.push(['Rate',`1 ${rate.base} = ${rate.rate} ${rate.quote}; ${rate.source}; observed ${rate.effectiveDate}${rate.requestedDate?`; requested ${rate.requestedDate}`:''}`]);
  }
  if(report.conversion.trend.length){output.push(['Estimated monthly trend','Income','Expenses']);for(const point of report.conversion.trend)output.push([point.month,convertedAmount(report,point.income.total),convertedAmount(report,point.expenses.total)]);}
  if(failedYears.length)output.push(['Some rate lookups failed',failedYears.join(', ')]);
  return output;
}

export function reportCsv(report: ReportResult): Buffer {
  const output = [['Report', report.title], ['Period', reportPeriod(report)], ['Generated', report.generatedAt], [], ['Currency', 'Account', 'Class', 'Amount']];
  if(report.conversion)output[4]!.push(`Estimated (${report.conversion.currency})`);
  for (const section of report.sections) { for (const row of section.rows) {const converted=report.conversion?.rows.find(item=>item.accountId===row.id);output.push([section.currency, row.name, row.class ?? '', row.amount,...(converted?[convertedAmount(report,converted.valuation.total)]:[])]);} output.push([section.currency, 'Total', '', section.total]); }
  if (report.trend?.length) { output.push([], ['Month', 'Currency', 'Income', 'Expenses']); for (const point of report.trend) output.push([point.month, point.currency, point.income, point.expenses]); }
  if(report.conversion)output.push([], ...conversionRows(report));
  return Buffer.from(output.map((values) => values.map((value) => csvCell(String(value))).join(',')).join('\r\n'), 'utf8');
}

export async function reportXlsx(report: ReportResult): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook(); workbook.creator = 'Tillgrove'; const sheet = workbook.addWorksheet(report.title.slice(0, 31));
  sheet.addRow([report.title]); sheet.addRow([reportPeriod(report)]); sheet.addRow([]); sheet.addRow(['Currency', 'Account', 'Class', 'Amount',...(report.conversion?[`Estimated (${report.conversion.currency})`]:[])]);
  for (const section of report.sections) { for (const item of section.rows) {const converted=report.conversion?.rows.find(row=>row.accountId===item.id);sheet.addRow([section.currency, item.name, item.class ?? '', item.amount,...(converted?[convertedAmount(report,converted.valuation.total)]:[])]);} const total = sheet.addRow([section.currency, 'Total', '', section.total]); total.font = { bold: true }; }
  if (report.trend?.length) { sheet.addRow([]); sheet.addRow(['Month', 'Currency', 'Income', 'Expenses']); for (const point of report.trend) sheet.addRow([point.month, point.currency, point.income, point.expenses]); }
  if(report.conversion){sheet.addRow([]);for(const item of conversionRows(report))sheet.addRow(item);}
  sheet.columns = [{ width: 18 }, { width: 38 }, { width: 22 }, { width: 20 },{width:24}]; sheet.getRow(1).font = { bold: true, size: 16 };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function reportPdf(report: ReportResult): Promise<Buffer> {
  const document = await PDFDocument.create(); const font = await document.embedFont(StandardFonts.Helvetica); const bold = await document.embedFont(StandardFonts.HelveticaBold);
  let page = document.addPage([595, 842]); let y = 800;
  const draw = (text: string, size = 10, isBold = false) => { if (y < 45) { page = document.addPage([595, 842]); y = 800; } page.drawText(text.replace(/[^\x20-\x7E]/g, '-'), { x: 42, y, size, font: isBold ? bold : font, color: rgb(0.12, 0.16, 0.22) }); y -= size + 7; };
  draw(report.title, 18, true); draw(reportPeriod(report), 10); y -= 8;
  for (const section of report.sections) { draw(section.currency, 12, true); for (const item of section.rows) {const converted=report.conversion?.rows.find(row=>row.accountId===item.id);draw(`${item.name} (${item.class ?? ''})    ${item.amount}${converted?`    Estimated: ${convertedAmount(report,converted.valuation.total)}`:''}`);} draw(`Total    ${section.total}`, 11, true); y -= 8; }
  if (report.trend?.length) { draw('Monthly trend', 12, true); for (const point of report.trend) draw(`${point.month} · ${point.currency}    Income ${point.income}    Expenses ${point.expenses}`); }
  if(report.conversion){y-=8;for(const item of conversionRows(report))draw(item.join(': '));}
  if (report.excludesDeleted) draw('Disclosure: soft-deleted entries are excluded.', 9);
  return Buffer.from(await document.save());
}
