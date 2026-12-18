/**
 * Проверка учётных данных без сервера (демо-контур, local-first).
 *
 * Пароль не покидает браузер: сравниваются SHA-256-хеши. В реальной системе
 * хеширование и сверка выполняются на сервере (OIDC + argon2); здесь —
 * демонстрация принципа «не храним пароль в открытом виде».
 */
import { DEMO_ACCOUNTS } from './accounts';

/** SHA-256 в hex через Web Crypto. */
export async function hashPassword(password: string): Promise<string> {
  // В незащищённом контексте `crypto.subtle` отсутствует, хотя типы DOM
  // объявляют его обязательным — приводим к реальному контракту.
  const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
  if (subtle === undefined) {
    // Web Crypto доступен только в защищённом контексте (HTTPS или localhost).
    throw new Error('Web Crypto недоступен: откройте прототип по HTTPS или localhost.');
  }

  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Проверяет логин и пароль по демо-аккаунтам.
 *
 * Возвращает `id` пользователя при совпадении, иначе `null`. Логин сравнивается
 * без учёта регистра и пробелов по краям, пароль — через SHA-256-хеш, чтобы
 * в слое данных не лежал открытый текст.
 */
export async function verifyCredentials(login: string, password: string): Promise<string | null> {
  const normalized = login.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find((item) => item.login === normalized);
  if (account === undefined) {
    return null;
  }

  const hash = await hashPassword(password);
  return hash === account.passwordHash ? account.id : null;
}
