import { describe, expect, it } from 'vitest';
import {
  INITIAL_ASSISTANT_STATE,
  assistantContextKey,
  assistantReducer,
} from './assistantState';
import type { AssistantState } from './assistantState';

const ctxA = assistantContextKey({ tab: 'cjm', view: 'portfolio', step: 'prioritize' });
const ctxB = assistantContextKey({ tab: 'journal', view: null, step: 'prioritize' });

describe('UX-30 — FSM окна ассистента', () => {
  it('closed → toggle → open(mode, contextKey)', () => {
    const next = assistantReducer(INITIAL_ASSISTANT_STATE, {
      type: 'toggle',
      mode: 'explain',
      contextKey: ctxA,
    });
    expect(next).toEqual({ status: 'open', mode: 'explain', contextKey: ctxA });
  });

  it('open → toggle → closed', () => {
    const open: AssistantState = { status: 'open', mode: 'explain', contextKey: ctxA };
    expect(
      assistantReducer(open, { type: 'toggle', mode: 'explain', contextKey: ctxA }),
    ).toEqual({ status: 'closed' });
  });

  it('context меняет ключ/режим открытого окна (сброс содержимого по key)', () => {
    const open: AssistantState = { status: 'open', mode: 'explain', contextKey: ctxA };
    const next = assistantReducer(open, { type: 'context', mode: 'intent', contextKey: ctxB });
    expect(next).toEqual({ status: 'open', mode: 'intent', contextKey: ctxB });
  });

  it('context в closed — no-op (остаётся closed)', () => {
    expect(
      assistantReducer(INITIAL_ASSISTANT_STATE, {
        type: 'context',
        mode: 'intent',
        contextKey: ctxB,
      }),
    ).toBe(INITIAL_ASSISTANT_STATE);
  });

  it('close из open → closed; close из closed — тот же объект (без лишнего рендера)', () => {
    const open: AssistantState = { status: 'open', mode: 'intent', contextKey: ctxB };
    expect(assistantReducer(open, { type: 'close' })).toEqual({ status: 'closed' });
    expect(assistantReducer(INITIAL_ASSISTANT_STATE, { type: 'close' })).toBe(
      INITIAL_ASSISTANT_STATE,
    );
  });

  it('context с тем же ключом/режимом возвращает тот же state', () => {
    const open: AssistantState = { status: 'open', mode: 'explain', contextKey: ctxA };
    expect(
      assistantReducer(open, { type: 'context', mode: 'explain', contextKey: ctxA }),
    ).toBe(open);
  });
});
