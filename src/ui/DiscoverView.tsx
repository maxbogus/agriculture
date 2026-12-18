import type { DiscoverResult } from '@/engine/scenarios';
import { DirectionCard } from './DirectionCard';

export function DiscoverView({ result }: { result: DiscoverResult }) {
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

      {result.recommended.length > 0 && (
        <div className="group">
          <h3>Рекомендовано ({result.recommended.length})</h3>
          {result.recommended.map((item) => (
            <DirectionCard key={`${item.traitId}:${item.regionCode}`} evaluation={item} />
          ))}
        </div>
      )}
      {result.deferred.length > 0 && (
        <div className="group">
          <h3>Отложено — дефицит мощностей ({result.deferred.length})</h3>
          {result.deferred.map((item) => (
            <DirectionCard key={`${item.traitId}:${item.regionCode}`} evaluation={item} />
          ))}
        </div>
      )}
    </section>
  );
}
