import { describe, expect, it } from 'vitest';
import { allocate } from './allocation';
import { evaluateDirection } from './ranking';
import type { DirectionEvaluation } from './ranking';
import { discoverDirections, getProfile } from './scenarios';

const agrohen = getProfile('АгроГен');

function ev(traitId: string, regionCode: string, profile = agrohen): DirectionEvaluation {
  const e = evaluateDirection(traitId, regionCode, profile);
  if (!e) throw new Error(`Нет направления ${traitId}×${regionCode}`);
  return e;
}

describe('UX-1 — совокупная аллокация (бегущий остаток)', () => {
  it('T008 130 + T004 140 + T011 200 + T016 360 = 830 → включены только влезающие до 380', () => {
    const candidates = [ev('T008', 'ЮГ'), ev('T004', 'ЦЧР'), ev('T011', 'ЮГ'), ev('T016', 'ЮГ')];
    expect(candidates.reduce((s, c) => s + c.plotsPerCycle, 0)).toBe(830);

    const result = allocate(candidates, agrohen);
    expect(result.totalPlots).toBe(380);
    // 130 + 140 = 270 влезло; 200 и 360 — нет
    expect(result.includedPlots).toBe(270);
    expect(result.remainingPlots).toBe(110);
    expect(result.decisions.map((d) => d.verdict)).toEqual([
      'included',
      'included',
      'deferred',
      'deferred',
    ]);
    expect(result.decisions[2]?.plotsDeficit).toBe(90); // 200 − 110
    expect(result.decisions[3]?.plotsDeficit).toBe(250); // 360 − 110
  });

  it('T005×ЮГ 11,16 млн не проходит при остатке < 11,16 (дефицит бюджета)', () => {
    const profile = { ...agrohen, freePlots: 1000 };
    const candidates = [ev('T005', 'ЦЧР', profile), ev('T005', 'ЮГ', profile)];
    const result = allocate(candidates, profile);
    expect(result.decisions[0]?.verdict).toBe('included');
    expect(result.remainingBudgetMln).toBe(0.84); // 12 − 11.16
    const second = result.decisions[1];
    expect(second?.verdict).toBe('deferred');
    expect(second?.plotsDeficit).toBe(0);
    expect(second?.budgetDeficitMln).toBe(10.32); // 11.16 − 0.84
    expect(second?.reason).toContain('дефицит бюджета');
  });

  it('исключённый (эффект «потеря потенциала») → excluded с причиной', () => {
    const result = allocate([ev('T006', 'ЮГ')], agrohen);
    expect(result.decisions[0]?.verdict).toBe('excluded');
    expect(result.decisions[0]?.reason).toContain('потеря потенциала');
    expect(result.remainingPlots).toBe(380);
  });

  it('занятая ниша — блокер по опции blockOccupiedNiche', () => {
    const result = allocate([ev('T011', 'ЮГ')], agrohen, { blockOccupiedNiche: true });
    expect(result.decisions[0]?.verdict).toBe('excluded');
    expect(result.decisions[0]?.reason).toContain('ниша занята');
  });

  it('инвариант: Σ включённых ≤ лимита (делянки и бюджет) на всём наборе рекомендаций', () => {
    const candidates = discoverDirections(agrohen).recommended;
    const result = allocate(candidates, agrohen);
    expect(result.includedPlots).toBeLessThanOrEqual(result.totalPlots);
    expect(result.includedBudgetMln).toBeLessThanOrEqual(result.totalBudgetMln);
    expect(result.remainingPlots).toBeGreaterThanOrEqual(0);
    // без аллокации сумма кандидатов превышает лимит
    const naivePlots = candidates.reduce((s, c) => s + c.plotsPerCycle, 0);
    expect(naivePlots).toBeGreaterThan(result.totalPlots);
  });
});
