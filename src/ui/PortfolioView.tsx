import type { PrioritizeResult } from '@/engine/scenarios';
import { TraceCard } from './TraceCard';

/** Сценарий «знаю, чего хочу»: одна карточка-трейс на заказ (запрошено → рекомендация → итог). */
export function PortfolioView({ result }: { result: PrioritizeResult }) {
  const capacity = result.declaredCapacity;
  return (
    <section className="view">
      <h2>Сценарий «знаю, чего хочу» — приоритизация портфеля</h2>
      <p className={`capacity ${capacity.fits ? 'capacity--ok' : 'capacity--bad'}`}>
        Заявленный портфель: нужно {capacity.required} делянок, свободно {capacity.free},{' '}
        {capacity.fits ? 'влезает' : `дефицит ${capacity.deficit}`}
      </p>

      <div className="group">
        <h3>Карточки заказов ({result.orders.length})</h3>
        {result.orders.map((item) => (
          <TraceCard
            key={item.order.orderId}
            orderId={item.order.orderId}
            orderStatus={item.order.status}
            requested={{
              culture: item.order.culture,
              trait: item.order.traitName,
              regionCode: item.order.targetRegionCode,
              plotsPerCycle: item.evaluation?.plotsPerCycle ?? 0,
            }}
            evaluation={item.evaluation}
            alternatives={item.alternatives}
            final={item.final}
          />
        ))}
      </div>
    </section>
  );
}
