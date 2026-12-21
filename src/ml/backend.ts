/**
 * Бэкенды ассистента для сравнения на одном эталоне: локальный (T0-правила +
 * zero-shot) и hosted (PlusVibe). Оба отвечают на два вопроса: намерение → пара
 * каталога и возражение → тип. Ничего не меняют в прод-чате (он local-first).
 */
import {
  PlusVibeClient,
  buildIntentMessages,
  buildObjectionMessages,
  parseIntentAnswer,
  parseObjectionAnswer,
} from './llm';
import type { ParsedIntent, ParsedObjection } from './llm';
import {
  ABSTAIN_LABEL,
  HYPOTHESIS_TEMPLATE,
  OBJECTION_OVERRIDES,
  OBJECTION_TYPES,
  classifyObjectionEscalated,
} from './model';
import type { ZeroShotPipeline } from './model';
import { classifyObjection, matchIntention } from './rules';
import type { ObjectionType } from './rules';

export interface IntentAnswer {
  traitId: string | null;
  regionCode: string | null;
  conflict: boolean;
  ambiguous: boolean;
}

export interface ObjectionAnswer {
  type: ObjectionType;
  override: string | null;
  source: 'rules' | 'model' | 'llm' | 'qwen';
}

export interface ChatBackend {
  id: string;
  label: string;
  classifyIntent(text: string): Promise<IntentAnswer>;
  classifyObjection(text: string): Promise<ObjectionAnswer>;
}

/** Кэш сырых ответов LLM по ключу `task:text` (чтобы не платить/не ждать повторно). */
export interface CompletionCache {
  get(key: string): string | undefined;
  set(key: string, value: string): void;
}

/** Локальный бэкенд: T0-правила; с переданным zero-shot pipeline — эскалация. */
export function createLocalBackend(pipeline: ZeroShotPipeline | null = null): ChatBackend {
  return {
    id: 'local',
    label: pipeline ? 'local (T0 + zero-shot)' : 'local (T0)',
    async classifyIntent(text) {
      const match = matchIntention(text);
      return {
        traitId: match.traitId,
        regionCode: match.regionCode,
        conflict: match.conflict,
        ambiguous: match.traitId === null && match.candidates.length > 1,
      };
    },
    async classifyObjection(text) {
      const escalated = await classifyObjectionEscalated(text, pipeline);
      return { type: escalated.type, override: escalated.override, source: escalated.source };
    },
  };
}

/** Hosted бэкенд PlusVibe (LLM). Опционально кэширует сырые ответы. */
export function createPlusVibeBackend(
  client: PlusVibeClient,
  cache?: CompletionCache,
): ChatBackend {
  async function complete(task: string, text: string, maxTokens: number): Promise<string> {
    const key = `${task}:${text}`;
    const cached = cache?.get(key);
    if (cached !== undefined) return cached;
    const messages =
      task === 'intent' ? buildIntentMessages(text) : buildObjectionMessages(text);
    const result = await client.complete(messages, { maxTokens });
    cache?.set(key, result.content);
    return result.content;
  }

  return {
    id: 'plusvibe',
    label: `PlusVibe (${client.model})`,
    async classifyIntent(text) {
      const content = await complete('intent', text, 200);
      return parseIntentAnswer(content);
    },
    async classifyObjection(text) {
      const content = await complete('objection', text, 64);
      return { type: parseObjectionAnswer(content).type, override: null, source: 'llm' };
    },
  };
}

/** Пороги, при которых zero-shot считается уверенным (иначе — qwen). */
export const ESCALATE_SCORE = 0.8;
export const ESCALATE_MARGIN = 0.15;

/** Мини-контракт reasoning-фолббека (реализует OllamaClient, в тестах — фейк). */
export interface ObjectionReasoner {
  classifyObjection(text: string): Promise<ParsedObjection>;
}

/** Мини-контракт reasoning намерения (реализует OllamaClient, в тестах — фейк). */
export interface IntentReasoner {
  classifyIntent(text: string): Promise<ParsedIntent>;
}

/** Опции reasoning-фоллбека: быстрый qwen (think:false) + reasoning (think:true). */
export interface LocalQwenOptions {
  /** Быстрый qwen (think:false) для средних случаев; null/не задан — сразу reasoning. */
  fastReasoner?: ObjectionReasoner | null;
  /** qwen для намерения; null/не задан — намерение остаётся на T0. */
  intentReasoner?: IntentReasoner | null;
}

/**
 * Локальный бэкенд с reasoning-фолббеком на шумных входах:
 * T0-правила → zero-shot (уверенно: top ≥ 0.8 и отрыв ≥ 0.15 — принимаем) →
 * qwen reasoning (Ollama, loopback) на низкой уверенности/шуме. qwen умеет
 * вернуть «не классифицировано» (в отличие от zero-shot, где такого класса нет).
 * Гибрид по бюджету: `fastReasoner` (think:false) для средних, `reasoner` — на трудных.
 */
export function createLocalQwenBackend(
  pipeline: ZeroShotPipeline | null,
  reasoner: ObjectionReasoner,
  options: LocalQwenOptions = {},
): ChatBackend {
  const base = createLocalBackend(pipeline);
  return {
    id: 'local+qwen',
    label: 'local (T0 + zero-shot + qwen reasoning)',
    async classifyIntent(text) {
      const answer = await base.classifyIntent(text);
      if (options.intentReasoner && answer.traitId === null && !answer.ambiguous) {
        const parsed = await options.intentReasoner.classifyIntent(text);
        if (parsed.traitId) {
          return {
            traitId: parsed.traitId,
            regionCode: parsed.regionCode,
            conflict: parsed.conflict,
            ambiguous: parsed.ambiguous,
          };
        }
      }
      return answer;
    },
    async classifyObjection(text) {
      const rules = classifyObjection(text);
      if (rules.type !== 'не классифицировано') {
        return { type: rules.type, override: rules.override, source: 'rules' as const };
      }
      if (pipeline) {
        const out = await pipeline(text, [...OBJECTION_TYPES, ABSTAIN_LABEL], {
          multi_label: true,
          hypothesis_template: HYPOTHESIS_TEMPLATE,
        });
        const top = out.scores[0] ?? 0;
        const second = out.scores[1] ?? 0;
        if (out.labels[0] === ABSTAIN_LABEL && top >= ESCALATE_SCORE) {
          return { type: ABSTAIN_LABEL, override: null, source: 'model' as const };
        }
        const matched = OBJECTION_TYPES.find((type) => type === out.labels[0]);
        if (matched && top >= ESCALATE_SCORE && top - second >= ESCALATE_MARGIN) {
          return {
            type: matched,
            override: OBJECTION_OVERRIDES[matched],
            source: 'model' as const,
          };
        }
      }
      if (options.fastReasoner) {
        const fast = await options.fastReasoner.classifyObjection(text);
        if (fast.type !== ABSTAIN_LABEL) {
          return {
            type: fast.type,
            override: OBJECTION_OVERRIDES[fast.type],
            source: 'qwen' as const,
          };
        }
      }
      const q = await reasoner.classifyObjection(text);
      if (q.type !== ABSTAIN_LABEL) {
        return { type: q.type, override: OBJECTION_OVERRIDES[q.type], source: 'qwen' as const };
      }
      return { type: ABSTAIN_LABEL, override: null, source: 'qwen' as const };
    },
  };
}
