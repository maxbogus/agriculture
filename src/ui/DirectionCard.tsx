import { yearsRangeLabel } from '@/engine/format';
import { confidenceLabel, effectScaleLabel, scoreBreakdownLabel, SCORE_FORMULA } from '@/engine/legends';
import type { DirectionEvaluation } from '@/engine/ranking';
import { decisionReason } from '@/engine/reason';
import type { ReasonAlternative } from '@/engine/reason';

const STATUS_LABEL: Record<DirectionEvaluation['status'], string> = {
  recommend: 'Рекомендовано',
  defer: 'Не имеет смысла',
  exclude: 'Отклонено',
};

/** Карточка направления: решение, причина, вклад факторов (итоговый балл). */
export function DirectionCard({
  evaluation,
  alternative,
  showMoney = true,
}: {
  evaluation: DirectionEvaluation;
  alternative?: ReasonAlternative | undefined;
  showMoney?: boolean;
}) {
  const headingId = `direction-${evaluation.traitId}-${evaluation.regionCode}`;
  return (
    <section className={`card card--${evaluation.status}`} aria-labelledby={headingId}>
      <header className="card__head">
        <span className="tag">{evaluation.traitId}</span>
        <strong id={headingId}>
          {evaluation.culture} · {evaluation.trait}
        </strong>
        <span className="region">{evaluation.regionCode}</span>
        <span className={`status status--${evaluation.status}`}>
          {STATUS_LABEL[evaluation.status]}
        </span>
        {evaluation.termRisk && (
          <span className="status status--warn">
            риск: до {evaluation.termMax} при горизонте {evaluation.horizonYears}
          </span>
        )}
        {!evaluation.markersKnown && (
          <span className="status status--warn">маркеры неизвестны</span>
        )}
        {evaluation.confidenceFlag && (
          <span className="status status--warn">низкая уверенность</span>
        )}
      </header>

      <p className={`why why--${evaluation.status}`}>
        <strong>Почему такое решение.</strong> {decisionReason(evaluation, alternative, showMoney)}
      </p>

      <dl className="metrics">
        <div>
          <dt>Индекс эффекта</dt>
          <dd>
            {evaluation.effect === null
              ? evaluation.interpretation
              : `${effectScaleLabel(evaluation.effect)} — ${evaluation.interpretation}`}
          </dd>
        </div>
        <div>
          <dt>Уверенность</dt>
          <dd>{confidenceLabel(evaluation.confidence)}</dd>
        </div>
        <div>
          <dt>Срок</dt>
          <dd>{yearsRangeLabel(evaluation.termMin, evaluation.termMax)}</dd>
        </div>
        <div>
          <dt>Геномный анализ</dt>
          <dd>{showMoney ? `${evaluation.genomicCostMln} млн ₽` : 'скрыто'}</dd>
        </div>
        <div>
          <dt>Делянок</dt>
          <dd>
            {evaluation.inWork
              ? `занято: ${evaluation.plotsPerCycle}`
              : `${evaluation.plotsPerCycle}${
                  evaluation.capacity.deficit > 0 ? ` (дефицит ${evaluation.capacity.deficit})` : ''
                }`}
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
        <summary>Вклад факторов (Итоговый балл {evaluation.transparentScore.toFixed(2)})</summary>
        <p className="muted">
          {scoreBreakdownLabel(evaluation.factors)} · формула: {SCORE_FORMULA}
        </p>
        <table className="factors">
          <caption>Вклад факторов для {evaluation.traitId}</caption>
          <thead>
            <tr>
              <th scope="col">Фактор</th>
              <th scope="col">Значение</th>
              <th scope="col">Вес</th>
              <th scope="col">Вклад</th>
              <th scope="col">Примечание</th>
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
    </section>
  );
}
