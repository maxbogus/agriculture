import { describe, expect, it } from 'vitest';
import { buildDecision } from '@/engine/journal';
import type { DirectionEvaluation } from '@/engine/ranking';
import { getProfile, prioritizePortfolio } from '@/engine/scenarios';
import { classifyMessage, explainDecision, replyForIntent, respond } from './assistant';

describe('чат-ассистент: намерение → пара (T0)', () => {
  it('«пшеница пораньше на Юге» → T006 × ЮГ с конфликтом', () => {
    const reply = replyForIntent('пшеница пораньше на Юге');
    expect(reply.match?.traitId).toBe('T006');
    expect(reply.match?.regionCode).toBe('ЮГ');
    expect(reply.match?.conflict).toBe(true);
    expect(reply.text).toContain('T006');
    expect(reply.text).toContain('Конфликт');
  });

  it('неоднозначное намерение просит культуру', () => {
    const reply = replyForIntent('успеть убрать до августовских суховеев');
    expect(reply.match?.traitId).toBeNull();
    expect(reply.text).toContain('культуру');
    expect(reply.suggestions.length).toBeGreaterThan(0);
  });

  it('признак без региона просит регион', () => {
    const reply = replyForIntent('подсолнечник заразиха');
    expect(reply.match?.traitId).toBe('T008');
    expect(reply.match?.regionCode).toBeNull();
    expect(reply.text).toContain('регион');
  });

  it('классификация сообщения', () => {
    expect(classifyMessage('почему T006 отклонён?')).toBe('explain');
    expect(classifyMessage('что умеешь?')).toBe('help');
    expect(classifyMessage('пшеница пораньше на Юге')).toBe('intent');
    expect(classifyMessage('абракадабра')).toBe('fallback');
  });
});

describe('чат-ассистент: толкование решения', () => {
  const agrohen = getProfile('АгроГен');
  const result = prioritizePortfolio(agrohen);
  const evaluations = result.orders
    .map((item) => item.evaluation)
    .filter((item): item is DirectionEvaluation => item !== null);
  const decision = buildDecision({
    profile: agrohen,
    evaluations,
    declaredCapacity: result.declaredCapacity,
    regions: ['ПВЛ', 'ЦЧР', 'ЮГ'],
    portfolioOrderIds: result.orders.map((item) => item.order.orderId),
    now: '2026-12-18T00:00:00.000Z',
  });

  it('объясняет решение по позициям', () => {
    const text = explainDecision(decision);
    expect(text).toContain('T006');
    expect(text).toContain('Отклонено');
  });

  it('отвечает на «почему T006»', () => {
    const reply = respond('почему T006 отклонён?', { decision });
    expect(reply.intent).toBe('explain');
    expect(reply.text).toContain('T006');
    expect(reply.text).toContain('потеря потенциала');
  });

  it('без решения честно сообщает', () => {
    const reply = respond('объясни решение', {});
    expect(reply.intent).toBe('explain');
    expect(reply.text).toContain('нечего');
  });
});
