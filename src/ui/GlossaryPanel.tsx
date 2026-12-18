/**
 * Раскрывающийся блок «Глоссарий» (UX-18) для роли P-4.
 *
 * Показывает термины (T0/T1/T2, WASM, WebGPU, in-browser, CJM, Итоговый балл,
 * h², маркеры) в `<details>` на шаге «Данные». Доступ гейтится секцией
 * `SECTIONS.GLOSSARY` (RBAC).
 */
import { Fragment } from 'react';
import { GLOSSARY_TERMS } from './glossary';

export function GlossaryPanel() {
  return (
    <details className="glossary">
      <summary>Глоссарий</summary>
      <dl className="glossary__list">
        {GLOSSARY_TERMS.map(({ term, definition }) => (
          <Fragment key={term}>
            <dt>{term}</dt>
            <dd>{definition}</dd>
          </Fragment>
        ))}
      </dl>
    </details>
  );
}
