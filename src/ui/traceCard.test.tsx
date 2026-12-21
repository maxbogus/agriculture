import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildPlan } from '@/engine/plan';
import { evaluateDirection } from '@/engine/ranking';
import { deriveFinal, getProfile } from '@/engine/scenarios';
import { TraceCard } from './TraceCard';

const profile = getProfile('АгроГен');
const evaluation = evaluateDirection('T004', 'ЦЧР', profile);
if (!evaluation) throw new Error('Нет направления T004×ЦЧР');
const plan = buildPlan([evaluation], profile);
const planDecision = plan.decisions[0];
if (!planDecision) throw new Error('План пуст');

const base = {
  requested: {
    culture: evaluation.culture,
    trait: evaluation.trait,
    regionCode: 'ЦЧР',
    plotsPerCycle: evaluation.plotsPerCycle,
  },
  evaluation,
  alternatives: [],
  final: deriveFinal(evaluation, []),
  planDecision,
};

describe('TraceCard — рычаг решения только у ЛПР (decide)', () => {
  it('с onDecide — кнопки рычага', () => {
    const html = renderToStaticMarkup(<TraceCard {...base} onDecide={() => {}} />);
    expect(html).toContain('Рычаг решения');
    expect(html).toContain('Переопределить');
  });

  it('без onDecide (агроном) — нет рычага, есть подсказка «решает руководитель»', () => {
    const html = renderToStaticMarkup(<TraceCard {...base} />);
    expect(html).not.toContain('Рычаг решения');
    expect(html).not.toContain('Переопределить');
    expect(html).toContain('Решение принимает руководитель');
  });
});