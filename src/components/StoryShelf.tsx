import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { shelfStats } from '../lib/shelfEvents';
import { bookColors, fmtNum, hash } from '../lib/util';
import { useLibrary } from '../store/library';
import { Icon } from './Icon';
import { ShelfPlants, wallBackground, WOODS } from './ShelfDecor';
import '../styles/storyShelf.css';

type Stats = ReturnType<typeof shelfStats>;
const rows = [
  { key: 'entries', label: 'Entradas' },
  { key: 'finished', label: 'Lidos' },
  { key: 'exits', label: 'Saídas' }
] as const;
type Row = typeof rows[number];

function summary({ entries, finished, exits }: Stats['ids']) {
  const balance = entries.length - exits.length;
  const books = (n: number) => n === 1 ? '1 livro' : `${fmtNum(n)} livros`;
  const title = !balance ? 'A estante manteve o tamanho' :
    `A estante ${balance > 0 ? 'ganhou' : 'perdeu'} ${books(Math.abs(balance))}`;
  if (!entries.length) return { title, detail: 'Nenhum livro novo chegou neste período.' };
  if (!finished.length) return { title, detail: 'Ainda não há leituras concluídas neste período.' };
  const delta = finished.length - entries.length;
  if (!delta) return { title, detail: 'O número de livros lidos foi igual ao de entradas.' };
  const detail = delta > 0
    ? `${delta === 1 ? 'Foi lido' : 'Foram lidos'} ${books(delta)} a mais do que entraram.`
    : `${delta === -1 ? 'Entrou' : 'Entraram'} ${books(-delta)} a mais do que foram lidos.`;
  return { title, detail };
}

export function StoryShelf({ stats, monthly }: { stats: Stats; monthly: Stats | null }) {
  const { books, profile, base } = useLibrary();
  const byId = useMemo(() => new Map(books.map(b => [b.id, b])), [books]);
  const decor = profile?.shelf_decor;
  const wood = WOODS.find(w => w.id === decor?.wood) ?? WOODS[0];
  const style = {
    '--frame': wood.frame, '--plank': wood.plank, '--plank-edge': wood.edge,
    '--wall': wallBackground(decor?.wall, decor?.pattern)
  } as CSSProperties;
  const [open, setOpen] = useState<Row | null>(null);
  const { ids, overlap } = stats;
  const { title, detail } = summary(ids);
  const max = Math.max(...rows.map(row => ids[row.key].length));
  const unit = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(n => max <= n * 12) ?? Math.ceil(max / 12);
  const idle = monthly?.chartData.filter(p => p.entries && !p.flow) ?? [];

  return (
    <section className="card stack story-shelf">
      <h2>Movimento da estante</h2>
      <div style={style}>
        {rows.map(row => {
          const list = ids[row.key];
          const expanded = open === row;
          return (
            <button key={row.key} className="story-row" disabled={!list.length}
              aria-expanded={expanded} onClick={() => setOpen(expanded ? null : row)}>
              <span className="story-label">
                <b>{fmtNum(list.length)}</b>
                {row.label}
                {!!list.length && <Icon name="down" size={14} />}
              </span>
              <span className="story-books" aria-hidden="true">
                {Array.from({ length: Math.ceil(list.length / unit) }, (_, i) => {
                  const id = list[i * unit];
                  const book = byId.get(id) ?? { title: id };
                  const [background, color] = bookColors(book);
                  const fraction = Math.min(1, list.length / unit - i);
                  return (
                    <span className="spine" key={i} style={{ background, color,
                      height: 36 + hash(id + book.title) % 15, width: `min(${fraction * 7.5}%, ${fraction * 23}px)` }}>
                      <span className="band" /><span className="band" />
                    </span>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>
      {open && (
        <div className="story-titles">
          <b>{open.label} ({ids[open.key].length})</b>
          {ids[open.key].map((id, i) => {
            const book = byId.get(id);
            return book ? <Link key={i} to={`${base}/livro/${id}`}>{book.title}</Link> :
              <span key={i}>Livro fora do catálogo</span>;
          })}
        </div>
      )}
      {unit > 1 && <p className="tiny muted">Cada lombada inteira representa {fmtNum(unit)} livros.</p>}
      <p className="story-summary" aria-live="polite">
        <ShelfPlants />
        <strong>{title}</strong>
        {detail}
        {overlap > 0 && ` ${overlap === 1 ? 'Um dos livros lidos também saiu' : fmtNum(overlap) + ' dos livros lidos também saíram'} da estante.`}
      </p>
      {idle.length > 0 && (
        <p className="tiny muted">Meses com entradas e sem leituras ou saídas · {idle.map(d => d.label).join(', ')}</p>
      )}
      {monthly && monthly.withoutMonth > 0 && (
        <p className="tiny muted">Leituras sem mês informado aparecem só no total anual.</p>
      )}
    </section>
  );
}
