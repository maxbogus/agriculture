/**
 * Измерение детерминизма классификатора (ML-06): N прогонов на одних и тех же
 * входах → доля стабильных ответов + список «мерцающих» входов. Чистая функция,
 * без сети; используется в live-замере и для приёмки (гейт Senior требует
 * детерминизм = 4).
 */

export interface DeterminismResult {
  /** Доля входов, ответивших одинаково во всех прогонах (0–1); пусто → 1. */
  agreementRate: number;
  /** Входы, ответившие неодинаково хотя бы в одном прогоне. */
  flaky: string[];
  /** Число прогонов на каждый вход. */
  runs: number;
  /** Латентности всех вызовов (мс) — для p95. */
  latencyMs: number[];
}

function now(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** Прогнать классификатор `runs` раз на каждом входе и замерить стабильность. */
export async function measureDeterminism(
  classify: (text: string) => Promise<string>,
  samples: readonly string[],
  runs = 2,
): Promise<DeterminismResult> {
  const latencyMs: number[] = [];
  const flaky: string[] = [];
  let stable = 0;

  for (const sample of samples) {
    const answers: string[] = [];
    for (let r = 0; r < runs; r += 1) {
      const start = now();
      const answer = await classify(sample);
      latencyMs.push(now() - start);
      answers.push(answer);
    }
    const allSame = answers.length > 0 && answers.every((answer) => answer === answers[0]);
    if (allSame) stable += 1;
    else flaky.push(sample);
  }

  return {
    agreementRate: samples.length === 0 ? 1 : stable / samples.length,
    flaky,
    runs,
    latencyMs,
  };
}

/** Доля стабильных ответов (0–1) → балл 0–4 для шкалы операционных свойств. */
export function determinismScore(agreementRate: number): number {
  if (agreementRate >= 1) return 4;
  if (agreementRate >= 0.75) return 2;
  return 0;
}
