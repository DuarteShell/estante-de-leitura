import { eventMonth } from '../lib/shelfEvents';
import { Icon } from './Icon';

const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2020, i, 1).toLocaleDateString('pt-BR', { month: 'long' })
);
const two = (n: number) => String(n).padStart(2, '0');

export function ShelfDateFields({ value, onChange, label }: {
  value: string;
  onChange: (date: string) => void;
  label: string;
}) {
  const currentMonth = eventMonth(new Date().toISOString());
  const [year, month] = value.split('-');
  const currentYear = Number(currentMonth.slice(0, 4));
  const firstYear = Math.min(1900, Number(year));
  const years = Array.from({ length: currentYear - firstYear + 1 }, (_, i) => String(currentYear - i));
  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="shelf-date-fields">
        <label className="field shelf-select">
          <span className="sr-only">Mês</span>
          <select className="select" value={month} onChange={e => onChange(year + '-' + e.target.value)} required>
            <option value="" disabled>Mês</option>
            {months.map((name, i) => <option key={name} value={two(i + 1)}>{name}</option>)}
          </select>
          <Icon name="down" size={16} />
        </label>
        <label className="field shelf-select">
          <span className="sr-only">Ano</span>
          <select className="select" value={year} onChange={e => onChange(e.target.value + '-' + month)} required>
            {years.map(y => <option key={y}>{y}</option>)}
          </select>
          <Icon name="down" size={16} />
        </label>
      </div>
      {value > currentMonth && <small role="alert">A data não pode ser futura.</small>}
    </div>
  );
}
