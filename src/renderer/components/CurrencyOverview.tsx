import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Decimal from 'decimal.js';
import { formatEstimatedMoney } from '../../shared/money-format';
import { currentValuationRates, resolveValuationRate, valueAccounts, type ValuationRate } from '../../shared/currency-valuation';
import type { FinancialAccount, Workspace } from '../../shared/types';
import { Button, Card, Field, Input, Money, Select } from './ui';
import { CurrencyPicker } from './ui/CurrencyPicker';
import { CurrencyHelp } from './ui/CurrencyHelp';

const HOUR = 60 * 60 * 1000;
const PreciseDecimal = Decimal.clone({precision:40,rounding:Decimal.ROUND_HALF_UP});

export function selectedCurrency(workspace: Workspace) {
  try { const stored=localStorage.getItem(`tillgrove:display-currency:${workspace.id}`); return stored && /^[A-Z]{3}$/.test(stored) ? stored : workspace.currency; }
  catch { return workspace.currency; }
}

/** Runs while the unlocked workspace is open, including outside the Accounts page. */
export function ExchangeRateScheduler({workspace, accounts}: {workspace:Workspace; accounts:FinancialAccount[]}) {
  const [display,setDisplay] = useState(()=>selectedCurrency(workspace));
  const [automatic,setAutomatic]=useState<boolean>();
  const needsRates=accounts.some((account)=>account.workspaceId===workspace.id && !account.isArchived && !account.excludeFromTotal && account.currency!==display);
  useEffect(()=>{
    const changed=()=>setDisplay(selectedCurrency(workspace));
    window.addEventListener('tillgrove:display-currency-changed',changed);
    return ()=>window.removeEventListener('tillgrove:display-currency-changed',changed);
  },[workspace]);
  useEffect(()=>{
    let live=true,changedSinceLoad=false;
    void window.ledgerApi.exchangeRates.automatic(workspace.id).then(result=>{if(live&&!changedSinceLoad)setAutomatic(result.ok&&result.data);}).catch(()=>{if(live&&!changedSinceLoad)setAutomatic(false);});
    const changed=(event:Event)=>{const detail=(event as CustomEvent<{id:string;enabled:boolean}>).detail;if(detail.id===workspace.id){changedSinceLoad=true;setAutomatic(detail.enabled);}};
    window.addEventListener('tillgrove:auto-rates-changed',changed);
    return ()=>{live=false;window.removeEventListener('tillgrove:auto-rates-changed',changed);};
  },[workspace.id]);
  useEffect(()=>{
    if (workspace.kind==='practice' || !needsRates || !automatic) return;
    let live=true, pending=false;
    const refresh=async()=>{
      if (pending || !navigator.onLine) return;
      pending=true;
      try {
        const result=await window.ledgerApi.exchangeRates.refresh(workspace.id,display,true);
        if (live) window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id:workspace.id,ok:result.ok}}));
      } catch { if (live) window.dispatchEvent(new CustomEvent('tillgrove:rates-changed',{detail:{id:workspace.id,ok:false}})); }
      finally { pending=false; }
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),HOUR);
    const online=()=>void refresh();window.addEventListener('online',online);
    return ()=>{live=false;window.clearInterval(timer);window.removeEventListener('online',online)};
  },[workspace.id,workspace.kind,display,needsRates,automatic]);
  return null;
}

export function currencyAmount(value: string, currency: string, locale: string) {
  return formatEstimatedMoney(value,currency,locale);
}

export function CurrencyOverview({workspace, accounts, onValuationChange}: {workspace: Workspace; accounts: FinancialAccount[]; onValuationChange?: (value:{workspaceId:string;display:string;rates:ValuationRate[]})=>void}) {
  const preferenceKey = `tillgrove:display-currency:${workspace.id}`;
  const [display, setDisplay] = useState(() => selectedCurrency(workspace));
  const [rates, setRates] = useState<ValuationRate[]>([]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now);
  const rateDetails=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{onValuationChange?.({workspaceId:workspace.id,display,rates});},[workspace.id,display,rates,onValuationChange]);
  const included = accounts.filter((account) => !account.isArchived && !account.excludeFromTotal);
  const foreign = [...new Set(included.map((account) => account.currency).filter((currency) => currency !== display))];
  const asOf = new Intl.DateTimeFormat('sv-SE', {timeZone:workspace.timezone}).format(new Date());
  const valuation = useMemo(() => valueAccounts(accounts, display, rates, asOf), [accounts, display, rates, asOf]);
  const selectedRates = foreign.map((currency) => ({currency, resolved:resolveValuationRate(currency, display, currentValuationRates(rates,asOf), asOf)}));
  const stale = selectedRates.some(({resolved}) => resolved?.legs.some(rate=>rate.source === 'frankfurter' && (!rate.fetchedAt || now - Date.parse(rate.fetchedAt) >= 24 * HOUR || Date.parse(`${asOf}T00:00:00Z`)-Date.parse(`${rate.effectiveDate}T00:00:00Z`)>7*24*HOUR)));
  const preference = (value: string) => { setDisplay(value); try { localStorage.setItem(preferenceKey, value); } catch { /* A device may block local preferences. */ } window.dispatchEvent(new Event('tillgrove:display-currency-changed')); };
  const refresh = useCallback(async () => {
    if (workspace.kind === 'practice') return;
    try {
      const result = await window.ledgerApi.exchangeRates.refresh(workspace.id, display);
      if (result.ok) { setRates(result.data); setMessage(''); }
      else setMessage('Rates could not be refreshed. Saved rates remain available.');
    } catch { setMessage('Rates could not be refreshed. Saved rates remain available.'); }
  }, [workspace.id, workspace.kind, display]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void window.ledgerApi.exchangeRates.list(workspace.id).then((result) => {
      if (cancelled) return;
      if (result.ok) setRates(result.data); else setMessage(result.error.message);
      setLoading(false);
    }).catch(() => { if (!cancelled) { setMessage('Saved exchange rates could not be loaded.'); setLoading(false); } });
    return () => { cancelled = true; };
  }, [workspace.id]);
  useEffect(() => {
    let live=true;
    const changed=(event:Event)=>{
      const detail=(event as CustomEvent<{id:string;ok:boolean}>).detail;
      if(detail.id!==workspace.id)return;
      if(!detail.ok){setMessage('Rates could not be refreshed. Saved rates remain available.');return;}
      void window.ledgerApi.exchangeRates.list(workspace.id).then((result)=>{if(live && result.ok){setRates(result.data);setMessage('');}}).catch(()=>{});
    };
    window.addEventListener('tillgrove:rates-changed',changed);
    return ()=>{live=false;window.removeEventListener('tillgrove:rates-changed',changed)};
  },[workspace.id]);
  const saveRate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const base = String(form.get('base') ?? ''), rate = String(form.get('rate') ?? ''), effectiveDate = String(form.get('date') ?? '');
    setSaving(true);
    try {
      const result = await window.ledgerApi.exchangeRates.setManual(workspace.id, {base, quote:display, rate, effectiveDate});
      if (result.ok) { setRates(result.data); setMessage('Manual rate saved.'); }
      else setMessage('Enter a positive rate and a valid effective date.');
    } catch { setMessage('The rate could not be saved.'); }
    finally { setSaving(false); }
  };
  const remove = async (rate: ValuationRate) => {
    try {
      const result = await window.ledgerApi.exchangeRates.removeManual(workspace.id, rate);
      if (result.ok) { setRates(result.data); setMessage('Manual rate removed.'); }
      else setMessage('The rate could not be removed.');
    } catch { setMessage('The rate could not be removed.'); }
  };
  return <Card className="currency-overview">
    <div className="currency-overview-heading"><div><h2>Estimated net worth <CurrencyHelp topic="net worth"/></h2><p>Included assets minus liabilities, using reference rates.</p></div><Field label="Display currency"><CurrencyPicker label="Display currency" value={display} onValueChange={preference} locale={workspace.locale}/></Field></div>
    {loading ? <p role="status">Loading rates...</p> : !included.length ? <p>No accounts are included in this overview.</p> : valuation.complete ? <><strong className="currency-total">{foreign.length ? '≈ ' : ''}{currencyAmount(valuation.netWorth, display, workspace.locale)}</strong><div className="currency-overview-values"><span>Assets <strong>{currencyAmount(valuation.assets, display, workspace.locale)}</strong></span><span>Liabilities <strong>{currencyAmount(valuation.liabilities, display, workspace.locale)}</strong></span></div><p>{included.length} included {included.length === 1 ? 'account' : 'accounts'} · {new Set(included.map((account)=>account.currency)).size} {new Set(included.map((account)=>account.currency)).size === 1 ? 'currency' : 'currencies'}</p></> : <div className="currency-missing"><p role="status">A complete total is unavailable. Add rates for: {valuation.missingCurrencies.join(', ')}.</p><p>Unconverted included balances:</p><ul>{valuation.missingCurrencies.map(currency=>{const balances=included.filter(account=>account.currency===currency).reduce((sum,account)=>{if(account.type==='credit_card'||account.type==='payable')sum.liabilities=sum.liabilities.plus(account.balance);else sum.assets=sum.assets.plus(account.balance);return sum;},{assets:new PreciseDecimal(0),liabilities:new PreciseDecimal(0)});return <li key={currency}>{currency}: Assets <Money value={balances.assets.toString()} currency={currency}/> · Liabilities <Money value={balances.liabilities.toString()} currency={currency}/></li>;})}</ul><Button type="button" variant="secondary" onClick={()=>{if(rateDetails.current){rateDetails.current.open=true;rateDetails.current.scrollIntoView({block:'nearest'});rateDetails.current.querySelector('summary')?.focus();}}}>Manage exchange rates</Button></div>}
    {stale && <p role="status">Some saved rates are old or have not been refreshed for at least 24 hours. Check their effective dates.</p>}
    {foreign.length > 0 && <details ref={rateDetails} className="currency-rates"><summary>Exchange rates and manual overrides</summary><p>{workspace.kind === 'practice' ? 'Practice rates are fictional and stay in this workspace.' : 'Reference rates from Frankfurter are estimates; they do not change transactions.'} <CurrencyHelp topic="exchange rates"/></p>
      {selectedRates.map(({currency,resolved})=><div className="currency-rate-row" key={currency}><span>{currency} → {display}{resolved && resolved.legs.length>1?' (via two rates)':''}</span><span>{resolved ? resolved.legs.map(rate=>`1 ${rate.base} = ${rate.rate} ${rate.quote} · ${rate.source === 'manual' ? 'Manual' : 'Frankfurter'} · ${rate.effectiveDate}`).join(' / ') : 'Rate unavailable'}</span>{resolved?.legs.filter(rate=>rate.source==='manual').map(rate=><Button key={`${rate.base}:${rate.quote}:${rate.effectiveDate}`} type="button" variant="ghost" onClick={()=>void remove(rate)}>Remove override</Button>)}</div>)}
      {workspace.kind !== 'practice' && <Button type="button" variant="secondary" onClick={()=>void refresh().catch(()=>setMessage('Rates could not be refreshed.'))}>Refresh rates</Button>}
      <form key={display} onSubmit={(event)=>void saveRate(event)} className="currency-manual-form"><Field label="From currency"><Select name="base" aria-label="From currency" required>{foreign.map((currency)=><option key={currency} value={currency}>{currency}</option>)}</Select></Field><Field label={`Units of ${display} per 1 from currency`}><Input name="rate" inputMode="decimal" required placeholder="1.00" /></Field><Field label="Effective date"><Input type="date" name="date" defaultValue={asOf} required /></Field><Button disabled={saving}>Save manual rate</Button></form>
    </details>}
    {message && <p role="status">{message}</p>}
  </Card>;
}
