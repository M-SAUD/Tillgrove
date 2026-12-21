import Decimal from 'decimal.js';
import type { FinancialAccount } from './types';

/** A rate expresses how many units of quote currency equal one unit of base. */
export interface ValuationRate {
  base: string;
  quote: string;
  rate: string;
  effectiveDate: string;
  source: 'manual' | 'frankfurter';
  fetchedAt?: string;
  /** Date requested from the provider, which may differ from the observation date. */
  requestedDate?: string;
}

export interface AccountValuation {
  currency: string;
  assets: string;
  liabilities: string;
  netWorth: string;
  missingCurrencies: string[];
  complete: boolean;
}

export interface DatedAmount { currency: string; date: string; amount: string }
export interface DatedValuation { currency: string; total: string | null; missing: Array<{currency:string;date:string}>; ratesUsed: ValuationRate[] }
/** Historical lookups for another date are not current reference quotes. */
export function currentValuationRates(rates:ValuationRate[],asOf:string):ValuationRate[]{return rates.filter(rate=>!rate.requestedDate||rate.requestedDate===asOf);}

/** Prefer the most recent effective manual override, in either direction. */
export function selectValuationRate(from: string, to: string, rates: ValuationRate[], asOf: string): ValuationRate | undefined {
  return rates.filter((item) => item.effectiveDate <= asOf && ((item.base === from && item.quote === to) || (item.base === to && item.quote === from)))
    .sort((a, b) => a.source === b.source ? b.effectiveDate.localeCompare(a.effectiveDate) || Number(b.base===from)-Number(a.base===from) : a.source === 'manual' ? -1 : 1)[0];
}

/** Direct rates win; otherwise use the freshest available two-leg path. */
export function resolveValuationRate(from:string,to:string,rates:ValuationRate[],asOf:string):{factor:string;legs:ValuationRate[]}|undefined {
  const PreciseDecimal=Decimal.clone({precision:40,rounding:Decimal.ROUND_HALF_UP});
  if(from===to)return {factor:'1',legs:[]};
  const factor=(rate:ValuationRate,origin:string)=>{try{const value=new PreciseDecimal(rate.rate);return value.isFinite()&&value.gt(0)?(rate.base===origin?value:new PreciseDecimal(1).div(value)):undefined;}catch{return undefined;}};
  const direct=selectValuationRate(from,to,rates,asOf);
  if(direct){const value=factor(direct,from);return value?{factor:value.toString(),legs:[direct]}:undefined;}
  const intermediates=[...new Set(rates.flatMap(rate=>[rate.base,rate.quote]))].filter(code=>code!==from&&code!==to).sort();
  const candidates=intermediates.flatMap(mid=>{
    const first=selectValuationRate(from,mid,rates,asOf),second=selectValuationRate(mid,to,rates,asOf);
    if(!first||!second)return [];
    const a=factor(first,from),b=factor(second,mid);
    return a&&b?[{factor:a.mul(b).toString(),legs:[first,second],effective:first.effectiveDate<second.effectiveDate?first.effectiveDate:second.effectiveDate,mid}]:[];
  });
  candidates.sort((a,b)=>b.effective.localeCompare(a.effective)||a.mid.localeCompare(b.mid));
  const chosen=candidates[0];return chosen?{factor:chosen.factor,legs:chosen.legs}:undefined;
}

/** Estimate a single balance without rounding it or changing the original account. */
export function valueBalance(amount: string, from: string, to: string, rates: ValuationRate[], asOf: string): string | null {
  const PreciseDecimal = Decimal.clone({precision:40, rounding:Decimal.ROUND_HALF_UP});
  if (from === to) return new PreciseDecimal(amount).toString();
  const selected = resolveValuationRate(from, to, currentValuationRates(rates,asOf), asOf);
  if (!selected) return null;
  const balance = new PreciseDecimal(amount);
  return balance.mul(selected.factor).toString();
}

/** Convert already-signed ledger amounts using rates for each entry's date. */
export function valueDatedAmounts(amounts: DatedAmount[], currency: string, rates: ValuationRate[]): DatedValuation {
  const PreciseDecimal=Decimal.clone({precision:40,rounding:Decimal.ROUND_HALF_UP});
  let total=new PreciseDecimal(0);
  const missing=new Map<string,{currency:string;date:string}>(),used=new Map<string,ValuationRate>();
  const resolvedByDate=new Map<string,ReturnType<typeof resolveValuationRate>>();
  for(const item of amounts){
    if(item.currency===currency){total=total.plus(item.amount);continue;}
    const key=`${item.currency}:${item.date}`;
    if(!resolvedByDate.has(key)){const eligible=rates.filter(rate=>rate.source==='manual'||rate.requestedDate===item.date||(!rate.requestedDate&&rate.effectiveDate===item.date));resolvedByDate.set(key,resolveValuationRate(item.currency,currency,eligible,item.date));}
    const resolved=resolvedByDate.get(key);
    if(!resolved){missing.set(`${item.currency}:${item.date}`,{currency:item.currency,date:item.date});continue;}
    total=total.plus(new PreciseDecimal(item.amount).mul(resolved.factor));
    for(const rate of resolved.legs)used.set(`${rate.source}:${rate.base}:${rate.quote}:${rate.effectiveDate}:${rate.requestedDate??''}`,rate);
  }
  return {currency,total:missing.size?null:total.toString(),missing:[...missing.values()],ratesUsed:[...used.values()]};
}

/** Calculate an estimated valuation without altering account balances. */
export function valueAccounts(accounts: FinancialAccount[], currency: string, rates: ValuationRate[], asOf = new Date().toISOString().slice(0, 10)): AccountValuation {
  const PreciseDecimal = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP });
  let assets = new PreciseDecimal(0);
  let liabilities = new PreciseDecimal(0);
  const missing = new Set<string>();
  const currentRates=currentValuationRates(rates,asOf);
  for (const account of accounts) {
    if (account.isArchived || account.excludeFromTotal) continue;
    let multiplier = new PreciseDecimal(1);
    if (account.currency !== currency) {
      const selected = resolveValuationRate(account.currency, currency, currentRates, asOf);
      if (!selected) { missing.add(account.currency); continue; }
      multiplier = new PreciseDecimal(selected.factor);
    }
    const amount = new PreciseDecimal(account.balance).mul(multiplier);
    if (account.type === 'credit_card' || account.type === 'payable') liabilities = liabilities.plus(amount);
    else assets = assets.plus(amount);
  }
  return { currency, assets: assets.toString(), liabilities: liabilities.toString(), netWorth: assets.minus(liabilities).toString(), missingCurrencies: [...missing].sort(), complete: missing.size === 0 };
}
