import { describe, expect, it } from 'vitest';
import { CATALOG, EFFECTS, PORTFOLIO, PROFILES } from './data';
import {
  findCompetition,
  resolveProfileRegions,
  resolveRegionCode,
  resolveTraitId,
} from './references';

describe('references / регионы', () => {
  it('алиасы названий и кодов', () => {
    expect(resolveRegionCode('Центральное Черноземье')).toBe('ЦЧР');
    expect(resolveRegionCode('Юг (Краснодар/Ставрополь)')).toBe('ЮГ');
    expect(resolveRegionCode('Юг')).toBe('ЮГ');
    expect(resolveRegionCode('Поволжье')).toBe('ПВЛ');
    expect(resolveRegionCode('Западная Сибирь')).toBe('ЗСБ');
    expect(resolveRegionCode('Урал')).toBe('УРЛ');
    expect(resolveRegionCode('ЦЧР')).toBe('ЦЧР');
    expect(resolveRegionCode('неизвестно')).toBeNull();
  });

  it('ключевые регионы профилей', () => {
    const agrohen = PROFILES[0];
    const sibir = PROFILES[1];
    if (!agrohen || !sibir) throw new Error('Нет профилей');
    expect(resolveProfileRegions(agrohen).sort()).toEqual(['ПВЛ', 'ЦЧР', 'ЮГ']);
    expect(resolveProfileRegions(sibir).sort()).toEqual(['ЗСБ', 'УРЛ']);
  });
});

describe('references / словарь признаков', () => {
  it('портфельные названия резолвятся в trait_id', () => {
    expect(resolveTraitId('Пшеница озимая', 'Устойчивость к бурой ржавчине')).toBe('T004');
    expect(resolveTraitId('Подсолнечник', 'Масличность')).toBe('T007');
    expect(resolveTraitId('Пшеница озимая', 'Скороспелость')).toBe('T006');
    expect(resolveTraitId('Соя', 'Устойчивость к нематоде')).toBe('T023');
    expect(resolveTraitId('Кукуруза', 'Урожайность зерна')).toBe('T013');
  });

  it('все заказы портфеля резолвятся', () => {
    for (const order of PORTFOLIO) {
      expect(resolveTraitId(order.culture, order.traitName)).not.toBeNull();
    }
  });
});

describe('references / целостность данных', () => {
  it('размеры справочников', () => {
    expect(CATALOG).toHaveLength(30);
    expect(EFFECTS).toHaveLength(150);
    expect(EFFECTS.filter((row) => !row.cultivated)).toHaveLength(24);
    expect(CATALOG.filter((row) => !row.markersKnown)).toHaveLength(8);
  });
});

describe('references / госреестр (занятые ниши)', () => {
  it('T011 ЮГ занята (Таврида-27, Комбат-75)', () => {
    const competition = findCompetition('T011', 'ЮГ');
    const varieties = competition.map((row) => row.variety);
    expect(varieties).toContain('Таврида-27');
    expect(varieties).toContain('Комбат-75');
  });

  it('T004 ЦЧР — ниша свободна (Стан-16 не покрывает ЦЧР)', () => {
    expect(findCompetition('T004', 'ЦЧР')).toHaveLength(0);
  });

  it('T008 (заразиха) — в госреестре нет сортов с признаком', () => {
    expect(findCompetition('T008', 'ЮГ')).toHaveLength(0);
    expect(findCompetition('T008', 'ПВЛ')).toHaveLength(0);
  });
});
