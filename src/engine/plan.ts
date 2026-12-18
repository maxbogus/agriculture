/** Слой 2.6 — план: пользовательский рычаг поверх совокупной аллокации (UX-2). */
import { round2 } from './core';
import type { AllocationDecision } from './allocation';
import type { DirectionEvaluation } from './ranking';
import type { ClientProfile } from './types';

export type UserDecision = 'include' | 'exclude' | 'override';

export function candidateKey(ev: { traitId: string; regionCode: string }): string {
  return `${ev.traitId}:${ev.regionCode}`;
}

export interface PlanSummary {
  freePlots: number;
  freeBudgetMln: number;
  requestedPlots: number;
  requestedBudgetMln: number;
  includedPlots: number;
  includedBudgetMln: number;
  remainingPlots: number;
  remainingBudgetMln: number;
  deficitPlots: number;
  deficitBudgetMln: number;
}

export interface PlanDecision extends AllocationDecision {
  key: string;
  userDecision?: UserDecision | undefined;
}

export interface PlanResult {
  decisions: PlanDecision[];
  summary: PlanSummary;
}

function deferredReason(plotsDeficit: number, budgetDeficitMln: number): string {
  const parts: string[] = [];
  if (plotsDeficit > 0) parts.push(`дефицит ${plotsDeficit} делянок`);
  if (budgetDeficitMln > 0) parts.push(`дефицит бюджета ${budgetDeficitMln} млн ₽`);
  return parts.join('; ');
}

/** Подпись вердикта аллокации для карточки. */
export function planVerdictLabel(decision: PlanDecision): string {
  if (decision.verdict === 'included') return 'Включено';
  if (decision.verdict === 'excluded') return 'Исключено';
  const parts: string[] = [];
  if (decision.plotsDeficit > 0) parts.push(`дефицит ${decision.plotsDeficit} делянок`);
  if (decision.budgetDeficitMln > 0) parts.push(`дефицит бюджета ${decision.budgetDeficitMln} млн ₽`);
  return `Не влезает: ${parts.join('; ')}`;
}

/**
 * Построить план с учётом пользовательского рычага.
 * - exclude — исключить из плана;
 * - override — принудительно допустить (даже системно исключённый), но включить
 *   только если влезает в бегущий остаток (лимит не пробивается);
 * - иначе — следовать системе: включён только влезающий в остаток.
 */
export function buildPlan(
  candidates: DirectionEvaluation[],
  profile: ClientProfile,
  userDecisions: Record<string, UserDecision> = {},
): PlanResult {
  let remainingPlots = profile.freePlots;
  let remainingBudgetMln = profile.freeCycleBudgetMln;
  let includedPlots = 0;
  let includedBudgetMln = 0;
  let requestedPlots = 0;
  let requestedBudgetMln = 0;
  const decisions: PlanDecision[] = [];

  for (const ev of candidates) {
    const key = candidateKey(ev);
    const userDecision = userDecisions[key];
    const plotsRequired = ev.plotsPerCycle;
    const budgetRequiredMln = ev.genomicCostMln;
    const overridden = userDecision === 'override';
    const systemEligible = ev.status !== 'exclude' && ev.gates.termFits;

    if (userDecision === 'exclude') {
      decisions.push({
        key,
        userDecision,
        traitId: ev.traitId,
        regionCode: ev.regionCode,
        verdict: 'excluded',
        plotsRequired,
        budgetRequiredMln,
        plotsDeficit: 0,
        budgetDeficitMln: 0,
        remainingPlots,
        remainingBudgetMln,
        reason: 'исключено пользователем',
      });
      continue;
    }

    if (!systemEligible && !overridden) {
      const reasons = [...ev.reasons];
      if (!ev.gates.termFits) reasons.push('срок вне горизонта');
      decisions.push({
        key,
        userDecision,
        traitId: ev.traitId,
        regionCode: ev.regionCode,
        verdict: 'excluded',
        plotsRequired,
        budgetRequiredMln,
        plotsDeficit: 0,
        budgetDeficitMln: 0,
        remainingPlots,
        remainingBudgetMln,
        reason: reasons.join('; ') || 'не проходит ворота',
      });
      continue;
    }

    requestedPlots += plotsRequired;
    requestedBudgetMln = round2(requestedBudgetMln + budgetRequiredMln);

    const plotsDeficit = Math.max(0, plotsRequired - remainingPlots);
    const budgetDeficitMln = round2(Math.max(0, budgetRequiredMln - remainingBudgetMln));

    if (plotsDeficit === 0 && budgetDeficitMln === 0) {
      remainingPlots -= plotsRequired;
      remainingBudgetMln = round2(remainingBudgetMln - budgetRequiredMln);
      includedPlots += plotsRequired;
      includedBudgetMln = round2(includedBudgetMln + budgetRequiredMln);
      decisions.push({
        key,
        userDecision,
        traitId: ev.traitId,
        regionCode: ev.regionCode,
        verdict: 'included',
        plotsRequired,
        budgetRequiredMln,
        plotsDeficit: 0,
        budgetDeficitMln: 0,
        remainingPlots,
        remainingBudgetMln,
        reason: overridden ? 'включено по переопределению' : 'включено в пределах остатка',
      });
    } else {
      decisions.push({
        key,
        userDecision,
        traitId: ev.traitId,
        regionCode: ev.regionCode,
        verdict: 'deferred',
        plotsRequired,
        budgetRequiredMln,
        plotsDeficit,
        budgetDeficitMln,
        remainingPlots,
        remainingBudgetMln,
        reason: deferredReason(plotsDeficit, budgetDeficitMln),
      });
    }
  }

  return {
    decisions,
    summary: {
      freePlots: profile.freePlots,
      freeBudgetMln: profile.freeCycleBudgetMln,
      requestedPlots,
      requestedBudgetMln,
      includedPlots,
      includedBudgetMln,
      remainingPlots,
      remainingBudgetMln,
      deficitPlots: Math.max(0, requestedPlots - profile.freePlots),
      deficitBudgetMln: round2(Math.max(0, requestedBudgetMln - profile.freeCycleBudgetMln)),
    },
  };
}
