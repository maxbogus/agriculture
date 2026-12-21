import { describe, expect, it } from 'vitest';
import { determinismScore, measureDeterminism } from './determinism';

describe('детерминизм (ML-06)', () => {
  it('стабильный классификатор → agreementRate 1, flaky пуст, score 4', async () => {
    const result = await measureDeterminism(async () => 'оспаривание данных', ['a', 'b'], 3);
    expect(result.agreementRate).toBe(1);
    expect(result.flaky).toEqual([]);
    expect(result.runs).toBe(3);
    expect(determinismScore(result.agreementRate)).toBe(4);
  });

  it('мерцающий классификатор ловится в flaky и понижает score', async () => {
    let flips = 0;
    const result = await measureDeterminism(
      async () => {
        flips += 1;
        return flips % 2 === 1 ? 'a' : 'b';
      },
      ['x'],
      2,
    );
    expect(result.agreementRate).toBe(0);
    expect(result.flaky).toEqual(['x']);
    expect(determinismScore(result.agreementRate)).toBe(0);
  });

  it('пустой набор входов → agreementRate 1', async () => {
    const result = await measureDeterminism(async () => 'a', [], 2);
    expect(result.agreementRate).toBe(1);
  });
});
