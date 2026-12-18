import type { DiscoverResult } from '@/engine/scenarios';
import { deriveFinal } from '@/engine/scenarios';
import { TraceCard } from './TraceCard';

/** Сценарий «не знаю, какие признаки»: карточка-трейс на направление каталога. */
export function DiscoverView({ result }: { result: DiscoverResult }) {
  const ordered = [...result.candidates].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'recommend' ? -1 : 1;
    return b.transparentScore - a.transparentScore;
  });

  return (
    <section className="view">
      <h2>Сценарий «не знаю, какие признаки» — подбор по каталогу</h2>
      <p className="regions">Регионы профиля: {result.regions.join(', ')}</p>

      {result.recommended.length === 0 && (
        <p className="capacity capacity--bad">
          Нет направлений, проходящих по свободным мощностям. Ниже — отложенные с точным
          дефицитом и условием возврата.
        </p>
      )}

      <div className="group">
        <h3>Карточки направлений ({ordered.length})</h3>
        {ordered.map((item) => (
          <TraceCard
            key={`${item.traitId}:${item.regionCode}`}
            requested={{
              culture: item.culture,
              trait: item.trait,
              regionCode: item.regionCode,
              plotsPerCycle: item.plotsPerCycle,
            }}
            evaluation={item}
            alternatives={[]}
            final={deriveFinal(item, [])}
          />
        ))}
      </div>
    </section>
  );
}
