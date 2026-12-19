/**
 * §6 Экономическое обоснование для клиента — сторона затрат и мощностей.
 *
 * Эффект дан как −1..+1 без единиц, поэтому выручку на этих данных не посчитать:
 * считаем только высвобождаемые мощности, сэкономленный геномный анализ и
 * переносы/замены, которые не стоят дороже.
 */
import { getCatalogTrait } from './references';
import type { DiscoverResult, PrioritizeResult } from './scenarios';

export interface EconomicsSavings {
  orderId: string;
  traitId: string;
  regionCode: string;
  reason: string;
  freedPlots: number;
  /** Делянок / свободных (×): во сколько раз высвобождаемое больше фонда свободных (UX-20). */
  freedPlotsMultiple: number;
  savedGenomicMln: number;
}

export interface Replacement {
  traitId: string;
  culture: string;
  trait: string;
  regions: Array<{ regionCode: string; effect: number }>;
  plotsTotal: number;
  genomicCostMln: number;
  cycleYears: number;
}

export interface Transfer {
  orderId: string;
  traitId: string;
  fromRegion: string;
  toRegion: string;
  effectFrom: number;
  effectTo: number;
  plots: number;
  cycleYears: number;
  genomicCostMln: number;
  note: string;
}

/** Нетто «высвобождено − использовано»: убирает двойной счёт отказа и переадресации (UX-20). */
export interface EconomicsNet {
  /** Высвобождено при отказе (брутто). */
  freedPlotsGross: number;
  freedGenomicGrossMln: number;
  /** Использовано переадресацией тех же заказов — те же делянки/анализ, не новая экономия. */
  usedPlots: number;
  usedGenomicMln: number;
  /** Нетто = высвобождено − использовано. */
  freedPlotsNet: number;
  freedGenomicNetMln: number;
}

export interface EconomicsReport {
  freePlots: number;
  freeBudgetMln: number;
  savings: EconomicsSavings[];
  replacements: Replacement[];
  transfers: Transfer[];
  net: EconomicsNet;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function economicsReport(
  portfolio: PrioritizeResult,
  discover: DiscoverResult,
): EconomicsReport {
  const freePlots = portfolio.profile.freePlots;
  const savings: EconomicsSavings[] = [];
  const transfers: Transfer[] = [];

  for (const item of portfolio.orders) {
    const evaluation = item.evaluation;
    if (!evaluation || item.order.status !== 'заявлен') continue;
    if (evaluation.status !== 'exclude') continue;

    const effectRejected =
      evaluation.interpretation === 'потеря потенциала' ||
      evaluation.interpretation === 'нейтрально';
    if (effectRejected) {
      savings.push({
        orderId: item.order.orderId,
        traitId: evaluation.traitId,
        regionCode: evaluation.regionCode,
        reason: evaluation.reasons.join('; '),
        freedPlots: evaluation.plotsPerCycle,
        freedPlotsMultiple: freePlots > 0 ? round2(evaluation.plotsPerCycle / freePlots) : 0,
        savedGenomicMln: evaluation.genomicCostMln,
      });
    }

    const alternative = item.alternatives.find((item) => item.available);
    if (alternative && evaluation.effect !== null) {
      transfers.push({
        orderId: item.order.orderId,
        traitId: evaluation.traitId,
        fromRegion: evaluation.regionCode,
        toRegion: alternative.regionCode,
        effectFrom: evaluation.effect,
        effectTo: alternative.effect,
        plots: evaluation.plotsPerCycle,
        cycleYears: evaluation.cycleYears,
        genomicCostMln: evaluation.genomicCostMln,
        note: 'перенос меняет знак пользы без изменения мощностей и стоимости',
      });
    }
  }

  const portfolioTraitIds = new Set(
    portfolio.orders
      .map((item) => item.traitId)
      .filter((traitId): traitId is string => traitId !== null),
  );

  const groups = new Map<string, Replacement>();
  for (const evaluation of discover.recommended) {
    if (portfolioTraitIds.has(evaluation.traitId)) continue;
    if (evaluation.effect === null) continue;
    const trait = getCatalogTrait(evaluation.traitId);
    if (!trait) continue;
    const group = groups.get(evaluation.traitId) ?? {
      traitId: evaluation.traitId,
      culture: evaluation.culture,
      trait: evaluation.trait,
      regions: [],
      plotsTotal: 0,
      genomicCostMln: 0,
      cycleYears: trait.cycleYears,
    };
    group.regions.push({ regionCode: evaluation.regionCode, effect: evaluation.effect });
    group.plotsTotal += evaluation.plotsPerCycle;
    group.genomicCostMln = round2(group.genomicCostMln + evaluation.genomicCostMln);
    groups.set(evaluation.traitId, group);
  }

  const replacements = [...groups.values()].sort(
    (a, b) => b.plotsTotal - a.plotsTotal || a.traitId.localeCompare(b.traitId),
  );

  // Нетто убирает двойной счёт: заказ, попавший и в отказ, и в переадресацию,
  // учитывается как использованный, а не как новая экономия (UX-20).
  const savingsOrderIds = new Set(savings.map((item) => item.orderId));
  const usedTransfers = transfers.filter((item) => savingsOrderIds.has(item.orderId));
  const freedPlotsGross = savings.reduce((sum, item) => sum + item.freedPlots, 0);
  const freedGenomicGrossMln = round2(savings.reduce((sum, item) => sum + item.savedGenomicMln, 0));
  const usedPlots = usedTransfers.reduce((sum, item) => sum + item.plots, 0);
  const usedGenomicMln = round2(usedTransfers.reduce((sum, item) => sum + item.genomicCostMln, 0));
  const net: EconomicsNet = {
    freedPlotsGross,
    freedGenomicGrossMln,
    usedPlots,
    usedGenomicMln,
    freedPlotsNet: freedPlotsGross - usedPlots,
    freedGenomicNetMln: round2(freedGenomicGrossMln - usedGenomicMln),
  };

  return {
    freePlots,
    freeBudgetMln: portfolio.profile.freeCycleBudgetMln,
    savings,
    replacements,
    transfers,
    net,
  };
}
