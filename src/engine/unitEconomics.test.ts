import { describe, expect, it } from 'vitest';
import { createSeededRandom } from './prng';
import { mean, percentile } from './statistics';
import { caseProfiles, evaluateCaseUnitEconomics, simulateUnitEconomics } from './unitEconomics';
import { UNIT_ECONOMICS_SCENARIOS } from './unitEconomicsScenarios';

const base = UNIT_ECONOMICS_SCENARIOS.find((item) => item.key === 'base')!;

describe('PRNG sfc32 (детерминизм, NFR-7)', () => {
  it('одинаковое зерно даёт одинаковую последовательность', () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);
    expect(Array.from({ length: 5 }, () => a())).toEqual(Array.from({ length: 5 }, () => b()));
  });

  it('значения в [0, 1), разное зерно расходится', () => {
    const a = createSeededRandom(1);
    const b = createSeededRandom(2);
    const seqA = Array.from({ length: 5 }, () => a());
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(seqA).not.toEqual(Array.from({ length: 5 }, () => b()));
  });
});

describe('statistics: перцентиль с линейной интерполяцией', () => {
  it('P50 = 2.5 для [1,2,3,4]; P0 = 1, P100 = 4', () => {
    const sorted = [1, 2, 3, 4];
    expect(percentile(sorted, 0.5)).toBe(2.5);
    expect(percentile(sorted, 0)).toBe(1);
    expect(percentile(sorted, 1)).toBe(4);
    expect(mean([2, 4, 6])).toBe(4);
  });

  it('пустая выборка и квантиль вне [0,1] → ошибка', () => {
    expect(() => percentile([], 0.5)).toThrow();
    expect(() => percentile([1, 2], 1.5)).toThrow();
  });
});

describe('юнит-экономика модуля: LTV/CAC по Монте-Карло', () => {
  const input = { scenario: base, annualGenomicBudgetMln: 45, horizonYears: 10, iterations: 5000, seed: 7 };

  it('детерминизм: одинаковый вход и сид → одинаковый результат', () => {
    expect(simulateUnitEconomics(input)).toEqual(simulateUnitEconomics(input));
  });

  it('процентили монотонны, вероятность в [0,1], поля прокинуты', () => {
    const result = simulateUnitEconomics(input);
    for (const q of [result.ltv, result.cac, result.ltvCac, result.paybackMonths]) {
      expect(q.p5).toBeLessThanOrEqual(q.p50);
      expect(q.p50).toBeLessThanOrEqual(q.p95);
    }
    expect(result.probabilityHealthy).toBeGreaterThanOrEqual(0);
    expect(result.probabilityHealthy).toBeLessThanOrEqual(1);
    expect(result.iterations).toBe(5000);
    expect(result.seed).toBe(7);
    expect(result.scenarioKey).toBe('base');
  });

  it('capture_rate → 0: LTV=0, P(LTV/CAC>3)=0 (крайний сценарий)', () => {
    const zero = { ...base, captureRate: { low: 0, mode: 0, high: 0 } };
    const result = simulateUnitEconomics({
      scenario: zero,
      annualGenomicBudgetMln: 45,
      horizonYears: 10,
      iterations: 2000,
      seed: 1,
    });
    expect(result.ltv.p95).toBe(0);
    expect(result.ltvCac.p95).toBe(0);
    expect(result.probabilityHealthy).toBe(0);
  });

  it('сценарии: оптимистичный LTV/CAC > базовый > пессимистичный (АгроГен)', () => {
    const results = UNIT_ECONOMICS_SCENARIOS.map((scenario) =>
      simulateUnitEconomics({ scenario, annualGenomicBudgetMln: 45, horizonYears: 10, iterations: 10000, seed: 42 }),
    );
    const [optimistic, baseResult, pessimistic] = results;
    expect(optimistic!.ltvCac.p50).toBeGreaterThan(baseResult!.ltvCac.p50);
    expect(baseResult!.ltvCac.p50).toBeGreaterThan(pessimistic!.ltvCac.p50);
  });
});

describe('профили кейса (данные из profiles.json)', () => {
  it('два профиля: АгроГен (45 млн, 10 лет) и Сибирь (9 млн, 6 лет)', () => {
    const profiles = caseProfiles();
    expect(profiles).toHaveLength(2);
    expect(profiles.find((p) => p.company === 'agrogen')).toMatchObject({
      annualGenomicBudgetMln: 45,
      horizonYears: 10,
    });
    expect(profiles.find((p) => p.company === 'sibir')).toMatchObject({
      annualGenomicBudgetMln: 9,
      horizonYears: 6,
    });
  });

  it('evaluateCaseUnitEconomics: 2 профиля × 3 сценария; больший бюджет → больший LTV', () => {
    const rows = evaluateCaseUnitEconomics({ iterations: 5000 });
    expect(rows).toHaveLength(6);
    const baseRows = rows.filter((row) => row.scenario.key === 'base');
    const agro = baseRows.find((row) => row.profile.company === 'agrogen');
    const sibir = baseRows.find((row) => row.profile.company === 'sibir');
    expect(agro!.result.ltv.p50).toBeGreaterThan(sibir!.result.ltv.p50);
  });
});
