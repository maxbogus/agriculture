import { describe, expect, it } from 'vitest';
import { mlStatusLabel } from './client';

describe('mlStatusLabel (UX-6)', () => {
  it('без загрузки — базовые правила', () => {
    expect(mlStatusLabel({ tier: 'T1', available: false, note: 'x' })).toBe(
      'базовые правила (T0). ML-модель не загружена',
    );
  });

  it('загружена — backend по ступени', () => {
    expect(mlStatusLabel({ tier: 'T2', available: true, note: 'x' })).toBe('ML загружена (WebGPU)');
    expect(mlStatusLabel({ tier: 'T1', available: true, note: 'x' })).toBe('ML загружена (WASM)');
  });

  it('null — проверка', () => {
    expect(mlStatusLabel(null)).toBe('проверка…');
  });
});
