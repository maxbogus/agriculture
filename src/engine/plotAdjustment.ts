/**
 * RS-2 — корректировка требуемого числа делянок (исследование, ADR-7).
 *
 * Конструируемое допущение: для признаков с известными маркерами
 * (`markersKnown`) и моногенной/олигогенной архитектурой полевой объём можно
 * снизить за счёт маркер-опосредованной преселекции. Для полигенных признаков и
 * признаков без маркеров снижения нет (`factor = 1`). Ниже порога
 * `MIN_ADJUSTED_PLOTS` объём не опускается (статистическая достоверность).
 *
 * Формула — гипотеза для валидации на реальных испытаниях (см.
 * `docs/rs-2-plot-adjustment.md`), а не измеренный факт из `data.xlsx`.
 */
import type { Architecture } from './types';

/** Минимальный полевой объём (делянок), ниже которого не корректируем. */
export const MIN_ADJUSTED_PLOTS = 50;

export interface PlotAdjustmentInput {
  basePlots: number;
  architecture: Architecture;
  heritability: number;
  markersKnown: boolean;
}

export interface PlotAdjustment {
  adjustedPlots: number;
  /** Коэффициент снижения (1 — без корректировки). */
  factor: number;
  /** Применена ли корректировка (factor < 1). */
  applied: boolean;
  reason: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Коэффициент снижения `k`:
 * - маркеры неизвестны / полигенный → 1;
 * - моногенный с маркерами → clamp(h² − 0.4, 0.25, 1);
 * - олигогенный с маркерами → clamp(h² − 0.2, 0.5, 1).
 */
export function plotReductionFactor(
  input: Omit<PlotAdjustmentInput, 'basePlots'>,
): number {
  if (!input.markersKnown) return 1;
  if (input.architecture === 'моногенный') return clamp(input.heritability - 0.4, 0.25, 1);
  if (input.architecture === 'олигогенный') return clamp(input.heritability - 0.2, 0.5, 1);
  return 1;
}

/** Скорректированное число делянок (с порогом MIN_ADJUSTED_PLOTS). */
export function adjustPlots(input: PlotAdjustmentInput): PlotAdjustment {
  const factor = plotReductionFactor(input);
  if (factor >= 1) {
    return {
      adjustedPlots: input.basePlots,
      factor: 1,
      applied: false,
      reason: 'нет основания для снижения (полигенный признак или маркеры неизвестны)',
    };
  }
  const adjustedPlots = Math.max(MIN_ADJUSTED_PLOTS, Math.round(input.basePlots * factor));
  const roundedFactor = Math.round(factor * 100) / 100;
  return {
    adjustedPlots,
    factor: roundedFactor,
    applied: true,
    reason: `${input.architecture}, h²=${input.heritability}, маркеры известны → ×${roundedFactor} (порог ≥${MIN_ADJUSTED_PLOTS})`,
  };
}
