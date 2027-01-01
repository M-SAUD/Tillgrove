import {mkdtempSync,rmSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {_electron as electron,expect,test} from '@playwright/test';

test('workspace icon validation, settings panels and device language persist',async()=>{
  const data=mkdtempSync(path.join(os.tmpdir(),'tillgrove-ui-'));
  const app=await electron.launch({executablePath:path.resolve('out/Tillgrove-win32-x64/Tillgrove.exe'),args:['--user-data-dir='+data]});
  try {
    const page=await app.firstWindow();
    const button=(name:string)=>page.getByRole('button',{name,exact:true});
    await page.getByLabel(/^PIN/).fill('2468');
    await page.getByLabel('Confirm PIN').fill('2468');
    await button('Create PIN').click();
    await button('Personal Practice').click();
    const switcher=page.getByRole('button',{name:/^Switch workspace/});
    await switcher.click();
    await button('Customize workspace').click();
    const upload=page.getByLabel('Custom workspace image');
    await upload.setInputFiles({name:'wrong.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
    await expect(page.getByRole('alert')).toContainText('valid PNG');
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d')!;ctx.fillRect(0,0,32,32);return c.toDataURL('image/png').split(',')[1]!;});
    await upload.setInputFiles({name:'workspace.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
    await expect(page.locator('.ws-preview img')).toBeVisible();
    await button('Save appearance').click();
    await expect(switcher.locator('img')).toBeVisible();
    await button('Settings').click();
    await button('Currencies').click();
    await expect(page.locator('#settings-currencies')).toBeVisible();
    await expect(page.locator('#settings-workspace')).toBeHidden();
    await page.screenshot({path:'test-results/currencies-panel.png'});
    await button('Appearance & security').click();
    await page.getByLabel('Language').click();
    await page.getByRole('option',{name:'Français'}).click();
    await expect(page.locator('html')).toHaveAttribute('lang','fr');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang','fr');
    await expect(page.getByRole('button',{name:'Paramètres',exact:true})).toBeVisible();
  } finally {await app.close();rmSync(data,{recursive:true,force:true});}
});
