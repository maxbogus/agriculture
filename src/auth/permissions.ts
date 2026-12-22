/**
 * Матрица доступа «кто что видит и может» для секций личного кабинета.
 *
 * В `agriculture` нет роутера — секции переключаются состоянием, поэтому
 * матрица гейтит секции и действия (`SECTIONS`), а не маршруты. Это
 * единственный источник правды для фильтрации UI и гарда секций.
 *
 * Разделение понятий (UX-23): «UX-гейт» — что скрыто/замаскировано в
 * интерфейсе (например, ₽ без секции ECONOMICS); «контроль доступа» — сама
 * матрица `ROLE_PERMISSIONS` и гард `RequireSection`, определяющие, что роли
 * разрешено. Оба опираются на один источник правды `canAccess(role, section)`.
 */
import type { UserRole } from './schema';

/** Секции и действия модуля приоритизации. */
export const SECTIONS = {
  PORTFOLIO: 'portfolio',
  DISCOVER: 'discover',
  ECONOMICS: 'economics',
  DEPENDENCIES: 'dependencies',
  ASSISTANT: 'assistant',
  DEFECTS: 'defects',
  DECIDE: 'decide',
  JOURNAL_SAVE: 'journal.save',
  JOURNAL_OBJECTION: 'journal.objection',
  JOURNAL_EXPORT: 'journal.export',
  ML_LOAD: 'ml.load',
  ACCESS: 'access',
  AUDIT: 'audit',
  GLOSSARY: 'glossary',
  SUMMARY_EXPORT: 'summary.export',
} as const;

export type SectionKey = (typeof SECTIONS)[keyof typeof SECTIONS];

/**
 * Разрешения роли (reqs.md §19). `director` (ЛПР) видит всё, кроме внутренних
 * «Доступов» (матрица и журнал доступа — только у `platform-manager`, UX-32), и
 * держит рычаг решения (`decide`); `breeder` (поставщик входа) не фиксирует
 * решение, не переопределяет направления и не видит экономику/аудит; `platform-manager`
 * видит объяснение (экономика/зависимости/дефекты) и «Доступы» (матрица + аудит),
 * но не данные клиента (портфель/подбор/журнал решений).
 *
 * Рычаг «Включить / Исключить / Переопределить» — отдельное право `decide`
 * (только ЛПР): скрытие кнопки в UI недостаточно, решение дополнительно
 * гейтится в обработчике (App.handleDecide / recordOverride).
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly SectionKey[]> = {
  director: [
    SECTIONS.PORTFOLIO,
    SECTIONS.DISCOVER,
    SECTIONS.ECONOMICS,
    SECTIONS.DEPENDENCIES,
    SECTIONS.ASSISTANT,
    SECTIONS.DEFECTS,
    SECTIONS.DECIDE,
    SECTIONS.JOURNAL_SAVE,
    SECTIONS.JOURNAL_OBJECTION,
    SECTIONS.JOURNAL_EXPORT,
    SECTIONS.ML_LOAD,
    SECTIONS.GLOSSARY,
    SECTIONS.SUMMARY_EXPORT,
  ],
  breeder: [
    SECTIONS.PORTFOLIO,
    SECTIONS.DISCOVER,
    SECTIONS.DEPENDENCIES,
    SECTIONS.ASSISTANT,
    SECTIONS.DEFECTS,
  ],
  'platform-manager': [
    SECTIONS.ECONOMICS,
    SECTIONS.DEPENDENCIES,
    SECTIONS.DEFECTS,
    SECTIONS.ACCESS,
    SECTIONS.AUDIT,
    SECTIONS.GLOSSARY,
    SECTIONS.SUMMARY_EXPORT,
  ],
};

/** Пропускает ли роль к указанной секции/действию. */
export function canAccess(role: UserRole, section: SectionKey): boolean {
  return ROLE_PERMISSIONS[role].includes(section);
}
