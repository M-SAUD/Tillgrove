import {loadSetup,storeSetup,progress,tourStep,recordSuccess} from './services/learning.service';
import { requireScope } from './services/workspace-scope';
import {workspaceInputSchema} from '../shared/schemas';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { app, BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { z, ZodError } from 'zod';
import type { AttachmentsService } from './services/attachments.service';
import { authService } from './services/auth.service';
import { getSqlite } from './db/client';
import { reportCsv, reportPdf, reportXlsx } from './services/export.service';
import { cloud } from './services/cloud.service';
import { createLocalBackup, restoreLocalBackup } from './services/backup.service';
import { DomainError, ledgerService } from './services/ledger.service';
import { generateReport } from './services/report-conversion.service';
import type { Result, ReportResult } from '../shared/types';
import type { AppTheme } from '../shared/types';
import { listExchangeRates, setManualExchangeRate, removeManualExchangeRate, refreshExchangeRates, fetchHistoricalExchangeRate, automaticRatesEnabled, setAutomaticRatesEnabled } from './services/exchange-rates.service';

// IPC arguments are validated by each domain service's Zod schema before mutation.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (event: IpcMainInvokeEvent, ...args: any[]) => unknown;
const errorResult = (error: unknown): Result<never> => {
  if (error instanceof ZodError) return { ok: false, error: { code: 'VALIDATION_ERROR', message: 'Check the highlighted fields.', fieldErrors: Object.fromEntries(error.issues.map((issue) => [issue.path.join('.') || 'form', issue.message])) } };
  if (error instanceof DomainError) return { ok: false, error: { code: error.code, message: error.message } };
  return { ok: false, error: { code: 'OPERATION_FAILED', message: error instanceof Error ? error.message : 'Unexpected error' } };
};

export function registerIpc(attachments: AttachmentsService, allowedOrigins: string[]) {
  const active=new WeakMap<Electron.WebContents,string>();
  const reportSnapshots=new WeakMap<Electron.WebContents,Map<string,{workspaceId:string;report:ReportResult}>>();
  const register = (channel: string, handler: Handler, requiresUnlock = true) => ipcMain.handle(channel, async (event, ...args) => {
    try {
      const frameUrl = event.senderFrame?.url;
      let senderOrigin = '';
      try { senderOrigin = frameUrl ? new URL(frameUrl).origin : ''; } catch { senderOrigin = ''; }
      if (!allowedOrigins.includes(senderOrigin)) throw new Error('Untrusted IPC sender');
      if (requiresUnlock && authService.status().locked) throw new Error('Ledger is locked');
      const current=active.get(event.sender);
      requireScope(current,channel,args);
      if(channel==='auth:lock'){active.delete(event.sender);reportSnapshots.delete(event.sender);}
      const data=await handler(event,...args);
      try {if(recordSuccess(current,channel,args,data))event.sender.send('guide:changed')} catch { /* A committed operation must never be retried for an XP failure. */ }
      return {ok:true,data};
    } catch (error) { return errorResult(error); }
  });

  register('guide:setup',loadSetup);
  register('guide:save',(_e,state)=>storeSetup(state));
  register('guide:progress',progress);
  register('guide:step',(_e,id,index)=>tourStep(id,index));
  register('system:status', () => ({ version: process.versions.electron, platform: process.platform, webauthnOrigin: authService.getOrigin() }), false);
  register('system:is-maximized', (event) => BrowserWindow.fromWebContents(event.sender)?.isMaximized() ?? false, false);
  register('system:minimize', (event) => BrowserWindow.fromWebContents(event.sender)?.minimize(), false);
  register('system:toggle-maximize', (event) => { const window = BrowserWindow.fromWebContents(event.sender); if (!window) return false; if (window.isMaximized()) window.unmaximize(); else window.maximize(); return window.isMaximized(); }, false);
  register('system:close', (event) => BrowserWindow.fromWebContents(event.sender)?.close(), false);
  register('workspaces:list', () => ledgerService.listWorkspaces());
  register('exchange-rates:list', (_e, id) => listExchangeRates(id));
  register('exchange-rates:set-manual', (_e, id, rate) => setManualExchangeRate(id, rate));
  register('exchange-rates:remove-manual', (_e, id, rate) => removeManualExchangeRate(id, rate));
  register('exchange-rates:refresh', (_e, id, base, automatic) => refreshExchangeRates(id, base, automatic));
  register('exchange-rates:automatic', (_e,id) => automaticRatesEnabled(id));
  register('exchange-rates:set-automatic', (_e,id,enabled) => setAutomaticRatesEnabled(id,enabled));
  register('exchange-rates:historical', (_e, id, base, quote, date) => fetchHistoricalExchangeRate(id, base, quote, date));
  register('workspaces:create', (_e, input) => ledgerService.createWorkspace(input));
  register('workspaces:activate',(event,id)=>{
    if(!ledgerService.listWorkspaces().some(w=>w.id===id))throw Error('Workspace unavailable');
    active.set(event.sender,id);
  });
  register('workspaces:purpose',(_e,id,purpose)=>{
    if(ledgerService.isDemo(id))throw Error('Practice purposes are fixed.');
    getSqlite().prepare('UPDATE workspaces SET purpose=? WHERE id=?').run(z.enum(['personal','business']).parse(purpose),id);
  });
  register('workspaces:create-demo', (_e, options) => ledgerService.createDemo(workspaceInputSchema.pick({purpose:true,locale:true,currency:true,timezone:true}).required().parse(options)));
  register('workspaces:reset',(_e,id)=>{
    const w=ledgerService.listWorkspaces().find(item=>item.id===id);
    if(!w?.purpose||w.kind!=='practice')throw Error('Only a learning dataset can be reset.');
    const purpose=w.purpose;
    const result=getSqlite().transaction(()=>{
      const files=ledgerService.removeDemo(id);
      return {files,workspace:ledgerService.createDemo({...w,purpose})};
    })();
    attachments.removeStoredFiles(result.files);
    return result.workspace;
  });
  register('workspaces:is-demo', (_e, id) => ledgerService.isDemo(id));
  register('workspaces:remove-demo', (_e, id) => { const files = ledgerService.removeDemo(id); attachments.removeStoredFiles(files); });
  register('accounts:list', (_e, workspaceId, archived) => ledgerService.listAccounts(workspaceId, archived));
  register('accounts:create', (_e, input) => ledgerService.createAccount(input));
  register('accounts:update', (_e, accountId, input) => ledgerService.updateAccount(accountId, input));
  register('accounts:adjust-balance', (_e, accountId, input) => ledgerService.adjustBalance(accountId, input));
  register('accounts:archive', (_e, accountId, value) => ledgerService.archiveAccount(accountId, value));
  register('accounts:delete', (_e, accountId) => ledgerService.deleteAccount(accountId));
  register('accounts:detail', (_e, accountId) => ledgerService.accountDetail(accountId));
  register('categories:list', (_e, workspaceId, archived) => ledgerService.listCategories(workspaceId, archived));
  register('categories:create', (_e, input) => ledgerService.createCategory(input));
  register('categories:update', (_e, categoryId, input) => ledgerService.updateCategory(categoryId, input));
  register('categories:archive', (_e, categoryId, value) => ledgerService.archiveCategory(categoryId, value));
  register('categories:delete', (_e, categoryId) => ledgerService.deleteCategory(categoryId));
  register('contacts:list', (_e, workspaceId) => ledgerService.listContacts(workspaceId));
  register('contacts:create', (_e, input) => ledgerService.createContact(input));
  register('taxes:list', (_e, workspaceId) => ledgerService.listTaxRates(workspaceId));
  register('taxes:create', (_e, input) => ledgerService.createTaxRate(input));
  register('transactions:milestone-count', (_e, workspaceId) => ledgerService.milestoneCount(z.string().min(1).max(100).parse(workspaceId)));
  register('transactions:recording-times', (_e, workspaceId) => ledgerService.recordingTimes(z.string().min(1).max(100).parse(workspaceId)));
  register('transactions:list', (_e, workspaceId, filters) => ledgerService.listTransactions(workspaceId, filters));
  register('transactions:create', (_e, input) => ledgerService.createTransaction(input));
  register('transactions:replace', (_e, entryId, input) => ledgerService.replaceTransaction(entryId, input));
  register('transactions:remove', (_e, entryId, note) => ledgerService.removeTransaction(entryId, note));
  register('transactions:restore', (_e, entryId) => ledgerService.restoreTransaction(entryId));
  register('transactions:reconcile', (_e, entryId, value) => ledgerService.reconcileTransaction(entryId, value));
  register('documents:lines', (_e, workspaceId, id) => ledgerService.documentLines(z.uuid().parse(workspaceId), z.uuid().parse(id)));
  register('documents:list', (_e, workspaceId, kind) => ledgerService.listDocuments(workspaceId, kind));
  register('documents:create', (_e, input) => ledgerService.createDocument(input));
  register('documents:pay', (_e, documentId, accountId, date) => ledgerService.payDocument(documentId, accountId, date));
  register('recurring:list', (_e, workspaceId) => ledgerService.listRecurring(workspaceId));
  register('recurring:create', (_e, input) => ledgerService.createRecurring(input));
  register('recurring:post', (_e, occurrenceId) => ledgerService.postOccurrence(occurrenceId));
  register('recurring:skip', (_e, occurrenceId) => ledgerService.skipOccurrence(occurrenceId));
  register('budgets:list', (_e, workspaceId) => ledgerService.listBudgets(workspaceId));
  register('budgets:upsert', (_e, input) => ledgerService.upsertBudget(input));
  register('reports:generate', async (event, workspaceId, type, from, to, _manual, currency) => {
    const report=await generateReport(workspaceId,type,from,to,currency);
    if(active.get(event.sender)!==workspaceId||authService.status().locked)throw new Error('Workspace changed while the report was being prepared.');
    const reportId=randomUUID(),snapshots=reportSnapshots.get(event.sender)??new Map();
    report.reportId=reportId;snapshots.set(reportId,{workspaceId,report});
    while(snapshots.size>10)snapshots.delete(snapshots.keys().next().value!);
    reportSnapshots.set(event.sender,snapshots);return report;
  });
  register('reports:dashboard', (_e, workspaceId, from, to) => ledgerService.dashboard(workspaceId, from, to));
  register('reports:export', async (event, workspaceId, reportId, formatInput) => {
    const format=z.enum(['csv','xlsx','pdf']).parse(formatInput),snapshot=reportSnapshots.get(event.sender)?.get(z.uuid().parse(reportId));
    if(!snapshot||snapshot.workspaceId!==workspaceId)throw new Error('Run the report again before exporting.');
    const report = {...snapshot.report}; if(ledgerService.isDemo(workspaceId))report.title='PRACTICE - '+report.title;
    const extension = format === 'xlsx' ? 'xlsx' : format;
    const target = await dialog.showSaveDialog({ title: `Export ${report.title}`, defaultPath: `Tillgrove-${report.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${report.to}.${extension}`, filters: [{ name: extension.toUpperCase(), extensions: [extension] }] });
    if (target.canceled || !target.filePath) return null;
    const data = format === 'csv' ? reportCsv(report) : format === 'xlsx' ? await reportXlsx(report) : await reportPdf(report);
    const resolved = path.resolve(target.filePath); fs.writeFileSync(resolved, data); return resolved;
  });
  register('cloud:status', cloud.status);
  register('cloud:checkout', (_event,action) => cloud.checkout(action));
  register('cloud:sign-in', cloud.signIn);
  register('cloud:sign-out', cloud.signOut);
  register('cloud:delete-account', async () => {
    const confirmation = await dialog.showMessageBox({
      type: 'warning', buttons: ['Cancel', 'Delete cloud account'], defaultId: 0, cancelId: 0,
      message: 'Permanently delete your cloud account and its backups?',
      detail: 'This removes your cloud vault and any team access it provides. Your local ledger stays on this device.',
    });
    if (confirmation.response !== 1) return false;
    await cloud.deleteAccount();
    return true;
  });
  register('cloud:vaults', cloud.vaults);
  register('cloud:backups', (_event, vault) => cloud.backups(vault));
  register('cloud:prepare', (_event, password) => cloud.prepare(password));
  register('cloud:upload', (_event, vault) => cloud.upload(vault));
  register('cloud:restore', async (_event, vault, backup, rawCredential) => {
    const credential = z.object({ kind: z.enum(['password', 'recovery']), value: z.string().min(1).max(1024) }).parse(rawCredential);
    const confirmation = await dialog.showMessageBox({
      type: 'warning', buttons: ['Cancel', 'Restore backup'], defaultId: 0, cancelId: 0,
      message: 'Replace local data with this cloud backup?',
      detail: 'Tillgrove keeps a rollback copy and restarts. Unlock with the PIN from the backup.',
    });
    if (confirmation.response !== 1) return false;
    await cloud.restore(vault, backup, credential);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 250);
    return true;
  });
  register('backup:create', async () => {
    const selection = await dialog.showOpenDialog({ title: 'Choose where to save your local backup', properties: ['openDirectory', 'createDirectory'] });
    if (selection.canceled || !selection.filePaths[0]) return null;
    return createLocalBackup(app.getPath('userData'), selection.filePaths[0]);
  });
  register('backup:restore', async () => {
    const selection = await dialog.showOpenDialog({ title: 'Choose a Tillgrove backup folder', properties: ['openDirectory'] });
    if (selection.canceled || !selection.filePaths[0]) return false;
    const confirmation = await dialog.showMessageBox({ type: 'warning', buttons: ['Cancel', 'Restore backup'], defaultId: 0, cancelId: 0, title: 'Restore local backup?', message: 'Restore all workspaces from this backup?', detail: 'This replaces your current data and attachments. A copy of the current data will be kept in the app data folder. The app will restart, and you will need the PIN from the backup.' });
    if (confirmation.response !== 1) return false;
    restoreLocalBackup(app.getPath('userData'), selection.filePaths[0]);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 250);
    return true;
  });
  register('audit:list', (_e, workspaceId) => ledgerService.listAudit(workspaceId));
  register('preferences:theme', () => (getTheme()));
  register('preferences:set-theme', (_e, theme: AppTheme) => setTheme(theme));
  register('attachments:add', (_e, workspaceId, journalId) => attachments.add(workspaceId, journalId));
  register('attachments:select', () => attachments.select());
  register('attachments:add-selected', (_e, workspaceId, journalId, source) => attachments.addSelected(workspaceId, journalId, source));
  register('attachments:list', (_e, journalId) => attachments.list(journalId));
  register('attachments:open', (_e, attachmentId) => attachments.open(attachmentId));

  register('auth:status', () => authService.status(), false);
  register('auth:setup-pin', (_e, pin) => authService.setupPin(pin), false);
  register('auth:unlock-pin', (_e, pin) => authService.unlockPin(pin), false);
  register('auth:lock', () => authService.lock(), false);
  register('auth:hello-capability', () => true, false);
  register('auth:registration-options', () => authService.registrationOptions(), false);
  register('auth:verify-registration', (_e, response) => authService.verifyRegistration(response), false);
  register('auth:authentication-options', () => authService.authenticationOptions(), false);
  register('auth:verify-authentication', (_e, response) => authService.verifyAuthentication(response), false);
  register('auth:remove-hello', (_e, pin) => authService.removeHello(pin), false);
}

const themes = new Set<AppTheme>(['charcoal','vercel','midnight','dark','peach','pink','citrus']);
function getTheme(): AppTheme { return (getSqlite().prepare("SELECT value FROM settings WHERE key='app_theme'").get() as {value?: string}|undefined)?.value as AppTheme || 'charcoal'; }
function setTheme(theme: AppTheme): AppTheme { if (!themes.has(theme)) throw new Error('Unsupported theme'); getSqlite().prepare("INSERT INTO settings(key,value,updated_at) VALUES('app_theme',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").run(theme,new Date().toISOString()); return theme; }
