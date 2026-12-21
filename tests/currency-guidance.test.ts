import { expect, it } from 'vitest';
import { shouldShowCurrencyIntro } from '../src/shared/currency-guidance';

it('only introduces the first foreign account when guidance is appropriate',()=>{
  const first={createdCurrency:'EUR',baseCurrency:'USD',hadForeignAccount:false,seen:false,disabled:false} as const;
  expect(shouldShowCurrencyIntro(first)).toBe(true);
  expect(shouldShowCurrencyIntro({...first,createdCurrency:'USD'})).toBe(false);
  expect(shouldShowCurrencyIntro({...first,hadForeignAccount:true})).toBe(false);
  expect(shouldShowCurrencyIntro({...first,seen:true})).toBe(false);
  expect(shouldShowCurrencyIntro({...first,disabled:true})).toBe(false);
  expect(shouldShowCurrencyIntro({...first,experience:'experienced'})).toBe(false);
  expect(shouldShowCurrencyIntro({...first,experience:'beginner'})).toBe(true);
});
