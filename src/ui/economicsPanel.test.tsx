import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { economicsReport } from '@/engine/economics';
import { discoverDirections, getProfile, prioritizePortfolio } from '@/engine/scenarios';
import { EconomicsPanel } from './EconomicsPanel';

const profile = getProfile('АгроГен');
const report = economicsReport(prioritizePortfolio(profile), discoverDirections(profile));

describe('UX-20 — экономика: нетто и кратность', () => {
  it('заголовок «Не потребуется при отказе», колонка «(×)», нетто-таблица, без % и двойного счёта', () => {
    const html = renderToStaticMarkup(<EconomicsPanel report={report} />);
    expect(html).toContain('Не потребуется при отказе');
    expect(html).not.toContain('Высвобождается отказами');
    expect(html).toContain('Делянок/свободных (×)');
    expect(html).not.toContain('% свободных');
    expect(html).toContain('Нетто: высвобождено − использовано');
    expect(html).toContain('0,95×'); // P03: 360/380
    expect(html).toContain('1.32'); // брутто = использовано (один ресурс)
  });
});
