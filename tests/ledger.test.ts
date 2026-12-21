import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach,beforeEach,describe,expect,it } from 'vitest';
import { closeDatabase,getSqlite,openDatabase } from '../src/main/db/client';
import { DomainError,LedgerService,money } from '../src/main/services/ledger.service';

let directory='',service:LedgerService;
beforeEach(()=>{directory=fs.mkdtempSync(path.join(os.tmpdir(),'elite-ledger-v2-'));openDatabase(directory);service=new LedgerService()});
afterEach(()=>{closeDatabase();fs.rmSync(directory,{recursive:true,force:true})});
const workspace=()=>service.createWorkspace({name:'Test Workspace',locale:'en-LK',currency:'LKR',timezone:'Asia/Colombo',fiscalYearStartMonth:4});
const setup=()=>{const w=workspace(),cash=service.createAccount({workspaceId:w.id,name:'Till',type:'cash',currency:'LKR',openingAmount:''}),bank=service.createAccount({workspaceId:w.id,name:'Bank',type:'debit_card',currency:'LKR',openingAmount:'0'}),income=service.listCategories(w.id).find((item)=>item.kind==='income')!,expense=service.listCategories(w.id).find((item)=>item.kind==='expense')!;return{w,cash,bank,income,expense}};

describe('dated report postings',()=>{
 it('uses posting dates for flows and the closing date for cumulative snapshots, excluding deleted and other workspace entries',()=>{
  const {w,cash,income,expense}=setup();
  service.createTransaction({workspaceId:w.id,date:'2026-01-02',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id});
  service.createTransaction({workspaceId:w.id,date:'2026-02-03',type:'expense',amount:'20',fromAccountId:cash.id,categoryId:expense.id});
  const removed=service.createTransaction({workspaceId:w.id,date:'2026-02-04',type:'expense',amount:'7',fromAccountId:cash.id,categoryId:expense.id});
  service.removeTransaction(removed.id);
  const other=setup();
  service.createTransaction({workspaceId:other.w.id,date:'2026-02-03',type:'income',amount:'999',toAccountId:other.cash.id,categoryId:other.income.id});
  expect(service.reportDatedAmounts(w.id,'profit-loss','2026-02-01','2026-02-28')).toEqual([{date:'2026-02-03',currency:'LKR',amount:'-20'}]);
  expect(service.reportDatedAmounts(w.id,'net-worth','2026-02-01','2026-02-28')).toEqual([{date:'2026-02-28',currency:'LKR',amount:'100'},{date:'2026-02-28',currency:'LKR',amount:'-20'}]);
  expect(service.report(w.id,'net-worth','2026-02-01','2026-02-28').sections.find(section=>section.currency==='LKR')?.total).toBe('80');
  expect(service.report(w.id,'cash-flow','2026-02-01','2026-02-28').sections.find(section=>section.currency==='LKR')?.total).toBe('-20');
  expect(()=>service.reportDatedAmounts(w.id,'profit-loss','2026-02-30','2026-02-28')).toThrow();
  expect(()=>service.reportDatedAmounts('missing','profit-loss','2026-02-01','2026-02-28')).toThrow();
 });
});

describe('schema v2',()=>{
 it('initializes version 3 and neutral workspaces with categories but no visible accounts',()=>{const w=workspace();expect((getSqlite().prepare('PRAGMA user_version').get() as {user_version:number}).user_version).toBe(3);expect(service.listWorkspaces()[0]).not.toHaveProperty('type');expect(service.listAccounts(w.id)).toEqual([]);expect(service.listCategories(w.id).length).toBeGreaterThan(20)});
 it('preserves a v1 database and attachments until migration is available',()=>{closeDatabase();const file=path.join(directory,'elite-ledger.sqlite'),legacy=new DatabaseSync(file);legacy.exec("CREATE TABLE profiles(id TEXT); INSERT INTO profiles VALUES('legacy'); PRAGMA user_version=1;");legacy.close();const attachments=path.join(directory,'attachments');fs.mkdirSync(attachments);fs.writeFileSync(path.join(attachments,'receipt.pdf'),'old');expect(()=>openDatabase(directory)).toThrow('have not been changed');const check=new DatabaseSync(file);expect(check.prepare('SELECT id FROM profiles').get()).toEqual({id:'legacy'});expect((check.prepare('PRAGMA user_version').get() as {user_version:number}).user_version).toBe(1);check.close();expect(fs.readFileSync(path.join(attachments,'receipt.pdf'),'utf8')).toBe('old')});
});

describe('workspace regional validation',()=>{
 it('rejects invalid regional settings without changing existing data',()=>{const existing=workspace(),input={name:'Another',locale:'en-US',currency:'USD',timezone:'UTC',fiscalYearStartMonth:1};for(const change of [{locale:'invalid_locale'},{timezone:'Not/AZone'}]) expect(()=>service.createWorkspace({...input,...change})).toThrow();expect(service.listWorkspaces()).toHaveLength(1);expect(service.listCategories(existing.id).length).toBeGreaterThan(0);expect(service.createWorkspace({...input,locale:' en-GB ',timezone:' Europe/London ' } )).toMatchObject({locale:'en-GB',timezone:'Europe/London'});});
});

describe('recording history',()=>{
 it('uses original recording times, excludes deleted and sample records, and does not count a correction as a new recording',()=>{
  const {w,cash,income}=setup();
  const original=service.createTransaction({workspaceId:w.id,date:'2020-01-01',type:'income',amount:'10',toAccountId:cash.id,categoryId:income.id});
  const replacement=service.replaceTransaction(original.id,{workspaceId:w.id,date:'2026-01-01',type:'income',amount:'11',toAccountId:cash.id,categoryId:income.id});
  expect(service.recordingTimes(w.id)).toEqual([original.createdAt]);
  expect(service.recordingTimes(service.createDemo().id)).toEqual([]);
  service.removeTransaction(replacement.id);
  expect(service.recordingTimes(w.id)).toEqual([original.createdAt]);
 });
});

describe('milestone count', () => {
 it('counts all current transactions beyond the list limit, excludes sample workspaces, and does not double-count corrections', () => {
  const {w,cash,income} = setup();
  const original = service.createTransaction({workspaceId:w.id,date:'2026-01-01',type:'income',amount:'1',toAccountId:cash.id,categoryId:income.id});
  const replacement = service.replaceTransaction(original.id,{workspaceId:w.id,date:'2026-01-02',type:'income',amount:'1',toAccountId:cash.id,categoryId:income.id});
  expect(service.milestoneCount(w.id)).toBe(1);
  expect(service.milestoneCount(service.createDemo().id)).toBe(0);
  service.removeTransaction(replacement.id);
  expect(service.milestoneCount(w.id)).toBe(0);
  const insert = getSqlite().prepare("INSERT INTO journal_entries(id,workspace_id,date,type,description,currency,amount,created_at) VALUES(?,?,'2026-01-01','income','fictional','LKR','1','2026-01-01T00:00:00Z')");
  for (let index = 0; index < 1001; index++) insert.run(`fictional-${index}`, w.id);
  expect(service.milestoneCount(w.id)).toBe(1001);
 });
});

describe('sample workspaces',()=>{
 it('isolates sample records and only permits removal of marked demos',()=>{const real=workspace(),demo=service.createDemo();expect(service.listTransactions(demo.id).length).toBeGreaterThanOrEqual(2);expect(service.listTransactions(real.id)).toEqual([]);expect(()=>service.removeDemo(real.id)).toThrow('Only a sample');service.removeDemo(demo.id);expect(service.listWorkspaces().map((item)=>item.id)).toEqual([real.id]);expect(service.listCategories(real.id).length).toBeGreaterThan(0)});
});

describe('accounts and categories',()=>{
 it('treats a blank opening amount as zero and keeps type/currency out of updates',()=>{const{cash}=setup();expect(cash.balance).toBe('0');expect(()=>service.updateAccount(cash.id,{name:'Cash drawer'})).not.toThrow();expect(service.accountDetail(cash.id).account).toMatchObject({name:'Cash drawer',type:'cash',currency:'LKR'})});
 it('archives and restores, but rejects deletion after use',()=>{const{w,cash,income}=setup();service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id});service.archiveAccount(cash.id,true);expect(service.listAccounts(w.id)).toHaveLength(1);service.archiveAccount(cash.id,false);expect(()=>service.deleteAccount(cash.id)).toThrowError(DomainError);expect(()=>service.deleteCategory(income.id)).toThrow('Archive it instead')});
 it('permanently deletes unused records',()=>{const{w}=setup(),unused=service.createAccount({workspaceId:w.id,name:'Unused',type:'virtual',currency:'USD'}),category=service.createCategory({workspaceId:w.id,name:'Unused category',kind:'expense'});service.deleteAccount(unused.id);service.deleteCategory(category.id);expect(service.listAccounts(w.id,true).some((item)=>item.id===unused.id)).toBe(false);expect(service.listCategories(w.id,true).some((item)=>item.id===category.id)).toBe(false)});
});

describe('posting and audit',()=>{
 it('posts transfer fees atomically and keeps them linked through corrections and deletion',()=>{const{w,bank,expense,income}=setup(),usd=service.createAccount({workspaceId:w.id,name:'USD Wallet',type:'virtual',currency:'USD'}),input={workspaceId:w.id,date:'2026-08-04',type:'transfer' as const,amount:'100',fromAccountId:bank.id,toAccountId:usd.id,receivedAmount:'30',fee:{amount:'2',categoryId:expense.id,treatment:'separate' as const}};const first=service.createTransaction(input);expect(first.fee).toEqual(input.fee);expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('-102');expect(service.listAccounts(w.id).find(item=>item.id===usd.id)?.balance).toBe('30');const fee=service.listTransactions(w.id).find(item=>item.transferFeeParentId===first.id)!;expect(()=>service.removeTransaction(fee.id)).toThrow('related transfer');expect(()=>service.createTransaction({...input,fee:{...input.fee,categoryId:income.id}})).toThrow();expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('-102');const replacement=service.replaceTransaction(first.id,{...input,receivedAmount:'29',fee:{...input.fee,amount:'3',treatment:'withheld'}});expect(replacement.fee?.treatment).toBe('withheld');expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('-100');expect(service.listAccounts(w.id).find(item=>item.id===usd.id)?.balance).toBe('29');expect(service.report(w.id,'profit-loss','2026-08-01','2026-08-31').sections.find(section=>section.currency==='LKR')?.total).toBe('-3');service.removeTransaction(replacement.id);expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('0');expect(service.listAccounts(w.id).find(item=>item.id===usd.id)?.balance).toBe('0');service.restoreTransaction(replacement.id);expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('-100');expect(service.listAccounts(w.id).find(item=>item.id===usd.id)?.balance).toBe('29');});
 it('records the actual received amount for a cross-currency transfer',()=>{const{w,bank}=setup(),usd=service.createAccount({workspaceId:w.id,name:'USD Wallet',type:'virtual',currency:'USD'});const entry=service.createTransaction({workspaceId:w.id,date:'2026-08-04',type:'transfer',amount:'300',fromAccountId:bank.id,toAccountId:usd.id,receivedAmount:'1.23'});expect(service.listAccounts(w.id).find(item=>item.id===bank.id)?.balance).toBe('-300');expect(service.listAccounts(w.id).find(item=>item.id===usd.id)?.balance).toBe('1.23');expect(entry.exchangeRate).toBe('0.0041');expect(()=>service.createTransaction({workspaceId:w.id,date:'2026-08-04',type:'transfer',amount:'1',fromAccountId:bank.id,toAccountId:usd.id,receivedAmount:'1',exchangeRate:'1'})).toThrow();expect(()=>service.createTransaction({workspaceId:w.id,date:'2026-08-04',type:'transfer',amount:'0.1',fromAccountId:bank.id,toAccountId:usd.id,exchangeRate:'0.00000001'})).toThrow('received amount');});
 it('derives currencies and balances income, expense, and cross-currency transfer',()=>{const{w,cash,bank,income,expense}=setup();service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'1000.12345678',toAccountId:cash.id,categoryId:income.id});service.createTransaction({workspaceId:w.id,date:'2026-08-02',type:'expense',amount:'250',fromAccountId:cash.id,categoryId:expense.id});service.createTransaction({workspaceId:w.id,date:'2026-08-03',type:'transfer',amount:'100',fromAccountId:cash.id,toAccountId:bank.id});const usd=service.createAccount({workspaceId:w.id,name:'USD Wallet',type:'virtual',currency:'USD'});service.createTransaction({workspaceId:w.id,date:'2026-08-04',type:'transfer',amount:'300',fromAccountId:bank.id,toAccountId:usd.id,exchangeRate:'0.00333333'});expect(service.listAccounts(w.id).find((item)=>item.id===cash.id)?.balance).toBe('650.12345678');expect(service.listAccounts(w.id).find((item)=>item.id===usd.id)?.balance).toBe('0.999999');expect(money('1.234567895')).toBe('1.2345679')});
 it('replaces a posted transaction using reversal and replacement links',()=>{const{w,cash,income}=setup(),original=service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id,note:'Original'}),replacement=service.replaceTransaction(original.id,{workspaceId:w.id,date:'2026-08-02',type:'income',amount:'175',toAccountId:cash.id,categoryId:income.id,note:'Corrected'}),raw=getSqlite().prepare('SELECT superseded_by_id FROM journal_entries WHERE id=?').get(original.id) as {superseded_by_id:string};expect(raw.superseded_by_id).toBe(replacement.id);expect(getSqlite().prepare('SELECT 1 FROM journal_entries WHERE reverses_entry_id=?').get(original.id)).toBeTruthy();expect(service.listAccounts(w.id).find((item)=>item.id===cash.id)?.balance).toBe('175');expect(service.listTransactions(w.id).map((item)=>item.id)).toEqual([replacement.id]);expect(service.listAudit(w.id).some((event)=>event.action==='replaced')).toBe(true)});
 it('returns chronological running balances in account details',()=>{const{w,cash,income,expense}=setup();service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id});service.createTransaction({workspaceId:w.id,date:'2026-08-02',type:'expense',amount:'30',fromAccountId:cash.id,categoryId:expense.id});expect(service.accountDetail(cash.id).transactions.map((item)=>item.runningBalance)).toEqual(['100','70'])});
 it('adjusts a target account balance through an account-only audited entry',()=>{const{w,cash,income}=setup();service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id});const adjustment=service.adjustBalance(cash.id,{date:'2026-08-02',desiredBalance:'65',note:'Cash count'});expect(adjustment.type).toBe('adjustment');expect(service.accountDetail(cash.id).account.balance).toBe('65');expect(service.accountDetail(cash.id).transactions.at(-1)?.description).toContain('Balance adjustment');expect(service.listTransactions(w.id).some((item)=>item.id===adjustment.id)).toBe(false);expect(service.listAudit(w.id).some((item)=>item.action==='balance_adjusted')).toBe(true)});
 it('excludes opted-out accounts from dashboard totals only',()=>{const{w,cash,income}=setup();service.updateAccount(cash.id,{excludeFromTotal:true});service.createTransaction({workspaceId:w.id,date:'2026-08-01',type:'income',amount:'100',toAccountId:cash.id,categoryId:income.id});expect(service.dashboard(w.id).balances.every((section)=>section.rows.every((item)=>item.id!==cash.id))).toBe(true);expect(service.report(w.id,'net-worth','2026-01-01','2026-12-31').sections.some((section)=>section.rows.some((item)=>item.id===cash.id))).toBe(true)});
});

describe('retained advanced workflows',()=>{
 it('posts and pays documents through category-backed accrual entries',()=>{const{w,cash,income}=setup(),contact=service.createContact({workspaceId:w.id,name:'Customer',type:'customer'}),tax=service.createTaxRate({workspaceId:w.id,name:'VAT',rate:'18',mode:'exclusive'}),invoice=service.createDocument({workspaceId:w.id,kind:'invoice',contactId:contact.id,issueDate:'2026-08-01',dueDate:'2026-08-15',currency:'LKR',lines:[{description:'Service',categoryId:income.id,quantity:'2',unitPrice:'100',taxRateId:tax.id}]});expect(invoice.total).toBe('236');expect(service.payDocument(invoice.id,cash.id,'2026-08-02').status).toBe('paid')});
 it('posts a multi-item bill with its own expense category and tax on each line',()=>{const{w,expense}=setup(),secondExpense=service.listCategories(w.id).find((item)=>item.kind==='expense'&&item.id!==expense.id)!,vendor=service.createContact({workspaceId:w.id,name:'Fictional supplier',type:'vendor'}),tax=service.createTaxRate({workspaceId:w.id,name:'VAT',rate:'10',mode:'exclusive'}),bill=service.createDocument({workspaceId:w.id,kind:'bill',contactId:vendor.id,issueDate:'2026-08-01',dueDate:'2026-08-15',currency:'LKR',lines:[{description:'First item',categoryId:expense.id,quantity:'2',unitPrice:'40',taxRateId:tax.id},{description:'Second item',categoryId:secondExpense.id,quantity:'1',unitPrice:'15'}]}),saved=getSqlite().prepare('SELECT category_id,quantity,unit_price,net_amount,tax_amount,total FROM document_lines WHERE document_id=? ORDER BY rowid').all(bill.id);expect(bill).toMatchObject({subtotal:'95',taxTotal:'8',total:'103'});
 expect(service.documentLines(w.id,bill.id)).toMatchObject([{description:'First item',tax:'8',total:'88'},{description:'Second item',tax:'0',total:'15'}]);
 expect(service.documentLines('unrelated',bill.id)).toEqual([]);
 expect(service.listTransactions(w.id).find(entry=>entry.type==='bill')?.sourceId).toBe(bill.id);
 expect(saved).toEqual([{category_id:expense.id,quantity:'2',unit_price:'40',net_amount:'80',tax_amount:'8',total:'88'},{category_id:secondExpense.id,quantity:'1',unit_price:'15',net_amount:'15',tax_amount:'0',total:'15'}])});
 it('rejects invalid tax, recurring, and budget numeric inputs before writing them',()=>{const{w,cash,expense}=setup();expect(()=>service.createTaxRate({workspaceId:w.id,name:'Invalid tax',rate:'letters',mode:'exclusive'})).toThrow();expect(()=>service.createRecurring({workspaceId:w.id,name:'Invalid interval',frequency:'monthly',interval:0,nextDueDate:'2026-08-01',template:{workspaceId:w.id,date:'2026-08-01',type:'expense',amount:'10',fromAccountId:cash.id,categoryId:expense.id}})).toThrow();expect(()=>service.upsertBudget({workspaceId:w.id,categoryId:expense.id,period:'monthly',startDate:'2026-08-01',plannedAmount:'letters',currency:'LKR'})).toThrow();expect((getSqlite().prepare('SELECT COUNT(*) count FROM recurring_rules').get() as {count:number}).count).toBe(0);expect((getSqlite().prepare('SELECT COUNT(*) count FROM budgets').get() as {count:number}).count).toBe(0)});
 it('keeps recurring transactions and category budgets operational',()=>{const{w,cash,expense}=setup();service.createRecurring({workspaceId:w.id,name:'Monthly expense',frequency:'monthly',interval:1,nextDueDate:'2026-01-01',template:{workspaceId:w.id,date:'2026-01-01',type:'expense',amount:'10',fromAccountId:cash.id,categoryId:expense.id}});expect(service.listRecurring(w.id).occurrences.some((item)=>item.status==='pending')).toBe(true);const budget=service.upsertBudget({workspaceId:w.id,categoryId:expense.id,period:'monthly',startDate:'2026-08-01',plannedAmount:'500',currency:'LKR'});expect(budget.categoryName).toBe(expense.name);expect(budget.actualAmount).toBe('0')});
});

it('separates unpaid invoices from upcoming bills and matches cash flow per currency',()=>{
  const {w,cash,income,expense}=setup();
  const contact=service.createContact({workspaceId:w.id,name:'Fictional client',type:'customer'});
  const vendor=service.createContact({workspaceId:w.id,name:'Fictional vendor',type:'vendor'});
  const base={workspaceId:w.id,issueDate:'2020-01-01',currency:'LKR'};
  const line={description:'Service',quantity:'1',unitPrice:'40'};
  const invoice=service.createDocument({...base,kind:'invoice',contactId:contact.id,dueDate:'2020-01-02',lines:[{...line,categoryId:income.id}]});
  service.createDocument({...base,kind:'bill',contactId:vendor.id,dueDate:'2099-01-02',lines:[{...line,categoryId:expense.id}]});
  const load=()=>service.dashboard(w.id,'2020-01-01','2020-01-31');
  expect(load()).toMatchObject({overdueInvoices:1,upcomingBills:1});
  expect(load().trend).toHaveLength(31);
  expect(load().trend[0]).toMatchObject({month:'2020-01-01',income:'40',expenses:'40'});
  expect(load().outstanding.map(x=>x.kind)).toEqual(['invoice','bill']);
  service.payDocument(invoice.id,cash.id,'2020-01-03');
  expect(load()).toMatchObject({overdueInvoices:0,upcomingBills:1});
  expect(load().cashFlow).toEqual(service.report(w.id,'cash-flow','2020-01-01','2020-01-31').sections);
  expect(service.dashboard(workspace().id).outstanding).toEqual([]);
});
