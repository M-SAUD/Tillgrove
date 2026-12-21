import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Info } from 'lucide-react';
import { Button } from '../ui';

const help={
  'net worth':{title:'What is net worth?',text:'The value of included assets minus included liabilities. For example, 10,000 in assets less 3,000 owed gives 7,000. Foreign balances use estimated rates when available.'},
  'exchange rates':{title:'How are rates used?',text:'A rate estimates one currency in another. For example, at 1 EUR = 1.2 USD, 10 EUR is approximately 12 USD. Rates do not change your recorded transactions.'},
} as const;
export function CurrencyHelp({topic}:{topic:keyof typeof help}){
  const [open,setOpen]=useState(false),content=help[topic];
  return <Popover.Root open={open} onOpenChange={setOpen}><Popover.Trigger className="reconcile-help" aria-label={`Help about ${topic}`}><Info size={17} aria-hidden="true"/></Popover.Trigger><Popover.Portal><Popover.Content className="reconcile-explanation" aria-label={content.title} sideOffset={6} collisionPadding={12}><strong>{content.title}</strong><p>{content.text}</p><Button type="button" variant="secondary" onClick={()=>{setOpen(false);window.dispatchEvent(new Event('open-guide'));}}>Open Guide</Button></Popover.Content></Popover.Portal></Popover.Root>;
}
