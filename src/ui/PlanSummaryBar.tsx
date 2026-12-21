import type { PlanSummary } from '@/engine/plan';

/**
 * Липкая сводка плана (UX-2, aria-live):
 * - «включено» — реально размещено в плане (`includedPlots`);
 * - «запрошено (суммарно)» — суммарная потребность кандидатов, прошедших
 *   ворота эффекта/срока/бюджета, но не обязательно влезающих в мощности;
 * - «дефицит» — нехватка, если попытаться включить всё запрошенное.
 * Так у малого центра «запрошено 3990» при «включено 0» не читается как выбор.
 */
export function PlanSummaryBar({
  summary,
  planMs,
  showMoney = true,
}: {
  summary: PlanSummary;
  planMs?: number | undefined;
  showMoney?: boolean;
}) {
  const nothingFits = summary.includedPlots === 0 && summary.requestedPlots > 0;
  return (
    <div className="plan-summary" aria-live="polite">
      <span>Свободно {summary.freePlots} делянок</span>
      <span>включено {summary.includedPlots}</span>
      <span>запрошено {summary.requestedPlots} (суммарно)</span>
      <span>дефицит {summary.deficitPlots}</span>
      {showMoney ? (
        <>
          <span>
            бюджет: свободно {summary.freeBudgetMln} млн ₽, включено{' '}
            {summary.includedBudgetMln}, запрошено {summary.requestedBudgetMln} (суммарно),
            дефицит {summary.deficitBudgetMln}
          </span>
          <span>
            осталось {summary.remainingPlots} делянок / {summary.remainingBudgetMln} млн ₽
          </span>
        </>
      ) : (
        <>
          <span>бюджет: скрыто</span>
          <span>осталось {summary.remainingPlots} делянок</span>
        </>
      )}
      {planMs !== undefined && <span>расчёт плана: {planMs} мс</span>}
      {nothingFits && (
        <span className="muted">
          ни одно направление не влезает в свободные мощности — ниже отложенные с точным
          дефицитом
        </span>
      )}
    </div>
  );
}
