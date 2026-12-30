import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PottedPlant } from '../components/Decor';
import { Icon } from '../components/Icon';
import { Modal } from '../components/ui';
import { goalProgress, goalsByYear } from '../lib/goals';
import { yearStats } from '../lib/stats';
import { fmtNum, fmtRating, readingYear } from '../lib/util';
import { useLibrary } from '../store/library';
import '../styles/goals.css';

const quantity = (n: number) => fmtNum(n) + (n === 1 ? ' livro' : ' livros');

function Progress({ percent }: { percent: number }) {
  return (
    <div className="goal-track" aria-hidden="true">
      <i style={{ width: Math.min(100, percent) + '%' }} />
    </div>
  );
}

export default function Goals() {
  const { profile, readings, books, base, canEdit, saveProfile, notify } = useLibrary();
  const now = new Date();
  const current = now.getFullYear();
  const goals = goalsByYear(profile, current);
  const target = goals[current];
  const stats = yearStats(current, books, readings);
  const progress = target && goalProgress(target, stats.books, now);
  const next = goals[current + 1];
  const past = new Set(Object.keys(goals).map(Number).filter(y => y < current && goals[y]));
  for (const reading of readings) {
    const year = readingYear(reading);
    if (reading.status === 'lido' && year && year < current) past.add(year);
  }
  const years = [...past].sort((a, b) => b - a);
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(year: number, value: number | null) {
    const annual_goals: typeof goals = { ...goals, [year]: value };
    if (year > current && value === null) delete annual_goals[year];
    setSaving(true);
    try {
      await saveProfile({ annual_goals, annual_goal: annual_goals[current] });
      setEditing(null);
      notify(value ? 'Meta de ' + year + ' salva' : 'Meta de ' + year + ' removida');
    } catch {
      // A biblioteca já exibe o erro. Manter a edição aberta.
    } finally {
      setSaving(false);
    }
  }

  const action = (year: number) => canEdit && (
    <button className="btn btn-sm" aria-label={(goals[year] ? 'Editar' : 'Definir') + ' meta de ' + year} onClick={() => setEditing(year)}>
      {goals[year] ? 'Editar' : 'Definir meta'}
    </button>
  );

  return (
    <div className="page goals">
      <header className="page-head">
        <div>
          <h1>Metas de leitura</h1>
          <p className="sub">Progresso e resultados ano a ano</p>
        </div>
        <PottedPlant />
      </header>
      <section className="card stack lg goal-current">
        <div className="row between">
          <span className="eyebrow row"><Icon name="flag" size={18} /> Meta de {current}</span>
          {action(current)}
        </div>
        <div className="stack">
          <div className="row wrap between">
            <h2>{fmtNum(stats.books)} {target ? 'de ' + quantity(target) : stats.books === 1 ? 'livro lido' : 'livros lidos'}</h2>
            {progress && <strong>{fmtNum(progress.pct)}%</strong>}
          </div>
          {progress ? <>
            <Progress percent={progress.pct} />
            <div className="small">
              {progress.left
                ? (progress.left === 1 ? 'Falta ' : 'Faltam ') + quantity(progress.left) + ' até o fim do ano.'
                : stats.books === target ? 'Meta alcançada!' : 'Meta superada em ' + quantity(stats.books - (target ?? 0)) + '!'}
            </div>
          </> : <span className="muted">Ainda não há meta para este ano.</span>}
        </div>
        <div className="goal-numbers">
          <div><b>{fmtNum(stats.pages)}</b>páginas lidas</div>
          <div><b>{stats.authors}</b>{stats.authors === 1 ? 'autor' : 'autores'}</div>
          {progress && <>
            {progress.left > 0 && <div><b>{fmtRating(Math.ceil(progress.perMonth * 10) / 10)}</b>{now.getMonth() === 11 ? 'para concluir em dezembro' : 'livros por mês para atingir a meta'}</div>}
            <div><b>{quantity(progress.projection)}</b>previsão até dezembro</div>
          </>}
        </div>
        <Link className="small" to={base + '/leituras?ano=' + current}>Ver leituras de {current}</Link>
      </section>
      {(canEdit || next) && (
        <section className="card flat row wrap">
          <div className="grow">
            <h2>Meta de {current + 1}</h2>
            <p className="small muted">{next ? 'Planejamento de ' + quantity(next)
              : target ? 'Se não definir outra, a meta de ' + quantity(target) + ' se repete na virada.' : 'Planeje o próximo ano.'}</p>
          </div>
          {action(current + 1)}
        </section>
      )}
      <section className="stack">
        <div className="row between wrap">
          <h2>Histórico</h2>
          {canEdit && <button className="btn btn-sm" onClick={() => setEditing(current - 1)}><Icon name="plus" size={16} /> Ano anterior</button>}
        </div>
        {!years.length && <p className="small muted">As metas e leituras dos anos anteriores vão aparecer aqui.</p>}
        {years.map(year => {
          const s = yearStats(year, books, readings);
          const goal = goals[year];
          const percent = goal && Math.floor(s.books * 100 / goal);
          return (
            <article className="card flat stack" key={year}>
              <div className="row wrap">
                <h3>{year}</h3>
                <span className="small grow">{goal ? s.books >= goal ? 'Meta alcançada' : 'Meta não atingida' : 'Sem meta'}</span>
                {action(year)}
              </div>
              <div className="row between">
                <b>{goal ? fmtNum(s.books) + ' de ' + quantity(goal) : quantity(s.books)}</b>
                {percent != null && <b>{fmtNum(percent)}%</b>}
              </div>
              {percent != null && <Progress percent={percent} />}
              <div className="row between wrap small">
                <span className="muted">{fmtNum(s.pages)} páginas · {s.authors} {s.authors === 1 ? 'autor' : 'autores'}</span>
                {s.books > 0 && <Link to={base + '/leituras?ano=' + year}>Ver leituras de {year}</Link>}
              </div>
            </article>
          );
        })}
      </section>
      {canEdit && editing !== null && (
        <Modal title="Meta de leitura" onClose={() => !saving && setEditing(null)}>
          <form className="stack" onSubmit={e => {
            e.preventDefault();
            void save(editing, Number(new FormData(e.currentTarget).get('books')));
          }}>
            <label className="field">
              <span>Ano</span>
              <select className="select" disabled={saving} value={editing} onChange={e => setEditing(Number(e.target.value))}>
                {Array.from({ length: current + 1 - 1900 + 1 }, (_, i) => current + 1 - i).map(y => <option key={y}>{y}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Quantidade de livros</span>
              <input key={editing} autoFocus className="input" type="number" name="books" inputMode="numeric" required min={1} max={2147483647} defaultValue={goals[editing] ?? ''} placeholder="24" />
            </label>
            <button disabled={saving} className="btn btn-primary">Salvar meta de {editing}</button>
            {goals[editing] && <button className="btn btn-danger" type="button" disabled={saving} onClick={() => {
              if (window.confirm('Remover a meta de ' + editing + '? As leituras serão mantidas.')) void save(editing, null);
            }}>Remover meta</button>}
          </form>
        </Modal>
      )}
    </div>
  );
}
