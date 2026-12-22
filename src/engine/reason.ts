/**
 * Блок «Почему такое решение» (UX-8): короткая причина статуса, собранная
 * из полей `DirectionEvaluation` (не хардкод).
 */
import { yearsRangeLabel } from './format';
import { confidenceLabel } from './legends';
import type { DirectionEvaluation } from './ranking';

export interface ReasonAlternative {
  regionCode: string;
  effect: number;
}

/** Десятичная запятая (русская запись числа). */
function ruNumber(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace('.', ',');
}

/** Эффект со знаком: «+0,85» / «−0,89» / «0,00». */
export function signedEffect(value: number): string {
  const abs = ruNumber(Math.abs(value));
  if (value > 0) return `+${abs}`;
  if (value < 0) return `−${abs}`;
  return abs;
}

/** Короткая причина решения из полей оценки (recommend / defer / exclude). */
export function decisionReason(
  evaluation: DirectionEvaluation,
  alternative?: ReasonAlternative,
  showMoney = true,
): string {
  const effectText = evaluation.effect === null ? '—' : signedEffect(evaluation.effect);
  const confidence = confidenceLabel(evaluation.confidence);
  const niche = evaluation.occupied ? 'занята' : 'свободна';
  const term = yearsRangeLabel(evaluation.termMin, evaluation.termMax);
  const horizon = evaluation.horizonYears;

  if (evaluation.status === 'recommend') {
    const budget = showMoney ? ` и ${ruNumber(evaluation.genomicCostMln)} млн ₽` : '';
    return `Рекомендовано: эффект ${effectText}, уверенность ${confidence}, ниша ${niche}, влезает в ${evaluation.plotsPerCycle} делянок${budget}, срок ${term} в горизонте ${horizon} лет`;
  }

  if (evaluation.status === 'exclude') {
    const reasonsText = evaluation.reasons.join('; ');
    const cause =
      reasonsText.length > 0 && !reasonsText.includes(evaluation.interpretation)
        ? `${evaluation.interpretation}; ${reasonsText}`
        : evaluation.interpretation;
    const base = `Отклонено: эффект ${effectText} (${cause})`;
    const alt = alternative
      ? `. Альтернатива: ${alternative.regionCode}, ${signedEffect(alternative.effect)}`
      : '';
    return `${base}${alt}`;
  }

  const capacityText =
    evaluation.capacity.deficit > 0
      ? `, не влезает в мощности (нужно ${evaluation.capacity.required}, свободно ${evaluation.capacity.free}, дефицит ${evaluation.capacity.deficit})`
      : '';
  return `Не имеет смысла: эффект ${effectText}, уверенность ${confidence}, ниша ${niche}${capacityText}, срок ${term} в горизонте ${horizon} лет`;
}

/** Альтернатива переадресации (из scenarios.AlternativeRegion). */
export interface RedirectAlternative {
  regionCode: string;
  effect: number;
  available: boolean;
  reasons: readonly string[];
}

/**
 * Одна строка переадресации с причиной (UX-15): доступная цель — с эффектами
 * «в ЮГ эффект −0,89; в ПВЛ +0,29», недоступная — с причинами.
 */
export function redirectLabel(
  evaluation: DirectionEvaluation,
  alternative: RedirectAlternative,
): string {
  if (!alternative.available) {
    return `Переадресация недоступна: ${alternative.regionCode} (${alternative.effect.toFixed(2)}) — ${alternative.reasons.join('; ')}.`;
  }
  const from = evaluation.effect === null ? '—' : signedEffect(evaluation.effect);
  return `Переадресация: в ${evaluation.regionCode} эффект ${from}; в ${alternative.regionCode} ${signedEffect(alternative.effect)}.`;
}

