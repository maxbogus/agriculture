import { describe, expect, it } from 'vitest';
import { appendObjection, buildDecision, snapshotToken } from './journal';
import type { DirectionEvaluation } from './ranking';
import { discoverDirections, getProfile, prioritizePortfolio } from './scenarios';
import type { PrioritizeResult } from './scenarios';

const agrohen = getProfile('АгроГен');
const sibir = getProfile('Сибирь');

function orderItem(result: PrioritizeResult, orderId: string) {
  const found = result.orders.find((item) => item.order.orderId === orderId);
  if (!found) throw new Error(`Нет заказа ${orderId}`);
  return found;
}

function findDirection(
  list: DirectionEvaluation[],
  traitId: string,
  regionCode: string,
): DirectionEvaluation | undefined {
  return list.find((item) => item.traitId === traitId && item.regionCode === regionCode);
}

describe('АгроГен-Поволжье — портфель (reqs.md §2, §9)', () => {
  const result = prioritizePortfolio(agrohen);

  it('заявленный портфель 510 > 380 → дефицит 130', () => {
    expect(result.declaredCapacity).toEqual({
      required: 510,
      free: 380,
      fits: false,
      deficit: 130,
    });
  });

  it('P03 снят: скороспелость на Юге = −0.89, потеря потенциала', () => {
    const p03 = orderItem(result, 'P03');
    expect(p03.traitId).toBe('T006');
    expect(p03.evaluation?.effect).toBe(-0.89);
    expect(p03.evaluation?.interpretation).toBe('потеря потенциала');
    expect(p03.evaluation?.status).toBe('exclude');
    expect(p03.evaluation?.reasons).toContain('потеря потенциала');
  });

  it('P04 переадресован: ПВЛ −0.11 нейтрально → ЮГ +0.32 прибавка', () => {
    const p04 = orderItem(result, 'P04');
    expect(p04.traitId).toBe('T023');
    expect(p04.evaluation?.effect).toBe(-0.11);
    expect(p04.evaluation?.status).toBe('exclude');
    expect(p04.alternatives).toEqual([
      { regionCode: 'ЮГ', effect: 0.32, interpretation: 'прибавка' },
    ]);
  });

  it('P01 подтверждён, ниша ЦЧР свободна', () => {
    const p01 = orderItem(result, 'P01');
    expect(p01.traitId).toBe('T004');
    expect(p01.evaluation?.status).toBe('recommend');
    expect(p01.evaluation?.occupied).toBe(false);
  });

  it('P02 и P05 («в работе») рекомендованы без гейта свободных мощностей', () => {
    expect(orderItem(result, 'P02').evaluation?.status).toBe('recommend');
    expect(orderItem(result, 'P05').evaluation?.status).toBe('recommend');
  });

  it('M2: в рекомендованном наборе нет направления с «потеря потенциала»', () => {
    expect(result.recommended).toHaveLength(3);
    expect(result.excluded).toHaveLength(2);
    expect(result.deferred).toHaveLength(0);
    expect(result.recommended.every((item) => item.interpretation !== 'потеря потенциала')).toBe(
      true,
    );
  });
});

describe('АгроГен-Поволжье — подбор по каталогу (reqs.md §9)', () => {
  const result = discoverDirections(agrohen);

  it('T008 заразиха (ЮГ +0.95, ПВЛ +0.73) — в рекомендациях', () => {
    expect(findDirection(result.recommended, 'T008', 'ЮГ')?.effect).toBe(0.95);
    expect(findDirection(result.recommended, 'T008', 'ПВЛ')?.effect).toBe(0.73);
  });

  it('T002 (ПВЛ) — отложен с дефицитом 110 (490 при 380)', () => {
    const t002 = findDirection(result.deferred, 'T002', 'ПВЛ');
    expect(t002).toBeDefined();
    expect(t002?.interpretation).toBe('прибавка');
    expect(t002?.capacity.deficit).toBe(110);
    expect(t002?.gates.termFits).toBe(true);
  });

  it('T011 (ЮГ) рекомендован, но ниша занята (госреестр)', () => {
    const t011 = findDirection(result.recommended, 'T011', 'ЮГ');
    expect(t011).toBeDefined();
    expect(t011?.occupied).toBe(true);
    expect(t011?.competition.map((c) => c.variety)).toContain('Таврида-27');
  });

  it('M1: всё рекомендованное укладывается в свободные мощности', () => {
    expect(result.recommended.length).toBeGreaterThan(0);
    expect(result.recommended.every((item) => item.capacity.fits)).toBe(true);
  });

  it('M2: в рекомендациях нет «потеря потенциала»', () => {
    expect(result.recommended.every((item) => item.interpretation !== 'потеря потенциала')).toBe(
      true,
    );
  });
});

describe('Сибирь-Агро — подбор по каталогу (reqs.md §9, M3)', () => {
  const result = discoverDirections(sibir);

  it('M3: непустой ответ малому клиенту — отложенные с точным дефицитом', () => {
    expect(result.recommended).toHaveLength(0);
    expect(result.deferred.length).toBeGreaterThan(0);
  });

  it('T020 (ЗСБ, соя скороспелость) — дефицит 90 (210 при 120)', () => {
    const t020 = findDirection(result.deferred, 'T020', 'ЗСБ');
    expect(t020?.effect).toBe(0.99);
    expect(t020?.capacity.deficit).toBe(90);
    expect(t020?.gates.budgetFits).toBe(true);
    expect(t020?.gates.plotsFit).toBe(false);
  });

  it('T011 (ЗСБ) — дефицит 80 (200 при 120)', () => {
    const t011 = findDirection(result.deferred, 'T011', 'ЗСБ');
    expect(t011?.capacity.deficit).toBe(80);
  });

  it('ни одна пара с положительным эффектом не влезает в 120 делянок', () => {
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.candidates.every((item) => !item.capacity.fits)).toBe(true);
  });
});

describe('журнал решений (слой 5)', () => {
  const result = prioritizePortfolio(agrohen);
  const evaluations = result.orders
    .map((item) => item.evaluation)
    .filter((item): item is DirectionEvaluation => item !== null);

  it('снапшот детерминирован; позиции отражают статусы', () => {
    const decision = buildDecision({
      profile: agrohen,
      evaluations,
      declaredCapacity: result.declaredCapacity,
      regions: ['ПВЛ', 'ЦЧР', 'ЮГ'],
      portfolioOrderIds: ['P01', 'P02', 'P03', 'P04', 'P05'],
      now: '2026-12-18T00:00:00.000Z',
    });

    expect(decision.positions).toHaveLength(5);
    expect(decision.snapshot).toBe(snapshotToken());

    const p03 = decision.positions.find(
      (position) => position.traitId === 'T006' && position.regionCode === 'ЮГ',
    );
    expect(p03?.status).toBe('отклонён');
    expect(p03?.sourceRows).toContain('02:T006:ЮГ');
    expect(p03?.reason).toContain('потеря потенциала');
  });

  it('возражение добавляется append-only', () => {
    const decision = buildDecision({
      profile: agrohen,
      evaluations,
      declaredCapacity: result.declaredCapacity,
      regions: ['ПВЛ', 'ЦЧР', 'ЮГ'],
      now: '2026-12-18T00:00:00.000Z',
    });
    const updated = appendObjection(decision, {
      text: 'Нематода есть на конкретном поле',
      type: 'локальный факт',
      override: 'флаг переопределения',
      author: 'руководитель',
      createdAt: '2026-12-18T01:00:00.000Z',
    });
    expect(updated.objections).toHaveLength(1);
    expect(updated.objections[0]?.text).toBe('Нематода есть на конкретном поле');
    expect(decision.objections).toHaveLength(0);
  });
});
