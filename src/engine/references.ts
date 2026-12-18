/** Слой 0 — справочники: индексы, джойн по `trait_id`, словарь названий. */
import { CATALOG, EFFECTS, GOSREGISTER, REGIONS } from './data';
import type {
  CatalogTrait,
  ClientProfile,
  EffectRow,
  GosregisterRow,
  RegionClimate,
} from './types';

/** Нормализация строк для сравнения (регистр, ё, пунктуация, пробелы). */
export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Алиас региона (название/код из листов) → канонический код. */
const REGION_ALIASES: Record<string, string> = {
  цчр: 'ЦЧР',
  'центральное черноземье': 'ЦЧР',
  юг: 'ЮГ',
  'юг краснодар ставрополь': 'ЮГ',
  пвл: 'ПВЛ',
  поволжье: 'ПВЛ',
  зсб: 'ЗСБ',
  'западная сибирь': 'ЗСБ',
  урл: 'УРЛ',
  урал: 'УРЛ',
};

export function resolveRegionCode(input: string): string | null {
  return REGION_ALIASES[normalize(input)] ?? null;
}

const CATALOG_BY_ID = new Map<string, CatalogTrait>(CATALOG.map((t) => [t.traitId, t]));
const REGION_BY_CODE = new Map<string, RegionClimate>(REGIONS.map((r) => [r.regionCode, r]));

export const CATALOG_BY_ID_MAP = CATALOG_BY_ID;

export function getCatalogTrait(traitId: string): CatalogTrait | undefined {
  return CATALOG_BY_ID.get(traitId);
}

export function getRegion(regionCode: string): RegionClimate | undefined {
  return REGION_BY_CODE.get(regionCode);
}

/** Ключ эффекта `trait_id:region_code`. */
export function effectKey(traitId: string, regionCode: string): string {
  return `${traitId}:${regionCode}`;
}

const EFFECTS_BY_KEY = new Map<string, EffectRow>(
  EFFECTS.map((e) => [effectKey(e.traitId, e.regionCode), e]),
);

export function getEffectRow(traitId: string, regionCode: string): EffectRow | undefined {
  return EFFECTS_BY_KEY.get(effectKey(traitId, regionCode));
}

/** Синонимы названий признаков из `reqs.md §5` (названия в файлах расходятся). */
const TRAIT_SYNONYMS: Array<{ culture: string; names: string[]; traitId: string }> = [
  { culture: 'Пшеница озимая', names: ['Морозостойкость', 'Зимостойкость'], traitId: 'T003' },
  {
    culture: 'Пшеница озимая',
    names: ['Содержание белка', 'Содержание белка/клейковины'],
    traitId: 'T005',
  },
  {
    culture: 'Соя',
    names: ['Устойчивость к нематоде', 'Устойчивость к соевой цистообразующей нематоде'],
    traitId: 'T023',
  },
];

const NAME_INDEX = (() => {
  const map = new Map<string, string>();
  for (const t of CATALOG) {
    map.set(`${normalize(t.culture)}|${normalize(t.trait)}`, t.traitId);
  }
  for (const synonym of TRAIT_SYNONYMS) {
    for (const name of synonym.names) {
      map.set(`${normalize(synonym.culture)}|${normalize(name)}`, synonym.traitId);
    }
  }
  return map;
})();

/** Найти `trait_id` по культуре и названию признака (детерминированно). */
export function resolveTraitId(culture: string, traitName: string): string | null {
  const direct = NAME_INDEX.get(`${normalize(culture)}|${normalize(traitName)}`);
  if (direct) return direct;
  const target = normalize(traitName);
  const candidates = CATALOG.filter((t) => normalize(t.culture) === normalize(culture)).filter(
    (t) => {
      const name = normalize(t.trait);
      return name === target || name.includes(target) || target.includes(name);
    },
  );
  if (candidates.length === 1) {
    const only = candidates[0];
    return only ? only.traitId : null;
  }
  return null;
}

/** Ключевые регионы сбыта профиля → коды (по справочнику). */
export function resolveProfileRegions(profile: ClientProfile): string[] {
  return profile.keyRegionsRaw
    .split(',')
    .map((part) => resolveRegionCode(part))
    .filter((code): code is string => code !== null);
}

/** Сорта/гибриды госреестра, уже занимающие нишу (культура × признак × регион). */
export function findCompetition(traitId: string, regionCode: string): GosregisterRow[] {
  return GOSREGISTER.filter((row) => {
    if (resolveTraitId(row.culture, row.keyTrait) !== traitId) return false;
    const regions = row.admittedRegions.split(',').map((part) => resolveRegionCode(part));
    return regions.includes(regionCode);
  });
}
