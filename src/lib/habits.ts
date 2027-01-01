import { todayIso } from './util';

export const FIRST_HABIT_YEAR = 2027;
const firstDay = `${FIRST_HABIT_YEAR}-01-01`;

export function validReadingDays(input: unknown, today = todayIso()): string[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && day >= firstDay && day <= today && todayIso(new Date(day + 'T12:00:00')) === day))];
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
      const read = date >= firstDay && date <= today && marked.has(date);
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

// Guarda apenas dias ainda não enviados, separados por conta.
const pendingKey = (owner: string) => 'estante:reading-days:' + owner;

export function pendingDays(owner: string) {
  const raw = localStorage.getItem(pendingKey(owner));
  return raw ? validReadingDays(JSON.parse(raw), '9999-12-31') : [];
}

export function updatePendingDays(owner: string, days: string[], read: boolean) {
  const pending = new Set(pendingDays(owner));
  for (const day of days) {
    if (day < firstDay) continue;
    if (read) pending.add(day);
    else pending.delete(day);
  }
  if (pending.size) localStorage.setItem(pendingKey(owner), JSON.stringify([...pending]));
  else localStorage.removeItem(pendingKey(owner));
}

export async function loadReadingDays(
  owner: string,
  fetchDays: () => Promise<{ id: string }[]>,
  upload: (days: string[]) => Promise<void>
) {
  try {
    const rows = await fetchDays();
    const saved = new Set(rows.map(row => row.id).filter(day => day >= firstDay));
    const pending = pendingDays(owner);
    if (pending.length) {
      const missing = pending.filter(day => !saved.has(day));
      if (missing.length) await upload(missing);
      updatePendingDays(owner, pending, false);
      for (const day of missing) saved.add(day);
    }
    return { reading_days: [...saved] };
  } catch (error) {
    // Uma falha de rede ou permissão não significa que o calendário esteja vazio.
    if ((error as { code?: string } | null)?.code === 'PGRST205') {
      return { reading_days: pendingDays(owner), habitsLocal: true };
    }
    throw error;
  }
}
