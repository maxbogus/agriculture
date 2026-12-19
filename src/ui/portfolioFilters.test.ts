import { describe, expect, it } from 'vitest';
import { getProfile, prioritizePortfolio } from '@/engine/scenarios';
import {
  PORTFOLIO_BUCKETS,
  filterPortfolio,
  orderBucket,
  portfolioCounts,
  sortPortfolio,
} from './portfolioFilters';

const result = prioritizePortfolio(getProfile('АгроГен'));

describe('UX-10 — фильтр портфеля', () => {
  it('категории: в работе 3, переадресованные 2, новые/отклонённые 0', () => {
    expect(portfolioCounts(result.orders)).toEqual({
      inWork: 3,
      new: 0,
      rejected: 0,
      redirected: 2,
    });
    expect(PORTFOLIO_BUCKETS).toEqual(['all', 'inWork', 'new', 'rejected', 'redirected']);
  });

  it('orderBucket разносит заказы по категориям', () => {
    const buckets = result.orders.map((item) => `${item.order.orderId}:${orderBucket(item)}`);
    expect(buckets).toContain('P01:inWork');
    expect(buckets).toContain('P02:inWork');
    expect(buckets).toContain('P05:inWork');
    expect(buckets).toContain('P03:redirected');
    expect(buckets).toContain('P04:redirected');
  });

  it('filterPortfolio отдаёт только нужную категорию', () => {
    expect(filterPortfolio(result.orders, 'all')).toHaveLength(5);
    const inWork = filterPortfolio(result.orders, 'inWork');
    expect(inWork.map((item) => item.order.orderId)).toEqual(['P01', 'P02', 'P05']);
    expect(filterPortfolio(result.orders, 'redirected').map((item) => item.order.orderId)).toEqual([
      'P03',
      'P04',
    ]);
    expect(filterPortfolio(result.orders, 'new')).toEqual([]);
    expect(filterPortfolio(result.orders, 'rejected')).toEqual([]);
  });
});

describe('UX-10 — сортировка портфеля', () => {
  it('по категории: «в работе» идут первыми', () => {
    const sorted = sortPortfolio(result.orders, 'bucket');
    expect(sorted.slice(0, 3).every((item) => orderBucket(item) === 'inWork')).toBe(true);
  });

  it('по эффекту: по убыванию эффекта', () => {
    const sorted = sortPortfolio(result.orders, 'effect');
    const effects = sorted.map((item) => item.evaluation?.effect ?? -Infinity);
    for (let i = 1; i < effects.length; i += 1) {
      expect(effects[i - 1]).toBeGreaterThanOrEqual(effects[i]!);
    }
  });

  it('по номеру: P01…P05', () => {
    expect(sortPortfolio(result.orders, 'orderId').map((item) => item.order.orderId)).toEqual([
      'P01',
      'P02',
      'P03',
      'P04',
      'P05',
    ]);
  });
});
