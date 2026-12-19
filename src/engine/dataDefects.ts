/**
 * §10 Известные дефекты данных — модуль обязан показывать их, а не прятать.
 *
 * UX-25: дефекты фильтруются по регионам профиля и связываются с затронутыми
 * карточками направлений (`affected`).
 */
import { effectMismatch } from './core';
import { CATALOG, EFFECTS, GOSREGISTER, MARKET, PHYTOSANITARY, SOWN_YIELD } from './data';
import { getCatalogTrait } from './references';

export type DataDefectKind =
  | 'not-cultivated-conflict'
  | 'phytosanitary-gaps'
  | 'cost-units-not-rubles'
  | 'unknown-markers'
  | 'yield-gaps'
  | 'interpretation-mismatch';

/** Ссылка на карточку направления: признак или культура + (опц.) регион. */
export interface DefectCardRef {
  traitId?: string;
  culture?: string;
  regionCode?: string;
}

/** Минимальный вид карточки для сопоставления с дефектом. */
export interface DefectCardLike {
  traitId: string;
  culture: string;
  regionCode: string;
}

export interface DataDefect {
  kind: DataDefectKind;
  title: string;
  detail: string;
  /** Карточки/направления, которых касается дефект (UX-25). */
  affected: DefectCardRef[];
}

const ALL_REGIONS = ['ЦЧР', 'ЮГ', 'ПВЛ', 'ЗСБ', 'УРЛ'];

function admittedIn(admittedRegions: string, regionCode: string): boolean {
  return admittedRegions
    .split(',')
    .map((part) => part.trim())
    .includes(regionCode);
}

function inRegions(regionFilter: Set<string> | null, regionCode: string): boolean {
  return regionFilter === null || regionFilter.has(regionCode);
}

function notCultivatedConflicts(regionFilter: Set<string> | null): DataDefect[] {
  const seen = new Map<string, { culture: string; regionCode: string }>();
  for (const row of EFFECTS) {
    if (row.cultivated || !inRegions(regionFilter, row.regionCode)) continue;
    seen.set(`${row.culture}|${row.regionCode}`, {
      culture: row.culture,
      regionCode: row.regionCode,
    });
  }
  const defects: DataDefect[] = [];
  for (const { culture, regionCode } of seen.values()) {
    const market = MARKET.find((m) => m.culture === culture && m.regionCode === regionCode);
    const demand =
      market && typeof market.demandIndex === 'number' && market.demandIndex > 0
        ? market.demandIndex
        : null;
    const varieties = GOSREGISTER.filter(
      (g) => g.culture === culture && admittedIn(g.admittedRegions, regionCode),
    ).map((g) => g.variety);
    if (demand === null && varieties.length === 0) continue;
    const parts: string[] = [];
    if (demand !== null) parts.push(`спрос ${demand}`);
    if (varieties.length > 0) parts.push(`госреестр: ${varieties.join(', ')}`);
    defects.push({
      kind: 'not-cultivated-conflict',
      title: `${culture} × ${regionCode}: лист 02 «не возделывается» против ${parts.join('; ')}`,
      detail: 'Различаем «нет агробазы» и «есть рыночный сигнал» (reqs.md §10).',
      affected: [{ culture, regionCode }],
    });
  }
  return defects;
}

function phytosanitaryGaps(regionFilter: Set<string> | null): DataDefect[] {
  const groups = new Map<string, { pest: string; culture: string; regions: Set<string> }>();
  for (const row of PHYTOSANITARY) {
    const key = `${row.pest}|${row.culture}`;
    const entry = groups.get(key) ?? {
      pest: row.pest,
      culture: row.culture,
      regions: new Set<string>(),
    };
    entry.regions.add(row.regionCode);
    groups.set(key, entry);
  }
  const defects: DataDefect[] = [];
  for (const entry of groups.values()) {
    const missing = ALL_REGIONS.filter(
      (code) => inRegions(regionFilter, code) && !entry.regions.has(code),
    );
    if (missing.length === 0) continue;
    defects.push({
      kind: 'phytosanitary-gaps',
      title: `${entry.pest} (${entry.culture}): нет данных по ${missing.join(', ')}`,
      detail: 'Отсутствие сводки не равно отсутствию проблемы — лист 09 неполный.',
      affected: missing.map((regionCode) => ({ culture: entry.culture, regionCode })),
    });
  }
  return defects;
}

function costUnitsDefect(): DataDefect {
  const t002 = getCatalogTrait('T002');
  const t005 = getCatalogTrait('T005');
  return {
    kind: 'cost-units-not-rubles',
    title: '«Стоимость анализа, усл. ед. 1–10» — не рубли',
    detail:
      `T002 = ${t002?.analysisCostUnits ?? '?'} ед. при геномном анализе ${t002?.genomicCostMln ?? '?'} млн; ` +
      `T005 = ${t005?.analysisCostUnits ?? '?'} ед. при ${t005?.genomicCostMln ?? '?'} млн. ` +
      'Шкала условная, в расчёте используются рубли (genomicCostMln).',
    affected: [{ traitId: 'T002' }, { traitId: 'T005' }],
  };
}

function unknownMarkersDefect(): DataDefect {
  const ids = CATALOG.filter((trait) => !trait.markersKnown).map((trait) => trait.traitId);
  return {
    kind: 'unknown-markers',
    title: `Признаки без известных маркеров: ${ids.length} из ${CATALOG.length}`,
    detail: ids.join(', '),
    affected: ids.map((traitId) => ({ traitId })),
  };
}

function yieldGaps(regionFilter: Set<string> | null): DataDefect[] {
  const groups = new Map<string, { culture: string; regionCode: string; years: number[] }>();
  for (const row of SOWN_YIELD) {
    if (!inRegions(regionFilter, row.regionCode)) continue;
    const value: unknown = row.yieldChHa;
    if (typeof value === 'number') continue;
    const key = `${row.culture}|${row.regionCode}`;
    const entry = groups.get(key) ?? {
      culture: row.culture,
      regionCode: row.regionCode,
      years: [],
    };
    entry.years.push(row.year);
    groups.set(key, entry);
  }
  const defects: DataDefect[] = [];
  for (const entry of groups.values()) {
    const years = [...entry.years].sort((a, b) => a - b);
    const first = years[0];
    const last = years[years.length - 1];
    defects.push({
      kind: 'yield-gaps',
      title: `Пропуски урожайности: ${entry.culture} × ${entry.regionCode} (${first}–${last})`,
      detail: `нет yieldChHa за годы: ${years.join(', ')}`,
      affected: [{ culture: entry.culture, regionCode: entry.regionCode }],
    });
  }
  return defects;
}

function interpretationMismatchDefect(regionFilter: Set<string> | null): DataDefect {
  const rows = EFFECTS.filter(effectMismatch).filter((row) => inRegions(regionFilter, row.regionCode));
  return {
    kind: 'interpretation-mismatch',
    title: `Расхождение метки и числа (±0.15): ${rows.length}`,
    detail: `${rows.map((row) => `${row.traitId}×${row.regionCode}`).join(', ')} — показываем обе версии (метку и число).`,
    affected: rows.map((row) => ({ traitId: row.traitId, regionCode: row.regionCode })),
  };
}

/** Собрать все известные дефекты данных (детерминированно; регионы профиля — UX-25). */
export function collectDataDefects(regions?: string[]): DataDefect[] {
  const regionFilter = regions && regions.length > 0 ? new Set(regions) : null;
  return [
    ...notCultivatedConflicts(regionFilter),
    ...phytosanitaryGaps(regionFilter),
    costUnitsDefect(),
    unknownMarkersDefect(),
    ...yieldGaps(regionFilter),
    interpretationMismatchDefect(regionFilter),
  ];
}

/** Затронутые карточки дефекта среди карточек текущего плана (UX-25). */
export function defectAffectedCards(
  defect: DataDefect,
  cards: readonly DefectCardLike[],
): string[] {
  const keys = new Set<string>();
  for (const ref of defect.affected) {
    if (!ref.traitId && !ref.culture) continue;
    for (const card of cards) {
      if (ref.traitId && ref.traitId !== card.traitId) continue;
      if (ref.culture && ref.culture !== card.culture) continue;
      if (ref.regionCode && ref.regionCode !== card.regionCode) continue;
      keys.add(`${card.traitId}×${card.regionCode}`);
    }
  }
  return [...keys];
}
