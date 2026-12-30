import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Book } from '../lib/types';
import type { shelfStats } from '../lib/shelfEvents';
import { fmtNum } from '../lib/util';
import { useLibrary } from '../store/library';
import { Icon } from './Icon';
import { Globo, ShelfPlants } from './ShelfDecor';
import '../styles/storyShelf.css';

type Stats = ReturnType<typeof shelfStats>;
const series = [
  { key: 'purchased', label: 'Compras', color: 'var(--terracotta)' },
  { key: 'finished', label: 'Lidos', color: 'var(--moss)' },
  { key: 'released', label: 'Desapegos', color: 'var(--blue)' }
] as const;

function StoryDialog({ title, label, children, className = 'story-link', disabled = false }: {
  title: string; label: ReactNode; children: ReactNode; className?: string; disabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} disabled={disabled} aria-haspopup="dialog"
        onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
        {label}
        {!disabled && <Icon name="right" size={14} />}
      </button>
      <dialog ref={dialog} className="modal story-dialog" aria-label={title}
        onClose={() => setOpen(false)}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className="stack">
          <div className="row between">
            <h2>{title}</h2>
            <button className="icon-btn" aria-label="Fechar" onClick={() => dialog.current?.close()}>
              <Icon name="close" size={20} />
            </button>
          </div>
          {open && children}
        </div>
      </dialog>
    </>
  );
}

function BookTitles({ books }: { books: (Book | undefined)[] }) {
  const { base } = useLibrary();
  const [page, setPage] = useState(0);
  const start = page * 5;
  const end = Math.min(start + 5, books.length);
  return (
    <div className="story-titles">
      {books.slice(start, end).map((book, i) => book
        ? <Link key={i} to={base + '/livro/' + book.id}>{book.title}</Link>
        : <span key={i}>Livro fora do catálogo</span>)}
      {books.length > 5 && (
        <div className="row between">
          <button className="icon-btn" aria-label="Página anterior" disabled={!page} onClick={() => setPage(page - 1)}>
            <Icon name="back" size={16} />
          </button>
          <span aria-live="polite">{start + 1}–{end} de {books.length}</span>
          <button className="icon-btn" aria-label="Próxima página" disabled={end === books.length} onClick={() => setPage(page + 1)}>
            <Icon name="right" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export function ShelfHealth({ health }: { health: Stats['health'] }) {
  const { total, read, released, readAndReleased, abandoned, waiting } = health;
  if (!total) return null;
  const done = read + released + readAndReleased;
  const pct = Math.round(done * 100 / total);
  return (
    <section className="card stack">
      <div className="health-banner">
        <ShelfPlants />
        <span className="eyebrow">Saúde da estante hoje</span>
        <h2>{pct}% · {done === total ? 'Tudo em dia!' : pct >= 75 ? 'Estante em flor' : pct >= 50 ? 'Brotos à vista' : 'Hora de cultivar'}</h2>
        <p>Você leu ou passou adiante <b>{done} de {total}</b> livros.</p>
      </div>
      <div className="health-meter" role="meter" aria-label="Livros lidos ou passados adiante" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: done * 100 / total + '%' }} />
      </div>
      <div className="health-key">
        <span><b>{read}</b> Lidos na estante</span>
        <span><b>{readAndReleased}</b> Lidos que saíram</span>
        <span><b>{released}</b> Saíram sem leitura</span>
        <span><b>{total - done}</b> Aguardam leitura</span>
      </div>
      <StoryDialog title="Saúde da estante" label="Como funciona o termômetro?">
        <p>Consideramos todos os livros que você tem hoje e os que vendeu ou doou. O termômetro mostra a parcela que você já leu ou passou adiante. Cada título conta uma vez, mesmo se você leu e vendeu. O filtro de ano não altera essa medida.</p>
      </StoryDialog>
      {!!waiting.length && <StoryDialog title="Há um ano ou mais sem começar" label={`Há um ano ou mais sem começar (${waiting.length})`}>
        <p>Confira quais ainda despertam sua curiosidade. Só entram aqui livros com data de entrada conhecida.</p>
        <BookTitles books={waiting} />
      </StoryDialog>}
      {!!abandoned.length && <StoryDialog title="Vale retomar ou passar adiante?" label={`Abandonados (${abandoned.length})`}>
        <p>Se a história já não te interessa, que tal liberar espaço para outra?</p>
        <BookTitles books={abandoned} />
      </StoryDialog>}
    </section>
  );
}

function Timeline({ data, annual }: { data: Stats['chartData']; annual: boolean }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(0, ...data.flatMap(d => series.map(s => d[s.key])));
  if (!max) return null;
  const top = Math.ceil(max / 2) * 2;
  const point = selected == null ? null : data[selected];
  const describe = (d: typeof data[number]) => series.map(s => s.label + ' ' + d[s.key]).join(' · ');
  return (
    <div className="recap-timeline">
      <h3>{annual ? 'Ano a ano' : 'Mês a mês'}</h3>
      <div className="recap-legend">{series.map(s => <span key={s.key}><i style={{ background: s.color }} />{s.label}</span>)}</div>
      <div className="recap-plot">
        {[top, top / 2, 0].map((v, i) => <span key={v} style={{ bottom: (2 - i) * 50 + '%' }}>{v}</span>)}
        {data.map((d, i) => (
          <button key={d.label} aria-pressed={selected === i} aria-label={d.label + ' · ' + describe(d)}
            onClick={() => setSelected(selected === i ? null : i)}>
            {series.map(s => <i key={s.key} style={{ height: d[s.key] * 100 / top + '%', background: s.color }} />)}
            <small>{annual && data.length > 6 ? '’' + d.label.slice(-2) : d.label}</small>
          </button>
        ))}
      </div>
      <p className="tiny muted" aria-live="polite">{point ? point.label + ' · ' + describe(point) :
        'Selecione um ' + (annual ? 'ano' : 'mês') + ' para ver os números.'}</p>
    </div>
  );
}

export function StoryShelf({ stats, monthly }: { stats: Stats; monthly: Stats | null }) {
  const { books } = useLibrary();
  const byId = useMemo(() => new Map(books.map(b => [b.id, b])), [books]);
  const { counts, sales, peakMonths, peak, finished, ids } = stats;
  const delta = counts.purchased - finished;
  const rows = [stats.purchases, ids.finished, stats.releases];
  const max = Math.max(1, ...rows.map(list => list.length));
  const months = peakMonths.map(date => new Date(date + '-15T12:00:00').toLocaleDateString('pt-BR', {
    month: peakMonths.length > 2 ? 'short' : 'long', year: monthly ? undefined : 'numeric'
  }));
  const quiet = monthly?.chartData.filter(d => d.entries && !d.flow) ?? [];
  const difference = sales.read.length - sales.unread.length;
  const saleTitle = !difference ? 'Empate entre lidos e não lidos'
    : difference > 0 ? 'Você vendeu mais livros lidos' : 'Você vendeu mais livros não lidos';
  const sold = [
    { label: 'Lidos', list: sales.read, color: 'var(--moss)' },
    { label: 'Não lidos', list: sales.unread, color: 'var(--blue)' }
  ];
  const { pending, pendingPurchases } = stats;
  const showPurchases = counts.purchased > 0 || pending.length > 0;
  const waitingCount = counts.purchased ? pendingPurchases : pending.length;
  function titles(list: string[]) {
    return <BookTitles books={list.map(id => byId.get(id))} />;
  }
  return (
    <>
      <section className="card stack">
        <span className="eyebrow">Retrospectiva da estante</span>
        <h2>{!counts.purchased ? 'Sem compras registradas' : !delta ? 'Compras e leituras empataram' :
          delta > 0 ? 'Você comprou mais do que leu' : 'Você leu mais do que comprou'}</h2>
        <div>
          {series.map(({ key, label, color }, i) => (
            <StoryDialog key={key} className="recap-row" title={label} disabled={!rows[i].length}
              label={<>
                {label}
                <span><i style={{ width: rows[i].length * 100 / max + '%', background: color }} /></span>
                <b>{fmtNum(rows[i].length)}</b>
              </>}>
              {titles(rows[i])}
            </StoryDialog>
          ))}
        </div>
        <p className="small muted">Lidos são títulos concluídos enquanto estavam na estante. Desapegos somam vendas e doações.</p>
        {stats.previous && <p className="small">No mesmo período do ano anterior, você registrou <b>{stats.previous.purchased}</b> {stats.previous.purchased === 1 ? 'compra' : 'compras'} e <b>{stats.previous.sold + stats.previous.donated}</b> {stats.previous.sold + stats.previous.donated === 1 ? 'desapego' : 'desapegos'}.</p>}
        {!!(counts.added + counts.acquired) && <p className="tiny muted">Entradas sem origem informada ({counts.added + counts.acquired}) ficam fora das compras.</p>}
        <Timeline data={(monthly ?? stats).chartData} annual={!monthly} />
        {!monthly && stats.hasOlderYears && <p className="tiny muted">O gráfico mostra os 12 anos mais recentes com registros.</p>}
        {(monthly ?? stats).withoutMonth > 0 && <p className="tiny muted">Leituras sem mês entram apenas nos totais anuais e gerais.</p>}
        {!!quiet.length && <p className="small muted">Meses com entradas e sem leituras ou saídas · {quiet.map(d => d.label).join(', ')}</p>}
        {peak > 0 && <div className="recap-peak">
          <svg width="38" height="40" viewBox="0 0 38 40" fill="none" aria-hidden="true">
            <path d="M10 8H3q0 12 11 12M28 8h7q0 12-11 12M19 24v9M11 35h16" stroke="var(--wood-l)" strokeWidth="3" strokeLinecap="round" />
            <path d="M8 4h22q0 21-11 21T8 4" fill="var(--gold)" />
            <path d="m19 8 2 4 4 .5-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3 4-.5Z" fill="var(--paper)" />
          </svg>
          <div><b>{months.length > 1 ? 'Meses do desapego' : 'Mês do desapego'}</b>
            <p>{months.join(', ')} · {peak} {peak === 1 ? 'desapego' : 'desapegos'}{months.length > 1 && ' em cada mês'}</p>
          </div>
        </div>}
        {stats.hasHistory && <div className="row wrap">
          {!!stats.incoming && <StoryDialog title="Entradas" label={`Todas as entradas (${stats.incoming})`}>{titles(ids.entries)}</StoryDialog>}
          {!!stats.outgoing && <StoryDialog title="Saídas" label={`Todas as saídas (${stats.outgoing})`}>{titles(ids.exits)}</StoryDialog>}
        </div>}
      </section>
      {(!!counts.sold || showPurchases) && (
        <div className="collection-pair recap-pair">
          {!!counts.sold && <section className="card stack">
            <h2>{saleTitle}</h2>
            <div className="sale-chart">
              <div className="exit-ring" style={{
                background: `conic-gradient(${sold[0].color} ${100 * sales.read.length / counts.sold}%, ${sold[1].color} 0)`
              }}>
                <div><strong>{fmtNum(counts.sold)}</strong>{counts.sold === 1 ? 'venda' : 'vendas'}</div>
              </div>
              <div className="sale-options">
                {sold.map(({ label, list, color }) => (
                  <StoryDialog key={label} className="sale-option" title={`Vendidos · ${label}`} disabled={!list.length}
                    label={<>
                      <span><i className="sale-dot" style={{ background: color }} />{label}</span>
                      <strong>{fmtNum(list.length)} · {(list.length / counts.sold).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 })}</strong>
                    </>}>
                    {titles(list)}
                  </StoryDialog>
                ))}
              </div>
            </div>
          </section>}
          {showPurchases && <section className="card stack">
            <h2>{counts.purchased ? 'Compras e leituras pendentes' : 'Leituras pendentes'}</h2>
            <div className="purchase-flow">
              <div>
                <strong>{fmtNum(waitingCount)}
                  {!!counts.purchased && <small> de {fmtNum(counts.purchased)}</small>}
                </strong>
                <p>{counts.purchased ? 'Compras do período ainda na estante sem leitura concluída.' : 'Na estante, à espera de leitura.'}</p>
              </div>
              <span className="purchase-globe" aria-hidden="true"><Globo tone={0} /></span>
            </div>
            {!!pending.length && <StoryDialog title="Leituras pendentes" label={`Ver todas as leituras pendentes (${pending.length})`}>
              <p className="small muted">Inclui todas as entradas do período que continuam na estante sem leitura concluída.</p>
              <BookTitles books={pending} />
            </StoryDialog>}
          </section>}
        </div>
      )}
    </>
  );
}
