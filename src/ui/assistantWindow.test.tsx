import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getProfile } from '@/engine/scenarios';
import { AssistantChat } from './AssistantChat';
import { AssistantWindow } from './AssistantWindow';
import { GENERAL_HINT, assistantWindowConfig } from './assistantWindow';

describe('единый запуск ассистента: контекст окна', () => {
  it('Журнал → толкование решения', () => {
    const cfg = assistantWindowConfig('journal', null, 'prioritize');
    expect(cfg.mode).toBe('explain');
    expect(cfg.contextLabel).toBe('Журнал решений');
    expect(cfg.contextualHint).toBe('Объясни решение');
  });

  it('CJM · Намерение → режим намерения', () => {
    const cfg = assistantWindowConfig('cjm', 'discover', 'intent');
    expect(cfg.mode).toBe('intent');
    expect(cfg.contextLabel).toBe('Намерение агронома');
    expect(cfg.contextualHint).toBe('пшеница пораньше на Юге');
  });

  it('CJM · Портфель → толкование, Подбор → намерение', () => {
    expect(assistantWindowConfig('cjm', 'portfolio', 'prioritize').mode).toBe('explain');
    expect(assistantWindowConfig('cjm', 'discover', 'prioritize').mode).toBe('intent');
  });

  it('общий вопрос одинаков для всех окон', () => {
    expect(GENERAL_HINT).toBe('Что умеешь?');
  });
});

describe('единый запуск ассистента: окно с двумя подсказками', () => {
  it('AssistantChat показывает общий и контекстный вопрос', () => {
    const html = renderToStaticMarkup(
      <AssistantChat
        intro="Вступление"
        generalSuggestion={GENERAL_HINT}
        contextualSuggestion="пшеница пораньше на Юге"
      />,
    );
    expect(html).toContain('Что умеешь?');
    expect(html).toContain('пшеница пораньше на Юге');
  });

  it('AssistantWindow: подпись окна и закрытие', () => {
    const profile = getProfile('АгроГен');
    const cfg = assistantWindowConfig('journal', null, 'prioritize');
    const html = renderToStaticMarkup(
      <AssistantWindow
        profile={profile}
        mode={cfg.mode}
        context={{}}
        intro={cfg.intro}
        contextLabel={cfg.contextLabel}
        generalHint={GENERAL_HINT}
        contextualHint={cfg.contextualHint}
        onClose={() => {}}
      />,
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('Журнал решений');
    expect(html).toContain('Что умеешь?');
    expect(html).toContain('Объясни решение');
    expect(html).toContain('Закрыть');
  });
});
