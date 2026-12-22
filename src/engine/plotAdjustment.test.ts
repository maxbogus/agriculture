import { describe, expect, it } from 'vitest';
import { MIN_ADJUSTED_PLOTS, adjustPlots, plotReductionFactor } from './plotAdjustment';

describe('RS-2 — корректировка числа делянок (пример 110→120)', () => {
  it('T011 (моногенный, h²=0.95, маркеры): 200 → 110, влезает в 120 свободных', () => {
    const result = adjustPlots({
      basePlots: 200,
      architecture: 'моногенный',
      heritability: 0.95,
      markersKnown: true,
    });
    expect(result.applied).toBe(true);
    expect(result.factor).toBe(0.55);
    expect(result.adjustedPlots).toBe(110);
    expect(result.adjustedPlots).toBeLessThanOrEqual(120);
  });

  it('T020 (олигогенный, h²=0.9): 210 → 147, в 120 всё равно не влезает', () => {
    const result = adjustPlots({
      basePlots: 210,
      architecture: 'олигогенный',
      heritability: 0.9,
      markersKnown: true,
    });
    expect(result.factor).toBe(0.7);
    expect(result.adjustedPlots).toBe(147);
    expect(result.adjustedPlots).toBeGreaterThan(120);
  });

  it('полигенный или маркеры неизвестны → снижения нет (factor=1)', () => {
    expect(
      plotReductionFactor({ architecture: 'полигенный', heritability: 0.5, markersKnown: true }),
    ).toBe(1);
    expect(
      plotReductionFactor({ architecture: 'моногенный', heritability: 0.95, markersKnown: false }),
    ).toBe(1);
    const result = adjustPlots({
      basePlots: 200,
      architecture: 'полигенный',
      heritability: 0.5,
      markersKnown: true,
    });
    expect(result.applied).toBe(false);
    expect(result.adjustedPlots).toBe(200);
  });

  it('нижний порог MIN_ADJUSTED_PLOTS не пробивается', () => {
    const result = adjustPlots({
      basePlots: 60,
      architecture: 'моногенный',
      heritability: 0.8,
      markersKnown: true,
    });
    expect(result.adjustedPlots).toBe(MIN_ADJUSTED_PLOTS);
  });
});
