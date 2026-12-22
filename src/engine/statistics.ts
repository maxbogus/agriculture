/**
 * Статистики выборки для Монте-Карло юнит-экономики.
 *
 * Перцентиль — с линейной интерполяцией (как `np.percentile(method='linear')`),
 * чтобы результат был воспроизводим. Паттерн из donor-проекта `finance_academy`
 * (`src/domain/finance/utils/statistics.utils.ts`).
 */

/** Среднее арифметическое. */
export function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Перцентиль с линейной интерполяцией.
 *
 * @param sorted Выборка, отсортированная по возрастанию.
 * @param quantile Квантиль в долях: 0.05 — P5.
 * @throws Error если выборка пуста или квантиль вне [0, 1].
 */
export function percentile(sorted: readonly number[], quantile: number): number {
  if (sorted.length === 0) {
    throw new Error('Нельзя посчитать перцентиль пустой выборки');
  }
  if (quantile < 0 || quantile > 1) {
    throw new Error('Квантиль должен быть в диапазоне 0…1');
  }

  const position = (sorted.length - 1) * quantile;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lower = sorted[lowerIndex] ?? 0;
  const upper = sorted[upperIndex] ?? 0;

  return lower + (upper - lower) * (position - lowerIndex);
}
