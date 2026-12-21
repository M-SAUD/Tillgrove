import { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown } from 'lucide-react';
import { currencyCodes, currencyName } from '../../../shared/currency-catalog';

/** Offline searchable currency picker, with native form submission support. */
export function CurrencyPicker({name,defaultValue='USD',value,onValueChange,label='Currency',locale='en',codes=currencyCodes,allLabel}:{name?:string;defaultValue?:string;value?:string;onValueChange?:(value:string)=>void;label?:string;locale?:string;codes?:string[];allLabel?:string}) {
  const [local,setLocal]=useState(defaultValue),[open,setOpen]=useState(false),[query,setQuery]=useState(''),[active,setActive]=useState(0);
  const selected=value??local, id=useId(), input=useRef<HTMLInputElement>(null);
  const options=useMemo(()=>{const entries=[...new Set([...codes,selected])].filter(code=>Boolean(code)&&code!=='all').sort().map(code=>({code,name:currencyName(code,locale)}));return allLabel?[{code:'all',name:allLabel},...entries]:entries;},[codes,selected,locale,allLabel]);
  const matches=useMemo(()=>{const term=query.trim().toLocaleLowerCase();return options.filter(item=>`${item.code} ${item.name}`.toLocaleLowerCase().includes(term));},[options,query]);
  const index=Math.min(active,Math.max(matches.length-1,0));
  const choose=(code:string)=>{setLocal(code);onValueChange?.(code);setOpen(false);};
  useEffect(()=>{if(open&&matches[index])document.getElementById(`${id}-option-${matches[index].code}`)?.scrollIntoView({block:'nearest'});},[open,index,matches,id]);
  return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next){setQuery('');setActive(0);}}}>
    {name&&<input type="hidden" name={name} value={selected}/>}
    <Popover.Trigger asChild><button type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={`${id}-list`} className="input tg-select currency-picker-trigger"><span>{selected==='all'&&allLabel?allLabel:selected}</span><ChevronDown size={16}/></button></Popover.Trigger>
    <Popover.Portal><Popover.Content className="currency-picker-popover" align="start" sideOffset={5} collisionPadding={10} onOpenAutoFocus={event=>{event.preventDefault();input.current?.focus();}}>
      <input ref={input} className="input currency-picker-search" type="search" role="combobox" aria-label={`Search ${label.toLowerCase()}`} aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={matches[index]?`${id}-option-${matches[index].code}`:undefined} placeholder="Search code or name" value={query} onChange={event=>{setQuery(event.target.value);setActive(0);}} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();setActive(current=>Math.min(current+1,Math.max(0,matches.length-1)));}else if(event.key==='ArrowUp'){event.preventDefault();setActive(current=>Math.max(current-1,0));}else if(event.key==='Enter'&&matches[index]){event.preventDefault();choose(matches[index].code);}}}/>
      <div id={`${id}-list`} role="listbox" aria-label={`${label} choices`} className="currency-picker-list">{matches.map((item,i)=><button type="button" role="option" aria-selected={item.code===selected} id={`${id}-option-${item.code}`} className={i===index?'currency-picker-option active':'currency-picker-option'} key={item.code} onMouseMove={()=>setActive(i)} onClick={()=>choose(item.code)}>{item.code!=='all'&&<strong>{item.code}</strong>}<span>{item.name}</span>{item.code===selected&&<Check size={16} aria-hidden="true"/>}</button>)}{!matches.length&&<p className="currency-picker-empty" role="status">No currencies found.</p>}</div>
    </Popover.Content></Popover.Portal>
  </Popover.Root>;
}
