/**
 * Контекст окна для плавающего ассистента (UX-26, доработка «единый запуск»).
 *
 * Ассистент один и плавает поверх личного кабинета; приложение сообщает ему
 * «окно», из которого он запущен (вкладка → ветка → шаг), а он подбирает:
 * режим (намерение → пара каталога / толкование решения), вступление,
 * подпись окна и вопрос-подсказку, привязанный к этому окну.
 *
 * Общий вопрос-подсказка один для всех окон (`GENERAL_HINT`); второй зависит
 * от окна (`contextualHint`). Функция чистая — её проверяет vitest.
 */
import type { AppTabId, JourneyStepId, ScenarioBranch } from './journey';

export type AssistantMode = 'intent' | 'explain';

export interface AssistantWindowConfig {
  /** Режим разбора: намерение агронома (→ карточка) или толкование решения. */
  mode: AssistantMode;
  /** Вступление бота в этом окне. */
  intro: string;
  /** Подпись окна, к которому привязан ассистент (видна в шапке). */
  contextLabel: string;
  /** Вопрос-подсказка, привязанный к окну. */
  contextualHint: string;
}

/** Общий вопрос-подсказка — одинаков для всех окон. */
export const GENERAL_HINT = 'Что умеешь?';

const INTENT_INTRO =
  'Опишите намерение агронома словами — например: «пшеница пораньше на Юге». Ассистент переведёт его в пару каталога и покажет эффект и конфликт.';
const EXPLAIN_INTRO =
  'Спросите «объясни решение» или «почему T006 отклонён?». Числа беру из расчёта, не придумываю.';
const INTENT_HINT = 'пшеница пораньше на Юге';
const EXPLAIN_HINT = 'Объясни решение';

/**
 * Подобрать режим, вступление, подпись окна и вопрос-подсказку по окну,
 * из которого запущен ассистент.
 */
export function assistantWindowConfig(
  tab: AppTabId,
  view: ScenarioBranch | null,
  stepId: JourneyStepId,
): AssistantWindowConfig {
  if (tab === 'journal') {
    return {
      mode: 'explain',
      intro: EXPLAIN_INTRO,
      contextLabel: 'Журнал решений',
      contextualHint: EXPLAIN_HINT,
    };
  }
  if (tab === 'access') {
    return {
      mode: 'explain',
      intro: EXPLAIN_INTRO,
      contextLabel: 'Доступы',
      contextualHint: EXPLAIN_HINT,
    };
  }
  // Вкладка CJM: окно определяется шагом и веткой сценария.
  if (stepId === 'intent') {
    return {
      mode: 'intent',
      intro: INTENT_INTRO,
      contextLabel: 'Намерение агронома',
      contextualHint: INTENT_HINT,
    };
  }
  if (stepId === 'prioritize') {
    if (view === 'discover') {
      return {
        mode: 'intent',
        intro: INTENT_INTRO,
        contextLabel: 'Подбор',
        contextualHint: INTENT_HINT,
      };
    }
    return {
      mode: 'explain',
      intro: EXPLAIN_INTRO,
      contextLabel: 'Приоритизация портфеля',
      contextualHint: EXPLAIN_HINT,
    };
  }
  if (stepId === 'justify') {
    return {
      mode: 'explain',
      intro: EXPLAIN_INTRO,
      contextLabel: 'Обоснование',
      contextualHint: EXPLAIN_HINT,
    };
  }
  // stepId === 'data'
  return {
    mode: 'explain',
    intro: EXPLAIN_INTRO,
    contextLabel: 'Данные',
    contextualHint: EXPLAIN_HINT,
  };
}
