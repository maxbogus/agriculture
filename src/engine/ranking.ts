/** Слой 2 — ранжирование: прозрачная формула, вклад каждого фактора раскрыт. */
import { MARKET } from './data';
import { yearsLabel } from './format';
import { demandNote } from './legends';
import {
  aggregateTrait,
  capacityCheck,
  classifyEffect,
  cycleCostMln,
  round2,
} from './core';
import type { AggregateTraitView, CapacityResult } from './core';
import { findCompetition, getCatalogTrait, getEffectRow } from './references';
import type { ClientProfile, Interpretation, MarketRow } from './types';

export type DirectionStatus = 'recommend' | 'defer' | 'exclude';

/**
 * Веса прозрачного ранжирования (слой 2). Это порядковые приоритеты для
 * сравнения направлений ВНУТРИ одного статуса, а не калиброванные
 * коэффициенты: решение «рекомендовать / отложить / отклонить» принимают
 * детерминированные ворота (`evaluateDirection`: эффект > 0 → срок ≤ горизонта
 * → мощности → бюджет), балл только упорядочивает прошедших ворота. Поэтому
 * разумное изменение весов не переворачивает статус.
 */
export const WEIGHTS = {
  effect: 1,
  demand: 0.5,
  termSpeed: 0.5,
  occupiedNichePenalty: 0.2,
} as const;

/** Вклад одного фактора в прозрачное сравнение направлений. */
export interface FactorContribution {
  key: string;
  label: string;
  value: number;
  weight: number;
  contribution: number;
  note: string;
}

export interface CompetitionInfo {
  variety: string;
  applicant: string;
  admissionYear: number;
}

export interface DirectionEvaluation {
  traitId: string;
  culture: string;
  trait: string;
  regionCode: string;
  interpretation: Interpretation;
  effect: number | null;
  status: DirectionStatus;
  reasons: string[];
  notes: string[];
  gates: {
    cultivated: boolean;
    effectPositive: boolean;
    termFits: boolean;
    budgetFits: boolean;
    plotsFit: boolean;
  };
  termMin: number;
  termMax: number;
  cycleYears: number;
  termRisk: boolean;
  horizonYears: number;
  genomicCostMln: number;
  cycleCostMln: number;
  plotsPerCycle: number;
  capacity: CapacityResult;
  confidence: AggregateTraitView['confidence'];
  /** Маркеры признака известны? (бейдж «маркеры неизвестны», UX-25). */
  markersKnown: boolean;
  /** Флаг низкой уверенности (UX-25). */
  confidenceFlag: boolean;
  aggregate: AggregateTraitView;
  factors: FactorContribution[];
  transparentScore: number;
  competition: CompetitionInfo[];
  occupied: boolean;
  inWork: boolean;
}

function marketRow(culture: string, regionCode: string): MarketRow | undefined {
  return MARKET.find((m) => m.culture === culture && m.regionCode === regionCode);
}

export interface EvaluateOptions {
  /** Применять ли гейт свободных мощностей (по умолчанию да; для «в работе» — нет). */
  enforceCapacity?: boolean;
  /** Направление уже занято портфелем («в работе»): дефицит не считается новой аллокацией (UX-3). */
  inWork?: boolean;
}

/**
 * Оценить направление «признак × регион» для профиля.
 *
 * Решение (рекомендовать / отложить / отклонить) принимается детерминированными
 * воротами, а не свёрнутым баллом. Балл `transparentScore` — только для порядка
 * внутри рекомендаций и всегда показан с раскладкой по факторам.
 */
export function evaluateDirection(
  traitId: string,
  regionCode: string,
  profile: ClientProfile,
  options: EvaluateOptions = {},
): DirectionEvaluation | null {
  const trait = getCatalogTrait(traitId);
  if (!trait) return null;

  const enforceCapacity = options.enforceCapacity ?? true;
  const inWork = options.inWork ?? false;
  const effectRow = getEffectRow(traitId, regionCode);
  const interpretation: Interpretation = effectRow?.interpretation ?? 'культура не возделывается';
  const effect = effectRow?.effect ?? null;
  const cultivated = effectRow?.cultivated ?? false;
  const sign = effectRow ? classifyEffect(effectRow) : 'not-cultivated';

  const capacity = capacityCheck(trait.plotsPerCycle, profile.freePlots);
  const horizonYears = profile.planningHorizonYears;
  const termFits = trait.termMin <= horizonYears;
  const termRisk = trait.termMax > horizonYears;
  const budgetFits = trait.genomicCostMln <= profile.freeCycleBudgetMln;
  const effectPositive = sign === 'positive';

  const reasons: string[] = [];
  const notes: string[] = [];
  let status: DirectionStatus = 'recommend';

  if (!cultivated) {
    status = 'exclude';
    reasons.push('культура не возделывается в регионе');
  } else if (sign === 'negative') {
    status = 'exclude';
    reasons.push('потеря потенциала');
  } else if (sign === 'neutral') {
    status = 'exclude';
    reasons.push('нейтрально: нет подтверждённой пользы');
  }

  if (status !== 'exclude') {
    if (!termFits) {
      status = 'exclude';
      reasons.push(`срок ${trait.termMin}–${trait.termMax} > горизонта ${horizonYears}`);
    } else if (!budgetFits) {
      status = 'exclude';
      reasons.push(
        `геномный анализ ${trait.genomicCostMln} млн > свободный бюджет ${profile.freeCycleBudgetMln} млн`,
      );
    } else if (enforceCapacity && !capacity.fits) {
      status = 'defer';
      reasons.push(
        `не имеет смысла: не влезает в мощности (нужно ${capacity.required} делянок, свободно ${capacity.free})`,
      );
    } else if (inWork && !capacity.fits) {
      notes.push(`занято: ${trait.plotsPerCycle} делянок`);
    }
  }

  if (termRisk && termFits) {
    notes.push(`выходит за горизонт на ${yearsLabel(trait.termMax - horizonYears)}`);
  }

  const competitionRows = findCompetition(traitId, regionCode);
  const competition: CompetitionInfo[] = competitionRows.map((row) => ({
    variety: row.variety,
    applicant: row.applicant,
    admissionYear: row.admissionYear,
  }));
  const occupied = competition.length > 0;
  if (occupied) {
    notes.push(
      `предупреждение: ниша занята; возможно замещение: ${competition
        .map((c) => `${c.variety} (${c.applicant}, ${c.admissionYear})`)
        .join('; ')}`,
    );
  }

  const market = marketRow(trait.culture, regionCode);
  const factors: FactorContribution[] = [];
  if (effect !== null) {
    factors.push({
      key: 'effect',
      label: 'Региональный эффект',
      value: effect,
      weight: WEIGHTS.effect,
      contribution: round2(effect * WEIGHTS.effect),
      note: interpretation,
    });
  }
  if (market) {
    factors.push({
      key: 'demand',
      label: 'Спрос (индекс 0–1)',
      value: market.demandIndex,
      weight: WEIGHTS.demand,
      contribution: round2(market.demandIndex * WEIGHTS.demand),
      note: demandNote(market.demandTrend),
    });
  }
  const termSignal = round2(1 / Math.max(1, trait.termMin));
  factors.push({
    key: 'term',
    label: 'Скорость (1/срок)',
    value: termSignal,
    weight: WEIGHTS.termSpeed,
    contribution: round2(termSignal * WEIGHTS.termSpeed),
    note: `цикл ${yearsLabel(trait.cycleYears)}`,
  });
  if (occupied) {
    factors.push({
      key: 'niche',
      label: 'Занятая ниша (понижение)',
      value: 1,
      weight: WEIGHTS.occupiedNichePenalty,
      contribution: -WEIGHTS.occupiedNichePenalty,
      note: 'предупреждение: возможно замещение',
    });
  }
  const transparentScore = round2(factors.reduce((sum, f) => sum + f.contribution, 0));
  const aggregateView = aggregateTrait(trait);

  return {
    traitId,
    culture: trait.culture,
    trait: trait.trait,
    regionCode,
    interpretation,
    effect,
    status,
    reasons,
    notes,
    gates: { cultivated, effectPositive, termFits, budgetFits, plotsFit: capacity.fits },
    termMin: trait.termMin,
    termMax: trait.termMax,
    cycleYears: trait.cycleYears,
    termRisk,
    horizonYears,
    genomicCostMln: trait.genomicCostMln,
    cycleCostMln: cycleCostMln(trait),
    plotsPerCycle: trait.plotsPerCycle,
    capacity,
    confidence: aggregateView.confidence,
    markersKnown: trait.markersKnown,
    confidenceFlag: aggregateView.confidence === 'низкий',
    aggregate: aggregateView,
    factors,
    transparentScore,
    competition,
    occupied,
    inWork,
  };
}
