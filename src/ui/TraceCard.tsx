import type { DirectionEvaluation } from '@/engine/ranking';
import type { AlternativeRegion, FinalOutcome } from '@/engine/scenarios';
import { finalLabel } from '@/engine/scenarios';
import { DirectionCard } from './DirectionCard';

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
}

/** Карточка-трейс: что запросили → что рекомендовано → с чем идём в итоговый заказ. */
export function TraceCard({
  orderId,
  orderStatus,
  requested,
  evaluation,
  alternatives,
  final,
}: TraceCardProps) {
  const alternative = alternatives[0];
  return (
    <article className="trace">
      <header className="trace__head">
        {orderId && <span className="tag">{orderId}</span>}
        <strong>
          {requested.culture} · {requested.trait} · {requested.regionCode}
        </strong>
        {orderStatus && <span className="region">{orderStatus}</span>}
      </header>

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
          <DirectionCard evaluation={evaluation} />
        ) : (
          <p className="muted">Направление не распознано в каталоге.</p>
        )}
      </div>

      <div className="trace__stage">
        <h4>3. Итог в заказ</h4>
        <p className="trace__final">{finalLabel(final)}</p>
        {alternative && (
          <p className="note">
            Переадресация: {alternative.regionCode} ({alternative.effect.toFixed(2)}).
          </p>
        )}
      </div>
    </article>
  );
}
