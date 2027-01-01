import { PassportHighlights } from '../components/PassportHighlights';
import { goalProgress, goalsByYear } from '../lib/goals';
import { SeriesRating } from '../components/SeriesRating';
import { canReadNext, isArchived, possession } from '../lib/shelfEvents';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { HangingPlant, PottedPlant } from '../components/Decor';
import { Icon, type IconName } from '../components/Icon';
import { Cover, Empty, Fav, Modal } from '../components/ui';
import { availableYears, shelfInsights, shelfProgress, yearStats, type OpenSeries, type VolumeState } from '../lib/stats';
import { FORMAT_SHORT, STATUS_LABEL, type Book } from '../lib/types';
import { fmtNum, fmtRating, norm } from '../lib/util';
import { useLibrary } from '../store/library';
import { appendQueueDate, queueChanges, readingQueue } from '../lib/readingQueue';
import { moveId, useDragReorder } from '../lib/useDragReorder';
import { readingProgress } from '../lib/progress';

const GENRE_COLORS = ['var(--moss-d)', 'var(--sage)', 'var(--wood)', 'var(--sand)', 'var(--blue)'];
const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const MONTH_INITIALS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function duration(months: number) {
  if (months < 12) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  const y = Math.round((months / 12) * 2) / 2;
  return `${String(y).replace('.', ',')} ${y === 1 ? 'ano' : 'anos'}`;
}

const VOL_LABEL: Record<VolumeState, string> = { lido: 'lido', lendo: 'lendo', parado: 'abandonado', estante: 'na estante', falta: 'falta' };

function Ring({ pct, label = 'lida', color = 'var(--leaf)' }: { pct: number; label?: string; color?: string }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring" role="img" aria-label={`${pct}% ${label}`}>
      <svg viewBox="0 0 110 110" width="118" height="118">
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--tan-2)" strokeWidth="12" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          transform="rotate(-90 55 55)"
          style={{ transition: 'stroke-dasharray 0.6s ease' }}
        />
      </svg>
      <div className="ring-label">
        <b>{pct}%</b>
        <span>{label}</span>
      </div>
    </div>
  );
}

function ShelfSummary({ shelf, insights, base, wishes }: {
  shelf: ReturnType<typeof shelfProgress>;
  insights: ReturnType<typeof shelfInsights>;
  base: string;
  wishes: number;
}) {
  const { read, unread, total, notStarted, inProgress } = shelf;
  const { pace, monthsToClear } = insights;
  const pct = unread ? Math.min(shelf.pct, 99) : 100;
  const milestone = [25, 50, 75, 100].find(n => n > pct) ?? 100;
  const remaining = Math.ceil(total * milestone / 100) - read;
  const filter = inProgress ? 'lendo' : notStarted ? 'nao_lido' : 'abandonado';
  const action = inProgress ? 'Continuar lendo' : notStarted ? 'Escolher uma leitura' : 'Revisitar abandonados';

  return (
    <section className="card ring-card" aria-label="Estante lida">
      <div className="shelf-summary">
        <div className="shelf-summary-progress">
          <Ring pct={pct} />
          <div>
            <span className="eyebrow">Estante lida</span>
            <strong>{fmtNum(read)} de {fmtNum(total)}</strong>
            <span>{unread ? `${fmtNum(unread)} por ler` : 'Tudo lido!'}</span>
            {!!inProgress && <span> · {fmtNum(inProgress)} em leitura</span>}
          </div>
        </div>
        <div className="shelf-summary-numbers">
          <div>
            <span><Icon name="readings" size={16} /> Ritmo atual</span>
            <strong>{fmtRating(pace)}</strong>
            {pace === 1 ? 'livro por mês' : 'livros por mês'}
          </div>
          <div>
            <span><Icon name="flag" size={16} /> Previsão</span>
            <strong>{!unread ? 'Concluída' : monthsToClear ? duration(monthsToClear) : '—'}</strong>
            {!unread ? 'Estante toda lida' : monthsToClear ? 'para ler o restante' : 'Sem leituras no ano'}
          </div>
        </div>
        <div className="shelf-milestone">
          <div>
            <span className="eyebrow">{unread ? 'Próximo marco' : 'Estante completa'}</span>
            <b>{unread
              ? `${remaining === 1 ? 'Falta 1 livro' : 'Faltam ' + fmtNum(remaining) + ' livros'} para chegar a ${milestone}%`
              : 'Todos os livros da estante foram lidos!'}</b>
            {!!unread && <Link to={base + '/estante?f=' + filter}>{action} <Icon name="right" size={13} /></Link>}
            {!unread && !!wishes && <Link to={base + '/estante?f=desejo'}>Lista de desejos ({wishes}) <Icon name="right" size={13} /></Link>}
          </div>
          <PottedPlant size={46} />
        </div>
      </div>
    </section>
  );
}

function Kpi({ icon, value, label, bg, fg }: { icon: IconName; value: string; label: string; bg: string; fg: string }) {
  return (
    <div className="kpi" style={{ background: bg }}>
      <span className="kpi-ico" style={{ color: fg }}>
        <Icon name={icon} size={18} />
      </span>
      <b>{value}</b>
      <span className="tiny muted">{label}</span>
    </div>
  );
}

function PickCard({ book, reason, base }: { book: Book; reason?: string; base: string }) {
  return (
    <Link to={`${base}/livro/${book.id}`} className="pick">
      <Cover book={book} width={80} />
      <span className="serif pick-t">{book.title}</span>
      {book.author && <span className="pick-a">{book.author}</span>}
      {reason && <span className="pick-why">{reason}</span>}
    </Link>
  );
}

function NextReads() {
  const { books, canEdit, base, updateBook } = useLibrary();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(50);
  const available = books.filter(canReadNext);
  const queued = readingQueue(books);
  const [savingOrder, setSavingOrder] = useState<string[] | null>(null);
  const sortable = canEdit && queued.length > 1;
  const ordered = savingOrder
    ? [...queued].sort((a, b) => savingOrder.indexOf(a.id) - savingOrder.indexOf(b.id))
    : queued;

  async function reorder(id: string, order: string[]) {
    const changes = queueChanges(queued, id, order.indexOf(id));
    if (!changes.length || busy) return;
    setBusy(true);
    setSavingOrder(order);
    try {
      for (const change of changes) await updateBook(change.id, { queued_at: change.queued_at });
    } catch {
      // A biblioteca já exibe o erro. Volta à ordem salva.
    } finally {
      setSavingOrder(null);
      setBusy(false);
    }
  }

  const drag = useDragReorder(sortable && !busy, (id, target) => {
    reorder(id, moveId(queued.map(book => book.id), id, target));
  }, '.cover');

  if (!canEdit && !queued.length) return null;

  const search = norm(query);
  const matches = open ? available
    .filter((b) => !b.queued_at)
    .filter((b) => !search || norm(b.title).includes(search) || norm(b.author).includes(search))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')) : [];

  async function toggle(book: Book) {
    setBusy(true);
    try {
      await updateBook(book.id, { queued_at: book.queued_at ? null : appendQueueDate(queued) });
      setOpen(false);
    } catch {
      // A biblioteca já exibe o erro. Mantém a busca para tentar novamente.
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby="next-reads">
      <div className="row between wrap">
        <div>
          <h2 className="eyebrow" id="next-reads">Próximas leituras</h2>
          {sortable && <span className="tiny muted">Arraste as capas para mudar a ordem.</span>}
        </div>
        {canEdit && (
          <button className="btn btn-sm" disabled={busy} onClick={() => { setQuery(''); setLimit(50); setOpen(true); }}>
            <Icon name="plus" size={16} /> Escolher livro
          </button>
        )}
      </div>
      {queued.length ? (
        <div className="next-books" aria-busy={busy} title={sortable ? 'Arraste a capa ou use Alt + ← ou → para mover o livro' : undefined}>
          {ordered.map((book, index) => (
            <div key={book.id}
              className={`next-book${sortable ? ' sortable' : ''}${drag.dragId === book.id ? ' drag-src' : ''}${
                drag.over?.id === book.id ? (drag.over.after ? ' drop-after' : ' drop-before') : ''}`}
              {...(sortable ? drag.itemProps(book.id) : {})}
              onKeyDown={e => {
                if (!sortable || busy || !e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                e.preventDefault();
                const after = e.key === 'ArrowRight';
                const target = queued[index + (after ? 1 : -1)];
                if (target) reorder(book.id, moveId(queued.map(b => b.id), book.id, { id: target.id, after }));
              }}>
              <PickCard book={book} base={base} />
              {canEdit && (
                <button className="icon-btn" disabled={busy} aria-label={`Remover ${book.title} das próximas leituras`} onClick={() => toggle(book)}>
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <span className="small muted">Escolha os livros que quer ler depois. Quando começar a ler um deles, ele sai desta lista.</span>
      )}
      {canEdit && open && (
        <Modal title="Escolher próxima leitura" onClose={() => setOpen(false)}>
          <div className="stack">
            <input className="input" type="search" autoFocus aria-label="Buscar por título ou autor" placeholder="Buscar por título ou autor" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(50); }} />
            <div className="stack next-results">
              {matches.slice(0, limit).map((book) => (
                <button key={book.id} className="book-row" disabled={busy} onClick={() => toggle(book)}>
                  <Cover book={book} width={38} />
                  <span className="stack grow" style={{ gap: 4 }}>
                    <span className="t">{book.title}</span>
                    <span className="small muted">{book.author && `${book.author} · `}{STATUS_LABEL[book.status]}</span>
                  </span>
                  <Icon name="plus" size={18} />
                </button>
              ))}
              {matches.length > limit && <button className="btn btn-sm" onClick={() => setLimit(limit + 50)}>Ver mais livros</button>}
              {!matches.length && <span className="small muted">{search ? 'Nenhum livro disponível para essa busca.' : 'Não há mais livros para escolher. Só aparecem livros da sua estante que você ainda não começou ou abandonou.'}</span>}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

function SagaRow({ o, base }: { o: OpenSeries; base: string }) {
  const missing = o.missing.length;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row between" style={{ gap: 8 }}>
        <b className="small">{o.name}</b>
        <span className="saga-count">
          {o.read}
          {o.total ? <span>/{o.total}</span> : <span> lidos</span>}
        </span>
      </div>
      {o.rating && <SeriesRating rating={o.rating} />}
      <div className="vol-strip" role="img" aria-label={o.volumes.map((v, i) => `volume ${i + 1}: ${VOL_LABEL[v]}`).join(', ')}>
        {o.volumes.map((v, i) => (
          <i key={i} className={v} title={`Vol. ${i + 1} · ${VOL_LABEL[v]}`} />
        ))}
      </div>
      {(o.next || missing > 0) && (
        <span className="tiny muted">
          {o.next && (
            <>
              Próximo:{' '}
              <Link to={`${base}/livro/${o.next.id}`} style={{ fontWeight: 700 }}>
                {o.next.title}
              </Link>
              {o.next.status === 'abandonado' && ' (retomar)'}
            </>
          )}
          {o.next && missing > 0 && ' · '}
          {missing > 0 && (missing <= 3 ? `falta${missing === 1 ? '' : 'm'} vol. ${o.missing.join(', ').replace(/, (\d+)$/, ' e $1')}` : `${missing} volumes faltando`)}
        </span>
      )}
    </div>
  );
}

function StatCard({ icon, value, label, bg, fg }: { icon: IconName; value: string; label: string; bg: string; fg: string }) {
  return (
    <div className="card stat">
      <div className="ico" style={{ background: bg, color: fg }}>
        <Icon name={icon} size={18} />
      </div>
      <span className="num">{value}</span>
      <span className="small muted">{label}</span>
    </div>
  );
}

export default function Home() {
  const { books, readings, profile, canEdit, displayName, siteTitle, base, today } = useLibrary();
  const thisYear = today.getFullYear();
  const years = useMemo(() => availableYears(readings, thisYear), [readings, thisYear]);
  const [selectedYear, setYear] = useState<number | null>(null);
  const year = selectedYear ?? thisYear;
  const s = useMemo(() => yearStats(year, books, readings), [year, books, readings]);
  const reading = books.filter((b) => !isArchived(b) && b.status === 'lendo');
  const totals = useMemo(() => {
    const result = { na_estante: 0, read: 0, desejo: 0, sem_posse: 0, vendido: 0, doado: 0 };
    for (const book of books) {
      result[isArchived(book) ? book.exit_reason : possession(book)]++;
      if (book.status === 'lido') result.read++;
    }
    return result;
  }, [books]);
  const shelfPct = useMemo(() => shelfProgress(books), [books]);
  const insights = useMemo(() => shelfInsights(books, readings, today), [books, readings, today]);
  const fromShelf = shelfPct.notStarted + shelfPct.abandoned > 0;
  const picks = fromShelf ? insights.suggestions : insights.wishSuggestions;
  const goal = goalsByYear(profile, thisYear)[thisYear];
  const goalInfo = goal && year === thisYear ? goalProgress(goal, s.books, today) : null;
  const maxMonth = Math.max(1, ...s.months);
  const activeMonths = s.months.filter((n) => n > 0).length;
  const bestMonth = s.months.indexOf(Math.max(...s.months));
  const monthsSoFar = year === thisYear ? today.getMonth() + 1 : 12;
  const genreTotal = s.genres.reduce((a, g) => a + g.n, 0);
  const topGenres = s.genres.slice(0, GENRE_COLORS.length);
  const dateLabel = today.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page">
      <header className="page-head" style={{ minHeight: 120, alignItems: 'flex-start' }}>
        <div style={{ paddingRight: 110 }}>
          <span className="eyebrow">{dateLabel}</span>
          <h1 style={{ marginTop: 4 }}>{canEdit ? `${greeting()}, ${displayName}` : siteTitle}</h1>
          <p className="sub" style={{ margin: '4px 0 0' }}>
            {profile?.bio || (canEdit ? 'Seu recanto de leitura' : `O que ${displayName} anda lendo`)}
          </p>
          {canEdit && (
            <Link to={base + '/habitos'} className="btn btn-sm" style={{ marginTop: 10 }}>
              <Icon name="calendar" size={17} /> Hábitos de leitura
            </Link>
          )}
        </div>
        <HangingPlant style={{ position: 'absolute', right: -6, top: -28 }} />
      </header>

      <PassportHighlights />
      {books.length === 0 ? (
        <Empty
          action={
            canEdit && (
              <div className="row wrap" style={{ justifyContent: 'center' }}>
                <Link to={`${base}/adicionar`} className="btn btn-primary">
                  <Icon name="plus" /> Adicionar livro
                </Link>
                <Link to={`${base}/importar`} className="btn">
                  <Icon name="upload" /> Importar planilha
                </Link>
              </div>
            )
          }
        >
          {canEdit ? 'Sua estante ainda está vazia. Comece adicionando um livro ou importando do Notion, Goodreads…' : 'Nenhum livro por aqui ainda.'}
        </Empty>
      ) : (
        <>
          <section className="home-section" aria-labelledby="sec-estante">
            <div className="section-head">
              <div className="stack" style={{ gap: 2 }}>
                <span className="eyebrow">Visão geral</span>
                <h2 id="sec-estante">{canEdit ? 'Sua estante' : 'A estante'}</h2>
                <span className="small muted">
                  <b>{totals.na_estante}</b> na estante · <b>{totals.read}</b> lidos no total · <b>{totals.desejo}</b> na lista de desejos ·{' '}
                  <Link to={`${base}/estante?f=vendido`}><b>{totals.vendido}</b> vendidos</Link> ·{' '}
                  <Link to={`${base}/estante?f=doado`}><b>{totals.doado}</b> doados</Link>
                </span>
                <Link className="small" to={`${base}/estatisticas?aba=estante`}>Ver evolução da estante</Link>
              </div>
            </div>

            <div className={`estante-top${reading.length > 0 && shelfPct.total > 0 ? ' two' : ''}`}>
              {reading.length > 0 && (
                <section className="card stack" style={{ gap: 14 }}>
                  <div className="row between">
                    <span className="eyebrow">Lendo agora</span>
                    <Link to={`${base}/estante?f=lendo`} className="small" style={{ fontWeight: 700, textDecoration: 'none' }}>
                      {reading.length > 3 ? `ver todos (${reading.length})` : 'ver todos'}
                    </Link>
                  </div>
                  <div className="now-list">
                    {reading.slice(0, 3).map((b) => {
                      const active = readings.find((r) => r.book_id === b.id && r.status === 'lendo');
                      const prog = readingProgress(b, active?.format);
                      return (
                        <Link key={b.id} to={`${base}/livro/${b.id}`} className="book-row">
                          <Cover book={b} width={58} />
                          <div className="stack grow" style={{ gap: 5 }}>
                            <span className="t">{b.title}</span>
                            <span className="small muted">
                              {b.author ?? 'Autor desconhecido'}
                              {active?.format ? ` · ${FORMAT_SHORT[active.format]}` : ''}
                            </span>
                            <div className="progress" style={{ height: 8 }}>
                              <div style={{ width: `${prog.pct ?? 0}%` }} />
                            </div>
                            <span className="tiny" style={{ fontWeight: 700, color: 'var(--bark)' }}>
                              {prog.label}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
              {shelfPct.total > 0 && (
                <ShelfSummary shelf={shelfPct} insights={insights} base={base} wishes={totals.desejo} />
              )}
            </div>

            {totals.na_estante > 0 && <NextReads />}

            {(picks.length > 0 || insights.openSeries.length > 0) && (
              <section className={`card insights-grid${picks.length > 0 && insights.openSeries.length > 0 ? ' two' : ''}`}>
                {picks.length > 0 && (
                  <div className="stack pick-col">
                    <span className="eyebrow">{fromShelf ? 'Sugestões da estante' : 'Da lista de desejos'}</span>
                    <div className="pick-grid">
                      {picks.map((p) => (
                        <PickCard key={p.book.id} {...p} base={base} />
                      ))}
                    </div>
                    <Link to={`${base}/estante?f=${shelfPct.notStarted > 0 ? 'nao_lido' : fromShelf ? 'abandonado' : 'desejo'}`} className="pick-more">
                      {shelfPct.notStarted > 0
                        ? `ver os ${shelfPct.notStarted} não lidos`
                        : fromShelf
                          ? `ver ${shelfPct.abandoned === 1 ? 'o abandonado' : `os ${shelfPct.abandoned} abandonados`}`
                          : 'ver lista de desejos'}{' '}
                      →
                    </Link>
                  </div>
                )}
                {insights.openSeries.length > 0 && (
                  <div className="stack">
                    <div className="row between wrap" style={{ gap: 8 }}>
                      <span className="eyebrow">Sagas em aberto ({fmtNum(insights.openSeries.length)})</span>
                      <div className="vol-legend">
                        {(Object.keys(VOL_LABEL) as VolumeState[]).map((k) => (
                          <span key={k}>
                            <i className={k} /> {VOL_LABEL[k]}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="stack" style={{ gap: 14 }}>
                      {insights.openSeries.slice(0, 3).map((o) => (
                        <SagaRow key={o.name} o={o} base={base} />
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </section>

          <section className="home-section" aria-labelledby="sec-ano">
            <div className="section-head">
              <div className="stack" style={{ gap: 2 }}>
                <span className="eyebrow">Por ano</span>
                <h2 id="sec-ano">{canEdit ? 'Seu ano em livros' : 'O ano em livros'}</h2>
              </div>
              <label className="row small year-pick" style={{ gap: 6 }}>
                <span className="muted">Ano</span>
                <select className="select" style={{ width: 'auto', minHeight: 40, padding: '6px 10px' }} value={year} onChange={(e) => setYear(Number(e.target.value) === thisYear ? null : Number(e.target.value))}>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid-stats">
              <StatCard icon="book" value={String(s.books)} label="livros lidos" bg="var(--sage-l)" fg="var(--moss)" />
              <StatCard icon="pages" value={fmtNum(s.pages)} label="páginas" bg="var(--wood-soft)" fg="var(--wood)" />
              <StatCard icon="leaf" value={s.avgRating == null ? '—' : fmtRating(Math.round(s.avgRating * 10) / 10)} label="nota média" bg="var(--gold-soft)" fg="var(--gold-d)" />
              <StatCard icon="user" value={String(s.authors)} label={s.authors === 1 ? 'autor' : 'autores'} bg="var(--blue-soft)" fg="var(--blue-d)" />
            </div>

            {!(goal && year === thisYear) && canEdit && year === thisYear && (
              <Link to={`${base}/metas`} className="card flat row" style={{ textDecoration: 'none', color: 'var(--ink)' }}>
                <Icon name="flag" /> <span className="grow">Defina uma meta de leitura para {year}</span> <Icon name="back" size={18} className="flip" />
              </Link>
            )}

            {goalInfo && (
              <section className="card stack ring-card" style={{ gap: 14 }}>
                <div className="row">
                  <span className="eyebrow grow">Meta de {year}</span>
                  <Link className="small" to={base + '/metas'}>Ver metas</Link>
                </div>
                <div className="shelf-body">
                  <Ring pct={Math.min(100, goalInfo.pct)} label="da meta" color="var(--moss)" />
                  <div className="kpis four">
                    <Kpi icon="book" value={String(s.books)} label={`de ${goal} livros`} bg="var(--sage-l)" fg="var(--moss)" />
                    <Kpi
                      icon="flag"
                      value={goalInfo.left === 0 ? 'Batida!' : String(goalInfo.left)}
                      label={goalInfo.left === 0 ? 'meta concluída' : goalInfo.left === 1 ? 'livro faltando' : 'livros faltando'}
                      bg="var(--wood-soft)"
                      fg="var(--wood)"
                    />
                    <Kpi
                      icon="readings"
                      value={goalInfo.left === 0 ? `${fmtRating(Math.round(insights.pace * 10) / 10)}` : fmtRating(Math.ceil(goalInfo.perMonth * 10) / 10)}
                      label={goalInfo.left === 0 ? 'livros por mês' : 'por mês até dezembro'}
                      bg="var(--gold-soft)"
                      fg="var(--gold-d)"
                    />
                    <Kpi
                      icon="leaf"
                      value={`~${goalInfo.projection}`}
                      label="previsão no ritmo atual"
                      bg="var(--blue-soft)"
                      fg="var(--blue-d)"
                    />
                  </div>
                </div>
                {goalInfo.left > 0 && (
                  <span className={`tip${goalInfo.behind > 0 ? ' warn' : ''}`}>
                    <Icon name={goalInfo.behind > 0 ? 'flag' : 'check'} size={16} />
                    {goalInfo.behind > 0
                      ? `${goalInfo.behind} ${goalInfo.behind === 1 ? 'livro' : 'livros'} atrás do ritmo da meta`
                      : 'Você está no ritmo da meta'}
                  </span>
                )}
              </section>
            )}

            <div className="home-grid">
              <section className="card stack">
                <h2 style={{ fontSize: 19 }}>Gêneros em {year}</h2>
                {topGenres.length ? (
                  <>
                    <div className="stack-bar" role="img" aria-label={topGenres.map((g) => `${g.name} ${g.n}`).join(', ')}>
                      {topGenres.map((g, i) => (
                        <div key={g.name} style={{ flex: g.n, background: GENRE_COLORS[i] }} />
                      ))}
                    </div>
                    <div className="legend">
                      {topGenres.map((g, i) => (
                        <div key={g.name}>
                          <i style={{ background: GENRE_COLORS[i] }} />
                          <span className="grow">{g.name}</span>
                          <b style={{ color: 'var(--bark)' }}>{Math.round((g.n / genreTotal) * 100)}%</b>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="small muted" style={{ margin: 0 }}>Adicione gêneros aos livros pra ver esse gráfico.</p>
                )}
                <hr className="divider" />
                <span className="eyebrow">Como você leu</span>
                <div className="fmt-boxes">
                  <div style={{ background: '#F1E4D3' }}>
                    <Icon name="book" size={20} />
                    <b>{s.formats.fisico}</b>
                    <span className="tiny muted">Físico</span>
                  </div>
                  <div style={{ background: '#E3E8D5' }}>
                    <Icon name="kindle" size={20} />
                    <b>{s.formats.kindle}</b>
                    <span className="tiny muted">Kindle</span>
                  </div>
                  <div style={{ background: '#E2EAEC' }}>
                    <Icon name="audio" size={20} />
                    <b>{s.formats.audiobook}</b>
                    <span className="tiny muted">Audiobook</span>
                  </div>
                </div>
                {s.formats.nd > 0 && <span className="tiny muted">{s.formats.nd} sem formato informado</span>}
              </section>

              <section className="card stack month-card">
                <h2 style={{ fontSize: 19 }}>Livros por mês</h2>
                <div className="bars" role="img" aria-label={`Livros terminados por mês em ${year}: ${s.months.join(', ')}`}>
                  {s.months.map((n, i) => (
                    <div className="bar" key={i}>
                      {n > 0 && <span style={{ fontSize: 10 }}>{n}</span>}
                      <i className={n === 0 ? 'zero' : year === thisYear && i === today.getMonth() ? 'now' : ''} style={{ height: `calc((100% - 40px) * ${n / maxMonth})` }} />
                      <span>{MONTH_INITIALS[i]}</span>
                    </div>
                  ))}
                </div>
                {s.books > 0 && (
                  <div className="month-sum">
                    <div>
                      <b>{MONTH_NAMES[bestMonth]}</b>
                      <span className="tiny muted">melhor mês · {s.months[bestMonth]}</span>
                    </div>
                    <div>
                      <b>{fmtRating(Math.round((s.books / monthsSoFar) * 10) / 10)}</b>
                      <span className="tiny muted">média por mês</span>
                    </div>
                    <div>
                      <b>
                        {activeMonths}
                        <small>/{monthsSoFar}</small>
                      </b>
                      <span className="tiny muted">meses com leitura</span>
                    </div>
                  </div>
                )}
              </section>

              {(s.best || s.topAuthors.length > 0 || s.longest) && (
                <section className="card stack span-2">
                  <div className="row between wrap" style={{ gap: 8 }}>
                    <h2 style={{ fontSize: 19 }}>Destaques de {year}</h2>
                    {s.abandoned > 0 && (
                      <span className="pick-tag">
                        {s.abandoned} {s.abandoned === 1 ? 'abandonado' : 'abandonados'} · tudo bem!
                      </span>
                    )}
                  </div>
                  <div className="hl-grid">
                    {s.best && (
                      <Link to={`${base}/livro/${s.best.book.id}`} className={`hl-tile${s.best && s.longest ? '' : ' wide'}`} style={{ background: '#F6E9C9' }}>
                        <Cover book={s.best.book} width={96} />
                        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                          <span className="eyebrow">Melhor nota</span>
                          <span className="serif hl-t">{s.best.book.title}</span>
                          {s.best.book.author && <span className="small muted hl-a">{s.best.book.author}</span>}
                          <span className="small hl-m row" style={{ gap: 6 }}>
                            {fmtRating(s.best.rating)} estrelas
                            {s.finished.some((r) => r.book_id === s.best!.book.id && r.favorite) && <Fav size={14} />}
                          </span>
                        </div>
                      </Link>
                    )}
                    {s.longest && (
                      <Link to={`${base}/livro/${s.longest.id}`} className={`hl-tile${s.best && s.longest ? '' : ' wide'}`} style={{ background: '#F1E4D3' }}>
                        <Cover book={s.longest} width={96} />
                        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                          <span className="eyebrow">Mais longo</span>
                          <span className="serif hl-t">{s.longest.title}</span>
                          {s.longest.author && <span className="small muted hl-a">{s.longest.author}</span>}
                          <span className="small hl-m">{fmtNum(s.longest.pages ?? 0)} páginas</span>
                        </div>
                      </Link>
                    )}
                    {s.topAuthors.length > 0 && (
                      <div className="hl-authors">
                        <span className="eyebrow">Autores mais lidos</span>
                        {s.topAuthors.map((a) => (
                          <div key={a.name} className="hl-author">
                            <div className="row between" style={{ gap: 8 }}>
                              <span className="small" style={{ fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
                              <span className="tiny muted" style={{ flexShrink: 0 }}>
                                {a.n} {a.n === 1 ? 'livro' : 'livros'}
                              </span>
                            </div>
                            <div className="progress" style={{ height: 6 }}>
                              <div style={{ width: `${(a.n / s.topAuthors[0].n) * 100}%`, background: 'var(--sage)' }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
