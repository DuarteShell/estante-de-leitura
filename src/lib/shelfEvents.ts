import type { Book, BookStatus, BookExitReason, Reading, LibraryData, ShelfEvent, ShelfEventType } from './types';
import type { Period } from './stats';

export const eventLabels: Record<ShelfEventType, string> = {
  legacy: 'Acervo legado',
  added: 'Entrada',
  acquired: 'Entrada',
  purchased: 'Entrada · Compra',
  gift: 'Entrada · Recebido de presente',
  sold: 'Vendido',
  donated: 'Doado',
  removed: 'Outra saída'
};

// Só a saída atual conta. Ao adquirir o livro de novo, ele volta à estante ativa.
export function isArchived(b: Book): b is Book & { exit_reason: BookExitReason } {
  return b.exit_reason === 'vendido' || b.exit_reason === 'doado';
}

export function possession(b: Book) {
  if (b.status === 'desejo') return 'desejo';
  if (isArchived(b)) return b.exit_reason;
  return b.owned ? 'na_estante' : 'sem_posse';
}

export const isOwned = (book: Book) => possession(book) === 'na_estante';

export const canReadNext = (book: Book) =>
  isOwned(book) && (book.status === 'nao_lido' || book.status === 'abandonado');

// Uma saída vinculada tem prioridade. Sem vínculo, vale a última movimentação
// datada, pois uma venda manual pode ser a única indicação da saída.
export function currentShelfEvents(events: ShelfEvent[]) {
  const latest = new Map<string, ShelfEvent>();
  for (const event of events) {
    if (!event.occurred_at && !event.current_exit) continue;
    const previous = latest.get(event.book_id);
    if (previous?.current_exit) continue;
    if (previous && !event.current_exit) {
      const diff = Date.parse(event.occurred_at!) - Date.parse(previous.occurred_at!);
      // Em empate de datas, uma nova entrada permite a recompra no mesmo mês.
      if (diff < 0 || (diff === 0 && isExit(event.event_type))) continue;
    }
    latest.set(event.book_id, event);
  }
  return latest;
}

export function booksWithCurrentExits(books: Book[], events: ShelfEvent[]): Book[] {
  const latest = currentShelfEvents(events);
  return books.map(book => {
    const type = latest.get(book.id)?.event_type;
    const reason = book.exit_reason ?? (type === 'sold' ? 'vendido' : type === 'donated' ? 'doado' : null);
    return reason ? { ...book, exit_reason: reason, owned: false, queued_at: null } : book;
  });
}

export type ShelfFilter = 'todos' | 'favoritos' | 'sem_posse' | BookExitReason | BookStatus;

export function matchesShelfFilter(book: Book, filter: ShelfFilter, ownedOnly: boolean, favorites: Set<string>, hasFinishedReading = false) {
  if (filter === 'vendido' || filter === 'doado') return book.exit_reason === filter;
  if (isArchived(book)) {
    if (ownedOnly) return false;
    if (filter === 'favoritos') return favorites.has(book.id);
    return filter === 'lido' && (book.status === 'lido' || hasFinishedReading);
  }
  if (filter === 'desejo' || filter === 'sem_posse') return possession(book) === filter;
  if (ownedOnly && !isOwned(book)) return false;
  if (filter === 'favoritos') return favorites.has(book.id);
  return filter === 'todos' || book.status === filter;
}

export function normalizePossession(patch: Partial<Book>): Partial<Book> {
  if (patch.exit_reason) return { ...patch, owned: false };
  if (patch.status === 'desejo') return { ...patch, owned: false };
  return patch.owned ? { ...patch, exit_reason: null } : patch;
}

export function newEvent(book: Pick<Book, 'id' | 'title'>, event_type: ShelfEventType, occurred_at: string | null): ShelfEvent {
  return { current_exit: false, id: crypto.randomUUID(), book_id: book.id, book_title: book.title, event_type, occurred_at };
}

export function baseline(books: Book[], events: ShelfEvent[] = []) {
  const known = new Set(events.map(e => e.book_id));
  return books.filter(b => possession(b) === 'na_estante' && !known.has(b.id)).map(b => newEvent(b, 'legacy', null));
}

// Uma movimentação manual não deve substituir a saída associada à posse atual.
export function changePossession(old: Book, next: Book, events: ShelfEvent[], now: string) {
  const wasOwned = possession(old) === 'na_estante';
  const owned = possession(next) === 'na_estante';
  if (owned && !wasOwned) {
    return [...events.map(e => e.current_exit ? { ...e, current_exit: false } : e), newEvent(next, 'acquired', now)];
  }
  if (owned || (!wasOwned && (old.exit_reason ?? null) === (next.exit_reason ?? null))) return events;
  const kind: ShelfEventType = next.exit_reason === 'vendido' ? 'sold' : next.exit_reason === 'doado' ? 'donated' : 'removed';
  if (!wasOwned && events.some(e => e.current_exit)) {
    return events.map(e => e.current_exit ? { ...e, event_type: kind } : e);
  }
  if (!wasOwned && !next.exit_reason) return events;
  return [...events, { ...newEvent(next, kind, now), current_exit: true }];
}

export const isExit = (type: ShelfEventType) => type === 'sold' || type === 'donated' || type === 'removed';

// Backups antigos não identificavam a saída vinculada à posse.
export function markPreviousExits(books: Book[], events: ShelfEvent[]) {
  const outside = new Set(books.filter(b => !b.owned).map(b => b.id));
  const latest = new Map<string, ShelfEvent>();
  for (const e of events) {
    if (!outside.has(e.book_id) || !isExit(e.event_type)) continue;
    const previous = latest.get(e.book_id);
    if (!previous || Date.parse(previous.occurred_at!) < Date.parse(e.occurred_at!)) latest.set(e.book_id, e);
  }
  return events.map(e => ({ ...e, current_exit: e.current_exit ?? latest.get(e.book_id) === e }));
}

export const shelfVersion = 2;

export function migrateShelf(data: LibraryData) {
  if (data.shelf_baseline_version === shelfVersion) return;
  const events = data.shelf_events ?? [];
  // A versão 1 já gerou o acervo inicial. Não recriar eventos apagados.
  const initial = data.shelf_baseline_version === 1 ? [] : baseline(data.books, events);
  data.shelf_events = markPreviousExits(data.books, [...events, ...initial]);
  data.shelf_baseline_version = shelfVersion;
}

export function restoreEvents(books: Book[], existing: ShelfEvent[], incoming: ShelfEvent[]) {
  const valid = new Map(books.map(b => [b.id, b]));
  const ids = new Set(existing.map(e => e.id));
  const legacy = new Set(existing.filter(e => e.event_type === 'legacy').map(e => e.book_id));
  const exits = new Set(existing.filter(e => e.current_exit).map(e => e.book_id));
  const result: ShelfEvent[] = [];
  for (const e of incoming) {
    if (!valid.has(e.book_id) || ids.has(e.id)) continue;
    if (!Object.prototype.hasOwnProperty.call(eventLabels, e.event_type) ||
        (e.event_type === 'legacy' ? e.occurred_at !== null : !e.occurred_at || isNaN(Date.parse(e.occurred_at)))) {
      throw new Error('Movimentação inválida no backup');
    }
    if (e.event_type === 'legacy' && legacy.has(e.book_id)) continue;
    if (e.event_type === 'legacy') legacy.add(e.book_id);
    ids.add(e.id);
    const current_exit = !!e.current_exit && isExit(e.event_type) && !valid.get(e.book_id)?.owned && !exits.has(e.book_id);
    if (current_exit) exits.add(e.book_id);
    result.push({ ...e, current_exit });
  }
  return result;
}

const calendar = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' });
export function eventMonth(date: string | null) {
  if (!date) return '';
  const [month, year] = calendar.format(new Date(date)).split('/');
  return `${year}-${month}`;
}

export function eventTimestamp(month: string, original?: string | null) {
  if (original && eventMonth(original) === month) return original;
  return month + '-01T12:00:00.000Z';
}

export type EntryOrigin = 'gift' | 'purchased' | '';

export function initialEntry(book: Book, origin: EntryOrigin, date?: string) {
  if (possession(book) !== 'na_estante') return null;
  return newEvent(book, origin || 'added', date ? eventTimestamp(date, book.created_at) : book.created_at);
}

type Movement = { date: string; exit: boolean };

// Uma saída sem entrada anterior pressupõe posse. O mês da saída ainda conta.
function heldDuring(history: Movement[], start: string, end: string) {
  let held = !history.length || history[0].exit;
  for (const move of history) {
    if (move.date > end) break;
    if (move.date >= start) return true;
    held = !move.exit;
  }
  return held;
}

export function shelfStats(events: ShelfEvent[], period: Period, today = eventMonth(new Date().toISOString()),
  books: Book[] = [], readings: Reading[] = []) {
  const [yearNow, monthNow] = today.split('-').map(Number);
  const counts: Record<ShelfEventType, number> = { legacy: 0, added: 0, acquired: 0, purchased: 0, gift: 0, sold: 0, donated: 0, removed: 0 };
  const previous = { purchased: 0, gift: 0, sold: 0, donated: 0 };
  const movements = () => ({ entries: [] as string[], exits: [] as string[] });
  const totals = movements();
  const purchases: string[] = [];
  const releases: string[] = [];
  const releaseMonths = new Map<string, number>();
  const sales = { read: [] as string[], unread: [] as string[] };
  // O período filtra as vendas. A classificação usa o estado atual do livro.
  const readIds = new Set(books.filter(b => b.status === 'lido').map(b => b.id));
  for (const r of readings) {
    if (r.status !== 'lido') continue;
    const date = r.finished_at?.slice(0, 7) || String(r.year ?? '');
    if (date <= today) readIds.add(r.book_id);
  }
  const makeBucket = () => ({ ...movements(), purchased: 0, released: 0, read: new Set<string>(), circulating: new Set<string>() });
  const buckets = new Map<number, ReturnType<typeof makeBucket>>();
  function bucket(year: number, month: number) {
    const key = period === 'all' ? year : month;
    if (!buckets.has(key)) buckets.set(key, makeBucket());
    return buckets.get(key)!;
  }
  if (typeof period === 'number') {
    for (let m = 1; m <= 12; m++) bucket(period, m);
  }
  const owned = new Map(books.filter(b => possession(b) === 'na_estante').map(b => [b.id, b]));
  const shelfIds = new Set(owned.keys());
  const histories = new Map<string, Movement[]>();
  function record(id: string, date: string, exit: boolean) {
    const history = histories.get(id) ?? [];
    history.push({ date, exit });
    histories.set(id, history);
  }
  const latest = new Map<string, ShelfEvent>();
  const entered = new Set<string>();
  const read = new Set<string>();
  const exited = new Set<string>();
  const circulating = new Set<string>();
  const comparisonMonth = period === yearNow ? monthNow : 12;
  let hasPrevious = false;
  for (const e of events) {
    if (e.event_type === 'legacy') {
      shelfIds.add(e.book_id);
      record(e.book_id, '', false);
      if (period === 'all' || period === 'legado') counts.legacy++;
      continue;
    }
    if (!e.occurred_at || period === 'legado') continue;
    const date = eventMonth(e.occurred_at);
    const [year, month] = date.split('-').map(Number);
    if (year > yearNow || (year === yearNow && month > monthNow)) continue;
    shelfIds.add(e.book_id);
    record(e.book_id, date, isExit(e.event_type));
    if (typeof period === 'number' && year === period - 1 && month <= comparisonMonth) {
      hasPrevious = true;
      const type = e.event_type;
      if (type === 'purchased' || type === 'gift' || type === 'sold' || type === 'donated') previous[type]++;
    }
    if (!isExit(e.event_type)) {
      const last = latest.get(e.book_id);
      if (!last || Date.parse(last.occurred_at!) < Date.parse(e.occurred_at)) latest.set(e.book_id, e);
    }
    if (period !== 'all' && year !== period) continue;
    counts[e.event_type]++;
    const point = bucket(year, month);
    if (e.event_type === 'purchased') {
      point.purchased++;
      purchases.push(e.book_id);
    }
    if (e.event_type === 'sold' || e.event_type === 'donated') {
      point.released++;
      releases.push(e.book_id);
      releaseMonths.set(date, (releaseMonths.get(date) ?? 0) + 1);
    }
    if (e.event_type === 'sold') {
      sales[readIds.has(e.book_id) ? 'read' : 'unread'].push(e.book_id);
    }
    if (isExit(e.event_type)) {
      point.exits.push(e.book_id);
      totals.exits.push(e.book_id);
      point.circulating.add(e.book_id);
      exited.add(e.book_id);
      circulating.add(e.book_id);
    } else {
      point.entries.push(e.book_id);
      totals.entries.push(e.book_id);
      entered.add(e.book_id);
    }
  }
  for (const history of histories.values()) {
    history.sort((a, b) => a.date.localeCompare(b.date) || Number(b.exit) - Number(a.exit));
  }
  let withoutMonth = 0;
  for (const r of readings) {
    if (r.status !== 'lido' || !shelfIds.has(r.book_id)) continue;
    const year = r.finished_at ? Number(r.finished_at.slice(0, 4)) : r.year;
    if (year && year > yearNow) continue;
    const month = Number(r.finished_at?.slice(5, 7));
    if (year === yearNow && month > monthNow) continue;
    if (!year || (period !== 'all' && year !== period)) continue;
    const date = r.finished_at?.slice(0, 7);
    if (!heldDuring(histories.get(r.book_id) ?? [], date || year + '-01', date || year + '-12')) continue;
    read.add(r.book_id);
    circulating.add(r.book_id);
    if (!month) withoutMonth++;
    if (month || period === 'all') {
      const point = bucket(year, month);
      point.read.add(r.book_id);
      point.circulating.add(r.book_id);
    }
  }
  const pending = books.filter(b => {
    const entry = latest.get(b.id);
    return entry && entered.has(b.id) && owned.has(b.id) && !readIds.has(b.id) &&
      (period === 'all' || Number(eventMonth(entry.occurred_at).slice(0, 4)) === period);
  });
  const pendingPurchases = pending.filter(b => latest.get(b.id)?.event_type === 'purchased').length;
  const incoming = counts.added + counts.acquired + counts.purchased + counts.gift;
  const outgoing = counts.sold + counts.donated + counts.removed;
  const chartData = [...buckets].sort(([a], [b]) => a - b).slice(-12).map(([key, values]) => {
    const label = period === 'all' ? String(key) : new Date(2020, key - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
    const ids = { entries: values.entries, exits: values.exits, finished: [...values.read] };
    const entries = ids.entries.length;
    const exits = ids.exits.length;
    const finished = values.read.size;
    return { label, ids, entries, exits, finished, purchased: values.purchased, released: values.released, flow: values.circulating.size,
      title: `${label}: ${entries} entradas, ${finished} livros lidos, ${exits} saídas` };
  });
  const net = incoming - outgoing;
  const peak = Math.max(0, ...releaseMonths.values());
  const peakMonths = [...releaseMonths.keys()].filter(date => releaseMonths.get(date) === peak).sort();
  const active = books.filter(isOwned);
  const archived = books.filter(isArchived);
  const hasRead = (b: Book) => readIds.has(b.id);
  const oneYearAgo = (yearNow - 1) + today.slice(4);
  const health = {
    total: active.length + archived.length,
    read: active.filter(hasRead).length,
    released: archived.filter(b => !hasRead(b)).length,
    readAndReleased: archived.filter(hasRead).length,
    waiting: active.filter(b => {
      const entry = latest.get(b.id);
      return entry && b.status === 'nao_lido' && !hasRead(b) && eventMonth(entry.occurred_at) <= oneYearAgo;
    }),
    abandoned: active.filter(b => b.status === 'abandonado' && !hasRead(b))
  };
  return {
    hasOlderYears: period === 'all' && buckets.size > chartData.length, health, sales, purchases, releases, peak, peakMonths,
    ids: { ...totals, finished: [...read] },
    counts, incoming, outgoing, net, balance: counts.legacy + net, chartData, hasHistory: incoming + outgoing > 0,
    finished: read.size, flow: circulating.size, overlap: read.size + exited.size - circulating.size,
    pending, pendingPurchases, withoutMonth, comparisonMonth, previous: hasPrevious ? previous : null
  };
}
