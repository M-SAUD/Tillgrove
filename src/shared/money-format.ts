import Decimal from 'decimal.js';

/** Format a ledger decimal without passing it through a binary floating-point number. */
export function formatExactMoney(value:string|number,currency:string,locale?:string):string {
  const format=(language:string|undefined)=>{
    const formatter=new Intl.NumberFormat(language,{style:'currency',currency,maximumFractionDigits:8});
    // Modern ECMA-402 accepts decimal strings exactly, including values beyond 2^53.
    return (formatter.format as unknown as (input:string|number)=>string)(value);
  };
  try{return format(locale);}catch{try{return format('en-LK');}catch{return `${value} ${currency}`;}}
}

/** Display an estimate rounded once to the currency's standard minor unit. */
export function formatEstimatedMoney(value:string,currency:string,locale?:string):string {
  try{
    const formatter=new Intl.NumberFormat(locale,{style:'currency',currency});
    const places=formatter.resolvedOptions().maximumFractionDigits??2;
    const fixed=new Decimal(value).toDecimalPlaces(places,Decimal.ROUND_HALF_UP).toFixed(places);
    return (formatter.format as unknown as (input:string)=>string)(fixed);
  }catch{return `${value} ${currency}`;}
}
