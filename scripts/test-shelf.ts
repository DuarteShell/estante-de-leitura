import { habitYear, loadReadingDays, pendingDays, updatePendingDays, validReadingDays } from '../src/lib/habits';
import { goalsByYear, goalProgress } from '../src/lib/goals';
import { seriesRating } from '../src/lib/util';
import { strict as assert } from 'node:assert';
import { test, beforeEach } from 'node:test';
import { appendQueueDate, queueChanges, readingQueue } from '../src/lib/readingQueue';
import { LocalBackend, LOCAL_USERNAME } from '../src/lib/backend';
import { booksWithCurrentExits, canReadNext, isOwned, matchesShelfFilter, isArchived, baseline, eventTimestamp, initialEntry, eventMonth, markPreviousExits, newEvent, normalizePossession, possession, restoreEvents, shelfStats } from '../src/lib/shelfEvents';
import { availableYears, readerProfile, shelfInsights, yearStats } from '../src/lib/stats';
import type { Book, Reading } from '../src/lib/types';

const book: Book = {
  id: crypto.randomUUID(), title: 'Teste', author: null, isbn: null, cover_url: null, genres: [],
  pages: null, status: 'lido', owned: true, current_page: null, notes: null, created_at: '2022-10-05T12:00:00Z'
};
const backend = new LocalBackend();
const read = async () => (await backend.loadLibrary(LOCAL_USERNAME))!;
let raw: string | null;
beforeEach(() => {
  raw = null;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; } }
  });
});

test('corrigir uma saída preserva a data e as movimentações manuais', async () => {
  await backend.insertBooks([book]);
  await backend.updateBook(book.id, { owned: false });
  const exit = (await read()).shelf_events[1];
  const manual = newEvent(book, 'sold', book.created_at);
  await backend.addShelfEvent(manual);
  for (const reason of ['vendido', null, 'doado'] as const) {
    await backend.updateBook(book.id, { exit_reason: reason });
  }
  assert.deepEqual((await read()).shelf_events.slice(1), [{ ...exit, event_type: 'donated' }, manual]);
  await backend.updateBook(book.id, { owned: true, exit_reason: null });
  await backend.updateBook(book.id, { owned: false, exit_reason: 'vendido' });
  const events = (await read()).shelf_events;
  assert.deepEqual(events.map(e => e.event_type), ['added', 'donated', 'sold', 'acquired', 'sold']);
  assert.equal(events.filter(e => e.current_exit).length, 1);
});

test('desejo adquirido no formulário gera uma entrada', async () => {
  await backend.insertBooks([{ ...book, status: 'desejo', owned: false }]);
  await backend.updateBook(book.id, { status: 'nao_lido', owned: true });
  assert.deepEqual((await read()).shelf_events.map(e => e.event_type), ['acquired']);
});

test('restauração preserva IDs, ignora órfãos e permite dois eventos no mesmo mês', async () => {
  const e = newEvent(book, 'added', book.created_at);
  const other = newEvent(book, 'added', book.created_at);
  const rows = [e, e, other, { ...other, id: 'orphan', book_id: 'missing' }];
  const events = restoreEvents([book], [], rows);
  await backend.restoreBooks([book], events);
  const saved = (await read()).shelf_events;
  assert.deepEqual(saved, [e, other]);
  assert.deepEqual(restoreEvents([book], saved, rows), []);
  assert.equal(baseline([book])[0].occurred_at, null);
});

test('edição, exclusão de evento e exclusão do livro', async () => {
  const [added] = await backend.insertBooks([book]);
  await backend.updateShelfEvent(added.id, { event_type: 'legacy', occurred_at: null });
  assert.equal((await read()).shelf_events[0].event_type, 'legacy');
  await backend.deleteShelfEvent(added.id);
  assert.deepEqual((await read()).shelf_events, []);
  assert.equal((await read()).books[0].owned, true);
  await backend.addShelfEvent(added);
  await backend.deleteBook(book.id);
  assert.deepEqual((await read()).shelf_events, []);
});

test('migração não recria eventos apagados e vincula saídas antigas', async () => {
  raw = JSON.stringify({ books: [book], shelf_baseline_version: 1, shelf_events: [] });
  assert.deepEqual((await read()).shelf_events, []);
  const old = { ...newEvent(book, 'sold', book.created_at), current_exit: undefined };
  assert.equal(markPreviousExits([{ ...book, owned: false }], [old])[0].current_exit, true);
  assert.equal(possession({ ...book, owned: false, status: 'desejo' }), 'desejo');
});

test('virada do ano em São Paulo, variação líquida e legado', () => {
  const date = '2026-01-01T01:00:00Z';
  assert.equal(eventMonth(date), '2025-12');
  const events = [newEvent(book, 'added', date), newEvent(book, 'legacy', null), newEvent(book, 'sold', '2026-01-01T03:00:00Z')];
  assert.equal(shelfStats(events, 2025).chartData[11].entries, 1);
  assert.equal(shelfStats(events, 2025).net, 1);
  assert.equal(shelfStats(events, 2026).net, -1);
  assert.equal(shelfStats(events, 'all').net, 0);
  assert.equal(shelfStats(events, 'all').counts.legacy, 1);
});

test('colocar um livro vendido nos desejos preserva a venda até a recompra', async () => {
  await backend.insertBooks([book]);
  await backend.updateBook(book.id, { owned: false, exit_reason: 'vendido' });
  await backend.updateBook(book.id, normalizePossession({ status: 'desejo' }));
  assert.equal(possession((await read()).books[0]), 'desejo');
  await backend.updateBook(book.id, normalizePossession({ status: 'lido', owned: true }));
  const data = await read();
  assert.equal(data.books[0].exit_reason, null);
  assert.deepEqual(data.shelf_events.map(e => e.event_type), ['added', 'sold', 'acquired']);
});

test('perfil distingue compras das demais entradas e separa os destinos', () => {
  const entries = [newEvent(book, 'purchased', '2025-12-10T12:00:00Z'), newEvent(book, 'added', '2026-01-10T12:00:00Z')];
  const stats = shelfStats([...entries, newEvent(book, 'donated', '2026-03-10T12:00:00Z'),
    newEvent(book, 'sold', '2026-03-12T12:00:00Z'), newEvent(book, 'legacy', null)], 'all', '2026-04');
  assert.equal(stats.counts.purchased, 1);
  assert.equal(stats.incoming, 2);
  assert.equal(stats.outgoing, 2);
  assert.equal(stats.counts.donated, 1);
  assert.equal(stats.net, 0);
  assert.equal(stats.chartData[0].entries, 1);
});

test('perfil ignora movimentações futuras', () => {
  const events = ['01', '03', '04', '07'].map(m => newEvent(book, 'purchased', `2026-${m}-10T12:00:00Z`));
  const stats = shelfStats(events, 2026, '2026-05');
  assert.equal(stats.incoming, 3);
});

test('presente é uma única entrada e convive com os registros antigos', async () => {
  const gift = newEvent(book, 'gift', book.created_at);
  const history = restoreEvents([book], [], [gift, gift]);
  await backend.restoreBooks([book], history);
  const saved = (await read()).shelf_events;
  assert.equal(saved.length, 1);
  const stats = shelfStats([...saved, newEvent(book, 'purchased', book.created_at)], 'all');
  assert.equal(stats.counts.gift, 1);
  assert.equal(stats.incoming, 2);
  assert.equal(stats.chartData[0].entries, 2);
  assert.equal(stats.net, 2);
  await backend.updateShelfEvent(gift.id, {event_type: 'acquired', occurred_at: gift.occurred_at});
  const edited = shelfStats((await read()).shelf_events, 'all');
  assert.equal(edited.incoming, 1);
  assert.equal(edited.counts.gift, 0);
});

test('entrada herda o instante do cadastro e pode ter data própria', () => {
  const added = initialEntry(book, '')!;
  assert.equal(added.occurred_at, book.created_at);
  assert.equal(eventTimestamp(eventMonth(book.created_at), book.created_at), book.created_at);
  const gift = initialEntry(book, 'gift', '2020-02')!;
  assert.equal(gift.event_type, 'gift');
  assert.equal(eventMonth(gift.occurred_at!), '2020-02');
  assert.equal(eventTimestamp('2020-02'), '2020-02-01T12:00:00.000Z');
  assert.equal(initialEntry({ ...book, owned: false }, ''), null);
  assert.equal(initialEntry({ ...book, status: 'desejo' }, ''), null);
});

test('saldo geral parte do legado sem atribuir entradas ao ano atual', () => {
  const initial = baseline([book, { ...book, id: 'segundo' }]);
  const start = shelfStats(initial, 'all', '2026-12');
  assert.equal(start.balance, 2);
  assert.equal(start.chartData.length, 0);
  const events = [...initial, newEvent(book, 'sold', '2026-04-15T12:00:00Z')];
  const year = shelfStats(events, 2026, '2026-12');
  assert.equal(year.counts.legacy, 0);
  assert.equal(year.incoming, 0);
  assert.equal(year.balance, -1);
  const all = shelfStats(events, 'all', '2026-12');
  assert.equal(all.balance, 1);
  assert.equal(all.net, -1);
  assert.equal(all.chartData[0].entries, 0);
});

const finished = (id: string, date: string | null): Reading => ({
  id: crypto.randomUUID(), book_id: id, status: 'lido', finished_at: date, year: date ? null : 2026,
  started_at: null, rating: null, review: null, format: null, pages_read: null, created_at: book.created_at
});

test('releituras e venda do mesmo livro contam uma vez no fluxo', () => {
  const stats = shelfStats([newEvent(book, 'sold', '2026-02-20T12:00:00Z')], 2026, '2026-03', [], [
    finished(book.id, '2026-02-10'), finished(book.id, '2026-02-15'), finished('emprestado', '2026-02-16')
  ]);
  assert.equal(stats.flow, 1);
  assert.equal(stats.finished, 1);
  assert.equal(stats.overlap, 1);
  assert.deepEqual(stats.ids, { entries: [], finished: [book.id], exits: [book.id] });
  assert.deepEqual(stats.chartData[1].ids, stats.ids);
  assert.equal(stats.chartData[1].flow, 1);
  assert.equal(stats.chartData[1].finished, 1);
});

test('identifica compras pendentes, presentes e entradas sem origem', () => {
  const pending = { ...book, status: 'nao_lido' as const };
  const gift = { ...book, id: 'gift' };
  const other = { ...book, id: 'other', owned: false };
  const events = [initialEntry(pending, 'purchased', '2026-02')!, initialEntry(gift, 'gift', '2026-03')!,
    newEvent(other, 'added', '2026-01-10T12:00:00Z'), newEvent(other, 'donated', '2026-02-02T12:00:00Z')];
  const stats = shelfStats(events, 2026, '2026-03', [pending, gift, other], [finished(gift.id, null)]);
  assert.equal(stats.incoming, 3);
  assert.equal(stats.counts.purchased, 1);
  assert.equal(stats.pendingPurchases, 1);
  assert.deepEqual(stats.pending, [pending]);
  assert.equal(stats.flow, 2);
  assert.equal(stats.withoutMonth, 1);
  assert.equal(stats.chartData[2].finished, 0);
});

test('comparação usa o mesmo intervalo do ano anterior', () => {
  const events = ['2025-02', '2025-05', '2026-03'].map(m => initialEntry(book, 'gift', m)!);
  const stats = shelfStats(events, 2026, '2026-04');
  assert.equal(stats.previous?.gift, 1);
  assert.equal(stats.counts.gift, 1);
  assert.equal(stats.flow, 0);
});

test('Verity: venda manual após entrada legada retira o livro lido até a recompra', async () => {
  const verity = { ...book, title: 'Verity', owned: true, exit_reason: null };
  const sale = newEvent(verity, 'sold', '2022-10-01T12:00:00+00:00');
  const events = [sale, newEvent(verity, 'legacy', null)];
  const [sold] = booksWithCurrentExits([verity], events);
  const favorites = new Set<string>();
  assert.equal(matchesShelfFilter(sold, 'todos', true, favorites), false);
  assert.equal(matchesShelfFilter(sold, 'sem_posse', false, favorites), false);
  assert.equal(matchesShelfFilter(sold, 'vendido', false, favorites), true);
  assert.equal(matchesShelfFilter(sold, 'lido', false, favorites), true);
  await backend.restoreBooks([verity], events);
  await backend.updateBook(verity.id, normalizePossession({ owned: true }));
  const data = await read();
  assert.equal(data.shelf_events.at(-1)?.event_type, 'acquired');
  assert.equal(isOwned(booksWithCurrentExits(data.books, data.shelf_events)[0]), true);
});

for (const reason of ['vendido', 'doado'] as const) {
  test(`Recompra encerra a saída de livro ${reason} mesmo se a posse já estava marcada`, async () => {
    const pending: Book = { ...book, status: 'nao_lido' };
    const exit = newEvent(pending, reason === 'vendido' ? 'sold' : 'donated', book.created_at);
    await backend.restoreBooks([pending], [{ ...exit, current_exit: true }]);
    await backend.updateBook(book.id, normalizePossession({ owned: true }));
    const data = await read();
    assert.equal(data.shelf_events[0].current_exit, false);
    assert.equal(canReadNext(booksWithCurrentExits(data.books, data.shelf_events)[0]), true);
  });

  test(`Livro ${reason} sai da fila e da estante mesmo com posse desatualizada`, () => {
    const pending: Book = { ...book, status: 'nao_lido', queued_at: book.created_at };
    const event = newEvent(pending, reason === 'vendido' ? 'sold' : 'donated', book.created_at);
    const favorites = new Set<string>();
    for (const archived of [
      ...booksWithCurrentExits([{ ...pending, exit_reason: reason }], []),
      ...booksWithCurrentExits([pending], [event]),
      ...booksWithCurrentExits([pending], [{ ...event, current_exit: true }])
    ]) {
      assert.equal(isOwned(archived), false);
      assert.equal(archived.queued_at, null);
      assert.equal(canReadNext(archived), false);
      assert.equal(matchesShelfFilter(archived, 'todos', true, favorites), false);
      assert.equal(matchesShelfFilter(archived, 'todos', false, favorites), false);
      assert.equal(matchesShelfFilter(archived, 'favoritos', false, favorites), false);
      assert.equal(matchesShelfFilter(archived, 'sem_posse', false, favorites), false);
      assert.equal(matchesShelfFilter(archived, 'nao_lido', false, favorites), false);
      assert.equal(matchesShelfFilter(archived, 'lido', false, favorites), false);
      assert.equal(matchesShelfFilter(archived, reason, false, favorites), true);
      const marked = new Set([archived.id]);
      assert.equal(matchesShelfFilter(archived, 'lido', false, marked, true), true);
      assert.equal(matchesShelfFilter(archived, 'favoritos', false, marked, true), true);
      assert.equal(matchesShelfFilter(archived, 'favoritos', true, marked, true), false);
      assert.equal(matchesShelfFilter(archived, 'sem_posse', false, marked, true), false);
      const finished: Book = { ...archived, status: 'lido' };
      assert.equal(matchesShelfFilter(finished, 'lido', false, favorites), true);
      assert.equal(matchesShelfFilter(finished, 'lido', true, favorites), false);
    }
    const entry = newEvent(pending, 'acquired', '2026-11-01T12:00:00Z');
    const [acquired] = booksWithCurrentExits([pending], [entry, event]);
    assert.equal(canReadNext(acquired), true);
    assert.equal(matchesShelfFilter(acquired, 'todos', true, favorites), true);
    assert.equal(canReadNext({ ...pending, owned: false }), false);
  });

  test(`Livro ${reason} fica no histórico e sai das recomendações, desejos e sagas`, () => {
    const first = { ...book, series: 'Saga', series_index: 1, series_total: 2 };
    const archived: Book = { ...first, id: '2', series_index: 2, owned: false, exit_reason: reason, status: 'abandonado' };
    const wish: Book = { ...archived, id: '3', series: null, status: 'desejo' };
    const finished: Book = { ...archived, id: '4', series: null, status: 'lido', pages: 300 };
    const catalog = [first, archived, wish, finished];
    const history = [{ book_id: finished.id, status: 'lido', year: 2026, format: 'fisico' } as Reading];
    const insights = shelfInsights(catalog, history);
    assert.deepEqual(insights.suggestions, []);
    assert.deepEqual(insights.wishSuggestions, []);
    assert.equal(insights.openSeries[0].next, null);
    assert.equal(yearStats(2026, catalog, history).pages, 300);
    assert.equal(isArchived(archived), true);
    const acquired = { ...archived, ...normalizePossession({ owned: true }) };
    assert.equal(isArchived(acquired), false);
    assert.equal(shelfInsights([first, acquired], []).openSeries[0].next?.id, acquired.id);
  });
}

test('retrospectiva separa compras e preserva empates entre meses sem incluir remoções', () => {
  const events = (['sold', 'donated', 'removed', 'sold', 'gift', 'purchased', 'sold'] as const)
    .map((type, i) => newEvent({ ...book, id: String(i) }, type,
      eventTimestamp(['2025-04', '2026-04', '2026-04', '2026-03', '2026-03', '2026-03', '2026-05'][i])));
  const stats = shelfStats(events, 'all', '2026-04', [], [
    finished('0', '2024-01-03'), finished('3', null), finished('5', '2026-03-01')
  ]);
  assert.deepEqual(stats.peakMonths, ['2025-04', '2026-03', '2026-04']);
  assert.equal(stats.peak, 1);
  assert.deepEqual(stats.purchases, ['5']);
  assert.equal(stats.chartData.find(p => p.label === '2026')!.released, 2);
  assert.equal(stats.chartData.find(p => p.label === '2026')!.purchased, 1);
  assert.deepEqual(stats.sales, { read: ['0', '3'], unread: [] });
});

test('venda antes da leitura e recompra preservam o histórico de posse', () => {
  const events = [newEvent(book, 'sold', eventTimestamp('2026-03')),
    newEvent(book, 'purchased', eventTimestamp('2026-06'))];
  const afterSale = finished(book.id, '2026-05-01');
  const beforePurchase = finished(book.id, '2026-01-01');
  const stats = shelfStats(events, 2026, '2026-08', [book], [afterSale]);
  assert.equal(stats.finished, 0);
  assert.deepEqual(stats.sales.read, [book.id]);
  const repurchased = shelfStats(events, 2026, '2026-08', [book], [beforePurchase, afterSale, finished(book.id, '2026-07-10')]);
  assert.equal(repurchased.chartData[6].finished, 1);
  assert.equal(repurchased.chartData[4].finished, 0);
  assert.deepEqual(repurchased.sales.read, [book.id]);
  assert.equal(shelfStats(events.slice(1), 2026, '2026-08', [book], [beforePurchase]).finished, 0);
});

test('saúde atual conta cada título uma vez, mesmo quando lido e vendido', () => {
  const abandoned: Book = { ...book, id: 'a', status: 'abandonado' };
  const sold: Book = { ...book, id: 'b', owned: false, exit_reason: 'vendido' };
  const donated: Book = { ...abandoned, id: 'c', owned: false, exit_reason: 'doado' };
  const health = shelfStats([], 2021, '2026-08', [
    book, abandoned, sold, donated, { ...book, id: 'd', status: 'desejo' }, { ...book, id: 'e', owned: false }
  ]).health;
  assert.deepEqual(health, { total: 4, read: 1, released: 1, readAndReleased: 1, waiting: [], abandoned: [abandoned] });
});

test('só sugere não iniciados há pelo menos um ano desde a última entrada conhecida', () => {
  const old: Book = { ...book, status: 'nao_lido' };
  const recent = { ...old, id: 'recent' };
  const legacy = { ...old, id: 'legacy' };
  const events = [initialEntry(old, 'gift', '2025-03')!, initialEntry(recent, 'purchased', '2024-08')!,
    initialEntry(recent, 'purchased', '2025-04')!, newEvent(legacy, 'legacy', null)];
  assert.deepEqual(shelfStats(events, 'all', '2026-03', [old, recent, legacy]).health.waiting, [old]);
});

test('vendas separam lidos e não lidos mesmo sem data ou ano de leitura', () => {
  const books: Book[] = [book, { ...book, id: 'sem-data', status: 'nao_lido' },
    { ...book, id: 'abandonado', status: 'abandonado' }];
  const events = books.map(b => newEvent(b, 'sold', eventTimestamp('2025-04')));
  const stats = shelfStats(events, 2025, '2026-01', books, [{ ...finished('sem-data', null), year: null }]);
  assert.deepEqual(stats.sales, { read: [book.id, 'sem-data'], unread: ['abandonado'] });
});

test('a fila salva movimentos para o início, meio e fim sem reorganizar a estante', async () => {
  const books = ['a', 'b', 'c', 'd'].map((id, i): Book => ({
    ...book, id, status: 'nao_lido', shelf_position: i,
    queued_at: new Date(Date.UTC(2026, 0, i + 1)).toISOString()
  }));
  await backend.insertBooks(books);
  const original = await read();
  async function move(id: string, index: number, expected: string) {
    const changes = queueChanges(readingQueue((await read()).books), id, index);
    assert.equal(changes.length, 1);
    for (const change of changes) await backend.updateBook(change.id, { queued_at: change.queued_at });
    const saved = await read();
    assert.equal(readingQueue(saved.books).map(b => b.id).join(''), expected);
    assert.deepEqual(saved.books.map(b => b.shelf_position), [0, 1, 2, 3]);
    assert.deepEqual(saved.shelf_events, original.shelf_events);
  }
  await move('d', 0, 'dabc');
  await move('a', 2, 'dbac');
  await move('d', 3, 'bacd');
});

test('a fila aceita datas empatadas e inclui o próximo livro no fim', () => {
  const books = ['c', 'b', 'a'].map((id): Book => ({
    ...book, id, status: 'abandonado', queued_at: '2099-01-01T00:00:00.000Z'
  }));
  const queue = readingQueue(books);
  assert.deepEqual(queueChanges(queue, 'b', 1), []);
  const changes = queueChanges(queue, 'c', 1);
  const reordered = readingQueue(books.map(b => ({ ...b, ...changes.find(c => c.id === b.id) })));
  assert.deepEqual(reordered.map(b => b.id), ['a', 'c', 'b']);
  assert.ok(Date.parse(appendQueueDate(reordered)) > Date.parse(reordered[2].queued_at!));
});

test('a fila de próximas leituras não altera títulos, ordem nem motivos das sugestões', () => {
  const first = { ...book, series: 'Saga', series_index: 1, author: 'Autora' };
  const next: Book = { ...first, id: 'volume-2', series_index: 2, status: 'nao_lido' };
  const solo: Book = { ...book, id: 'avulso', author: first.author, status: 'nao_lido' };
  const picks = (a: string | null, b: string | null) =>
    shelfInsights([first, { ...next, queued_at: a }, { ...solo, queued_at: b }], [])
      .suggestions.map(s => [s.book.id, s.reason]);
  const expected = picks(null, null);
  assert.deepEqual(expected.map(([id]) => id), [next.id, solo.id]);
  const early = '2026-01-01T00:00:00Z';
  const late = '2026-02-01T00:00:00Z';
  assert.deepEqual(picks(early, late), expected);
  assert.deepEqual(picks(late, early), expected);
  assert.deepEqual(picks(null, early), expected);
});

test('média da saga completa considera a última nota de cada volume avaliado', () => {
  const saga = ['a', 'b', 'c'].map((id) => ({ ...book, id }));
  const readings = [
    { ...finished('a', '2026-01-01'), rating: 2 },
    { ...finished('a', '2026-02-01'), rating: 4.5 },
    { ...finished('b', null), rating: 4 },
    finished('c', null),
    { ...finished('outra', null), rating: 1 }
  ];
  assert.deepEqual(seriesRating(saga, readings), { average: 4.25, isFavorite: false, ratedVolumes: saga.slice(0, 2) });
  assert.equal(seriesRating(saga, []), null);
});

test('saga em andamento ganha o selo com média 4,5 e inclui o volume vendido já lido', () => {
  const first: Book = { ...book, id: 'a', series: 'Saga', series_index: 1, series_total: 3, exit_reason: 'vendido', owned: false };
  const second = { ...book, id: 'b', series: 'Saga', series_index: 2 };
  const third: Book = { ...second, id: 'c', series_index: 3, status: 'lendo' };
  const readings = [
    { ...finished('a', null), rating: 5 },
    { ...finished('b', null), rating: 4 },
    { ...finished('c', null), rating: 1 }
  ];
  const saga = [first, second, third];
  const rating = seriesRating(saga, readings);
  assert.deepEqual(rating, { average: 4.5, isFavorite: true, ratedVolumes: [first, second] });
  const open = shelfInsights(saga, readings).openSeries[0];
  assert.equal(open.read, 2);
  assert.deepEqual(open.rating, rating);
  assert.equal(seriesRating([first], readings)?.isFavorite, true);
});

test('a meta antiga continua na virada e a edição preserva os anos anteriores', async () => {
  raw = JSON.stringify({ ...await read(), profile: { annual_goal: 24 } });
  const { profile } = await read();
  const goals = goalsByYear(profile, 2027);
  assert.deepEqual(goals, { 2026: 24, 2027: 24 });
  await backend.saveProfile({ annual_goals: { ...goals, 2025: 10, 2027: 35, 2028: 40 }, annual_goal: 35 });
  const saved = (await read()).profile;
  assert.deepEqual(goalsByYear(saved, 2029), { 2025: 10, 2026: 24, 2027: 35, 2028: 40, 2029: 40 });
});

test('remoção interrompe a repetição e não apaga o planejamento futuro', async () => {
  const saved = await backend.saveProfile({ annual_goals: { 2026: 24, 2027: null, 2029: 12 } });
  assert.deepEqual(goalsByYear(saved, 2028), { 2026: 24, 2027: null, 2028: null, 2029: 12 });
});

test('o progresso conta somente leituras concluídas do ano e permite superar 100%', () => {
  const readings = [
    { year: 2026, status: 'lido' }, { year: 2027, status: 'lendo' },
    { year: 2027, status: 'lido' }, { finished_at: '2027-05-03', status: 'lido' },
    { year: 2027, status: 'lido' }
  ] as Reading[];
  const count = yearStats(2027, [], readings).books;
  assert.deepEqual(goalProgress(2, count, new Date(2027, 5, 30)), {
    pct: 150, left: 0, perMonth: 0, behind: 0, projection: 6
  });
});

test('perfil separa favoritos, avaliações e releituras por período', () => {
  const books = [
    { ...book, genres: ['Fantasia', 'Fantasy', 'Romance'] },
    { ...book, id: 'b', genres: ['Fantasia'] },
    { ...book, id: 'c', genres: ['Romance'] }
  ];
  const readings = [
    { ...finished(book.id, '2026-01-10'), rating: 5, favorite: true },
    { ...finished(book.id, '2026-04-01'), rating: 4.5, favorite: true },
    { ...finished('b', '2026-02-05'), rating: 0 },
    { ...finished('c', null), year: null, favorite: true }
  ];
  const year = readerProfile(2026, books, readings);
  assert.equal(year.identity.title, 'Histórias de reencontro');
  assert.deepEqual(year.favorites, [books[0]]);
  assert.deepEqual(year.lovedGenres, [{ name: 'Fantasia', average: 9.5 / 3, rated: 3, favorites: 1 }]);
  const legacy = readerProfile('legado', books, readings);
  assert.deepEqual(legacy.favorites, [books[2]]);
  assert.deepEqual(legacy.lovedGenres, []);
  assert.equal(legacy.identity.title, 'Primeiras páginas');
  assert.equal(readerProfile('all', books, readings).favorites.length, 2);
});

test('recordes distinguem duração, ritmo médio e mês com mais conclusões', () => {
  const books = ['a', 'b', 'c', 'd'].map(id => ({ ...book, id, pages: 100 }));
  const readings: Reading[] = [
    { ...finished('a', '2026-01-10'), started_at: '2026-01-10' },
    { ...finished('b', '2026-01-15'), started_at: '2026-01-14', pages_read: 350 },
    { ...finished('c', '2026-03-01'), started_at: '2026-03-01', pages_read: 600, format: 'audiobook' },
    finished('d', '2026-03-02')
  ];
  const { records } = readerProfile(2026, books, readings);
  assert.equal(records.fastest?.days, 1);
  assert.deepEqual(records.bestPace, { book: books[1], pagesPerDay: 175 });
  assert.deepEqual(records.bestMonth, { month: '2026-03', count: 2 });
  const legacy = readerProfile('legado', books, []).records;
  assert.equal(legacy.bestPace, null);
  assert.equal(legacy.bestMonth, null);
  assert.equal(readerProfile(2026, books, readings.slice(2, 3)).records.bestMonth, null);
});

test('perfil inclui o ano novo antes da primeira conclusão e separa o histórico', () => {
  const now = new Date(2027, 0, 1);
  const previous = finished(book.id, '2026-12-31');
  assert.deepEqual(availableYears([], now.getFullYear()), [2027]);
  assert.deepEqual(availableYears([previous], now.getFullYear()), [2027, 2026]);
  assert.equal(readerProfile(2027, [book], [previous], now).books, 0);
  const readings = [previous, { ...finished(book.id, '2027-01-01'), started_at: '2026-12-31' }];
  assert.equal(readerProfile(2027, [book], readings, now).books, 1);
  assert.equal(readerProfile(2026, [book], readings, now).books, 1);
  assert.equal(readerProfile('all', [book], readings, now).books, 2);
});

test('o total de sagas em aberto inclui as que ficam fora das três exibidas', () => {
  const open = Array.from({ length: 6 }, (_, i) => ({
    ...book, id: String(i), series: 'Saga ' + i, series_index: 1, series_total: 2
  }));
  const completed = { ...open[0], id: 'final', series_index: 2 };
  const unstarted: Book = { ...open[1], id: 'nova', series: 'Nova', status: 'nao_lido' };
  assert.equal(shelfInsights([...open, completed, unstarted], []).openSeries.length, 5);
});

test('hábitos começam em 1º de janeiro de 2027', async () => {
  const dates = ['2026-12-31', '2027-01-01', '2027-01-02'];
  assert.deepEqual(validReadingDays(dates, '2027-01-01'), ['2027-01-01']);
  assert.equal(habitYear(2026, dates, '2027-01-01').total, 0);
  assert.equal(habitYear(2027, dates, '2027-01-01').best, 1);
  await backend.addReadingDays('local', dates.slice(0, 2));
  assert.deepEqual((await read()).reading_days, ['2027-01-01']);
});

test('hábitos contam dias únicos, inclusive em fevereiro bissexto e na mudança de mês', () => {
  const days = ['2027-12-31', '2028-02-28', '2028-02-29', '2028-03-01', '2028-03-01', '2028-03-03', '2028-03-04'];
  const year = habitYear(2028, days, '2028-03-03');
  assert.equal(year.length, 366);
  assert.equal(year.total, 4);
  assert.equal(year.best, 3);
  assert.equal(year.months[1].count, 2);
  assert.equal(year.months[2].count, 2);
  assert.equal(year.months[2].offset, 3);
  const previous = habitYear(2027, days, '2028-03-03');
  assert.equal(previous.length, 365);
  assert.equal(previous.total, 1);
});

test('hábitos restauram datas válidas sem duplicar registros e permitem desmarcar', async () => {
  const days = validReadingDays(['2028-02-29', '2028-02-29', '2027-02-29', '2028-04-31', '2029-01-01', null], '2028-12-31');
  assert.deepEqual(days, ['2028-02-29']);
  assert.deepEqual(validReadingDays(undefined), []);
  await backend.addReadingDays('local', ['2028-01-01', '2028-02-29']);
  await backend.addReadingDays('local', days);
  assert.deepEqual((await read()).reading_days, ['2028-01-01', '2028-02-29']);
  await backend.removeReadingDay('local', '2028-02-29');
  assert.deepEqual((await read()).reading_days, ['2028-01-01']);
});

test('calendário sem tabela guarda por conta e sincroniza só as datas ausentes', async () => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
  } });
  const missing = async () => { throw { code: 'PGRST205' }; };
  const upload = async (dates: string[]) => { assert.deepEqual(dates, ['2027-02-03']); };
  updatePendingDays('a', ['2027-02-01', '2027-02-02', '2027-02-03'], true);
  updatePendingDays('a', ['2027-02-02'], false);
  assert.deepEqual(await loadReadingDays('b', missing, upload), { habitsLocal: true, reading_days: [] });
  const dates = ['2027-02-01', '2027-02-03'];
  assert.deepEqual(await loadReadingDays('a', missing, upload), { habitsLocal: true, reading_days: dates });
  const remote = async () => [{ id: '2026-12-31' }, { id: '2027-02-01' }];
  const failure = async () => { throw new Error('sem rede'); };
  await assert.rejects(loadReadingDays('a', failure, upload), /sem rede/);
  await assert.rejects(loadReadingDays('a', remote, failure), /sem rede/);
  assert.deepEqual(pendingDays('a'), dates);
  assert.deepEqual(await loadReadingDays('a', remote, upload), { reading_days: dates });
  assert.deepEqual(pendingDays('a'), []);
});
