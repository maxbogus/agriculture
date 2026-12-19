/**
 * Журнал доступа (уровень приложения): кто, когда и что делал.
 *
 * Фильтры по роли и действию; события новые сверху. Честная граница MVP:
 * клиентский журнал входа/выхода/просмотра/сохранения/выгрузки локально.
 */
import { useMemo, useState } from 'react';
import { AUDIT_ACTION_LABELS } from '@/auth/audit';
import { formatWhen } from '@/engine/format';
import { useAuth } from '@/auth/AuthContext';
import type { AuditAction, UserRole } from '@/auth/schema';

const ROLE_LABELS: Record<UserRole, string> = {
  director: 'Руководитель',
  breeder: 'Агроном',
  'platform-manager': 'Менеджер платформы',
};

const ALL = 'all';

export function AuditLogPanel() {
  const { auditEvents } = useAuth();
  const [role, setRole] = useState<string>(ALL);
  const [action, setAction] = useState<string>(ALL);

  const filtered = useMemo(
    () =>
      auditEvents
        .filter((event) => role === ALL || event.role === role)
        .filter((event) => action === ALL || event.action === action),
    [auditEvents, role, action],
  );

  return (
    <section className="panel">
      <h3>Журнал доступа</h3>
      <p className="muted">Кто, когда и что делал на уровне приложения (локально, IndexedDB).</p>
      <div className="row">
        <label>
          Роль
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value={ALL}>Все роли</option>
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Действие
          <select value={action} onChange={(event) => setAction(event.target.value)}>
            <option value={ALL}>Все действия</option>
            {(Object.keys(AUDIT_ACTION_LABELS) as AuditAction[]).map((value) => (
              <option key={value} value={value}>
                {AUDIT_ACTION_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {filtered.length === 0 ? (
        <p className="muted">Событий пока нет.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Время</th>
              <th>Пользователь</th>
              <th>Роль</th>
              <th>Действие</th>
              <th>Ресурс</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((event) => (
              <tr key={event.id}>
                <td>{formatWhen(event.at)}</td>
                <td>{event.userId}</td>
                <td>{ROLE_LABELS[event.role]}</td>
                <td>{AUDIT_ACTION_LABELS[event.action]}</td>
                <td>{event.resource}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
