/**
 * UX-30 — граф появления кнопок ассистента и реестр действий.
 *
 * Кнопки-входы в ассистента описываются одним массивом (единый источник правды)
 * и дедуплицируются по `id`: на шаге «Намерение агронома» вход один — инлайн-
 * форма; на остальных экранах — глобальная кнопка (FAB). Роль без доступа к
 * секции ASSISTANT не получает ни одного входа.
 */
import { canAccess, SECTIONS } from '@/auth/permissions';
import type { UserRole } from '@/auth/schema';
import type { AppTabId, JourneyStepId, ScenarioBranch } from './journey';
import { assistantWindowConfig } from './assistantWindow';
import type { AssistantMode } from './assistantWindow';

export interface AssistantAction {
  /** Уникальный ключ действия (дедуп по нему). */
  id: string;
  /** Видимая подпись кнопки. */
  label: string;
  /** Где появляется: глобальная плавающая кнопка или инлайн-форма намерения. */
  location: 'fab' | 'intent-inline';
  /** Режим, который открывает действие. */
  mode: AssistantMode;
}

export interface AssistantStateInput {
  tab: AppTabId;
  view: ScenarioBranch | null;
  step: JourneyStepId;
  role: UserRole | null;
}

/**
 * Входы в ассистента для текущего состояния (граф кнопок). Массив + дедуп по
 * `id`: ровно один вход намерения в любом состоянии (шаг «Намерение» — инлайн-
 * форма, иначе — FAB).
 */
export function assistantEntryPoints(state: AssistantStateInput): AssistantAction[] {
  if (state.role === null || !canAccess(state.role, SECTIONS.ASSISTANT)) return [];
  const raw: AssistantAction[] =
    state.tab === 'cjm' && state.step === 'intent' && state.view === 'discover'
      ? [
          {
            id: 'intent-inline',
            label: 'Разобрать намерение',
            location: 'intent-inline',
            mode: 'intent',
          },
        ]
      : [
          {
            id: 'assistant-fab',
            label: 'Ассистент',
            location: 'fab',
            mode: assistantWindowConfig(state.tab, state.view, state.step).mode,
          },
        ];
  const seen = new Set<string>();
  return raw.filter((action) => {
    if (seen.has(action.id)) return false;
    seen.add(action.id);
    return true;
  });
}

/**
 * Уникальные подписи кнопок-подсказок: обрезка, без пустых, без дублей
 * (порядок сохраняется). Защищает от одинаковых кнопок в чате ассистента.
 */
export function uniqueButtons(labels: readonly (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of labels) {
    const label = (raw ?? '').trim();
    if (label.length === 0 || seen.has(label)) continue;
    seen.add(label);
    out.push(label);
  }
  return out;
}
