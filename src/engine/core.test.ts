import { describe, expect, it } from 'vitest';
import {
  aggregateTrait,
  capacityCheck,
  classifyEffect,
  confidenceLevel,
  cycleCostMln,
  effectMismatch,
  firstYearCostMln,
  interpretationByMagnitude,
} from './core';
import { EFFECTS } from './data';
import { getCatalogTrait, getEffectRow } from './references';
import type { CatalogTrait } from './types';

function trait(id: string): CatalogTrait {
  const found = getCatalogTrait(id);
  if (!found) throw new Error(`Нет признака ${id}`);
  return found;
}

describe('core / confidenceLevel (reqs.md §5)', () => {
  it('высокий: моногенный, маркер известен, h² ≥ 0.8', () => {
    for (const id of ['T004', 'T008', 'T011', 'T023', 'T027']) {
      expect(confidenceLevel(trait(id))).toBe('высокий');
    }
  });

  it('средний: олигогенный с маркерами / моногенный h² < 0.8', () => {
    for (const id of ['T003', 'T006', 'T018', 'T020']) {
      expect(confidenceLevel(trait(id))).toBe('средний');
    }
  });

  it('низкий: полигенный / без маркеров', () => {
    for (const id of ['T001', 'T005', 'T013', 'T021', 'T028']) {
      expect(confidenceLevel(trait(id))).toBe('низкий');
    }
  });
});

describe('core / aggregateTrait', () => {
  it('наружу не отдаёт h² и число маркеров', () => {
    const view = aggregateTrait(trait('T004')) as unknown as Record<string, unknown>;
    expect(view).not.toHaveProperty('heritability');
    expect(view).not.toHaveProperty('markerCount');
    expect(view).toHaveProperty('confidence', 'высокий');
    expect(view).toHaveProperty('termMin');
    expect(view).toHaveProperty('termMax');
  });
});

describe('core / стоимость', () => {
  it('T006: цикл ×5 = 11.70, ×7 = 16.02 млн (reqs.md §10)', () => {
    expect(cycleCostMln(trait('T006'), 5)).toBe(11.7);
    expect(cycleCostMln(trait('T006'), 7)).toBe(16.02);
  });

  it('T020: первый год = 1.74 млн (0.48 + 1.26)', () => {
    expect(firstYearCostMln(trait('T020'))).toBe(1.74);
  });
});

describe('core / мощности', () => {
  it('заявленный портфель АгроГен 510 vs 380 → дефицит 130', () => {
    expect(capacityCheck(510, 380)).toEqual({
      required: 510,
      free: 380,
      fits: false,
      deficit: 130,
    });
  });

  it('360 делянок влезают в 380', () => {
    expect(capacityCheck(360, 380)).toMatchObject({ fits: true, deficit: 0 });
  });
});

describe('core / эффект', () => {
  it('classifyEffect по интерпретации', () => {
    const neg = getEffectRow('T006', 'ЮГ');
    const neutral = getEffectRow('T023', 'ПВЛ');
    const pos = getEffectRow('T008', 'ЮГ');
    if (!neg || !neutral || !pos) throw new Error('Нет строк эффекта');
    expect(classifyEffect(neg)).toBe('negative');
    expect(classifyEffect(neutral)).toBe('neutral');
    expect(classifyEffect(pos)).toBe('positive');
  });

  it('порог величины ±0.15', () => {
    expect(interpretationByMagnitude(-0.15)).toBe('нейтрально');
    expect(interpretationByMagnitude(-0.89)).toBe('потеря потенциала');
    expect(interpretationByMagnitude(0.16)).toBe('прибавка');
  });

  it('расхождение «метка ↔ число» ровно на T007×ЗСБ и T008×ЗСБ (reqs.md §10)', () => {
    const mismatches = EFFECTS.filter(effectMismatch)
      .map((row) => `${row.traitId}:${row.regionCode}`)
      .sort();
    expect(mismatches).toEqual(['T007:ЗСБ', 'T008:ЗСБ']);
  });
});
