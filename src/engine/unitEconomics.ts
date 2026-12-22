/**
 * Юнит-экономика модуля приоритизации: LTV/CAC (Монте-Карло).
 *
 * Рамки кейса: детерминированные входы — из `profiles.json` (годовой бюджет
 * клиента на геномный анализ, горизонт). Допущения (`capture_rate`,
 * `gross_margin`, `churn`, `CAC`) в кейсе отсутствуют → заданы сценариями
 * (`unitEconomicsScenarios.ts`) и помечены как допущения.
 *
 * Модель (unit — клиент; выручка — услуги геномного анализа, к которым ведёт модуль):
 *   Revenue/год   = captureRate × annualGenomicBudgetMln
 *   GrossProfit/г = Revenue/год × grossMargin
 *   LTV           = Σ_{t=0..H-1} GrossProfit × (1 − churnRate)^t   (H = горизонт профиля)
 *   Payback (мес) = CAC / (GrossProfit / 12);  CAP = H × 12
 *   LTV/CAC       = LTV / CAC
 *
 * Вывод — распределение (P5/P50/P95) и P(LTV/CAC > 3), а не одно «заявленное»
 * число: это честнее, пока входы — допущения.
 */
import { round2 } from './core';
import { getProfile } from './scenarios';
import { createSeededRandom, type RandomSource } from './prng';
import { mean, percentile } from './statistics';
import type {
  NormalDistribution,
  TriangularDistribution,
  UnitEconomicsScenario,
  UnitEconomicsScenarioKey,
} from './unitEconomicsScenarios';
import { UNIT_ECONOMICS_SCENARIOS } from './unitEconomicsScenarios';
import type { ClientCompany } from './types';

/** Порог «здорового» кратного LTV/CAC (юнит-экономика SaaS). */
export const HEALTHY_LTV_CAC = 3;

const DEFAULT_ITERATIONS = 50_000;
const DEFAULT_SEED = 42;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Обратная CDF треугольного распределения. */
function sampleTriangular(random: RandomSource, dist: TriangularDistribution): number {
  if (dist.high === dist.low) {
    return dist.low;
  }
  const u = random();
  const split = (dist.mode - dist.low) / (dist.high - dist.low);
  return u <= split
    ? dist.low + Math.sqrt(u * (dist.high - dist.low) * (dist.mode - dist.low))
    : dist.high - Math.sqrt((1 - u) * (dist.high - dist.low) * (dist.high - dist.mode));
}

/** Бокс—Мюллер; u1 защищён от нуля, иначе логарифм уходит в −∞. */
function sampleNormal(random: RandomSource, dist: NormalDistribution): number {
  const u1 = Math.max(random(), Number.EPSILON);
  const u2 = random();
  return dist.mean + dist.std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export interface Quantiles {
  p5: number;
  p50: number;
  p95: number;
}

export interface UnitEconomicsInput {
  /** Данные кейса: годовой бюджет клиента на геномный анализ, млн ₽. */
  annualGenomicBudgetMln: number;
  /** Данные кейса: горизонт планирования профиля, лет (10 / 6). */
  horizonYears: number;
  scenario: UnitEconomicsScenario;
  iterations?: number;
  seed?: number;
}

export interface UnitEconomicsResult {
  scenarioKey: UnitEconomicsScenarioKey;
  iterations: number;
  seed: number;
  ltv: Quantiles;
  cac: Quantiles;
  ltvCac: Quantiles;
  paybackMonths: Quantiles;
  /** P(LTV/CAC > HEALTHY_LTV_CAC). */
  probabilityHealthy: number;
  /** Среднее LTV/CAC по выборке. */
  ltvCacMean: number;
}

function quantiles(values: readonly number[]): Quantiles {
  const sorted = [...values].sort((left, right) => left - right);
  return {
    p5: round2(percentile(sorted, 0.05)),
    p50: round2(percentile(sorted, 0.5)),
    p95: round2(percentile(sorted, 0.95)),
  };
}

/** Один прогон Монте-Карло: распределение LTV/CAC при заданных допущениях. */
export function simulateUnitEconomics(input: UnitEconomicsInput): UnitEconomicsResult {
  const iterations = Math.max(100, Math.floor(input.iterations ?? DEFAULT_ITERATIONS));
  const seed = input.seed ?? DEFAULT_SEED;
  const random = createSeededRandom(seed);
  const { scenario, annualGenomicBudgetMln, horizonYears } = input;
  const maxPaybackMonths = horizonYears * 12;

  const ltvs: number[] = [];
  const cacs: number[] = [];
  const ratios: number[] = [];
  const paybacks: number[] = [];
  let healthy = 0;

  for (let i = 0; i < iterations; i += 1) {
    const captureRate = clamp01(sampleTriangular(random, scenario.captureRate));
    const grossMargin = clamp01(sampleTriangular(random, scenario.grossMargin));
    const churnRate = clamp01(sampleTriangular(random, scenario.churnRate));
    const cac = Math.max(0.01, sampleNormal(random, scenario.cacMln));

    const grossProfitPerYear = captureRate * annualGenomicBudgetMln * grossMargin;

    let ltv = 0;
    let retention = 1;
    for (let year = 0; year < horizonYears; year += 1) {
      ltv += grossProfitPerYear * retention;
      retention *= 1 - churnRate;
    }

    const ratio = ltv / cac;
    const monthlyGrossProfit = grossProfitPerYear / 12;
    const payback =
      monthlyGrossProfit > 0 ? Math.min(cac / monthlyGrossProfit, maxPaybackMonths) : maxPaybackMonths;

    ltvs.push(ltv);
    cacs.push(cac);
    ratios.push(ratio);
    paybacks.push(payback);
    if (ratio > HEALTHY_LTV_CAC) {
      healthy += 1;
    }
  }

  return {
    scenarioKey: scenario.key,
    iterations,
    seed,
    ltv: quantiles(ltvs),
    cac: quantiles(cacs),
    ltvCac: quantiles(ratios),
    paybackMonths: quantiles(paybacks),
    probabilityHealthy: Math.round((healthy / iterations) * 1000) / 1000,
    ltvCacMean: round2(mean(ratios)),
  };
}

export interface CaseProfileSnapshot {
  name: string;
  company: ClientCompany;
  /** Данные кейса: годовой бюджет на геномный анализ, млн ₽. */
  annualGenomicBudgetMln: number;
  /** Данные кейса: горизонт планирования, лет. */
  horizonYears: number;
}

const CASE_PROFILE_QUERIES = ['АгроГен', 'Сибирь'] as const;

/** Два профиля кейса, сведённые к входам юнит-экономики. */
export function caseProfiles(): CaseProfileSnapshot[] {
  return CASE_PROFILE_QUERIES.map((query) => {
    const profile = getProfile(query);
    return {
      name: profile.name,
      company: profile.company,
      annualGenomicBudgetMln: profile.annualGenomicBudgetMln,
      horizonYears: profile.planningHorizonYears,
    };
  });
}

export interface UnitEconomicsCaseRow {
  profile: CaseProfileSnapshot;
  scenario: UnitEconomicsScenario;
  result: UnitEconomicsResult;
}

export interface EvaluateCaseOptions {
  iterations?: number;
  seed?: number;
}

/** Матрица «2 профиля кейса × 3 сценария» — детерминированно по сиду. */
export function evaluateCaseUnitEconomics(options: EvaluateCaseOptions = {}): UnitEconomicsCaseRow[] {
  const rows: UnitEconomicsCaseRow[] = [];
  const profiles = caseProfiles();
  const baseSeed = options.seed ?? DEFAULT_SEED;

  for (let pIndex = 0; pIndex < profiles.length; pIndex += 1) {
    const profile = profiles[pIndex];
    if (!profile) continue;
    for (let sIndex = 0; sIndex < UNIT_ECONOMICS_SCENARIOS.length; sIndex += 1) {
      const scenario = UNIT_ECONOMICS_SCENARIOS[sIndex];
      if (!scenario) continue;
      const result = simulateUnitEconomics({
        scenario,
        annualGenomicBudgetMln: profile.annualGenomicBudgetMln,
        horizonYears: profile.horizonYears,
        ...(options.iterations !== undefined ? { iterations: options.iterations } : {}),
        seed: baseSeed + pIndex * 100 + sIndex,
      });
      rows.push({ profile, scenario, result });
    }
  }

  return rows;
}
