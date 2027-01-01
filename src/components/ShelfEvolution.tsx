import { ShelfHealth, StoryShelf } from './StoryShelf';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { shelfProgress } from '../lib/stats';
import { eventMonth, shelfStats } from '../lib/shelfEvents';
import { fmtNum } from '../lib/util';
import { useLibrary } from '../store/library';
import { ChipGroup } from './ui';
import { PottedPlant } from './Decor';
import '../styles/shelfProfile.css';

type Stats = ReturnType<typeof shelfStats>;
const percent = (n: number, total: number) => total ? Math.round(n * 100 / total) : 0;
const signed = (n: number) => (n > 0 ? '+' : '') + fmtNum(n);

function ShelfArt() {
  return (
    <div className="collection-art" aria-hidden="true">
      <PottedPlant size={52} />
      <svg viewBox="0 0 180 134" fill="none">
        <path d="M17 37h16m-8-8v16M142 16h10m-5-5v10" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="166" cy="49" r="2" fill="var(--gold)"/>
        {['var(--wood-l)', 'var(--gold)', 'var(--moss)', 'var(--sage)', 'var(--wood)'].map((color, i) => (
          <g key={color} transform={`translate(${14 + i * 18} 115) rotate(${i === 4 ? 13 : 0})`}>
            <rect y={-[56,72,63,84,70][i]} width="17" height={[56,72,63,84,70][i]} rx="3" fill={color}/>
            <path d="M3 -8h11M3 -12h11M8 -23v-22" stroke="var(--paper)" opacity=".8" strokeWidth="2"/>
          </g>
        ))}
        <rect x="108" y="103" width="60" height="12" rx="3" fill="var(--wood)"/>
        <rect x="112" y="91" width="52" height="12" rx="3" fill="var(--gold)"/>
        <path d="M117 97h44m-49 12h53" stroke="var(--paper)" strokeWidth="5"/>
        <rect x="3" y="115" width="174" height="7" rx="3" fill="var(--sand)"/>
        <path d="M12 123h156" stroke="var(--ink)" strokeWidth="3" opacity=".35"/>
      </svg>
    </div>
  );
}

function Breakdown({ stats, entries }: { stats: Stats; entries: boolean }) {
  const { counts, previous } = stats;
  const total = entries ? stats.incoming : stats.outgoing;
  const rows = entries ? [
    { label: 'Compras', color: 'var(--terracotta)', value: counts.purchased, before: previous?.purchased },
    { label: 'Presentes', color: 'var(--moss-d)', value: counts.gift, before: previous?.gift },
    { label: 'Origem não informada', color: 'var(--sage)', value: counts.added + counts.acquired }
  ] : [
    { label: 'Doações', color: 'var(--moss-d)', value: counts.donated, before: previous?.donated },
    { label: 'Vendas', color: 'var(--blue)', value: counts.sold, before: previous?.sold },
    { label: 'Outras saídas', color: 'var(--sand)', value: counts.removed }
  ];
  const first = 100 * rows[0].value / (total || 1);
  const second = 100 * rows[1].value / (total || 1);
  return (
    <section className="card stack">
      <h2>{entries ? 'Como chegaram?' : 'Para onde foram?'}</h2>
      <div className="exit-ring" aria-hidden="true" style={{
        background: total ? `conic-gradient(${rows[0].color} ${first}%, ${rows[1].color} 0 ${first + second}%, ${rows[2].color} 0)` : 'var(--tan)'
      }}>
        <div><strong>{fmtNum(total)}</strong>{entries ? (total === 1 ? 'entrada' : 'entradas') : (total === 1 ? 'saída' : 'saídas')}</div>
      </div>
      <div className="exit-key">
        {rows.map(({label, value, before, color}) => (
          <span key={label}><i aria-hidden="true" style={{ background: color }} />{label}<b>{fmtNum(value)}</b>
            {before != null && <small>{value === before ? 'igual' : signed(value - before)}</small>}
          </span>
        ))}
      </div>
      <p className="small muted">{!total ? (entries ? 'Nenhuma entrada registrada.' : 'Nenhuma saída registrada.') :
        entries ? `Presentes representam ${percent(counts.gift, total)}% das entradas.` :
          `Vendas representam ${percent(counts.sold, total)}% das saídas e doações, ${percent(counts.donated, total)}%.`}</p>
    </section>
  );
}

export function ShelfEvolution() {
  const { books, readings, shelf_events: events, canEdit, base, today: now } = useLibrary();
  const today = eventMonth(now.toISOString());
  const year = Number(today.slice(0, 4));
  const years = useMemo(() => {
    const values = new Set([year]);
    for (const event of events) {
      const date = eventMonth(event.occurred_at);
      if (date && date <= today) values.add(Number(date.slice(0, 4)));
    }
    for (const r of readings) {
      const y = r.finished_at ? Number(r.finished_at.slice(0, 4)) : r.year;
      if (r.status === 'lido' && y && y <= year) values.add(y);
    }
    return [...values].sort((a, b) => b - a);
  }, [events, readings, today, year]);
  const [selected, setFilter] = useState<string | null>(null);
  const filter = selected ?? String(year);
  const period = filter === 'all' ? 'all' : Number(filter);
  const stats = useMemo(() => shelfStats(events, period, today, books, readings), [events, period, today, books, readings]);
  const { counts, incoming, outgoing, net, balance, hasHistory } = stats;
  const singleYear = period === 'all' && stats.chartData.length === 1 ? Number(stats.chartData[0].label) : null;
  const monthly = useMemo(() => singleYear ? shelfStats(events, singleYear, today, books, readings) : null, [events, singleYear, today, books, readings]);
  const shelf = useMemo(() => shelfProgress(books), [books]);
  const current = shelf.total;
  const groups = [
    { label: 'Lidos', value: shelf.read, color: 'var(--moss)' },
    { label: 'Em leitura', value: shelf.inProgress, color: 'var(--blue)' },
    { label: 'Não iniciados', value: shelf.notStarted, color: 'var(--sage)' },
    { label: 'Abandonados', value: shelf.abandoned, color: 'var(--wood)' }
  ];
  const totalLabel = `${fmtNum(current)} ${current === 1 ? 'livro' : 'livros'} na estante hoje`;
  const hasBaseline = period === 'all' && counts.legacy > 0;
  const title = !hasHistory ? totalLabel : net > 0 ? 'Estante em crescimento' :
    net < 0 ? 'Fase de desapego' : 'Estante em equilíbrio';
  return (
    <div className="collection-profile stack">
      <ChipGroup scroll label="Período da estante" value={filter} onChange={value => setFilter(value === String(year) ? null : value)}
        options={[{ label: 'Geral', value: 'all' }, ...years.map(y => ({ label: String(y), value: String(y) }))]} />
      <section className="card collection-hero">
        <div className="collection-intro">
          <div>
            <span className="eyebrow">Perfil da estante · {period === 'all' ? 'Geral' : period}</span>
            <h2>{title}</h2>
            <p>{hasHistory ? totalLabel : hasBaseline ? 'O acervo legado é o ponto de partida da estante.' : period === 'all' ? 'Ainda não há entradas ou saídas com data.' : `Nenhuma movimentação registrada em ${period}.`}</p>
          </div>
          <ShelfArt />
        </div>
        {hasHistory || hasBaseline ? (
          <div className="collection-numbers">
            {hasBaseline && <div className="collection-legacy"><b>{fmtNum(counts.legacy)}</b>Legado</div>}
            <div className="collection-incoming"><b>{fmtNum(incoming)}</b>Entradas</div>
            <div className="collection-outgoing"><b>{fmtNum(outgoing)}</b>Saídas</div>
            <div className="collection-balance"><b>{period === 'all' ? fmtNum(balance) : signed(net)}</b>Saldo</div>
          </div>
        ) : (
          <div className="collection-guide">
            <p>
              {period !== 'all' && 'O acervo inicial aparece em Geral. '}
              {canEdit && current > 0 ? <>Para incluir uma data, abra o <b>Histórico da estante</b> na ficha do livro.</> :
                'O gráfico aparece quando há movimentações com data no período.'}
            </p>
            <Link to={base + '/estante'} className="btn btn-sm">Ver estante</Link>
          </div>
        )}
      </section>
      <ShelfHealth health={stats.health} />
      {(hasHistory || stats.finished > 0) && (
        <>
          <StoryShelf key={filter} stats={stats} monthly={period === 'all' ? monthly : stats} />
          {stats.previous && typeof period === 'number' && (
            <p className="small muted">Variação das quantidades em relação ao mesmo período de {period - 1}, até {new Date(2020, stats.comparisonMonth - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })}.</p>
          )}
          <div className="collection-pair">
            <Breakdown stats={stats} entries />
            <Breakdown stats={stats} entries={false} />
          </div>
        </>
      )}
      {current > 0 && (
        <section className="card stack">
          <div className="row between wrap">
            <h2>Acervo atual</h2>
            <strong>{shelf.pct}% lido</strong>
          </div>
          <div className="collection-split" aria-hidden="true">
            {groups.map(g => <i key={g.label} style={{ flex: g.value, background: g.color }} />)}
          </div>
          <dl className="collection-key">
            {groups.map(g => (
              <div key={g.label}>
                <dt><i aria-hidden="true" style={{ background: g.color }} />{g.label}</dt>
                <dd>{fmtNum(g.value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
