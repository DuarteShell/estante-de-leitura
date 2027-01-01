import { booksWithCurrentExits, eventMonth, isOwned } from './shelfEvents';
import catalog from './passportCatalog.json';
import { genreKey } from './genres';
import { goalsByYear } from './goals';
import type { Book, LibraryData, Reading, Stamp } from './types';
import { norm, seriesKey } from './util';
const stampCount = catalog.reduce((n, c) => n + c.stamps.length, 0);

export const coverColors = {
  'Verde-musgo': '#4f6b47',
  Vinho: '#803d4c',
  'Azul-petróleo': '#245760',
  Marrom: '#714933'
};
export function validCover(value?: string): value is keyof typeof coverColors {
  return !!value && Object.prototype.hasOwnProperty.call(coverColors, value);
}

// A lista é ordenada do desbloqueio mais recente para o mais antigo.
export function newStamps(saved: Stamp[], candidates: Stamp[], books: Book[]) {
  const seen = new Set(saved.map((s) => s.id));
  const ids = new Set(books.map((b) => b.id));
  const result: Stamp[] = [];
  for (const s of candidates) {
    if (!s || !Number.isInteger(s.id) || s.id < 1 || s.id > stampCount || seen.has(s.id)) continue;
    seen.add(s.id);
    const stamp: Stamp = { id: s.id };
    if (s.date && typeof s.date === 'string' && /^\d{4}(-\d\d-\d\d)?$/.test(s.date)) stamp.date = s.date;
    if (s.book_id && ids.has(s.book_id)) stamp.book_id = s.book_id;
    result.push(stamp);
  }
  return result;
}

const themes = [
  /romance|romantasia|comedia romantica/,
  /fantasia|romantasia/,
  /misterio|suspense|policial/,
  /terror/,
  /^ficcao cientifica$/,
  /^ficcao historica$/,
  /^poesia$/,
  /nao ficcao|biografia/
];

type Event = { book: Book; date?: string; reading?: Reading };
export function evaluatePassport(
  data: Pick<LibraryData, 'profile' | 'books' | 'readings' | 'quotes'> & Partial<Pick<LibraryData, 'shelf_events'>>
) {
  const { books, readings, quotes, profile } = data;
  const results = new Map<number, Stamp>();
  const progress = new Map<number, string>();
  function check(id: number, count: number, target = 1, event?: Event) {
    if (results.has(id)) return;
    if (count >= target) results.set(id, { id, date: event?.date, book_id: event?.book.id });
    else if (target > 1) progress.set(id, count + ' de ' + target);
  }
  function milestones(first: number, targets: number[], count: number, event?: Event) {
    targets.forEach((target, i) => check(first + i, count, target, event));
  }

  const byId = new Map(books.map((b) => [b.id, b]));
  const movements = data.shelf_events ?? [];
  const shelf = booksWithCurrentExits(books, movements);
  const owned = shelf.filter(isOwned).length;
  // IDs permanentes, na ordem dos marcos exibidos na coleção.
  check(81, owned, 10);
  check(93, owned, 100);
  check(89, owned, 200);
  check(82, owned, 500);

  // Uma recompra pode gerar outra venda. Contamos eventos distintos, não títulos.
  const currentMonth = eventMonth(new Date().toISOString());
  const seen = new Set<string>();
  for (const [kind, stampIds] of [
    ['purchased', [83, 90, 84, 94]],
    ['donated', [85, 86, 91, 95]],
    ['sold', [87, 88, 92, 96]]
  ] as const) {
    const matching: Event[] = [];
    const linked = new Set<string>();
    for (const movement of movements) {
      const book = byId.get(movement.book_id);
      if (!book || movement.event_type !== kind || seen.has(movement.id)) continue;
      seen.add(movement.id);
      linked.add(book.id);
      const month = eventMonth(movement.occurred_at);
      if (month > currentMonth) continue;
      // O histórico só garante mês e ano. Evitar carimbar um dia fictício.
      matching.push({ book, date: month || undefined });
    }
    if (kind !== 'purchased') {
      const reason = kind === 'sold' ? 'vendido' : 'doado';
      for (const book of shelf) {
        if (book.exit_reason === reason && !linked.has(book.id)) matching.push({ book });
      }
    }
    matching.sort((a, b) => (a.date || 'z').localeCompare(b.date || 'z'));
    const targets = kind === 'purchased' ? [1, 10, 25, 50] : [1, 5, 10, 25];
    for (const [offset, threshold] of targets.entries()) {
      const event = matching[threshold - 1];
      check(stampIds[offset], matching.length, threshold, event && { ...event, date: event.date?.slice(0, 4) });
    }
  }

  const recorded = new Set(readings.map((r) => r.book_id));
  const events: Event[] = [];
  const volumes = new Map<string, number>();
  for (const book of books) {
    if (book.status === 'lido' && !recorded.has(book.id)) events.push({ book });
    const key = seriesKey(book);
    if (key && book.series_total) volumes.set(key, Math.max(volumes.get(key) ?? 0, book.series_total));
  }
  for (const r of readings) {
    const book = byId.get(r.book_id);
    if (book && r.status === 'lido')
      events.push({ book, reading: r, date: r.finished_at || (r.year ? String(r.year) : undefined) });
  }
  events.sort((a, b) => (a.date || 'z').localeCompare(b.date || 'z'));
  const genres = new Set<string>(),
    authors = new Map<string, Set<string>>();
  const series = new Map<string, Set<number>>(),
    complete = new Set<string>();
  const formats = new Map<string, number>(),
    days = new Set<string>();
  const history = new Map<string, Event[]>();
  const years = new Map<string, Event[]>();
  const favorites = new Set<string>();
  let pages = 0,
    favoriteCount = 0,
    ratings = 0,
    reviews = 0;
  for (const [i, event] of events.entries()) {
    const { book, date, reading: r } = event;
    milestones(1, [1, 5, 10, 25, 50, 100, 250, 500], i + 1, event);
    for (const label of book.genres) {
      const genre = genreKey(label);
      if (!genre || genres.has(genre)) continue;
      genres.add(genre);
      themes.forEach((pattern, j) => {
        if (pattern.test(genre)) check(17 + j, 1, 1, event);
      });
    }
    const author = norm(book.author);
    if (author) {
      const titles = authors.get(author) ?? new Set<string>();
      titles.add(norm(book.title));
      authors.set(author, titles);
      if (titles.size >= 5) check(76, 1, 1, event);
    }
    milestones(9, [3, 5, 10, 15], genres.size, event);
    milestones(13, [5, 15, 30, 50], authors.size, event);

    // A conclusão não informa quando a pessoa registrou a nota, o favorito ou a resenha.
    if (r?.favorite) {
      favorites.add(book.id);
      milestones(29, [1, 5, 15], ++favoriteCount);
    }
    if (r?.rating != null) {
      milestones(33, [1, 10, 30], ++ratings);
      if (r.rating === 5) check(36, 1, 1, { book });
    }
    if (r?.review?.trim()) milestones(37, [1, 5, 15, 30], ++reviews);

    const key = seriesKey(book);
    const index = book.series_index;
    if (key && index && index > 0 && Number.isInteger(index)) {
      const seen = series.get(key) ?? new Set<number>();
      seen.add(index);
      series.set(key, seen);
      if (index === 1) check(41, 1, 1, event);
      if (seen.size >= 2) check(42, 1, 1, event);
      if (seen.size >= 5) check(45, 1, 1, event);
      const total = volumes.get(key);
      if (
        total &&
        total >= 2 &&
        seen.size >= total &&
        !complete.has(key) &&
        Array.from({ length: total }, (_, j) => j + 1).every((n) => seen.has(n))
      ) {
        complete.add(key);
        if (total === 3) check(43, 1, 1, event);
        milestones(47, [3, 5], complete.size, event);
        check(46, complete.size, 10, event);
        check(44, 1, 1, event);
      }
    }
    if (r?.format !== 'audiobook') {
      if (book.pages && book.pages <= 100) check(49, 1, 1, event);
      [300, 500, 800, 1000].forEach((n, j) => {
        if ((book.pages ?? 0) >= n) check(50 + j, 1, 1, event);
      });
      pages += r?.pages_read ?? book.pages ?? 0;
      milestones(54, [1000, 10000, 50000], pages, event);
    }
    const format = r?.format;
    if (format && format !== 'outro') {
      const offset = ['fisico', 'kindle', 'audiobook'].indexOf(format);
      const count = (formats.get(format) ?? 0) + 1;
      formats.set(format, count);
      check(57 + offset, count, 1, event);
      check(61 + offset, count, 10, event);
      check(60, formats.size, 3, event);
    }
    const previous = history.get(book.id) ?? [];
    const last = previous[previous.length - 1];
    if (last) {
      check(64, 1, 1, event);
      if (
        r?.rating != null &&
        last.reading?.rating != null &&
        r.rating > last.reading.rating &&
        date &&
        last.date &&
        (last.date.slice(0, 4) < date.slice(0, 4) ||
          (date.length === 10 && last.date.length === 10 && last.date < date))
      )
        check(73, 1, 1, event);
    }
    previous.push(event);
    history.set(book.id, previous);
    if (previous.length >= 3) check(75, 1, 1, event);
    if (!date) continue;
    const year = date.slice(0, 4);
    const annual = years.get(year) ?? [];
    annual.push(event);
    years.set(year, annual);
    if (!r?.finished_at) continue;
    if (r.started_at === date) check(74, 1, 1, event);
    if (r.started_at?.startsWith(Number(year) - 1 + '-12-') && date.slice(5, 7) === '01') check(77, 1, 1, event);
    if (days.has(date)) check(78, 1, 1, event);
    days.add(date);
    if (date.endsWith('-06-12')) check(79, 1, 1, event);
    if (date.endsWith('-12-25')) check(80, 1, 1, event);
  }
  milestones(25, [1, 5, 15, 30], quotes.length);
  const match = quotes.find((q) => favorites.has(q.book_id));
  if (match) {
    const book = byId.get(match.book_id);
    check(32, 1, 1, book ? { book } : undefined);
  }
  const goals = goalsByYear(profile, new Date().getFullYear());
  if (Object.values(goals).some(Boolean)) check(65, 1);
  for (const [year, annual] of years) {
    const goal = goals[Number(year)];
    const months = new Set<number>(),
      seasons = new Set<number>();
    annual.forEach((event, i) => {
      if (goal) {
        [0.25, 0.5, 0.75, 1].forEach((part, j) => check(66 + j, i + 1, Math.ceil(part * goal), event));
        check(70, i + 1, goal + 5, event);
      }
      if (!event.reading?.finished_at) return;
      const month = Number(event.date!.slice(5, 7));
      months.add(month);
      seasons.add(Math.floor((month % 12) / 3));
      check(71, seasons.size, 4, event);
      check(72, months.size, 12, event);
    });
  }
  // Progresso das metas ainda não alcançadas, inclusive antes da primeira saga completa.
  const bestSeries = [...series.values()].reduce((best, s) => Math.max(best, s.size), 0);
  const bestAuthor = [...authors.values()].reduce((best, s) => Math.max(best, s.size), 0);
  const bestReads = [...history.values()].reduce((best, s) => Math.max(best, s.length), 0);
  for (const [id, count, target] of [
    [42, bestSeries, 2],
    [45, bestSeries, 5],
    [47, complete.size, 3],
    [48, complete.size, 5],
    [46, complete.size, 10],
    [64, bestReads, 2],
    [75, bestReads, 3],
    [76, bestAuthor, 5]
  ]) {
    if (!results.has(id)) progress.set(id, count + ' de ' + target);
  }
  const stamps = [...results.values()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.id - b.id);
  return { stamps, progress };
}
