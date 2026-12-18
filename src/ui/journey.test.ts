import { describe, expect, it } from 'vitest';
import type { UserRole } from '@/auth/schema';
import { JOURNEY_STEPS, visibleSteps } from './journey';

const idsOf = (role: UserRole | null): string[] => visibleSteps(role).map((step) => step.id);

describe('CJM journey steps', () => {
  it('всего 6 шагов в фиксированном порядке', () => {
    expect(JOURNEY_STEPS.map((step) => step.id)).toEqual([
      'scenario',
      'prioritize',
      'justify',
      'intent',
      'decision',
      'data',
    ]);
  });

  it('director видит все шаги', () => {
    expect(idsOf('director')).toEqual([
      'scenario',
      'prioritize',
      'justify',
      'intent',
      'decision',
      'data',
    ]);
  });

  it('breeder не видит шаг «Решение и журнал»', () => {
    expect(idsOf('breeder')).toEqual(['scenario', 'prioritize', 'justify', 'intent', 'data']);
  });

  it('platform-manager видит только Сценарий, Обоснование и Данные', () => {
    expect(idsOf('platform-manager')).toEqual(['scenario', 'justify', 'data']);
  });

  it('без роли доступен только шаг «Сценарий»', () => {
    expect(idsOf(null)).toEqual(['scenario']);
  });
});
