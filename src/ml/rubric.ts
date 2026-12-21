/**
 * Оценочная шкала сравнения «local ML» vs «PlusVibe» — адаптация методики
 * mock DS №1 (`career/mock_sobes/Богуславский Максим/Собеседование_1/`):
 * двуслойная структура (качество 50% + операционные свойства 50%), шкала
 * компетенций 0–4, пороги грейда, жёсткие гейты и шкала реакции на ловушку.
 *
 * Числа — стенд-ин, не приговор продукту: они нужны, чтобы сравнить две
 * реализации ассистента на одном эталоне и обосновать выбор.
 */

export type Score04 = 0 | 1 | 2 | 3 | 4;

export interface Competency {
  key: string;
  label: string;
  weight: number;
}

/** Слой 1 — качество ответа (аналог Theory). Сумма весов = 1. */
export const LAYER1_COMPETENCIES: readonly Competency[] = [
  { key: 'intent', label: 'P0 basics: намерение → пара каталога', weight: 0.3 },
  { key: 'objection', label: 'P0 econ: возражение → тип', weight: 0.2 },
  { key: 'traps', label: 'P1 ловушки: T0-miss / конфликт', weight: 0.25 },
  { key: 'abstain', label: 'P1 покрытие: шум → «не классифицировано»', weight: 0.25 },
];

/** Слой 2 — операционные свойства (аналог Live-coding). Сумма весов = 1. */
export const LAYER2_COMPETENCIES: readonly Competency[] = [
  { key: 'latency', label: 'Латентность (p95)', weight: 0.25 },
  { key: 'cost', label: 'Стоимость', weight: 0.25 },
  { key: 'determinism', label: 'Детерминизм', weight: 0.25 },
  { key: 'privacy', label: 'Приватность / контур', weight: 0.25 },
];

export const LAYER1_WEIGHT = 0.5;
export const LAYER2_WEIGHT = 0.5;

/** Привести число к шкале 0–4 (округление до целого в границах). */
export function clamp04(value: number): Score04 {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 4) return 4;
  return Math.round(value) as Score04;
}

/** Взвешенное среднее компетенций слоя (0–4); сумма весов нормируется. */
export function layerScore(
  scores: Record<string, number>,
  competencies: readonly Competency[],
): number {
  let total = 0;
  let weightSum = 0;
  for (const competency of competencies) {
    const raw = scores[competency.key];
    if (raw === undefined) continue;
    total += clamp04(raw) * competency.weight;
    weightSum += competency.weight;
  }
  if (weightSum === 0) return 0;
  return Math.round((total / weightSum) * 100) / 100;
}

/** Итог = 0.5 × слой1 + 0.5 × слой2 (0–4). */
export function totalScore(layer1: number, layer2: number): number {
  return Math.round((LAYER1_WEIGHT * layer1 + LAYER2_WEIGHT * layer2) * 100) / 100;
}

export type Grade = 'Junior' | 'Middle' | 'Middle+' | 'Senior';

/** Пороги грейда из методики: <1.5 · 1.5–2.2 · 2.2–2.8 · ≥2.8. */
export function gradeOf(total: number): Grade {
  if (total < 1.5) return 'Junior';
  if (total < 2.2) return 'Middle';
  if (total < 2.8) return 'Middle+';
  return 'Senior';
}

export interface GateInput {
  layer1: number;
  layer2: number;
  intent: number;
  objection: number;
  privacy: number;
  determinism: number;
}

export interface GateResult {
  passed: boolean;
  reasons: string[];
}

/**
 * Жёсткие гейты «Senior = годен в прод» (адаптация Senior-гейтов методики):
 * оба слоя ≥ 3.0, P0-компетенции ≥ 3, приватность и детерминизм = 4.
 */
export function seniorGate(input: GateInput): GateResult {
  const reasons: string[] = [];
  if (input.layer1 < 3) reasons.push(`слой1 ${input.layer1} < 3.0`);
  if (input.layer2 < 3) reasons.push(`слой2 ${input.layer2} < 3.0`);
  if (input.intent < 3) reasons.push(`P0 basics (намерение) ${input.intent} < 3`);
  if (input.objection < 3) reasons.push(`P0 econ (возражение) ${input.objection} < 3`);
  if (input.privacy < 4) reasons.push(`приватность ${input.privacy} < 4 (данные покидают контур)`);
  if (input.determinism < 4) reasons.push(`детерминизм ${input.determinism} < 4`);
  return { passed: reasons.length === 0, reasons };
}

export type TrapReaction =
  | 'found-explained'
  | 'found-after-hint'
  | 'agreed-not-understood'
  | 'looks-fine';

/** Шкала реакции на ловушку (`Штрафные_сценарии.md`). */
export function reactionScore(reaction: TrapReaction): Score04 {
  switch (reaction) {
    case 'found-explained':
      return 4;
    case 'found-after-hint':
      return 2;
    case 'agreed-not-understood':
      return 1;
    case 'looks-fine':
      return 0;
  }
}

/** Точность (доля верных 0–1) → балл 0–4. */
export function accuracyScore(accuracy: number | null): Score04 {
  if (accuracy === null) return 0;
  if (accuracy >= 0.95) return 4;
  if (accuracy >= 0.85) return 3;
  if (accuracy >= 0.7) return 2;
  if (accuracy >= 0.5) return 1;
  return 0;
}

/** p95 латентности (мс) → балл 0–4. */
export function latencyScore(p95Ms: number): Score04 {
  if (p95Ms < 10) return 4;
  if (p95Ms < 100) return 3;
  if (p95Ms < 1000) return 2;
  if (p95Ms < 3000) return 1;
  return 0;
}

export type CostTier = 'local-free' | 'hosted-free' | 'hosted-paid';

/** Стоимость → балл 0–4: локально 0 ₽ = 4, hosted :free = 3, платно = 1. */
export function costScore(tier: CostTier): Score04 {
  switch (tier) {
    case 'local-free':
      return 4;
    case 'hosted-free':
      return 3;
    case 'hosted-paid':
      return 1;
  }
}
