/**
 * LIVE-сравнение local ML / local+qwen / PlusVibe на эталоне qa-golden.
 *
 * Тег `slow`: по умолчанию исключён из `yarn test` (`tagsFilter: ['!slow']`), запуск по
 * необходимости — `make llm-eval` (`--tags-filter=slow`). local/local+qwen меряются без ключа;
 * PlusVibe — только при `PLUSVIBE_API_KEY`. Ключ из env, в бандл/репозиторий не попадает.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { p95 } from '@/engine/timing';
import golden from './__fixtures__/qa-golden.json';
import { createLocalBackend, createLocalQwenBackend, createPlusVibeBackend } from './backend';
import type { CompletionCache } from './backend';
import { evaluateBackend, renderCompareReport } from './compare';
import type { BackendReport, QaItem } from './compare';
import { determinismScore, measureDeterminism } from './determinism';
import {
  DEFAULT_MODEL,
  PlusVibeClient,
  buildObjectionMessages,
  parseObjectionAnswer,
} from './llm';
import type { ZeroShotPipeline } from './model';
import { OllamaClient } from './ollama';

const dataset = (golden as unknown as { items: QaItem[] }).items;
const CACHE_DIR = join(process.cwd(), 'eval-cache');
const CACHE_FILE = join(CACHE_DIR, 'plusvibe-cache.json');

function fileCache(path: string): CompletionCache {
  mkdirSync(CACHE_DIR, { recursive: true });
  let data: Record<string, string> = {};
  if (existsSync(path)) {
    try {
      data = JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
    } catch {
      data = {};
    }
  }
  return {
    get: (key) => data[key],
    set: (key, value) => {
      data[key] = value;
      writeFileSync(path, JSON.stringify(data, null, 2), 'utf8');
    },
  };
}

async function loadLocalPipeline(): Promise<ZeroShotPipeline | null> {
  if (process.env.QA_EVAL_ML === '0') return null;
  const modelPath = join(process.cwd(), 'public', 'models');
  if (!existsSync(modelPath)) return null;
  try {
    const { env, pipeline } = await import('@huggingface/transformers');
    env.allowRemoteModels = false;
    env.localModelPath = modelPath;
    const pipe = await pipeline('zero-shot-classification', 'intent', { dtype: 'q8' });
    return pipe as unknown as ZeroShotPipeline;
  } catch {
    return null;
  }
}

const hasKey = Boolean(process.env.PLUSVIBE_API_KEY?.trim());

describe('local ML vs PlusVibe — живое сравнение (эталон qa-golden)', { tags: ['slow'] }, () => {
  it('прогоняет эталон тремя бэкендами и печатает отчёт', async () => {
    const pipeline = await loadLocalPipeline();
    const local = createLocalBackend(pipeline);

    const ollama = OllamaClient.fromEnv(process.env);
    const qwenReady = await ollama.isAvailable();

    const reports: BackendReport[] = [];

    const localReport = await evaluateBackend(local, dataset, {
      latencyP95Ms: 0,
      costTier: 'local-free',
      determinism: 4,
      privacy: 4,
    });
    reports.push(localReport);

    if (qwenReady) {
      const fastOllama = new OllamaClient({ baseUrl: ollama.baseUrl, model: ollama.model, think: false });
      const qwenDet = await measureDeterminism(
        async (text) => (await ollama.classifyObjection(text)).type,
        ['У нас на опытной площадке фитофтора уже появлялась', 'Просто сомневаюсь'],
        2,
      );
      const localQwen = createLocalQwenBackend(pipeline, ollama, {
        fastReasoner: fastOllama,
        intentReasoner: ollama,
      });
      const qwenReport = await evaluateBackend(localQwen, dataset, {
        latencyP95Ms: 0,
        costTier: 'local-free',
        determinism: determinismScore(qwenDet.agreementRate),
        privacy: 4,
      });
      reports.push(qwenReport);
    }

    if (hasKey) {
      const client = new PlusVibeClient({
        apiKey: process.env.PLUSVIBE_API_KEY ?? '',
        baseUrl: process.env.PLUSVIBE_BASE_URL,
        model: process.env.PLUSVIBE_MODEL ?? DEFAULT_MODEL,
      });
      const plusvibe = createPlusVibeBackend(client, fileCache(CACHE_FILE));
      const plusvibeDet = await measureDeterminism(
        async (text) =>
          parseObjectionAnswer((await client.complete(buildObjectionMessages(text), { maxTokens: 64 })).content)
            .type,
        ['Данные по осадкам выглядят сомнительно', 'Освободим 100 делянок к весне'],
        2,
      );
      const costTier = client.model.endsWith(':free') ? 'hosted-free' : 'hosted-paid';
      const plusvibeReport = await evaluateBackend(plusvibe, dataset, {
        latencyP95Ms: p95(plusvibeDet.latencyMs),
        costTier,
        determinism: determinismScore(plusvibeDet.agreementRate),
        privacy: 0,
      });
      reports.push(plusvibeReport);
    }

    const md = renderCompareReport(reports);
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(join(CACHE_DIR, 'llm-compare.md'), md, 'utf8');
    console.log(md);

    expect(localReport.stats.intent.accuracy).toBeGreaterThan(0);
    if (qwenReady) {
      expect(reports.some((report) => report.backendId === 'local+qwen')).toBe(true);
    }
  }, 600_000);
});
