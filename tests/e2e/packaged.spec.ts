import fs from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron,expect,test } from '@playwright/test';

test('restores a local backup through the packaged app and reopens the ledger', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'trackbuddy-restore-e2e-'));
  const data = path.join(root, 'data');
  const backups = path.join(root, 'backups');
  fs.mkdirSync(backups);
  const options = {
    executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'),
    args: [`--user-data-dir=${data}`],
  };
  let application = await electron.launch(options);
  try {
    let page = await application.firstWindow();
    await page.getByLabel(/^PIN/).fill('2468');
    await page.getByLabel('Confirm PIN').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await page.getByRole('button', { name: 'Personal Practice' }).click();
    await page.getByRole("button",{name:"Last 6 months",exact:true}).click();await expect(page.getByText('Monthly salary', { exact: true })).toBeVisible();

    await application.evaluate(({ dialog }, directory) => {
      Object.assign(dialog, {
        showOpenDialog: async () => ({ canceled: false, filePaths: [directory] }),
      });
    }, backups);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button',{name:'Backup & cloud',exact:true}).click();
    await page.getByRole('button', { name: 'Create backup', exact: true }).click();
    await expect(page.getByText('Backup saved to', { exact: false })).toBeVisible();
    await page.getByRole('button',{name:'Appearance & security',exact:true}).click();
    await expect(page.getByRole('button',{name:'Glasses',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Glasses',exact:true}).click();
    await expect(page.getByRole('button',{name:'Glasses',exact:true})).toHaveAttribute('aria-pressed','true');
    const [backupName] = fs.readdirSync(backups);
    assert(backupName, 'Expected a backup directory');
    expect(backupName).toMatch(/^Tillgrove-backup-/);

    await page.getByRole('button', { name: 'Accounts', exact: true }).click();
    await page.getByRole('button', { name: 'Add account', exact: true }).click();
    await page.getByLabel('Name').fill('Added after backup');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('button', { name: /Added after backup/ })).toBeVisible();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button',{name:'Backup & cloud',exact:true}).click();
    await application.evaluate(({ dialog, app }, folder) => {
      Object.assign(dialog, {
        showOpenDialog: async () => ({ canceled: false, filePaths: [folder] }),
        showMessageBox: async () => ({ response: 1, checkboxChecked: false }),
      });
      // Keep the replacement process under Playwright control.
      Object.assign(app, { relaunch: () => undefined });
    }, path.join(backups, backupName));
    const processExit = once(application.process(), 'exit');
    await page.getByRole('button', { name: 'Restore backup', exact: true }).click();
    await processExit;

    application = await electron.launch(options);
    page = await application.firstWindow();
    await page.getByLabel('PIN').fill('2468');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await page.getByRole("button",{name:"Last 6 months",exact:true}).click();await expect(page.getByText('Monthly salary', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Accounts', exact: true }).click();
    await expect(page.getByRole('button', { name: /Everyday account/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Added after backup/ })).toHaveCount(0);
    expect(fs.existsSync(path.join(data, '.trackbuddy-restore-rollback', 'elite-ledger.sqlite'))).toBe(true);
  } finally {
    await application.close().catch(() => undefined);
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('packaged neutral workspace supports accounts, grouped transactions, edits, and relaunch',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'elite-ledger-e2e-v2-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 let application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  let window=await application.firstWindow();
  await expect(window).toHaveTitle('Tillgrove');
  await expect(window.getByRole('heading',{name:'Create your PIN'})).toBeVisible();
  await expect(window.locator('.pin-note')).toHaveCount(0);
  await expect(window.locator('.auth-card .eyebrow')).toHaveCount(0);
  await window.getByLabel(/^PIN/).fill('2468');
  await window.getByLabel('Confirm PIN').fill('2468');
  const first=window.locator('#setup-pin'),confirmation=window.locator('#setup-confirm');
  await expect(first).toHaveAttribute('type','password');
  await window.getByRole('button',{name:'Show PIN',exact:true}).click();
  await expect(first).toHaveAttribute('type','text');await expect(confirmation).toHaveAttribute('type','password');
  await window.getByRole('button',{name:'Hide PIN',exact:true}).click();
  await window.getByRole('button',{name:'Show confirmation PIN'}).press('Enter');
  await expect(confirmation).toHaveAttribute('type','text');await expect(first).toHaveAttribute('type','password');
  await window.getByRole('button',{name:'Hide confirmation PIN'}).click();
  await window.locator('.auth-card').screenshot({path:'test-results/pin-setup.png'});
  await window.getByLabel('Confirm PIN').fill('2469');
  await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('alert')).toContainText('same PIN');
  await expect(window.getByRole('button',{name:'Minimize'})).toBeVisible();
  await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();
  await expect(window.getByRole('heading',{name:'Make Tillgrove yours'})).toBeVisible();
  await expect(window.locator('.setup-heading svg.buddy')).toBeVisible();
  await window.screenshot({path:'test-results/onboarding.png'});
  await window.getByText('Business finances',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await window.getByText('Plan budgets',{exact:true}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await expect(window.getByRole('heading',{name:'Create your first workspace'})).toBeVisible();
  await window.getByLabel('Workspace name').fill('E2E Workspace');
  await window.getByLabel('Timezone').fill('Not/AZone');await window.getByRole('button',{name:'Continue'}).click();
  await expect(window.getByRole('alert')).toContainText('Enter a valid time zone');
  await window.getByLabel('Timezone').fill('UTC');await window.getByRole('button',{name:'Continue'}).click();
  await window.getByRole('button',{name:'Continue'}).click();
  await window.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('button',{name:/^Switch workspace/})).toContainText('E2E Workspace');
  const nav = window.getByRole('navigation',{name:'Workspace tools'});
  await expect(nav.getByRole('button',{name:'Budgets',exact:true})).toBeVisible();
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toBeVisible();
  await window.getByText('More',{exact:true}).focus();
  await window.keyboard.press('Enter');
  await expect(nav.getByRole('button',{name:'Audit history',exact:true})).toHaveCount(0);
  await window.keyboard.press('Enter');
  await expect(window.getByRole('heading',{name:'Income and spending'})).toHaveCount(0);
  await expect(window.locator('.getting-started svg.buddy')).toHaveAttribute('aria-hidden','true');
  await expect(window.getByRole('heading',{name:'Start with an account'})).toBeVisible();await window.screenshot({path:'test-results/getting-started.png'});await window.getByRole('button',{name:'Add an account'}).click();
  const excludeLabel=window.locator('.modal .checkbox'),excludeCheckbox=window.getByRole('checkbox',{name:'Exclude from overview total'});
  await expect(excludeLabel).toBeVisible();await expect(excludeLabel).toHaveCSS('grid-column','1 / -1');
  const checkboxColor=await excludeLabel.evaluate(element=>getComputedStyle(element).color),themeInk=await window.evaluate(()=>{const probe=document.createElement('span');probe.style.color='var(--ink)';document.body.append(probe);const color=getComputedStyle(probe).color;probe.remove();return color;});
  expect(checkboxColor).toBe(themeInk);await window.locator('.modal').screenshot({path:'test-results/account-create-modal.png'});
  await excludeCheckbox.check();await excludeCheckbox.uncheck();
  await window.getByLabel('Name').fill('E2E Cash');await window.getByLabel('Opening amount').fill('100');await window.getByRole('button',{name:'Create account'}).click();
  await expect(window.getByRole('heading',{name:'Record your first transaction'})).toBeVisible();
  await expect(window.getByRole('list',{name:'Getting started progress'})).toContainText('Account ready');
  await expect(window.locator('.metric').filter({hasText:'Income'}).locator('.money')).toContainText('0.00');
  await window.getByRole('button',{name:'Quick Add'}).click();
  await expect(window.getByRole('menuitem',{name:'Add expense'}).locator('svg')).toBeVisible();
  await window.keyboard.press('Escape');
  await window.getByRole('button',{name:'Transactions',exact:true}).click();await window.getByRole('button',{name:'New transaction'}).click();
  await window.getByRole('textbox',{name:'Amount',exact:true}).fill('25');await window.getByRole('combobox',{name:'From account'}).click();await window.getByRole('option',{name:/E2E Cash/}).click();await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Post transaction'}).click();
  await expect(window.getByRole('status').filter({hasText:'You recorded your first transaction.'})).toBeVisible();
  await expect(window.locator('.celebration-confetti i')).toHaveCount(6);
  await expect(window.locator('.celebration-confetti')).not.toContainText('?');
  await window.getByRole('button',{name:'Overview',exact:true}).click();
  await expect(window.getByRole('region',{name:'Recording streak'})).toContainText('1 day');
  await expect(window.getByRole('checkbox',{name:'Remind me in the app'})).not.toBeChecked();
  await window.getByRole('checkbox',{name:'Remind me in the app'}).check();
  await window.getByRole('button',{name:'Transactions',exact:true}).click();
  await window.getByRole('button',{name:'Dismiss celebration'}).click();
  await expect(window.getByText('Groceries / Food',{exact:true}).first()).toBeVisible();
  await window.getByRole('button',{name:'Actions for Expense'}).click();await window.getByText('Edit',{exact:true}).click();await window.getByRole('textbox',{name:'Amount',exact:true}).fill('30');await window.getByRole('combobox',{name:'From account'}).click();await window.getByRole('option',{name:/E2E Cash/}).click();await window.getByLabel('Category').click();await window.getByRole('button',{name:'Groceries / Food',exact:true}).click();await window.getByRole('button',{name:'Save correction'}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();await window.getByRole('button',{name:/E2E Cash/}).click();
  await expect(window.getByRole('heading',{name:'E2E Cash'})).toBeVisible();await expect(window.getByText(/70\.00/).first()).toBeVisible();
  expect(fs.existsSync(path.join(data,'elite-ledger.sqlite'))).toBe(true);
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await window.getByRole('button',{name:'Appearance & security',exact:true}).click();
  await window.getByRole('button',{name:'citrus',exact:true}).click();
  await expect.poll(()=>window.evaluate(async()=> {const r=await globalThis.window.ledgerApi.preferences.theme();return r.ok && r.data})).toBe('citrus');
  await application.close();application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});window=await application.firstWindow();
  await expect(window.getByRole('heading',{name:'Unlock Tillgrove'})).toBeVisible();
  await expect(window.locator('.auth-card .divider')).toHaveCount(0);
  await window.locator('.auth-card').screenshot({path:'test-results/pin-unlock.png'});
  await window.getByLabel('PIN').fill('2468');await window.getByRole('button',{name:'Unlock'}).click();await expect(window.getByRole('button',{name:/^Switch workspace/})).toContainText('E2E Workspace');
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await expect(window.locator('html')).toHaveAttribute('data-theme','citrus');
  const settings = window.getByRole('button',{name:'Settings',exact:true});
  await expect(settings).toHaveAttribute('aria-current','page');
  await settings.hover();
  await expect(settings).toHaveCSS('color','rgb(142, 44, 16)');
  await window.getByRole('button',{name:'Open quick guide'}).click();
  await expect(window.getByRole('dialog',{name:'Tillgrove Guide'})).toBeVisible();
  await window.getByRole('dialog',{name:'Tillgrove Guide'}).getByRole('button',{name:'Close'}).click();
  await window.screenshot({path:'test-results/settings-polish.png'});
  await window.getByRole('button',{name:'Backup & cloud',exact:true}).click();
  const cloud = window.getByRole('region',{name:'Cloud backup'});
  await expect(cloud).toContainText('$9 USD per month');
  await expect(cloud).toContainText('$15 USD per user per month');
  await expect(cloud).toContainText('Cloud plans are upcoming');
  await window.getByRole('button',{name:/^Switch workspace/}).click();
  await window.getByRole('button',{name:'Create workspace',exact:true}).click();
  const dialog=window.getByRole('dialog',{name:'New workspace'});
  await dialog.getByLabel('Workspace name').fill('Regional workspace');
  await dialog.getByRole('combobox',{name:'Workspace purpose'}).click();await window.getByRole('option',{name:'Personal',exact:true}).click();
  await expect(dialog.getByLabel('Locale')).toHaveCount(0);
  await dialog.getByLabel('Timezone').fill('Europe/London');await dialog.getByRole('combobox',{name:'Fiscal year starts'}).click();await window.getByRole('option',{name:'April'}).click();
  await dialog.getByRole('button',{name:'Create workspace'}).click();
  await expect(window.getByRole('button',{name:/^Switch workspace/})).toContainText('Regional workspace');
  await expect(window.getByRole('combobox',{name:'Active workspace'})).toHaveCount(0);
  const switcher=window.getByRole('button',{name:/^Switch workspace/});
  await switcher.focus();await window.keyboard.press('Enter');
  await window.getByRole('button',{name:/^E2E Workspace/}).click();
  await expect(switcher).toContainText('E2E Workspace');
  await switcher.click();await window.getByRole('button',{name:/^Regional workspace/}).click();
  await expect(switcher).toContainText('Regional workspace');
  await window.getByRole('button',{name:'Settings',exact:true}).click();
  await expect(window.getByText('Europe/London',{exact:true})).toBeVisible();
  const formatting = await window.evaluate(async () => {
    const workspaces = await globalThis.window.ledgerApi.workspaces.list();
    if (!workspaces.ok) throw new Error(workspaces.error.message);
    return workspaces.data.map(({ name, locale }) => ({ name, locale }));
  });
  expect(formatting.find(item => item.name === 'Regional workspace')?.locale).toBe(await window.evaluate(()=>navigator.language));
 }finally{await application.close().catch(()=>undefined);fs.rmSync(data,{recursive:true,force:true})}
});

test('sample workspace is separate and can be removed',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-demo-e2e-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {const window=await application.firstWindow();await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Personal Practice'}).click();await window.getByRole("button",{name:"Last 6 months",exact:true}).click();await expect(window.getByText('Monthly salary',{exact:true})).toBeVisible();await window.getByRole('button',{name:'Settings',exact:true}).click();window.on('dialog',(dialog)=>dialog.accept());await window.getByRole('button',{name:'Remove sample workspace'}).click();await expect(window.getByRole('heading',{name:'Welcome back'})).toBeVisible();} finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});


test('keeps transaction summaries and category charts separate by currency', async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'trackbuddy-currency-e2e-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {
  const window=await application.firstWindow();
  await window.getByLabel(/^PIN/).fill('2468');await window.getByLabel('Confirm PIN').fill('2468');await window.getByRole('button',{name:'Create PIN'}).click();await window.getByRole('button',{name:'Business Practice'}).click();
  await window.getByRole("button",{name:"Last 6 months",exact:true}).click();await expect(window.getByText('Design services',{exact:true})).toBeVisible();
  await window.evaluate(async()=>{
   const unwrap=<T>(result:{ok:true;data:T}|{ok:false;error:{message:string}}):T=>{if(!result.ok)throw new Error(result.error.message);return result.data};
   const workspace=unwrap(await globalThis.window.ledgerApi.workspaces.list())[0]!;
   const seeded=unwrap(await globalThis.window.ledgerApi.transactions.list(workspace.id)).find(item=>item.note==='Studio electricity')!;
   unwrap(await globalThis.window.ledgerApi.transactions.replace(seeded.id,{workspaceId:workspace.id,date:new Date().toISOString().slice(0,10),type:'expense',amount:seeded.amount,fromAccountId:seeded.fromAccountId,categoryId:seeded.categoryId,note:seeded.note??''}));
   const account=unwrap(await globalThis.window.ledgerApi.accounts.create({workspaceId:workspace.id,name:'Rupee account',type:'cash',currency:'LKR',openingAmount:'0'}));
   const category=unwrap(await globalThis.window.ledgerApi.categories.list(workspace.id)).find(item=>item.kind==='expense')!;
   unwrap(await globalThis.window.ledgerApi.transactions.create({workspaceId:workspace.id,date:new Date().toISOString().slice(0,10),type:'expense',amount:'7',fromAccountId:account.id,categoryId:category.id}));
  });
  await window.getByRole('button',{name:'Refresh',exact:true}).click();
  await window.getByRole('button',{name:'Accounts',exact:true}).click();
  await expect(window.getByText(/A complete total is unavailable/)).toContainText('LKR');
  await expect(window.getByText('Unconverted included balances:')).toBeVisible();
  await window.getByRole('button',{name:'Manage exchange rates'}).click();
  await expect(window.getByText(/Practice rates are fictional/)).toBeVisible();
  await window.getByRole('combobox',{name:'From currency'}).click();
  await window.getByRole('option',{name:'LKR',exact:true}).click();
  await window.locator('.currency-manual-form input[name="rate"]').fill('0.01');
  await window.getByRole('button',{name:'Save manual rate'}).click();
  await expect(window.locator('.currency-total')).toContainText('3,734.93');
  await expect(window.locator('.currency-rate-row').filter({hasText:'LKR'})).toContainText('Manual');
  await window.getByText('Currency breakdown',{exact:true}).click();await window.getByLabel('Search currencies').fill('Sri Lankan');
  await expect(window.locator('.currency-breakdown-scroll tbody tr')).toHaveCount(1);await expect(window.locator('.currency-breakdown-scroll tbody')).toContainText('LKR');await expect(window.locator('.currency-breakdown-scroll tbody')).toContainText('-$0.07');await window.getByLabel('Search currencies').clear();
  await window.getByLabel('Search accounts').fill('Rupee');
  await expect(window.getByRole('button',{name:/Rupee account/})).toBeVisible();
  await window.getByRole('checkbox',{name:'Show estimated balances in USD'}).check();
  await expect(window.locator('.account-list > div').filter({hasText:'Rupee account'}).locator('.account-balance')).toContainText('≈ -$0.07');
  await expect(window.getByRole('button',{name:/Operating account/})).toHaveCount(0);
  await expect(window.locator('.currency-total')).toContainText('3,734.93');
  await window.getByLabel('Search accounts').fill('no matching account');await expect(window.getByText('No matching accounts')).toBeVisible();await window.getByRole('button',{name:'Clear filters'}).click();
  await window.screenshot({path:'test-results/accounts-multicurrency.png'});
  await window.locator('.currency-rate-row').filter({hasText:'LKR'}).getByRole('button',{name:'Remove override'}).click();
  await expect(window.getByText(/A complete total is unavailable/)).toContainText('LKR');
  await expect(window.locator('.account-list > div').filter({hasText:'Rupee account'}).locator('.account-balance')).toContainText('Rate unavailable for USD');
  await window.getByRole('button',{name:'Overview',exact:true}).click();
  await expect(window.locator('html')).toHaveAttribute('data-theme','charcoal');
  const customize=window.getByRole('button',{name:'Customize dashboard'});
  await customize.click();
  await window.getByRole('button',{name:'Move Cash flow down'}).click();
  await window.getByRole('checkbox',{name:'Upcoming bills'}).uncheck();
  await window.getByRole('button',{name:'Save layout'}).click();
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','invoices');
  await expect(window.locator('[data-widget="bills"]')).toHaveCount(0);
  await window.evaluate(async () => {
    const result = await globalThis.window.ledgerApi.workspaces.create({name:'German workspace',locale:'de-DE',currency:'EUR',timezone:'Europe/Berlin',fiscalYearStartMonth:1});
    if (!result.ok) throw new Error(result.error.message);
    {const active=await globalThis.window.ledgerApi.workspaces.activate(result.data.id);if(!active.ok)throw Error(active.error.message)}
    const account = await globalThis.window.ledgerApi.accounts.create({workspaceId:result.data.id,name:'Euro cash',type:'cash',currency:'EUR',openingAmount:'1234.5'});
    if (!account.ok) throw new Error(account.error.message);
    return result.data.id;
  });
  await window.reload();
  await window.getByRole('button',{name:/^Switch workspace/}).click();
  await window.getByRole('button',{name:/^German workspace/}).click();
  await expect(window.locator('.metric').filter({hasText:'Included balance'})).toContainText('1.234,50');
  await window.getByRole('button',{name:/^Switch workspace/}).click();
  await window.getByRole('button',{name:/^Business Practice/}).click();
  await window.getByRole('button',{name:'Custom range'}).click();
  const practiceDate=await window.evaluate(async()=>{const workspaces=await globalThis.window.ledgerApi.workspaces.list();if(!workspaces.ok)throw Error(workspaces.error.message);const workspace=workspaces.data.find(w=>w.name==='Business Practice')!;return new Intl.DateTimeFormat('sv-SE',{timeZone:workspace.timezone}).format(new Date());});
  await window.getByLabel('Dashboard end date').fill(practiceDate);
  await window.getByRole('button',{name:'Apply',exact:true}).click();
  await expect(window.locator('.metric').filter({hasText:'Included balance'})).toContainText('3,615.00');
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','invoices');
  await customize.click();
  await window.getByRole('button',{name:'Reset to defaults'}).click();
  await window.getByRole('button',{name:'Save layout'}).click();
  await expect(window.locator('[data-widget]').first()).toHaveAttribute('data-widget','flow');
  await expect(window.locator('[data-widget="bills"]')).toBeVisible();
  const spending=window.locator('.pie-card').filter({has:window.getByRole('heading',{name:'Spending by category'})});
  await expect(spending.getByRole('heading',{name:'USD',exact:true})).toBeVisible();await expect(spending.getByRole('heading',{name:'LKR',exact:true})).toBeVisible();
  const expenseMetric=window.locator('.metric').filter({hasText:'Expenses'});
  await expect(expenseMetric).toContainText('USD');await expect(expenseMetric).toContainText('LKR');
  await expect(window.getByLabel('Income and spending in USD')).toContainText('Income');
  const month=window.getByRole('button',{name:'This month',exact:true});await month.click();await month.focus();await expect(month).toBeFocused();await expect(month).toHaveAttribute('aria-pressed','true');
  await window.getByRole('button',{name:'Custom range'}).focus();await window.keyboard.press('Enter');await expect(window.getByLabel('Dashboard start date')).toBeVisible();
  await window.getByRole('button',{name:'Custom range'}).click();
  await window.screenshot({path:'test-results/dashboard-refresh.png'});
  await window.setViewportSize({width:960,height:650});await window.screenshot({path:'test-results/dashboard-narrow.png'});
  expect(await window.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await window.emulateMedia({reducedMotion:'reduce'});
  expect(await window.locator('.button').first().evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
  for(const theme of ['charcoal','vercel','midnight','dark','peach','pink','citrus']) {
   const contrast=await window.evaluate((themeName)=>{document.documentElement.dataset.theme=themeName;const ratio=(fg:string,bg:string)=>{const lum=(rgb:string)=>{const c=rgb.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]!+.7152*c[1]!+.0722*c[2]!};const a=lum(fg),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};const card=document.querySelector('.metric')!,label=card.querySelector('span')!,button=document.querySelector('.dashboard-periods .button.primary')!;return [ratio(getComputedStyle(label).color,getComputedStyle(card).backgroundColor),ratio(getComputedStyle(button).color,getComputedStyle(button).backgroundColor)]},theme);
   expect(contrast[0]).toBeGreaterThanOrEqual(4.5);expect(contrast[1]).toBeGreaterThanOrEqual(4.5);
  }
  await window.evaluate(()=>{document.documentElement.dataset.theme='vercel'});
  await window.getByRole('button',{name:'Transactions',exact:true}).click();
  await expect(window.getByRole('region',{name:'USD summary'})).toContainText('85.00');
  await expect(window.getByRole('region',{name:'LKR summary'})).toContainText('7.00');
 } finally {await application.close();fs.rmSync(data,{recursive:true,force:true})}
});

test('searches the offline currency catalog and creates an account in a new currency',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-currency-picker-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 const app=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  const page=await app.firstWindow();await page.getByLabel(/^PIN/).fill('2468');await page.getByLabel('Confirm PIN').fill('2468');await page.getByRole('button',{name:'Create PIN'}).click();await page.getByRole('button',{name:'Business Practice'}).click();
  await page.getByRole('button',{name:'Accounts',exact:true}).click();await page.getByRole('button',{name:'Add account'}).click();
  const dialog=page.getByRole('dialog',{name:'Create account'});await dialog.getByLabel('Name',{exact:true}).fill('Fictional kiwi account');
  await dialog.getByRole('combobox',{name:'Currency',exact:true}).click();
  const search=page.getByRole('combobox',{name:'Search currency'});await search.fill('new zealand');
  await expect(page.getByRole('option',{name:/NZD.*New Zealand/i})).toBeVisible();await search.press('Enter');
  await expect(dialog.getByRole('combobox',{name:'Currency',exact:true})).toContainText('NZD');
  await dialog.getByLabel('Opening amount').fill('9007199254740993.12345678');
  await dialog.getByRole('button',{name:'Create account'}).click();await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button',{name:/Fictional kiwi account/})).toContainText('NZD');
  await expect(page.locator('.account-list > div').filter({hasText:'Fictional kiwi account'}).locator('.account-balance')).toContainText('9,007,199,254,740,993.12345678');
  await expect(page.locator('.account-group-subtotal').first()).toContainText('9,007,199,254,740,993.12345678');
  await page.getByRole('combobox',{name:'Filter currency'}).click();await page.getByRole('combobox',{name:'Search filter currency'}).fill('new zealand');await page.getByRole('combobox',{name:'Search filter currency'}).press('Enter');
  await expect(page.getByRole('button',{name:/Fictional kiwi account/})).toBeVisible();await expect(page.getByRole('button',{name:/Operating account/})).toHaveCount(0);
  await page.getByRole('combobox',{name:'Display currency'}).click();await page.getByRole('combobox',{name:'Search display currency'}).fill('no-such-currency');
  await expect(page.getByText('No currencies found.')).toBeVisible();await page.keyboard.press('Escape');
  await page.evaluate(async()=>{const workspaces=await window.ledgerApi.workspaces.list();if(!workspaces.ok)throw Error(workspaces.error.message);const id=workspaces.data.find(w=>w.kind==='practice')!.id;for(const input of [{base:'USD',quote:'GBP',rate:'0.8',effectiveDate:'2000-01-01'},{base:'NZD',quote:'USD',rate:'0.6',effectiveDate:'2000-01-01'}]){const saved=await window.ledgerApi.exchangeRates.setManual(id,input);if(!saved.ok)throw Error(saved.error.message);}window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id,ok:true}}));});
  await page.getByRole('combobox',{name:'Display currency'}).click();const currencySearch=page.getByRole('combobox',{name:'Search display currency'});await currencySearch.fill('GBP');await currencySearch.press('Enter');
  await expect(page.locator('.currency-total')).toBeVisible();await page.getByText('Exchange rates and manual overrides').click();
  await expect(page.locator('.currency-rate-row').filter({hasText:'EUR → GBP'})).toContainText('via two rates');
  await page.getByRole('combobox',{name:'Filter currency'}).click();const filterSearch=page.getByRole('combobox',{name:'Search filter currency'});await filterSearch.fill('All currencies');await filterSearch.press('Enter');
  await page.getByRole('combobox',{name:'Sort accounts'}).click();await page.getByRole('option',{name:'Estimated balance'}).click();
  await expect(page.locator('.account-list > div').first()).toContainText('Fictional kiwi account');
 }finally{await app.close();fs.rmSync(data,{recursive:true,force:true});}
});

test('keeps supported historical report rows when another currency is rejected',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-report-rates-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 const app=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  await app.evaluate(()=>{globalThis.fetch=async(input)=>{const url=new URL(String(input));if(url.hostname!=='api.frankfurter.dev')return new Response('',{status:503});const quotes=url.searchParams.get('quotes')??'';if(quotes.includes('ZZZ'))return new Response('',{status:422});return new Response(JSON.stringify([{base:'USD',quote:'EUR',rate:0.8,date:'2025-01-03'}]),{status:200,headers:{'content-type':'application/json'}});};});
  const page=await app.firstWindow();await page.getByLabel(/^PIN/).fill('2468');await page.getByLabel('Confirm PIN').fill('2468');await page.getByRole('button',{name:'Create PIN'}).click();
  await page.getByText('Business finances',{exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Workspace name').fill('Fictional report');await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await page.getByRole('button',{name:'Create workspace'}).click();
  await page.evaluate(async()=>{const w=await window.ledgerApi.workspaces.list();if(!w.ok)throw Error(w.error.message);const id=w.data[0]!.id,categories=await window.ledgerApi.categories.list(id);if(!categories.ok)throw Error(categories.error.message);const category=categories.data.find(item=>item.kind==='income')!;for(const currency of ['EUR','ZZZ']){const account=await window.ledgerApi.accounts.create({workspaceId:id,name:`${currency} example`,type:'cash',currency});if(!account.ok)throw Error(account.error.message);const transaction=await window.ledgerApi.transactions.create({workspaceId:id,date:'2025-01-05',type:'income',amount:'80',toAccountId:account.data.id,categoryId:category.id});if(!transaction.ok)throw Error(transaction.error.message);}});
  await page.getByRole('button',{name:'Reports',exact:true}).click();await page.getByLabel('From',{exact:true}).fill('2025-01-01');await page.getByLabel('To',{exact:true}).fill('2025-01-31');await page.getByRole('checkbox',{name:'Show estimated conversion'}).check();
  const estimate=page.getByRole('region',{name:'Estimated conversion'});await expect(estimate).toContainText('Unavailable: missing rates');await expect(estimate).toContainText('Some rate lookups failed for 2025');
  await expect(page.locator('.report-section').filter({has:page.getByRole('heading',{name:/^EUR/})}).locator('.report-converted-row')).toContainText('$100.00');
  await expect(page.locator('.report-section').filter({has:page.getByRole('heading',{name:/^ZZZ/})}).locator('.report-converted-row')).toContainText('Rate unavailable');
 }finally{await app.close();fs.rmSync(data,{recursive:true,force:true});}
});

test('records the amount actually received in a cross-currency transfer',async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-transfer-')),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 const app=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try {
  const page=await app.firstWindow();
  await page.getByLabel(/^PIN/).fill('2468');await page.getByLabel('Confirm PIN').fill('2468');await page.getByRole('button',{name:'Create PIN'}).click();await page.getByRole('button',{name:'Business Practice'}).click();
  await page.getByRole('button',{name:'Quick Add'}).click();await page.getByRole('menuitem',{name:'Add transfer'}).click();
  const dialog=page.getByRole('dialog',{name:'Record transaction'});
  await dialog.getByLabel('Amount',{exact:true}).fill('10');
  await dialog.getByRole('combobox',{name:'From account'}).click();await page.getByRole('option',{name:/Operating account/}).click();
  await dialog.getByRole('combobox',{name:'To account'}).click();await page.getByRole('option',{name:/Foreign currency example/}).click();
  await dialog.getByRole('combobox',{name:'Calculate transfer using'}).click();await page.getByRole('option',{name:'Amount received'}).click();
  await dialog.getByLabel('Amount received (EUR)').fill('9.25');
  await dialog.getByRole('checkbox',{name:'Add a transfer fee'}).check();await dialog.getByLabel('Transfer fee (USD)').fill('1');
  await dialog.getByRole('combobox',{name:'Fee treatment'}).click();await page.getByRole('option',{name:'Deducted from amount sent'}).click();
  await dialog.getByLabel('Fee category').click();await page.getByRole('button',{name:'Other Expense',exact:true}).click();
  await dialog.getByRole('button',{name:'Post transaction'}).click();
  await expect(dialog).toHaveCount(0);
  const balances=await page.evaluate(async()=>{const workspaces=await window.ledgerApi.workspaces.list();if(!workspaces.ok)throw Error(workspaces.error.message);const workspace=workspaces.data.find(w=>w.kind==='practice')!;const accounts=await window.ledgerApi.accounts.list(workspace.id);if(!accounts.ok)throw Error(accounts.error.message);return accounts.data.map(a=>({name:a.name,balance:a.balance}));});
  expect(balances).toContainEqual({name:'Foreign currency example',balance:'109.25'});
  expect(balances).toContainEqual({name:'Operating account',balance:'3465'});
 } finally {await app.close();fs.rmSync(data,{recursive:true,force:true});}
});

test('shows category totals, opens entry help, and posts multi-item bills with numeric inputs',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'tillgrove-documents-e2e-')),data=path.join(root,'data'),exportDirectory=path.join(root,'exports'),executablePath=path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe');
 fs.mkdirSync(exportDirectory);
 const application=await electron.launch({executablePath,args:[`--user-data-dir=${data}`]});
 try{
  const page=await application.firstWindow();
  await page.getByLabel(/^PIN/).fill('2468');await page.getByLabel('Confirm PIN').fill('2468');await page.getByRole('button',{name:'Create PIN'}).click();await page.getByRole('button',{name:'Personal Practice'}).click();
  await expect(page.locator('.practice-notice')).toBeVisible();
  await page.evaluate(async()=>{
   const workspaces=await window.ledgerApi.workspaces.list();if(!workspaces.ok)throw new Error(workspaces.error.message);const workspace=workspaces.data[0]!;
   const category=await window.ledgerApi.categories.create({workspaceId:workspace.id,name:'Other income',kind:'income'});if(!category.ok)throw new Error(category.error.message);
   const contact=await window.ledgerApi.contacts.create({workspaceId:workspace.id,name:'Fictional supplier',type:'vendor'});if(!contact.ok)throw new Error(contact.error.message);
   const tax=await window.ledgerApi.taxes.create({workspaceId:workspace.id,name:'Sample VAT',rate:'10',mode:'exclusive'});if(!tax.ok)throw new Error(tax.error.message);
   return{contactId:contact.data.id,taxId:tax.data.id};
  });
  await page.reload();

  await page.getByRole('button',{name:'Categories',exact:true}).click();
  await expect(page.locator('.category-count').nth(0)).toHaveText('9');await expect(page.locator('.category-count').nth(1)).toHaveText('16');
  await page.screenshot({path:'test-results/category-counts.png'});
  const categoryCountContrast=await page.locator('.category-count').first().evaluate((element)=>{const rgb=(value:string)=>value.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(Number).map((channel)=>{channel/=255;return channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4}),luminance=(value:string)=>{const color=rgb(value);return .2126*color[0]!+.7152*color[1]!+.0722*color[2]!},foreground=luminance(getComputedStyle(element).color),background=luminance(getComputedStyle(element).backgroundColor);return(Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)});
  expect(categoryCountContrast).toBeGreaterThanOrEqual(4.5);
  await page.getByRole('button',{name:'Transactions',exact:true}).click();
  const help=page.getByRole('button',{name:'Help about reconciliation status'});
  const popover=page.getByRole('dialog',{name:'How to reconcile'});
  await help.click();await expect(popover).toContainText('missing or duplicate entries');
  await page.keyboard.press('Escape');await expect(popover).toHaveCount(0);await expect(help).toBeFocused();
  await help.click();await page.getByRole('heading',{name:'Transactions',exact:true}).click();await expect(popover).toHaveCount(0);

  await page.getByRole('button',{name:'Invoices & bills',exact:true}).click();await page.getByRole('button',{name:'New bill'}).click();
  await page.getByRole('combobox',{name:'Contact',exact:true}).click();await page.getByRole('option',{name:'Fictional supplier'}).click();
  await page.getByLabel('Description').nth(0).fill('First item');
  await page.getByLabel('Quantity').nth(0).fill('2');
  const firstPrice=page.getByLabel('Unit price').nth(0);await expect(firstPrice).toHaveAttribute('type','number');
  await firstPrice.evaluate((element)=>(element as HTMLInputElement).value='letters');await expect(firstPrice).toHaveValue('');await firstPrice.fill('40');
  await page.locator('.document-line').nth(0).getByRole('combobox',{name:/Tax/}).click();await page.getByRole('option',{name:/Sample VAT/}).click();
  await page.locator('.document-line').nth(0).locator('.category-select-button').click();await page.getByRole('button',{name:'Clothing',exact:true}).click();
  await page.getByRole('button',{name:'Add item'}).click();
  await page.getByLabel('Description').nth(1).fill('Second item');await page.getByLabel('Unit price').nth(1).fill('15');
  await page.locator('.document-line').nth(1).locator('.category-select-button').click();await page.getByRole('button',{name:'Travel',exact:true}).click();
  await page.getByRole('button',{name:'Post bill'}).click();
  await expect(page.locator('.simple-list')).toContainText(/BILL-00001.*Fictional supplier/);await expect(page.locator('.simple-list')).toContainText('103.00');
  await page.getByRole('button',{name:'Transactions',exact:true}).click();
  const ref=page.getByRole('button',{name:'BILL-00001',exact:true});
  const billRow=page.locator('.transaction-row').filter({has:ref});
  await expect(billRow).not.toContainText("To Account");
  await billRow.getByRole("button",{name:/^Actions for /}).click();
  await expect(page.getByRole("menuitem",{name:"Attach receipt"})).toBeVisible();
  await expect(page.getByRole("menuitem",{name:"Edit",exact:true})).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(billRow.locator(".money")).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  if(process.env.TILLGROVE_CAPTURE==="1")await page.screenshot({path:"docs/sidebar/transaction-links.png",scale:"css"});
  await ref.click();
  const billDetails=page.getByRole("dialog",{name:"Bill BILL-00001"});
  await expect(billDetails).toContainText("First item");
  await expect(billDetails).toContainText("Second item");
  await expect(billDetails).toContainText("103.00");
  if(process.env.TILLGROVE_CAPTURE==="1")await billDetails.screenshot({path:"docs/sidebar/bill-detail.png",scale:"css"});
  await page.keyboard.press("Escape");
  await expect(billRow.locator(".transaction-detail")).toHaveCount(0);
  await page.getByRole('button',{name:'Reports',exact:true}).click();
  await expect(page.locator('.report-output')).toBeVisible();await expect(page.locator('.report-heading h2')).toHaveText('Profit & Loss');
  await page.getByRole('checkbox',{name:'Show estimated conversion'}).check();
  await expect(page.getByRole('region',{name:'Estimated conversion'})).toContainText('Net income less expenses');
  await expect(page.getByRole('region',{name:'Estimated conversion'})).toContainText('≈');
  await expect(page.locator('.report-converted-row').first()).toContainText('≈');
  await page.screenshot({path:'test-results/tillgrove-reports.png'});
  await application.evaluate(({dialog},directory)=>Object.assign(dialog,{showSaveDialog:async(options:{defaultPath:string})=>{const filename=options.defaultPath.split(/[\\/]/).pop()||'report.csv';return{canceled:false,filePath:`${directory}\\${filename}`}}}),exportDirectory);
  await page.getByRole('button',{name:'CSV',exact:true}).click();await expect.poll(()=>fs.readdirSync(exportDirectory)).toContain('Tillgrove-practice-profit-loss-'+new Date().toISOString().slice(0,10)+'.csv');
  expect(fs.readFileSync(path.join(exportDirectory,'Tillgrove-practice-profit-loss-'+new Date().toISOString().slice(0,10)+'.csv'),'utf8')).toContain('Estimated conversion');
  await page.getByRole('combobox',{name:'Report'}).click();await page.getByRole('option',{name:'Income vs expenses trend'}).click();
  await expect(page.getByRole('heading',{name:'Estimated monthly trend'})).toBeVisible();
  await page.getByRole("button",{name:"Invoices & bills",exact:true}).click();
  await page.getByRole("button",{name:"Mark paid"}).click();
  await expect(page.getByRole("button",{name:"Confirm payment"})).toBeDisabled();
  await page.getByRole("combobox",{name:"Pay from"}).click();
  await page.getByRole("option",{name:/Everyday account/}).click();
  await page.getByRole("button",{name:"Confirm payment"}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button",{name:"Transactions",exact:true}).click();
  await expect(ref).toHaveCount(2);
  await ref.first().click();await expect(billDetails).toContainText("paid");
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Overview",exact:true}).click();
  await page.getByRole("button",{name:"Customize dashboard"}).click();
  const layout=page.getByRole("dialog",{name:"Customize dashboard"});
  for(const check of await layout.getByRole("checkbox").all()){
    const label=await check.locator("..").innerText();
    await check.setChecked(["Recent entries","Recurring"].includes(label.trim()));
  }
  await layout.getByRole("button",{name:"Save layout"}).click();
  const grid=page.locator(".widget-grid");
  await expect(grid.locator("[data-widget]")).toHaveCount(2);
  await expect.poll(()=>grid.evaluate(node=>{
    const recurring=node.querySelector('[data-widget="recurring"]')!;
    return Math.abs(node.getBoundingClientRect().right-recurring.getBoundingClientRect().right);
  })).toBeLessThan(2);
  if(process.env.TILLGROVE_CAPTURE==="1"){
    const dismiss=page.getByRole("button",{name:"Dismiss celebration"});
    if(await dismiss.isVisible())await dismiss.click();
    await page.screenshot({path:"docs/sidebar/recurring-row.png",scale:"css"});
  }
 }finally{await application.close().catch(()=>undefined);fs.rmSync(root,{recursive:true,force:true})}
});
