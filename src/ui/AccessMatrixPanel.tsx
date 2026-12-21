/**
 * Матрица доступа «Кто что видит» (RBAC).
 *
 * Строится из `ROLE_PERMISSIONS` — единого источника правды для гейта секций.
 * Не дублирует разметку ролей вручную.
 */
import { ROLE_PERMISSIONS, SECTIONS } from '@/auth/permissions';
import type { SectionKey } from '@/auth/permissions';
import type { UserRole } from '@/auth/schema';

const ROLES: ReadonlyArray<{ role: UserRole; label: string }> = [
  { role: 'director', label: 'Руководитель' },
  { role: 'breeder', label: 'Агроном' },
  { role: 'platform-manager', label: 'Менеджер платформы' },
];

const SECTION_LABELS: Record<SectionKey, string> = {
  [SECTIONS.PORTFOLIO]: 'Портфель',
  [SECTIONS.DISCOVER]: 'Подбор по каталогу',
  [SECTIONS.ECONOMICS]: 'Экономика',
  [SECTIONS.DEPENDENCIES]: 'Прозрачные зависимости',
  [SECTIONS.ASSISTANT]: 'Ассистент (намерение → пара)',
  [SECTIONS.DEFECTS]: 'Дефекты данных',
  [SECTIONS.DECIDE]: 'Решение: рычаг (включить / исключить / переопределить)',
  [SECTIONS.JOURNAL_SAVE]: 'Журнал: сохранить решение',
  [SECTIONS.JOURNAL_OBJECTION]: 'Журнал: возражение',
  [SECTIONS.JOURNAL_EXPORT]: 'Журнал: экспорт протокола',
  [SECTIONS.ML_LOAD]: 'Загрузка ML-модели',
  [SECTIONS.ACCESS]: 'Матрица доступа',
  [SECTIONS.AUDIT]: 'Журнал доступа',
  [SECTIONS.GLOSSARY]: 'Глоссарий',
  [SECTIONS.SUMMARY_EXPORT]: 'Экспорт сводки (менеджер)',
};

export function AccessMatrixPanel() {
  const sections = Object.values(SECTIONS);
  return (
    <section className="panel">
      <h3>Кто что видит (RBAC)</h3>
      <p className="muted">
        Матрица доступа по ролям — единый источник правды для гейта секций и действий.
      </p>
      <table>
        <thead>
          <tr>
            <th>Раздел / действие</th>
            {ROLES.map(({ role, label }) => (
              <th key={role}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <tr key={section}>
              <td>{SECTION_LABELS[section]}</td>
              {ROLES.map(({ role }) => (
                <td key={role} className="muted">
                  {ROLE_PERMISSIONS[role].includes(section) ? 'видит' : '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
