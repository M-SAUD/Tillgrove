import { describe, expect, it } from 'vitest';
import { formatMoney } from '../src/renderer/components/ui';
import { formatEstimatedMoney } from '../src/shared/money-format';

describe('workspace money formatting', () => {
  it('uses the workspace locale and falls back safely for invalid historical locales', () => {
    expect(formatMoney('1234.5', 'EUR', 'de-DE')).toBe(new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 8 }).format(1234.5));
    expect(formatMoney('1234.5', 'EUR', 'invalid_locale')).toBe(formatMoney('1234.5', 'EUR', 'en-LK'));
  });
  it('preserves large native decimal values and formats currency minor units for estimates',()=>{
    expect(formatMoney('9007199254740993.12345678','USD','en-US')).toBe('$9,007,199,254,740,993.12345678');
    expect(formatMoney('-9007199254740993.00000001','USD','en-US')).toBe('-$9,007,199,254,740,993.00000001');
    expect(formatEstimatedMoney('1234.56','JPY','en-US')).toBe('¥1,235');
    expect(formatEstimatedMoney('12.3456','BHD','en-US')).toBe('BHD 12.346');
    expect(formatEstimatedMoney('-1.005','USD','en-US')).toBe('-$1.01');
  });
});
