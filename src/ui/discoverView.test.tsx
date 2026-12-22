import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildPlan } from '@/engine/plan';
import { discoverDirections, getProfile } from '@/engine/scenarios';
import { DiscoverView } from './DiscoverView';

describe('RS-1 — «Подбор» малого центра: пустой выполнимый список объяснён числом', () => {
  const sibir = getProfile('Сибирь');
  const result = discoverDirections(sibir);
  const plan = buildPlan([...result.recommended, ...result.deferred], sibir);
  const html = renderToStaticMarkup(
    <DiscoverView result={result} plan={plan} showMoney={false} />,
  );

  it('empty-state: минимальная потребность 200 при 120 свободных + «не имеет смысла»', () => {
    expect(html).toContain('минимальная потребность — 200 делянок при 120 свободных');
    expect(html).toContain('не имеет смысла');
  });
});
