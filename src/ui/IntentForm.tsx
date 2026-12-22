/**
 * Форма явного ввода намерения агронома в «Подборе» (UX-29).
 *
 * Тот же контракт, что у ассистента (`resolveIntentInput` → `respondWithModel`):
 * свободная формулировка → пара каталога, региональный эффект и конфликт; при
 * полной паре — карточка направления.
 */
import { useState } from 'react';
import type { DirectionEvaluation } from '@/engine/ranking';
import type { ClientProfile } from '@/engine/types';
import type { AssistantReply } from '@/ml/assistant';
import { getZeroShotPipeline } from '@/ml/client';
import { DirectionCard } from './DirectionCard';
import { resolveIntentInput } from './intentForm';

export function IntentForm({ profile }: { profile: ClientProfile }) {
  const [text, setText] = useState('');
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [evaluation, setEvaluation] = useState<DirectionEvaluation | null>(null);

  const submit = () => {
    const value = text.trim();
    if (value.length === 0) return;
    void (async () => {
      const result = await resolveIntentInput(value, profile, getZeroShotPipeline());
      setReply(result.reply);
      setEvaluation(result.evaluation);
    })();
  };

  return (
    <div className="panel intent-form">
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="например: пшеница пораньше на Юге"
          aria-label="Намерение агронома"
        />
        <button type="submit" disabled={text.trim().length === 0}>
          Разобрать намерение
        </button>
      </form>
      {reply && (
        <p className="intent-form__reply" aria-live="polite">
          {reply.text}
        </p>
      )}
      {evaluation && (
        <div className="intent-result">
          <h4>Карточка направления по намерению</h4>
          <DirectionCard evaluation={evaluation} />
        </div>
      )}
    </div>
  );
}