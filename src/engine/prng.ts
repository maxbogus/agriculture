/**
 * Детерминированный генератор случайных чисел для Монте-Карло юнит-экономики.
 *
 * `sfc32` (Small Fast Counting) с засевом через `splitmix32`: детерминирован,
 * переносим между браузерами, без зависимостей. Одинаковое зерно даёт
 * одинаковую последовательность (NFR-7). Паттерн взят из donor-проекта
 * `finance_academy` (`src/domain/finance/utils/prng.utils.ts`).
 */

/** Функция, возвращающая равномерное число на [0, 1). */
export type RandomSource = () => number;

const UINT32 = 4_294_967_296;

/** `splitmix32` — раскрутка целочисленного зерна в четыре 32-битных слова. */
function createSplitMix32(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x9e3779b9) >>> 0;

    let value = state;
    value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
    value = Math.imul(value ^ (value >>> 15), 0x735a2d97);

    return (value ^ (value >>> 15)) >>> 0;
  };
}

/**
 * Создаёт детерминированный генератор.
 *
 * @param seed Целое зерно; одинаковое зерно даёт одинаковую последовательность.
 * @returns Функция `random()` на [0, 1).
 */
export function createSeededRandom(seed: number): RandomSource {
  const splitMix = createSplitMix32(seed);

  let a = splitMix();
  let b = splitMix();
  let c = splitMix();
  let d = splitMix();

  const next = (): number => {
    const sum = (((a + b) >>> 0) + d) >>> 0;

    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = ((c << 21) | (c >>> 11)) >>> 0;
    c = (c + sum) >>> 0;

    return sum / UINT32;
  };

  // Прогрев: первые значения sfc32 коррелируют с зерном.
  for (let i = 0; i < 12; i += 1) {
    next();
  }

  return next;
}
