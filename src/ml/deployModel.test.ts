import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('ML-12 — веса выкладываются вместе со статикой (deploy.yml)', () => {
  const workflow = readFileSync('.github/workflows/deploy.yml', 'utf8');

  it('deploy.yml качает модель (ml-fetch) до сборки', () => {
    const fetchIndex = workflow.indexOf('ml-fetch');
    const buildIndex = workflow.indexOf('yarn build');
    expect(fetchIndex).toBeGreaterThan(-1);
    expect(buildIndex).toBeGreaterThan(-1);
    expect(fetchIndex).toBeLessThan(buildIndex);
  });
});
