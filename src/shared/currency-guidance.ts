/** Decide whether an automatic introduction is appropriate; explicit Guide replay is separate. */
export function shouldShowCurrencyIntro(input:{createdCurrency:string;baseCurrency:string;hadForeignAccount:boolean;seen:boolean;disabled:boolean;experience?:'beginner'|'familiar'|'experienced'}):boolean {
  return input.createdCurrency!==input.baseCurrency&&!input.hadForeignAccount&&!input.seen&&!input.disabled&&input.experience!=='experienced';
}
