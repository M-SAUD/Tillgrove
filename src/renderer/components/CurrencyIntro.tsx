import { useState } from 'react';
import { Button, Modal } from './ui';

export function CurrencyIntro({onClose}:{onClose:(disable:boolean,openGuide:boolean)=>void}) {
  const [disable,setDisable]=useState(false);
  return <Modal open onOpenChange={open=>{if(!open)onClose(disable,false);}} title="Your finances across currencies" description="A quick introduction to foreign-currency accounts.">
    <div className="currency-intro"><p>Your account keeps its original currency and balance. Tillgrove can estimate a combined view using exchange rates when they are available.</p><p>Changing the display currency does not change your accounts or transactions. Rates are estimates, and missing rates can make a total unavailable.</p><label className="currency-setting-toggle"><input type="checkbox" checked={disable} onChange={event=>setDisable(event.target.checked)}/> Don’t show this introduction automatically again</label><div className="modal-actions"><Button type="button" variant="secondary" onClick={()=>onClose(disable,true)}>Open Guide</Button><Button type="button" onClick={()=>onClose(disable,false)}>Continue</Button></div></div>
  </Modal>;
}
