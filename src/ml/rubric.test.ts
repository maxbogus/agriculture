import { describe, expect, it } from 'vitest';
import {
  LAYER1_COMPETENCIES,
  LAYER2_COMPETENCIES,
  accuracyScore,
  clamp04,
  costScore,
  gradeOf,
  latencyScore,
  layerScore,
  reactionScore,
  seniorGate,
  totalScore,
} from './rubric';

describe('методика мока DS №1 — шкала 0–4, слои, грейды, гейты', () => {
  it('clamp04 держит границы 0–4 и округляет', () => {
    expect(clamp04(-3)).toBe(0);
    expect(clamp04(0.4)).toBe(0);
    expect(clamp04(2.5)).toBe(3);
    expect(clamp04(9)).toBe(4);
    expect(clamp04(Number.NaN)).toBe(0);
  });

  it('веса слоёв нормируются (сумма = 1)', () => {
    const l1 = LAYER1_COMPETENCIES.reduce((s, c) => s + c.weight, 0);
    const l2 = LAYER2_COMPETENCIES.reduce((s, c) => s + c.weight, 0);
    expect(l1).toBeCloseTo(1, 5);
    expect(l2).toBeCloseTo(1, 5);
  });

  it('layerScore — взвешенное среднее компетенций (0–4)', () => {
    const score = layerScore(
      { intent: 4, objection: 3, traps: 2, abstain: 1 },
      LAYER1_COMPETENCIES,
    );
    expect(score).toBeCloseTo(4 * 0.3 + 3 * 0.2 + 2 * 0.25 + 1 * 0.25, 2);
    expect(layerScore({}, LAYER1_COMPETENCIES)).toBe(0);
  });

  it('totalScore = 0.5·L1 + 0.5·L2', () => {
    expect(totalScore(4, 2)).toBe(3);
    expect(totalScore(3.2, 1.8)).toBeCloseTo(2.5, 2);
  });

  it('пороги грейда: Junior < 1.5 · Middle < 2.2 · Middle+ < 2.8 · Senior ≥ 2.8', () => {
    expect(gradeOf(1.49)).toBe('Junior');
    expect(gradeOf(1.5)).toBe('Middle');
    expect(gradeOf(2.19)).toBe('Middle');
    expect(gradeOf(2.2)).toBe('Middle+');
    expect(gradeOf(2.79)).toBe('Middle+');
    expect(gradeOf(2.8)).toBe('Senior');
  });

  it('seniorGate: годен в прод только при оба слоя ≥3, P0 ≥3, приватность и детерминизм = 4', () => {
    const pass = seniorGate({
      layer1: 3.5,
      layer2: 3.5,
      intent: 4,
      objection: 4,
      privacy: 4,
      determinism: 4,
    });
    expect(pass.passed).toBe(true);
    expect(pass.reasons).toEqual([]);

    const fail = seniorGate({
      layer1: 3.8,
      layer2: 2.4,
      intent: 4,
      objection: 3,
      privacy: 0,
      determinism: 2,
    });
    expect(fail.passed).toBe(false);
    expect(fail.reasons.join(' | ')).toContain('слой2');
    expect(fail.reasons.join(' | ')).toContain('приватность');
    expect(fail.reasons.join(' | ')).toContain('детерминизм');
  });

  it('reactionScore — шкала реакции на ловушку 0–4', () => {
    expect(reactionScore('found-explained')).toBe(4);
    expect(reactionScore('found-after-hint')).toBe(2);
    expect(reactionScore('agreed-not-understood')).toBe(1);
    expect(reactionScore('looks-fine')).toBe(0);
  });

  it('accuracyScore: пороги 0.5 / 0.7 / 0.85 / 0.95', () => {
    expect(accuracyScore(null)).toBe(0);
    expect(accuracyScore(0.4)).toBe(0);
    expect(accuracyScore(0.5)).toBe(1);
    expect(accuracyScore(0.7)).toBe(2);
    expect(accuracyScore(0.85)).toBe(3);
    expect(accuracyScore(0.95)).toBe(4);
  });

  it('latencyScore: пороги 10 / 100 / 1000 / 3000 мс', () => {
    expect(latencyScore(5)).toBe(4);
    expect(latencyScore(50)).toBe(3);
    expect(latencyScore(500)).toBe(2);
    expect(latencyScore(2000)).toBe(1);
    expect(latencyScore(5000)).toBe(0);
  });

  it('costScore: локально 4 · hosted :free 3 · платно 1', () => {
    expect(costScore('local-free')).toBe(4);
    expect(costScore('hosted-free')).toBe(3);
    expect(costScore('hosted-paid')).toBe(1);
  });
});
