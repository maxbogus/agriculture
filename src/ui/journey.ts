/**
 * Шаги CJM-путешествия по модулю приоритизации (для stepper-навигации).
 *
 * Шаг виден роли, если она имеет доступ хотя бы к одной его секции RBAC
 * (пустой список секций — шаг доступен всегда). Внутри шага недоступные блоки
 * дополнительно скрывает `RequireSection`.
 */
import { canAccess, SECTIONS } from '@/auth/permissions';
import type { SectionKey } from '@/auth/permissions';
import type { UserRole } from '@/auth/schema';

export type JourneyStepId =
  | 'scenario'
  | 'prioritize'
  | 'justify'
  | 'intent'
  | 'decision'
  | 'data';

export interface JourneyStep {
  id: JourneyStepId;
  /** Короткое название шага (подпись таба). */
  label: string;
  /** Этапы CJM, которые покрывает шаг (подсказка в прогрессе). */
  cjm: string;
  /** Секции RBAC, дающие доступ к шагу; пусто — шаг доступен всегда. */
  sections: readonly SectionKey[];
}

export const JOURNEY_STEPS: readonly JourneyStep[] = [
  { id: 'scenario', label: 'Сценарий', cjm: 'Сценарий', sections: [] },
  {
    id: 'prioritize',
    label: 'Приоритизация',
    cjm: 'Портфель / Подбор',
    sections: [SECTIONS.PORTFOLIO, SECTIONS.DISCOVER],
  },
  {
    id: 'justify',
    label: 'Обоснование',
    cjm: 'Проверка + Экономика',
    sections: [SECTIONS.DEPENDENCIES, SECTIONS.ECONOMICS],
  },
  {
    id: 'intent',
    label: 'Намерение агронома',
    cjm: 'Намерение агронома (распознавание)',
    sections: [SECTIONS.ASSISTANT],
  },
  {
    id: 'decision',
    label: 'Решение и журнал',
    cjm: 'Возражение + Решение + Экспорт',
    sections: [SECTIONS.JOURNAL_SAVE, SECTIONS.JOURNAL_OBJECTION, SECTIONS.JOURNAL_EXPORT],
  },
  {
    id: 'data',
    label: 'Данные и аудит',
    cjm: 'Возврат / справка',
    sections: [SECTIONS.DEFECTS, SECTIONS.ACCESS, SECTIONS.AUDIT],
  },
];

/** Видимые роли шаги CJM в фиксированном порядке. */
export function visibleSteps(role: UserRole | null): JourneyStep[] {
  return JOURNEY_STEPS.filter((step) => {
    if (step.sections.length === 0) return true;
    if (role === null) return false;
    return step.sections.some((section) => canAccess(role, section));
  });
}
