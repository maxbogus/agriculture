import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, USERS } from './accounts';

describe('демо-аккаунты: компания привязана к сотруднику (reqs.md §8)', () => {
  it('есть сотрудники обеих компаний', () => {
    const companies = new Set(DEMO_ACCOUNTS.map((account) => account.company));
    expect(companies.has('agrogen')).toBe(true);
    expect(companies.has('sibir')).toBe(true);
  });

  it('USERS наследуют компанию и её подпись', () => {
    const sibirUser = Object.values(USERS).find((user) => user?.company === 'sibir');
    expect(sibirUser?.companyLabel).toContain('Сибирь');
  });

  it('логины уникальны', () => {
    const logins = DEMO_ACCOUNTS.map((account) => account.login);
    expect(new Set(logins).size).toBe(logins.length);
  });
});
