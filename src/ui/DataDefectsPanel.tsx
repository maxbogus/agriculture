import { defectAffectedCards } from '@/engine/dataDefects';
import type { DataDefect, DefectCardLike } from '@/engine/dataDefects';

/** Дефекты данных: показываем и связываем с затронутыми карточками плана (UX-25). */
export function DataDefectsPanel({
  defects,
  cards = [],
}: {
  defects: DataDefect[];
  cards?: readonly DefectCardLike[];
}) {
  return (
    <section className="panel">
      <h3>Замечания к данным (§10) — показываем, не прячем</h3>
      <p className="muted">Всего замечаний: {defects.length}</p>
      <ul className="defects">
        {defects.map((item, index) => {
          const affected = cards.length > 0 ? defectAffectedCards(item, cards) : [];
          return (
            <li key={`${item.kind}:${index}`}>
              <strong>{item.title}</strong>
              <div className="muted">{item.detail}</div>
              {cards.length > 0 && (
                <div className="defect-cards">
                  {affected.length > 0
                    ? `Затронутые карточки: ${affected.join(', ')}`
                    : 'В текущем плане затронутых карточек нет.'}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
