import { todayIso } from './util';

export function validReadingDays(input: unknown, today = todayIso()): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && day >= '1900-01-01' && day <= today && todayIso(new Date(day + 'T12:00:00')) === day))];
}

export function habitYear(year: number, days: string[], today: string) {
  const marked = new Set(days);
  let total = 0, streak = 0, best = 0, length = 0;
  const months = Array.from({ length: 12 }, (_, month) => {
    const first = new Date(year, month, 1);
    const size = new Date(year, month + 1, 0).getDate();
    let count = 0;
    length += size;
    const dates = Array.from({ length: size }, (_, i) => {
      const date = todayIso(new Date(year, month, i + 1));
      const read = date <= today && marked.has(date);
      if (read) {
        count++;
        total++;
        best = Math.max(best, ++streak);
      } else streak = 0;
      return { date, read };
    });
    return { name: first.toLocaleDateString('pt-BR', { month: 'long' }), offset: first.getDay(), count, dates };
  });
  return { months, total, length, best };
}
