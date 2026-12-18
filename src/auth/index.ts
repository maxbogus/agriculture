/**
 * Публичный API модуля авторизации (RBAC).
 *
 * Схемы, демо-аккаунты, проверка пароля, матрица разрешений и журнал.
 * Сессия и React Context — в `@/auth/AuthContext`, персист — `@/storage/authStore`.
 */
export * from './accounts';
export * from './audit';
export * from './credentials';
export * from './permissions';
export * from './schema';
