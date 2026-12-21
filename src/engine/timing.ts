/**
 * Замер времени (M4 «время до плана», NFR-1 «ранжирование ≤ 300 мс»).
 *
 * `measure` возвращает результат и длительность вызова в мс; `p95` — 95-й
 * персентиль по серии замеров. Используется в micro-bench (`timing.test.ts`) и
 * для показа «расчёт плана: X мс» в сводке. Числа — реальные замеры, не
 * допущения; базовый уровень «без продукта» фиксируется протоколом ручного
 * замера (`reqs.md §11, этап 2`).
 */
export interface TimingResult<T> {
  value: T;
  ms: number;
}

function now(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** Выполнить функцию и вернуть результат вместе с длительностью, мс. */
export function measure<T>(fn: () => T): TimingResult<T> {
  const start = now();
  const value = fn();
  const ms = Math.round((now() - start) * 100) / 100;
  return { value, ms };
}

/** 95-й персентиль набора длительностей (мс); пустой массив → 0. */
export function p95(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  const value = sorted[index] ?? 0;
  return Math.round(value * 100) / 100;
}