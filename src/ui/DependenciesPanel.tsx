import type { CorrelationPoint, CorrelationResult } from '@/engine/dependencies';

const WIDTH = 160;
const HEIGHT = 72;
const PAD = 8;

/** Мини-scatter: x региона ↔ эффект (UF-25), n точек указан снаружи. */
function MiniScatter({ points, label }: { points: CorrelationPoint[]; label: string }) {
  if (points.length === 0) return null;
  const xs = points.map((point) => point.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const spanX = maxX - minX || 1;
  const px = (x: number): number => PAD + ((x - minX) / spanX) * (WIDTH - PAD * 2);
  const py = (effect: number): number => PAD + ((1 - effect) / 2) * (HEIGHT - PAD * 2);
  return (
    <svg
      className="scatter"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={WIDTH}
      height={HEIGHT}
      role="img"
      aria-label={`Диаграмма рассеяния: ${label}, n = ${points.length}`}
    >
      <line x1={PAD} y1={HEIGHT / 2} x2={WIDTH - PAD} y2={HEIGHT / 2} stroke="#d8dee7" />
      {points.map((point, index) => (
        <circle
          key={`${point.regionCode}:${index}`}
          cx={px(point.x)}
          cy={py(point.effect)}
          r={3.5}
          fill="#2f6f4f"
        >
          <title>{`${point.regionCode}: x=${point.x}, эффект ${point.effect.toFixed(2)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

export function DependenciesPanel({ dependencies }: { dependencies: CorrelationResult[] }) {
  return (
    <section className="panel">
      <h3>Прозрачные зависимости (§5)</h3>
      <p className="muted">Корреляции, которые клиент может проверить вручную по листам.</p>
      {dependencies.map((item) => (
        <div key={item.key} className="dependency">
          <p>
            <strong>{item.label}</strong> — r = {item.correlation}, n = {item.pairs} (
            {item.traitIds.join(', ')})
          </p>
          <MiniScatter points={item.points} label={item.label} />
          <p className="muted">{item.detail}</p>
          <p className="sheet-ref">
            Ось X: {item.xLabel} · источник: {item.sheetRef}
          </p>
        </div>
      ))}
    </section>
  );
}
