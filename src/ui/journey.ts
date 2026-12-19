/**
 * Навигация личного кабинета (UX-26): верхние вкладки CJM / Журнал / Доступы
 * и плоский список задач внутри CJM (без ложного мастера).
 *
 * Шаг виден роли, если она имеет доступ хотя бы к одной его секции RBAC
 * (пустой список секций — шаг доступен всегда). Шаг с `branch` показывается
 * только в соответствующей ветке сценария: «Намерение агронома» — вход
 * ветки «Подбор».
 */
import { canAccess, SECTIONS } from '@/auth/permissions';
import type { SectionKey } from '@/auth/permissions';
import type { UserRole } from '@/auth/schema';

/** Верхнеуровневые вкладки личного кабинета. */
export type AppTabId = 'cjm' | 'journal' | 'access';

export interface AppTab {
  id: AppTabId;
  label: string;
  /** Секции RBAC, дающие доступ к вкладке; пусто — вкладка доступна всегда. */
  sections: readonly SectionKey[];
}

export const APP_TABS: readonly AppTab[] = [
  { id: 'cjm', label: 'Путь решения', sections: [] },
  {
    id: 'journal',
    label: 'Журнал',
    sections: [SECTIONS.JOURNAL_SAVE, SECTIONS.JOURNAL_OBJECTION, SECTIONS.JOURNAL_EXPORT],
  },
  { id: 'access', label: 'Доступы', sections: [SECTIONS.ACCESS, SECTIONS.AUDIT] },
];

/** Видимые роли верхние вкладки. */
export function visibleTabs(role: UserRole | null): AppTab[] {
  return APP_TABS.filter((tab) => {
    if (tab.sections.length === 0) return true;
    if (role === null) return false;
    return tab.sections.some((section) => canAccess(role, section));
  });
}

/** Ветка сценария: «Портфель» или «Подбор». */
export type ScenarioBranch = 'portfolio' | 'discover';

export type JourneyStepId = 'intent' | 'prioritize' | 'justify' | 'data';

export interface JourneyStep {
  id: JourneyStepId;
  /** Короткое название шага (подпись задачи). */
  label: string;
  /** Этапы CJM, которые покрывает шаг (подсказка). */
  cjm: string;
  /** Секции RBAC, дающие доступ к шагу; пусто — шаг доступен всегда. */
  sections: readonly SectionKey[];
  /** Шаг только для указанной ветки сценария (иначе — общий). */
  branch?: ScenarioBranch;
}

export const JOURNEY_STEPS: readonly JourneyStep[] = [
  {
    id: 'intent',
    label: 'Намерение агронома',
    cjm: 'Намерение агронома (распознавание)',
    sections: [SECTIONS.ASSISTANT],
    branch: 'discover',
  },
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
    id: 'data',
    label: 'Данные',
    cjm: 'Возврат / справка',
    sections: [SECTIONS.DEFECTS],
  },
];

/** Видимые роли шаги CJM в порядке процесса (с учётом ветки сценария). */
export function visibleSteps(role: UserRole | null, branch?: ScenarioBranch): JourneyStep[] {
  return JOURNEY_STEPS.filter((step) => {
    if (step.branch !== undefined && step.branch !== branch) return false;
    if (step.sections.length === 0) return true;
    if (role === null) return false;
    return step.sections.some((section) => canAccess(role, section));
  });
}
