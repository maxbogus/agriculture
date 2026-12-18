import { describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS } from './accounts';
import { hashPassword, verifyCredentials } from './credentials';

const firstAccount = DEMO_ACCOUNTS[0];

describe('credentials', () => {
  it('демо-аккаунты заданы (минимум один)', () => {
    expect(firstAccount).toBeDefined();
  });

  it('SHA-256 пароля детерминирован и совпадает с хешем аккаунта', async () => {
    if (firstAccount === undefined) return;
    const hash = await hashPassword(firstAccount.demoPassword);
    expect(hash).toBe(firstAccount.passwordHash);
  });

  it('verifyCredentials возвращает id при верном пароле', async () => {
    if (firstAccount === undefined) return;
    expect(await verifyCredentials(firstAccount.login, firstAccount.demoPassword)).toBe(
      firstAccount.id,
    );
  });

  it('verifyCredentials отклоняет неверный пароль и неизвестный логин', async () => {
    if (firstAccount === undefined) return;
    expect(await verifyCredentials(firstAccount.login, 'wrong')).toBeNull();
    expect(await verifyCredentials('nobody', firstAccount.demoPassword)).toBeNull();
  });
});
