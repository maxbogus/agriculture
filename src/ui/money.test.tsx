import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlanSummary } from '@/engine/plan';
import { evaluateDirection } from '@/engine/ranking';
import { getProfile } from '@/engine/scenarios';
import { DirectionCard } from './DirectionCard';
import { PlanSummaryBar } from './PlanSummaryBar';

const summary: PlanSummary = {
  freePlots: 380,
  freeBudgetMln: 12,
  requestedPlots: 830,
  requestedBudgetMln: 15,
  includedPlots: 380,
  includedBudgetMln: 12,
  remainingPlots: 0,
  remainingBudgetMln: 0,
  deficitPlots: 450,
  deficitBudgetMln: 3,
};

describe('UX-23 — маскировка ₽ для роли без ECONOMICS', () => {
  it('DirectionCard: showMoney=false → «скрыто», без «млн ₽»', () => {
    const evaluation = evaluateDirection('T004', 'ЦЧР', getProfile('АгроГен'));
    expect(evaluation).not.toBeNull();
    if (!evaluation) return;
    const hidden = renderToStaticMarkup(
      <DirectionCard evaluation={evaluation} showMoney={false} />,
    );
    expect(hidden).toContain('скрыто');
    expect(hidden).not.toContain('млн ₽');
    const shown = renderToStaticMarkup(<DirectionCard evaluation={evaluation} />);
    expect(shown).toContain('млн ₽');
  });

  it('PlanSummaryBar: showMoney=false → «бюджет: скрыто»', () => {
    const hidden = renderToStaticMarkup(<PlanSummaryBar summary={summary} showMoney={false} />);
    expect(hidden).toContain('бюджет: скрыто');
    expect(hidden).not.toContain('₽');
    const shown = renderToStaticMarkup(<PlanSummaryBar summary={summary} />);
    expect(shown).toContain('млн ₽');
  });
});
