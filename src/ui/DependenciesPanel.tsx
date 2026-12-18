import type { CorrelationResult } from '@/engine/dependencies';

export function DependenciesPanel({ dependencies }: { dependencies: CorrelationResult[] }) {
  return (
    <section className="panel">
      <h3>Прозрачные зависимости (§5)</h3>
      <p className="muted">Корреляции, которые клиент может проверить вручную по листам.</p>
      {dependencies.map((item) => (
        <div key={item.key} className="dependency">
          <p>
            <strong>{item.label}</strong> — r = {item.correlation}, пар: {item.pairs} (
            {item.traitIds.join(', ')})
          </p>
          <p className="muted">{item.detail}</p>
        </div>
      ))}
    </section>
  );
}
