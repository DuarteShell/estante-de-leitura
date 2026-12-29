export function Tile({ value, label, delta }: { value: string; label: string; delta?: string | null }) {
  return (
    <div className="ptile">
      <b>{value}</b>
      <span>{label}</span>
      {delta && <small>{delta}</small>}
    </div>
  );
}

export function Columns({ data, highlight }: { data: { label: string; n: number; title: string }[]; highlight?: number }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <div className="bars cols" role="list">
      {data.map((d, i) => (
        <div key={d.label} className="bar" role="listitem" title={d.title} aria-label={d.title}>
          <em>{d.n || ''}</em>
          <i className={d.n === 0 ? 'zero' : i === highlight ? 'now' : ''} style={{ height: `${(d.n / max) * 100}%` }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}
