/**
 * UX-10 — фильтр и сортировка «Портфеля» (PortfolioView):
 * в работе / новые / отклонённые / переадресованные.
 */
import type { OrderAnalysis } from '@/engine/scenarios';

export type PortfolioBucket = 'all' | 'inWork' | 'new' | 'rejected' | 'redirected';

export const PORTFOLIO_BUCKETS: readonly PortfolioBucket[] = [
  'all',
  'inWork',
  'new',
  'rejected',
  'redirected',
];

export const PORTFOLIO_BUCKET_LABELS: Record<PortfolioBucket, string> = {
  all: 'Все',
  inWork: 'В работе',
  new: 'Новые',
  rejected: 'Отклонённые',
  redirected: 'Переадресованные',
};

const BUCKET_ORDER: Record<Exclude<PortfolioBucket, 'all'>, number> = {
  inWork: 0,
  new: 1,
  rejected: 2,
  redirected: 3,
};

/** Категория заказа: ровно одна из четырёх (UX-10). */
export function orderBucket(item: OrderAnalysis): Exclude<PortfolioBucket, 'all'> {
  if (item.final.kind === 'inWork' || item.order.status === 'в работе') return 'inWork';
  if (item.final.kind === 'redirected') return 'redirected';
  if (item.final.kind === 'rejected') return 'rejected';
  return 'new';
}

/** Счётчики по категориям (для подписей фильтров). */
export function portfolioCounts(
  items: readonly OrderAnalysis[],
): Record<Exclude<PortfolioBucket, 'all'>, number> {
  const counts = { inWork: 0, new: 0, rejected: 0, redirected: 0 };
  for (const item of items) counts[orderBucket(item)] += 1;
  return counts;
}

export function filterPortfolio(
  items: readonly OrderAnalysis[],
  bucket: PortfolioBucket,
): OrderAnalysis[] {
  if (bucket === 'all') return [...items];
  return items.filter((item) => orderBucket(item) === bucket);
}

export type PortfolioSort = 'bucket' | 'effect' | 'orderId';

export const PORTFOLIO_SORT_LABELS: Record<PortfolioSort, string> = {
  bucket: 'По категории',
  effect: 'По эффекту',
  orderId: 'По номеру',
};

export function sortPortfolio(
  items: readonly OrderAnalysis[],
  sort: PortfolioSort,
): OrderAnalysis[] {
  const copy = [...items];
  if (sort === 'orderId') {
    return copy.sort((a, b) => a.order.orderId.localeCompare(b.order.orderId));
  }
  if (sort === 'effect') {
    return copy.sort((a, b) => {
      const ea = a.evaluation?.effect ?? -Infinity;
      const eb = b.evaluation?.effect ?? -Infinity;
      return eb - ea || a.order.orderId.localeCompare(b.order.orderId);
    });
  }
  return copy.sort(
    (a, b) =>
      BUCKET_ORDER[orderBucket(a)] - BUCKET_ORDER[orderBucket(b)] ||
      a.order.orderId.localeCompare(b.order.orderId),
  );
}
