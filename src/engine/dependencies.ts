/**
 * §5 Прозрачные зависимости — две корреляции, проверяемые клиентом вручную:
 * эффект скороспелости ↔ длина сезона, эффект засухоустойчивости ↔ индекс засухи.
 */
import { CATALOG, EFFECTS } from './data';
import { getRegion } from './references';

export interface CorrelationPoint {
  regionCode: string;
  x: number;
  effect: number;
}

export interface CorrelationResult {
  key: string;
  label: string;
  traitIds: string[];
  pairs: number;
  correlation: number;
  detail: string;
  /** Подпись оси X (шкала из листа 05). */
  xLabel: string;
  /** Ссылка на листы-источники (UX-25: «ссылка на лист»). */
  sheetRef: string;
  /** Точки для мини-scatter: пара «x региона ↔ эффект». */
  points: CorrelationPoint[];
}

function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i] ?? 0;
    sumY += ys[i] ?? 0;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    const a = (xs[i] ?? 0) - meanX;
    const b = (ys[i] ?? 0) - meanY;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? 0 : num / den;
}

interface Pair {
  effect: number;
  x: number;
  regionCode: string;
}

function correlationBy(
  traitMatcher: (trait: string) => boolean,
  xOf: (regionCode: string) => number | undefined,
  regionFilter: Set<string> | null,
): { traitIds: string[]; pairs: Pair[]; correlation: number } {
  const matched = CATALOG.filter((trait) => traitMatcher(trait.trait));
  const ids = new Set(matched.map((trait) => trait.traitId));
  const pairs: Pair[] = [];
  for (const row of EFFECTS) {
    if (!ids.has(row.traitId) || !row.cultivated || row.effect === null) continue;
    if (regionFilter && !regionFilter.has(row.regionCode)) continue;
    const x = xOf(row.regionCode);
    if (x === undefined) continue;
    pairs.push({ effect: row.effect, x, regionCode: row.regionCode });
  }
  return {
    traitIds: matched.map((trait) => trait.traitId).sort(),
    pairs,
    correlation: pearson(
      pairs.map((p) => p.effect),
      pairs.map((p) => p.x),
    ),
  };
}

function extremes(pairs: Pair[]): { min: Pair; max: Pair } | null {
  if (pairs.length === 0) return null;
  let min = pairs[0] as Pair;
  let max = pairs[0] as Pair;
  for (const pair of pairs) {
    if (pair.x < min.x) min = pair;
    if (pair.x > max.x) max = pair;
  }
  return { min, max };
}

const SHEET_REF = 'лист 02 «Эффект признак×регион» × лист 05 «Климат»';

/**
 * Прозрачные зависимости. Передайте `regions`, чтобы примеры и точки брались
 * из регионов профиля (UX-25), а не со всего справочника.
 */
export function transparentDependencies(regions?: string[]): CorrelationResult[] {
  const regionFilter = regions && regions.length > 0 ? new Set(regions) : null;
  const maturity = correlationBy(
    (trait) => /скороспел/i.test(trait) || /фао/i.test(trait),
    (regionCode) => getRegion(regionCode)?.seasonLengthDays,
    regionFilter,
  );
  const maturityExtremes = extremes(maturity.pairs);

  const drought = correlationBy(
    (trait) => /засух/i.test(trait),
    (regionCode) => getRegion(regionCode)?.droughtIndex,
    regionFilter,
  );
  const droughtExtremes = extremes(drought.pairs);

  return [
    {
      key: 'maturity-season',
      label: 'Эффект скороспелости ↔ длина сезона',
      traitIds: maturity.traitIds,
      pairs: maturity.pairs.length,
      correlation: Math.round(maturity.correlation * 1000) / 1000,
      detail: maturityExtremes
        ? `Сезон короче → эффект выше: ${maturityExtremes.min.regionCode} (${maturityExtremes.min.x} дн) → ${maturityExtremes.min.effect}; ${maturityExtremes.max.regionCode} (${maturityExtremes.max.x} дн) → ${maturityExtremes.max.effect}.`
        : 'нет пар',
      xLabel: 'Длина сезона, дн',
      sheetRef: SHEET_REF,
      points: maturity.pairs.map((pair) => ({
        regionCode: pair.regionCode,
        x: pair.x,
        effect: pair.effect,
      })),
    },
    {
      key: 'drought-index',
      label: 'Эффект засухоустойчивости ↔ индекс засухи',
      traitIds: drought.traitIds,
      pairs: drought.pairs.length,
      correlation: Math.round(drought.correlation * 1000) / 1000,
      detail: droughtExtremes
        ? `Расчёт: ${droughtExtremes.min.regionCode} (индекс ${droughtExtremes.min.x}) → ${droughtExtremes.min.effect}; ${droughtExtremes.max.regionCode} (индекс ${droughtExtremes.max.x}) → ${droughtExtremes.max.effect}.`
        : 'нет пар',
      xLabel: 'Индекс засухи',
      sheetRef: SHEET_REF,
      points: drought.pairs.map((pair) => ({
        regionCode: pair.regionCode,
        x: pair.x,
        effect: pair.effect,
      })),
    },
  ];
}
