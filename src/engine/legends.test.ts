import { describe, expect, it } from 'vitest';
import {
  CONFIDENCE_RULES,
  DEMAND_META,
  EFFECT_SCALE,
  SCORE_FORMULA,
  SCORE_WEIGHTS_NOTE,
  STATUS_GATE_ORDER,
  confidenceLabel,
  demandNote,
  effectIndexLabel,
  effectScaleLabel,
  scoreBreakdownLabel,
} from './legends';
import { WEIGHTS, evaluateDirection } from './ranking';
import { getProfile } from './scenarios';

describe('легенды и единицы (UX-9)', () => {
  it('эффект: шкала −1…+1 и явный знак', () => {
    expect(EFFECT_SCALE.min).toBe(-1);
    expect(EFFECT_SCALE.max).toBe(1);
    expect(effectScaleLabel(0.85)).toBe('+0.85 (−1…+1)');
    expect(effectScaleLabel(-0.89)).toBe('−0.89 (−1…+1)');
    expect(effectIndexLabel(0.85)).toBe('Индекс эффекта +0.85 (−1…+1)');
    expect(effectIndexLabel(null)).toBe('—');
  });

  it('уверенность: женский род и критерии всех трёх уровней', () => {
    expect(confidenceLabel('высокий')).toBe('высокая');
    expect(confidenceLabel('средний')).toBe('средняя');
    expect(confidenceLabel('низкий')).toBe('низкая');
    expect(CONFIDENCE_RULES).toHaveLength(3);
  });

  it('спрос: источник и период в примечании', () => {
    expect(DEMAND_META.source).toContain('лист 06');
    expect(DEMAND_META.period).toContain('3 года');
    expect(demandNote('растёт')).toBe(
      'лист 06 «Рынок и спрос», тренд за 3 года (справочно, в балл не входит): растёт',
    );
  });

  it('балл: раскладка «Балл = 0.85+0.43+0.13», формула и порядок ворот', () => {
    const profile = getProfile('АгроГен');
    const t004 = evaluateDirection('T004', 'ЦЧР', profile, { enforceCapacity: false });
    expect(t004).not.toBeNull();
    if (t004 === null) return;
    expect(t004.transparentScore).toBe(1.41);
    expect(scoreBreakdownLabel(t004.factors)).toBe('Балл = 0.85+0.43+0.13');
    expect(SCORE_FORMULA).toBe('эффект×1 + спрос×0,5 + скорость×0,5');
    expect(STATUS_GATE_ORDER[0]).toBe('эффект > 0');

    const t023 = evaluateDirection('T023', 'ПВЛ', profile, { enforceCapacity: false });
    expect(t023?.transparentScore).toBe(0.31);
    expect(t023?.status).toBe('exclude');
  });

  it('веса 1 / 0,5 / 0,5 / 0,2 вынесены в WEIGHTS и объяснены как порядковые', () => {
    expect(WEIGHTS.effect).toBe(1);
    expect(WEIGHTS.demand).toBe(0.5);
    expect(WEIGHTS.termSpeed).toBe(0.5);
    expect(WEIGHTS.occupiedNichePenalty).toBe(0.2);
    expect(SCORE_WEIGHTS_NOTE).toContain('порядковые');
    expect(SCORE_WEIGHTS_NOTE).toContain('ворота');
  });
});
