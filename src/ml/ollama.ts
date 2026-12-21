/**
 * Локальный reasoning через Ollama (loopback, без сети и секретов) — нижняя
 * ступень эскалации на «шумных»/неуверенных входах. Модель по умолчанию
 * `qwen3:8b`, режим reasoning (`think: true`), temperature/seed = 0.
 *
 * Только loopback (`http://127.0.0.1:11434`): данные не покидают контур
 * (NFR-3/4). Ключей нет. Если Ollama недоступна — `isAvailable()` = false,
 * вызовы не делаются.
 */
import { CATALOG } from '@/engine/data';
import type { FetchLike, ParsedIntent, ParsedObjection } from './llm';
import { parseIntentAnswer, parseObjectionAnswer } from './llm';

export const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
export const DEFAULT_OLLAMA_MODEL = 'qwen3:8b';

export interface OllamaOptions {
  baseUrl?: string | undefined;
  model?: string | undefined;
  think?: boolean | undefined;
  fetchImpl?: FetchLike | undefined;
}

export interface OllamaResult {
  response: string;
  thinking: string;
}

/** Промпт возражения с явным «не классифицировано» для шумных реплик. */
export function buildOllamaObjectionPrompt(text: string): string {
  return (
    'Ты классифицируешь возражение руководителя селекционной программы.\n' +
    'Отнеси возражение к одному из типов: локальный факт вне данных; переопределение цели; ' +
    'оспаривание данных; ресурсное ограничение.\n' +
    'Если это не возражение по существу (пустая реплика, сомнение без содержания, болтовня) — ' +
    'верни "не классифицировано".\n' +
    'Верни СТРОГО JSON: {"type":"<тип>"}.\n\nВозражение: ' +
    text
  );
}

/** Промпт намерения: сопоставить свободный текст с парой каталога (traitId/culture/region). */
export function buildOllamaIntentPrompt(text: string): string {
  const catalog = CATALOG.map((t) => `${t.traitId} | ${t.culture} | ${t.trait}`).join('\n');
  return (
    'Ты — ассистент селекционера. Сопоставь намерение агронома с парой каталога.\n' +
    'Верни СТРОГО JSON: {"traitId":"Txxx"|null,"culture":string|null,"regionCode":"ЮГ"|"ПВЛ"|"ЦЧР"|"ЗСБ"|"УРЛ"|null,"conflict":boolean,"ambiguous":boolean}.\n' +
    'conflict=true, если региональный эффект признака отрицательный (потеря потенциала).\n' +
    'ambiguous=true, если признак неоднозначен (несколько кандидатов).\n' +
    'Если намерение не сопоставить с каталогом — traitId=null.\n' +
    'Каталог (traitId | культура | признак):\n' +
    catalog +
    '\n\nНамерение: ' +
    text
  );
}

export class OllamaClient {
  readonly baseUrl: string;
  readonly model: string;
  readonly think: boolean;
  private readonly fetchImpl: FetchLike;

  constructor(options: OllamaOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_OLLAMA_BASE_URL).replace(/\/$/, '');
    this.model = options.model ?? DEFAULT_OLLAMA_MODEL;
    this.think = options.think ?? true;
    this.fetchImpl = options.fetchImpl ?? (fetch as unknown as FetchLike);
  }

  /** Клиент из env (loopback, без ключа). `OLLAMA_THINK=0` отключает reasoning. */
  static fromEnv(
    env: Record<string, string | undefined>,
    fetchImpl?: FetchLike,
  ): OllamaClient {
    const raw = env.OLLAMA_THINK;
    const think = raw === undefined ? true : !(raw === '0' || raw.toLowerCase() === 'false');
    return new OllamaClient({
      baseUrl: env.OLLAMA_BASE_URL ?? DEFAULT_OLLAMA_BASE_URL,
      model: env.OLLAMA_MODEL ?? DEFAULT_OLLAMA_MODEL,
      think,
      fetchImpl,
    });
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/api/tags`, { method: 'GET' });
      return response.ok;
    } catch {
      return false;
    }
  }

  async generate(prompt: string): Promise<OllamaResult> {
    const response = await this.fetchImpl(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        prompt,
        stream: false,
        think: this.think,
        options: { temperature: 0, seed: 0 },
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(`Ollama HTTP ${response.status}`);
    }
    const record =
      typeof data === 'object' && data !== null
        ? (data as { response?: unknown; thinking?: unknown })
        : {};
    return {
      response: typeof record.response === 'string' ? record.response : '',
      thinking: typeof record.thinking === 'string' ? record.thinking : '',
    };
  }

  async classifyObjection(text: string): Promise<ParsedObjection> {
    const out = await this.generate(buildOllamaObjectionPrompt(text));
    return parseObjectionAnswer(out.response);
  }

  async classifyIntent(text: string): Promise<ParsedIntent> {
    const out = await this.generate(buildOllamaIntentPrompt(text));
    return parseIntentAnswer(out.response);
  }
}
