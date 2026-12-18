/**
 * Горизонтальный stepper шагов CJM: кликабельные табы + «Назад / Далее» +
 * индикатор прогресса. Навигация идёт только по видимым для роли шагам.
 */
import type { JourneyStep, JourneyStepId } from '@/ui/journey';

export interface JourneyStepperProps {
  steps: readonly JourneyStep[];
  currentId: JourneyStepId;
  onSelect: (id: JourneyStepId) => void;
}

export function JourneyStepper({ steps, currentId, onSelect }: JourneyStepperProps) {
  const rawIndex = steps.findIndex((step) => step.id === currentId);
  const index = rawIndex < 0 ? 0 : rawIndex;
  const current = steps[index];
  const prev = index > 0 ? steps[index - 1] : undefined;
  const next = index < steps.length - 1 ? steps[index + 1] : undefined;

  return (
    <nav className="stepper" aria-label="Шаги сценария (CJM)">
      <ol className="stepper__list">
        {steps.map((step, position) => (
          <li key={step.id}>
            <button
              type="button"
              className={
                'stepper__step' +
                (step.id === currentId ? ' stepper__step--active' : '') +
                (position < index ? ' stepper__step--done' : '')
              }
              aria-current={step.id === currentId ? 'step' : undefined}
              onClick={() => onSelect(step.id)}
            >
              <span className="stepper__num">{position + 1}</span>
              <span className="stepper__label">{step.label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="stepper__bar">
        <button
          type="button"
          disabled={prev === undefined}
          onClick={() => {
            if (prev) onSelect(prev.id);
          }}
        >
          ← Назад
        </button>
        <span className="stepper__progress">
          Шаг {index + 1} из {steps.length}
          {current ? ` · ${current.cjm}` : ''}
        </span>
        <button
          type="button"
          disabled={next === undefined}
          onClick={() => {
            if (next) onSelect(next.id);
          }}
        >
          Далее →
        </button>
      </div>
    </nav>
  );
}
