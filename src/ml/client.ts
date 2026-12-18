/**
 * In-browser ML (transformers.js) — эскалация для непокрытых T0-входов.
 *
 * Веса моделей в git не хранятся (`models/` в .gitignore) и отдаются только со
 * своего origin (`allowRemoteModels = false`). По умолчанию работает T0-правила
 * (`rules.ts`); тяжёлая модель грузится только по явному согласию пользователя
 * (`loadInBrowserMl`), иначе честно деградируем к T0.
 */
import { chooseTier } from './ladder';
import type { DeviceSignals, Tier } from './ladder';

export interface MlAvailability {
  tier: Tier;
  available: boolean;
  note: string;
}

/** Человекочитаемый статус ML-режима для шапки (UX-6). */
export function mlStatusLabel(ml: MlAvailability | null): string {
  if (!ml) return 'проверка…';
  if (ml.available) {
    const backend = ml.tier === 'T2' ? 'WebGPU' : ml.tier === 'T1' ? 'WASM' : 'правила';
    return `ML загружена (${backend})`;
  }
  return 'базовые правила (T0). ML-модель не загружена';
}

function deviceSignals(): DeviceSignals {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const hasWebGpu = !!nav && 'gpu' in nav;
  const withMemory = nav as unknown as { deviceMemory?: number } | undefined;
  const withConnection = nav as unknown as
    | { connection?: { saveData?: boolean; effectiveType?: string } }
    | undefined;
  return {
    hasWebGpu,
    deviceMemoryGb: withMemory?.deviceMemory,
    hardwareConcurrency: nav?.hardwareConcurrency,
    saveData: withConnection?.connection?.saveData,
    effectiveType: withConnection?.connection?.effectiveType,
  };
}

/** Лёгкая проверка ступени без загрузки весов (можно вызывать на старте). */
export function detectMlTier(): MlAvailability {
  const decision = chooseTier(deviceSignals());
  return {
    tier: decision.tier,
    available: false,
    note: `ступень ${decision.tier} (${decision.reason}); веса не загружены — работает T0`,
  };
}

/** Загрузить модель (по согласию пользователя); при отказе — T0-фолбэк. */
export async function loadInBrowserMl(): Promise<MlAvailability> {
  const decision = chooseTier(deviceSignals());
  if (decision.tier === 'T0') {
    return { tier: 'T0', available: false, note: `T0-правила: ${decision.reason}` };
  }
  try {
    const transformers = await import('@huggingface/transformers');
    transformers.env.allowRemoteModels = false;
    transformers.env.localModelPath = `${import.meta.env.BASE_URL}models`;
    await transformers.pipeline('text-classification', 'mood');
    return { tier: decision.tier, available: true, note: 'модель загружена в браузере' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      tier: 'T0',
      available: false,
      note: `T0-правила: модель недоступна (${message})`,
    };
  }
}
