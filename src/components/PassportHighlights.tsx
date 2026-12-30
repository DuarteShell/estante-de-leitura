import { Link } from 'react-router-dom';
import { useLibrary } from '../store/library';
import catalog from '../lib/passportCatalog.json';

export const stampsById = new Map(catalog.flatMap((c) => c.stamps).map((row) => [Number(row[0]), row]));
export const artUrl = (id: number) => import.meta.env.BASE_URL + 'passaporte/' + String(id).padStart(2, '0') + '.webp';

export function PassportHighlights() {
  const { canEdit, base, stamps = [] } = useLibrary();
  if (!canEdit && !stamps.length) return null;
  return (
    <div className="row between wrap">
      <div className="stack" style={{ gap: 4 }}>
        <h2>Passaporte Literário</h2>
        {canEdit ? (
          <Link to={base + '/passaporte'}>
            Abrir passaporte · {stamps.length} de {stampsById.size} selos
          </Link>
        ) : (
          <span className="small muted">Últimas conquistas</span>
        )}
      </div>
      <div className="row">
        {stamps.slice(0, 3).map(({ id }) => {
          const name = stampsById.get(id)?.[1];
          return (
            <img
              key={id}
              width={58}
              height={60}
              style={{ objectFit: 'contain' }}
              src={artUrl(id)}
              alt={name}
              title={name}
            />
          );
        })}
      </div>
    </div>
  );
}
