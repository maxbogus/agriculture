import type { PortfolioValidation } from '@/engine/validation';

/** Валидация данных компании (UX-19): impossible-баннер, баланс делянок, расхождения. */
export function PortfolioValidationPanel({ validation }: { validation: PortfolioValidation }) {
  const { balance, issues, impossible } = validation;
  return (
    <section className="panel">
      {impossible && (
        <p className="capacity capacity--bad" role="alert">
          Невозможно: «в работе» {balance.inWork} &gt; ёмкости {balance.total} — данные портфеля не
          относятся к профилю компании.
        </p>
      )}
      <h3>Баланс делянок компании</h3>
      <table className="balance">
        <thead>
          <tr>
            <th scope="col">Всего</th>
            <th scope="col">Занято</th>
            <th scope="col">Свободно</th>
            <th scope="col">Заявлено</th>
            <th scope="col">План</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{balance.total}</td>
            <td>{balance.occupied}</td>
            <td>{balance.free}</td>
            <td>{balance.declared}</td>
            <td>{balance.plan}</td>
          </tr>
        </tbody>
      </table>
      {balance.deficit > 0 && (
        <p className="muted">Дефицит новых заявок: {balance.deficit} делянок.</p>
      )}
      {issues.length > 0 && (
        <ul className="defects">
          {issues.map((issue, index) => (
            <li key={`${issue.kind}:${index}`}>
              <strong>{issue.title}</strong>
              <div className="muted">{issue.detail}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
