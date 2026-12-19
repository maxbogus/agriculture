import type { EconomicsReport } from '@/engine/economics';
import { multipleLabel } from '@/engine/format';

export function EconomicsPanel({ report }: { report: EconomicsReport }) {
  const hasAnything =
    report.savings.length > 0 || report.transfers.length > 0 || report.replacements.length > 0;

  return (
    <section className="panel">
      <h3>Экономика для клиента (§6)</h3>
      <p className="muted">
        Считаем в затратах и мощностях (эффект дан без единиц — выручку на этих данных не посчитать).
      </p>
      {!hasAnything && <p className="muted">Нет значимых экономических эффектов.</p>}

      {report.savings.length > 0 && (
        <>
          <h4>Не потребуется при отказе</h4>
          <table className="economics">
            <thead>
              <tr>
                <th>Заказ</th>
                <th>Направление</th>
                <th>Делянок</th>
                <th>Делянок/свободных (×)</th>
                <th>Экономия, млн ₽</th>
                <th>Причина</th>
              </tr>
            </thead>
            <tbody>
              {report.savings.map((item) => (
                <tr key={item.orderId}>
                  <td>{item.orderId}</td>
                  <td>
                    {item.traitId} × {item.regionCode}
                  </td>
                  <td>{item.freedPlots}</td>
                  <td>{multipleLabel(item.freedPlotsMultiple)}</td>
                  <td>{item.savedGenomicMln}</td>
                  <td>{item.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h4>Нетто: высвобождено − использовано</h4>
          <p className="muted">
            Переадресация переиспользует те же делянки и геномный анализ — в нетто они вычтены
            как использованные, без двойного счёта.
          </p>
          <table className="economics">
            <thead>
              <tr>
                <th>Показатель</th>
                <th>Делянок</th>
                <th>Геномный анализ, млн ₽</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Высвобождено при отказе</td>
                <td>{report.net.freedPlotsGross}</td>
                <td>{report.net.freedGenomicGrossMln.toFixed(2)}</td>
              </tr>
              <tr>
                <td>Использовано переадресацией</td>
                <td>{report.net.usedPlots}</td>
                <td>{report.net.usedGenomicMln.toFixed(2)}</td>
              </tr>
              <tr>
                <td>
                  <strong>Нетто</strong>
                </td>
                <td>
                  <strong>{report.net.freedPlotsNet}</strong>
                </td>
                <td>
                  <strong>{report.net.freedGenomicNetMln.toFixed(2)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}

      {report.transfers.length > 0 && (
        <>
          <h4>Переадресация без роста затрат</h4>
          <table className="economics">
            <thead>
              <tr>
                <th>Заказ</th>
                <th>Направление</th>
                <th>Откуда → куда</th>
                <th>Эффект</th>
                <th>Делянок</th>
                <th>Цикл</th>
                <th>Геномный анализ, млн ₽</th>
              </tr>
            </thead>
            <tbody>
              {report.transfers.map((item) => (
                <tr key={item.orderId}>
                  <td>{item.orderId}</td>
                  <td>{item.traitId}</td>
                  <td>
                    {item.fromRegion} → {item.toRegion}
                  </td>
                  <td>
                    {item.effectFrom.toFixed(2)} → {item.effectTo.toFixed(2)}
                  </td>
                  <td>{item.plots}</td>
                  <td>{item.cycleYears}</td>
                  <td>{item.genomicCostMln}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {report.replacements.length > 0 && (
        <>
          <h4>Незанятые ниши (замена)</h4>
          <table className="economics">
            <thead>
              <tr>
                <th>Направление</th>
                <th>Регионы (эффект)</th>
                <th>Делянок всего</th>
                <th>Геномный анализ, млн ₽</th>
                <th>Цикл</th>
              </tr>
            </thead>
            <tbody>
              {report.replacements.slice(0, 6).map((item) => (
                <tr key={item.traitId}>
                  <td>
                    {item.traitId} · {item.trait} ({item.culture})
                  </td>
                  <td>
                    {item.regions
                      .map((region) => `${region.regionCode} ${region.effect.toFixed(2)}`)
                      .join(', ')}
                  </td>
                  <td>{item.plotsTotal}</td>
                  <td>{item.genomicCostMln}</td>
                  <td>{item.cycleYears}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
