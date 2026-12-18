import { useState } from 'react';
import type { DecisionRecord } from '@/engine/journal';
import { AssistantChat } from './AssistantChat';

interface JournalPanelProps {
  decisions: DecisionRecord[];
  activeDecision: DecisionRecord | null;
  onAddObjection: (text: string) => void;
  onSelect: (id: string) => void;
  onExport: () => void;
  onExportMarkdown: () => void;
}

/** Журнал решений: авто-версии со снапшотом, возражения, экспорт, толкование. */
export function JournalPanel({
  decisions,
  activeDecision,
  onAddObjection,
  onSelect,
  onExport,
  onExportMarkdown,
}: JournalPanelProps) {
  const [objection, setObjection] = useState('');

  return (
    <section className="panel">
      <h3>Журнал решений (слой 5)</h3>
      <p className="muted">
        Журнал заполняется автоматически: каждое изменение сценария сохраняется версией со
        снапшотом данных. Кнопка не нужна — расчёт не меняется, фиксируется основание.
      </p>
      <div className="row">
        <button type="button" onClick={onExport} disabled={!activeDecision}>
          Экспорт JSON
        </button>
        <button type="button" onClick={onExportMarkdown} disabled={!activeDecision}>
          Экспорт Markdown
        </button>
      </div>

      {decisions.length > 0 && (
        <ul className="decisions">
          {decisions.map((decision) => (
            <li key={decision.id}>
              <button
                type="button"
                className={decision.id === activeDecision?.id ? 'active' : ''}
                onClick={() => onSelect(decision.id)}
              >
                {decision.createdAt} · {decision.profileName} · {decision.positions.length} позиций
              </button>
            </li>
          ))}
        </ul>
      )}

      {activeDecision && (
        <div className="decision">
          <p>
            Снапшот: <code>{activeDecision.snapshot}</code>
          </p>
          <table className="positions">
            <thead>
              <tr>
                <th>Направление</th>
                <th>Статус</th>
                <th>Эффект</th>
                <th>Причина</th>
                <th>Условие возврата</th>
              </tr>
            </thead>
            <tbody>
              {activeDecision.positions.map((position, index) => (
                <tr key={`${position.traitId}:${position.regionCode}:${index}`}>
                  <td>
                    {position.traitId} × {position.regionCode}
                  </td>
                  <td>{position.status}</td>
                  <td>{position.effect === null ? '—' : position.effect.toFixed(2)}</td>
                  <td>{position.reason}</td>
                  <td>{position.returnCondition ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {activeDecision.objections.length > 0 && (
            <ul className="objections">
              {activeDecision.objections.map((item) => (
                <li key={item.id}>
                  <strong>{item.type}</strong>: «{item.text}» → {item.override ?? '—'}
                </li>
              ))}
            </ul>
          )}

          <form
            className="row"
            onSubmit={(event) => {
              event.preventDefault();
              onAddObjection(objection);
              setObjection('');
            }}
          >
            <input
              value={objection}
              onChange={(event) => setObjection(event.target.value)}
              placeholder="Возражение руководителя (например: нематода есть на моём поле)"
            />
            <button type="submit" disabled={objection.trim().length === 0}>
              Добавить возражение
            </button>
          </form>
        </div>
      )}

      {!activeDecision && decisions.length === 0 && (
        <p className="muted">Решений пока нет — они появятся автоматически при расчёте сценария.</p>
      )}

      <AssistantChat
        title="Толкование решения"
        intro="Спросите «объясни решение» или «почему T006 отклонён?»."
        context={{ decision: activeDecision }}
      />
    </section>
  );
}
