import { describe, expect, it } from 'vitest';
import { PORTFOLIO, PROFILES, portfolioForCompany } from './data';

describe('данные: компания у профиля и портфеля (TDD)', () => {
  it('каждый заказ портфеля привязан к компании ∈ {agrogen, sibir}', () => {
    expect(PORTFOLIO.length).toBeGreaterThan(0);
    for (const order of PORTFOLIO) {
      expect(['agrogen', 'sibir']).toContain(order.company);
    }
  });

  it('каждый профиль привязан к компании', () => {
    const byName = new Map(PROFILES.map((profile) => [profile.name, profile.company]));
    expect(byName.get('Селекционный центр «АгроГен-Поволжье»')).toBe('agrogen');
    expect(byName.get('Селекционный центр «Сибирь-Агро»')).toBe('sibir');
  });

  it('portfolioForCompany: АгроГен — P01..P05, Сибирь — пусто, неизвестная — пусто', () => {
    expect(portfolioForCompany('agrogen').map((order) => order.orderId)).toEqual([
      'P01',
      'P02',
      'P03',
      'P04',
      'P05',
    ]);
    expect(portfolioForCompany('sibir')).toEqual([]);
    expect(portfolioForCompany('unknown')).toEqual([]);
  });
});
