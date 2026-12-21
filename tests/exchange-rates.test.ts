import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeDatabase, openDatabase } from '../src/main/db/client';
import { LedgerService } from '../src/main/services/ledger.service';
import { automaticRatesEnabled, cacheHistoricalRates, fetchHistoricalExchangeRate, listExchangeRates, refreshExchangeRates, removeManualExchangeRate, setAutomaticRatesEnabled, setManualExchangeRate } from '../src/main/services/exchange-rates.service';
import { resolveValuationRate, valueAccounts, valueBalance, valueDatedAmounts } from '../src/shared/currency-valuation';

let directory: string;
beforeEach(() => { directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tillgrove-fx-')); openDatabase(directory); });
afterEach(() => { vi.unstubAllGlobals(); closeDatabase(); fs.rmSync(directory, {recursive:true,force:true}); });
const createWorkspace = () => new LedgerService().createWorkspace({name:'Fictional',locale:'en-US',currency:'USD',timezone:'UTC',fiscalYearStartMonth:1});

it('enforces the workspace automatic-rate preference while still allowing an explicit refresh',async()=>{
 const first=createWorkspace(),second=createWorkspace(),fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.9,date:'2025-01-01'}]});vi.stubGlobal('fetch',fetcher);
 expect(automaticRatesEnabled(first.id)).toBe(true);setAutomaticRatesEnabled(first.id,false);
 expect(automaticRatesEnabled(first.id)).toBe(false);expect(automaticRatesEnabled(second.id)).toBe(true);
 await expect(refreshExchangeRates(first.id,'USD',true)).rejects.toThrow('turned off');
 await cacheHistoricalRates(first.id,'USD',[{currency:'EUR',date:'2025-01-05'}]);expect(fetcher).not.toHaveBeenCalled();
 await refreshExchangeRates(first.id,'USD');expect(fetcher).toHaveBeenCalledTimes(1);
 expect(()=>setAutomaticRatesEnabled(first.id,'false')).toThrow();
});

it('values individual balances with the same dated override rules and preserves precision',()=>{
  const rates=[{base:'USD',quote:'EUR',rate:'0.8',effectiveDate:'2025-01-01',source:'manual' as const}];
  expect(valueBalance('100','EUR','USD',rates,'2025-01-02')).toBe('125');
  expect(valueBalance('100','EUR','USD',rates,'2024-12-31')).toBeNull();
  expect(valueBalance('12345678901234567890.12345678','USD','USD',rates,'2025-01-02')).toBe('12345678901234567890.12345678');
  expect(valueBalance('100','GBP','USD',rates,'2025-01-02')).toBeNull();
});

it('uses a transparent two-leg cross rate when no direct pair exists, preferring direct rates',()=>{
 const rates=[{base:'USD',quote:'EUR',rate:'0.8',effectiveDate:'2025-01-01',source:'manual' as const},{base:'USD',quote:'GBP',rate:'0.5',effectiveDate:'2025-01-01',source:'manual' as const}];
 const resolved=resolveValuationRate('EUR','GBP',rates,'2025-01-02');
 expect(resolved?.factor).toBe('0.625');expect(resolved?.legs).toHaveLength(2);
 expect(valueBalance('100','EUR','GBP',rates,'2025-01-02')).toBe('62.5');
 const valued=valueDatedAmounts([{currency:'EUR',date:'2025-01-02',amount:'100'}],'GBP',rates);
 expect(valued.total).toBe('62.5');expect(valued.ratesUsed).toHaveLength(2);
 expect(valueBalance('100','EUR','GBP',[...rates,{base:'EUR',quote:'GBP',rate:'0.7',effectiveDate:'2025-01-01',source:'frankfurter'}],'2025-01-02')).toBe('70');
 expect(valueBalance('100','EUR','GBP',rates.slice(0,1),'2025-01-02')).toBeNull();
});

it('never uses historical rates requested for another date as current or for a different reporting date',()=>{
 const rates=[{base:'USD',quote:'EUR',rate:'0.8',effectiveDate:'2025-01-03',requestedDate:'2025-01-05',source:'frankfurter' as const},{base:'USD',quote:'GBP',rate:'0.5',effectiveDate:'2025-01-03',requestedDate:'2025-01-06',source:'frankfurter' as const}];
 expect(valueBalance('100','EUR','USD',rates,'2025-02-01')).toBeNull();
 expect(valueDatedAmounts([{currency:'EUR',date:'2025-01-05',amount:'100'}],'GBP',rates).total).toBeNull();
 const sameDate=[rates[0]!,{...rates[1]!,requestedDate:'2025-01-05'}];
 expect(valueDatedAmounts([{currency:'EUR',date:'2025-01-05',amount:'100'}],'GBP',sameDate).total).toBe('62.5');
});

it('stores isolated dated manual rates, validates input and removes the requested override', () => {
  const first=createWorkspace(),second=createWorkspace(),rate={base:'EUR',quote:'USD',rate:'1.25',effectiveDate:'2025-01-01'};
  setManualExchangeRate(first.id, rate);
  expect(listExchangeRates(second.id)).toEqual([]);
  expect(listExchangeRates(first.id)).toMatchObject([{...rate,source:'manual'}]);
  expect(() => setManualExchangeRate(first.id,{...rate,rate:'0'})).toThrow();
  removeManualExchangeRate(first.id,rate);
  expect(listExchangeRates(first.id)).toEqual([]);
});

it('retains cached rates after a failed refresh and gives a manual inverse rate priority', async () => {
  const w=createWorkspace(),ledger=new LedgerService();
  ledger.createAccount({workspaceId:w.id,name:'Euro',type:'cash',currency:'EUR',openingAmount:'100'});
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce({ok:true,json:async()=>[{base:'EUR',quote:'USD',rate:2,date:'2025-01-01'}]}).mockResolvedValueOnce({ok:false}));
  await refreshExchangeRates(w.id,'EUR');
  setManualExchangeRate(w.id,{base:'USD',quote:'EUR',rate:'0.8',effectiveDate:'2025-01-01'});
  await expect(refreshExchangeRates(w.id,'EUR')).rejects.toThrow();
  const result=valueAccounts(ledger.listAccounts(w.id),'USD',listExchangeRates(w.id));
  expect(result).toMatchObject({assets:'125',netWorth:'125',complete:true});
  expect(ledger.listAccounts(w.id)[0]?.balance).toBe('100');
});

it('excludes archived and excluded accounts and reports currencies with missing rates', () => {
  const w=createWorkspace(),ledger=new LedgerService();
  ledger.createAccount({workspaceId:w.id,name:'Included',type:'cash',currency:'EUR',openingAmount:'100'});
  ledger.createAccount({workspaceId:w.id,name:'Excluded',type:'cash',currency:'GBP',openingAmount:'20',excludeFromTotal:true});
  const archived=ledger.createAccount({workspaceId:w.id,name:'Archived',type:'cash',currency:'JPY',openingAmount:'50'});
  ledger.archiveAccount(archived.id,true);
  const result=valueAccounts(ledger.listAccounts(w.id,true),'USD',[]);
  expect(result).toMatchObject({complete:false,missingCurrencies:['EUR'],assets:'0'});
});

it('preserves cached quotes when a provider response is invalid', async () => {
  const w=createWorkspace();
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.9,date:'2025-01-01'}]}).mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0,date:'2025-01-01'}]}));
  const cached=await refreshExchangeRates(w.id,'USD');
  await expect(refreshExchangeRates(w.id,'USD')).rejects.toThrow();
  expect(listExchangeRates(w.id)).toEqual(cached);
});

it('keeps newer cached rates when a provider returns older data and records successful fetch times', async () => {
  const w=createWorkspace();
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.9,date:'2025-02-01'}]}).mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.8,date:'2025-01-01'}]}));
  const first=await refreshExchangeRates(w.id,'USD');
  expect(first[0]?.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  expect(await refreshExchangeRates(w.id,'USD')).toEqual(first);
});

it('selects manual overrides by effective date and does not use future rates', () => {
  const w=createWorkspace(),ledger=new LedgerService();
  ledger.createAccount({workspaceId:w.id,name:'Euro',type:'cash',currency:'EUR',openingAmount:'100'});
  setManualExchangeRate(w.id,{base:'EUR',quote:'USD',rate:'1.1',effectiveDate:'2025-01-01'});
  setManualExchangeRate(w.id,{base:'EUR',quote:'USD',rate:'1.2',effectiveDate:'2025-02-01'});
  expect(valueAccounts(ledger.listAccounts(w.id),'USD',listExchangeRates(w.id),'2025-01-15').netWorth).toBe('110');
  expect(valueAccounts(ledger.listAccounts(w.id),'USD',listExchangeRates(w.id),'2024-12-31').complete).toBe(false);
});

it('does not contact the provider for a Practice workspace', async () => {
  const ledger=new LedgerService(),practice=ledger.createDemo();
  const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
  await expect(refreshExchangeRates(practice.id,'USD')).rejects.toThrow('Practice uses fictional manual rates');
  expect(fetcher).not.toHaveBeenCalled();
  setManualExchangeRate(practice.id,{base:'EUR',quote:'USD',rate:'1.25',effectiveDate:'2025-01-01'});
  expect(listExchangeRates(practice.id)).toHaveLength(2);
  expect(ledger.listAccounts(practice.id).some(account=>account.name==='Foreign currency example')).toBe(true);
  ledger.removeDemo(practice.id);
  expect(() => listExchangeRates(practice.id)).toThrow('Workspace not found');
});

it('preserves dated provider observations and rejects a rate after the requested date', async () => {
  const w=createWorkspace();
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.9,date:'2025-02-01'}]}).mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.8,date:'2025-01-01'}]}).mockResolvedValueOnce({ok:true,json:async()=>[{base:'USD',quote:'EUR',rate:0.7,date:'2025-03-01'}]}));
  await refreshExchangeRates(w.id,'USD');
  await fetchHistoricalExchangeRate(w.id,'USD','EUR','2025-01-01');
  await expect(fetchHistoricalExchangeRate(w.id,'USD','EUR','2025-01-01')).rejects.toThrow('No valid historical rate');
  expect(listExchangeRates(w.id).map(rate=>rate.effectiveDate).sort()).toEqual(['2025-01-01','2025-02-01']);
});

it('converts dated entries at their own rates and refuses an incomplete historical total', () => {
  const entries=[{currency:'EUR',date:'2025-01-05',amount:'100'},{currency:'EUR',date:'2025-02-01',amount:'-20'},{currency:'USD',date:'2025-02-01',amount:'5'}];
  const rates=[{base:'EUR',quote:'USD',rate:'1.2',effectiveDate:'2025-01-03',requestedDate:'2025-01-05',source:'frankfurter' as const},{base:'USD',quote:'EUR',rate:'0.5',effectiveDate:'2025-02-01',requestedDate:'2025-02-01',source:'frankfurter' as const}];
  expect(valueDatedAmounts(entries,'USD',rates)).toMatchObject({total:'85',missing:[]});
  expect(valueDatedAmounts(entries,'USD',rates.slice(0,1))).toMatchObject({total:null,missing:[{currency:'EUR',date:'2025-02-01'}]});
  const manual={base:'EUR',quote:'USD',rate:'1.5',effectiveDate:'2025-01-20',source:'manual' as const};
  expect(valueDatedAmounts(entries,'USD',[...rates,manual]).total).toBe('95');
});

it('fetches historical rates in full-year batches, retains source dates and leaves gaps incomplete',async()=>{
 const w=createWorkspace(),fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>[
   {base:'USD',quote:'EUR',rate:0.8,date:'2025-01-03'},
   {base:'USD',quote:'EUR',rate:0.9,date:'2025-01-10'},
 ]});
 vi.stubGlobal('fetch',fetcher);
 const requests=[{currency:'EUR',date:'2025-01-05'},{currency:'EUR',date:'2025-01-20'},{currency:'EUR',date:'2025-01-11'}];
 const result=await cacheHistoricalRates(w.id,'USD',requests);
 expect(fetcher).toHaveBeenCalledTimes(1);
 const url=new URL(fetcher.mock.calls[0]![0] as string);
 expect(url.searchParams.get('from')).toBe('2024-12-25');expect(url.searchParams.get('to')).toBe('2025-12-31');
 expect(url.searchParams.has('date')).toBe(false);
 expect(result.rates.filter(rate=>rate.requestedDate)).toMatchObject([
   {effectiveDate:'2025-01-03',requestedDate:'2025-01-05'},
   {effectiveDate:'2025-01-10',requestedDate:'2025-01-11'},
 ]);
 expect(valueDatedAmounts(requests.map(item=>({...item,amount:'1'})),'USD',result.rates).missing).toEqual([{currency:'EUR',date:'2025-01-20'}]);
});

it('isolates rejected currency codes so supported historical quotes remain usable',async()=>{
 const w=createWorkspace(),fetcher=vi.fn(async(input:string)=>{const url=new URL(input),quotes=url.searchParams.get('quotes');
   if(quotes?.includes('ZZZ'))return {ok:false,status:422};
   return {ok:true,status:200,json:async()=>[{base:'USD',quote:'EUR',rate:0.8,date:'2025-01-03'}]};
 });vi.stubGlobal('fetch',fetcher);
 const result=await cacheHistoricalRates(w.id,'USD',[{currency:'EUR',date:'2025-01-05'},{currency:'ZZZ',date:'2025-01-05'}]);
 expect(fetcher).toHaveBeenCalledTimes(3);expect(result.failedYears).toEqual([2025]);
 expect(valueDatedAmounts([{currency:'EUR',date:'2025-01-05',amount:'80'}],'USD',result.rates).total).toBe('100');
 expect(valueDatedAmounts([{currency:'ZZZ',date:'2025-01-05',amount:'1'}],'USD',result.rates).total).toBeNull();
 for(const [input] of fetcher.mock.calls){const url=new URL(input);expect(url.searchParams.get('from')).toBe('2024-12-25');expect(url.searchParams.get('to')).toBe('2025-12-31');expect(url.searchParams.has('date')).toBe(false);}
});

it('does not start further automatic requests after the preference is turned off',async()=>{
 const w=createWorkspace(),fetcher=vi.fn(async()=>{setAutomaticRatesEnabled(w.id,false);return {ok:false,status:422};});vi.stubGlobal('fetch',fetcher);
 await cacheHistoricalRates(w.id,'USD',[{currency:'EUR',date:'2025-01-05'},{currency:'GBP',date:'2025-01-05'},{currency:'EUR',date:'2024-01-05'}]);
 expect(fetcher).toHaveBeenCalledTimes(1);
});

it('keeps manual rates and cached observations when historical refresh fails and never contacts the provider in Practice',async()=>{
 const w=createWorkspace(),practice=new LedgerService().createDemo(),fetcher=vi.fn().mockResolvedValue({ok:false});
 vi.stubGlobal('fetch',fetcher);
 setManualExchangeRate(w.id,{base:'EUR',quote:'USD',rate:'1.5',effectiveDate:'2025-01-01'});
 const manualOnly=await cacheHistoricalRates(w.id,'USD',[{currency:'EUR',date:'2025-01-20'}]);
 expect(manualOnly.failedYears).toEqual([]);expect(fetcher).not.toHaveBeenCalled();
 const failed=await cacheHistoricalRates(w.id,'USD',[{currency:'GBP',date:'2025-01-20'}]);
 expect(failed.failedYears).toEqual([2025]);expect(failed.rates).toEqual(manualOnly.rates);
 fetcher.mockClear();await cacheHistoricalRates(practice.id,'USD',[{currency:'GBP',date:'2025-01-20'}]);expect(fetcher).not.toHaveBeenCalled();
});
