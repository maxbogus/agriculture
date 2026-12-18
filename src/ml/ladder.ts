/** Compute-лестница (по образцу thefeelingsdiary ADR-002): WebGPU → WASM → правила. */
export type Tier = 'T0' | 'T1' | 'T2';

export interface DeviceSignals {
  hasWebGpu: boolean;
  deviceMemoryGb?: number | undefined;
  hardwareConcurrency?: number | undefined;
  saveData?: boolean | undefined;
  effectiveType?: string | undefined;
  benchmarkMs?: number | undefined;
}

export interface TierDecision {
  tier: Tier;
  reason: string;
}

/**
 * Выбрать ступень вычислений детерминированно.
 * - T0 — правила (0 КБ, без сети), безопасный фолбэк;
 * - T1 — WASM (лёгкая модель);
 * - T2 — WebGPU (fp16), только если устройство и бенчмарк позволяют.
 */
export function chooseTier(signals: DeviceSignals): TierDecision {
  if (signals.saveData) {
    return { tier: 'T0', reason: 'saveData: экономим трафик' };
  }
  if (signals.effectiveType === '2g' || signals.effectiveType === '3g') {
    return { tier: 'T0', reason: `медленная сеть (${signals.effectiveType})` };
  }
  if ((signals.deviceMemoryGb ?? 8) <= 4 || (signals.hardwareConcurrency ?? 8) < 4) {
    return { tier: 'T1', reason: 'слабое устройство: только лёгкая модель' };
  }
  if (signals.benchmarkMs !== undefined && signals.benchmarkMs > 250) {
    return { tier: 'T0', reason: 'микробенчмарк > 250 мс' };
  }
  if (
    signals.hasWebGpu &&
    signals.benchmarkMs !== undefined &&
    signals.benchmarkMs < 80
  ) {
    return { tier: 'T2', reason: 'WebGPU доступен, бенчмарк быстрый' };
  }
  return { tier: 'T1', reason: 'WASM (CPU)' };
}
