import { updatePendingDays, validReadingDays } from '../lib/habits';
import { evaluatePassport, newStamps } from '../lib/passport';
import { eventMonth, type EntryOrigin, booksWithCurrentExits, isExit, markPreviousExits, migrateShelf, initialEntry, normalizePossession, restoreEvents, shelfVersion } from '../lib/shelfEvents';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { backend, type PublicShelf } from '../lib/backend';
import type { Book, BookStatus, LibraryData, Profile, Quote, Reading, ShelfEvent, Stamp } from '../lib/types';
import { nameCase, normalizeBookNames, nowIso, titleCase, todayIso, uid } from '../lib/util';
import { resetProgressPatch } from '../lib/progress';

type NewBook = Partial<Book> & { title: string };
type NewReading = Partial<Reading>;

export type ViewStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

interface Ctx extends LibraryData {
  today: Date;
  /** sessão */
  authReady: boolean;
  userId: string | null;
  me: Profile | null;
  myBase: string | null;
  /** estante sendo vista (a própria ou de outra pessoa) */
  viewing: string | null;
  status: ViewStatus;
  error: string | null;
  base: string;
  view: (username: string) => void;
  mode: 'supabase' | 'local';
  canEdit: boolean;
  toast: string | null;
  stampNotice: number | null;
  notify: (msg: string) => void;
  reload: () => Promise<void>;
  usernameAvailable: (u: string) => Promise<boolean>;
  signUp: (username: string, displayName: string, pin: string) => Promise<void>;
  signIn: (username: string, pin: string) => Promise<void>;
  changePin: (pin: string) => Promise<void>;
  listPublic: () => Promise<PublicShelf[]>;
  signOut: () => Promise<void>;
  setReadingDay: (day: string, read: boolean) => Promise<void>;
  saveProfile: (p: Partial<Profile>) => Promise<void>;
  addBook: (b: NewBook, reading?: NewReading | null, origin?: EntryOrigin, entryDate?: string) => Promise<string>;
  updateBook: (id: string, patch: Partial<Book>) => Promise<void>;
  deleteBook: (id: string) => Promise<void>;
  /** ordem manual da estante (todos os ids, na ordem) */
  reorderBooks: (ids: string[]) => Promise<void>;
  setStatus: (id: string, status: BookStatus) => Promise<void>;
  addReading: (bookId: string, r: NewReading) => Promise<void>;
  updateReading: (id: string, patch: Partial<Reading>) => Promise<void>;
  deleteReading: (id: string) => Promise<void>;
  startReading: (bookId: string, format: Reading['format']) => Promise<void>;
  finishReading: (bookId: string, data: NewReading) => Promise<void>;
  addQuote: (bookId: string, text: string, page: number | null) => Promise<void>;
  deleteQuote: (id: string) => Promise<void>;
  deleteShelfEvent: (id: string) => Promise<void>;
  addShelfEvent: (event: ShelfEvent) => Promise<void>;
  updateShelfEvent: (id: string, patch: Pick<ShelfEvent, 'event_type' | 'occurred_at'>) => Promise<void>;
  importBatch: (books: Book[], readings: Reading[], quotes?: Quote[], shelfEvents?: ShelfEvent[], stamps?: Stamp[], days?: string[]) => Promise<void>;
  uploadCover: (file: File) => Promise<string>;
  displayName: string;
  siteTitle: string;
}

const LibraryContext = createContext<Ctx | null>(null);

/**
 * Cópia local da própria estante: quando o celular descarta o app em segundo plano,
 * ao voltar a estante aparece na hora e é atualizada em silêncio.
 */
const CACHE_PREFIX = 'estante:cache:v1:';
function readCache(username: string): LibraryData | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + username);
    if (!raw) return null;
    const data = JSON.parse(raw) as LibraryData;
    migrateShelf(data);
    return data;
  } catch {
    return null;
  }
}
function writeCache(username: string, data: LibraryData) {
  try {
    localStorage.setItem(CACHE_PREFIX + username, JSON.stringify(data));
  } catch {
    /* sem espaço ou armazenamento bloqueado: segue sem cache */
  }
}
function clearCache() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

export const makeBook = (b: NewBook): Book => ({
  id: uid(),
  isbn: null,
  cover_url: null,
  genres: [],
  pages: null,
  status: 'nao_lido',
  owned: true,
  current_page: null,
  notes: null,
  created_at: nowIso(),
  ...b,
  title: titleCase(b.title),
  author: b.author ? nameCase(b.author) || null : null
});

export const makeReading = (bookId: string, r: NewReading): Reading => ({
  id: uid(),
  book_id: bookId,
  status: 'lido',
  started_at: null,
  finished_at: null,
  year: null,
  rating: null,
  format: null,
  pages_read: null,
  review: null,
  created_at: nowIso(),
  ...r
});

// Leituras usam a data local e movimentações usam o mês de São Paulo.
function useToday() {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    let timer: number;
    function refresh() {
      const now = new Date();
      setToday(previous => todayIso(previous) === todayIso(now)
        && eventMonth(previous.toISOString()) === eventMonth(now.toISOString()) ? previous : now);
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      const nextHour = new Date(now);
      nextHour.setUTCMinutes(60, 0, 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, Math.min(+midnight, +nextHour) - now.getTime());
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  return today;
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const today = useToday();
  const empty: LibraryData = { profile: null, books: [], readings: [], quotes: [], shelf_events: [], shelf_baseline_version: shelfVersion };
  const [data, setData] = useState<LibraryData>(empty);
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [status, setStatus] = useState<ViewStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [stampNotice, setStampNotice] = useState<number | null>(null);
  const toastTimer = useRef<number>();
  const dataRef = useRef(data);
  dataRef.current = data;
  const viewingRef = useRef(viewing);
  viewingRef.current = viewing;
  const statusRef = useRef(status);
  statusRef.current = status;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const loadSeq = useRef(0);
  /** conta alterações locais, para uma recarga silenciosa não sobrescrever uma edição feita no meio */
  const editSeq = useRef(0);

  const notify = useCallback((msg: string) => {
    setStampNotice(null);
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const [id, profile] = await Promise.all([backend.currentUserId(), backend.myProfile()]);
      setUserId(id);
      setMe(profile);
    } catch {
      setUserId(null);
      setMe(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  /** silent: mantém a estante na tela enquanto busca a versão atualizada */
  const load = useCallback(async (username: string, silent = false) => {
    const seq = ++loadSeq.current;
    const edits = editSeq.current;
    if (!silent) {
      setStatus('loading');
      setError(null);
    }
    try {
      const lib = await backend.loadLibrary(username);
      if (seq !== loadSeq.current) return;
      if (silent && edits !== editSeq.current) {
        // houve edição durante a busca: busca de novo para não perder o que acabou de mudar
        void load(username, true);
        return;
      }
      if (!lib) {
        setData(empty);
        setStatus('missing');
      } else {
        setData(lib);
        setStatus('ready');
      }
    } catch (e) {
      if (seq !== loadSeq.current) return;
      if (silent) return; // sem rede ao voltar: continua mostrando o que já está na tela
      setError(e instanceof Error ? e.message : 'Erro ao carregar');
      setStatus('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const view = useCallback(
    (username: string) => {
      const u = username.toLowerCase();
      if (u === viewingRef.current) return;
      viewingRef.current = u;
      setViewing(u);
      const cached = readCache(u);
      if (cached?.profile && cached.profile.id === userIdRef.current) {
        setData(cached);
        setError(null);
        setStatus('ready');
        load(u, true);
      } else {
        load(u);
      }
    },
    [load]
  );

  const reload = useCallback(async () => {
    await refreshAuth();
    if (viewingRef.current) await load(viewingRef.current, statusRef.current === 'ready');
  }, [refreshAuth, load]);

  useEffect(() => {
    refreshAuth();
    return backend.onAuthChange(() => {
      reload();
    });
  }, [refreshAuth, reload]);

  const canEdit = !!userId && status === 'ready' && data.profile?.id === userId;

  const patchState = (fn: (d: LibraryData) => LibraryData) => {
    editSeq.current++;
    setData((d) => fn(d));
  };

  // Calcula somente na própria estante. Espera o fim de edições compostas e agrupa avisos.
  useEffect(() => {
    if (!canEdit || !userId || !viewing || data.passportUnavailable || data.profile?.username !== viewing) return;
    const saved = data.stamps ?? [];
    const timer = window.setTimeout(async () => {
      const missing = newStamps(saved, evaluatePassport(data).stamps, data.books);
      if (!missing.length) return;
      try {
        const added = await backend.saveStamps(userId, missing);
        if (userIdRef.current !== userId || dataRef.current.profile?.id !== userId) return;
        if (added.length !== missing.length) {
          void load(viewing, true);
          return;
        }
        patchState(d => ({...d, stamps: [...newStamps(d.stamps ?? [],added,d.books), ...d.stamps ?? []]}));
        notify(added.length === 1 ? 'Novo selo no passaporte!' : 'Você ganhou ' + added.length + ' selos no passaporte!');
        setStampNotice(added[0].id);
      } catch {
        if (dataRef.current.profile?.id !== userId) return;
        notify('Não foi possível salvar os selos. Recarregue a estante para tentar novamente.');
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [canEdit,userId,data,viewing,notify,load,today]);

  // mantém a cópia local da própria estante em dia
  useEffect(() => {
    if (!canEdit || !data.profile) return;
    const t = window.setTimeout(() => writeCache(data.profile!.username.toLowerCase(), data), 400);
    return () => window.clearTimeout(t);
  }, [canEdit, data]);

  /**
   * Padroniza maiúsculas de títulos e autores já cadastrados (antes da regra existir).
   * Roda uma vez por carga da própria estante e só toca nos livros que mudam.
   */
  const normalizedFor = useRef<string | null>(null);
  useEffect(() => {
    const pid = data.profile?.id;
    if (!canEdit || !pid || normalizedFor.current === pid) return;
    normalizedFor.current = pid;
    const fixes = data.books.map((b) => ({ id: b.id, patch: normalizeBookNames(b) })).filter((f): f is { id: string; patch: Pick<Book, 'title' | 'author'> } => !!f.patch);
    if (!fixes.length) return;
    (async () => {
      const done = new Map<string, Pick<Book, 'title' | 'author'>>();
      for (let i = 0; i < fixes.length; i += 10) {
        const chunk = fixes.slice(i, i + 10);
        const res = await Promise.allSettled(chunk.map((f) => backend.updateBook(f.id, f.patch)));
        res.forEach((r, k) => r.status === 'fulfilled' && done.set(chunk[k].id, chunk[k].patch));
      }
      if (done.size) patchState((d) => ({ ...d, books: d.books.map((b) => (done.has(b.id) ? { ...b, ...done.get(b.id) } : b)) }));
    })();
  }, [canEdit, data.profile?.id, data.books]);

  const run = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (e) {
        notify(e instanceof Error ? e.message : 'Algo deu errado');
        throw e;
      }
    },
    [notify]
  );

  const updateBook = useCallback(
    (id: string, patch: Partial<Book>) =>
      run(async () => {
        if (patch.title != null) patch = { ...patch, title: titleCase(patch.title) };
        if (patch.author) patch = { ...patch, author: nameCase(patch.author) || null };
        patch = normalizePossession(patch);
        if ((patch.status === 'lendo' || patch.status === 'lido' || patch.exit_reason != null) && dataRef.current.books.find(b => b.id === id)?.queued_at) {
          patch = { ...patch, queued_at: null };
        }
        const events = await backend.updateBook(id, patch);
        patchState((d) => ({
          ...d,
          books: d.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
          shelf_events: events ? [...d.shelf_events.filter(e => e.book_id !== id), ...events] : d.shelf_events
        }));
      }),
    [run]
  );

  /** status do livro acompanha a leitura mais recente */
  const syncStatus = useCallback(
    async (bookId: string, readings: Reading[]) => {
      const book = dataRef.current.books.find((b) => b.id === bookId);
      if (!book) return;
      const mine = readings.filter((r) => r.book_id === bookId);
      if (!mine.length) return;
      let status: BookStatus;
      if (mine.some((r) => r.status === 'lendo')) status = 'lendo';
      else {
        const key = (r: Reading) => r.finished_at ?? r.started_at ?? (r.year ? `${r.year}-12-31` : '') + r.created_at;
        const latest = [...mine].sort((a, b) => key(b).localeCompare(key(a)))[0];
        // releitura abandonada não desfaz uma leitura terminada: o livro segue lido
        status = latest.status === 'abandonado' && mine.some((r) => r.status === 'lido') ? 'lido' : latest.status;
      }
      const patch: Partial<Book> = { status };
      if (status === 'lido') Object.assign(patch, { current_page: null }, resetProgressPatch(book));
      const leftover = book.current_page != null || book.progress_pct != null || book.audio_position != null;
      if (status !== book.status || (status === 'lido' && leftover)) await updateBook(bookId, patch);
    },
    [updateBook]
  );

  const api = useMemo<
    Omit<Ctx, keyof LibraryData | 'today' | 'authReady' | 'me' | 'myBase' | 'viewing' | 'status' | 'base' | 'view' | 'error' | 'canEdit' | 'userId' | 'stampNotice' | 'toast' | 'displayName' | 'siteTitle'>
  >(
    () => ({
      mode: backend.mode,
      notify,
      reload,
      usernameAvailable: (u) => backend.usernameAvailable(u),
      listPublic: () => backend.listPublic(),
      signUp: async (username, displayName, pin) => {
        await backend.signUp(username, displayName, pin);
        await refreshAuth();
      },
      signIn: async (username, pin) => {
        await backend.signIn(username, pin);
        await refreshAuth();
      },
      changePin: (pin) => run(() => backend.changePin(pin)),
      signOut: () =>
        run(async () => {
          await backend.signOut();
          clearCache();
          await reload();
        }),
      setReadingDay: (day, read) =>
        run(async () => {
          const owner = userIdRef.current;
          if (!owner || dataRef.current.profile?.id !== owner || !validReadingDays([day]).length)
            throw new Error('Não foi possível alterar este dia.');
          if (dataRef.current.habitsLocal) updatePendingDays(owner, [day], read);
          else if (read) await backend.addReadingDays(owner, [day]);
          else await backend.removeReadingDay(owner, day);
          patchState(d => {
            if (d.profile?.id !== owner) return d;
            const days = new Set(d.reading_days);
            if (read) days.add(day);
            else days.delete(day);
            return { ...d, reading_days: [...days] };
          });
        }),
      saveProfile: (p) =>
        run(async () => {
          const profile = await backend.saveProfile(p);
          setMe(profile);
          patchState((d) => (d.profile?.id === profile.id ? { ...d, profile } : d));
        }),
      addBook: (b, reading, origin = '', entryDate) =>
        run(async () => {
          const book = makeBook(b);
          const entry = initialEntry(book, origin, entryDate);
          const shelfEvents = entry ? [entry] : [];
          // A operação grava livro e entrada juntos, sem duplicar o evento automático.
          await backend.restoreBooks([book], shelfEvents);
          const readings: Reading[] = reading ? [makeReading(book.id, reading)] : [];
          if (readings.length) await backend.insertReadings(readings);
          patchState((d) => ({ ...d, books: [...d.books, book], readings: [...d.readings, ...readings], shelf_events: [...d.shelf_events, ...shelfEvents] }));
          return book.id;
        }),
      updateBook,
      deleteBook: (id) =>
        run(async () => {
          await backend.deleteBook(id);
          patchState((d) => ({
            ...d,
            stamps: d.stamps?.map(s => s.book_id === id ? {...s,book_id:undefined} : s),
            books: d.books.filter((b) => b.id !== id),
            shelf_events: d.shelf_events.filter(e => e.book_id !== id),
            readings: d.readings.filter((r) => r.book_id !== id),
            quotes: d.quotes.filter((q) => q.book_id !== id)
          }));
        }),
      reorderBooks: async (ids) => {
        // atualiza na tela na hora; se falhar, recarrega do servidor
        const pos = new Map(ids.map((id, i) => [id, i + 1]));
        patchState((d) => ({ ...d, books: d.books.map((b) => (pos.has(b.id) ? { ...b, shelf_position: pos.get(b.id)! } : b)) }));
        try {
          await run(() => backend.reorderBooks(ids));
        } catch {
          await reload();
        }
      },
      setStatus: (id, status) => {
        const book = dataRef.current.books.find((b) => b.id === id);
        return updateBook(id, { status, ...(status === 'lido' ? { current_page: null, ...(book ? resetProgressPatch(book) : {}) } : {}) });
      },
      addReading: (bookId, r) =>
        run(async () => {
          const reading = makeReading(bookId, r);
          await backend.insertReadings([reading]);
          const readings = [...dataRef.current.readings, reading];
          patchState((d) => ({ ...d, readings: [...d.readings, reading] }));
          await syncStatus(bookId, readings);
        }),
      updateReading: (id, patch) =>
        run(async () => {
          await backend.updateReading(id, patch);
          const readings = dataRef.current.readings.map((r) => (r.id === id ? { ...r, ...patch } : r));
          patchState((d) => ({ ...d, readings }));
          const bookId = readings.find((r) => r.id === id)?.book_id;
          if (bookId) await syncStatus(bookId, readings);
        }),
      deleteReading: (id) =>
        run(async () => {
          await backend.deleteReading(id);
          patchState((d) => ({ ...d, readings: d.readings.filter((r) => r.id !== id) }));
        }),
      startReading: (bookId, format) =>
        run(async () => {
          const reading = makeReading(bookId, { status: 'lendo', started_at: todayIso(), format });
          await backend.insertReadings([reading]);
          patchState((d) => ({ ...d, readings: [...d.readings, reading] }));
          const book = dataRef.current.books.find((b) => b.id === bookId);
          await updateBook(bookId, { status: 'lendo', current_page: 0, ...(book ? resetProgressPatch(book) : {}) });
        }),
      finishReading: (bookId, r) =>
        run(async () => {
          const active = dataRef.current.readings.find((x) => x.book_id === bookId && x.status === 'lendo');
          const book = dataRef.current.books.find((b) => b.id === bookId);
          const status = r.status ?? 'lido';
          const patch: Partial<Reading> = {
            ...r,
            status,
            finished_at: r.year ? null : r.finished_at ?? todayIso(),
            pages_read: r.pages_read ?? (status === 'lido' ? book?.pages ?? null : book?.current_page ?? null)
          };
          let readings: Reading[];
          if (active) {
            await backend.updateReading(active.id, patch);
            readings = dataRef.current.readings.map((x) => (x.id === active.id ? { ...x, ...patch } : x));
          } else {
            const reading = makeReading(bookId, patch);
            await backend.insertReadings([reading]);
            readings = [...dataRef.current.readings, reading];
          }
          patchState((d) => ({ ...d, readings }));
          // releitura abandonada: se já terminou o livro alguma vez, ele segue lido
          const bookStatus = status === 'abandonado' && readings.some((x) => x.book_id === bookId && x.status === 'lido') ? 'lido' : status;
          await updateBook(bookId, {
            status: bookStatus,
            current_page: bookStatus === 'lido' ? null : book?.current_page ?? null,
            ...(bookStatus === 'lido' && book ? resetProgressPatch(book) : {})
          });
        }),
      addQuote: (bookId, text, page) =>
        run(async () => {
          const q: Quote = { id: uid(), book_id: bookId, text, page, created_at: nowIso() };
          await backend.insertQuotes([q]);
          patchState((d) => ({ ...d, quotes: [...d.quotes, q] }));
        }),
      deleteQuote: (id) =>
        run(async () => {
          await backend.deleteQuote(id);
          patchState((d) => ({ ...d, quotes: d.quotes.filter((q) => q.id !== id) }));
        }),
      deleteShelfEvent: (id) =>
        run(async () => {
          await backend.deleteShelfEvent(id);
          patchState(d => ({ ...d, shelf_events: d.shelf_events.filter(e => e.id !== id) }));
        }),
      addShelfEvent: (event) =>
        run(async () => {
          await backend.addShelfEvent(event);
          patchState((d) => ({ ...d, shelf_events: [...d.shelf_events, event] }));
        }),
      updateShelfEvent: (id, patch) =>
        run(async () => {
          const changes = isExit(patch.event_type) ? patch : { ...patch, current_exit: false };
          await backend.updateShelfEvent(id, changes);
          patchState((d) => ({
            ...d,
            shelf_events: d.shelf_events.map((event) => (event.id === id ? { ...event, ...changes } : event))
          }));
        }),
      importBatch: (books, readings, quotes = [], shelfEvents, restored, days) =>
        run(async () => {
          const current = dataRef.current;
          const restoredDays = validReadingDays(days);
          if (restoredDays.length && current.habitsUnavailable)
            throw new Error('Recarregue o calendário antes de restaurar as marcações.');
          let addedEvents: ShelfEvent[];
          if (shelfEvents !== undefined) {
            addedEvents = restoreEvents([...current.books, ...books], current.shelf_events, markPreviousExits(books, shelfEvents));
            await backend.restoreBooks(books, addedEvents);
          } else {
            addedEvents = books.length ? await backend.insertBooks(books) : [];
          }
          if (readings.length) await backend.insertReadings(readings);
          if (quotes.length) await backend.insertQuotes(quotes);
          if (restoredDays.length && current.profile) {
            if (current.habitsLocal) updatePendingDays(current.profile.id, restoredDays, true);
            else await backend.addReadingDays(current.profile.id, restoredDays);
          }
          const missing = newStamps(current.stamps ?? [], Array.isArray(restored) ? restored : [], [...current.books,...books]);
          if (missing.length && current.profile) await backend.saveStamps(current.profile.id,missing);
          patchState((d) => ({
            ...d,
            reading_days: [...new Set([...(d.reading_days ?? []), ...restoredDays])],
            stamps: [...newStamps(d.stamps ?? [],missing,[...d.books,...books]), ...d.stamps ?? []],
            books: [...d.books, ...books],
            readings: [...d.readings, ...readings],
            quotes: [...d.quotes, ...quotes],
            shelf_events: [...d.shelf_events, ...addedEvents]
          }));
        }),
      uploadCover: (file) => run(() => backend.uploadCover(file))
    }),
    [notify, reload, refreshAuth, run, updateBook, syncStatus]
  );

  const displayName = data.profile?.display_name || 'Leitor';
  const siteTitle = data.profile?.site_title || `Estante de ${displayName}`;

  useEffect(() => {
    document.title = siteTitle;
  }, [siteTitle]);

  const books = useMemo(() => booksWithCurrentExits(data.books, data.shelf_events), [data.books, data.shelf_events]);
  const value: Ctx = {
    today,
    ...data,
    books,
    ...api,
    authReady,
    userId,
    me,
    myBase: me ? `/u/${me.username}` : null,
    viewing,
    status,
    error,
    base: `/u/${data.profile?.username ?? viewing ?? ''}`,
    view,
    canEdit,
    toast,
    stampNotice,
    displayName,
    siteTitle
  };
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary fora do LibraryProvider');
  return ctx;
}
