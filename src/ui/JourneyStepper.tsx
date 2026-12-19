/**
 * Плоская навигация задач CJM (UX-26): кликабельные шаги без «мастера»
 * (без «Назад/Далее» и прогресса «Шаг X из Y»).
 */
import type { JourneyStep, JourneyStepId } from '@/ui/journey';

export interface JourneyStepperProps {
  steps: readonly JourneyStep[];
  currentId: JourneyStepId;
  onSelect: (id: JourneyStepId) => void;
}

export function JourneyStepper({ steps, currentId, onSelect }: JourneyStepperProps) {
  return (
    <nav className="stepper stepper--flat" aria-label="Шаги пути решения">
      <ol className="stepper__list">
        {steps.map((step, index) => (
          <li key={step.id}>
            <button
              type="button"
              className={'stepper__step' + (step.id === currentId ? ' stepper__step--active' : '')}
              aria-current={step.id === currentId ? 'step' : undefined}
              aria-label={`Шаг ${index + 1} из ${steps.length}: ${step.label}`}
              onClick={() => onSelect(step.id)}
            >
              <span className="stepper__label">{step.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
