/**
 * Легенды и единицы для интерфейса (UX-9): шкала эффекта, критерии уверенности,
 * источник/период спроса, формула и порядок ворот итогового балла.
 *
 * Здесь нет новой логики расчёта — только подписи к детерминированному ядру:
 * статус решают ворота (`ranking.ts` + `allocation.ts`), а `transparentScore`
 * лишь ранжирует направления внутри статуса.
 */
import type { ConfidenceLevel } from './types';

/** Шкала регионального эффекта (лист 02): −1…+1; знак задаёт метку. */
export const EFFECT_SCALE = {
  min: -1,
  max: 1,
  neutralBand: 0.15,
  note: 'шкала −1…+1: > 0 — прибавка, < 0 — потеря потенциала, ±0.15 — нейтрально (лист 02 «Эффект признак×регион»).',
} as const;

/** Критерии уровня уверенности (reqs.md §5, конструируемое допущение). */
export interface ConfidenceRule {
  level: ConfidenceLevel;
  /** Женский род для подписи «Уверенность: …». */
  label: string;
  rule: string;
}

export const CONFIDENCE_RULES: readonly ConfidenceRule[] = [
  { level: 'высокий', label: 'высокая', rule: 'моногенный, маркер известен, h² ≥ 0.8' },
  {
    level: 'средний',
    label: 'средняя',
    rule: 'олигогенный с известными маркерами, либо моногенный с h² < 0.8',
  },
  {
    level: 'низкий',
    label: 'низкая',
    rule: 'полигенный, либо маркеры не определены, либо разброс срока ≥ 4 лет',
  },
];

/** Спрос: источник и период (лист 06). */
export const DEMAND_META = {
  source: 'лист 06 «Рынок и спрос»',
  period: 'тренд за 3 года',
  scale: '0–1',
  trendNote: 'справочно, в балл не входит',
} as const;

/** Формула итогового балла (веса факторов; занятая ниша — штраф −0.2). */
export const SCORE_FORMULA = 'эффект×1 + спрос×0,5 + скорость×0,5';

/**
 * Объяснение весов 1 / 0,5 / 0,5 / 0,2 (вопрос жюри «откуда коэффициенты»).
 * Ключевое: веса не калиброванные, а порядковые; статус решают ворота.
 */
export const SCORE_WEIGHTS_NOTE =
  'веса — порядковые приоритеты для ранжирования внутри статуса, а не калиброванные коэффициенты: ' +
  'эффект как основной сигнал (вес 1), спрос и скорость — вторичные (по 0,5), занятая ниша — штраф 0,2. ' +
  'Статус (рекомендовать / отложить / отклонить) решают ворота, а не балл, поэтому веса не меняют решение.';

/** Порядок ворот, который делает статус предсказуемым (балл — только ранг). */
export const STATUS_GATE_ORDER = [
  'эффект > 0',
  'срок ≤ горизонта',
  'Σ делянок ≤ свободно',
  'Σ бюджет ≤ свободно',
  'ранг по итоговому баллу',
] as const;

/** Правило занятой ниши: понижение в балле и блок для переадресации. */
export const NICHE_RULE =
  'занятая ниша: понижение балла на 0.2; цель переадресации в занятую нишу недоступна (блок).';

/** Пример «статус не равен порогу балла» (T004×ЦЧР и T023×ПВЛ). */
export const SCORE_EXAMPLE = {
  recommended: { score: 1.41, label: 'T004×ЦЧР', why: 'все ворота пройдены — рекомендовано' },
  rejected: {
    score: 0.31,
    label: 'T023×ПВЛ',
    why: 'эффект −0.11 «нейтрально» → ворота «эффект > 0» не пройдены — отклонено',
  },
} as const;

/** Подпись уверенности в женском роде: «высокая» / «средняя» / «низкая». */
export function confidenceLabel(level: ConfidenceLevel): string {
  return CONFIDENCE_RULES.find((rule) => rule.level === level)?.label ?? level;
}

/** «+0.85 (−1…+1)» — значение эффекта со шкалой и явным знаком. */
export function effectScaleLabel(effect: number | null): string {
  if (effect === null) return '—';
  const sign = effect > 0 ? '+' : '';
  return `${sign}${effect.toFixed(2).replace('-', '−')} (−1…+1)`;
}

/** «Индекс эффекта +0.85 (−1…+1)» — полная формулировка для легенды. */
export function effectIndexLabel(effect: number | null): string {
  if (effect === null) return '—';
  return `Индекс эффекта ${effectScaleLabel(effect)}`;
}

/** «Балл = 0.85+0.43+0.13» — раскладка по вкладам факторов. */
export function scoreBreakdownLabel(factors: readonly { contribution: number }[]): string {
  if (factors.length === 0) return 'Балл = 0';
  const parts = factors.map((factor, index) => {
    const abs = Math.abs(factor.contribution).toFixed(2);
    if (index === 0) return factor.contribution < 0 ? `−${abs}` : abs;
    return `${factor.contribution < 0 ? '−' : '+'}${abs}`;
  });
  return `Балл = ${parts.join('')}`;
}

/** Примечание спроса: источник, период и тренд. */
export function demandNote(trend: string): string {
  return `${DEMAND_META.source}, ${DEMAND_META.period} (${DEMAND_META.trendNote}): ${trend}`;
}
