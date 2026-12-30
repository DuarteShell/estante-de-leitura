import { EntryOriginField } from './EntryOrigin';
import type { EntryOrigin } from '../lib/shelfEvents';
import { useState } from 'react';
import { eventLabels, eventMonth, eventTimestamp } from '../lib/shelfEvents';
import type { ShelfEvent, ShelfEventType } from '../lib/types';
import { Modal } from './ui';
import { ShelfDateFields } from './ShelfDateFields';

const descriptions = {
  acquired: 'O livro entrou na estante.',
  sold: 'O livro saiu da estante por venda.',
  donated: 'O livro foi doado e entra no total de doações.',
  removed: 'Para perdas, trocas ou outras saídas sem venda ou doação.',
  legacy: 'O livro já fazia parte do acervo. Fica sem data e fora dos gráficos por período.'
};

export function ShelfEventDateModal({
  event,
  missingExit,
  allowLegacy,
  onDelete,
  onClose,
  onSave
}: {
  event?: ShelfEvent;
  missingExit?: 'sold' | 'donated';
  allowLegacy?: boolean;
  onDelete?: () => Promise<void>;
  onClose: () => void;
  onSave: (eventType: ShelfEventType, date: string | null) => Promise<void>;
}) {
  const currentMonth = eventMonth(new Date().toISOString());
  const [selected, setSelected] = useState(() => event?.occurred_at ? eventMonth(event.occurred_at) : currentMonth);
  const original = event?.event_type ?? missingExit;
  const [origin, setOrigin] = useState<EntryOrigin>(original === 'gift' || original === 'purchased' ? original : '');
  const [eventType, setEventType] = useState<keyof typeof descriptions>(
    original === 'sold' || original === 'donated' || original === 'removed' ? original : 'acquired'
  );
  const [saving, setSaving] = useState(false);
  const label = missingExit ? (missingExit === 'sold' ? 'Data da venda' : 'Data da doação') :
    event ? 'Editar movimentação' : 'Registrar movimentação anterior';
  const [confirming, setConfirming] = useState(false);
  const legacy = eventType === 'legacy';
  const invalid = !legacy && (!selected.split('-')[1] || selected > currentMonth);
  const submit = async (action: () => Promise<void>) => {
    if (saving) return;
    setSaving(true);
    try {
      await action();
      onClose();
    } catch {
      setSaving(false);
    }
  };
  if (confirming && onDelete) {
    return (
      <Modal title="Excluir movimentação?" onClose={onClose}>
        <div className="stack">
          <p>Esta ação apaga a movimentação do histórico e das estatísticas. Excluir uma venda ou doação pode alterar a situação na estante. As leituras serão preservadas.</p>
          <button className="btn" disabled={saving} onClick={() => submit(onDelete)}>Confirmar exclusão</button>
          <button className="btn" disabled={saving} onClick={() => setConfirming(false)}>Cancelar</button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={label} onClose={onClose}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (invalid) return;
          const date = legacy ? null : eventTimestamp(selected, event?.occurred_at);
          const entryType = original === 'added' ? 'added' : 'acquired';
          const savedType = eventType === 'acquired' ? (origin || entryType) : eventType;
          await submit(() => onSave(savedType, date));
        }}
      >
        <p className="small muted" style={{ margin: 0 }}>
          Uma venda ou doação como última movimentação retira o livro da estante e preserva as leituras.
          {event?.event_type === 'legacy' && !legacy && ' Ao salvar a data, o livro sairá do acervo legado.'}
        </p>
        {!missingExit && <fieldset className="movement-options">
          <legend>Movimentação</legend>
          {(['acquired', 'sold', 'donated', 'removed', 'legacy'] as const).map(type => (
            (type !== 'legacy' || allowLegacy) && (
              <label className="chip" key={type}>
                <input type="radio" name="movement" value={type} checked={eventType === type} onChange={() => setEventType(type)} />
                {eventLabels[type]}
              </label>
            )
          ))}
        </fieldset>}
        {eventType === 'acquired' ? (
          <EntryOriginField value={origin} onChange={setOrigin} />
        ) : (
          <p className="movement-help small" aria-live="polite">{descriptions[eventType]}</p>
        )}
        {!legacy && <ShelfDateFields label="Data da movimentação" value={selected} onChange={setSelected} />}
        <button className="btn btn-primary" disabled={invalid || saving}>{saving ? 'Salvando…' : 'Salvar movimentação'}</button>
        {onDelete && (
          <button type="button" className="btn" style={{ color: 'var(--danger)' }} disabled={saving} onClick={() => setConfirming(true)}>
            Excluir movimentação
          </button>
        )}
      </form>
    </Modal>
  );
}
