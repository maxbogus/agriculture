import type { DirectionEvaluation } from '@/engine/ranking';

const STATUS_LABEL: Record<DirectionEvaluation['status'], string> = {
  recommend: 'Рекомендовано',
  defer: 'Отложено',
  exclude: 'Отклонено',
};

/** Карточка направления: решение, причина, вклад факторов (прозрачный балл). */
export function DirectionCard({ evaluation }: { evaluation: DirectionEvaluation }) {
  return (
    <article className={`card card--${evaluation.status}`}>
      <header className="card__head">
        <span className="tag">{evaluation.traitId}</span>
        <strong>
          {evaluation.culture} · {evaluation.trait}
        </strong>
        <span className="region">{evaluation.regionCode}</span>
        <span className={`status status--${evaluation.status}`}>
          {STATUS_LABEL[evaluation.status]}
        </span>
      </header>

      <dl className="metrics">
        <div>
          <dt>Эффект</dt>
          <dd>
            {evaluation.effect === null ? '—' : evaluation.effect.toFixed(2)} (
            {evaluation.interpretation})
          </dd>
        </div>
        <div>
          <dt>Уверенность</dt>
          <dd>{evaluation.confidence}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd>
            {evaluation.termMin}–{evaluation.termMax} лет
          </dd>
        </div>
        <div>
          <dt>Геномный анализ</dt>
          <dd>{evaluation.genomicCostMln} млн ₽</dd>
        </div>
        <div>
          <dt>Делянок</dt>
          <dd>
            {evaluation.plotsPerCycle}
            {evaluation.capacity.deficit > 0 ? ` (дефицит ${evaluation.capacity.deficit})` : ''}
          </dd>
        </div>
        <div>
          <dt>Ниша</dt>
          <dd>{evaluation.occupied ? 'занята' : 'свободна'}</dd>
        </div>
      </dl>

      {evaluation.reasons.length > 0 && (
        <p className="reasons">Причина: {evaluation.reasons.join('; ')}</p>
      )}
      {evaluation.notes.map((note, index) => (
        <p className="note" key={index}>
          {note}
        </p>
      ))}

      <details>
        <summary>Вклад факторов (прозрачный балл {evaluation.transparentScore.toFixed(2)})</summary>
        <table className="factors">
          <thead>
            <tr>
              <th>Фактор</th>
              <th>Значение</th>
              <th>Вес</th>
              <th>Вклад</th>
              <th>Примечание</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.factors.map((factor) => (
              <tr key={factor.key}>
                <td>{factor.label}</td>
                <td>{factor.value.toFixed(2)}</td>
                <td>{factor.weight}</td>
                <td>{factor.contribution.toFixed(2)}</td>
                <td>{factor.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </article>
  );
}
