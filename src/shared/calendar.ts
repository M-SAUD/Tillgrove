export function calendarDay(timeZone: string, instant = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone, calendar:'gregory', numberingSystem:'latn'}).format(instant);
}

export function calendarRange(preset: string, end: string) {
  const [year, month, day] = end.split('-').map(Number) as [number, number, number];
  const date = (monthOffset: number, dayOfMonth: number) =>
    new Date(Date.UTC(year, month - 1 + monthOffset, dayOfMonth)).toISOString().slice(0, 10);
  switch (preset) {
    case 'last-week': return {from: date(0, day - 13), to: date(0, day - 7)};
    case 'last-month': return {from: date(-1, 1), to: date(0, 0)};
    case 'this-year': return {from: end.slice(0, 4) + '-01-01', to: end};
    case 'last-six-months': return {from: date(-5, 1), to: end};
    default: return {from: date(0, 1), to: end};
  }
}
