import type { Profile } from './types';

export type Goals = Record<number, number | null>;

// A meta antiga não tinha ano. O primeiro registro corresponde ao lançamento do histórico
// (ou à data da exportação, ao restaurar um backup antigo).
export function goalsByYear(profile: Profile | null, current: number, legacyYear = 2026): Goals {
  const goals: Goals = {};
  const source = profile?.annual_goals ?? { [legacyYear]: profile?.annual_goal ?? null };
  for (const [key, value] of Object.entries(source)) {
    const year = Number(key);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) continue;
    if (value === null || (Number.isInteger(value) && value > 0 && value <= 2147483647)) goals[year] = value;
  }
  // Materializar antes da edição mantém os anos seguintes independentes.
  // Um valor nulo interrompe a repetição da meta.
  const first = Math.min(current, ...Object.keys(goals).map(Number));
  for (let year = first + 1; year <= current; year++) {
    if (!(year in goals)) goals[year] = goals[year - 1];
  }
  if (!(current in goals)) goals[current] = null;
  return goals;
}

export function goalProgress(goal: number, count: number, now: Date) {
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const elapsed = now.getMonth() + now.getDate() / days;
  const left = Math.max(0, goal - count);
  return {
    pct: Math.floor(count * 100 / goal),
    left,
    perMonth: left / Math.max(1, 12 - elapsed),
    projection: Math.round((count / Math.max(1, elapsed)) * 12),
    behind: Math.max(0, Math.floor((goal * elapsed) / 12) - count)
  };
}
