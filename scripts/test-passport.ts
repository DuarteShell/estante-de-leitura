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

test('10 coleções, 80 artes e regras alcançáveis', () => {
  assert.equal(catalog.length, 10);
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
  const books = Array.from({ length: 500 }, (_, i) =>
    book(i, {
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
  const all = calculate(books, readings, quotes);
  assert.equal(
    all.length,
    80,
    'Ausentes ' + Array.from({ length: 80 }, (_, i) => i + 1).filter((id) => !ids(all).includes(id))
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
