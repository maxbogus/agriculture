/**
 * Гард секции: роль без доступа видит «Доступ ограничен», а не данные.
 *
 * Аналог `RequireAccess` из `finance_academy`, адаптированный под секции
 * (в agriculture нет роутера). Просмотр доступной секции пишется в журнал.
 */
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { canAccess } from '@/auth/permissions';
import type { SectionKey } from '@/auth/permissions';

export interface RequireSectionProps {
  section: SectionKey;
  children: ReactNode;
}

export function RequireSection({ section, children }: RequireSectionProps) {
  const { role, recordAudit } = useAuth();
  const allowed = role !== null && canAccess(role, section);

  useEffect(() => {
    if (allowed) {
      void recordAudit('view', section);
    }
  }, [allowed, section, recordAudit]);

  if (!allowed) {
    return null;
  }

  return <>{children}</>;
}
