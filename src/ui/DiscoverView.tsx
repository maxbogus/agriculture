import type { PlanResult, UserDecision } from '@/engine/plan';
import { candidateKey } from '@/engine/plan';
import type { DiscoverResult } from '@/engine/scenarios';
import { commitmentLabel, deriveFinal } from '@/engine/scenarios';
import { LegendsPanel } from './LegendsPanel';
import { PlanSummaryBar } from './PlanSummaryBar';
import { TraceCard } from './TraceCard';

/** Сценарий «не знаю, какие признаки»: карточка-трейс на направление каталога. */
export function DiscoverView({
  result,
  plan,
  onDecide,
  showMoney = true,
}: {
  result: DiscoverResult;
  plan: PlanResult;
  onDecide: (key: string, decision: UserDecision) => void;
  showMoney?: boolean;
}) {
  const ordered = [...result.candidates].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'recommend' ? -1 : 1;
    return b.transparentScore - a.transparentScore;
  });
  const byKey = new Map(plan.decisions.map((d) => [d.key, d]));

  return (
    <section className="view">
      <h2 tabIndex={-1}>Сценарий «не знаю, какие признаки» — подбор по каталогу</h2>
      <PlanSummaryBar summary={plan.summary} showMoney={showMoney} />
      <p className="regions">Регионы профиля: {result.regions.join(', ')}</p>
      {result.committed.length > 0 && (
        <p className="muted">
          Уже занято портфелем (не предлагается как новое):{' '}
          {result.committed
            .map((item) => `${item.traitId}×${item.regionCode} — ${commitmentLabel(item)}`)
            .join('; ')}
        </p>
      )}
      <LegendsPanel />

      {result.recommended.length === 0 && (
        <p className="capacity capacity--bad">
          Нет направлений, проходящих по свободным мощностям. Ниже — отложенные с точным
          дефицитом и условием возврата.
        </p>
      )}

      <div className="group">
        <h3>Карточки направлений ({ordered.length})</h3>
        {ordered.map((item) => {
          const key = candidateKey(item);
          const planDecision = byKey.get(key);
          return (
            <TraceCard
              key={key}
              requested={{
                culture: item.culture,
                trait: item.trait,
                regionCode: item.regionCode,
                plotsPerCycle: item.plotsPerCycle,
              }}
              evaluation={item}
              alternatives={[]}
              final={deriveFinal(item, [])}
              planDecision={planDecision}
              onDecide={planDecision ? (decision) => onDecide(key, decision) : undefined}
              showMoney={showMoney}
            />
          );
        })}
      </div>
    </section>
  );
}

