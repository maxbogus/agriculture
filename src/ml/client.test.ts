import { describe, expect, it, vi } from 'vitest';
import { getZeroShotPipeline, loadInBrowserMl, mlStatusLabel } from './client';

const { mockEnv, pipelineCalls } = vi.hoisted(() => ({
  mockEnv: {
    allowRemoteModels: true,
    allowLocalModels: false,
    localModelPath: '',
    useBrowserCache: false,
  } as Record<string, unknown>,
  pipelineCalls: [] as Array<{ task: string; model: string; opts: unknown }>,
}));

vi.mock('@huggingface/transformers', () => ({
  env: mockEnv,
  pipeline: async (task: string, model: string, opts: unknown) => {
    pipelineCalls.push({ task, model, opts });
    return async () => ({ label: 'ok', score: 1 });
  },
}));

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

describe('ML-12 — загрузка модели из локальной статики', () => {
  it('loadInBrowserMl: allowLocalModels=true, allowRemoteModels=false, local_files_only', async () => {
    const result = await loadInBrowserMl();
    expect(result.available).toBe(true);
    expect(mockEnv.allowLocalModels).toBe(true);
    expect(mockEnv.allowRemoteModels).toBe(false);
    expect(mockEnv.useBrowserCache).toBe(true);
    expect(String(mockEnv.localModelPath)).toMatch(/models\/?$/);
    expect(pipelineCalls[0]).toMatchObject({
      task: 'zero-shot-classification',
      model: 'intent',
    });
    expect(pipelineCalls[0]?.opts).toMatchObject({ dtype: 'q8', local_files_only: true });
    expect(getZeroShotPipeline()).not.toBeNull();
  });
});
