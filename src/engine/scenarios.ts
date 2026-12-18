/** Сценарии входа: «знаю, чего хочу» (портфель) и «не знаю, какие признаки» (каталог). */
import { CATALOG, PORTFOLIO, PROFILES } from './data';
import { capacityCheck, round2 } from './core';
import { evaluateDirection } from './ranking';
import type { DirectionEvaluation } from './ranking';
import { getCatalogTrait, getEffectRow, resolveProfileRegions, resolveTraitId } from './references';
import type { ClientProfile, PortfolioOrder } from './types';

export interface AlternativeRegion {
  regionCode: string;
  effect: number;
  interpretation: string;
  /** Доступна ли переадресация: цель проходит полный предикат (UX-22). */
  available: boolean;
  /** Причины недоступности (пусто, если `available`). */
  reasons: string[];
  /** Ниша занята — блок переадресации. */
  occupied: boolean;
}

export type FinalOutcome =
  | { kind: 'included' }
  | { kind: 'redirected'; regionCode: string; effect: number }
  | { kind: 'deferred'; deficit: number }
  | { kind: 'rejected' }
  | { kind: 'unrecognized' };

/** Итог направления «в заказ»: следует рекомендации автоматически, без ручного действия. */
export function deriveFinal(
  evaluation: DirectionEvaluation | null,
  alternatives: AlternativeRegion[] = [],
): FinalOutcome {
  if (!evaluation) return { kind: 'unrecognized' };
  if (evaluation.status === 'recommend') return { kind: 'included' };
  if (evaluation.status === 'defer') {
    return { kind: 'deferred', deficit: evaluation.capacity.deficit };
  }
  const alt = alternatives.find((item) => item.available);
  if (alt) return { kind: 'redirected', regionCode: alt.regionCode, effect: alt.effect };
  return { kind: 'rejected' };
}

/** Человекочитаемая подпись итога для карточки-трейса. */
export function finalLabel(finalOutcome: FinalOutcome): string {
  switch (finalOutcome.kind) {
    case 'included':
      return 'включено';
    case 'redirected':
      return `переадресовано в ${finalOutcome.regionCode} (${finalOutcome.effect.toFixed(2)})`;
    case 'deferred':
      return `Вернуть в очередь, когда свободно ≥${finalOutcome.deficit}; сейчас дефицит ${finalOutcome.deficit}`;
    case 'rejected':
      return 'не включено';
    case 'unrecognized':
      return 'не распознано';
  }
}

/** Подпись рекомендации: рекомендовано / отложено / отклонено (UX-4). */
export function recommendationLabel(evaluation: DirectionEvaluation | null): string {
  if (!evaluation) return 'не распознано';
  switch (evaluation.status) {
    case 'recommend':
      return 'рекомендовано';
    case 'defer':
      return 'отложено';
    case 'exclude':
      return 'отклонено';
  }
}

/** Статус заявки: «заявлен» → «новая» (UX-4). */
export function orderStatusLabel(orderStatus: string | undefined): string {
  if (!orderStatus || orderStatus === 'заявлен') return 'новая';
  return orderStatus;
}

export interface OrderAnalysis {
  order: PortfolioOrder;
  traitId: string | null;
  evaluation: DirectionEvaluation | null;
  alternatives: AlternativeRegion[];
  final: FinalOutcome;
}

export interface PrioritizeResult {
  profile: ClientProfile;
  orders: OrderAnalysis[];
  declaredCapacity: { required: number; free: number; fits: boolean; deficit: number };
  recommended: DirectionEvaluation[];
  deferred: DirectionEvaluation[];
  excluded: DirectionEvaluation[];
}

export interface PortfolioCommitments {
  inWorkPlots: number;
  inWorkBudgetMln: number;
  inWorkOrders: number;
}

/** Занятые «в работе» делянки и бюджет (для шапки сценария, UX-11). */
export function portfolioCommitments(result: PrioritizeResult): PortfolioCommitments {
  let inWorkPlots = 0;
  let inWorkBudgetMln = 0;
  let inWorkOrders = 0;
  for (const item of result.orders) {
    if (item.order.status !== 'в работе') continue;
    const trait = item.traitId ? getCatalogTrait(item.traitId) : undefined;
    if (!trait) continue;
    inWorkPlots += trait.plotsPerCycle;
    inWorkBudgetMln += trait.genomicCostMln;
    inWorkOrders += 1;
  }
  return { inWorkPlots, inWorkBudgetMln: round2(inWorkBudgetMln), inWorkOrders };
}

export function getProfile(nameOrIndex: string | number): ClientProfile {
  if (typeof nameOrIndex === 'number') {
    const profile = PROFILES[nameOrIndex];
    if (!profile) throw new Error(`Профиль #${nameOrIndex} не найден`);
    return profile;
  }
  const needle = nameOrIndex.toLowerCase();
  const found = PROFILES.find((profile) => profile.name.toLowerCase().includes(needle));
  if (!found) throw new Error(`Профиль «${nameOrIndex}» не найден`);
  return found;
}

/**
 * Цели переадресации валидируются полным предикатом (UX-22): положительный
 * эффект, срок в горизонте, делянки, бюджет и свободная ниша. Не прошедшая
 * предикат цель остаётся в списке с `available: false` и причинами.
 */
function alternativesFor(
  traitId: string,
  targetRegion: string,
  profile: ClientProfile,
  profileRegions: string[],
): AlternativeRegion[] {
  const out: AlternativeRegion[] = [];
  for (const regionCode of profileRegions) {
    if (regionCode === targetRegion) continue;
    const row = getEffectRow(traitId, regionCode);
    if (!row || row.interpretation !== 'прибавка' || row.effect === null) continue;
    const evaluation = evaluateDirection(traitId, regionCode, profile, { enforceCapacity: false });
    if (!evaluation) continue;
    const reasons: string[] = [];
    if (!evaluation.gates.termFits) {
      reasons.push(
        `срок ${evaluation.termMin}–${evaluation.termMax} > горизонта ${evaluation.horizonYears}`,
      );
    }
    if (!evaluation.gates.plotsFit) {
      reasons.push(
        `дефицит ${evaluation.capacity.deficit} делянок (нужно ${evaluation.capacity.required}, свободно ${evaluation.capacity.free})`,
      );
    }
    if (!evaluation.gates.budgetFits) {
      reasons.push(
        `геномный анализ ${evaluation.genomicCostMln} млн > свободный бюджет ${profile.freeCycleBudgetMln} млн`,
      );
    }
    if (evaluation.occupied) {
      reasons.push(
        `ниша занята: ${evaluation.competition
          .map((item) => `${item.variety} (${item.applicant}, ${item.admissionYear})`)
          .join('; ')}`,
      );
    }
    out.push({
      regionCode,
      effect: row.effect,
      interpretation: row.interpretation,
      available: reasons.length === 0,
      reasons,
      occupied: evaluation.occupied,
    });
  }
  return out.sort((a, b) => Number(b.available) - Number(a.available) || b.effect - a.effect);
}

/** Сценарий «знаю, чего хочу»: приоритизация заявленного портфеля. */
export function prioritizePortfolio(
  profile: ClientProfile,
  portfolio: PortfolioOrder[] = PORTFOLIO,
): PrioritizeResult {
  const profileRegions = resolveProfileRegions(profile);
  const orders: OrderAnalysis[] = portfolio.map((order) => {
    const traitId = resolveTraitId(order.culture, order.traitName);
    const evaluation = traitId
      ? evaluateDirection(traitId, order.targetRegionCode, profile, {
          enforceCapacity: order.status === 'заявлен',
        })
      : null;
    const alternatives =
      traitId && evaluation && evaluation.status !== 'recommend'
        ? alternativesFor(traitId, order.targetRegionCode, profile, profileRegions)
        : [];
    return { order, traitId, evaluation, alternatives, final: deriveFinal(evaluation, alternatives) };
  });

  const declared = portfolio.filter((order) => order.status === 'заявлен');
  const required = declared.reduce((sum, order) => {
    const traitId = resolveTraitId(order.culture, order.traitName);
    const trait = traitId ? getCatalogTrait(traitId) : undefined;
    return sum + (trait?.plotsPerCycle ?? 0);
  }, 0);
  const declaredCapacity = capacityCheck(required, profile.freePlots);

  const evaluations = orders
    .map((item) => item.evaluation)
    .filter((item): item is DirectionEvaluation => item !== null);

  return {
    profile,
    orders,
    declaredCapacity,
    recommended: evaluations.filter((item) => item.status === 'recommend'),
    deferred: evaluations.filter((item) => item.status === 'defer'),
    excluded: evaluations.filter((item) => item.status === 'exclude'),
  };
}

export interface DiscoverResult {
  profile: ClientProfile;
  regions: string[];
  candidates: DirectionEvaluation[];
  recommended: DirectionEvaluation[];
  deferred: DirectionEvaluation[];
}

/** Сценарий «не знаю, какие признаки»: подбор по регионам профиля и каталогу. */
export function discoverDirections(
  profile: ClientProfile,
  regions?: string[],
): DiscoverResult {
  const targetRegions = regions ?? resolveProfileRegions(profile);
  const candidates: DirectionEvaluation[] = [];
  for (const regionCode of targetRegions) {
    for (const trait of CATALOG) {
      const evaluation = evaluateDirection(trait.traitId, regionCode, profile);
      if (evaluation && evaluation.gates.effectPositive) {
        candidates.push(evaluation);
      }
    }
  }
  const byScore = (a: DirectionEvaluation, b: DirectionEvaluation): number =>
    b.transparentScore - a.transparentScore;
  return {
    profile,
    regions: targetRegions,
    candidates,
    recommended: candidates.filter((item) => item.status === 'recommend').sort(byScore),
    deferred: candidates.filter((item) => item.status === 'defer').sort(byScore),
  };
}
