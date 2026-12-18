import { describe, expect, it } from 'vitest';
import { chooseTier } from './ladder';

describe('compute-лестница', () => {
  it('saveData → T0 (правила)', () => {
    expect(chooseTier({ hasWebGpu: true, saveData: true }).tier).toBe('T0');
  });

  it('медленная сеть 3g → T0', () => {
    expect(chooseTier({ hasWebGpu: false, effectiveType: '3g' }).tier).toBe('T0');
  });

  it('слабое устройство (≤4 ГБ / <4 ядер) → T1', () => {
    expect(chooseTier({ hasWebGpu: true, deviceMemoryGb: 4 }).tier).toBe('T1');
    expect(chooseTier({ hasWebGpu: true, hardwareConcurrency: 2 }).tier).toBe('T1');
  });

  it('медленный бенчмарк > 250 мс → T0', () => {
    expect(chooseTier({ hasWebGpu: true, benchmarkMs: 400 }).tier).toBe('T0');
  });

  it('WebGPU + быстрый бенчмарк < 80 мс → T2', () => {
    expect(chooseTier({ hasWebGpu: true, benchmarkMs: 50 }).tier).toBe('T2');
  });

  it('нет WebGPU → T1 (WASM)', () => {
    expect(chooseTier({ hasWebGpu: false, benchmarkMs: 50 }).tier).toBe('T1');
  });
});
