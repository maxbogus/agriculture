import { describe, expect, it } from 'vitest';
import type { AppTabId, JourneyStepId, ScenarioBranch } from './journey';
import { assistantEntryPoints, uniqueButtons } from './assistantActions';

const TABS: AppTabId[] = ['cjm', 'journal', 'access'];
const VIEWS: (ScenarioBranch | null)[] = ['portfolio', 'discover', null];
const STEPS: JourneyStepId[] = ['intent', 'prioritize', 'justify', 'data'];

describe('UX-30 — граф кнопок ассистента (assistantEntryPoints)', () => {
  it('G1: роль без ASSISTANT (platform-manager, null) не получает входов', () => {
    for (const role of ['platform-manager', null] as const) {
      for (const tab of TABS) {
        for (const view of VIEWS) {
          for (const step of STEPS) {
            expect(assistantEntryPoints({ tab, view, step, role })).toEqual([]);
          }
        }
      }
    }
  });

  it('G1: роль с ASSISTANT получает ровно один вход в любом состоянии (нет дублей)', () => {
    for (const role of ['director', 'breeder'] as const) {
      for (const tab of TABS) {
        for (const view of VIEWS) {
          for (const step of STEPS) {
            const entries = assistantEntryPoints({ tab, view, step, role });
            expect(entries).toHaveLength(1);
            const ids = entries.map((entry) => entry.id);
            expect(new Set(ids).size).toBe(ids.length);
          }
        }
      }
    }
  });

  it('шаг «Намерение» (discover) — только инлайн-форма, без FAB (дубля нет)', () => {
    const entries = assistantEntryPoints({
      tab: 'cjm',
      view: 'discover',
      step: 'intent',
      role: 'director',
    });
    expect(entries.map((entry) => entry.location)).toEqual(['intent-inline']);
    expect(entries[0]?.mode).toBe('intent');
  });

  it('остальные экраны — только FAB', () => {
    const onPrioritize = assistantEntryPoints({
      tab: 'cjm',
      view: 'portfolio',
      step: 'prioritize',
      role: 'director',
    });
    expect(onPrioritize.map((entry) => entry.location)).toEqual(['fab']);
    expect(onPrioritize[0]?.mode).toBe('explain');
    const onJournal = assistantEntryPoints({
      tab: 'journal',
      view: null,
      step: 'prioritize',
      role: 'director',
    });
    expect(onJournal.map((entry) => entry.location)).toEqual(['fab']);
  });
});

describe('UX-30 — uniqueButtons (дедуп кнопок-подсказок)', () => {
  it('убирает дубли, пустые и обрезает пробелы (порядок сохраняется)', () => {
    expect(uniqueButtons(['Что умеешь?', 'Что умеешь?', '  ', undefined, null])).toEqual([
      'Что умеешь?',
    ]);
    expect(uniqueButtons(['a', ' b ', 'a', 'b'])).toEqual(['a', 'b']);
    expect(uniqueButtons([])).toEqual([]);
  });
});
