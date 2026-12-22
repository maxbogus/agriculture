import { describe, expect, it } from 'vitest';
import { appendObjection, buildDecision, snapshotToken } from './journal';
import { demandNote } from './legends';
import type { DirectionEvaluation } from './ranking';
import { commitmentLabel, committedDirections, discoverDirections, finalLabel, getProfile, infeasibleReason, orderStatusLabel, portfolioCommitments, prioritizePortfolio, recommendationLabel } from './scenarios';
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
      {
        regionCode: 'ЮГ',
        effect: 0.32,
        interpretation: 'прибавка',
        available: true,
        reasons: [],
        occupied: false,
      },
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

describe('UX-7 — горизонт и ниша', () => {
  const result = discoverDirections(agrohen);

  it('termRisk: T002 (9–13) выходит за горизонт 10 с предупреждением', () => {
    const t002 = findDirection(result.deferred, 'T002', 'ПВЛ');
    expect(t002?.termRisk).toBe(true);
    expect(t002?.horizonYears).toBe(10);
    expect(t002?.notes.some((n) => n.includes('выходит за горизонт'))).toBe(true);
  });

  it('занятая ниша понижает ранг: у T011 (ЮГ) фактор niche с отрицательным вкладом', () => {
    const t011 = findDirection(result.recommended, 'T011', 'ЮГ');
    const niche = t011?.factors.find((f) => f.key === 'niche');
    expect(niche?.contribution).toBeLessThan(0);
    expect(t011?.notes.some((n) => n.includes('возможно замещение'))).toBe(true);
  });
});

describe('UX-4 — подписи статуса заявки / рекомендации / решения', () => {
  it('orderStatusLabel: заявлен→новая, в работе→в работе, undefined→новая', () => {
    expect(orderStatusLabel('заявлен')).toBe('новая');
    expect(orderStatusLabel('в работе')).toBe('в работе');
    expect(orderStatusLabel(undefined)).toBe('новая');
  });

  it('finalLabel: включено / не включено / не имеет смысла', () => {
    expect(finalLabel({ kind: 'included' })).toBe('включено');
    expect(finalLabel({ kind: 'rejected' })).toBe('не включено');
    expect(finalLabel({ kind: 'deferred', deficit: 90 })).toBe(
      'не имеет смысла: не влезает в мощности (дефицит 90)',
    );
  });

  it('recommendationLabel: P03 (отклонён) → отклонено', () => {
    const p03 = orderItem(prioritizePortfolio(agrohen), 'P03');
    expect(recommendationLabel(p03.evaluation)).toBe('отклонено');
  });
});

describe('UX-11 — commitments шапки сценария', () => {
  it('АгроГен: «в работе» 1040 делянок и 5.09 млн ₽ (P01+P02+P05)', () => {
    const c = portfolioCommitments(prioritizePortfolio(agrohen));
    expect(c).toEqual({ inWorkPlots: 1040, inWorkBudgetMln: 5.09, inWorkOrders: 3 });
  });
});


describe('UX-22 — полный предикат переадресации и тренд', () => {
  it('P04→ЮГ доступна: эффект>0, срок, делянки, бюджет, ниша свободна', () => {
    const p04 = orderItem(prioritizePortfolio(agrohen), 'P04');
    expect(p04.alternatives[0]?.available).toBe(true);
    expect(p04.alternatives[0]?.reasons).toEqual([]);
    expect(p04.final.kind).toBe('redirected');
  });

  it('изоляция (UX-19): портфель Сибири пуст — заказы АгроГен вне ЗСБ/УРЛ отфильтрованы', () => {
    const result = prioritizePortfolio(sibir);
    expect(result.orders).toEqual([]);
    expect(result.declaredCapacity).toEqual({ required: 0, free: 120, fits: true, deficit: 0 });
  });

  it('тренд спроса — справочно, в балл не входит', () => {
    expect(demandNote('растёт')).toContain('справочно, в балл не входит');
  });
});


describe('UX-3 — разделение «в работе» и «новые заявки», дедупликация', () => {
  const result = prioritizePortfolio(agrohen);

  it('заказы «в работе» получают final.inWork с занятыми делянками', () => {
    expect(orderItem(result, 'P01').final).toEqual({ kind: 'inWork', plots: 140 });
    expect(orderItem(result, 'P02').final).toEqual({ kind: 'inWork', plots: 220 });
    expect(orderItem(result, 'P05').final).toEqual({ kind: 'inWork', plots: 680 });
  });

  it('finalLabel: «в работе» → занимает 680, изменить нельзя', () => {
    expect(finalLabel({ kind: 'inWork', plots: 680 })).toBe('занимает 680, изменить нельзя');
  });

  it('оценка «в работе» помечена inWork; P05 без слова «дефицит»', () => {
    const p05 = orderItem(result, 'P05');
    expect(p05.evaluation?.inWork).toBe(true);
    expect(p05.evaluation?.status).toBe('recommend');
    expect(p05.evaluation?.capacity.deficit).toBe(300);
    expect(p05.evaluation?.notes.some((note) => note.includes('занято'))).toBe(true);
  });

  it('recommendationLabel: «в работе» → занято', () => {
    const p05 = orderItem(result, 'P05');
    expect(recommendationLabel(p05.evaluation)).toBe('занято');
  });

  it('committedDirections: «в работе» + цели переадресаций P03/P04', () => {
    expect(committedDirections(agrohen)).toEqual([
      { traitId: 'T004', regionCode: 'ЦЧР', kind: 'inWork', sourceOrderId: 'P01' },
      { traitId: 'T007', regionCode: 'ЮГ', kind: 'inWork', sourceOrderId: 'P02' },
      { traitId: 'T006', regionCode: 'ПВЛ', kind: 'redirected', sourceOrderId: 'P03' },
      { traitId: 'T023', regionCode: 'ЮГ', kind: 'redirected', sourceOrderId: 'P04' },
      { traitId: 'T013', regionCode: 'ЦЧР', kind: 'inWork', sourceOrderId: 'P05' },
    ]);
  });

  it('commitmentLabel: «уже в работе» / «из переадресации P04»', () => {
    expect(
      commitmentLabel({ traitId: 'T013', regionCode: 'ЦЧР', kind: 'inWork', sourceOrderId: 'P05' }),
    ).toBe('уже в работе');
    expect(
      commitmentLabel({ traitId: 'T023', regionCode: 'ЮГ', kind: 'redirected', sourceOrderId: 'P04' }),
    ).toBe('из переадресации P04');
  });

  it('подбор исключает занятые и переадресованные направления', () => {
    const discover = discoverDirections(agrohen);
    const keys = discover.candidates.map((item) => `${item.traitId}:${item.regionCode}`);
    for (const missing of ['T004:ЦЧР', 'T007:ЮГ', 'T013:ЦЧР', 'T006:ПВЛ', 'T023:ЮГ']) {
      expect(keys).not.toContain(missing);
    }
    expect(keys).toContain('T013:ЮГ');
    expect(discover.committed).toHaveLength(5);
  });
});


describe('изоляция данных по компании (company-scoped)', () => {
  it('Сибирь: committedDirections пуст — никаких чужих «в работе»/переадресаций', () => {
    expect(committedDirections(sibir)).toEqual([]);
  });

  it('Сибирь: discoverDirections.committed пуст (нет утечки портфеля АгроГен)', () => {
    const discover = discoverDirections(sibir);
    expect(discover.committed).toEqual([]);
  });
});

describe('RS-1 — маломощные центры: только выполнимые эксперименты', () => {
  const sibirResult = discoverDirections(sibir);
  const agroResult = discoverDirections(agrohen);

  it('G1: каждое невыполнимое (defer) помечено причиной «не имеет смысла» (100%)', () => {
    expect(sibirResult.deferred.length).toBeGreaterThan(0);
    expect(
      sibirResult.deferred.every((item) =>
        item.reasons.some((reason) => reason.includes('не имеет смысла')),
      ),
    ).toBe(true);
  });

  it('G2: дефицит сохранён (capacity.deficit = нужно − свободно)', () => {
    const t020 = findDirection(sibirResult.deferred, 'T020', 'ЗСБ');
    expect(t020?.capacity.deficit).toBe(90);
    expect(t020?.capacity.deficit).toBe(
      (t020?.capacity.required ?? 0) - (t020?.capacity.free ?? 0),
    );
  });

  it('M1: выполнимых у малого центра 0, у крупного > 0', () => {
    expect(sibirResult.recommended).toHaveLength(0);
    expect(agroResult.recommended.length).toBeGreaterThan(0);
  });

  it('M2: минимальная потребность > свободных делянок ⇒ 0 выполнимых', () => {
    const minRequired = Math.min(...sibirResult.deferred.map((item) => item.plotsPerCycle));
    expect(minRequired).toBe(200);
    expect(minRequired).toBeGreaterThan(sibir.freePlots);
    expect(sibirResult.candidates.every((item) => !item.capacity.fits)).toBe(true);
  });

  it('M4: числа в причине «не имеет смысла» совпадают с capacity.required/free', () => {
    const t020 = findDirection(sibirResult.deferred, 'T020', 'ЗСБ');
    expect(t020).toBeDefined();
    if (!t020) return;
    const reason = infeasibleReason(t020) ?? '';
    expect(reason).toContain('не имеет смысла');
    expect(reason).toContain(`нужно ${t020.capacity.required} делянок`);
    expect(reason).toContain(`свободно ${t020.capacity.free}`);
  });

  it('G4: регресс M1/M2 — рекомендации влезают в мощности и без «потери потенциала»', () => {
    expect(agroResult.recommended.every((item) => item.capacity.fits)).toBe(true);
    expect(
      agroResult.recommended.every((item) => item.interpretation !== 'потеря потенциала'),
    ).toBe(true);
  });

  it('recommendationLabel: defer → «не имеет смысла»', () => {
    const t020 = findDirection(sibirResult.deferred, 'T020', 'ЗСБ') ?? null;
    expect(recommendationLabel(t020)).toBe('не имеет смысла');
  });
});

