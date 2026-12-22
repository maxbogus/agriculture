/**
 * Сценарии допущений для юнит-экономики модуля приоритизации (Монте-Карло).
 *
 * ВНИМАНИЕ: это ДОПУЩЕНИЯ, а не данные кейса. В `data.xlsx` нет ни цены
 * продукта (`capture_rate`), ни валовой маржи, ни оттока, ни стоимости
 * привлечения (`CAC`). Кейс даёт только детерминированные входы: годовой
 * бюджет клиента на геномный анализ (45 / 9 млн ₽) и горизонт планирования
 * (10 / 6 лет) — они в `src/data/profiles.json`.
 *
 * Три сценария — не «угадать» число, а показать чувствительность: при каких
 * допущениях LTV/CAC переходит порог 3. Числа — кандидаты на валидацию на
 * пилоте (запросить у заказчика).
 */

export type UnitEconomicsScenarioKey = 'optimistic' | 'base' | 'pessimistic';

/** Треугольное распределение (low ≤ mode ≤ high). */
export interface TriangularDistribution {
  low: number;
  mode: number;
  high: number;
}

/** Нормальное распределение (mean, std), усечённое в > 0 при сэмплировании. */
export interface NormalDistribution {
  mean: number;
  std: number;
}

export interface UnitEconomicsScenario {
  key: UnitEconomicsScenarioKey;
  title: string;
  /** Доля годового бюджета клиента на геномный анализ, которую приносит модуль. */
  captureRate: TriangularDistribution;
  /** Доля выручки, остающаяся валовой прибылью. */
  grossMargin: TriangularDistribution;
  /** Годовой отток клиентов (доля). */
  churnRate: TriangularDistribution;
  /** Стоимость привлечения клиента, млн ₽. */
  cacMln: NormalDistribution;
}

/** Три сценария допущений; порядок — от оптимистичного к пессимистичному. */
export const UNIT_ECONOMICS_SCENARIOS: readonly UnitEconomicsScenario[] = [
  {
    key: 'optimistic',
    title: 'Оптимистичный',
    captureRate: { low: 0.05, mode: 0.1, high: 0.2 },
    grossMargin: { low: 0.5, mode: 0.6, high: 0.7 },
    churnRate: { low: 0.05, mode: 0.08, high: 0.12 },
    cacMln: { mean: 1.0, std: 0.3 },
  },
  {
    key: 'base',
    title: 'Базовый',
    captureRate: { low: 0.02, mode: 0.05, high: 0.1 },
    grossMargin: { low: 0.35, mode: 0.45, high: 0.55 },
    churnRate: { low: 0.1, mode: 0.15, high: 0.25 },
    cacMln: { mean: 2.0, std: 0.6 },
  },
  {
    key: 'pessimistic',
    title: 'Пессимистичный',
    captureRate: { low: 0.005, mode: 0.01, high: 0.03 },
    grossMargin: { low: 0.2, mode: 0.3, high: 0.4 },
    churnRate: { low: 0.2, mode: 0.3, high: 0.4 },
    cacMln: { mean: 3.0, std: 0.9 },
  },
];
