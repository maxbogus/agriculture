import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MlStatus } from './MlStatus';

const base = { tier: 'T1' as const, available: false, note: 'x' };

describe('UX-16 — состояния ML-статуса', () => {
  it('базовый режим без «проверка…»', () => {
    const html = renderToStaticMarkup(<MlStatus ml={base} loading={false} error={null} />);
    expect(html).toContain('Режим: базовые правила. ML-модель не загружена');
    expect(html).not.toContain('проверка…');
  });

  it('загрузка — role=status с прогрессом', () => {
    const html = renderToStaticMarkup(<MlStatus ml={base} loading={true} error={null} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Загрузка ML-модели');
  });

  it('ошибка — role=alert', () => {
    const html = renderToStaticMarkup(
      <MlStatus ml={base} loading={false} error="T0-правила: модель недоступна" />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('модель недоступна');
  });
});
