import { describe, expect, it } from 'vitest';
import { decisionReason, redirectLabel } from './reason';
import { discoverDirections, getProfile, prioritizePortfolio } from './scenarios';

const agrohen = getProfile('АгроГен');
const result = prioritizePortfolio(agrohen);

function orderById(orderId: string) {
  const found = result.orders.find((item) => item.order.orderId === orderId);
  if (!found || !found.evaluation) throw new Error(`Нет заказа ${orderId}`);
  return { evaluation: found.evaluation, alternatives: found.alternatives };
}

describe('UX-8 — блок «Почему такое решение»', () => {
  it('recommend: собирается из полей (T004×ЦЧР)', () => {
    const p01 = orderById('P01');
    expect(decisionReason(p01.evaluation)).toBe(
      'Рекомендовано: эффект +0,85, уверенность высокая, ниша свободна, влезает в 140 делянок и 0,39 млн ₽, срок 4–5 лет в горизонте 10 лет',
    );
  });

  it('exclude: причина + доступная альтернатива (T006×ЮГ → ПВЛ)', () => {
    const p03 = orderById('P03');
    const alt = p03.alternatives.find((item) => item.available);
    expect(alt?.regionCode).toBe('ПВЛ');
    expect(decisionReason(p03.evaluation, alt)).toBe(
      'Отклонено: эффект −0,89 (потеря потенциала). Альтернатива: ПВЛ, +0,29',
    );
  });

  it('exclude без альтернативы — без блока «Альтернатива»', () => {
    const p03 = orderById('P03');
    expect(decisionReason(p03.evaluation)).toBe('Отклонено: эффект −0,89 (потеря потенциала)');
  });

  it('defer: дефицит и параметры из evaluation (Сибирь, T020×ЗСБ)', () => {
    const discover = discoverDirections(getProfile('Сибирь'));
    const t020 = discover.deferred.find(
      (item) => item.traitId === 'T020' && item.regionCode === 'ЗСБ',
    );
    expect(t020).toBeDefined();
    if (!t020) return;
    const text = decisionReason(t020);
    expect(text.startsWith('Отложено:')).toBe(true);
    expect(text).toContain('дефицит 90 делянок (нужно 210, свободно 120)');
  });
});

describe('UX-15 — строка переадресации с причиной', () => {
  it('доступная цель: в ЮГ эффект −0,89; в ПВЛ +0,29', () => {
    const p03 = orderById('P03');
    const alt = p03.alternatives.find((item) => item.available);
    expect(alt).toBeDefined();
    if (!alt) return;
    expect(redirectLabel(p03.evaluation, alt)).toBe(
      'Переадресация: в ЮГ эффект −0,89; в ПВЛ +0,29.',
    );
  });

  it('недоступная цель — с причинами (P03→ЗСБ в Сибири)', () => {
    const p03 = prioritizePortfolio(getProfile('Сибирь')).orders.find(
      (item) => item.order.orderId === 'P03',
    );
    const alt = p03?.alternatives.find((item) => item.regionCode === 'ЗСБ');
    expect(alt).toBeDefined();
    if (p03 === undefined || p03.evaluation === null || alt === undefined) return;
    expect(redirectLabel(p03.evaluation, alt)).toContain('Переадресация недоступна: ЗСБ (0.91)');
  });
});

