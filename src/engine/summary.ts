/**
 * Сводка для менеджера платформы (UX-23): агрегаты экономики/дефектов/зависимостей
 * без сырых данных клиента и ноу-хау. Подпись «Клиент: … (демо)».
 */
import type { EconomicsReport } from './economics';

export interface ManagerSummaryInput {
  clientLabel: string;
  economics: EconomicsReport;
  defectsCount: number;
  dependenciesCount: number;
}

export function managerSummaryMarkdown(input: ManagerSummaryInput): string {
  const { clientLabel, economics, defectsCount, dependenciesCount } = input;
  return [
    '# Сводка для менеджера платформы',
    '',
    `Клиент: ${clientLabel} (демо)`,
    '',
    '## Экономика (агрегаты)',
    `- Не потребуется при отказе (нетто): делянок ${economics.net.freedPlotsNet}, геномный анализ ${economics.net.freedGenomicNetMln.toFixed(2)} млн ₽ (высвобождено ${economics.net.freedPlotsGross}, использовано переносом ${economics.net.usedPlots})`,
    `- Переадресации без роста затрат: ${economics.transfers.length}`,
    `- Незанятые ниши (замена): ${economics.replacements.length}`,
    '',
    '## Данные и зависимости',
    `- Дефекты данных: ${defectsCount}`,
    `- Прозрачные зависимости: ${dependenciesCount}`,
    '',
    '_Только агрегаты: без сырых данных клиента, портфеля и ноу-хау._',
    '',
  ].join('\n');
}
