/**
 * Статус ML-режима (UX-6 / UX-16): строка режима, прогресс загрузки (role=status)
 * и ошибка (role=alert). Вынесено из App, чтобы проверять разметку без DOM.
 */
import type { MlAvailability } from '@/ml/client';
import { mlStatusLabel } from '@/ml/client';

export interface MlStatusProps {
  ml: MlAvailability;
  loading: boolean;
  error: string | null;
}

export function MlStatus({ ml, loading, error }: MlStatusProps) {
  return (
    <>
      <p className="ml">Режим: {mlStatusLabel(ml)}</p>
      {loading && (
        <p className="ml" role="status">
          Загрузка ML-модели…
        </p>
      )}
      {error !== null && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
