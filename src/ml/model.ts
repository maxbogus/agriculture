/**
 * T1/T2-эскалация (слой 4): zero-shot классификация возражения в закрытый
 * набор типов (`reqs.md §4, §7`). Модель — `MoritzLaurer/mDeBERTa-v3-base-mnli-xnli`
 * (мультиязычная, русский), задача `zero-shot-classification`, а не сентимент.
 *
 * Правила (T0, `rules.ts`) — основной предсказатель. Модель вызывается ТОЛЬКО
 * когда T0 вернул «не классифицировано» и веса загружены по явной кнопке. Если
 * модель недоступна или уверенность ниже порога — честно остаёмся на T0. Модель
 * не производит чисел: она лишь выбирает тип возражения; параметры расчёта
 * меняет детерминированное ядро.
 *
 * Качество zero-shot на коротких русских фразах не идеально: тип принимается
 * только при уверенности ≥ `MIN_MODEL_SCORE`; для продакшена нужна дообученная
 * на размеченных возражениях модель (см. README).
 */
import { classifyObjection } from './rules';
import type { ObjectionClassification, ObjectionType } from './rules';

/** Выход zero-shot pipeline (transformers.js). */
export interface ZeroShotOutput {
  labels: string[];
  scores: number[];
}

/** Вызываемая функция zero-shot классификации. */
export type ZeroShotPipeline = (
  text: string,
  candidateLabels: string[],
  options?: { multi_label?: boolean; hypothesis_template?: string },
) => Promise<ZeroShotOutput>;

type ConcreteObjection = Exclude<ObjectionType, 'не классифицировано'>;

/** Закрытый набор типов возражений — те же 4, что у T0-правил (reqs.md §7). */
export const OBJECTION_TYPES: readonly ConcreteObjection[] = [
  'локальный факт вне данных',
  'переопределение цели',
  'оспаривание данных',
  'ресурсное ограничение',
];

/** Что переопределяется по типу (совпадает с T0-правилами `rules.ts`). */
export const OBJECTION_OVERRIDES: Record<ConcreteObjection, string> = {
  'локальный факт вне данных': 'флаг переопределения с автором и датой',
  'переопределение цели': 'критерий пользы; исходный эффект остаётся видимым',
  'оспаривание данных': 'запрос на проверку, позиция помечается спорной',
  'ресурсное ограничение': 'пересчёт фильтров (свободные мощности)',
};

/**
 * Русский NLI-шаблон для zero-shot. Дефолтный английский «This example is {}.»
 * снижает точность на русских фразах (проверено смоуком на модели).
 */
export const HYPOTHESIS_TEMPLATE = 'Это пример: {}.';

/**
 * Минимальная уверенность модели, чтобы принять её тип (иначе остаёмся на T0).
 * zero-shot на коротких фразах шумит — ниже порога не доверяем.
 */
export const MIN_MODEL_SCORE = 0.5;

/** Явная метка абстенции — нулевой класс zero-shot для «шумных» реплик. */
export const ABSTAIN_LABEL = 'не классифицировано';

export interface EscalatedObjection extends ObjectionClassification {
  /** Кто классифицировал: T0-правила или ML-модель. */
  source: 'rules' | 'model';
  /** Уверенность модели (0–1); для T0 — null. */
  score: number | null;
}

/**
 * Классификация возражения с эскалацией: T0-правила → (если не распознали и
 * модель доступна) zero-shot модель. Возвращает и тип, и источник — чтобы UI
 * мог показать «сработала модель», а не правила.
 */
export async function classifyObjectionEscalated(
  rawText: string,
  pipeline: ZeroShotPipeline | null,
): Promise<EscalatedObjection> {
  const rules = classifyObjection(rawText);
  if (rules.type !== 'не классифицировано') {
    return { ...rules, source: 'rules', score: null };
  }
  if (!pipeline) return { ...rules, source: 'rules', score: null };

  const output = await pipeline(rawText, [...OBJECTION_TYPES, ABSTAIN_LABEL], {
    multi_label: true,
    hypothesis_template: HYPOTHESIS_TEMPLATE,
  });
  const label = output.labels[0];
  const rawScore = output.scores[0];
  if (label === undefined || rawScore === undefined) {
    return { ...rules, source: 'rules', score: null };
  }
  const score = Math.round(rawScore * 100) / 100;

  // Модель сама отказалась классифицировать — честная абстенция без форса метки.
  if (label === ABSTAIN_LABEL && score >= MIN_MODEL_SCORE) {
    return { ...rules, matchedBy: `model:${ABSTAIN_LABEL}`, source: 'model', score };
  }

  const matched = OBJECTION_TYPES.find((type) => type === label);
  if (!matched || score < MIN_MODEL_SCORE) {
    return { ...rules, source: 'rules', score };
  }
  return {
    type: matched,
    override: OBJECTION_OVERRIDES[matched],
    matchedBy: `model:${matched}`,
    source: 'model',
    score,
  };
}
