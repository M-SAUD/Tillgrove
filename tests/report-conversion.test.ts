import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeDatabase, openDatabase } from '../src/main/db/client';
import { ledgerService } from '../src/main/services/ledger.service';
import { setManualExchangeRate } from '../src/main/services/exchange-rates.service';
import { generateReport } from '../src/main/services/report-conversion.service';
import { reportCsv, reportPdf, reportXlsx } from '../src/main/services/export.service';

let directory:string;
beforeEach(()=>{directory=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-report-fx-'));openDatabase(directory);});
afterEach(()=>{vi.unstubAllGlobals();closeDatabase();fs.rmSync(directory,{recursive:true,force:true});});

it('uses entry-date rates for flows and closing-date rates for snapshot balances without changing ledger values',async()=>{
 const workspace=ledgerService.createWorkspace({name:'Fictional',currency:'USD',locale:'en-US',timezone:'UTC',fiscalYearStartMonth:1});
 const account=ledgerService.createAccount({workspaceId:workspace.id,name:'Euro account',type:'cash',currency:'EUR'});
 const income=ledgerService.listCategories(workspace.id).find(item=>item.kind==='income')!;
 ledgerService.createTransaction({workspaceId:workspace.id,date:'2025-01-10',type:'income',amount:'100',toAccountId:account.id,categoryId:income.id});
 ledgerService.createTransaction({workspaceId:workspace.id,date:'2025-02-10',type:'income',amount:'50',toAccountId:account.id,categoryId:income.id});
 setManualExchangeRate(workspace.id,{base:'EUR',quote:'USD',rate:'1.2',effectiveDate:'2025-01-01'});
 setManualExchangeRate(workspace.id,{base:'EUR',quote:'USD',rate:'1.5',effectiveDate:'2025-02-01'});
 vi.stubGlobal('fetch',vi.fn());
 const flow=await generateReport(workspace.id,'profit-loss','2025-01-01','2025-02-28','USD');
 expect(flow.sections[0]?.total).toBe('150');
 expect(flow.conversion?.groups[0]?.valuation.total).toBe('195');
 expect(flow.conversion?.rows.find(item=>item.accountId===flow.sections[0]?.rows[0]?.id)?.valuation.total).toBe('195');
 expect(flow.conversion?.basis).toBe('entry-date');
 const snapshot=await generateReport(workspace.id,'net-worth','2025-02-01','2025-02-28','USD');
 expect(snapshot.conversion?.groups[0]?.valuation.total).toBe('225');
 expect(snapshot.conversion?.basis).toBe('closing-date');
 expect(ledgerService.listAccounts(workspace.id)[0]?.balance).toBe('150');
 const sheet=await generateReport(workspace.id,'balance-sheet','2025-02-01','2025-02-28','USD');
 expect(sheet.conversion?.groups.map(item=>item.label)).toEqual(['Assets','Liabilities','Equity']);
 expect(sheet.conversion?.groups[0]?.valuation.total).toBe('225');
 expect(vi.mocked(fetch)).not.toHaveBeenCalled();
 const csv=reportCsv(flow).toString('utf8');
 expect(csv).toContain('195.00 USD');expect(csv).toContain('observed 2025-01-01');
 const book=new ExcelJS.Workbook();await book.xlsx.load(await reportXlsx(flow) as never);
 expect(JSON.stringify(book.worksheets[0]?.getSheetValues())).toContain('195.00 USD');
 expect((await reportPdf(flow)).subarray(0,4).toString()).toBe('%PDF');
 const trend=await generateReport(workspace.id,'income-expense-trend','2025-01-01','2025-02-28','USD');
 expect(trend.conversion?.trend.map(point=>[point.month,point.income.total,point.expenses.total])).toEqual([['2025-01','120','0'],['2025-02','75','0']]);
 expect(reportCsv(trend).toString()).toContain('Estimated monthly trend');
});

it('keeps a zero-native category visible when rate changes make its converted value non-zero',async()=>{
 const workspace=ledgerService.createWorkspace({name:'Fictional',currency:'USD',locale:'en-US',timezone:'UTC',fiscalYearStartMonth:1});
 const account=ledgerService.createAccount({workspaceId:workspace.id,name:'Euro',type:'cash',currency:'EUR'}),categories=ledgerService.listCategories(workspace.id).filter(item=>item.kind==='income');
 const original=ledgerService.createTransaction({workspaceId:workspace.id,date:'2025-01-10',type:'income',amount:'100',toAccountId:account.id,categoryId:categories[0]!.id});
 ledgerService.replaceTransaction(original.id,{workspaceId:workspace.id,date:'2025-02-10',type:'income',amount:'100',toAccountId:account.id,categoryId:categories[1]!.id});
 setManualExchangeRate(workspace.id,{base:'EUR',quote:'USD',rate:'1.2',effectiveDate:'2025-01-01'});setManualExchangeRate(workspace.id,{base:'EUR',quote:'USD',rate:'1.5',effectiveDate:'2025-02-01'});
 const report=await generateReport(workspace.id,'profit-loss','2025-01-01','2025-02-28','USD');
 const originalRow=report.sections.flatMap(section=>section.rows).find(row=>row.name===categories[0]!.name)!;
 expect(originalRow.amount).toBe('0');expect(report.conversion?.rows.find(row=>row.accountId===originalRow.id)?.valuation.total).toBe('-30');
 expect(report.conversion?.groups[0]?.valuation.total).toBe('120');
 expect(reportCsv(report).toString()).toContain('-30.00 USD');
});

it('keeps native report results available when historical conversion is incomplete',async()=>{
 const workspace=ledgerService.createWorkspace({name:'Fictional',currency:'USD',locale:'en-US',timezone:'UTC',fiscalYearStartMonth:1});
 const account=ledgerService.createAccount({workspaceId:workspace.id,name:'Euro account',type:'cash',currency:'EUR'}),income=ledgerService.listCategories(workspace.id).find(item=>item.kind==='income')!;
 ledgerService.createTransaction({workspaceId:workspace.id,date:'2025-01-10',type:'income',amount:'20',toAccountId:account.id,categoryId:income.id});
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:false}));
 const report=await generateReport(workspace.id,'profit-loss','2025-01-01','2025-01-31','USD');
 expect(report.sections[0]?.total).toBe('20');
 expect(report.conversion?.groups[0]?.valuation).toMatchObject({total:null,missing:[{currency:'EUR',date:'2025-01-10'}]});
 expect(reportCsv(report).toString()).toContain('Unavailable: missing rates');
 const trend=await generateReport(workspace.id,'income-expense-trend','2025-01-01','2025-01-31','USD');
 expect(trend.conversion?.trend[0]).toMatchObject({month:'2025-01',income:{total:null},expenses:{total:'0'}});
 expect(reportCsv(trend).toString()).toContain('Unavailable: missing rates');
});

it('retains a supported converted row when another currency is rejected',async()=>{
 const workspace=ledgerService.createWorkspace({name:'Fictional',currency:'USD',locale:'en-US',timezone:'UTC',fiscalYearStartMonth:1});
 const income=ledgerService.listCategories(workspace.id).find(item=>item.kind==='income')!;
 for(const currency of ['EUR','ZZZ']){const account=ledgerService.createAccount({workspaceId:workspace.id,name:`${currency} example`,type:'cash',currency});ledgerService.createTransaction({workspaceId:workspace.id,date:'2025-01-05',type:'income',amount:'80',toAccountId:account.id,categoryId:income.id});}
 vi.stubGlobal('fetch',vi.fn(async(input:string)=>{const quotes=new URL(input).searchParams.get('quotes');return quotes?.includes('ZZZ')?{ok:false,status:422}:{ok:true,status:200,json:async()=>[{base:'USD',quote:'EUR',rate:0.8,date:'2025-01-03'}]};}));
 const report=await generateReport(workspace.id,'profit-loss','2025-01-01','2025-01-31','USD');
 const euroRow=report.sections.find(section=>section.currency==='EUR')!.rows[0]!,missingRow=report.sections.find(section=>section.currency==='ZZZ')!.rows[0]!;
 expect(report.conversion?.rows.find(row=>row.accountId===euroRow.id)?.valuation.total).toBe('100');
 expect(report.conversion?.rows.find(row=>row.accountId===missingRow.id)?.valuation.total).toBeNull();
 expect(report.conversion?.groups[0]?.valuation.total).toBeNull();
});
