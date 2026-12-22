/**
 * Ввод намерения агронома в интерфейсе «Подбора» (UX-29).
 *
 * Общий контракт с ассистентом: свободный текст → `respondWithModel`
 * (T0-эвристики → zero-shot при fallback, ML-09) → тип запроса и `matchIntention`
 * (пара каталога, эффект, конфликт); при полной паре (признак × регион) —
 * `evaluateDirection`. Второго парсера нет: совпадение и числа те же, что у
 * ассистента.
 */
import { evaluateDirection } from '@/engine/ranking';
import type { DirectionEvaluation } from '@/engine/ranking';
import type { ClientProfile } from '@/engine/types';
import { respondWithModel } from '@/ml/assistant';
import type { AssistantReply } from '@/ml/assistant';
import type { ZeroShotPipeline } from '@/ml/model';

export interface IntentFormResult {
  reply: AssistantReply;
  /** Карточка направления, если намерение дало полную пару признак × регион. */
  evaluation: DirectionEvaluation | null;
}

/** Разобрать свободный ввод намерения (тот же путь, что и у ассистента). */
export async function resolveIntentInput(
  text: string,
  profile: ClientProfile,
  pipeline: ZeroShotPipeline | null = null,
): Promise<IntentFormResult> {
  const reply = await respondWithModel(text, {}, pipeline);
  const match = reply.match;
  const evaluation =
    match?.traitId && match.regionCode
      ? evaluateDirection(match.traitId, match.regionCode, profile)
      : null;
  return { reply, evaluation };
}