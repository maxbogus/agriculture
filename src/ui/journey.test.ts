import { describe, expect, it } from 'vitest';
import type { UserRole } from '@/auth/schema';
import { APP_TABS, JOURNEY_STEPS, visibleSteps, visibleTabs } from './journey';
import type { ScenarioBranch } from './journey';

const stepIds = (role: UserRole | null, branch?: ScenarioBranch): string[] =>
  visibleSteps(role, branch).map((step) => step.id);
const tabIds = (role: UserRole | null): string[] => visibleTabs(role).map((tab) => tab.id);

describe('UX-26 — вкладки и плоские шаги CJM', () => {
  it('верхние вкладки: путь решения, Журнал, Доступы', () => {
    expect(APP_TABS.map((tab) => tab.id)).toEqual(['cjm', 'journal', 'access']);
    const pathTab = APP_TABS.find((tab) => tab.id === 'cjm');
    expect(pathTab?.label).toBe('Путь решения');
    expect(pathTab?.label).not.toBe('CJM');
  });

  it('шаги CJM: намерение (вход Подбора), приоритизация, обоснование, данные', () => {
    expect(JOURNEY_STEPS.map((step) => step.id)).toEqual([
      'intent',
      'prioritize',
      'justify',
      'data',
    ]);
  });

  it('director: в Подборе намерение первым, в Портфеле его нет', () => {
    expect(stepIds('director', 'discover')).toEqual(['intent', 'prioritize', 'justify', 'data']);
    expect(stepIds('director', 'portfolio')).toEqual(['prioritize', 'justify', 'data']);
  });

  it('breeder видит намерение и приоритизацию, но не Журнал и не Доступы', () => {
    expect(stepIds('breeder', 'discover')).toEqual(['intent', 'prioritize', 'justify', 'data']);
    expect(tabIds('breeder')).toEqual(['cjm']);
  });

  it('platform-manager: только Обоснование и Данные; вкладки CJM и Доступы', () => {
    expect(stepIds('platform-manager')).toEqual(['justify', 'data']);
    expect(tabIds('platform-manager')).toEqual(['cjm', 'access']);
  });

  it('director видит Путь решения и Журнал; Доступы — только менеджеру платформы (UX-32)', () => {
    expect(tabIds('director')).toEqual(['cjm', 'journal']);
  });

  it('без роли — только вкладка CJM, шагов нет', () => {
    expect(tabIds(null)).toEqual(['cjm']);
    expect(stepIds(null)).toEqual([]);
  });
});
