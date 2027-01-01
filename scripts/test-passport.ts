import { newEvent } from '../src/lib/shelfEvents';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LocalBackend } from '../src/lib/backend';
import { evaluatePassport, newStamps } from '../src/lib/passport';
import catalog from '../src/lib/passportCatalog.json';
import type { Book, Reading, Quote, Profile } from '../src/lib/types';

const profile = { annual_goals: { 2026: 12 } } as Profile;
const book = (id: number, options: Partial<Book> = {}) =>
  ({
    id: String(id),
    title: 'Livro ' + id,
    status: 'lido',
    genres: [],
    ...options
  }) as Book;
const read = (id: number, options: Partial<Reading> = {}) =>
  ({
    id: String(id),
    book_id: String(id),
    status: 'lido',
    ...options
  }) as Reading;
const calculate = (books: Book[], readings: Reading[] = [], quotes: Quote[] = []) =>
  evaluatePassport({ books, readings, quotes, profile }).stamps;
const ids = (stamps: ReturnType<typeof calculate>) => stamps.map((s) => s.id);

test('12 coleções, 96 artes e regras alcançáveis', () => {
  assert.equal(catalog.length, 12);
  const genres = [
    'romance',
    'fantasia',
    'suspense',
    'terror',
    'science fiction',
    'ficção histórica',
    'poesia',
    'biografia',
    'contos',
    'drama',
    'clássicos',
    'mangá',
    'novela',
    'teatro',
    'humor'
  ];
  const books = Array.from({ length: 600 }, (_, i) =>
    book(i, {
      owned: true,
      pages: i === 1 ? 50 : 1000,
      author: 'Autor ' + Math.floor(i / 5),
      genres: [genres[i % 15]],
      series: 'Saga ' + Math.floor(i / 10),
      series_index: (i % 10) + 1,
      series_total: i < 10 ? 3 : 10
    })
  );
  const readings = books.map((_, i) =>
    read(i, {
      favorite: true,
      rating: i === 0 ? 1 : 5,
      review: 'Resenha',
      format: (['fisico', 'kindle', 'audiobook'] as const)[i % 3],
      finished_at: '2026-' + String((i % 12) + 1).padStart(2, '0') + '-01',
      started_at: i === 0 ? '2025-12-15' : '2026-02-01'
    })
  );
  readings.push(read(0, { rating: 4, finished_at: '2026-06-12' }), read(0, { finished_at: '2026-12-25' }));
  const quotes = Array.from({ length: 30 }, () => ({ book_id: '0' }) as Quote);
  const shelf_events = books
    .slice(0, 150)
    .map((b, i) => newEvent(b, i < 50 ? 'purchased' : i < 100 ? 'sold' : 'donated', '2024-01-01T12:00:00Z'));
  const all = evaluatePassport({ books, readings, quotes, profile, shelf_events }).stamps;
  assert.equal(
    all.length,
    96,
    'Ausentes ' + Array.from({ length: 96 }, (_, i) => i + 1).filter((id) => !ids(all).includes(id))
  );
  for (const c of catalog) {
    assert.equal(c.stamps.length, 8);
    for (const [id] of c.stamps) {
      assert.ok(ids(all).includes(Number(id)), id);
      assert.ok(existsSync('public/passaporte/' + id + '.webp'));
    }
  }
  assert.deepEqual(newStamps(all, all, books), []);
});

test('legado e ano parcial não inventam datas nem contam duas vezes', () => {
  const books = [book(1)];
  assert.equal(calculate(books).find((s) => s.id === 1)?.date, undefined);
  const stamps = calculate(books, [read(1, { year: 2026, rating: 0, review: ' ' })]);
  assert.equal(stamps.find((s) => s.id === 1)?.date, '2026');
  assert.deepEqual(ids(stamps), [1, 33, 65]);
});

test('audiobook, grafias equivalentes e volumes extras', () => {
  const books = [1, 2, 2.5].map((i) =>
    book(i, {
      series: 'Saga',
      series_index: i,
      series_total: 3,
      pages: 1000,
      genres: ['Sci-Fi', 'Ficção científica', 'História']
    })
  );
  const set = ids(
    calculate(
      books,
      books.map((b) => read(Number(b.id), { format: 'audiobook' }))
    )
  );
  for (const n of [9, 22, 43, 44, 50, 53, 54]) assert.ok(!set.includes(n));
  for (const n of [21, 41, 42, 59]) assert.ok(set.includes(n));
});

test('estações do mesmo ano e releituras com ordem conhecida', () => {
  const books = [book(1)];
  const events = ['2026-01-01', '2026-03-01', '2026-06-01', '2026-09-01'].map((date, i) =>
    read(1, { rating: i, finished_at: date })
  );
  const set = ids(calculate(books, events));
  for (const n of [64, 71, 73, 75]) assert.ok(set.includes(n));
  events[3].finished_at = '2027-09-01';
  assert.ok(!ids(calculate(books, events)).includes(71));
  assert.ok(!ids(calculate(books, [read(1, { rating: 1 }), read(1, { rating: 5 })])).includes(73));
});

test('persistência local, restauração e remoção de livro', async () => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (key: string) => store.get(key), setItem: (key: string, value: string) => store.set(key, value) }
  });
  const backend = new LocalBackend();
  await backend.insertBooks([book(1)]);
  const rows = [{ id: 1, book_id: '1', date: '2024' }, { id: 25 }];
  assert.deepEqual(await backend.saveStamps('local', rows), rows);
  assert.deepEqual(await backend.saveStamps('local', rows), []);
  await backend.saveProfile({ passport_cover: 'Vinho' });
  await backend.deleteBook('1');
  const restored = await backend.loadLibrary('eu');
  assert.deepEqual(restored?.stamps, [{ id: 1, date: '2024' }, { id: 25 }]);
  assert.equal(restored?.profile?.passport_cover, 'Vinho');
});

test('Minha estante conta posse atual, compras explícitas e saídas sem duplicar o cadastro', () => {
  const books = Array.from({ length: 12 }, (_, i) => book(i, { owned: true, status: 'nao_lido' }));
  books[0].status = 'desejo';
  books[1].exit_reason = 'vendido';
  books[2].exit_reason = 'doado';
  const date = '2024-01-01T12:00:00Z';
  const sold = newEvent(books[1], 'sold', date);
  const shelf_events = [sold, sold, newEvent(books[3], 'gift', date), newEvent(books[4], 'added', date)];
  const initial = evaluatePassport({ books, readings: [], quotes: [], profile, shelf_events });
  assert.equal(initial.progress.get(81), '9 de 10');
  assert.equal(initial.progress.get(88), '1 de 5');
  assert.equal(initial.progress.get(86), '1 de 5');
  assert.deepEqual(
    ids(initial.stamps).filter((n) => n > 80),
    [87, 85]
  );
  shelf_events.push(newEvent(books[1], 'purchased', '2025-03-01T12:00:00Z'));
  books[1].exit_reason = null;
  const next = evaluatePassport({ books, readings: [], quotes: [], profile, shelf_events });
  assert.equal(next.progress.get(84), '1 de 25');
  assert.equal(next.progress.get(82), '10 de 500');
  assert.equal(next.stamps.find((s) => s.id === 83)?.date, '2025');
  assert.deepEqual(ids(newStamps(initial.stamps, next.stamps, books)), [83, 81]);
  assert.deepEqual(newStamps([], [{ id: 88 }, { id: 97 }], books), [{ id: 88 }]);
});

test('Acervo tem quatro selos independentes aos 10, 100, 200 e 500 livros', () => {
  const books = Array.from({ length: 500 }, (_, i) => book(i, { owned: true, status: 'nao_lido' }));
  const data = { profile, readings: [], quotes: [] };
  for (const [target, id] of [[10, 81], [100, 93], [200, 89], [500, 82]]) {
    assert.equal(catalog[10].stamps.find(row => Number(row[0]) === id)?.[2], `Ter ${target} livros na estante`);
    for (const n of [target - 1, target]) {
      const result = evaluatePassport({ ...data, books: books.slice(0, n) });
      assert.equal(ids(result.stamps).includes(id), n === target);
    }
  }
});

test('Compras mantêm seus marcos e doações e vendas contam separadamente em 1, 5, 10 e 25', () => {
  const books = Array.from({ length: 50 }, (_, i) => book(i, { owned: true, status: 'nao_lido' }));
  for (const [kind, group] of [['purchased', [83, 90, 84, 94]], ['donated', [85, 86, 91, 95]], ['sold', [87, 88, 92, 96]]] as const) {
    const events = books.map(b => newEvent(b, kind, '2024-01-01T12:00:00Z'));
    const targets = kind === 'purchased' ? [1, 10, 25, 50] : [1, 5, 10, 25];
    for (const [i, target] of targets.entries()) {
      const rule = catalog.flatMap(c => c.stamps).find(row => Number(row[0]) === group[i])![2];
      if (target > 1) assert.ok(rule.includes(String(target)));
      for (const n of [target - 1, target]) {
        const result = evaluatePassport({ profile, readings: [], quotes: [], books, shelf_events: events.slice(0, n) });
        assert.equal(ids(result.stamps).includes(group[i]), n === target);
      }
    }
  }
});

test('o selo 46 exige dez sagas completas e distintas, mesmo com releituras', () => {
  const long = Array.from({ length: 10 }, (_, i) =>
    book(i, { series: 'Longa', series_index: i + 1, series_total: 10 })
  );
  const books = [...long, book(10, { series: 'Curta', series_index: 1, series_total: 2 })];
  const readings = [...books.map((_, i) => read(i)), read(9)];
  const data = { profile, books, readings, quotes: [] };
  const first = evaluatePassport(data);
  assert.equal(first.progress.get(46), '1 de 10');
  assert.ok(!ids(first.stamps).includes(46));
  books.push(book(11, { series: 'Curta', series_index: 2, series_total: 2 }));
  readings.push(read(11));
  const second = evaluatePassport(data);
  assert.equal(second.progress.get(46), '2 de 10');
  assert.equal(second.progress.get(47), '2 de 3');
  assert.equal(second.progress.get(48), '2 de 5');
  for (let id = 12; id < 28; id++) {
    books.push(book(id, { series: 'Dupla ' + Math.floor(id / 2), series_index: id % 2 + 1, series_total: 2 }));
    readings.push(read(id));
    if (id === 26) {
      const before = evaluatePassport(data);
      assert.equal(before.progress.get(46), '9 de 10');
      assert.ok(!ids(before.stamps).includes(46));
      assert.ok([44, 47, 48].every(n => ids(before.stamps).includes(n)));
    }
  }
  const final = evaluatePassport(data);
  assert.equal(final.stamps.find(s => s.id === 46)?.book_id, '27');
  assert.ok(!ids(newStamps([{ id: 46 }], final.stamps, books)).includes(46));
});
