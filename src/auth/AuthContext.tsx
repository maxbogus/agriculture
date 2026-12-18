/**
 * Сессия, роль и журнал доступа (React Context + IndexedDB).
 *
 * Без zustand/react-router (не в стеке проекта): контекст хранит `session` и
 * `auditEvents`, персист — в IndexedDB (`@/storage/authStore`). Пароль и его
 * хеш не персистятся.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { USERS } from '@/auth/accounts';
import { createAuditEvent } from '@/auth/audit';
import { verifyCredentials } from '@/auth/credentials';
import type { AuditAction, AuditEvent, AuthUser, Session, UserRole } from '@/auth/schema';
import { appendAuditEvent, listAuditEvents, loadSession, saveSession } from '@/storage/authStore';

const MAX_AUDIT_EVENTS = 200;

interface AuthContextValue {
  session: Session | null;
  user: AuthUser | null;
  role: UserRole | null;
  auditEvents: AuditEvent[];
  signIn: (login: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  recordAudit: (action: AuditAction, resource: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function prependEvent(events: AuditEvent[], event: AuditEvent): AuditEvent[] {
  return [event, ...events].slice(0, MAX_AUDIT_EVENTS);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadSession(), listAuditEvents()]).then(([storedSession, events]) => {
      if (cancelled) return;
      setSession(storedSession);
      setAuditEvents(events);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const user = useMemo<AuthUser | null>(
    () => (session === null ? null : (USERS[session.userId] ?? null)),
    [session],
  );
  const role = user?.role ?? null;

  const recordAudit = useCallback(
    async (action: AuditAction, resource: string) => {
      if (user === null) return;
      const event = createAuditEvent({ userId: user.id, role: user.role }, action, resource);
      await appendAuditEvent(event);
      setAuditEvents((prev) => prependEvent(prev, event));
    },
    [user],
  );

  const signIn = useCallback(async (login: string, password: string) => {
    const userId = await verifyCredentials(login, password);
    if (userId === null) return false;
    const nextSession: Session = { userId, startedAt: new Date().toISOString() };
    await saveSession(nextSession);
    setSession(nextSession);
    const account = USERS[userId];
    if (account !== undefined) {
      const event = createAuditEvent({ userId: account.id, role: account.role }, 'login', 'сессия');
      await appendAuditEvent(event);
      setAuditEvents((prev) => prependEvent(prev, event));
    }
    return true;
  }, []);

  const signOut = useCallback(async () => {
    if (user !== null) {
      const event = createAuditEvent({ userId: user.id, role: user.role }, 'logout', 'сессия');
      await appendAuditEvent(event);
      setAuditEvents((prev) => prependEvent(prev, event));
    }
    await saveSession(null);
    setSession(null);
  }, [user]);

  const value = useMemo<AuthContextValue>(
    () => ({ session, user, role, auditEvents, signIn, signOut, recordAudit }),
    [session, user, role, auditEvents, signIn, signOut, recordAudit],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth должен использоваться внутри AuthProvider');
  }
  return context;
}
