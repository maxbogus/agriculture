import { useMemo, useState } from 'react';
import type { PlanResult, UserDecision } from '@/engine/plan';
import { candidateKey } from '@/engine/plan';
import type { PrioritizeResult } from '@/engine/scenarios';
import type { PortfolioValidation } from '@/engine/validation';
import { LegendsPanel } from './LegendsPanel';
import { PlanSummaryBar } from './PlanSummaryBar';
import { PortfolioValidationPanel } from './PortfolioValidationPanel';
import { TraceCard } from './TraceCard';
import {
  PORTFOLIO_BUCKETS,
  PORTFOLIO_BUCKET_LABELS,
  PORTFOLIO_SORT_LABELS,
  filterPortfolio,
  portfolioCounts,
  sortPortfolio,
} from './portfolioFilters';
import type { PortfolioBucket, PortfolioSort } from './portfolioFilters';

const SORT_OPTIONS: readonly PortfolioSort[] = ['bucket', 'effect', 'orderId'];

/** Сценарий «знаю, чего хочу»: одна карточка-трейс на заказ (запрошено → рекомендация → итог). */
export function PortfolioView({
  result,
  plan,
  validation,
  onDecide,
  planMs,
  showMoney = true,
}: {
  result: PrioritizeResult;
  plan: PlanResult;
  validation: PortfolioValidation;
  onDecide?: ((key: string, decision: UserDecision) => void) | undefined;
  planMs?: number | undefined;
  showMoney?: boolean;
}) {
  const [bucket, setBucket] = useState<PortfolioBucket>('all');
  const [sort, setSort] = useState<PortfolioSort>('bucket');

  const capacity = result.declaredCapacity;
  const newOrderIds = result.orders
    .filter((item) => item.order.status === 'заявлен')
    .map((item) => item.order.orderId)
    .join('–');
  const counts = useMemo(() => portfolioCounts(result.orders), [result.orders]);
  const visible = useMemo(
    () => sortPortfolio(filterPortfolio(result.orders, bucket), sort),
    [result.orders, bucket, sort],
  );
  const byKey = new Map(plan.decisions.map((d) => [d.key, d]));
  return (
    <section className="view">
      <h2 tabIndex={-1}>Сценарий «знаю, чего хочу» — приоритизация портфеля</h2>
      <PlanSummaryBar summary={plan.summary} showMoney={showMoney} planMs={planMs} />
      <p className={`capacity ${capacity.fits ? 'capacity--ok' : 'capacity--bad'}`}>
        Новые заявки {newOrderIds}: нужно {capacity.required} делянок, свободно {capacity.free},{' '}
        {capacity.fits ? 'влезает' : `дефицит ${capacity.deficit}`}
      </p>
      <PortfolioValidationPanel validation={validation} />

      <LegendsPanel />

      <div className="filters" role="group" aria-label="Фильтры портфеля">
        <div className="segmented">
          {PORTFOLIO_BUCKETS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={bucket === value}
              onClick={() => setBucket(value)}
            >
              {PORTFOLIO_BUCKET_LABELS[value]} (
              {value === 'all' ? result.orders.length : counts[value]})
            </button>
          ))}
        </div>
        <label>
          Сортировка
          <select value={sort} onChange={(event) => setSort(event.target.value as PortfolioSort)}>
            {SORT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {PORTFOLIO_SORT_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="group">
        <h3>
          Карточки заказов ({visible.length} из {result.orders.length})
        </h3>
        {visible.length === 0 && <p className="muted">В этой категории заказов нет.</p>}
        {visible.map((item) => {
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
              onDecide={
                key && planDecision && onDecide
                  ? (decision) => onDecide(key, decision)
                  : undefined
              }
              showMoney={showMoney}
            />
          );
        })}
      </div>
    </section>
  );
}
