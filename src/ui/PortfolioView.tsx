import type { PrioritizeResult } from '@/engine/scenarios';
import type { DirectionEvaluation } from '@/engine/ranking';
import { DirectionCard } from './DirectionCard';

function Verdict({ evaluation }: { evaluation: DirectionEvaluation | null }) {
  if (!evaluation) return <span className="status status--exclude">не распознан</span>;
  if (evaluation.status === 'recommend') return <span className="status status--recommend">ок</span>;
  if (evaluation.status === 'defer') return <span className="status status--defer">отложен</span>;
  return <span className="status status--exclude">отклонён</span>;
}

export function PortfolioView({ result }: { result: PrioritizeResult }) {
  const capacity = result.declaredCapacity;
  return (
    <section className="view">
      <h2>Сценарий «знаю, чего хочу» — приоритизация портфеля</h2>
      <p className={`capacity ${capacity.fits ? 'capacity--ok' : 'capacity--bad'}`}>
        Заявленный портфель: нужно {capacity.required} делянок, свободно {capacity.free},{' '}
        {capacity.fits ? 'влезает' : `дефицит ${capacity.deficit}`}
      </p>

      <table className="orders">
        <thead>
          <tr>
            <th>Заказ</th>
            <th>Статус</th>
            <th>Направление</th>
            <th>Регион</th>
            <th>Вердикт</th>
            <th>Переадресация</th>
          </tr>
        </thead>
        <tbody>
          {result.orders.map((item) => (
            <tr key={item.order.orderId}>
              <td>{item.order.orderId}</td>
              <td>{item.order.status}</td>
              <td>
                {item.traitId ?? '?'} · {item.order.traitName}
              </td>
              <td>{item.order.targetRegionCode}</td>
              <td>
                <Verdict evaluation={item.evaluation} />
              </td>
              <td>
                {item.alternatives.length === 0
                  ? '—'
                  : item.alternatives
                      .map((alt) => `${alt.regionCode} (${alt.effect.toFixed(2)})`)
                      .join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {result.recommended.length > 0 && (
        <div className="group">
          <h3>Рекомендовано ({result.recommended.length})</h3>
          {result.recommended.map((item) => (
            <DirectionCard key={`${item.traitId}:${item.regionCode}`} evaluation={item} />
          ))}
        </div>
      )}
      {result.deferred.length > 0 && (
        <div className="group">
          <h3>Отложено ({result.deferred.length})</h3>
          {result.deferred.map((item) => (
            <DirectionCard key={`${item.traitId}:${item.regionCode}`} evaluation={item} />
          ))}
        </div>
      )}
      {result.excluded.length > 0 && (
        <div className="group">
          <h3>Отклонено ({result.excluded.length})</h3>
          {result.excluded.map((item) => (
            <DirectionCard key={`${item.traitId}:${item.regionCode}`} evaluation={item} />
          ))}
        </div>
      )}
    </section>
  );
}
