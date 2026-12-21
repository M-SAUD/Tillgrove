import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Decimal from 'decimal.js';
import type { Workspace } from '../../shared/types';
import type { ValuationRate } from '../../shared/currency-valuation';
import { selectedCurrency } from './CurrencyOverview';
import { CurrencyPicker } from './ui/CurrencyPicker';
import { Button, Card, Field, Input } from './ui';

export function CurrencySettings({workspace}:{workspace:Workspace}) {
  const [display,setDisplay]=useState(()=>selectedCurrency(workspace)),[automatic,setAutomatic]=useState<boolean>(),[showConverted,setShowConverted]=useState(false);
  const [rates,setRates]=useState<ValuationRate[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [base,setBase]=useState(workspace.currency==='EUR'?'USD':'EUR'),[quote,setQuote]=useState(workspace.currency),[rate,setRate]=useState('');
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:workspace.timezone}).format(new Date());
  const [effectiveDate,setEffectiveDate]=useState(today);
  useEffect(()=>{
    let live=true;
    try{setShowConverted(localStorage.getItem(`tillgrove:show-converted:${workspace.id}`)==='true');}catch{/* Local preferences are optional. */}
    void Promise.all([window.ledgerApi.exchangeRates.list(workspace.id),window.ledgerApi.exchangeRates.automatic(workspace.id)]).then(([saved,preference])=>{
      if(!live)return;
      if(saved.ok)setRates(saved.data);else setMessage('Saved exchange rates could not be loaded.');
      if(preference.ok)setAutomatic(preference.data);else setMessage('Automatic rate preference could not be loaded.');
    }).catch(()=>{if(live)setMessage('Currency settings could not be loaded.');});
    return ()=>{live=false;};
  },[workspace.id]);
  const manual=useMemo(()=>rates.filter(item=>item.source==='manual').sort((a,b)=>b.effectiveDate.localeCompare(a.effectiveDate)||a.base.localeCompare(b.base)),[rates]);
  const reference=useMemo(()=>{const latest=new Map<string,ValuationRate>();for(const item of rates){if(item.source!=='frankfurter'||item.requestedDate||(item.base!==display&&item.quote!==display))continue;const key=`${item.base}:${item.quote}`,previous=latest.get(key);if(!previous||item.effectiveDate>previous.effectiveDate)latest.set(key,item);}return [...latest.values()].sort((a,b)=>a.quote.localeCompare(b.quote));},[rates,display]);
  const valid=useMemo(()=>{try{const parsed=new Decimal(rate);return parsed.isFinite()&&parsed.gt(0);}catch{return false;}},[rate]);
  const inverse=valid?new Decimal(1).div(rate).toSignificantDigits(8).toString():'';
  const updateDisplay=(value:string)=>{setDisplay(value);try{localStorage.setItem(`tillgrove:display-currency:${workspace.id}`,value);}catch{/* Local preferences are optional. */}window.dispatchEvent(new Event('tillgrove:display-currency-changed'));};
  const updateAutomatic=async(enabled:boolean)=>{const previous=automatic;setAutomatic(enabled);setBusy(true);try{const result=await window.ledgerApi.exchangeRates.setAutomatic(workspace.id,enabled);if(!result.ok){setAutomatic(previous);setMessage('Could not save the automatic rate preference.');return;}setAutomatic(result.data);window.dispatchEvent(new CustomEvent('tillgrove:auto-rates-changed',{detail:{id:workspace.id,enabled:result.data}}));setMessage('Automatic rate preference saved.');}catch{setAutomatic(previous);setMessage('Could not save the automatic rate preference.');}finally{setBusy(false);}};
  const refresh=async()=>{setBusy(true);try{const result=await window.ledgerApi.exchangeRates.refresh(workspace.id,display);if(result.ok){setRates(result.data);setMessage('Reference rates refreshed.');window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id:workspace.id,ok:true}}));}else setMessage('Rates could not be refreshed. Saved rates remain available.');}catch{setMessage('Rates could not be refreshed. Saved rates remain available.');}finally{setBusy(false);}};
  const save=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();
    if(base===quote){setMessage('Choose two different currencies.');return;}
    if(!valid){setMessage('Enter a positive, finite exchange rate.');return;}
    if(manual.some(item=>item.base===quote&&item.quote===base&&item.effectiveDate===effectiveDate)){setMessage('Remove the opposite-direction override for this date before adding this rate.');return;}
    setBusy(true);try{const result=await window.ledgerApi.exchangeRates.setManual(workspace.id,{base,quote,rate,effectiveDate});if(result.ok){setRates(result.data);setMessage('Manual rate saved.');setRate('');window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id:workspace.id,ok:true}}));}else setMessage('Check the rate and effective date.');}catch{setMessage('The manual rate could not be saved.');}finally{setBusy(false);}
  };
  const remove=async(item:ValuationRate)=>{setBusy(true);try{const result=await window.ledgerApi.exchangeRates.removeManual(workspace.id,item);if(result.ok){setRates(result.data);setMessage('Manual override removed.');window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id:workspace.id,ok:true}}));}else setMessage('The override could not be removed.');}catch{setMessage('The override could not be removed.');}finally{setBusy(false);}};
  return <Card className="currency-settings"><h2>Currencies and exchange rates</h2>
    <p className="muted">Workspace base currency: <strong>{workspace.currency}</strong>. Display changes do not alter transactions.</p>
    <Field label="Default display currency"><CurrencyPicker label="Default display currency" value={display} onValueChange={updateDisplay} locale={workspace.locale}/></Field>
    <label className="currency-setting-toggle"><input type="checkbox" checked={Boolean(automatic)&&workspace.kind!=='practice'} disabled={automatic===undefined||busy||workspace.kind==='practice'} onChange={event=>void updateAutomatic(event.target.checked)}/> Automatic exchange rate updates</label>
    <p className="muted">{workspace.kind==='practice'?'Practice uses fictional rates and never contacts the provider.':'When enabled, rates can update on launch, reconnect, hourly and when a report needs historical rates. Saved rates remain available offline.'}</p>
    <label className="currency-setting-toggle"><input type="checkbox" checked={showConverted} onChange={event=>{const value=event.target.checked;setShowConverted(value);try{localStorage.setItem(`tillgrove:show-converted:${workspace.id}`,String(value));}catch{/* Local preferences are optional. */}}}/> Show estimated account balances</label>
    {workspace.kind!=='practice'&&<Button type="button" variant="secondary" disabled={busy} onClick={()=>void refresh()}>Refresh reference rates</Button>}
    {reference.length>0&&<details className="currency-settings-manual"><summary>Saved reference rates ({reference.length})</summary><div className="currency-settings-list">{reference.map(item=><div key={`${item.base}:${item.quote}`}><span>1 {item.base} = {item.rate} {item.quote}<small>Frankfurter · observed {item.effectiveDate}{item.fetchedAt?` · fetched ${new Date(item.fetchedAt).toLocaleString(workspace.locale)}`:''}</small></span></div>)}</div></details>}
    <details className="currency-settings-manual"><summary>Manage manual rates ({manual.length})</summary><p className="muted">Manual overrides take priority from their effective date. Reference rates are estimates and are not official accounting rates.</p>
      <form className="currency-settings-form" onSubmit={event=>void save(event)}><Field label="From currency"><CurrencyPicker label="Manual rate from currency" value={base} onValueChange={setBase} locale={workspace.locale}/></Field><Field label="To currency"><CurrencyPicker label="Manual rate to currency" value={quote} onValueChange={setQuote} locale={workspace.locale}/></Field><Field label={`Units of ${quote} per 1 ${base}`}><Input value={rate} onChange={event=>setRate(event.target.value)} inputMode="decimal" required placeholder="1.00"/></Field><Field label="Effective date"><Input type="date" value={effectiveDate} onChange={event=>setEffectiveDate(event.target.value)} required/></Field>{valid&&base!==quote&&<p className="muted currency-settings-preview">1 {base} = {rate} {quote} · 1 {quote} ≈ {inverse} {base}</p>}<Button disabled={busy}>Save manual rate</Button></form>
      {manual.length>0&&<div className="currency-settings-list">{manual.map(item=><div key={`${item.base}:${item.quote}:${item.effectiveDate}`}><span>1 {item.base} = {item.rate} {item.quote}<small>Manual · effective {item.effectiveDate}</small></span><Button type="button" variant="ghost" disabled={busy} aria-label={`Remove ${item.base} to ${item.quote} rate from ${item.effectiveDate}`} onClick={()=>void remove(item)}>Remove</Button></div>)}</div>}
    </details>
    {message&&<p role="status">{message}</p>}
  </Card>;
}
