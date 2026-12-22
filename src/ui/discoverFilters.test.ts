import { describe, expect, it } from 'vitest';
import type { DirectionEvaluation } from '@/engine/ranking';
import { discoverDirections, getProfile } from '@/engine/scenarios';
import {
  ALL,
  DEFAULT_DISCOVER_FILTERS,
  DISCOVER_PAGE_SIZE,
  defaultDiscoverFilters,
  filterDirections,
  pageCount,
  paginate,
  sortDirections,
} from './discoverFilters';

const agrohen = discoverDirections(getProfile('АгроГен')).candidates;
const sibir = discoverDirections(getProfile('Сибирь')).candidates;

describe('UX-10 — фильтры подбора', () => {
  it('по умолчанию возвращаются все кандидаты', () => {
    expect(filterDirections(agrohen, DEFAULT_DISCOVER_FILTERS)).toHaveLength(agrohen.length);
  });

  it('регион, культура, признак, статус', () => {
    const byRegion = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, regionCode: 'ЮГ' });
    expect(byRegion.length).toBeGreaterThan(0);
    expect(byRegion.every((item) => item.regionCode === 'ЮГ')).toBe(true);

    const culture = agrohen[0]!.culture;
    const byCulture = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, culture });
    expect(byCulture.every((item) => item.culture === culture)).toBe(true);

    const traitId = agrohen[0]!.traitId;
    const byTrait = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, traitId });
    expect(byTrait.every((item) => item.traitId === traitId)).toBe(true);

    const rec = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, status: 'recommend' });
    expect(rec.length).toBeGreaterThan(0);
    expect(rec.every((item) => item.status === 'recommend')).toBe(true);
  });

  it('влезает в мощности / бюджет / ниша свободна', () => {
    const capacity = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, fitsCapacity: true });
    expect(capacity.length).toBeGreaterThan(0);
    expect(capacity.length).toBeLessThan(agrohen.length);
    expect(capacity.every((item) => item.capacity.fits)).toBe(true);

    const free = filterDirections(agrohen, { ...DEFAULT_DISCOVER_FILTERS, nicheFree: true });
    expect(free.every((item) => !item.occupied)).toBe(true);
    expect(free.length).toBe(agrohen.filter((item) => !item.occupied).length);

    const budget = filterDirections(sibir, { ...DEFAULT_DISCOVER_FILTERS, fitsBudget: true });
    expect(budget.length).toBeLessThan(sibir.length);
    expect(budget.every((item) => item.gates.budgetFits)).toBe(true);
  });

  it('ALL-значение совпадает с поведением по умолчанию', () => {
    expect(ALL).toBe('all');
    expect(DEFAULT_DISCOVER_FILTERS.regionCode).toBe(ALL);
  });
});

describe('UX-10 — сортировка и пагинация подбора', () => {
  it('рекомендованные идут первыми, балл не растёт', () => {
    const sorted = sortDirections(agrohen);
    expect(sorted).toHaveLength(agrohen.length);
    const firstNonRecommend = sorted.findIndex((item) => item.status !== 'recommend');
    if (firstNonRecommend >= 0) {
      expect(
        sorted.slice(firstNonRecommend).every((item) => item.status !== 'recommend'),
      ).toBe(true);
    }
    for (let i = 1; i < sorted.length; i += 1) {
      const prev = sorted[i - 1]!;
      const cur = sorted[i]!;
      if (prev.status === cur.status) {
        expect(prev.transparentScore).toBeGreaterThanOrEqual(cur.transparentScore);
      }
    }
  });

  it('при равенстве балла уверенность выше — выше в ранге', () => {
    const base = { status: 'recommend', transparentScore: 1 };
    const high = { ...base, confidence: 'высокий', traitId: 'A' } as unknown as DirectionEvaluation;
    const low = { ...base, confidence: 'низкий', traitId: 'B' } as unknown as DirectionEvaluation;
    expect(sortDirections([low, high]).map((item) => item.traitId)).toEqual(['A', 'B']);
  });

  it('пагинация: 52 карточки → 6 страниц, на странице не больше 10', () => {
    const sorted = sortDirections(agrohen);
    expect(pageCount(sorted.length)).toBe(Math.ceil(sorted.length / DISCOVER_PAGE_SIZE));
    expect(paginate(sorted, 0)).toHaveLength(Math.min(DISCOVER_PAGE_SIZE, sorted.length));
    const lastPage = pageCount(sorted.length) - 1;
    expect(paginate(sorted, lastPage).length).toBeLessThanOrEqual(DISCOVER_PAGE_SIZE);
    expect(paginate(sorted, 999)).toEqual([]);
  });

describe('RS-1 — дефолтный фильтр «Подбора» при дефиците', () => {
  it('M5: при дефиците по умолчанию только выполнимые (recommend)', () => {
    const deficit = defaultDiscoverFilters(true);
    expect(deficit.status).toBe('recommend');
    const filtered = filterDirections(agrohen, deficit);
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((item) => item.status === 'recommend')).toBe(true);
  });

  it('M5: без дефицита по умолчанию — все статусы (ALL)', () => {
    const noDeficit = defaultDiscoverFilters(false);
    expect(noDeficit.status).toBe(ALL);
    expect(filterDirections(agrohen, noDeficit)).toHaveLength(agrohen.length);
  });

  it('M5: малый центр (Сибирь) при дефиците — 0 выполнимых (пустой список)', () => {
    const filtered = filterDirections(sibir, defaultDiscoverFilters(true));
    expect(filtered).toHaveLength(0);
  });
});

});
