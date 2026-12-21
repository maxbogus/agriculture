import { describe, expect, it } from 'vitest';
import { createLocalQwenBackend } from './backend';
import type { IntentReasoner, ObjectionReasoner } from './backend';
import type { FetchLike } from './llm';
import type { ZeroShotPipeline } from './model';
import {
  DEFAULT_OLLAMA_BASE_URL,
  DEFAULT_OLLAMA_MODEL,
  OllamaClient,
  buildOllamaIntentPrompt,
  buildOllamaObjectionPrompt,
} from './ollama';
import type { ObjectionType } from './rules';

function mockFetch(data: unknown, ok = true, status = 200): {
  fetchImpl: FetchLike;
  calls: Array<{ url: string; body?: string | undefined; method?: string | undefined }>;
} {
  const calls: Array<{ url: string; body?: string | undefined; method?: string | undefined }> = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, body: init?.body, method: init?.method });
    return { ok, status, json: async () => data };
  };
  return { fetchImpl, calls };
}

function fakePipeline(labels: string[], scores: number[]): ZeroShotPipeline {
  return async () => ({ labels, scores });
}

function fakeReasoner(type: ObjectionType): { reasoner: ObjectionReasoner; calls: () => number } {
  let calls = 0;
  return {
    reasoner: {
      async classifyObjection() {
        calls += 1;
        return { type };
      },
    },
    calls: () => calls,
  };
}

function fakeIntentReasoner(traitId: string | null): { reasoner: IntentReasoner; calls: () => number } {
  let calls = 0;
  return {
    reasoner: {
      async classifyIntent() {
        calls += 1;
        return { traitId, culture: null, regionCode: null, conflict: false, ambiguous: false };
      },
    },
    calls: () => calls,
  };
}

describe('Ollama-клиент (loopback, офлайн-тесты)', () => {
  it('fromEnv: дефолты loopback и qwen3:8b, think=true по умолчанию', () => {
    const client = OllamaClient.fromEnv({});
    expect(client.baseUrl).toBe(DEFAULT_OLLAMA_BASE_URL);
    expect(client.model).toBe(DEFAULT_OLLAMA_MODEL);
    expect(client.think).toBe(true);
  });

  it('fromEnv: OLLAMA_THINK=0 отключает reasoning', () => {
    expect(OllamaClient.fromEnv({ OLLAMA_THINK: '0' }).think).toBe(false);
    expect(OllamaClient.fromEnv({ OLLAMA_THINK: 'true' }).think).toBe(true);
  });

  it('промпт возражения: 4 типа + «не классифицировано» + текст', () => {
    const prompt = buildOllamaObjectionPrompt('Просто сомневаюсь');
    expect(prompt).toContain('локальный факт вне данных');
    expect(prompt).toContain('не классифицировано');
    expect(prompt).toContain('Просто сомневаюсь');
  });

  it('промпт намерения: каталог + JSON-схема + текст', () => {
    const prompt = buildOllamaIntentPrompt('нематода соя Поволжье');
    expect(prompt).toContain('traitId');
    expect(prompt).toContain('T023');
    expect(prompt).toContain('нематода соя Поволжье');
  });

  it('classifyIntent: POST /api/generate и парсинг JSON', async () => {
    const { fetchImpl, calls } = mockFetch({ response: '{"traitId":"T023","culture":"Соя","regionCode":"ПВЛ","conflict":false,"ambiguous":false}', thinking: '' });
    const client = new OllamaClient({ fetchImpl, think: true });
    const result = await client.classifyIntent('нематода соя Поволжье');
    expect(result.traitId).toBe('T023');
    expect(result.regionCode).toBe('ПВЛ');
    expect(calls[0]?.url).toBe(`${DEFAULT_OLLAMA_BASE_URL}/api/generate`);
  });

  it('classifyObjection: POST /api/generate с think и temperature/seed 0', async () => {
    const { fetchImpl, calls } = mockFetch({ response: '{"type":"оспаривание данных"}', thinking: '...' });
    const client = new OllamaClient({ fetchImpl, think: true });
    const result = await client.classifyObjection('Данные по осадкам сомнительны');
    expect(result.type).toBe('оспаривание данных');
    expect(calls[0]?.url).toBe(`${DEFAULT_OLLAMA_BASE_URL}/api/generate`);
    const body = JSON.parse(calls[0]?.body ?? '{}') as {
      model?: string;
      think?: boolean;
      options?: { temperature?: number; seed?: number };
    };
    expect(body.think).toBe(true);
    expect(body.model).toBe(DEFAULT_OLLAMA_MODEL);
    expect(body.options?.temperature).toBe(0);
    expect(body.options?.seed).toBe(0);
  });

  it('isAvailable: /api/tags ok → true; ошибка сети → false', async () => {
    const ok = new OllamaClient({ fetchImpl: mockFetch({ models: [] }).fetchImpl });
    expect(await ok.isAvailable()).toBe(true);
    const broken: FetchLike = async () => {
      throw new Error('ECONNREFUSED');
    };
    const down = new OllamaClient({ fetchImpl: broken });
    expect(await down.isAvailable()).toBe(false);
  });

  it('HTTP-ошибка генерации бросает исключение', async () => {
    const client = new OllamaClient({ fetchImpl: mockFetch({}, false, 500).fetchImpl });
    await expect(client.classifyObjection('x')).rejects.toThrow(/HTTP 500/);
  });
});

describe('local+qwen: reasoning-фоллбек на шуме (порог уверенности)', () => {
  it('T0-правило срабатывает первым — ни pipeline, ни qwen не вызываются', async () => {
    const failPipeline: ZeroShotPipeline = async () => {
      throw new Error('pipeline вызван');
    };
    const reasoner: ObjectionReasoner = {
      async classifyObjection() {
        throw new Error('qwen вызван');
      },
    };
    const backend = createLocalQwenBackend(failPipeline, reasoner);
    const answer = await backend.classifyObjection('Освободим 100 делянок к весне');
    expect(answer.source).toBe('rules');
    expect(answer.type).toBe('ресурсное ограничение');
  });

  it('уверенный zero-shot (top 0.9, отрыв 0.3) — принимаем без qwen', async () => {
    const { reasoner, calls } = fakeReasoner('не классифицировано');
    const backend = createLocalQwenBackend(
      fakePipeline(['оспаривание данных', 'локальный факт вне данных'], [0.9, 0.6]),
      reasoner,
    );
    const answer = await backend.classifyObjection('Данные по осадкам выглядят сомнительно');
    expect(answer.source).toBe('model');
    expect(answer.type).toBe('оспаривание данных');
    expect(calls()).toBe(0);
  });

  it('низкая уверенность zero-shot (top 0.6) — эскалация в qwen', async () => {
    const { reasoner, calls } = fakeReasoner('оспаривание данных');
    const backend = createLocalQwenBackend(
      fakePipeline(['оспаривание данных', 'локальный факт вне данных'], [0.6, 0.55]),
      reasoner,
    );
    const answer = await backend.classifyObjection('Данные по осадкам выглядят сомнительно');
    expect(answer.source).toBe('qwen');
    expect(answer.type).toBe('оспаривание данных');
    expect(calls()).toBe(1);
  });

  it('qwen на шуме возвращает «не классифицировано»', async () => {
    const { reasoner } = fakeReasoner('не классифицировано');
    const backend = createLocalQwenBackend(
      fakePipeline(['оспаривание данных', 'ресурсное ограничение'], [0.7, 0.52]),
      reasoner,
    );
    const answer = await backend.classifyObjection('Просто сомневаюсь');
    expect(answer.source).toBe('qwen');
    expect(answer.type).toBe('не классифицировано');
  });

  it('без zero-shot pipeline T0-промах сразу идёт в qwen', async () => {
    const { reasoner, calls } = fakeReasoner('локальный факт вне данных');
    const backend = createLocalQwenBackend(null, reasoner);
    const answer = await backend.classifyObjection(
      'У нас на опытной площадке фитофтора уже появлялась',
    );
    expect(answer.source).toBe('qwen');
    expect(answer.type).toBe('локальный факт вне данных');
    expect(calls()).toBe(1);
  });

  it('zero-shot уверенно абстенирует — qwen не вызывается', async () => {
    const { reasoner, calls } = fakeReasoner('оспаривание данных');
    const backend = createLocalQwenBackend(
      fakePipeline(['не классифицировано', 'оспаривание данных'], [0.9, 0.5]),
      reasoner,
    );
    const answer = await backend.classifyObjection('Просто сомневаюсь');
    expect(answer.source).toBe('model');
    expect(answer.type).toBe('не классифицировано');
    expect(calls()).toBe(0);
  });

  it('гибрид: быстрый qwen (think:false) решает — reasoning не вызывается', async () => {
    const fast = fakeReasoner('оспаривание данных');
    const slow = fakeReasoner('локальный факт вне данных');
    const backend = createLocalQwenBackend(
      fakePipeline(['оспаривание данных', 'ресурсное ограничение'], [0.6, 0.55]),
      slow.reasoner,
      { fastReasoner: fast.reasoner },
    );
    const answer = await backend.classifyObjection('Данные по осадкам выглядят сомнительно');
    expect(answer.source).toBe('qwen');
    expect(answer.type).toBe('оспаривание данных');
    expect(fast.calls()).toBe(1);
    expect(slow.calls()).toBe(0);
  });

  it('гибрид: быстрый qwen абстенирует — эскалация в reasoning', async () => {
    const fast = fakeReasoner('не классифицировано');
    const slow = fakeReasoner('локальный факт вне данных');
    const backend = createLocalQwenBackend(
      fakePipeline(['оспаривание данных', 'ресурсное ограничение'], [0.6, 0.55]),
      slow.reasoner,
      { fastReasoner: fast.reasoner },
    );
    const answer = await backend.classifyObjection('У нас на опытной площадке фитофтора уже появлялась');
    expect(answer.source).toBe('qwen');
    expect(answer.type).toBe('локальный факт вне данных');
    expect(fast.calls()).toBe(1);
    expect(slow.calls()).toBe(1);
  });

  it('намерение: T0 распознал — qwen-намерение не вызывается', async () => {
    const ir = fakeIntentReasoner('T023');
    const backend = createLocalQwenBackend(null, fakeReasoner('не классифицировано').reasoner, { intentReasoner: ir.reasoner });
    const answer = await backend.classifyIntent('нематода соя Поволжье');
    expect(answer.traitId).toBe('T023');
    expect(ir.calls()).toBe(0);
  });

  it('намерение: T0 промахнулся — эскалация в qwen-намерение', async () => {
    const ir = fakeIntentReasoner('T012');
    const backend = createLocalQwenBackend(null, fakeReasoner('не классифицировано').reasoner, { intentReasoner: ir.reasoner });
    const answer = await backend.classifyIntent('хочу чтобы колосья не осыпались');
    expect(answer.traitId).toBe('T012');
    expect(ir.calls()).toBe(1);
  });

  it('намерение: T0 неоднозначно — qwen-намерение не переопределяет', async () => {
    const ir = fakeIntentReasoner('T999');
    const backend = createLocalQwenBackend(null, fakeReasoner('не классифицировано').reasoner, { intentReasoner: ir.reasoner });
    const answer = await backend.classifyIntent('успеть убрать до августовских суховеев');
    expect(answer.traitId).toBeNull();
    expect(answer.ambiguous).toBe(true);
    expect(ir.calls()).toBe(0);
  });
});
