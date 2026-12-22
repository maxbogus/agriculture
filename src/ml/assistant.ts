/**
 * Эмуляция чат-ассистента (детерминированная, без сети и LLM).
 *
 * «Чат как аналогия формы»: ведёт диалог, чтобы собрать намерение агронома
 * (культура → признак → регион) и перевести его в пару каталога; а также
 * толкует сохранённое решение. Все числа берутся из ядра/T0-правил — бот
 * их не придумывает.
 */
import { getCatalogTrait } from '@/engine/references';
import type { DecisionRecord, PositionRecord } from '@/engine/journal';
import { ABSTAIN_LABEL, HYPOTHESIS_TEMPLATE, MIN_MODEL_SCORE } from './model';
import type { ZeroShotPipeline } from './model';
import { matchIntention } from './rules';
import type { IntentionMatch } from './rules';

export type MessageIntent = 'intent' | 'explain' | 'help' | 'fallback';

export interface AssistantReply {
  intent: MessageIntent;
  text: string;
  suggestions: string[];
  match?: IntentionMatch;
}

export interface AssistantContext {
  decision?: DecisionRecord | null;
  regions?: string[];
}

const DEFAULT_REGIONS = ['ЮГ', 'ПВЛ', 'ЦЧР', 'ЗСБ', 'УРЛ'];
const CULTURES = ['Пшеница озимая', 'Подсолнечник', 'Кукуруза', 'Соя', 'Сахарная свёкла'];

const EXPLAIN_HINTS = ['почему', 'объясн', 'толк', 'что значит', 'разбер', 'расшифр'];
const HELP_HINTS = ['помощь', 'help', 'что умеешь', 'как заполн', 'подскаж', 'с чего начать'];

function norm(text: string): string {
  return text.toLowerCase().replace(/ё/g, 'е');
}

/** Классифицировать сообщение пользователя (эвристики, без сети). */
export function classifyMessage(text: string): MessageIntent {
  const t = norm(text);
  if (EXPLAIN_HINTS.some((hint) => t.includes(hint))) return 'explain';
  if (HELP_HINTS.some((hint) => t.includes(hint))) return 'help';
  const match = matchIntention(text);
  if (match.traitId || match.candidates.length > 0 || match.culture || match.regionCode) {
    return 'intent';
  }
  return 'fallback';
}

/**
 * Закрытый набор типов запроса (ML-09) для zero-shot: фразы-метки.
 *
 * T0-эвристики (`classifyMessage`) — основной классификатор; модель вызывается
 * только когда эвристики не распознали тип (fallback) и веса загружены.
 */
export const MESSAGE_INTENT_LABELS: Record<Exclude<MessageIntent, 'fallback'>, string> = {
  intent: 'намерение агронома: подобрать культуру, признак и регион',
  explain: 'толкование решения: почему направление выбрано или отклонено',
  help: 'помощь: что умеет ассистент',
};

type ConcreteMessageIntent = Exclude<MessageIntent, 'fallback'>;

const MESSAGE_LABEL_TO_INTENT = new Map<string, ConcreteMessageIntent>(
  (Object.entries(MESSAGE_INTENT_LABELS) as Array<[ConcreteMessageIntent, string]>).map(
    ([intent, label]) => [label, intent],
  ),
);

export interface EscalatedMessageIntent {
  intent: MessageIntent;
  /** Кто классифицировал: T0-эвристики или ML-модель. */
  source: 'rules' | 'model';
  /** Уверенность модели (0–1); для T0 — null. */
  score: number | null;
}

/**
 * Классификация типа запроса с эскалацией (ML-09): T0-эвристики → (если тип
 * не распознан и модель загружена) zero-shot по закрытому набору типов.
 * Ниже порога / абстенция / нет модели — честно остаёмся на T0-fallback.
 */
export async function classifyMessageEscalated(
  text: string,
  pipeline: ZeroShotPipeline | null,
): Promise<EscalatedMessageIntent> {
  const rulesIntent = classifyMessage(text);
  if (rulesIntent !== 'fallback') return { intent: rulesIntent, source: 'rules', score: null };
  if (!pipeline) return { intent: 'fallback', source: 'rules', score: null };

  const candidates = [...Object.values(MESSAGE_INTENT_LABELS), ABSTAIN_LABEL];
  const output = await pipeline(text, candidates, {
    multi_label: true,
    hypothesis_template: HYPOTHESIS_TEMPLATE,
  });
  const label = output.labels[0];
  const rawScore = output.scores[0];
  if (label === undefined || rawScore === undefined) {
    return { intent: 'fallback', source: 'rules', score: null };
  }
  const score = Math.round(rawScore * 100) / 100;
  if (label === ABSTAIN_LABEL) {
    return { intent: 'fallback', source: score >= MIN_MODEL_SCORE ? 'model' : 'rules', score };
  }
  const mapped = MESSAGE_LABEL_TO_INTENT.get(label);
  if (mapped === undefined || score < MIN_MODEL_SCORE) {
    return { intent: 'fallback', source: 'rules', score };
  }
  return { intent: mapped, source: 'model', score };
}

function traitLabel(traitId: string): string {
  const trait = getCatalogTrait(traitId);
  return trait ? `${trait.culture} · ${trait.trait}` : traitId;
}

/** Разобрать намерение агронома в пару каталога; при неоднозначности — уточнить. */
export function replyForIntent(text: string, ctx: AssistantContext = {}): AssistantReply {
  const match = matchIntention(text);
  const regions = ctx.regions ?? DEFAULT_REGIONS;

  if (match.traitId && match.regionCode) {
    const effect =
      match.effect !== null
        ? `эффект ${match.effect.toFixed(2)} (${match.interpretation})`
        : 'эффект —';
    const conflictLine = match.conflict
      ? ' ⚠️ Конфликт намерения и регионального эффекта: модуль покажет расчёт, а не выполнит запрос молча.'
      : '';
    return {
      intent: 'intent',
      text: `Понял: ${match.traitId} (${traitLabel(match.traitId)}) × ${match.regionCode} — ${effect}.${conflictLine}`,
      suggestions: ['Ещё намерение'],
      match,
    };
  }

  if (match.traitId && !match.regionCode) {
    return {
      intent: 'intent',
      text: `Нашёл признак ${match.traitId} (${traitLabel(match.traitId)}). Уточните регион: ${regions.join(', ')}.`,
      suggestions: regions,
      match,
    };
  }

  if (match.candidates.length > 1) {
    const cultures = [
      ...new Set(
        match.candidates
          .map((id) => getCatalogTrait(id)?.culture)
          .filter((culture): culture is string => Boolean(culture)),
      ),
    ];
    return {
      intent: 'intent',
      text: `Неоднозначно — уточните культуру. Кандидаты: ${match.candidates.join(', ')}.`,
      suggestions: cultures.length > 0 ? cultures : CULTURES,
      match,
    };
  }

  if (match.regionCode && !match.traitId) {
    return {
      intent: 'intent',
      text: `Регион ${match.regionCode} понял. Опишите признак или намерение, например: «пораньше убрать», «не полегало».`,
      suggestions: [],
      match,
    };
  }

  return {
    intent: 'intent',
    text: 'Не понял намерение. Опишите культуру, признак и регион, например: «пшеница пораньше на Юге».',
    suggestions: ['пшеница пораньше на Юге', 'подсолнечник заразиха юг', 'нематода соя Поволжье'],
  };
}

/** Объяснить одну позицию решения человеческим языком (числа — из записи). */
export function explainPosition(position: PositionRecord): string {
  const effect =
    position.effect !== null
      ? `эффект ${position.effect.toFixed(2)} (${position.interpretation})`
      : 'эффект —';
  if (position.status === 'отложен') {
    const condition = position.returnCondition ? `; ${position.returnCondition}` : '';
    return `${position.traitId} × ${position.regionCode}: отложено — ${position.reason}${condition}.`;
  }
  if (position.status === 'включён') {
    return `${position.traitId} × ${position.regionCode}: включено — ${position.reason}; ${effect}.`;
  }
  return `${position.traitId} × ${position.regionCode}: отклонено — ${position.reason}; ${effect}.`;
}

/** Сводное толкование решения (включено / отложено / отклонено). */
export function explainDecision(decision: DecisionRecord): string {
  const included = decision.positions.filter((p) => p.status === 'включён');
  const deferred = decision.positions.filter((p) => p.status === 'отложен');
  const rejected = decision.positions.filter((p) => p.status === 'отклонён');
  const cap = decision.declaredCapacity;
  return [
    `Протокол «${decision.profileName}» от ${decision.createdAt} (снапшот ${decision.snapshot}).`,
    `Мощности: нужно ${cap.required}, свободно ${cap.free} — ${cap.fits ? 'влезает' : `дефицит ${cap.deficit}`}.`,
    `Включено (${included.length}): ${included.map((p) => `${p.traitId}×${p.regionCode}`).join(', ') || '—'}.`,
    `Отложено (${deferred.length}): ${deferred.map((p) => `${p.traitId}×${p.regionCode} → ${p.returnCondition ?? 'условие не задано'}`).join('; ') || '—'}.`,
    `Отклонено (${rejected.length}): ${rejected.map((p) => `${p.traitId}×${p.regionCode} (${p.reason})`).join('; ') || '—'}.`,
  ].join('\n');
}

function explainReply(text: string, ctx: AssistantContext): AssistantReply {
  const decision = ctx.decision ?? null;
  if (!decision) {
    return {
      intent: 'explain',
      text: 'Пока нечего толковать: решение ещё не рассчитано. Выберите сценарий — карточка заказа заполнится автоматически.',
      suggestions: ['Что умеешь?'],
    };
  }
  const requestedTrait = text.match(/T\d{3}/i)?.[0]?.toUpperCase() ?? null;
  if (requestedTrait) {
    const position = decision.positions.find((p) => p.traitId === requestedTrait);
    if (position) {
      return { intent: 'explain', text: explainPosition(position), suggestions: ['Объясни решение'] };
    }
    return {
      intent: 'explain',
      text: `В решении нет позиции ${requestedTrait}. Есть: ${[...new Set(decision.positions.map((p) => p.traitId))].join(', ')}.`,
      suggestions: ['Объясни решение'],
    };
  }
  return {
    intent: 'explain',
    text: explainDecision(decision),
    suggestions: decision.positions.slice(0, 3).map((p) => `почему ${p.traitId}`),
  };
}

function helpReply(): AssistantReply {
  return {
    intent: 'help',
    text:
      'Я детерминированный ассистент (без сети и LLM). Умею: 1) разобрать намерение агронома в пару каталога ' +
      '(культура + признак + регион) и показать эффект/конфликт; 2) объяснить решение по позициям. ' +
      'Числа беру из расчёта, не придумываю. Например: «пшеница пораньше на Юге».',
    suggestions: ['пшеница пораньше на Юге', 'Объясни решение'],
  };
}

/** Ответ по уже классифицированному типу запроса (общая ветка T0 и модели). */
function replyForMessageIntent(
  intent: MessageIntent,
  text: string,
  ctx: AssistantContext,
): AssistantReply {
  if (intent === 'help') return helpReply();
  if (intent === 'explain') return explainReply(text, ctx);
  if (intent === 'intent') return replyForIntent(text, ctx);
  return {
    intent: 'fallback',
    text: 'Не понял. Напишите намерение (например: «пшеница пораньше на Юге») или спросите «объясни решение».',
    suggestions: ['пшеница пораньше на Юге', 'Объясни решение', 'Что умеешь?'],
  };
}

/** Ответить на сообщение пользователя (единая точка входа для чата, T0). */
export function respond(text: string, ctx: AssistantContext = {}): AssistantReply {
  return replyForMessageIntent(classifyMessage(text), text, ctx);
}

/**
 * Ответить с эскалацией типа запроса на модель (ML-09): T0 → zero-shot →
 * fallback T0. Модель только выбирает тип запроса; числа по-прежнему считает ядро.
 */
export async function respondWithModel(
  text: string,
  ctx: AssistantContext = {},
  pipeline: ZeroShotPipeline | null = null,
): Promise<AssistantReply> {
  const { intent } = await classifyMessageEscalated(text, pipeline);
  return replyForMessageIntent(intent, text, ctx);
}
