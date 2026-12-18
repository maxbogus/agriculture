/** Слой 2.5 — совокупная аллокация: бегущий остаток делянок и бюджета (UX-1). */
import { round2 } from './core';
import type { DirectionEvaluation } from './ranking';
import type { ClientProfile } from './types';

export type AllocationVerdict = 'included' | 'deferred' | 'excluded';

export interface AllocationOptions {
  /** Считать занятую нишу блокером (по умолчанию — предупреждение/понижение из ranking). */
  blockOccupiedNiche?: boolean;
}

export interface AllocationDecision {
  traitId: string;
  regionCode: string;
  verdict: AllocationVerdict;
  plotsRequired: number;
  budgetRequiredMln: number;
  /** Дефицит делянок (0 — влезает). */
  plotsDeficit: number;
  /** Дефицит бюджета, млн ₽ (0 — влезает). */
  budgetDeficitMln: number;
  /** Остаток делянок после решения. */
  remainingPlots: number;
  /** Остаток бюджета, млн ₽, после решения. */
  remainingBudgetMln: number;
  reason: string;
}

export interface AllocationResult {
  totalPlots: number;
  totalBudgetMln: number;
  remainingPlots: number;
  remainingBudgetMln: number;
  includedPlots: number;
  includedBudgetMln: number;
  decisions: AllocationDecision[];
}

function deferredReason(plotsDeficit: number, budgetDeficitMln: number): string {
  const parts: string[] = [];
  if (plotsDeficit > 0) parts.push(`дефицит ${plotsDeficit} делянок`);
  if (budgetDeficitMln > 0) parts.push(`дефицит бюджета ${budgetDeficitMln} млн ₽`);
  return parts.join('; ');
}

/**
 * Последовательно распределить кандидатов в рамках бегущего остатка.
 *
 * Включён только тот, кто проходит ворота (не exclude, срок в горизонте, ниша)
 * и влезает в остаток и по делянкам, и по бюджету. Иначе — deferred (с точным
 * дефицитом делянок/бюджета) или excluded (не прошёл ворота).
 */
export function allocate(
  candidates: DirectionEvaluation[],
  profile: ClientProfile,
  options: AllocationOptions = {},
): AllocationResult {
  let remainingPlots = profile.freePlots;
  let remainingBudgetMln = profile.freeCycleBudgetMln;
  let includedPlots = 0;
  let includedBudgetMln = 0;
  const decisions: AllocationDecision[] = [];

  for (const ev of candidates) {
    const plotsRequired = ev.plotsPerCycle;
    const budgetRequiredMln = ev.genomicCostMln;
    const nicheBlocked = options.blockOccupiedNiche === true && ev.occupied;
    const hardExcluded = ev.status === 'exclude' || !ev.gates.termFits || nicheBlocked;

    if (hardExcluded) {
      const reasons: string[] = [];
      if (ev.status === 'exclude') reasons.push(...ev.reasons);
      if (!ev.gates.termFits) reasons.push('срок вне горизонта');
      if (nicheBlocked) reasons.push('ниша занята');
      decisions.push({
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

    const plotsDeficit = Math.max(0, plotsRequired - remainingPlots);
    const budgetDeficitMln = round2(Math.max(0, budgetRequiredMln - remainingBudgetMln));

    if (plotsDeficit === 0 && budgetDeficitMln === 0) {
      remainingPlots -= plotsRequired;
      remainingBudgetMln = round2(remainingBudgetMln - budgetRequiredMln);
      includedPlots += plotsRequired;
      includedBudgetMln = round2(includedBudgetMln + budgetRequiredMln);
      decisions.push({
        traitId: ev.traitId,
        regionCode: ev.regionCode,
        verdict: 'included',
        plotsRequired,
        budgetRequiredMln,
        plotsDeficit: 0,
        budgetDeficitMln: 0,
        remainingPlots,
        remainingBudgetMln,
        reason: 'включено в пределах остатка',
      });
    } else {
      decisions.push({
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
    totalPlots: profile.freePlots,
    totalBudgetMln: profile.freeCycleBudgetMln,
    remainingPlots,
    remainingBudgetMln,
    includedPlots,
    includedBudgetMln,
    decisions,
  };
}
