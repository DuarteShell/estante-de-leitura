import { loadReadingDays, validReadingDays } from './habits';
import { newStamps } from './passport';
import { booksWithCurrentExits, currentShelfEvents, changePossession, migrateShelf, newEvent, possession, shelfVersion } from './shelfEvents';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Book, LibraryData, Profile, Quote, Reading, Stamp, ShelfEvent } from './types';

export interface PublicShelf {
  username: string;
  display_name: string;
  site_title: string | null;
  bio: string | null;
}

export interface Backend {
  mode: 'supabase' | 'local';
  /** id do usuário logado ou null */
  currentUserId(): Promise<string | null>;
  myProfile(): Promise<Profile | null>;
  onAuthChange(cb: () => void): () => void;
  usernameAvailable(username: string): Promise<boolean>;
  signUp(username: string, displayName: string, pin: string): Promise<void>;
  signIn(username: string, pin: string): Promise<void>;
  changePin(pin: string): Promise<void>;
  signOut(): Promise<void>;
  /** estante de alguém pelo @ — null se não existe ou é privada */
  loadLibrary(username: string): Promise<LibraryData | null>;
  listPublic(): Promise<PublicShelf[]>;
  addReadingDays(owner: string, days: string[]): Promise<void>;
  removeReadingDay(owner: string, day: string): Promise<void>;
  saveStamps(owner: string, stamps: Stamp[]): Promise<Stamp[]>;
  saveProfile(p: Partial<Profile>): Promise<Profile>;
  insertBooks(rows: Book[]): Promise<ShelfEvent[]>;
  updateBook(id: string, patch: Partial<Book>): Promise<ShelfEvent[] | null>;
  deleteBook(id: string): Promise<void>;
  /** grava a ordem manual: ids na ordem desejada */
  reorderBooks(ids: string[]): Promise<void>;
  insertReadings(rows: Reading[]): Promise<void>;
  updateReading(id: string, patch: Partial<Reading>): Promise<void>;
  deleteReading(id: string): Promise<void>;
  insertQuotes(rows: Quote[]): Promise<void>;
  deleteQuote(id: string): Promise<void>;
  restoreBooks(books: Book[], events: ShelfEvent[]): Promise<void>;
  deleteShelfEvent(id: string): Promise<void>;
  addShelfEvent(row: ShelfEvent): Promise<void>;
  updateShelfEvent(id: string, patch: Pick<ShelfEvent, 'event_type' | 'occurred_at' | 'current_exit'>): Promise<void>;
  uploadCover(file: File): Promise<string>;
}

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const PIN_RE = /^\d{6}$/;
/** O Supabase Auth exige e-mail: usamos um e-mail técnico derivado do @ (nenhum e-mail é enviado). */
const authEmail = (username: string) => `${username.toLowerCase()}@estante-de-leitura.app`;

const strip = <T extends object>(row: T): T => {
  const copy = { ...row } as Record<string, unknown>;
  delete copy.user_id;
  return copy as T;
};

function friendly(msg: string) {
  if (/(series|shelf_position|queued_at|annual_goals|shelf_decor|progress_pct|audio_minutes|audio_position|exit_reason|shelf_events|current_exit|restore_shelf).*(column|schema cache|relation|permission|row-level security)|column.*(series|shelf_position|queued_at|annual_goals|shelf_decor|progress_pct|audio_minutes|audio_position|exit_reason|shelf_events|current_exit|restore_shelf)/i.test(msg))
    return 'Falta atualizar o banco: rode o supabase/schema.sql de novo no Supabase';
  if (/invalid login credentials/i.test(msg)) return '@usuário ou PIN incorretos';
  if (/already registered|already exists/i.test(msg)) return 'Esse @ já está em uso';
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas. Espere alguns minutos e tente de novo';
  if (/signups not allowed/i.test(msg)) return 'Cadastros estão desativados no Supabase (veja o README)';
  if (/email not confirmed/i.test(msg)) return 'Desative "Confirm email" no Supabase (veja o README)';
  if (/password/i.test(msg) && /(weak|short|least)/i.test(msg)) return 'O PIN precisa ter 6 dígitos';
  return msg;
}

/* ------------------------------------------------------------------ */
/* Supabase                                                            */
/* ------------------------------------------------------------------ */

class SupabaseBackend implements Backend {
  mode = 'supabase' as const;
  constructor(private sb: SupabaseClient) {}

  private check<T>(res: { data: T; error: { message: string } | null }): T {
    if (res.error) throw new Error(friendly(res.error.message));
    return res.data;
  }

  async currentUserId() {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async myProfile() {
    const id = await this.currentUserId();
    if (!id) return null;
    return this.check(await this.sb.from('profiles').select('*').eq('id', id).maybeSingle()) as Profile | null;
  }

  onAuthChange(cb: () => void) {
    // O Supabase reemite SIGNED_IN sempre que a aba volta a ficar visível (revalida a sessão).
    // Só avisamos quando o usuário logado realmente muda — senão a estante recarregaria à toa.
    let lastUser: string | null | undefined;
    const { data } = this.sb.auth.onAuthStateChange((event, session) => {
      const id = session?.user.id ?? null;
      if (event === 'INITIAL_SESSION') {
        lastUser = id;
        return;
      }
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT') return;
      if (id === lastUser) return;
      lastUser = id;
      setTimeout(cb, 0);
    });
    return () => data.subscription.unsubscribe();
  }

  async usernameAvailable(username: string) {
    return this.check(await this.sb.rpc('username_available', { u: username })) as boolean;
  }

  async signUp(username: string, displayName: string, pin: string) {
    const { data, error } = await this.sb.auth.signUp({
      email: authEmail(username),
      password: pin,
      options: { data: { username: username.toLowerCase(), display_name: displayName } }
    });
    if (error) throw new Error(friendly(error.message));
    if (!data.session) throw new Error('Desative "Confirm email" no Supabase (veja o README)');
  }

  async signIn(username: string, pin: string) {
    const { error } = await this.sb.auth.signInWithPassword({ email: authEmail(username), password: pin });
    if (error) throw new Error(friendly(error.message));
  }

  async changePin(pin: string) {
    const { error } = await this.sb.auth.updateUser({ password: pin });
    if (error) throw new Error(friendly(error.message));
  }

  async signOut() {
    await this.sb.auth.signOut();
  }

  private async eventsFor(userId: string, bookId?: string) {
    const events: ShelfEvent[] = [];
    let total: number | null = null;
    for (;;) {
      let query = this.sb.from('shelf_events').select('*', { count: events.length ? undefined : 'exact' }).eq('user_id', userId).order('id').limit(500);
      if (bookId) query = query.eq('book_id', bookId);
      if (events.length) query = query.gt('id', events[events.length - 1].id);
      const response = await query;
      const page = this.check(response) as ShelfEvent[];
      events.push(...page);
      total ??= response.count;
      if (!page.length || (total !== null && events.length >= total)) return events;
    }
  }

  // O limite por resposta do Supabase pode ser menor que o acervo.
  private async ownerRows<T extends {id:string}>(table: 'books'|'readings'|'quotes'|'reading_days', owner:string) {
    const rows:T[] = [];
    let total: number | null = null;
    for (;;) {
      let q = this.sb.from(table).select('*', {count: rows.length ? undefined : 'exact'}).eq('user_id',owner).order('id').limit(500);
      if (rows.length) q = q.gt('id',rows[rows.length-1].id);
      const response = await q;
      if (table === 'reading_days' && response.error) throw response.error;
      const part = this.check(response) as T[];
      rows.push(...part);
      total ??= response.count;
      if (!part.length || (total !== null && rows.length>=total)) return rows;
    }
  }

  async loadLibrary(username: string): Promise<LibraryData | null> {
    const profile = this.check(await this.sb.from('profiles').select('*').eq('username', username.toLowerCase()).maybeSingle()) as Profile | null;
    if (!profile) return null;
    const [b, r, q, e, passport, days] = await Promise.all([
      this.ownerRows<Book>('books',profile.id),
      this.ownerRows<Reading>('readings',profile.id),
      this.ownerRows<Quote>('quotes',profile.id),
      this.eventsFor(profile.id),
      this.sb.rpc('read_passport', { owner_id: profile.id }),
      this.currentUserId().then(id => id === profile.id
        ? loadReadingDays(id, () => this.ownerRows('reading_days', id), days => this.addReadingDays(id, days))
            .catch(() => ({ habitsUnavailable: true }))
        : {})
    ]);
    return {
      profile,
      stamps: (passport.data ?? []) as Stamp[],
      passportUnavailable: !!passport.error,
      ...days,
      books: b.sort((a,b)=>a.created_at.localeCompare(b.created_at)).map((x) => ({
        ...x,
        series_index: x.series_index == null ? null : Number(x.series_index),
        progress_pct: x.progress_pct == null ? null : Number(x.progress_pct)
      })),
      readings: r.map((x) => ({ ...x, rating: x.rating == null ? null : Number(x.rating) })),
      quotes: q.sort((a,b)=>a.created_at.localeCompare(b.created_at)),
      shelf_events: e,
      shelf_baseline_version: shelfVersion
    };
  }

  async addReadingDays(owner: string, days: string[]) {
    await this.chunked(validReadingDays(days, '9999-12-31').map(id => ({ user_id: owner, id })), part =>
      this.sb.from('reading_days').upsert(part, { onConflict: 'user_id,id', ignoreDuplicates: true }));
  }
  async removeReadingDay(owner: string, day: string) {
    this.check(await this.sb.from('reading_days').delete().eq('user_id', owner).eq('id', day));
  }

  async listPublic() {
    return this.check(
      await this.sb.from('profiles').select('username, display_name, site_title, bio').eq('is_public', true).order('updated_at', { ascending: false }).limit(24)
    ) as PublicShelf[];
  }

  async saveProfile(patch: Partial<Profile>) {
    const id = await this.currentUserId();
    if (!id) throw new Error('Entre para editar');
    const { username: _ignored, id: _id, ...rest } = patch;
    return this.check(await this.sb.from('profiles').update(rest).eq('id', id).select().single()) as Profile;
  }

  async saveStamps(owner: string, stamps: Stamp[]) {
    const rows = [...stamps].reverse().map(({ id, date, book_id }) => ({
      user_id: owner, id, date: date ?? null, book_id: book_id ?? null
    }));
    const saved = this.check(await this.sb.from('passport_stamps')
      .upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true })
      .select('id,date,book_id,position'));
    return (saved ?? []).sort((a,b)=>b.position-a.position).map(({id,date,book_id}) => ({id,date,book_id})) as Stamp[];
  }

  private async chunked<T>(rows: T[], fn: (part: T[]) => PromiseLike<{ error: { message: string } | null }>) {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await fn(rows.slice(i, i + 200));
      if (error) throw new Error(friendly(error.message));
    }
  }

  async insertBooks(rows: Book[]) {
    const events: ShelfEvent[] = [];
    for (let i = 0; i < rows.length; i += 200) {
      const part = rows.slice(i, i + 200);
      this.check(await this.sb.from('books').insert(part.map(strip)));
      const insertedEvents = this.check(
        await this.sb.from('shelf_events').select('*').in('book_id', part.map((b) => b.id)).order('occurred_at')
      ) as ShelfEvent[];
      events.push(...insertedEvents);
    }
    return events;
  }
  async updateBook(id: string, patch: Partial<Book>) {
    const updated = this.check(await this.sb.from('books').update(strip(patch)).eq('id', id).select('user_id,id,title').single());
    if (patch.owned == null && patch.exit_reason === undefined && patch.status === undefined) return null;
    if (!updated) throw new Error('Livro não encontrado');
    const events = await this.eventsFor(updated.user_id, id);
    // Se owned já era true por inconsistência, o gatilho não detecta a recompra.
    if (patch.owned && !patch.exit_reason) {
      const previous = currentShelfEvents(events).get(id);
      if (previous?.event_type === 'sold' || previous?.event_type === 'donated') {
        if (previous.current_exit) {
          this.check(await this.sb.from('shelf_events').update({ current_exit: false }).eq('id', previous.id).select('id').single());
          previous.current_exit = false;
        }
        const entry = newEvent(updated, 'acquired', new Date().toISOString());
        await this.addShelfEvent(entry);
        events.push(entry);
      }
    }
    return events;
  }
  async deleteBook(id: string) {
    this.check(await this.sb.from('books').delete().eq('id', id));
  }
  async reorderBooks(ids: string[]) {
    const { error } = await this.sb.rpc('reorder_books', { ids });
    if (error) {
      if (/reorder_books|function|schema cache/i.test(error.message))
        throw new Error('Falta atualizar o banco: rode o supabase/schema.sql de novo no Supabase');
      throw new Error(friendly(error.message));
    }
  }
  insertReadings(rows: Reading[]) {
    return this.chunked(rows.map(strip), (part) => this.sb.from('readings').insert(part));
  }
  async updateReading(id: string, patch: Partial<Reading>) {
    this.check(await this.sb.from('readings').update(strip(patch)).eq('id', id));
  }
  async deleteReading(id: string) {
    this.check(await this.sb.from('readings').delete().eq('id', id));
  }
  insertQuotes(rows: Quote[]) {
    return this.chunked(rows.map(strip), (part) => this.sb.from('quotes').insert(part));
  }
  async deleteQuote(id: string) {
    this.check(await this.sb.from('quotes').delete().eq('id', id));
  }
  async restoreBooks(books: Book[], events: ShelfEvent[]) {
    this.check(await this.sb.rpc('restore_shelf', { items: books.map(strip), history: events.map(strip) }));
  }
  async deleteShelfEvent(id: string) {
    this.check(await this.sb.from('shelf_events').delete().eq('id', id).select('id').single());
  }
  async addShelfEvent(row: ShelfEvent) {
    const userId = await this.currentUserId();
    if (!userId) throw new Error('Entre para registrar movimentações da estante');
    const { user_id: _userId, ...event } = row;
    this.check(await this.sb.from('shelf_events').insert({ ...event, user_id: userId }));
  }
  async updateShelfEvent(id: string, patch: Pick<ShelfEvent, 'event_type' | 'occurred_at' | 'current_exit'>) {
    this.check(await this.sb.from('shelf_events').update(patch).eq('id', id).select('id').single());
  }

  async uploadCover(file: File) {
    const uid = await this.currentUserId();
    if (!uid) throw new Error('Entre para enviar capas');
    const blob = await shrinkImage(file, 600);
    const path = `${uid}/${crypto.randomUUID()}.jpg`;
    const { error } = await this.sb.storage.from('covers').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error(error.message);
    return this.sb.storage.from('covers').getPublicUrl(path).data.publicUrl;
  }
}

/* ------------------------------------------------------------------ */
/* Modo local (sem Supabase): uma estante só, salva neste navegador    */
/* ------------------------------------------------------------------ */

const LOCAL_KEY = 'estante:v1';
const LOCAL_ID = 'local';
export const LOCAL_USERNAME = 'eu';

export class LocalBackend implements Backend {
  mode = 'local' as const;

  private read(): LibraryData {
    const fresh: Profile = { id: LOCAL_ID, username: LOCAL_USERNAME, is_public: true, display_name: 'Leitor', site_title: null, bio: null, annual_goal: 24 };
    const empty: LibraryData = { profile: fresh, books: [], readings: [], quotes: [], shelf_events: [], shelf_baseline_version: shelfVersion };
    let raw: string | null;
    try {
      raw = localStorage.getItem(LOCAL_KEY);
    } catch {
      return empty;
    }
    if (!raw) {
      fresh.annual_goals = { [new Date().getFullYear()]: fresh.annual_goal };
      return empty;
    }
    let d: LibraryData;
    try {
      d = JSON.parse(raw) as LibraryData;
    } catch {
      return empty;
    }
    d.profile = { ...fresh, ...d.profile, id: LOCAL_ID, username: LOCAL_USERNAME };
    const migrateGoals = !d.profile.annual_goals;
    if (migrateGoals) d.profile.annual_goals = { 2026: d.profile.annual_goal };
    if (migrateGoals || d.shelf_baseline_version !== shelfVersion) {
      if (d.shelf_baseline_version !== shelfVersion) migrateShelf(d);
      this.write(d);
    }
    return d;
  }
  private write(d: LibraryData) {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(d));
    } catch {
      throw new Error('Não deu pra salvar no navegador (armazenamento cheio?)');
    }
  }
  private mutate<T>(fn: (d: LibraryData) => T): Promise<T> {
    const d = this.read();
    const result = fn(d);
    this.write(d);
    return Promise.resolve(result);
  }

  async currentUserId() {
    return LOCAL_ID;
  }
  async myProfile() {
    return this.read().profile;
  }
  onAuthChange() {
    return () => {};
  }
  async usernameAvailable() {
    return true;
  }
  async signUp() {}
  async signIn() {}
  async changePin() {}
  async signOut() {}
  async addReadingDays(_owner: string, days: string[]) {
    return this.mutate(d => { d.reading_days = [...new Set([...(d.reading_days ?? []), ...validReadingDays(days, '9999-12-31')])]; });
  }
  async removeReadingDay(_owner: string, day: string) {
    return this.mutate(d => { d.reading_days = d.reading_days?.filter(id => id !== day); });
  }

  async loadLibrary(username: string) {
    if (username !== LOCAL_USERNAME) return null;
    const data = this.read();
    if (data.reading_days) data.reading_days = validReadingDays(data.reading_days, '9999-12-31');
    return data;
  }
  async listPublic() {
    return [];
  }
  saveStamps(owner: string, stamps: Stamp[]) {
    return this.mutate(d => {
      if (owner !== d.profile?.id) throw new Error('Estante inválida');
      const added = newStamps(d.stamps ?? [], stamps, d.books);
      d.stamps = [...added, ...d.stamps ?? []];
      return added;
    });
  }
  async saveProfile(patch: Partial<Profile>) {
    const d = this.read();
    d.profile = { ...(d.profile as Profile), ...patch, id: LOCAL_ID, username: LOCAL_USERNAME };
    this.write(d);
    return d.profile;
  }
  insertBooks(rows: Book[]) {
    return this.mutate((d) => {
      const events = rows.filter(b => possession(b) === 'na_estante').map(b => newEvent(b, 'added', new Date().toISOString()));
      d.books.push(...rows);
      d.shelf_events.push(...events);
      return events;
    });
  }
  updateBook(id: string, patch: Partial<Book>) {
    return this.mutate((d) => {
      const current = d.books.find((b) => b.id === id);
      if (!current) throw new Error('Livro não encontrado');
      const history = d.shelf_events.filter(e => e.book_id === id);
      const previous = patch.owned ? booksWithCurrentExits([current], history)[0] : current;
      const next = { ...previous, ...patch, updated_at: new Date().toISOString() };
      d.books = d.books.map(b => b.id === id ? next : b);
      if (patch.owned == null && patch.exit_reason === undefined && patch.status === undefined) return null;
      const events = changePossession(previous, next, history, next.updated_at);
      d.shelf_events = [...d.shelf_events.filter(e => e.book_id !== id), ...events];
      return events;
    });
  }
  deleteBook(id: string) {
    return this.mutate((d) => {
      d.books = d.books.filter((b) => b.id !== id);
      d.stamps = d.stamps?.map(s => s.book_id === id ? {...s, book_id: undefined} : s);
      d.shelf_events = d.shelf_events.filter(e => e.book_id !== id);
      d.readings = d.readings.filter((r) => r.book_id !== id);
      d.quotes = d.quotes.filter((q) => q.book_id !== id);
    });
  }
  reorderBooks(ids: string[]) {
    const pos = new Map(ids.map((id, i) => [id, i + 1]));
    return this.mutate((d) => {
      d.books = d.books.map((b) => (pos.has(b.id) ? { ...b, shelf_position: pos.get(b.id)! } : b));
    });
  }
  insertReadings(rows: Reading[]) {
    return this.mutate((d) => {
      d.readings.push(...rows);
    });
  }
  updateReading(id: string, patch: Partial<Reading>) {
    return this.mutate((d) => {
      d.readings = d.readings.map((r) => (r.id === id ? { ...r, ...patch } : r));
    });
  }
  deleteReading(id: string) {
    return this.mutate((d) => {
      d.readings = d.readings.filter((r) => r.id !== id);
    });
  }
  insertQuotes(rows: Quote[]) {
    return this.mutate((d) => {
      d.quotes.push(...rows);
    });
  }
  deleteQuote(id: string) {
    return this.mutate((d) => {
      d.quotes = d.quotes.filter((q) => q.id !== id);
    });
  }
  restoreBooks(books: Book[], events: ShelfEvent[]) {
    return this.mutate(d => {
      d.books.push(...books);
      d.shelf_events.push(...events);
    });
  }
  deleteShelfEvent(id: string) {
    return this.mutate(d => {
      d.shelf_events = d.shelf_events.filter(e => e.id !== id);
    });
  }
  addShelfEvent(row: ShelfEvent) {
    return this.mutate(d => {
      if (d.shelf_events.some(e => e.id === row.id)) throw new Error('Movimentação já registrada');
      d.shelf_events.push(row);
    });
  }
  updateShelfEvent(id: string, patch: Pick<ShelfEvent, 'event_type' | 'occurred_at' | 'current_exit'>) {
    return this.mutate((d) => {
      d.shelf_events = d.shelf_events.map((event) => (event.id === id ? { ...event, ...patch } : event));
    });
  }
  async uploadCover(file: File) {
    const blob = await shrinkImage(file, 360);
    return await new Promise<string>((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => reject(new Error('Não consegui ler a imagem'));
      fr.readAsDataURL(blob);
    });
  }
}

/** Reduz a foto da capa antes de salvar (fotos de celular são enormes). */
async function shrinkImage(file: File, maxW: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Imagem inválida'));
      i.src = url;
    });
    const scale = Math.min(1, maxW / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao converter imagem'))), 'image/jpeg', 0.85)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

const url = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
// Chave pública: a nova "publishable" (sb_publishable_...) ou a antiga "anon"
const key = (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env?.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const backend: Backend = url && key ? new SupabaseBackend(createClient(url, key)) : new LocalBackend();
