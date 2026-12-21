import Decimal from 'decimal.js';
import { z } from 'zod';
import { getSqlite } from '../db/client';
import { valueDatedAmounts, type ValuationRate } from '../../shared/currency-valuation';

const code = z.string().regex(/^[A-Z]{3}$/);
const date = z.iso.date();
const workspace = z.uuid();
const rateInput = z.object({ base: code, quote: code, rate: z.string().max(80), effectiveDate: date }).refine((v) => {
  try { const n = new Decimal(v.rate); return v.base !== v.quote && n.isFinite() && n.gt(0); } catch { return false; }
}, 'Enter a positive rate for two different currencies.');
const providerRow = z.object({ base: code, quote: code, date, rate: z.number().finite().positive() });

function key(id: string) {
  const validId = workspace.parse(id);
  if (!getSqlite().prepare('SELECT id FROM workspaces WHERE id=?').get(validId)) throw new Error('Workspace not found.');
  return `exchange-rates:${validId}`;
}
function read(id: string): ValuationRate[] {
  const row = getSqlite().prepare('SELECT value FROM settings WHERE key=?').get(key(id)) as {value:string}|undefined;
  if (!row) return [];
  const stored = z.array(rateInput.and(z.object({ source: z.enum(['manual', 'frankfurter']), fetchedAt: z.iso.datetime().optional(), requestedDate: date.optional() }))).parse(JSON.parse(row.value));
  return stored;
}
function write(id: string, rates: ValuationRate[]) {
  getSqlite().prepare('INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').run(key(id), JSON.stringify(rates), new Date().toISOString());
}
export function listExchangeRates(id: string) { return read(id); }
function autoKey(id:string){key(id);return `exchange-auto:${id}`;}
export function automaticRatesEnabled(id:string):boolean {
  const row=getSqlite().prepare('SELECT value FROM settings WHERE key=?').get(autoKey(id)) as {value:string}|undefined;
  return row?.value!=='false';
}
export function setAutomaticRatesEnabled(id:string,input:unknown):boolean {
  const enabled=z.boolean().parse(input);
  getSqlite().prepare('INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at').run(autoKey(id),String(enabled),new Date().toISOString());
  return enabled;
}
export function setManualExchangeRate(id: string, input: unknown) {
  const value = rateInput.parse(input), rates = read(id).filter((r) => !(r.source === 'manual' && r.base === value.base && r.quote === value.quote && r.effectiveDate === value.effectiveDate));
  rates.push({ ...value, source: 'manual' }); write(id, rates); return rates;
}
export function removeManualExchangeRate(id: string, input: unknown) {
  const value = z.object({base:code,quote:code,effectiveDate:date}).parse(input);
  const rates = read(id).filter((r) => !(r.source === 'manual' && r.base === value.base && r.quote === value.quote && r.effectiveDate === value.effectiveDate));
  write(id, rates); return rates;
}
export async function refreshExchangeRates(id: string, baseInput: string, automaticInput=false) {
  const base = code.parse(baseInput);
  const automatic=z.boolean().parse(automaticInput);
  key(id);
  const current = getSqlite().prepare('SELECT kind FROM workspaces WHERE id=?').get(id) as {kind:string};
  if (current.kind === 'practice') throw new Error('Practice uses fictional manual rates and does not fetch online rates.');
  if(automatic&&!automaticRatesEnabled(id))throw new Error('Automatic rate updates are turned off.');
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?base=${base}`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Could not refresh exchange rates. Cached rates are still available.');
  const rows = z.array(providerRow).max(1000).parse(await response.json());
  if (!rows.length || rows.some((row) => row.base !== base)) throw new Error('The exchange rate response was invalid.');
  const rates = read(id);
  const fetchedAt = new Date().toISOString();
  for (const row of rows) {
    const previous = rates.filter((r) => r.source === 'frankfurter' && !r.requestedDate && r.base === row.base && r.quote === row.quote).sort((a,b)=>b.effectiveDate.localeCompare(a.effectiveDate))[0];
    if (previous && previous.effectiveDate > row.date) continue;
    const index = rates.findIndex((r) => r.source === 'frankfurter' && !r.requestedDate && r.base === row.base && r.quote === row.quote && r.effectiveDate === row.date);
    const value: ValuationRate = {base:row.base,quote:row.quote,rate:String(row.rate),effectiveDate:row.date,source:'frankfurter',fetchedAt};
    if (index < 0) rates.push(value); else rates[index] = value;
  }
  write(id, rates); return rates;
}

/** Fetch one historical reference quote without overwriting other dated observations. */
export async function fetchHistoricalExchangeRate(id: string, baseInput: string, quoteInput: string, dateInput: string) {
  const base = code.parse(baseInput), quote = code.parse(quoteInput), requestedDate = date.parse(dateInput);
  key(id);
  if (base === quote) throw new Error('Choose different currencies.');
  const current = getSqlite().prepare('SELECT kind FROM workspaces WHERE id=?').get(id) as {kind:string};
  if (current.kind === 'practice') throw new Error('Practice uses fictional manual rates and does not fetch online rates.');
  const query = new URLSearchParams({base, quotes:quote, date:requestedDate});
  const response = await fetch(`https://api.frankfurter.dev/v2/rates?${query}`, {signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error('Could not retrieve the historical exchange rate.');
  const rows = z.array(providerRow).max(1).parse(await response.json());
  const row = rows[0];
  if (!row || row.base !== base || row.quote !== quote || row.date > requestedDate) throw new Error('No valid historical rate was returned.');
  const rates = read(id), fetchedAt = new Date().toISOString();
  const index = rates.findIndex((r) => r.source === 'frankfurter' && r.base === base && r.quote === quote && r.requestedDate === requestedDate);
  const value: ValuationRate = {base,quote,rate:String(row.rate),effectiveDate:row.date,requestedDate,source:'frankfurter',fetchedAt};
  if (index < 0) rates.push(value); else rates[index] = value;
  write(id,rates);
  return value;
}

/** Cache requested dates using whole-year queries; no ledger dates or amounts leave the device. */
export async function cacheHistoricalRates(id: string, displayInput: string, requestsInput: Array<{currency:string;date:string}>) {
  const display=code.parse(displayInput);
  const requests=z.array(z.object({currency:code,date})).max(100_000).parse(requestsInput);
  key(id);
  const current=getSqlite().prepare('SELECT kind FROM workspaces WHERE id=?').get(id) as {kind:string};
  if(current.kind==='practice'||!automaticRatesEnabled(id)) return {rates:read(id),failedYears:[] as number[]};
  let rates=read(id);
  const grouped=new Map<number,Map<string,Set<string>>>();
  const today=new Date().toISOString().slice(0,10),thisYear=Number(today.slice(0,4));
  for(const request of requests){
    if(request.currency===display || valueDatedAmounts([{...request,amount:'1'}],display,rates).total!==null) continue;
    const year=Number(request.date.slice(0,4));
    if(year<1948||year>thisYear||request.date>today) continue;
    const currencies=grouped.get(year)??new Map<string,Set<string>>();
    const dates=currencies.get(request.currency)??new Set<string>();
    dates.add(request.date);currencies.set(request.currency,dates);grouped.set(year,currencies);
  }
  const failedYears=new Set<number>();
  // Bound automatic requests when a provider rejects many different codes.
  let remainingRequests=64;
  const deadline=Date.now()+20_000;
  for(const [year,currencies] of grouped){
    const quotes=[...currencies.keys()].sort();
    const from=`${year-1}-12-25`,to=`${year}-12-31`;
    const fetchBatch=async(batch:string[]):Promise<void>=>{
      if(!automaticRatesEnabled(id))return;
      if(remainingRequests<=0||Date.now()>=deadline){failedYears.add(year);return;}
      remainingRequests--;
      const query=new URLSearchParams({base:display,quotes:batch.join(','),from,to});
      try{
        const response=await fetch(`https://api.frankfurter.dev/v2/rates?${query}`,{signal:AbortSignal.timeout(Math.max(1,Math.min(10000,deadline-Date.now())))});
        if(!response.ok&&[400,404,422].includes(response.status)&&batch.length>1){
          const middle=Math.floor(batch.length/2);
          await fetchBatch(batch.slice(0,middle));await fetchBatch(batch.slice(middle));return;
        }
        if(!response.ok)throw new Error('Historical rate request failed.');
        const rows=z.array(providerRow).max(100_000).parse(await response.json());
        if(rows.some(item=>item.base!==display||!batch.includes(item.quote)||item.date<from||item.date>to))throw new Error('Invalid historical rate response.');
        const fetchedAt=new Date().toISOString();
        // Read again after the network call so concurrent manual edits are preserved.
        rates=read(id);
        for(const currency of batch){
          const observations=rows.filter(item=>item.quote===currency).sort((a,b)=>b.date.localeCompare(a.date));
          for(const requestedDate of currencies.get(currency)??[]){
            const observation=observations.find(item=>item.date<=requestedDate&&(Date.parse(`${requestedDate}T00:00:00Z`)-Date.parse(`${item.date}T00:00:00Z`))<=7*24*60*60*1000);
            if(!observation)continue;
            const existing=rates.findIndex(item=>item.source==='frankfurter'&&item.base===display&&item.quote===currency&&item.requestedDate===requestedDate);
            const value:ValuationRate={base:display,quote:currency,rate:String(observation.rate),effectiveDate:observation.date,requestedDate,source:'frankfurter',fetchedAt};
            if(existing<0)rates.push(value);else rates[existing]=value;
          }
        }
        write(id,rates);
      }catch{failedYears.add(year);}
    };
    await fetchBatch(quotes);
  }
  return {rates,failedYears:[...failedYears]};
}
