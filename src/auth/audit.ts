/**
 * Журнал доступа уровня приложения: кто, когда и что делал.
 *
 * Полноценный audit trail уровня БД в MVP не реализован (`reqs.md §19`). Этот
 * журнал — честная граница: события входа, выхода, просмотра секций,
 * сохранения решения и выгрузки в памяти клиента (IndexedDB), без данных сверх
 * роли и секции.
 */
import type { AuditAction, AuditEvent, UserRole } from './schema';

export interface AuditActor {
  userId: string;
  role: UserRole;
}

/** Человекочитаемые названия действий для экрана журнала. */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  login: 'Вход',
  logout: 'Выход',
  view: 'Просмотр',
  save: 'Сохранение',
  export: 'Выгрузка',
};

let sequence = 0;

/** Собирает событие журнала; `at` можно передать для детерминированных тестов. */
export function createAuditEvent(
  actor: AuditActor,
  action: AuditAction,
  resource: string,
  at: string = new Date().toISOString(),
): AuditEvent {
  sequence += 1;
  return {
    id: `aud-${Date.now()}-${sequence}`,
    at,
    userId: actor.userId,
    role: actor.role,
    action,
    resource,
  };
}
