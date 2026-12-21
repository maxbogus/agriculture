/**
 * PlusVibe — OpenAI-совместимый LLM-агрегатор (https://plusvibeapi.ru/v1).
 *
 * Только для офлайн-харнесса сравнения (dev/CLI): ключ читается из env
 * (`PLUSVIBE_API_KEY`), в браузерный бандл не попадает, чат-приложение в
 * браузере остаётся local-first (NFR-3/4, §8). Модель по умолчанию `:free`
 * (0 ₽). Для DeepSeek обязателен `reasoning_effort: "none"`, иначе ответ уходит
 * в `reasoning_content`, а `content` пуст.
 */
import { CATALOG } from '@/engine/data';
import { OBJECTION_TYPES } from './model';
import type { ObjectionType } from './rules';

export const DEFAULT_BASE_URL = 'https://plusvibeapi.ru/v1';
export const DEFAULT_MODEL = 'deepseek-v4-flash-0731:free';

export interface LlmMessage {
  role: 'system' | 'user';
  content: string;
}

export interface LlmUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
}

export interface LlmResult {
  content: string;
  usage: LlmUsage;
}

export interface FetchResponseLike {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<FetchResponseLike>;

export interface PlusVibeOptions {
  baseUrl?: string | undefined;
  apiKey: string;
  model?: string | undefined;
  fetchImpl?: FetchLike | undefined;
}

export interface CompleteOptions {
  maxTokens?: number | undefined;
  temperature?: number | undefined;
}

const REGION_CODES: readonly string[] = ['ЮГ', 'ПВЛ', 'ЦЧР', 'ЗСБ', 'УРЛ'];
const ALL_OBJECTION_LABELS: readonly string[] = [...OBJECTION_TYPES, 'не классифицировано'];

export class PlusVibeClient {
  readonly baseUrl: string;
  readonly model: string;
  private readonly apiKey: string;
  private readonly fetchImpl: FetchLike;

  constructor(options: PlusVibeOptions) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_MODEL;
    this.fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);
  }

  /** Собрать клиент из env; без ключа — null (сеть не трогается). */
  static fromEnv(
    env: Record<string, string | undefined>,
    fetchImpl?: FetchLike,
  ): PlusVibeClient | null {
    const apiKey = env.PLUSVIBE_API_KEY?.trim();
    if (!apiKey) return null;
    return new PlusVibeClient({
      baseUrl: env.PLUSVIBE_BASE_URL ?? DEFAULT_BASE_URL,
      apiKey,
      model: env.PLUSVIBE_MODEL ?? DEFAULT_MODEL,
      fetchImpl,
    });
  }

  /** Тело запроса к `/chat/completions` (reasoning выключен, temperature 0). */
  buildPayload(messages: LlmMessage[], options: CompleteOptions = {}): Record<string, unknown> {
    return {
      model: this.model,
      messages,
      stream: false,
      temperature: options.temperature ?? 0,
      top_p: 1,
      max_tokens: options.maxTokens ?? 256,
      reasoning_effort: 'none',
    };
  }

  async complete(messages: LlmMessage[], options: CompleteOptions = {}): Promise<LlmResult> {
    const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(this.buildPayload(messages, options)),
    });
    const data = await response.json();
    if (!response.ok) {
      const detail =
        typeof data === 'object' && data !== null ? JSON.stringify(data).slice(0, 200) : '';
      throw new Error(`PlusVibe HTTP ${response.status}: ${detail}`);
    }
    return extractResult(data);
  }
}
/** `choices[0].message.content` и `usage` из ответа (`reasoning_content` не берём). */
export function extractResult(data: unknown): LlmResult {
  if (typeof data !== 'object' || data === null) return { content: '', usage: {} };
  const record = data as { choices?: unknown; usage?: unknown };
  let content = '';
  if (Array.isArray(record.choices) && record.choices.length > 0) {
    const first = record.choices[0] as { message?: { content?: unknown } } | undefined;
    const raw = first?.message?.content;
    content = typeof raw === 'string' ? raw : '';
  }
  const usage =
    typeof record.usage === 'object' && record.usage !== null
      ? (record.usage as LlmUsage)
      : {};
  return { content, usage };
}

export function buildIntentMessages(text: string): LlmMessage[] {
  const catalog = CATALOG.map((t) => `${t.traitId} | ${t.culture} | ${t.trait}`).join('\n');
  return [
    {
      role: 'system',
      content:
        'Ты — ассистент селекционера. Сопоставь намерение агронома с парой каталога.\n' +
        'Верни СТРОГО JSON без пояснений:\n' +
        '{"traitId":"Txxx"|null,"culture":string|null,"regionCode":"ЮГ"|"ПВЛ"|"ЦЧР"|"ЗСБ"|"УРЛ"|null,"conflict":boolean,"ambiguous":boolean}\n' +
        'conflict=true, если региональный эффект признака отрицательный (потеря потенциала).\n' +
        'ambiguous=true, если признак неоднозначен (несколько кандидатов).\n' +
        'Каталог (traitId | культура | признак):\n' +
        catalog,
    },
    { role: 'user', content: text },
  ];
}

export function buildObjectionMessages(text: string): LlmMessage[] {
  return [
    {
      role: 'system',
      content:
        'Классифицируй возражение руководителя в один из типов: ' +
        ALL_OBJECTION_LABELS.join('; ') +
        '. Верни СТРОГО JSON: {"type":"<тип>"}.',
    },
    { role: 'user', content: text },
  ];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function extractJsonObject(content: string): Record<string, unknown> | null {
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return asRecord(JSON.parse(content.slice(start, end + 1)));
  } catch {
    return null;
  }
}

export interface ParsedIntent {
  traitId: string | null;
  culture: string | null;
  regionCode: string | null;
  conflict: boolean;
  ambiguous: boolean;
}

/** Разобрать ответ LLM на задачу «намерение → пара». Устойчиво к JSON и прозе. */
export function parseIntentAnswer(content: string): ParsedIntent {
  const data = extractJsonObject(content);
  if (data !== null) {
    const rawTrait = data.traitId;
    const traitId =
      typeof rawTrait === 'string' && /^T\d{3}$/i.test(rawTrait.trim())
        ? rawTrait.trim().toUpperCase()
        : null;
    const culture =
      typeof data.culture === 'string' && data.culture.trim() !== '' ? data.culture.trim() : null;
    const regionCode =
      typeof data.regionCode === 'string' &&
      REGION_CODES.includes(data.regionCode.trim().toUpperCase())
        ? data.regionCode.trim().toUpperCase()
        : null;
    return {
      traitId,
      culture,
      regionCode,
      conflict: data.conflict === true,
      ambiguous: data.ambiguous === true,
    };
  }
  // Фолбэк, если модель ответила прозой.
  const traitMatch = content.match(/T\d{3}/i);
  const traitId = traitMatch ? traitMatch[0].toUpperCase() : null;
  const regionMatch = content.match(/ЮГ|ПВЛ|ЦЧР|ЗСБ|УРЛ/);
  return {
    traitId,
    culture: null,
    regionCode: regionMatch ? regionMatch[0] : null,
    conflict: /конфликт/i.test(content),
    ambiguous: /неоднознач|несколько/i.test(content),
  };
}

export interface ParsedObjection {
  type: ObjectionType;
}

/** Разобрать ответ LLM на задачу «возражение → тип». */
export function parseObjectionAnswer(content: string): ParsedObjection {
  const data = extractJsonObject(content);
  if (data !== null && typeof data.type === 'string' && ALL_OBJECTION_LABELS.includes(data.type)) {
    return { type: data.type as ObjectionType };
  }
  const lowered = content.toLowerCase();
  for (const label of ALL_OBJECTION_LABELS) {
    if (lowered.includes(label.toLowerCase())) {
      return { type: label as ObjectionType };
    }
  }
  return { type: 'не классифицировано' };
}
