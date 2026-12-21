import { useMemo, useState } from 'react';
import Decimal from 'decimal.js';
import { valueBalance, type ValuationRate } from '../../shared/currency-valuation';
import { currencyName } from '../../shared/currency-catalog';
import type { FinancialAccount, Workspace } from '../../shared/types';
import { currencyAmount } from './CurrencyOverview';
import { Card, Field, Input, Money, Select } from './ui';
const PreciseDecimal=Decimal.clone({precision:40,rounding:Decimal.ROUND_HALF_UP});

export function CurrencyBreakdown({workspace,accounts,display,rates,asOf}:{workspace:Workspace;accounts:FinancialAccount[];display:string;rates:ValuationRate[];asOf:string}){
  const [expanded,setExpanded]=useState(()=>{try{return localStorage.getItem(`tillgrove:currency-breakdown:${workspace.id}`)==='open';}catch{return false;}});
  const [search,setSearch]=useState(''),[sort,setSort]=useState('currency');
  const totals=useMemo(()=>{
    const currencies=new Map<string,{currency:string;assets:Decimal;liabilities:Decimal}>();
    for(const account of accounts){if(account.isArchived||account.excludeFromTotal)continue;const item=currencies.get(account.currency)??{currency:account.currency,assets:new PreciseDecimal(0),liabilities:new PreciseDecimal(0)};if(account.type==='credit_card'||account.type==='payable')item.liabilities=item.liabilities.plus(account.balance);else item.assets=item.assets.plus(account.balance);currencies.set(account.currency,item);}
    return [...currencies.values()];
  },[accounts]);
  const rows=totals.filter(item=>`${item.currency} ${currencyName(item.currency,workspace.locale)} ${currencyName(item.currency,'en')}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).map(item=>{const net=item.assets.minus(item.liabilities);return {...item,net,converted:valueBalance(net.toString(),item.currency,display,rates,asOf)};});
  rows.sort((a,b)=>{
    if(sort==='currency')return a.currency.localeCompare(b.currency);
    const amount=(item:typeof a)=>sort==='assets'?item.assets:sort==='liabilities'?item.liabilities:item.net;
    const left=valueBalance(amount(a).toString(),a.currency,display,rates,asOf),right=valueBalance(amount(b).toString(),b.currency,display,rates,asOf);
    if(left===null)return right===null?a.currency.localeCompare(b.currency):1;if(right===null)return -1;
    return new Decimal(right).cmp(left)||a.currency.localeCompare(b.currency);
  });
  if(totals.length<2)return null;
  return <details className="account-currency-breakdown" open={expanded} onToggle={event=>{const value=event.currentTarget.open;setExpanded(value);try{localStorage.setItem(`tillgrove:currency-breakdown:${workspace.id}`,value?'open':'closed');}catch{/* Device preferences are optional. */}}}><summary>Currency breakdown</summary>{expanded&&<Card className="account-currency-overview"><div className="currency-breakdown-controls"><Field label="Search currencies"><Input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Code or name"/></Field><Field label="Sort currencies"><Select aria-label="Sort currencies" value={sort} onValueChange={setSort}><option value="currency">Currency</option><option value="assets">Assets (estimated)</option><option value="liabilities">Liabilities (estimated)</option><option value="net">Net worth (estimated)</option></Select></Field></div><p>Sorting by amount uses estimates in {display}. Missing rates appear last.</p><div className="currency-breakdown-scroll"><table><thead><tr><th>Currency</th><th>Assets</th><th>Liabilities</th><th>Net worth</th><th>Estimated in {display}</th></tr></thead><tbody>{rows.map(item=><tr key={item.currency}><th scope="row">{item.currency}<small>{currencyName(item.currency,workspace.locale)}</small></th><td><Money value={item.assets.toString()} currency={item.currency}/></td><td><Money value={item.liabilities.toString()} currency={item.currency}/></td><td><Money value={item.net.toString()} currency={item.currency}/></td><td>{item.converted===null?'Rate unavailable':`${item.currency===display?'':'≈ '}${currencyAmount(item.converted,display,workspace.locale)}`}</td></tr>)}</tbody></table></div>{!rows.length&&<p role="status">No currencies match your search.</p>}</Card>}</details>;
}
