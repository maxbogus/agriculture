import type { DataDefect } from '@/engine/dataDefects';

export function DataDefectsPanel({ defects }: { defects: DataDefect[] }) {
  return (
    <section className="panel">
      <h3>Замечания к данным (§10) — показываем, не прячем</h3>
      <p className="muted">Всего замечаний: {defects.length}</p>
      <ul className="defects">
        {defects.map((item, index) => (
          <li key={`${item.kind}:${index}`}>
            <strong>{item.title}</strong>
            <div className="muted">{item.detail}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
