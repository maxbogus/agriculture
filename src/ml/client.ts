/**
 * In-browser ML (transformers.js) — эскалация для непокрытых T0-входов.
 *
 * Задача — `zero-shot-classification` (сопоставление свободного текста с нашим
 * закрытым набором меток), а не сентимент. Веса в git не хранятся (`models/` в
 * .gitignore) и отдаются только со своего origin (`allowRemoteModels = false`);
 * каталог `public/models/intent/` наполняет `make ml-fetch`. По умолчанию
 * работает T0-правила (`rules.ts`); тяжёлая модель грузится только по явному
 * согласию пользователя (`loadInBrowserMl`), иначе честно деградируем к T0.
 */
import { chooseTier } from './ladder';
import type { DeviceSignals, Tier } from './ladder';
import type { ZeroShotPipeline } from './model';

/** Алиас каталога модели в `public/models/` (см. models.manifest.json). */
export const MODEL_ID = 'intent';

let zeroShotPipeline: ZeroShotPipeline | null = null;

/** Загруженный zero-shot pipeline или null (модель не загружена). */
export function getZeroShotPipeline(): ZeroShotPipeline | null {
  return zeroShotPipeline;
}

export interface MlAvailability {
  tier: Tier;
  available: boolean;
  note: string;
}

/** Человекочитаемый статус ML-режима для шапки (UX-6). */
export function mlStatusLabel(ml: MlAvailability | null): string {
  if (!ml) return 'базовые правила. ML-модель не загружена';
  if (ml.available) {
    return 'ML-модель загружена в браузере';
  }
  return 'базовые правила. ML-модель не загружена';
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
    // ML-12: веса — только со своего origin и только локально. Без allowLocalModels
    // transformers.js считает обе опции выключенными и падает
    // («both local and remote models are disabled»).
    transformers.env.allowRemoteModels = false;
    transformers.env.allowLocalModels = true;
    transformers.env.localModelPath = `${import.meta.env.BASE_URL}models/`;
    transformers.env.useBrowserCache = true;
    const pipe = await transformers.pipeline('zero-shot-classification', MODEL_ID, {
      dtype: 'q8',
      local_files_only: true,
    });
    zeroShotPipeline = pipe as unknown as ZeroShotPipeline;
    return { tier: decision.tier, available: true, note: 'модель загружена в браузере' };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    zeroShotPipeline = null;
    return {
      tier: 'T0',
      available: false,
      note: `T0-правила: модель недоступна (${message})`,
    };
  }
}
