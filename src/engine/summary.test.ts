import { describe, expect, it } from 'vitest';
import { economicsReport } from './economics';
import { discoverDirections, getProfile, prioritizePortfolio } from './scenarios';
import { managerSummaryMarkdown } from './summary';

describe('UX-23 — сводка менеджера', () => {
  it('подпись «Клиент: … (демо)», агрегаты, без сырых данных', () => {
    const profile = getProfile('АгроГен');
    const economics = economicsReport(prioritizePortfolio(profile), discoverDirections(profile));
    const md = managerSummaryMarkdown({
      clientLabel: 'АгроГен',
      economics,
      defectsCount: 5,
      dependenciesCount: 2,
    });
    expect(md).toContain('Клиент: АгроГен (демо)');
    expect(md).toContain('Дефекты данных: 5');
    expect(md).toContain('Прозрачные зависимости: 2');
    expect(md).not.toContain('protocol');
    expect(md).not.toMatch(/P0\d/);
  });
});
