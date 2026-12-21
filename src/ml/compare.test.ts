import { describe, expect, it } from 'vitest';
import golden from './__fixtures__/qa-golden.json';
import { createLocalBackend } from './backend';
import type { ChatBackend } from './backend';
import {
  buildReport,
  evaluateBackend,
  gradeIntentItem,
  gradeObjectionItem,
  renderCompareReport,
} from './compare';
import type { IntentExpected, ObjectionExpected, QaItem } from './compare';
import type { ObjectionType } from './rules';

const dataset = (golden as unknown as { items: QaItem[] }).items;

function perfectBackend(data: QaItem[]): ChatBackend {
  return {
    id: 'perfect',
    label: 'perfect',
    async classifyIntent(text) {
      const item = data.find((d) => d.task === 'intent' && d.text === text);
      const e = (item?.expected ?? { traitId: null }) as IntentExpected;
      return {
        traitId: e.traitId,
        regionCode: e.regionCode ?? null,
        conflict: e.conflict ?? false,
        ambiguous: e.ambiguous ?? false,
      };
    },
    async classifyObjection(text) {
      const item = data.find((d) => d.task === 'objection' && d.text === text);
      const e = (item?.expected ?? { type: 'не классифицировано' }) as ObjectionExpected;
      return { type: e.type as ObjectionType, override: null, source: 'llm' };
    },
  };
}

function wrongBackend(): ChatBackend {
  return {
    id: 'wrong',
    label: 'wrong',
    async classifyIntent() {
      return { traitId: 'T999', regionCode: null, conflict: false, ambiguous: false };
    },
    async classifyObjection() {
      return { type: 'переопределение цели', override: null, source: 'llm' };
    },
  };
}

const LOCAL_OPS = { latencyP95Ms: 5, costTier: 'local-free' as const, determinism: 4, privacy: 4 };
const HOSTED_OPS = { latencyP95Ms: 500, costTier: 'hosted-free' as const, determinism: 2, privacy: 0 };

describe('эталон qa-golden — целостность', () => {
  it('id уникальны, bucket/task валидны, все 4 бакета наполнены', () => {
    const ids = dataset.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of dataset) {
      expect(['intent', 'objection']).toContain(item.task);
      expect(['intent-normal', 'objection-normal', 'trap', 'noise']).toContain(item.bucket);
      expect(item.text.length).toBeGreaterThan(0);
      expect(typeof item.expected).toBe('object');
    }
    const counts = {
      intentNormal: dataset.filter((i) => i.bucket === 'intent-normal').length,
      objectionNormal: dataset.filter((i) => i.bucket === 'objection-normal').length,
      trap: dataset.filter((i) => i.bucket === 'trap').length,
      noise: dataset.filter((i) => i.bucket === 'noise').length,
    };
    expect(counts.intentNormal).toBeGreaterThanOrEqual(5);
    expect(counts.objectionNormal).toBeGreaterThanOrEqual(4);
    expect(counts.trap).toBeGreaterThanOrEqual(4);
    expect(counts.noise).toBeGreaterThanOrEqual(3);
  });
});

describe('сравнение бэкендов по методике мока (2 слоя, 0–4)', () => {
  it('идеальный бэкенд + локальные операции → Senior, гейт пройден', async () => {
    const report = await evaluateBackend(perfectBackend(dataset), dataset, LOCAL_OPS);
    expect(report.stats.intent.accuracy).toBe(1);
    expect(report.stats.objection.accuracy).toBe(1);
    expect(report.stats.trap.accuracy).toBe(1);
    expect(report.stats.noise.accuracy).toBe(1);
    expect(report.metrics?.objectionMacroF1).toBe(1);
    expect(report.layer1).toBe(4);
    expect(report.layer2).toBe(4);
    expect(report.total).toBe(4);
    expect(report.grade).toBe('Senior');
    expect(report.gate.passed).toBe(true);
  });

  it('идеальное качество, но hosted-операции → гейт Senior не пройден (приватность/детерминизм)', async () => {
    const report = await evaluateBackend(perfectBackend(dataset), dataset, HOSTED_OPS);
    expect(report.layer1).toBe(4);
    expect(report.layer2).toBeCloseTo(1.75, 2);
    expect(report.gate.passed).toBe(false);
    expect(report.gate.reasons.join(' ')).toContain('приватность');
    expect(report.gate.reasons.join(' ')).toContain('детерминизм');
  });

  it('плохой бэкенд → низкий слой 1 и гейт не пройден', async () => {
    const report = await evaluateBackend(wrongBackend(), dataset, LOCAL_OPS);
    expect(report.layer1).toBe(0);
    expect(report.gate.passed).toBe(false);
    expect(report.gate.reasons.join(' ')).toContain('P0 basics');
  });

  it('локальный T0-бэкенд: обычные классы верны, ловушки — нет', async () => {
    const report = await evaluateBackend(createLocalBackend(), dataset, LOCAL_OPS);
    expect(report.stats.intent.accuracy).toBe(1);
    expect(report.stats.objection.accuracy).toBe(1);
    expect(report.stats.noise.accuracy).toBe(1);
    expect(report.stats.trap.accuracy).toBeLessThan(1);
  });

  it('gradeIntentItem/gradeObjectionItem проверяют поля', () => {
    const base = { traitId: 'T006', regionCode: 'ЮГ', conflict: true, ambiguous: false };
    expect(gradeIntentItem({ traitId: 'T006', regionCode: 'ЮГ', conflict: true }, base)).toBe(true);
    expect(gradeIntentItem({ traitId: 'T006', conflict: false }, base)).toBe(false);
    expect(
      gradeObjectionItem({ type: 'оспаривание данных' }, {
        type: 'оспаривание данных',
        override: null,
        source: 'llm',
      }),
    ).toBe(true);
  });

  it('renderCompareReport — markdown-таблица и гейты', () => {
    const items = dataset.map((item) => ({
      id: item.id,
      task: item.task,
      bucket: item.bucket,
      correct: true,
      answered: true,
      latencyMs: 1,
      answer: item.task === 'intent'
        ? { traitId: null, regionCode: null, conflict: false, ambiguous: false }
        : { type: 'не классифицировано' as ObjectionType, override: null, source: 'llm' as const },
    }));
    const report = buildReport({ id: 'perfect', label: 'perfect' }, items, LOCAL_OPS);
    const md = renderCompareReport([report]);
    expect(md).toContain('# Сравнение реализаций');
    expect(md).toContain('perfect');
    expect(md).toContain('Гейт «Senior = прод»');
    expect(md).toContain('## Гейты');
  });
});
