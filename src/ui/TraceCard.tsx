import type { PlanDecision, UserDecision } from '@/engine/plan';
import { planVerdictLabel } from '@/engine/plan';
import type { DirectionEvaluation } from '@/engine/ranking';
import type { AlternativeRegion, FinalOutcome } from '@/engine/scenarios';
import { finalLabel, orderStatusLabel, recommendationLabel } from '@/engine/scenarios';
import { redirectLabel } from '@/engine/reason';
import { DirectionCard } from './DirectionCard';

const LEVER_LABEL: Record<UserDecision, string> = {
  include: 'Включить',
  exclude: 'Исключить',
  override: 'Переопределить',
};

export interface TraceCardProps {
  orderId?: string;
  orderStatus?: string;
  requested: {
    culture: string;
    trait: string;
    regionCode: string;
    plotsPerCycle: number;
  };
  evaluation: DirectionEvaluation | null;
  alternatives: AlternativeRegion[];
  final: FinalOutcome;
  /** Вердикт аллокации (UX-2). Если задан — «Решение» и рычаг берутся из него. */
  planDecision?: PlanDecision | undefined;
  onDecide?: ((decision: UserDecision) => void) | undefined;
  showMoney?: boolean;
}

/** Карточка-трейс: что запросили → что рекомендовано → с чем идём в итоговый заказ. */
export function TraceCard({
  orderId,
  orderStatus,
  requested,
  evaluation,
  alternatives,
  final,
  planDecision,
  onDecide,
  showMoney = true,
}: TraceCardProps) {
  const availableAlternative = alternatives.find((item) => item.available);
  const alternative = availableAlternative ?? alternatives[0];
  const decisionText = planDecision
    ? planVerdictLabel(planDecision)
    : final.kind === 'redirected'
      ? 'переадресовано'
      : finalLabel(final);
  const redirectText = evaluation && alternative ? redirectLabel(evaluation, alternative) : null;
  const activeDecision = planDecision?.userDecision;
  return (
    <article className="trace">
      <header className="trace__head">
        {orderId && <span className="tag">{orderId}</span>}
        <strong>
          {requested.culture} · {requested.trait} · {requested.regionCode}
        </strong>
      </header>

      <dl className="trace__decision">
        <div>
          <dt>Статус заявки</dt>
          <dd>{orderStatusLabel(orderStatus)}</dd>
        </div>
        <div>
          <dt>Рекомендация</dt>
          <dd>{recommendationLabel(evaluation)}</dd>
        </div>
        <div>
          <dt>Решение</dt>
          <dd>{decisionText}</dd>
        </div>
      </dl>

      <div className="trace__stage">
        <h4>1. Запрошено</h4>
        <p className="muted">
          {requested.plotsPerCycle} делянок на цикл
          {orderId ? ' · заказ из портфеля' : ' · найдено по каталогу'}
        </p>
      </div>

      <div className="trace__stage">
        <h4>2. Рекомендация</h4>
        {evaluation ? (
          <DirectionCard
            evaluation={evaluation}
            alternative={availableAlternative}
            showMoney={showMoney}
          />
        ) : (
          <p className="muted">Направление не распознано в каталоге.</p>
        )}
      </div>

      <div className="trace__stage">
        <h4>3. Решение</h4>
        {planDecision && onDecide && (
          <div className="lever" role="group" aria-label="Рычаг решения">
            {(['include', 'exclude', 'override'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                className={`lever__btn${activeDecision === choice ? ' lever__btn--active' : ''}`}
                aria-pressed={activeDecision === choice}
                onClick={() => onDecide(choice)}
              >
                {LEVER_LABEL[choice]}
              </button>
            ))}
          </div>
        )}
        {planDecision && !onDecide && (
          <p className="muted">Решение принимает руководитель (роль ЛПР).</p>
        )}
        {redirectText && alternative && (
          <p className={alternative.available ? 'note' : 'reasons'}>{redirectText}</p>
        )}
      </div>
    </article>
  );
}
