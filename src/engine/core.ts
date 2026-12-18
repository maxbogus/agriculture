/** Слой 1 — ядро расчёта: эффект, срок, стоимость, дефицит мощностей. */
import type { CatalogTrait, ConfidenceLevel, EffectRow, Interpretation } from './types';

/** Знак регионального эффекта. */
export type EffectSign = 'positive' | 'neutral' | 'negative' | 'not-cultivated';

export function classifyEffect(row: EffectRow): EffectSign {
  switch (row.interpretation) {
    case 'прибавка':
      return 'positive';
    case 'нейтрально':
      return 'neutral';
    case 'потеря потенциала':
      return 'negative';
    default:
      return 'not-cultivated';
  }
}

/** Округление до копеек/сотых млн. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Полная стоимость цикла: геномный анализ + полевая оценка × цикл. */
export function cycleCostMln(trait: CatalogTrait, cycleYears: number = trait.cycleYears): number {
  return round2(trait.genomicCostMln + trait.fieldCostMlnPerYear * cycleYears);
}

/** Стоимость первого года: геномный анализ + одна полевая оценка. */
export function firstYearCostMln(trait: CatalogTrait): number {
  return round2(trait.genomicCostMln + trait.fieldCostMlnPerYear);
}

/**
 * Уровень уверенности по `reqs.md §5` (конструируемое допущение):
 * - низкий: полигенный, либо маркеры не определены, либо разброс срока ≥ 4 лет;
 * - высокий: моногенный, маркер известен, h² ≥ 0.8;
 * - средний: остальное (олигогенный с маркерами, либо моногенный h² < 0.8).
 */
export function confidenceLevel(trait: CatalogTrait): ConfidenceLevel {
  const spread = trait.termMax - trait.termMin;
  if (trait.architecture === 'полигенный' || !trait.markersKnown || spread >= 4) {
    return 'низкий';
  }
  if (trait.architecture === 'моногенный' && trait.heritability >= 0.8) {
    return 'высокий';
  }
  return 'средний';
}

/** Агрегированный для клиента вид признака (без сырых h² и числа маркеров). */
export interface AggregateTraitView {
  traitId: string;
  culture: string;
  trait: string;
  confidence: ConfidenceLevel;
  termMin: number;
  termMax: number;
  cycleYears: number;
}

export function aggregateTrait(trait: CatalogTrait): AggregateTraitView {
  return {
    traitId: trait.traitId,
    culture: trait.culture,
    trait: trait.trait,
    confidence: confidenceLevel(trait),
    termMin: trait.termMin,
    termMax: trait.termMax,
    cycleYears: trait.cycleYears,
  };
}

/** Проверка мощности: сколько нужно делянок и есть ли дефицит. */
export interface CapacityResult {
  required: number;
  free: number;
  fits: boolean;
  deficit: number;
}

export function capacityCheck(requiredPlots: number, freePlots: number): CapacityResult {
  return {
    required: requiredPlots,
    free: freePlots,
    fits: requiredPlots <= freePlots,
    deficit: Math.max(0, requiredPlots - freePlots),
  };
}

/**
 * Классификация эффекта по числу. Граница ±0.15 — именно там в данных
 * расходятся метка и величина (`reqs.md §10`).
 */
export function interpretationByMagnitude(effect: number): Interpretation {
  if (effect > 0.15) return 'прибавка';
  if (effect < -0.15) return 'потеря потенциала';
  return 'нейтрально';
}

/** Расхождение «метка ↔ число» для возделываемой строки (обе версии показываем). */
export function effectMismatch(row: EffectRow): boolean {
  if (!row.cultivated || row.effect === null) return false;
  return interpretationByMagnitude(row.effect) !== row.interpretation;
}
