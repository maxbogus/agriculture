/**
 * Легенда и единицы (UX-9): шкала эффекта, критерии уверенности, спрос
 * (источник и период), формула и порядок ворот итогового балла.
 */
import {
  CONFIDENCE_RULES,
  DEMAND_META,
  EFFECT_SCALE,
  NICHE_RULE,
  SCORE_EXAMPLE,
  SCORE_FORMULA,
  SCORE_WEIGHTS_NOTE,
  STATUS_GATE_ORDER,
  effectIndexLabel,
  scoreBreakdownLabel,
} from '@/engine/legends';

const EXAMPLE_FACTORS = [
  { contribution: 0.85 },
  { contribution: 0.43 },
  { contribution: 0.13 },
] as const;

export function LegendsPanel() {
  return (
    <details className="legend">
      <summary>Легенда и единицы</summary>
      <div className="legend__body">
        <p>
          <strong>Эффект.</strong> {EFFECT_SCALE.note} Пример: {effectIndexLabel(0.85)} — прибавка.
        </p>

        <p>
          <strong>Уверенность</strong> — конструируемое допущение (reqs.md §5):
        </p>
        <ul className="legend__list">
          {CONFIDENCE_RULES.map((rule) => (
            <li key={rule.level}>
              <strong>Уверенность: {rule.label}</strong> — {rule.rule}.
            </li>
          ))}
        </ul>

        <p>
          <strong>Спрос.</strong> Индекс {DEMAND_META.scale}; источник — {DEMAND_META.source}; период
          — {DEMAND_META.period}. Тренд — {DEMAND_META.trendNote}.
        </p>

        <p>
          <strong>Ниша.</strong> {NICHE_RULE}
        </p>

        <p>
          <strong>Итоговый балл.</strong> Формула: {SCORE_FORMULA}. Раскладка:{' '}
          {scoreBreakdownLabel(EXAMPLE_FACTORS)}. Балл только ранжирует направления внутри статуса;
          статус решают ворота по порядку: {STATUS_GATE_ORDER.join(' → ')}.
        </p>

        <p>
          <strong>Почему 1 / 0,5 / 0,5.</strong> {SCORE_WEIGHTS_NOTE}
        </p>

        <p className="muted">
          Порога по баллу нет: {SCORE_EXAMPLE.recommended.score.toFixed(2)} (
          {SCORE_EXAMPLE.recommended.label}) — {SCORE_EXAMPLE.recommended.why};{' '}
          {SCORE_EXAMPLE.rejected.score.toFixed(2)} ({SCORE_EXAMPLE.rejected.label}) —{' '}
          {SCORE_EXAMPLE.rejected.why}.
        </p>
      </div>
    </details>
  );
}
