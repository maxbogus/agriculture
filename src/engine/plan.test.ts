import { describe, expect, it } from 'vitest';
import { buildPlan, candidateKey, planVerdictLabel } from './plan';
import { evaluateDirection } from './ranking';
import type { DirectionEvaluation } from './ranking';
import { getProfile } from './scenarios';

const agrohen = getProfile('АгроГен');

function ev(traitId: string, regionCode: string, profile = agrohen): DirectionEvaluation {
  const e = evaluateDirection(traitId, regionCode, profile);
  if (!e) throw new Error(`Нет направления ${traitId}×${regionCode}`);
  return e;
}

describe('UX-2 — план и рычаг решения', () => {
  const candidates = () => [ev('T008', 'ЮГ'), ev('T004', 'ЦЧР'), ev('T011', 'ЮГ'), ev('T016', 'ЮГ')];

  it('сводка: свободно 380; запрошено 830; включено 270; дефицит 450', () => {
    const plan = buildPlan(candidates(), agrohen);
    expect(plan.summary.freePlots).toBe(380);
    expect(plan.summary.requestedPlots).toBe(830);
    expect(plan.summary.deficitPlots).toBe(450);
    expect(plan.summary.includedPlots).toBe(270);
    expect(plan.summary.remainingPlots).toBe(110);
  });

  it('Включено только если аллокация разрешает; иначе «Не влезает» с дефицитом', () => {
    const plan = buildPlan(candidates(), agrohen);
    expect(plan.decisions.map((d) => d.verdict)).toEqual([
      'included',
      'included',
      'deferred',
      'deferred',
    ]);
    expect(planVerdictLabel(plan.decisions[0]!)).toBe('Включено');
    expect(planVerdictLabel(plan.decisions[2]!)).toBe('Не влезает: дефицит 90 делянок');
    expect(plan.summary.includedPlots).toBeLessThanOrEqual(plan.summary.freePlots);
  });

  it('рычаг «Исключить» убирает кандидата из сводки', () => {
    const plan = buildPlan(candidates(), agrohen, { [candidateKey(ev('T008', 'ЮГ'))]: 'exclude' });
    expect(plan.decisions[0]?.verdict).toBe('excluded');
    expect(plan.decisions[0]?.reason).toBe('исключено пользователем');
    expect(plan.summary.requestedPlots).toBe(700); // 830 − 130
  });

  it('«Переопределить» включает системно исключённый (потеря потенциала), если влезает', () => {
    const t006 = ev('T006', 'ЮГ'); // статус exclude
    expect(t006.status).toBe('exclude');

    const without = buildPlan([t006], agrohen);
    expect(without.decisions[0]?.verdict).toBe('excluded');

    const withOverride = buildPlan([t006], agrohen, { [candidateKey(t006)]: 'override' });
    expect(withOverride.decisions[0]?.verdict).toBe('included');
    expect(withOverride.decisions[0]?.reason).toBe('включено по переопределению');
  });

  it('переопределение не пробивает лимит: сумма включённых ≤ 380', () => {
    const plan = buildPlan(candidates(), agrohen, { 'T011:ЮГ': 'override', 'T016:ЮГ': 'override' });
    expect(plan.summary.includedPlots).toBeLessThanOrEqual(380);
    expect(plan.summary.remainingPlots).toBeGreaterThanOrEqual(0);
  });
});
