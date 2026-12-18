import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { evaluateDirection } from '@/engine/ranking';
import { getProfile } from '@/engine/scenarios';
import { DirectionCard } from './DirectionCard';
import { JourneyStepper } from './JourneyStepper';
import type { JourneyStep } from './journey';

const steps: JourneyStep[] = [
  { id: 'prioritize', label: 'Приоритизация', cjm: '', sections: [] },
  { id: 'justify', label: 'Обоснование', cjm: '', sections: [] },
];

describe('UX-12 — доступность', () => {
  it('JourneyStepper: aria-label «Шаг N из M: label» на каждом шаге', () => {
    const html = renderToStaticMarkup(
      <JourneyStepper steps={steps} currentId="prioritize" onSelect={() => {}} />,
    );
    expect(html).toContain('aria-label="Шаг 1 из 2: Приоритизация"');
    expect(html).toContain('aria-label="Шаг 2 из 2: Обоснование"');
  });

  it('DirectionCard: section aria-labelledby, caption таблицы факторов, scope=col', () => {
    const evaluation = evaluateDirection('T004', 'ЦЧР', getProfile('АгроГен'));
    expect(evaluation).not.toBeNull();
    if (!evaluation) return;
    const html = renderToStaticMarkup(<DirectionCard evaluation={evaluation} />);
    expect(html).toContain('aria-labelledby="direction-T004-ЦЧР"');
    expect(html).toContain('<section class="card card--recommend"');
    expect(html).not.toContain('<article');
    expect(html).toContain('<caption>Вклад факторов для T004</caption>');
    expect(html).toContain('scope="col"');
  });
});
