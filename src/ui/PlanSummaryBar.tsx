import type { PlanSummary } from '@/engine/plan';

/** Липкая сводка плана: свободно / выбрано / дефицит + остаток (UX-2, aria-live). */
export function PlanSummaryBar({ summary }: { summary: PlanSummary }) {
  return (
    <div className="plan-summary" aria-live="polite">
      <span>Свободно {summary.freePlots} делянок</span>
      <span>выбрано {summary.requestedPlots}</span>
      <span>дефицит {summary.deficitPlots}</span>
      <span>
        бюджет: свободно {summary.freeBudgetMln} млн ₽, выбрано {summary.requestedBudgetMln}, дефицит{' '}
        {summary.deficitBudgetMln}
      </span>
      <span>
        осталось {summary.remainingPlots} делянок / {summary.remainingBudgetMln} млн ₽
      </span>
    </div>
  );
}
