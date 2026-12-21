import { describe, expect, it } from 'vitest';
import {
  calibrateThresholds,
  confusionMatrix,
  decideThreshold,
  macroF1,
  perClassMetrics,
} from './metrics';

describe('metrics: confusion + macro-F1', () => {
  it('confusionMatrix считает (actual, predicted) и упорядочивает классы', () => {
    const cm = confusionMatrix([
      { actual: 'a', predicted: 'a' },
      { actual: 'a', predicted: 'b' },
      { actual: 'b', predicted: 'b' },
      { actual: 'b', predicted: 'b' },
    ]);
    expect(cm.classes).toEqual(['a', 'b']);
    expect(cm.matrix[0]).toEqual([1, 1]);
    expect(cm.matrix[1]).toEqual([0, 2]);
  });

  it('macroF1 = 1 для идеальной классификации', () => {
    const cm = confusionMatrix([
      { actual: 'x', predicted: 'x' },
      { actual: 'y', predicted: 'y' },
      { actual: 'z', predicted: 'z' },
    ]);
    expect(macroF1(cm)).toBe(1);
  });

  it('perClassMetrics: precision/recall/f1', () => {
    const cm = confusionMatrix([
      { actual: 'a', predicted: 'a' },
      { actual: 'a', predicted: 'b' },
      { actual: 'b', predicted: 'b' },
    ]);
    const per = perClassMetrics(cm);
    expect(per.a?.precision).toBe(1);
    expect(per.a?.recall).toBe(0.5);
    expect(per.b?.recall).toBe(1);
  });
});

describe('metrics: калибровка порогов (ML-05)', () => {
  const rows = [
    { topLabel: 'оспаривание данных', topScore: 0.9, margin: 0.3, actual: 'оспаривание данных' },
    { topLabel: 'оспаривание данных', topScore: 0.6, margin: 0.2, actual: 'не классифицировано' },
    { topLabel: 'локальный факт вне данных', topScore: 0.7, margin: 0.1, actual: 'не классифицировано' },
    { topLabel: 'не классифицировано', topScore: 0.85, margin: 0.4, actual: 'не классифицировано' },
  ];

  it('decideThreshold принимает уверенную конкретную метку и абстенирует на остальном', () => {
    expect(
      decideThreshold({ topLabel: 'оспаривание данных', topScore: 0.9, margin: 0.3, actual: 'оспаривание данных' }, 0.8, 0.15),
    ).toBe('оспаривание данных');
    expect(
      decideThreshold({ topLabel: 'оспаривание данных', topScore: 0.6, margin: 0.2, actual: 'не классифицировано' }, 0.8, 0.15),
    ).toBe('не классифицировано');
    expect(
      decideThreshold({ topLabel: 'не классифицировано', topScore: 0.85, margin: 0.4, actual: 'не классифицировано' }, 0.8, 0.15),
    ).toBe('не классифицировано');
  });

  it('calibrateThresholds перебирает сетку и возвращает точки по убыванию macro-F1', () => {
    const grid = { score: [0.7, 0.8], margin: [0.1, 0.15] };
    const points = calibrateThresholds(rows, grid);
    expect(points.length).toBe(4);
    expect(points[0]?.macroF1).toBe(1);
    for (let i = 1; i < points.length; i += 1) {
      expect(points[i - 1]!.macroF1).toBeGreaterThanOrEqual(points[i]!.macroF1);
    }
  });
});
