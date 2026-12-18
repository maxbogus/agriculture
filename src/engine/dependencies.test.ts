import { describe, expect, it } from 'vitest';
import { transparentDependencies } from './dependencies';

const deps = transparentDependencies();
const maturity = deps.find((item) => item.key === 'maturity-season');
const drought = deps.find((item) => item.key === 'drought-index');

describe('прозрачные зависимости (reqs.md §5)', () => {
  it('скороспелость ↔ длина сезона: 13 пар, r ≈ −0.988', () => {
    expect(maturity?.pairs).toBe(13);
    expect(maturity?.correlation).toBeCloseTo(-0.988, 2);
    expect(maturity?.traitIds).toEqual(['T006', 'T014', 'T020']);
  });

  it('засухоустойчивость ↔ индекс засухи: 21 пара, r ≈ +0.912', () => {
    expect(drought?.pairs).toBe(21);
    expect(drought?.correlation).toBeCloseTo(0.912, 2);
    expect(drought?.traitIds).toEqual(['T002', 'T009', 'T015', 'T022', 'T030']);
  });
});
