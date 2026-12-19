import type { PlanResult, UserDecision } from '@/engine/plan';
import { candidateKey } from '@/engine/plan';
import type { PrioritizeResult } from '@/engine/scenarios';
import type { PortfolioValidation } from '@/engine/validation';
import { LegendsPanel } from './LegendsPanel';
import { PlanSummaryBar } from './PlanSummaryBar';
import { PortfolioValidationPanel } from './PortfolioValidationPanel';
import { TraceCard } from './TraceCard';

/** Сценарий «знаю, чего хочу»: одна карточка-трейс на заказ (запрошено → рекомендация → итог). */
export function PortfolioView({
  result,
  plan,
  validation,
  onDecide,
  showMoney = true,
}: {
  result: PrioritizeResult;
  plan: PlanResult;
  validation: PortfolioValidation;
  onDecide: (key: string, decision: UserDecision) => void;
  showMoney?: boolean;
}) {
  const capacity = result.declaredCapacity;
  const newOrderIds = result.orders
    .filter((item) => item.order.status === 'заявлен')
    .map((item) => item.order.orderId)
    .join('–');
  const byKey = new Map(plan.decisions.map((d) => [d.key, d]));
  return (
    <section className="view">
      <h2 tabIndex={-1}>Сценарий «знаю, чего хочу» — приоритизация портфеля</h2>
      <PlanSummaryBar summary={plan.summary} showMoney={showMoney} />
      <p className={`capacity ${capacity.fits ? 'capacity--ok' : 'capacity--bad'}`}>
        Новые заявки {newOrderIds}: нужно {capacity.required} делянок, свободно {capacity.free},{' '}
        {capacity.fits ? 'влезает' : `дефицит ${capacity.deficit}`}
      </p>
      <PortfolioValidationPanel validation={validation} />

      <LegendsPanel />

      <div className="group">
        <h3>Карточки заказов ({result.orders.length})</h3>
        {result.orders.map((item) => {
          const key = item.evaluation ? candidateKey(item.evaluation) : null;
          const planDecision = key ? byKey.get(key) : undefined;
          return (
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
              planDecision={planDecision}
              onDecide={key && planDecision ? (decision) => onDecide(key, decision) : undefined}
              showMoney={showMoney}
            />
          );
        })}
      </div>
    </section>
  );
}

