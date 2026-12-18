import { describe, expect, it } from 'vitest';
import { AUDIT_ACTION_LABELS, createAuditEvent } from './audit';

describe('audit', () => {
  it('createAuditEvent собирает событие с автором, ролью и временем', () => {
    const event = createAuditEvent(
      { userId: 'user-director', role: 'director' },
      'login',
      'сессия',
      '2026-12-18T10:00:00.000Z',
    );
    expect(event.userId).toBe('user-director');
    expect(event.role).toBe('director');
    expect(event.action).toBe('login');
    expect(event.resource).toBe('сессия');
    expect(event.at).toBe('2026-12-18T10:00:00.000Z');
    expect(event.id.startsWith('aud-')).toBe(true);
  });

  it('у каждого действия есть человекочитаемая метка', () => {
    expect(Object.keys(AUDIT_ACTION_LABELS)).toEqual(['login', 'logout', 'view', 'save', 'export']);
  });
});
