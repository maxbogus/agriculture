import { useEffect, useMemo, useState } from 'react';
import type { PlanResult, UserDecision } from '@/engine/plan';
import { candidateKey } from '@/engine/plan';
import type { DiscoverResult } from '@/engine/scenarios';
import { commitmentLabel, deriveFinal } from '@/engine/scenarios';
import { LegendsPanel } from './LegendsPanel';
import { PlanSummaryBar } from './PlanSummaryBar';
import { TraceCard } from './TraceCard';
import {
  ALL,
  DISCOVER_PAGE_SIZE,
  defaultDiscoverFilters,
  filterDirections,
  pageCount,
  paginate,
  sortDirections,
} from './discoverFilters';
import type { DiscoverFilters } from './discoverFilters';

const STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: ALL, label: 'Все статусы' },
  { value: 'recommend', label: 'Рекомендовано' },
  { value: 'defer', label: 'Не имеет смысла' },
  { value: 'exclude', label: 'Отклонено' },
];

/** Сценарий «не знаю, какие признаки»: карточка-трейс на направление каталога. */
export function DiscoverView({
  result,
  plan,
  onDecide,
  planMs,
  showMoney = true,
}: {
  result: DiscoverResult;
  plan: PlanResult;
  onDecide?: ((key: string, decision: UserDecision) => void) | undefined;
  planMs?: number | undefined;
  showMoney?: boolean;
}) {
  const hasCapacityDeficit = result.deferred.length > 0;
  const minRequiredPlots = hasCapacityDeficit
    ? Math.min(...result.deferred.map((item) => item.plotsPerCycle))
    : 0;
  const [filters, setFilters] = useState<DiscoverFilters>(() =>
    defaultDiscoverFilters(hasCapacityDeficit),
  );
  const [page, setPage] = useState(0);

  // RS-1: при смене профиля/дефицита возвращаем дефолтный фильтр (только выполнимые).
  useEffect(() => {
    setFilters(defaultDiscoverFilters(hasCapacityDeficit));
    setPage(0);
  }, [hasCapacityDeficit, result.profile.name]);

  const ordered = useMemo(() => sortDirections(result.candidates), [result.candidates]);
  const regions = useMemo(
    () => [...new Set(result.candidates.map((item) => item.regionCode))].sort(),
    [result.candidates],
  );
  const cultures = useMemo(
    () => [...new Set(result.candidates.map((item) => item.culture))].sort(),
    [result.candidates],
  );
  const traits = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of result.candidates) map.set(item.traitId, `${item.traitId} — ${item.trait}`);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [result.candidates]);

  const filtered = useMemo(() => filterDirections(ordered, filters), [ordered, filters]);
  const maxPage = pageCount(filtered.length) - 1;
  const safePage = Math.min(page, maxPage);
  const visible = paginate(filtered, safePage);
  const rangeStart = filtered.length === 0 ? 0 : safePage * DISCOVER_PAGE_SIZE + 1;
  const rangeEnd = Math.min(filtered.length, (safePage + 1) * DISCOVER_PAGE_SIZE);

  const update = (patch: Partial<DiscoverFilters>): void => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(0);
  };

  const byKey = new Map(plan.decisions.map((d) => [d.key, d]));

  return (
    <section className="view">
      <h2 tabIndex={-1}>Сценарий «не знаю, какие признаки» — подбор по каталогу</h2>
      <PlanSummaryBar summary={plan.summary} showMoney={showMoney} planMs={planMs} />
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
          {hasCapacityDeficit
            ? `Нет выполнимых направлений: минимальная потребность — ${minRequiredPlots} делянок при ${result.profile.freePlots} свободных. Невыполнимые помечены «не имеет смысла» и скрыты из списка по умолчанию.`
            : 'Нет направлений, проходящих по свободным мощностям.'}
        </p>
      )}

      <div className="filters" role="group" aria-label="Фильтры подбора">
        <label>
          Регион
          <select
            value={filters.regionCode}
            onChange={(event) => update({ regionCode: event.target.value })}
          >
            <option value={ALL}>Все регионы</option>
            {regions.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </label>
        <label>
          Культура
          <select
            value={filters.culture}
            onChange={(event) => update({ culture: event.target.value })}
          >
            <option value={ALL}>Все культуры</option>
            {cultures.map((culture) => (
              <option key={culture} value={culture}>
                {culture}
              </option>
            ))}
          </select>
        </label>
        <label>
          Признак
          <select
            value={filters.traitId}
            onChange={(event) => update({ traitId: event.target.value })}
          >
            <option value={ALL}>Все признаки</option>
            {traits.map(([traitId, label]) => (
              <option key={traitId} value={traitId}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Статус
          <select
            value={filters.status}
            onChange={(event) => update({ status: event.target.value })}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="filters__check">
          <input
            type="checkbox"
            checked={filters.fitsCapacity}
            onChange={(event) => update({ fitsCapacity: event.target.checked })}
          />
          влезает в мощности
        </label>
        <label className="filters__check">
          <input
            type="checkbox"
            checked={filters.fitsBudget}
            onChange={(event) => update({ fitsBudget: event.target.checked })}
          />
          влезает в бюджет
        </label>
        <label className="filters__check">
          <input
            type="checkbox"
            checked={filters.nicheFree}
            onChange={(event) => update({ nicheFree: event.target.checked })}
          />
          ниша свободна
        </label>
      </div>

      <div className="group">
        <h3>
          Карточки направлений ({filtered.length} из {ordered.length})
        </h3>
        {visible.length === 0 && (
          <p className="muted">Под фильтры ничего не попало — ослабьте условия.</p>
        )}
        {visible.map((item) => {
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
              onDecide={
                planDecision && onDecide ? (decision) => onDecide(key, decision) : undefined
              }
              showMoney={showMoney}
            />
          );
        })}
        <div className="pager">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage(Math.max(0, safePage - 1))}
          >
            Назад
          </button>
          <span>
            Показано {rangeStart}–{rangeEnd} из {filtered.length} · страница {safePage + 1} из{' '}
            {maxPage + 1}
          </span>
          <button
            type="button"
            disabled={safePage >= maxPage}
            onClick={() => setPage(safePage + 1)}
          >
            Вперёд
          </button>
        </div>
      </div>
    </section>
  );
}
