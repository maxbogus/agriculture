/** Сценарии входа: «знаю, чего хочу» (портфель) и «не знаю, какие признаки» (каталог). */
import { CATALOG, PROFILES, portfolioForCompany } from './data';
import { capacityCheck, round2 } from './core';
import { evaluateDirection } from './ranking';
import type { DirectionEvaluation } from './ranking';
import { getCatalogTrait, getEffectRow, resolveProfileRegions, resolveRegionCode, resolveTraitId } from './references';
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
  | { kind: 'unrecognized' }
  | { kind: 'inWork'; plots: number };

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
      return `не имеет смысла: не влезает в мощности (дефицит ${finalOutcome.deficit})`;
    case 'rejected':
      return 'не включено';
    case 'unrecognized':
      return 'не распознано';
    case 'inWork':
      return `занимает ${finalOutcome.plots}, изменить нельзя`;
  }
}

/** Подпись рекомендации: рекомендовано / отложено / отклонено (UX-4). */
export function recommendationLabel(evaluation: DirectionEvaluation | null): string {
  if (!evaluation) return 'не распознано';
  if (evaluation.inWork) return 'занято';
  switch (evaluation.status) {
    case 'recommend':
      return 'рекомендовано';
    case 'defer':
      return 'не имеет смысла';
    case 'exclude':
      return 'отклонено';
  }
}

/**
 * Причина «не имеет смысла» для направления, не влезающего в мощности (RS-1).
 * `null` — направление выполнимо или отклонено по другим воротам.
 */
export function infeasibleReason(evaluation: DirectionEvaluation | null): string | null {
  if (!evaluation || evaluation.status !== 'defer') return null;
  return (
    evaluation.reasons.find((item) => item.includes('не имеет смысла')) ??
    `не имеет смысла: не влезает в мощности (нужно ${evaluation.capacity.required} делянок, свободно ${evaluation.capacity.free})`
  );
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

/** Направление, уже занятое портфелем: «в работе» или цель переадресации заявки. */
export interface CommittedDirection {
  traitId: string;
  regionCode: string;
  kind: 'inWork' | 'redirected';
  sourceOrderId: string;
}

/**
 * Занятые портфелем направления (UX-3): заказы «в работе» и цели переадресации
 * заявленных заказов. Подбор по каталогу не должен предлагать их как новые.
 */
export function committedDirections(
  profile: ClientProfile,
  portfolio: PortfolioOrder[] = portfolioForCompany(profile.company),
): CommittedDirection[] {
  const profileRegions = resolveProfileRegions(profile);
  const out: CommittedDirection[] = [];
  for (const order of portfolio) {
    const traitId = resolveTraitId(order.culture, order.traitName);
    if (!traitId) continue;
    if (order.status === 'в работе') {
      const regionCode = resolveRegionCode(order.targetRegionCode) ?? order.targetRegionCode;
      if (!profileRegions.includes(regionCode)) continue;
      out.push({
        traitId,
        regionCode,
        kind: 'inWork',
        sourceOrderId: order.orderId,
      });
      continue;
    }
    const evaluation = evaluateDirection(traitId, order.targetRegionCode, profile, {
      enforceCapacity: true,
    });
    if (!evaluation || evaluation.status !== 'exclude') continue;
    const alternatives = alternativesFor(traitId, order.targetRegionCode, profile, profileRegions);
    const alt = alternatives.find((item) => item.available);
    if (alt) {
      out.push({ traitId, regionCode: alt.regionCode, kind: 'redirected', sourceOrderId: order.orderId });
    }
  }
  return out;
}

/** Подпись занятого направления: «уже в работе» / «из переадресации P04». */
export function commitmentLabel(commitment: CommittedDirection): string {
  return commitment.kind === 'inWork'
    ? 'уже в работе'
    : `из переадресации ${commitment.sourceOrderId}`;
}

/** Сценарий «знаю, чего хочу»: приоритизация заявленного портфеля. */
export function prioritizePortfolio(
  profile: ClientProfile,
  portfolio: PortfolioOrder[] = portfolioForCompany(profile.company),
): PrioritizeResult {
  const profileRegions = resolveProfileRegions(profile);
  const validPortfolio = portfolio.filter((order) =>
    profileRegions.includes(resolveRegionCode(order.targetRegionCode) ?? order.targetRegionCode),
  );
  const orders: OrderAnalysis[] = validPortfolio.map((order) => {
    const traitId = resolveTraitId(order.culture, order.traitName);
    const inWork = order.status === 'в работе';
    const evaluation = traitId
      ? evaluateDirection(traitId, order.targetRegionCode, profile, {
          enforceCapacity: !inWork,
          inWork,
        })
      : null;
    const alternatives =
      !inWork && traitId && evaluation && evaluation.status !== 'recommend'
        ? alternativesFor(traitId, order.targetRegionCode, profile, profileRegions)
        : [];
    const final: FinalOutcome = inWork
      ? { kind: 'inWork', plots: evaluation?.plotsPerCycle ?? 0 }
      : deriveFinal(evaluation, alternatives);
    return { order, traitId, evaluation, alternatives, final };
  });

  const declared = validPortfolio.filter((order) => order.status === 'заявлен');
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
  /** Все оценённые направления, включая отклонённые (полнота журнала, UX-21). */
  evaluated: DirectionEvaluation[];
  /** Направления, уже занятые портфелем: «в работе» и цели переадресаций (UX-3). */
  committed: CommittedDirection[];
}

/** Сценарий «не знаю, какие признаки»: подбор по регионам профиля и каталогу. */
export function discoverDirections(
  profile: ClientProfile,
  regions?: string[],
  portfolio: PortfolioOrder[] = portfolioForCompany(profile.company),
): DiscoverResult {
  const targetRegions = regions ?? resolveProfileRegions(profile);
  const committed = committedDirections(profile, portfolio);
  const committedKeys = new Set(committed.map((item) => `${item.traitId}:${item.regionCode}`));
  const candidates: DirectionEvaluation[] = [];
  const evaluated: DirectionEvaluation[] = [];
  for (const regionCode of targetRegions) {
    for (const trait of CATALOG) {
      if (committedKeys.has(`${trait.traitId}:${regionCode}`)) continue;
      const evaluation = evaluateDirection(trait.traitId, regionCode, profile);
      if (!evaluation) continue;
      evaluated.push(evaluation);
      if (evaluation.gates.effectPositive) {
        candidates.push(evaluation);
      }
    }
  }
  const confidenceRank = (level: DirectionEvaluation['confidence']): number =>
    level === 'высокий' ? 3 : level === 'средний' ? 2 : 1;
  const byScore = (a: DirectionEvaluation, b: DirectionEvaluation): number =>
    b.transparentScore - a.transparentScore ||
    confidenceRank(b.confidence) - confidenceRank(a.confidence);
  return {
    profile,
    regions: targetRegions,
    candidates,
    recommended: candidates.filter((item) => item.status === 'recommend').sort(byScore),
    deferred: candidates.filter((item) => item.status === 'defer').sort(byScore),
    evaluated,
    committed,
  };
}
