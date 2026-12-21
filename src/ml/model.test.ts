import { describe, expect, it } from 'vitest';
import {
  MIN_MODEL_SCORE,
  OBJECTION_TYPES,
  classifyObjectionEscalated,
} from './model';
import type { ZeroShotPipeline } from './model';
import { classifyObjection } from './rules';

/** Golden-пример: T0-правила не покрывают, модель относит верно (проверено смоуком). */
const GOLDEN = 'У нас на опытной площадке фитофтора уже появлялась';

function fakePipeline(label: string, score: number): ZeroShotPipeline {
  return async (_text, labels) => ({
    labels: [label, ...labels.filter((item) => item !== label)],
    scores: [score, ...labels.filter((item) => item !== label).map(() => Math.max(0, 1 - score))],
  });
}

describe('T0 → модель: эскалация возражения (слой 4)', () => {
  it('golden-пример: T0-правила не распознают — это граница для модели', () => {
    expect(classifyObjection(GOLDEN).type).toBe('не классифицировано');
  });

  it('модель срабатывает, когда T0 не распознал → локальный факт вне данных', async () => {
    const result = await classifyObjectionEscalated(
      GOLDEN,
      fakePipeline('локальный факт вне данных', 0.63),
    );
    expect(result.source).toBe('model');
    expect(result.type).toBe('локальный факт вне данных');
    expect(result.score).toBe(0.63);
    expect(result.override).toContain('автором и датой');
  });

  it('T0-правило срабатывает первым — модель не вызывается', async () => {
    let called = false;
    const spy: ZeroShotPipeline = async (_text, labels) => {
      called = true;
      return { labels: [labels[0] ?? ''], scores: [1] };
    };
    const result = await classifyObjectionEscalated('Освободим 100 делянок к весне', spy);
    expect(result.source).toBe('rules');
    expect(result.type).toBe('ресурсное ограничение');
    expect(called).toBe(false);
  });

  it('модель недоступна (null) — честно остаёмся на T0', async () => {
    const result = await classifyObjectionEscalated(GOLDEN, null);
    expect(result.source).toBe('rules');
    expect(result.type).toBe('не классифицировано');
  });

  it('низкая уверенность модели (< порога) — тип не принимаем', async () => {
    const first = OBJECTION_TYPES[0] ?? '';
    const result = await classifyObjectionEscalated(
      GOLDEN,
      fakePipeline(first, MIN_MODEL_SCORE - 0.1),
    );
    expect(result.source).toBe('rules');
    expect(result.type).toBe('не классифицировано');
  });

  it('zero-shot сам возвращает «не классифицировано» — абстенция, не форсим метку', async () => {
    const result = await classifyObjectionEscalated(
      'Просто сомневаюсь',
      fakePipeline('не классифицировано', 0.85),
    );
    expect(result.type).toBe('не классифицировано');
    expect(result.source).toBe('model');
    expect(result.matchedBy).toBe('model:не классифицировано');
  });

  it('zero-shot «не классифицировано» с низкой уверенностью — остаёмся на T0', async () => {
    const result = await classifyObjectionEscalated(
      'Просто сомневаюсь',
      fakePipeline('не классифицировано', 0.3),
    );
    expect(result.type).toBe('не классифицировано');
    expect(result.source).toBe('rules');
  });
});