import { describe, expect, it } from 'vitest';
import { validatePortfolio } from './validation';
import { getProfile } from './scenarios';

const agrohen = getProfile('АгроГен');
const sibir = getProfile('Сибирь');

describe('UX-19 — валидация данных компании (company-scoped)', () => {
  it('Сибирь: пустой собственный портфель — без «невозможно 1040» и чужих заказов', () => {
    const v = validatePortfolio(sibir);
    expect(v.impossible).toBe(false);
    expect(v.balance.inWork).toBe(0);
    expect(v.balance.declared).toBe(0);
    expect(v.invalidOrders).toEqual([]);
    expect(v.issues.some((item) => item.kind === 'in-work-exceeds-capacity')).toBe(false);
    expect(v.issues.some((item) => item.kind === 'region-outside-profile')).toBe(false);
    expect(v.balance.total).toBe(260);
    expect(v.balance.occupied).toBe(140);
    expect(v.balance.free).toBe(120);
  });

  it('Сибирь: собственных заказов нет — регионы профиля ЗСБ/УРЛ, orders пуст', () => {
    const v = validatePortfolio(sibir);
    expect(v.regions).toEqual(['ЗСБ', 'УРЛ']);
    expect(v.orders).toEqual([]);
  });

  it('АгроГен: свои данные — в работе 1040, занято 1020 (расхождение поверх)', () => {
    const v = validatePortfolio(agrohen);
    expect(v.impossible).toBe(false);
    expect(v.invalidOrders).toEqual([]);
    expect(v.balance.occupied).toBe(1020);
    expect(v.balance.inWork).toBe(1040);
    expect(
      v.balance.discrepancies.some((line) => line.includes('1020') && line.includes('1040')),
    ).toBe(true);
  });

  it('АгроГен: баланс 1400 = занято 1020 + свободно 380; заявлено 510, дефицит 130', () => {
    const v = validatePortfolio(agrohen);
    expect(v.balance.total).toBe(1400);
    expect(v.balance.occupied + v.balance.free).toBe(1400);
    expect(v.balance.declared).toBe(510);
    expect(v.balance.deficit).toBe(130);
    expect(v.balance.plan + v.balance.deficit).toBe(510);
  });
});
