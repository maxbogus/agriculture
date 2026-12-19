/** Валидация данных компании: регион∈профиль, Σ«в работе»≤ёмкость, баланс (UX-19). */
import { portfolioForCompany } from './data';
import {
  getCatalogTrait,
  resolveProfileRegions,
  resolveRegionCode,
  resolveTraitId,
} from './references';
import type { ClientProfile, PortfolioOrder } from './types';

export interface OrderValidation {
  orderId: string;
  traitId: string | null;
  regionCode: string;
  plots: number;
  status: string;
  /** Регион заказа входит в регионы профиля компании (изоляция контуров). */
  valid: boolean;
}

export interface PortfolioBalance {
  /** Всего делянок у компании (plotsTotal). */
  total: number;
  /** Занято по ёмкости: total − free. */
  occupied: number;
  /** Свободно под новые заказы (freePlots). */
  free: number;
  /** Σ «в работе» по портфелю (сырые данные — до изоляции). */
  inWork: number;
  /** Σ «заявлен» (новые заявки). */
  declared: number;
  /** Сколько заявленного влезает в план: min(declared, free). */
  plan: number;
  /** Дефицит новых заявок: max(0, declared − free). */
  deficit: number;
  /** Расхождения, которые нужно показать (не прятать). */
  discrepancies: string[];
}

export type ValidationIssueKind =
  | 'region-outside-profile'
  | 'in-work-exceeds-capacity'
  | 'balance-mismatch';

export interface ValidationIssue {
  kind: ValidationIssueKind;
  title: string;
  detail: string;
}

export interface PortfolioValidation {
  profileName: string;
  /** Регионы профиля компании. */
  regions: string[];
  orders: OrderValidation[];
  /** Заказы, чей регион вне профиля (не принадлежат компании). */
  invalidOrders: OrderValidation[];
  balance: PortfolioBalance;
  /** Σ«в работе» > ёмкости — показываем impossible-баннер. */
  impossible: boolean;
  issues: ValidationIssue[];
}

function orderPlots(traitId: string | null): number {
  const trait = traitId ? getCatalogTrait(traitId) : undefined;
  return trait?.plotsPerCycle ?? 0;
}

/**
 * Проверить портфель компании (UX-19): заказы с регионом вне профиля (изоляция),
 * Σ«в работе» против ёмкости (impossible), баланс всего/занято/свободно/заявлено/
 * план и расхождения. Не фильтрует — только флаги и surfaced-сообщения.
 */
export function validatePortfolio(
  profile: ClientProfile,
  portfolio: PortfolioOrder[] = portfolioForCompany(profile.company),
): PortfolioValidation {
  const regions = resolveProfileRegions(profile);
  const orders: OrderValidation[] = portfolio.map((order) => {
    const traitId = resolveTraitId(order.culture, order.traitName);
    const regionCode = resolveRegionCode(order.targetRegionCode) ?? order.targetRegionCode;
    return {
      orderId: order.orderId,
      traitId,
      regionCode,
      plots: orderPlots(traitId),
      status: order.status,
      valid: regions.includes(regionCode),
    };
  });

  const invalidOrders = orders.filter((item) => !item.valid);
  const inWork = orders
    .filter((item) => item.status === 'в работе')
    .reduce((sum, item) => sum + item.plots, 0);
  const declared = orders
    .filter((item) => item.status === 'заявлен')
    .reduce((sum, item) => sum + item.plots, 0);

  const total = profile.plotsTotal;
  const free = profile.freePlots;
  const occupied = total - free;
  const plan = Math.min(declared, free);
  const deficit = Math.max(0, declared - free);

  const discrepancies: string[] = [];
  if (inWork !== occupied) {
    discrepancies.push(
      `Занято по ёмкости ${occupied} ≠ «в работе» по портфелю ${inWork} (расхождение ${inWork - occupied})`,
    );
  }
  if (declared > free) {
    discrepancies.push(`Заявлено ${declared} > свободно ${free} — дефицит ${deficit}`);
  }

  const impossible = inWork > total;

  const issues: ValidationIssue[] = [];
  if (impossible) {
    issues.push({
      kind: 'in-work-exceeds-capacity',
      title: `Невозможно: «в работе» ${inWork} > ёмкости ${total}`,
      detail: `Сумма заказов «в работе» превышает все делянки компании «${profile.name}».`,
    });
  }
  if (invalidOrders.length > 0) {
    issues.push({
      kind: 'region-outside-profile',
      title: `Заказы вне регионов профиля (${regions.join(', ')}): ${invalidOrders.length}`,
      detail: invalidOrders.map((item) => `${item.orderId}: ${item.regionCode}`).join('; '),
    });
  }
  for (const line of discrepancies) {
    issues.push({
      kind: 'balance-mismatch',
      title: line,
      detail: 'Показываем расхождение, не прячем (UX-19).',
    });
  }

  return {
    profileName: profile.name,
    regions,
    orders,
    invalidOrders,
    balance: { total, occupied, free, inWork, declared, plan, deficit, discrepancies },
    impossible,
    issues,
  };
}
