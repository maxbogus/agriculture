/**
 * UX-10 — фильтры, сортировка и пагинация «Подбора» (DiscoverView).
 * Чистые функции: список направлений → отфильтрованный/отсортированный/постраничный срез.
 */
import type { DirectionEvaluation } from '@/engine/ranking';

export const ALL = 'all';

export interface DiscoverFilters {
  regionCode: string;
  culture: string;
  traitId: string;
  status: string;
  fitsCapacity: boolean;
  fitsBudget: boolean;
  nicheFree: boolean;
}

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  regionCode: ALL,
  culture: ALL,
  traitId: ALL,
  status: ALL,
  fitsCapacity: false,
  fitsBudget: false,
  nicheFree: false,
};

/**
 * Дефолтный набор фильтров «Подбора» (RS-1): при дефиците мощностей по
 * умолчанию показываем только выполнимые направления (recommend), иначе — все.
 */
export function defaultDiscoverFilters(hasCapacityDeficit: boolean): DiscoverFilters {
  return hasCapacityDeficit
    ? { ...DEFAULT_DISCOVER_FILTERS, status: 'recommend' }
    : { ...DEFAULT_DISCOVER_FILTERS };
}

export const DISCOVER_PAGE_SIZE = 10;

const CONFIDENCE_RANK: Record<DirectionEvaluation['confidence'], number> = {
  высокий: 3,
  средний: 2,
  низкий: 1,
};

/** Порядок карточек: рекомендации → остальные, по баллу, при равенстве — по уверенности. */
export function sortDirections(items: readonly DirectionEvaluation[]): DirectionEvaluation[] {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'recommend' ? -1 : 1;
    return (
      b.transparentScore - a.transparentScore ||
      CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence]
    );
  });
}

/** Фильтры подбора: регион, культура, признак, статус, мощности, бюджет, ниша. */
export function filterDirections(
  items: readonly DirectionEvaluation[],
  filters: DiscoverFilters,
): DirectionEvaluation[] {
  return items.filter((item) => {
    if (filters.regionCode !== ALL && item.regionCode !== filters.regionCode) return false;
    if (filters.culture !== ALL && item.culture !== filters.culture) return false;
    if (filters.traitId !== ALL && item.traitId !== filters.traitId) return false;
    if (filters.status !== ALL && item.status !== filters.status) return false;
    if (filters.fitsCapacity && !item.capacity.fits) return false;
    if (filters.fitsBudget && !item.gates.budgetFits) return false;
    if (filters.nicheFree && item.occupied) return false;
    return true;
  });
}

/** Число страниц (минимум 1). */
export function pageCount(total: number, pageSize: number = DISCOVER_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Срез страницы (page — с нуля; выход за границы даёт пустой массив). */
export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number = DISCOVER_PAGE_SIZE,
): T[] {
  const start = Math.max(0, page) * pageSize;
  return items.slice(start, start + pageSize);
}
