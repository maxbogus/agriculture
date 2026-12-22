/**
 * UX-30 — конечная машина состояний окна ассистента.
 *
 * Состояния: `closed` | `open { mode, contextKey }`. `contextKey` кодирует окно
 * (вкладка → ветка → шаг) и служит `key` окна: при смене контекста вложенное
 * состояние (карточка `matched`, история чата) сбрасывается — старая карточка не
 * «всплывает» в чужом режиме.
 */
import type { AssistantMode } from './assistantWindow';
import type { AppTabId, JourneyStepId, ScenarioBranch } from './journey';

export interface AssistantContext {
  tab: AppTabId;
  view: ScenarioBranch | null;
  step: JourneyStepId;
}

export type AssistantState =
  | { status: 'closed' }
  | { status: 'open'; mode: AssistantMode; contextKey: string };

export type AssistantEvent =
  | { type: 'toggle'; mode: AssistantMode; contextKey: string }
  | { type: 'close' }
  | { type: 'context'; mode: AssistantMode; contextKey: string };

export const INITIAL_ASSISTANT_STATE: AssistantState = { status: 'closed' };

/** Ключ контекста окна: меняется при смене вкладки/ветки/шага. */
export function assistantContextKey(context: AssistantContext): string {
  return `${context.tab}|${context.view ?? '-'}|${context.step}`;
}

/** Переходы FSM: toggle (открыть/закрыть), close, context (смена окна). */
export function assistantReducer(state: AssistantState, event: AssistantEvent): AssistantState {
  switch (event.type) {
    case 'toggle':
      if (state.status === 'open') return { status: 'closed' };
      return { status: 'open', mode: event.mode, contextKey: event.contextKey };
    case 'close':
      return state.status === 'closed' ? state : { status: 'closed' };
    case 'context':
      if (state.status !== 'open') return state;
      if (state.mode === event.mode && state.contextKey === event.contextKey) return state;
      return { status: 'open', mode: event.mode, contextKey: event.contextKey };
    default:
      return state;
  }
}
