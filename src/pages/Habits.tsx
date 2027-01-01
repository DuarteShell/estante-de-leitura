import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PottedPlant } from '../components/Decor';
import { FIRST_HABIT_YEAR, habitYear } from '../lib/habits';
import { todayIso } from '../lib/util';
import { useLibrary } from '../store/library';
import '../styles/habits.css';

const quantity = (n: number) => n + (n === 1 ? ' dia' : ' dias');

export default function Habits() {
  const { canEdit, base, today, reading_days, habitsLocal, habitsUnavailable, setReadingDay, reload } = useLibrary();
  const current = today.getFullYear();
  const date = todayIso(today);
  const [selected, setSelected] = useState<number | null>(null);
  const year = selected ?? current;
  const [pending, setPending] = useState<string[]>([]);
  const { months, total, length, best } = useMemo(
    () => habitYear(year, reading_days ?? [], date),
    [year, reading_days, date]
  );
  const readToday = reading_days?.includes(date) ?? false;

  async function toggle(day: string, read: boolean) {
    if (pending.includes(day)) return;
    setPending(list => [...list, day]);
    try {
      await setReadingDay(day, !read);
    } catch {
      // A biblioteca mostra o erro e mantém a marcação anterior.
    } finally {
      setPending(list => list.filter(item => item !== day));
    }
  }

  if (!canEdit || current < FIRST_HABIT_YEAR) return <Navigate replace to={base} />;
  return (
    <div className="page habits">
      <header className="page-head">
        <div>
          <Link className="small row" to={base}><Icon name="left" size={15} /> Início</Link>
          <h1>Hábitos de leitura</h1>
        </div>
        {current > FIRST_HABIT_YEAR && (
          <div className="habit-year" role="group" aria-label="Ano do calendário">
            <button aria-label="Ano anterior" disabled={year <= FIRST_HABIT_YEAR} onClick={() => setSelected(year - 1)}>
              <Icon name="left" size={18} />
            </button>
            <strong aria-live="polite">{year}</strong>
            <button aria-label="Próximo ano" disabled={year >= current} onClick={() => setSelected(year + 1 === current ? null : year + 1)}>
              <Icon name="right" size={18} />
            </button>
          </div>
        )}
      </header>
      {habitsUnavailable ? (
        <section className="card stack" role="alert">
          <p>Não foi possível carregar seu calendário. Verifique a conexão e tente novamente.</p>
          <button className="btn" onClick={reload}>Tentar de novo</button>
        </section>
      ) : (
        <>
          {habitsLocal && (
            <div className="card flat row between wrap small" role="status">
              <span className="grow">Calendário salvo só neste navegador até a sincronização ficar disponível.</span>
              <button className="btn btn-sm" onClick={reload}>Tentar sincronizar</button>
            </div>
          )}
          <section className="card habit-summary">
            <PottedPlant size={80} />
            <div aria-live="polite">
              <div className="eyebrow">Dias lidos em {year}</div>
              <div className="habit-total">{total} <span>de {length}</span></div>
              <progress aria-label="Dias de leitura no ano" max={length} value={total} />
            </div>
            <div>
              <div className="eyebrow">Maior sequência</div>
              <strong>{quantity(best)}</strong>
            </div>
            {year === current ? (
              <button className={'btn' + (readToday ? '' : ' btn-primary')} aria-pressed={readToday}
                disabled={pending.includes(date)} onClick={() => toggle(date, readToday)}>
                <Icon name={readToday ? 'check' : 'calendar'} size={19} /> {readToday ? 'Hoje já li' : 'Li hoje'}
              </button>
            ) : (
              <button className="btn" onClick={() => setSelected(null)}>Voltar a {current}</button>
            )}
          </section>
          <div className="row between wrap small muted">
            <span>Toque em um dia para marcar ou desmarcar a leitura.</span>
            <div className="habit-key">
              <i /> Dia lido
              {year === current && (
                <button onClick={() => document.getElementById('habit-today')?.focus()}>Hoje</button>
              )}
            </div>
          </div>
          <div className="habit-months">
            {months.map(({ name, count, dates, offset }) => (
              <section key={name} className="card flat habit-month" aria-label={name}>
                <div className="row between">
                  <h2>{name}</h2>
                  <span className="small">{quantity(count)}</span>
                </div>
                <div className="habit-days">
                  {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, i) => <span aria-hidden="true" key={i}>{day}</span>)}
                  {dates.map(({ date: day, read }, i) => (
                    <button key={day} style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                      id={day === date ? 'habit-today' : undefined}
                      aria-current={day === date ? 'date' : undefined}
                      aria-label={`${i + 1} de ${name} de ${year}`}
                      aria-pressed={read} disabled={day > date || pending.includes(day)}
                      onClick={() => toggle(day, read)}>
                      {i + 1}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
