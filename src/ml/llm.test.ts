import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
  PlusVibeClient,
  buildIntentMessages,
  buildObjectionMessages,
  extractResult,
  parseIntentAnswer,
  parseObjectionAnswer,
} from './llm';
import type { FetchLike } from './llm';

function mockFetch(response: { ok: boolean; status: number; data: unknown }): {
  fetchImpl: FetchLike;
  calls: Array<{ url: string; init?: { method?: string; headers?: Record<string, string>; body?: string } }>;
} {
  const calls: Array<{
    url: string;
    init?: { method?: string; headers?: Record<string, string>; body?: string };
  }> = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push(init === undefined ? { url } : { url, init });
    return { ok: response.ok, status: response.status, json: async () => response.data };
  };
  return { fetchImpl, calls };
}

describe('PlusVibe-адаптер (офлайн)', () => {
  it('fromEnv: без ключа → null (сеть не трогается)', () => {
    expect(PlusVibeClient.fromEnv({})).toBeNull();
  });

  it('fromEnv: дефолтный base URL и модель :free', () => {
    const client = PlusVibeClient.fromEnv({ PLUSVIBE_API_KEY: 'sk-test' }, mockFetch({ ok: true, status: 200, data: {} }).fetchImpl);
    expect(client?.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(client?.model).toBe(DEFAULT_MODEL);
  });

  it('payload: reasoning_effort=none, temperature=0, stream=false', () => {
    const client = new PlusVibeClient({ apiKey: 'sk-test' });
    const payload = client.buildPayload([{ role: 'user', content: 'привет' }], { maxTokens: 64 });
    expect(payload.reasoning_effort).toBe('none');
    expect(payload.temperature).toBe(0);
    expect(payload.stream).toBe(false);
    expect(payload.model).toBe(DEFAULT_MODEL);
    expect(payload.max_tokens).toBe(64);
  });

  it('complete: шлёт POST /chat/completions с Bearer и возвращает content/usage', async () => {
    const { fetchImpl, calls } = mockFetch({
      ok: true,
      status: 200,
      data: { choices: [{ message: { content: '{"type":"оспаривание данных"}' } }], usage: { total_tokens: 12 } },
    });
    const client = new PlusVibeClient({ apiKey: 'sk-secret', fetchImpl });
    const result = await client.complete(buildObjectionMessages('Индекс занижен'));
    expect(calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/chat/completions`);
    expect(calls[0]?.init?.headers?.Authorization).toBe('Bearer sk-secret');
    expect(result.content).toContain('оспаривание данных');
    expect(result.usage.total_tokens).toBe(12);
  });

  it('complete: HTTP-ошибка бросает исключение', async () => {
    const { fetchImpl } = mockFetch({ ok: false, status: 401, data: { error: 'bad key' } });
    const client = new PlusVibeClient({ apiKey: 'sk-x', fetchImpl });
    await expect(client.complete(buildObjectionMessages('x'))).rejects.toThrow(/HTTP 401/);
  });

  it('messages: intent содержит каталог и текст; objection содержит 4 типа', () => {
    const intent = buildIntentMessages('пшеница пораньше на Юге');
    expect(intent[0]?.content).toContain('T006');
    expect(intent[1]?.content).toBe('пшеница пораньше на Юге');
    const objection = buildObjectionMessages('Индекс занижен');
    expect(objection[0]?.content).toContain('локальный факт вне данных');
    expect(objection[0]?.content).toContain('не классифицировано');
  });

  it('parseIntentAnswer: JSON и проза-фолбэк', () => {
    const json = parseIntentAnswer('{"traitId":"t006","culture":"Пшеница озимая","regionCode":"юг","conflict":true,"ambiguous":false}');
    expect(json.traitId).toBe('T006');
    expect(json.regionCode).toBe('ЮГ');
    expect(json.conflict).toBe(true);

    const prose = parseIntentAnswer('Похоже на T006 в ЮГ, возможен конфликт');
    expect(prose.traitId).toBe('T006');
    expect(prose.regionCode).toBe('ЮГ');
    expect(prose.conflict).toBe(true);
  });

  it('parseObjectionAnswer: JSON, подстрока, мусор → «не классифицировано»', () => {
    expect(parseObjectionAnswer('{"type":"оспаривание данных"}').type).toBe('оспаривание данных');
    expect(parseObjectionAnswer('думаю это локальный факт вне данных').type).toBe('локальный факт вне данных');
    expect(parseObjectionAnswer('нечто непонятное').type).toBe('не классифицировано');
  });

  it('extractResult: пустые/битые данные не падают', () => {
    expect(extractResult(null)).toEqual({ content: '', usage: {} });
    expect(extractResult({})).toEqual({ content: '', usage: {} });
  });
});
