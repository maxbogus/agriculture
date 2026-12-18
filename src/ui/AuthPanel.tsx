/**
 * Экран входа (демо-аккаунты по ролям) + подсказка пароля и автозаполнение.
 *
 * По аналогии с `finance_academy`: пароль публичен для жюри/демо, хеш — в
 * слое данных. Форма лишь подставляет логин/пароль, сам ввод идёт через
 * `signIn` (сверка SHA-256-хеша в браузере).
 *
 * Доступность: таблица с `<caption>`, `scope="col"` на всех заголовках,
 * уникальные `aria-label` кнопок подстановки; ошибка — в `role="alert"` с
 * `aria-describedby`; поля с `name` и `autocomplete` для менеджеров паролей.
 */
import { useState } from 'react';
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  accountButtonLabel,
  groupAccountsByCompany,
} from '@/auth/accounts';
import { useAuth } from '@/auth/AuthContext';

const ACCOUNT_GROUPS = groupAccountsByCompany(DEMO_ACCOUNTS);

export function AuthPanel() {
  const { signIn } = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const describedBy = error !== null ? 'auth-error' : undefined;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const ok = await signIn(login, password);
    setBusy(false);
    if (!ok) setError('Неверный логин или пароль.');
  };

  const fillAccount = (nextLogin: string, nextPassword: string) => {
    setLogin(nextLogin);
    setPassword(nextPassword);
    setError(null);
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(DEMO_PASSWORD);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API недоступен в небезопасном контексте — пароль виден рядом.
      setCopied(false);
    }
  };

  return (
    <div className="app">
      <header className="app__head">
        <h1>Приоритизация признаков · геномная селекция</h1>
        <p className="muted">
          Выберите сотрудника — компания (профиль) определится по аккаунту. RBAC по ролям,
          данные, сессия и журнал доступа остаются в браузере.
        </p>
      </header>

      <section className="panel">
        <h3>Вход</h3>
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <input
            name="username"
            autoComplete="username"
            value={login}
            onChange={(event) => setLogin(event.target.value)}
            placeholder="логин"
            aria-label="Логин"
            aria-describedby={describedBy}
          />
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="пароль"
            aria-label="Пароль"
            aria-describedby={describedBy}
          />
          <button type="submit" disabled={busy || login.trim() === '' || password === ''}>
            Войти
          </button>
        </form>
        {error !== null && (
          <p id="auth-error" role="alert" className="warn">{error}</p>
        )}

        <h4>Демо-аккаунты</h4>
        <p className="auth__password">
          <span>
            Пароль: <code>{DEMO_PASSWORD}</code>
          </span>
          <button
            type="button"
            onClick={() => void copyPassword()}
            aria-label={`Скопировать пароль ${DEMO_PASSWORD}`}
          >
            {copied ? 'Скопировано' : 'Скопировать'}
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? 'Пароль скопирован в буфер обмена.' : ''}
          </span>
        </p>

        <table>
          <caption className="sr-only">Демо-аккаунты</caption>
          <thead>
            <tr>
              <th scope="col">Роль</th>
              <th scope="col">Компания</th>
              <th scope="col">Логин</th>
              <th scope="col">Что видит</th>
              <th scope="col">Действие</th>
            </tr>
          </thead>
          {ACCOUNT_GROUPS.map((group) => (
            <tbody key={group.company}>
              <tr className="auth__group">
                <th scope="rowgroup" colSpan={5}>{group.company}</th>
              </tr>
              {group.accounts.map((account) => (
                <tr key={account.id}>
                  <td>{account.roleLabel}</td>
                  <td>{account.companyLabel}</td>
                  <td>
                    <code>{account.login}</code>
                  </td>
                  <td>
                    <details>
                      <summary>Что видит</summary>
                      <p className="muted">{account.hint}</p>
                    </details>
                  </td>
                  <td>
                    <button
                      type="button"
                      aria-label={accountButtonLabel(account)}
                      onClick={() => fillAccount(account.login, account.demoPassword)}
                    >
                      Подставить
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </section>
    </div>
  );
}
