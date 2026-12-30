import '../styles/readerProfile.css';
import { PottedPlant, Vine } from './Decor';
import { Tile, Columns } from './ProfileCharts';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { availableYears, readerProfile, SIZE_LABELS, type AxisKey, type Period, type ProfileAxis } from '../lib/stats';
import { FORMAT_SHORT, type Book, type ReadingFormat } from '../lib/types';
import { fmtNum, fmtRating, readingYear } from '../lib/util';
import { useLibrary } from '../store/library';
import { Icon, type IconName } from './Icon';
import { ChipGroup, Cover, Empty, Fav } from './ui';

/** cor do período escolhido (destaque) e do histórico geral (comparação, só contorno) */
const C_MAIN = '#4F6B47';
const C_CMP = '#B07B4A';

const fmt1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const plural = (n: number, one: string, many: string) => `${fmtNum(n)} ${n === 1 ? one : many}`;

/* ---------------- radar ---------------- */

const W = 340;
const H = 290;
const CX = W / 2;
const CY = H / 2 + 4;
const R = 96;

function point(i: number, n: number, v: number): [number, number] {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [CX + Math.cos(a) * R * (v / 100), CY + Math.sin(a) * R * (v / 100)];
}
const poly = (axes: ProfileAxis[]) => axes.map((a, i) => point(i, axes.length, Math.max(a.value, 3)).join(',')).join(' ');

function Radar({ axes, compare, active, setActive, label }: { axes: ProfileAxis[]; compare: ProfileAxis[] | null; active: AxisKey | null; setActive: (k: AxisKey | null) => void; label: string }) {
  const n = axes.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="radar" role="img" aria-label={label}>
      {[25, 50, 75, 100].map((v) => (
        <polygon key={v} points={axes.map((_, i) => point(i, n, v).join(',')).join(' ')} fill="none" stroke="var(--line)" strokeWidth={1} />
      ))}
      {axes.map((a, i) => {
        const [x, y] = point(i, n, 100);
        return <line key={a.key} x1={CX} y1={CY} x2={x} y2={y} stroke={active === a.key ? 'var(--line-2)' : 'var(--line)'} strokeWidth={1} />;
      })}
      {compare && <polygon points={poly(compare)} fill="none" stroke={C_CMP} strokeWidth={2} strokeLinejoin="round" />}
      <polygon points={poly(axes)} fill={C_MAIN} fillOpacity={0.12} stroke={C_MAIN} strokeWidth={2} strokeLinejoin="round" />
      {axes.map((a, i) => {
        const [px, py] = point(i, n, Math.max(a.value, 3));
        const [lx, ly] = point(i, n, 124);
        const anchor = Math.abs(lx - CX) < 4 ? 'middle' : lx > CX ? 'start' : 'end';
        const on = active === a.key;
        return (
          <g
            key={a.key}
            className="radar-axis"
            tabIndex={0}
            role="button"
            aria-label={`${a.label}: ${a.detail}`}
            aria-pressed={on}
            onPointerEnter={() => setActive(a.key)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(a.key)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(on ? null : a.key)}
          >
            <circle cx={lx} cy={ly} r={26} fill="transparent" />
            <circle cx={px} cy={py} r={16} fill="transparent" />
            <circle cx={px} cy={py} r={on ? 6 : 4.5} fill={C_MAIN} stroke="var(--paper)" strokeWidth={2} />
            <text x={lx} y={ly} dy="0.35em" textAnchor={anchor} className={on ? 'on' : ''}>
              {a.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------- peças ---------------- */

/** lista de barras horizontais alinhadas: nome · barra · número */
function Meters({ rows, max, unit }: { rows: { name: string; n: number; icon?: React.ReactNode }[]; max?: number; unit?: (n: number) => string }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="meters">
      {rows.map((r) => (
        <div key={r.name} className="meter-row">
          <span className="meter-name">
            {r.icon}
            {r.name}
          </span>
          <div className="meter-track" aria-hidden="true">
            {r.n > 0 && <i style={{ width: `${(r.n / top) * 100}%` }} />}
          </div>
          <span className="meter-n">{unit ? unit(r.n) : fmtNum(r.n)}</span>
        </div>
      ))}
    </div>
  );
}

function PeriodTags<T extends string | number>({
  options,
  value,
  onChange,
  label
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const stringValue = String(value);
  return (
    <ChipGroup
      scroll
      label={label}
      options={options.map((option) => ({ value: String(option.value), label: option.label }))}
      value={stringValue}
      onChange={(selected) => {
        const option = options.find((item) => String(item.value) === selected);
        if (option) onChange(option.value);
      }}
    />
  );
}

function Record({ label, book, title, icon, detail, base }: {
  label: string; title?: string; icon?: IconName; book?: Pick<Book, 'id' | 'title' | 'cover_url'>; detail: string; base: string }) {
  const body = (
    <>
      {book && <Cover book={book} width={40} />}
      {icon && <span className="rec-icon"><Icon name={icon} /></span>}
      <div className="stack grow" style={{ gap: 2 }}>
        <span className="eyebrow">{label}</span>
        {(book || title) && <span className="rec-t">{book?.title ?? title}</span>}
        <span className="small muted">{detail}</span>
      </div>
    </>
  );
  return book ? (
    <Link to={`${base}/livro/${book.id}`} className="rec">
      {body}
    </Link>
  ) : (
    <div className="rec">{body}</div>
  );
}

/* ---------------- página ---------------- */

export function ReaderProfile() {
  const { books, readings, base, displayName } = useLibrary();
  const thisYear = new Date().getFullYear();
  const years = useMemo(
    () => availableYears(readings).filter((y) => readings.some((r) => r.status === 'lido' && readingYear(r) === y)),
    [readings]
  );
  const [period, setPeriod] = useState<Period>(() => {
    const now = readings.filter((r) => r.status === 'lido' && readingYear(r) === thisYear).length;
    return now >= 3 ? thisYear : 'all';
  });
  const [active, setActive] = useState<AxisKey | null>(null);

  const p = useMemo(() => readerProfile(period, books, readings), [period, books, readings]);
  const all = useMemo(() => readerProfile('all', books, readings), [books, readings]);
  const periodOptions = (['all', ...years, ...(all.legacy ? ['legado'] : [])] as Period[]).map((value) => ({
    value,
    label: value === 'all' ? 'Geral' : value === 'legado' ? 'Legado' : String(value)
  }));
  const prev = useMemo(() => (typeof period === 'number' ? readerProfile(period - 1, books, readings) : null), [period, books, readings]);
  const compare = typeof period === 'number' && all.books >= 3 ? all : null;
  const periodLabel = period === 'all' ? 'Geral' : period === 'legado' ? 'Legado' : String(period);
  const isLegacy = period === 'legado';

  if (!all.books) {
    return <Empty>Quando houver leituras terminadas, o perfil de leitor aparece aqui. Na aba Estante, você já pode acompanhar as movimentações dos livros.</Empty>;
  }

  const delta = (now: number, before: number | undefined, unit = '') => {
    if (!prev || !prev.books || before == null) return null;
    const d = Math.round(now - before);
    return d === 0 ? `igual a ${period as number - 1}` : `${d > 0 ? '+' : '−'}${fmtNum(Math.abs(d))}${unit} vs ${period as number - 1}`;
  };
  const activeAxis = active ? p.axes.find((a) => a.key === active)! : null;
  const cmpAxis = active && compare ? compare.axes.find((a) => a.key === active)! : null;
  const r = p.records;
  const monthLabel = r.bestMonth && new Date(r.bestMonth.month + '-01T12:00:00').toLocaleDateString('pt-BR', {
    month: 'long', year: period === 'all' ? 'numeric' : undefined
  });
  const topGenres = p.genres.slice(0, 6);
  const otherGenres = p.genres.slice(6).reduce((a, g) => a + g.n, 0);
  const ratedCount = p.ratings.reduce((a, b) => a + b, 0);
  const sizedCount = p.sizes.reduce((a, b) => a + b, 0);
  const formatTotal = (Object.values(p.formats) as number[]).reduce((a, b) => a + b, 0);
  const formatRows = (Object.keys(FORMAT_SHORT) as ReadingFormat[])
    .map((f) => ({ name: FORMAT_SHORT[f], n: p.formats[f] }))
    .concat(p.formats.nd ? [{ name: 'Sem formato', n: p.formats.nd }] : [])
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const yearCols = p.byYear.slice(-12);

  return (
    <div className="stack lg reader-profile">
      <PeriodTags options={periodOptions} value={period} onChange={setPeriod} label="Período" />

      {period === 'all' && p.legacy > 0 && (
        <span className="tip">
          <Icon name="leaf" size={16} /> Inclui {plural(p.legacy, 'leitura legado', 'leituras legado')} (sem data) no total de livros, páginas, gêneros, autores e sagas — nas notas, quando
          têm, e como físico nos formatos, se estão na estante. Ritmo, constância e tempo de leitura usam só as leituras com data.
        </span>
      )}
      {isLegacy && (
        <span className="tip">
          <Icon name="leaf" size={16} /> Livros lidos antes de {years[years.length - 1] ?? thisYear}, sem data registrada. Sem datas, ritmo, constância e descoberta não se aplicam.
        </span>
      )}

      {!p.books ? (
        <Empty>Nenhuma leitura terminada em {periodLabel}.</Empty>
      ) : (
        <>
          <div className="reader-highlights">
            <section className="card library-card">
              <Vine style={{ position: 'absolute', right: 0, top: 0 }} />
              <div className="library-seal" aria-hidden="true">
                <Icon name="book" size={34} />
                <b>{periodLabel}</b>
              </div>
              <div>
                <span className="eyebrow">Carteirinha literária</span>
                <h2>{displayName}</h2>
                <strong>{p.identity.title}</strong>
                <p className="small">{p.identity.detail}</p>
                {topGenres.length > 0 && <div className="tiny muted">{topGenres.slice(0, 3).map(g => g.name).join(' · ')}</div>}
              </div>
            </section>
            {p.favorites.length > 0 && (
              <section className="card stack">
                <div className="row between wrap">
                  <span className="eyebrow">Prateleira de favoritos</span>
                  <span className="small muted">{plural(p.favorites.length, 'livro', 'livros')}</span>
                </div>
                <div className="favorite-shelf" key={period}>
                  <div>
                    {p.favorites.map(book => (
                      <Link key={book.id} to={`${base}/livro/${book.id}`} title={book.title} aria-label={book.title}>
                        <Cover book={book} width={82} />
                        <Fav />
                      </Link>
                    ))}
                    <PottedPlant size={62} />
                  </div>
                </div>
              </section>
            )}
          </div>

          <section className="card stack" style={{ gap: 16 }}>
            <div className="row between wrap" style={{ gap: 8 }}>
              <div>
                <span className="eyebrow">Perfil de leitura · {period === 'all' ? 'todo o histórico' : isLegacy ? 'leituras legado' : period}</span>
                <h2 style={{ marginTop: 4 }}>Hábitos de leitura</h2>
              </div>
              {compare && (
                <div className="radar-legend" aria-label="Legenda">
                  <span>
                    <i className="sw" /> {period}
                  </span>
                  <span>
                    <i className="ln" /> Geral
                  </span>
                </div>
              )}
            </div>
            {p.traits.length > 0 && (
              <div className="chips">
                {p.traits.map((t) => (
                  <span key={t} className="pill green" style={{ fontSize: 13, padding: '5px 11px' }}>
                    {t}
                  </span>
                ))}
              </div>
            )}

            <div className="radar-wrap">
              <div className="stack" style={{ gap: 6, alignItems: 'center' }}>
                <Radar
                  axes={p.axes}
                  compare={compare?.axes ?? null}
                  active={active}
                  setActive={setActive}
                  label={`Radar do perfil de leitura (${periodLabel}): ${p.axes.map((a) => `${a.label} ${a.value} de 100`).join(', ')}`}
                />
                <p className="small radar-readout" aria-live="polite">
                  {activeAxis ? (
                    <>
                      <b>{activeAxis.label}:</b> {activeAxis.hint}
                      {cmpAxis && <> No geral: {cmpAxis.detail}.</>}
                    </>
                  ) : (
                    <span className="muted">Toque num eixo pra ver como ele é medido.</span>
                  )}
                </p>
              </div>
              <div className="axis-list">
                {p.axes.map((a) => (
                  <div
                    key={a.key}
                    className={`axis-row ${active === a.key ? 'on' : ''}`}
                    title={a.hint}
                    onPointerEnter={() => setActive(a.key)}
                    onPointerLeave={() => setActive(null)}
                  >
                    <b>{a.label}</b>
                    <div className="meter-track" aria-hidden="true">
                      {a.value > 0 && <i style={{ width: `${a.value}%` }} />}
                    </div>
                    <span className="meter-n">{a.value}</span>
                    <span className="small muted axis-detail">{a.detail}</span>
                  </div>
                ))}
              </div>
            </div>
            {p.books < 3 && <span className="tip"><Icon name="leaf" size={16} /> Com poucas leituras no período, o radar ainda diz pouco.</span>}
          </section>

          <div className="ptiles">
            <Tile value={fmtNum(p.books)} label={p.books === 1 ? 'livro lido' : 'livros lidos'} delta={delta(p.books, prev?.books)} />
            <Tile value={fmtNum(p.pages)} label="páginas" delta={delta(p.pages, prev?.pages)} />
            {!isLegacy && <Tile value={fmt1(p.perMonth)} label="livros por mês" />}
            <Tile value={p.avgRating == null ? '—' : fmtRating(Math.round(p.avgRating * 10) / 10)} label="nota média" />
            {!isLegacy && <Tile value={p.avgDays == null ? '—' : fmtNum(Math.round(p.avgDays))} label="dias por livro, em média" />}
            {!isLegacy && <Tile value={p.pagesPerDay == null ? '—' : fmtNum(Math.round(p.pagesPerDay))} label="páginas por dia lendo" />}
            <Tile value={fmtNum(p.authors)} label={p.authors === 1 ? 'autor' : 'autores diferentes'} delta={typeof period === 'number' && p.newAuthors ? `${p.newAuthors} ${p.newAuthors === 1 ? 'novo' : 'novos'}` : null} />
            {!isLegacy && <Tile value={fmtNum(p.abandoned)} label={p.abandoned === 1 ? 'abandonado' : 'abandonados'} />}
          </div>

          {yearCols.length > 1 && (
            <section className="card stack">
              <div className="row between">
                <span className="eyebrow">Livros por ano</span>
                <span className="tiny muted">média de {fmt1(yearCols.reduce((a, y) => a + y.n, 0) / yearCols.length)} por ano{p.legacy ? ' · sem o legado' : ''}</span>
              </div>
              <Columns data={yearCols.map((y) => ({ label: String(y.year).slice(-2) === String(thisYear).slice(-2) ? String(y.year) : `’${String(y.year).slice(-2)}`, n: y.n, title: `${y.year}: ${plural(y.n, 'livro', 'livros')}` }))} highlight={yearCols.length - 1} />
            </section>
          )}

          {topGenres.length > 0 && (
            <div className="pduo">
              <section className="card stack">
                <span className="eyebrow">Gêneros mais lidos</span>
                <Meters rows={topGenres} />
                {otherGenres > 0 && <span className="tiny muted">+ {plural(p.genres.length - topGenres.length, 'outro gênero', 'outros gêneros')}</span>}
              </section>
              <section className="card stack">
                <span className="eyebrow">Gêneros mais amados</span>
                {p.lovedGenres.slice(0, 6).map(g => (
                  <div className="loved-genre" key={g.name}>
                    <div>
                      <b>{g.name}</b>
                      <div className="tiny muted">{g.rated} avaliações · {plural(g.favorites, 'favorito', 'favoritos')}</div>
                    </div>
                    <strong>{fmtRating(g.average)} ★</strong>
                  </div>
                ))}
                <span className="tiny muted">Por nota média, com pelo menos três avaliações por gênero no período.</span>
              </section>
            </div>
          )}

          <div className="reader-charts">
            {ratedCount > 0 && (
              <section className="card stack">
                <div className="row between wrap">
                  <span className="eyebrow">Suas notas</span>
                  <span className="tiny muted">{plural(ratedCount, 'leitura avaliada', 'leituras avaliadas')}</span>
                </div>
                <Columns data={p.ratings.map((n, i) => ({ label: `${i + 1}★`, n, title: `${i + 1} estrela${i ? 's' : ''}: ${plural(n, 'leitura', 'leituras')}` }))} />
              </section>
            )}
            {sizedCount > 0 && (
              <section className="card stack">
                <span className="eyebrow">Tamanho dos livros (páginas)</span>
                <Meters rows={SIZE_LABELS.map((name, i) => ({ name, n: p.sizes[i] }))} />
              </section>
            )}
            {formatRows.length > 0 && (
              <section className="card stack">
                <span className="eyebrow">Formatos</span>
                <Meters rows={formatRows} max={formatTotal} unit={(n) => `${Math.round((n / formatTotal) * 100)}%`} />
              </section>
            )}
          </div>

          {Object.values(r).some(value => Array.isArray(value) ? value.length > 0 : !!value) && (
            <section className="card stack">
              <span className="eyebrow">Recordes {period === 'all' ? 'de todos os tempos' : isLegacy ? 'do legado' : `de ${period}`}</span>
              <div className="records">
                {r.favorite && <Record base={base} label="Nota mais alta" book={r.favorite.book} detail={`${fmtRating(r.favorite.rating)} ★`} />}
                {r.longest && <Record base={base} label="Mais longo" book={r.longest} detail={`${fmtNum(r.longest.pages ?? 0)} páginas`} />}
                {r.shortest && <Record base={base} label="Mais curto" book={r.shortest} detail={`${fmtNum(r.shortest.pages ?? 0)} páginas`} />}
                {r.fastest && <Record base={base} label="Leitura mais rápida" book={r.fastest.book} detail={plural(r.fastest.days, 'dia', 'dias')} />}
                {r.slowest && <Record base={base} label="Leitura mais demorada" book={r.slowest.book} detail={plural(r.slowest.days, 'dia', 'dias')} />}
                {r.bestPace && <Record base={base} label="Maior ritmo médio" book={r.bestPace.book} detail={`${fmt1(r.bestPace.pagesPerDay)} pág./dia`} />}
                {r.topAuthor && <Record base={base} label="Autor mais lido" icon="user" title={r.topAuthor.name} detail={plural(r.topAuthor.n, 'livro', 'livros')} />}
                {r.topSeries && <Record base={base} label="Saga mais lida" icon="shelf" title={r.topSeries.name} detail={plural(r.topSeries.n, 'volume', 'volumes')} />}
                {r.bestMonth && monthLabel && (
                  <Record base={base} label="Mês com mais leituras" icon="chart" title={monthLabel[0].toUpperCase() + monthLabel.slice(1)}
                    detail={`${fmtNum(r.bestMonth.count)} leituras concluídas`} />
                )}
                {r.rereads.length > 0 && (
                  <Record base={base} label="Releituras" icon="readings" detail={r.rereads.slice(0, 3).map((x) => `${x.name} (${x.n}×)`).join(' · ')} />
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

