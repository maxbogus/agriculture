import { useState } from 'react';
import { matchIntention } from '@/ml/rules';

/** Граница 1: свободное намерение агронома → пара каталога (T0-правила). */
export function AssistantPanel() {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const match = submitted && text.trim().length > 0 ? matchIntention(text) : null;

  return (
    <section className="panel">
      <h3>Намерение агронома → пара каталога</h3>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setSubmitted(false);
          }}
          placeholder="например: пшеница пораньше на Юге"
        />
        <button type="submit">Разобрать</button>
      </form>

      {match && (
        <div className={`intent ${match.conflict ? 'intent--conflict' : ''}`}>
          {match.traitId ? (
            <p>
              <strong>
                {match.traitId} × {match.regionCode ?? '—'}
              </strong>
              {match.effect !== null && (
                <>
                  {' '}
                  · эффект {match.effect.toFixed(2)} ({match.interpretation})
                </>
              )}
            </p>
          ) : (
            <p>
              Неоднозначно — уточните культуру. Кандидаты:{' '}
              {match.candidates.length > 0 ? match.candidates.join(', ') : 'не найдены'}.
            </p>
          )}
          {match.conflict && (
            <p className="warn">
              Конфликт намерения и регионального эффекта: модуль показывает расчёт, а не
              выполняет запрос молча.
            </p>
          )}
          <p className="muted">Сигнал T0: {match.matchedBy}</p>
        </div>
      )}
    </section>
  );
}
