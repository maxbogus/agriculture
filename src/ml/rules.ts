/**
 * Слой 4 — T0-правила (детерминированные, без сети и весов).
 *
 * Закрывают две «открытые границы» из `reqs.md §4`: перевод намерения агронома
 * в пару каталога и разбор свободного возражения руководителя. T0 — основной
 * предсказатель; transformers.js (client.ts) — эскалация для непокрытых входов.
 */
import { CATALOG } from '@/engine/data';
import { getEffectRow } from '@/engine/references';
import type { EffectRow } from '@/engine/types';

function norm(input: string): string {
  return input.toLowerCase().replace(/ё/g, 'е');
}

function matches(text: string, hints: string[]): string | null {
  for (const hint of hints) {
    if (text.includes(hint)) return hint;
  }
  return null;
}

const CULTURE_HINTS: Array<{ hints: string[]; culture: string }> = [
  { hints: ['пшениц'], culture: 'Пшеница озимая' },
  { hints: ['подсолнеч'], culture: 'Подсолнечник' },
  { hints: ['кукуруз'], culture: 'Кукуруза' },
  { hints: ['соя', 'сои', 'сою', 'соев'], culture: 'Соя' },
  { hints: ['свекл'], culture: 'Сахарная свёкла' },
];

const REGION_HINTS: Array<{ hints: string[]; code: string }> = [
  { hints: ['юг', 'краснодар', 'ставропол'], code: 'ЮГ' },
  { hints: ['поволж'], code: 'ПВЛ' },
  { hints: ['чернозем', 'цчр'], code: 'ЦЧР' },
  { hints: ['сибир', 'зсб'], code: 'ЗСБ' },
  { hints: ['урал', 'урл'], code: 'УРЛ' },
];

/**
 * Намерение → группа признака. Порядок важен: более специфичные группы выше.
 * Hints — валидированные парафразы (эталон qa-golden + reqs.md §5):
 * напр. «повалило ветром»/«полёг» → полегание (T012, trap-01).
 */
const TRAIT_HINTS: Array<{ hints: string[]; traitName?: string; traitId?: string }> = [
  { hints: ['скороспел', 'пораньше', 'ранн', 'убрать до', 'двойной посев', 'успеть', 'созреван'], traitName: 'Скороспелость' },
  { hints: ['нематод'], traitId: 'T023' },
  { hints: ['заразих'], traitId: 'T008' },
  { hints: ['ржавчин'], traitId: 'T004' },
  { hints: ['засухоустойчив', 'засух'], traitName: 'Засухоустойчивость' },
  { hints: ['белок', 'клейковин'], traitName: 'Содержание белка' },
  { hints: ['масличн'], traitId: 'T007' },
  { hints: ['гербицид'], traitId: 'T011' },
  { hints: ['мороз', 'зимостойк'], traitId: 'T003' },
  { hints: ['полегал', 'короткостебельн', 'повалило', 'полег'], traitId: 'T012' },
  { hints: ['церкоспор'], traitId: 'T026' },
  { hints: ['ризоман'], traitId: 'T027' },
  { hints: ['цветушн'], traitId: 'T029' },
];

export interface IntentionMatch {
  traitId: string | null;
  candidates: string[];
  culture: string | null;
  regionCode: string | null;
  effect: number | null;
  interpretation: string | null;
  conflict: boolean;
  matchedBy: string;
}

function traitsByName(traitName: string): string[] {
  const needle = norm(traitName);
  return CATALOG.filter((trait) => norm(trait.trait).includes(needle)).map((trait) => trait.traitId);
}

/** Перевести свободное намерение агронома в пару каталога (с показом конфликта). */
export function matchIntention(rawText: string): IntentionMatch {
  const text = norm(rawText);
  const culture = CULTURE_HINTS.find((item) => matches(text, item.hints))?.culture ?? null;
  const region = REGION_HINTS.find((item) => matches(text, item.hints))?.code ?? null;

  let traitId: string | null = null;
  let candidates: string[] = [];
  const signalParts: string[] = [];

  for (const group of TRAIT_HINTS) {
    const hint = matches(text, group.hints);
    if (!hint) continue;
    signalParts.push(`trait:${hint}`);
    if (group.traitId) {
      traitId = group.traitId;
      candidates = [group.traitId];
      break;
    }
    const name = group.traitName ?? '';
    // Среди признаков нужной культуры ищем по названию.
    const inCulture = culture
      ? CATALOG.filter(
          (trait) => norm(trait.culture) === norm(culture) && norm(trait.trait).includes(norm(name)),
        ).map((trait) => trait.traitId)
      : [];
    const all = traitsByName(name);
    candidates = inCulture.length > 0 ? inCulture : all;
    if (candidates.length === 1) {
      traitId = candidates[0] ?? null;
    }
    break;
  }

  let effect: number | null = null;
  let interpretation: string | null = null;
  let row: EffectRow | undefined;
  if (traitId && region) {
    row = getEffectRow(traitId, region);
    effect = row?.effect ?? null;
    interpretation = row?.interpretation ?? null;
  }
  const conflict = interpretation === 'потеря потенциала';

  return {
    traitId,
    candidates,
    culture,
    regionCode: region,
    effect,
    interpretation,
    conflict,
    matchedBy: signalParts.join('|') || '—',
  };
}

export type ObjectionType =
  | 'переопределение цели'
  | 'локальный факт вне данных'
  | 'оспаривание данных'
  | 'ресурсное ограничение'
  | 'не классифицировано';

export interface ObjectionClassification {
  type: ObjectionType;
  override: string | null;
  matchedBy: string | null;
}

const OBJECTION_RULES: Array<{ type: ObjectionType; hints: string[]; override: string }> = [
  {
    type: 'ресурсное ограничение',
    hints: ['освобод', 'высвобод', 'делян', 'бюджет', 'добавим', 'камеро'],
    override: 'пересчёт фильтров (свободные мощности)',
  },
  {
    type: 'локальный факт вне данных',
    hints: ['на моем поле', 'на конкретном поле', 'не спорю с региональн', 'у меня на'],
    override: 'флаг переопределения с автором и датой',
  },
  {
    type: 'оспаривание данных',
    hints: ['индекс', 'занижен', 'завышен', 'неверн', 'оспор', 'статистик'],
    override: 'запрос на проверку, позиция помечается спорной',
  },
  {
    type: 'переопределение цели',
    hints: ['под двойной посев', 'критерий', 'цель', 'переопредел'],
    override: 'критерий пользы; исходный эффект остаётся видимым',
  },
];

/** Классифицировать свободное возражение руководителя (reqs.md §7). */
export function classifyObjection(rawText: string): ObjectionClassification {
  const text = norm(rawText);
  for (const rule of OBJECTION_RULES) {
    const hint = matches(text, rule.hints);
    if (hint) {
      return { type: rule.type, override: rule.override, matchedBy: hint };
    }
  }
  return { type: 'не классифицировано', override: null, matchedBy: null };
}
