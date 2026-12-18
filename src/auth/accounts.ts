/**
 * Демо-аккаунты входа (RBAC по ролям `reqs.md §1`).
 *
 * Пароль публичен (жюри/демо входит по нему), но в слое данных хранится только
 * SHA-256-хеш. Открытый `demoPassword` нужен лишь для подсказки и автозаполнения
 * формы — в сессии и IndexedDB его нет.
 */
import type { AuthUser, UserRole } from './schema';

/** SHA-256 демо-пароля `agro2026` (общий для всех демо-аккаунтов). */
const DEMO_PASSWORD_HASH = '077d1cf29426c4cda94f4134632c9d19533de0d870732519896f69ae9acdcb7f';

/** Публичный демо-пароль (подставляется в форму, в сессии не хранится). */
export const DEMO_PASSWORD = 'agro2026';

export interface DemoAccount {
  id: string;
  login: string;
  label: string;
  role: UserRole;
  roleLabel: string;
  hint: string;
  /** SHA-256 демо-пароля. */
  passwordHash: string;
  /** Публичный демо-пароль: показываем и подставляем в форму. */
  demoPassword: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: 'user-director',
    login: 'rukovoditel',
    label: 'Анна Смирнова',
    role: 'director',
    roleLabel: 'Руководитель программы',
    hint: 'ЛПР: портфель, подбор, журнал решений, экспорт, экономика, аудит',
    passwordHash: DEMO_PASSWORD_HASH,
    demoPassword: DEMO_PASSWORD,
  },
  {
    id: 'user-breeder',
    login: 'agronom',
    label: 'Игорь Лебедев',
    role: 'breeder',
    roleLabel: 'Агроном / селекционер',
    hint: 'Поставщик входа: подбор, намерение → пара, карточки, зависимости',
    passwordHash: DEMO_PASSWORD_HASH,
    demoPassword: DEMO_PASSWORD,
  },
  {
    id: 'user-manager',
    login: 'manager',
    label: 'Мария Орлова',
    role: 'platform-manager',
    roleLabel: 'Менеджер платформы',
    hint: 'Внутренний стейкхолдер: экономика, зависимости, дефекты данных, аудит',
    passwordHash: DEMO_PASSWORD_HASH,
    demoPassword: DEMO_PASSWORD,
  },
];

/** Пользователи по id — сессия хранит только `userId`, профиль берём отсюда. */
export const USERS: Record<string, AuthUser | undefined> = Object.fromEntries(
  DEMO_ACCOUNTS.map((account): [string, AuthUser] => [
    account.id,
    {
      id: account.id,
      login: account.login,
      displayName: account.label,
      role: account.role,
      roleLabel: account.roleLabel,
      hint: account.hint,
    },
  ]),
);
