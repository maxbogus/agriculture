import { describe, expect, it } from 'vitest';
import { validatePortfolio } from './validation';
import { getProfile } from './scenarios';

const agrohen = getProfile('АгроГен');
const sibir = getProfile('Сибирь');

describe('UX-19 — изоляция и валидация данных компаний', () => {
  it('Сибирь: «в работе» 1 040 > ёмкости 260 — impossible подсвечивается', () => {
    const v = validatePortfolio(sibir);
    expect(v.impossible).toBe(true);
    expect(v.balance.inWork).toBe(1040);
    expect(v.balance.total).toBe(260);
    const issue = v.issues.find((item) => item.kind === 'in-work-exceeds-capacity');
    expect(issue?.title).toContain('1040');
    expect(issue?.title).toContain('260');
  });

  it('Сибирь: заказы ЦЧР/ЮГ/ПВЛ не проходят валидацию (регион ∉ ЗСБ/УРЛ)', () => {
    const v = validatePortfolio(sibir);
    expect(v.regions).toEqual(['ЗСБ', 'УРЛ']);
    expect(v.invalidOrders).toHaveLength(5);
    expect(v.invalidOrders.map((item) => item.regionCode).sort()).toEqual([
      'ПВЛ',
      'ЦЧР',
      'ЦЧР',
      'ЮГ',
      'ЮГ',
    ]);
    const issue = v.issues.find((item) => item.kind === 'region-outside-profile');
    expect(issue?.title).toContain('ЗСБ, УРЛ');
  });

  it('АгроГен: расхождение занято 1 020 vs «в работе» 1 040 surfaced', () => {
    const v = validatePortfolio(agrohen);
    expect(v.impossible).toBe(false);
    expect(v.invalidOrders).toEqual([]);
    expect(v.balance.occupied).toBe(1020);
    expect(v.balance.inWork).toBe(1040);
    expect(
      v.balance.discrepancies.some((line) => line.includes('1020') && line.includes('1040')),
    ).toBe(true);
  });

  it('АгроГен: баланс сходится (всего 1400 = занято 1020 + свободно 380)', () => {
    const v = validatePortfolio(agrohen);
    expect(v.balance.total).toBe(1400);
    expect(v.balance.occupied + v.balance.free).toBe(1400);
    expect(v.balance.declared).toBe(510);
    expect(v.balance.plan + v.balance.deficit).toBe(510);
  });
});
