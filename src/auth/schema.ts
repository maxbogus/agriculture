/**
 * RBAC-схемы (zod-first) по аналогии с `finance_academy` (`src/core/auth`).
 *
 * Вход и сессия — сквозная забота, а не бизнес-домен: схема объявляет форму
 * демо-аккаунтов, сессии и журнала доступа. Пароль в схеме сессии отсутствует
 * намеренно — он нигде не персистится (сравниваются только SHA-256-хеши).
 */
import { z } from 'zod';

/** Роли из `reqs.md §1` (персоны P-1, P-2, P-4). */
export const UserRoleSchema = z.enum(['director', 'breeder', 'platform-manager']);

export type UserRole = z.infer<typeof UserRoleSchema>;

/** Компания-клиент: изоляция контуров (reqs.md §8). */
export const CompanyKeySchema = z.enum(['agrogen', 'sibir']);

export type CompanyKey = z.infer<typeof CompanyKeySchema>;

/** Пользователь демо-контура (ФИО вымышленные, как требует политика ПДн). */
export const AuthUserSchema = z.object({
  id: z.string().min(1),
  login: z.string().min(1),
  displayName: z.string().min(1),
  role: UserRoleSchema,
  roleLabel: z.string().min(1),
  company: CompanyKeySchema,
  companyLabel: z.string().min(1),
  hint: z.string(),
});

export type AuthUser = z.infer<typeof AuthUserSchema>;

/** Активная сессия: только идентификатор пользователя и время входа. */
export const SessionSchema = z.object({
  userId: z.string().min(1),
  startedAt: z.string().min(1),
});

export type Session = z.infer<typeof SessionSchema>;

/** Действия, которые фиксирует журнал доступа (уровень приложения). */
export const AuditActionSchema = z.enum(['login', 'logout', 'view', 'save', 'export']);

export type AuditAction = z.infer<typeof AuditActionSchema>;

export const AuditEventSchema = z.object({
  id: z.string().min(1),
  at: z.string().min(1),
  userId: z.string().min(1),
  role: UserRoleSchema,
  action: AuditActionSchema,
  resource: z.string().min(1),
});

export type AuditEvent = z.infer<typeof AuditEventSchema>;

/** Учётные данные формы входа (не сохраняются). */
export const CredentialsSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(1),
});

export type Credentials = z.infer<typeof CredentialsSchema>;
