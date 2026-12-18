import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, USERS, accountButtonLabel, groupAccountsByCompany } from './accounts';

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


describe('группировка и подписи кнопок (UX-5)', () => {
  it('группирует по видимой компании: АгроГен, Сибирь, Платформа', () => {
    const groups = groupAccountsByCompany(DEMO_ACCOUNTS);
    expect(groups.map((group) => group.company)).toEqual([
      'Селекционный центр «АгроГен-Поволжье»',
      'Селекционный центр «Сибирь-Агро»',
      'Платформа «Пластилин» (демо-клиент АгроГен)',
    ]);
    expect(groups[0]?.accounts.map((account) => account.login)).toEqual(['rukovoditel', 'agronom']);
    expect(groups[1]?.accounts.map((account) => account.login)).toEqual([
      'sibir-rukovoditel',
      'sibir-agronom',
    ]);
    expect(groups[2]?.accounts.map((account) => account.login)).toEqual(['manager']);
  });

  it('aria-label кнопки уникален и содержит логин, роль и компанию', () => {
    const labels = DEMO_ACCOUNTS.map(accountButtonLabel);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toBe(
      'Подставить логин rukovoditel — Руководитель программы, Селекционный центр «АгроГен-Поволжье»',
    );
    const sibir = DEMO_ACCOUNTS.find((account) => account.login === 'sibir-agronom');
    expect(sibir).toBeDefined();
    if (sibir !== undefined) {
      expect(accountButtonLabel(sibir)).toContain('sibir-agronom');
      expect(accountButtonLabel(sibir)).toContain('Сибирь-Агро');
    }
  });
});
