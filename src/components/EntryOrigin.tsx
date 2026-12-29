import type { EntryOrigin } from '../lib/shelfEvents';
import { ChipGroup } from './ui';

export function EntryOriginField({ value, onChange }: { value: EntryOrigin; onChange: (origin: EntryOrigin) => void }) {
  return (
    <div className="field">
      <span>Origem da entrada (opcional)</span>
      <ChipGroup<EntryOrigin> soft label="Origem da entrada" value={value} onChange={onChange}
        options={[{ value: 'purchased', label: 'Compra' }, { value: 'gift', label: 'Presente' }, { value: '', label: 'Não informada' }]} />
    </div>
  );
}
