import { describe, expect, it } from 'vitest';
import { capacityCheck } from './core';
import { buildPlan } from './plan';
import type { DirectionEvaluation } from './ranking';
import { discoverDirections, getProfile, prioritizePortfolio } from './scenarios';
import { p95 } from './timing';

const RUNS = 25;

function sample(run: () => void): number[] {
  for (let i = 0; i < 3; i += 1) run();
  const samples: number[] = [];
  for (let i = 0; i < RUNS; i += 1) {
    const start = performance.now();
    run();
    samples.push(performance.now() - start);
  }
  return samples;
}

describe('M4 / NFR-1 — замер времени формирования плана (с продуктом)', () => {
  it('ранжирование и план на обоих профилях укладываются в p95 ≤ 300 мс', () => {
    for (const name of ['АгроГен', 'Сибирь']) {
      const profile = getProfile(name);
      const portfolioSamples = sample(() => {
        const result = prioritizePortfolio(profile);
        const evaluations = result.orders
          .filter((item) => item.order.status !== 'в работе')
          .map((item) => item.evaluation)
          .filter((item): item is DirectionEvaluation => item !== null);
        buildPlan(evaluations, profile);
      });
      const discoverSamples = sample(() => {
        const result = discoverDirections(profile);
        buildPlan([...result.recommended, ...result.deferred], profile);
      });
      const portfolioP95 = p95(portfolioSamples);
      const discoverP95 = p95(discoverSamples);
      // Фактический замер (с продуктом) — число для защиты.
      console.log(
        `[bench] ${name}: портфель p95=${portfolioP95} мс, подбор p95=${discoverP95} мс`,
      );
      expect(portfolioP95).toBeLessThanOrEqual(300);
      expect(discoverP95).toBeLessThanOrEqual(300);
    }
  });

  it('capacityCheck — арифметика без задержек (эталон 510 > 380 → дефицит 130)', () => {
    expect(capacityCheck(510, 380).deficit).toBe(130);
  });
});