import { useState } from 'react';
import { evaluateDirection } from '@/engine/ranking';
import type { DirectionEvaluation } from '@/engine/ranking';
import type { ClientProfile } from '@/engine/types';
import type { IntentionMatch } from '@/ml/rules';
import { AssistantChat } from './AssistantChat';
import { DirectionCard } from './DirectionCard';

/**
 * Граница 1: намерение агронома → пара каталога (T0-правила).
 *
 * Чат — разговорный двойник формы: ведёт диалог (культура → признак → регион),
 * а результат считает детерминированный T0 (`matchIntention`). Подтверждённая
 * пара показывает карточку направления (это вход ветки «Подбор», UX-26).
 */
export function AssistantPanel({ profile }: { profile: ClientProfile }) {
  const [matched, setMatched] = useState<DirectionEvaluation | null>(null);

  const handleMatch = (match: IntentionMatch) => {
    if (!match.traitId || !match.regionCode) return;
    setMatched(evaluateDirection(match.traitId, match.regionCode, profile));
  };

  return (
    <div>
      <p className="muted">
        Введите формулировку агронома — ассистент сопоставит её с парой каталога и покажет
        региональный эффект и конфликт. Текст только поясняет, числа считает ядро.
      </p>
      <AssistantChat title="Намерение агронома (распознавание)" onMatch={handleMatch} />
      {matched && (
        <div className="intent-result">
          <h4>Карточка направления по намерению</h4>
          <DirectionCard evaluation={matched} />
        </div>
      )}
    </div>
  );
}
