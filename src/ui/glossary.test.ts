import { describe, expect, it } from 'vitest';
import { GLOSSARY_TERMS } from './glossary';

const REQUIRED_TERMS = [
  'T0 / T1 / T2',
  'WASM',
  'WebGPU',
  'in-browser',
  'CJM',
  'Итоговый балл',
  'h²',
  'маркеры',
];

describe('Глоссарий (UX-18)', () => {
  it('содержит все обязательные термины', () => {
    const terms = GLOSSARY_TERMS.map((item) => item.term);
    for (const required of REQUIRED_TERMS) {
      expect(terms).toContain(required);
    }
  });

  it('у каждого термина непустое определение', () => {
    for (const item of GLOSSARY_TERMS) {
      expect(item.term.trim().length).toBeGreaterThan(0);
      expect(item.definition.trim().length).toBeGreaterThan(0);
    }
  });

  it('использует «Итоговый балл», а не «прозрачный балл» (UX-9)', () => {
    const terms = GLOSSARY_TERMS.map((item) => item.term.toLowerCase());
    expect(terms).not.toContain('прозрачный балл');
  });
});
