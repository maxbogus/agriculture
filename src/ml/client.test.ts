import { describe, expect, it } from 'vitest';
import { mlStatusLabel } from './client';

describe('mlStatusLabel (UX-6)', () => {
  it('без загрузки — базовые правила (без жаргона)', () => {
    expect(mlStatusLabel({ tier: 'T1', available: false, note: 'x' })).toBe(
      'базовые правила. ML-модель не загружена',
    );
  });

  it('загружена — человекочитаемо, без «WASM/WebGPU»', () => {
    expect(mlStatusLabel({ tier: 'T2', available: true, note: 'x' })).toBe(
      'ML-модель загружена в браузере',
    );
    expect(mlStatusLabel({ tier: 'T1', available: true, note: 'x' })).toBe(
      'ML-модель загружена в браузере',
    );
  });

  it('null — базовые правила, без «проверка…»', () => {
    expect(mlStatusLabel(null)).toBe('базовые правила. ML-модель не загружена');
  });
});
