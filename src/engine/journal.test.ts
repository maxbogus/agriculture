import { describe, expect, it } from 'vitest';
import { buildDecision, decisionToMarkdown, decisionsForProfile } from './journal';
import { discoverDirections, getProfile } from './scenarios';

const sibir = getProfile('Сибирь');
const discover = discoverDirections(sibir);
const record = buildDecision({
  profile: sibir,
  evaluations: [...discover.recommended, ...discover.deferred],
  declaredCapacity: { required: 0, free: sibir.freePlots, fits: true, deficit: 0 },
  regions: discover.regions,
  now: '2026-12-18T00:00:00.000Z',
});

describe('журнал: условие возврата и markdown (reqs.md §7)', () => {
  it('отложенные получают условие возврата в цифрах', () => {
    const t020 = record.positions.find(
      (position) => position.traitId === 'T020' && position.regionCode === 'ЗСБ',
    );
    expect(t020?.status).toBe('отложен');
    expect(t020?.returnCondition).toBe('вернётся при высвобождении 90 делянок');
  });

  it('markdown содержит разделы, условие возврата и снапшот', () => {
    const md = decisionToMarkdown(record);
    expect(md).toContain('# Протокол планирования');
    expect(md).toContain('## Отложено (условие возврата)');
    expect(md).toContain('T020 × ЗСБ');
    expect(md).toContain('вернётся при высвобождении 90 делянок');
    expect(md).toContain(record.snapshot);
    expect(md).toContain('## Возражения');
  });
});


describe('изоляция журнала по компании (reqs.md §8)', () => {
  const agrohen = getProfile('АгроГен');
  const agroDecision = buildDecision({
    profile: agrohen,
    evaluations: [],
    declaredCapacity: { required: 0, free: agrohen.freePlots, fits: true, deficit: 0 },
    regions: ['ПВЛ', 'ЦЧР', 'ЮГ'],
    now: '2026-12-18T02:00:00.000Z',
  });

  it('decisionsForProfile отдаёт только решения своей компании', () => {
    const all = [record, agroDecision];
    expect(decisionsForProfile(all, agrohen.name)).toEqual([agroDecision]);
    expect(decisionsForProfile(all, sibir.name)).toEqual([record]);
  });
});
