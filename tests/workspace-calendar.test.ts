import {describe,expect,it} from 'vitest';
import {calendarDay,calendarRange} from '../src/shared/calendar';

describe('workspace reporting calendar',()=>{
  it('advances the local month before midnight UTC in Colombo',()=>{
    const day=calendarDay('Asia/Colombo',new Date('2026-12-31T18:30:00Z'));
    expect(day).toBe('2027-01-01');
    expect(calendarRange('last-month',day)).toEqual({from:'2026-12-01',to:'2026-12-31'});
  });
  it('uses all of February even when the current day is March 31',()=>{
    expect(calendarRange('last-month','2024-03-31')).toEqual({from:'2024-02-01',to:'2024-02-29'});
  });
});
