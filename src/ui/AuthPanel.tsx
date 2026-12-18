/**
 * Экран входа (демо-аккаунты по ролям) + подсказка пароля и автозаполнение.
 *
 * По аналогии с `finance_academy`: пароль публичен для жюри/демо, хеш — в
 * слое данных. Форма лишь подставляет логин/пароль, сам ввод идёт через
 * `signIn` (сверка SHA-256-хеша в браузере).
 */
import { useState } from 'react';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/auth/accounts';
import { useAuth } from '@/auth/AuthContext';

export function AuthPanel() {
  const { signIn } = useAuth();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const ok = await signIn(login, password);
    setBusy(false);
    if (!ok) setError('Неверный логин или пароль.');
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
            value={login}
            onChange={(event) => setLogin(event.target.value)}
            placeholder="логин"
            aria-label="Логин"
          />
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="пароль"
            aria-label="Пароль"
          />
          <button type="submit" disabled={busy || login.trim() === '' || password === ''}>
            Войти
          </button>
        </form>
        {error && <p className="warn">{error}</p>}

        <h4>Демо-аккаунты (пароль: {DEMO_PASSWORD})</h4>
        <table>
          <thead>
            <tr>
              <th>Роль</th>
              <th>Компания</th>
              <th>Логин</th>
              <th>Что видит</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {DEMO_ACCOUNTS.map((account) => (
              <tr key={account.id}>
                <td>{account.roleLabel}</td>
                <td>{account.companyLabel}</td>
                <td>
                  <code>{account.login}</code>
                </td>
                <td className="muted">{account.hint}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => {
                      setLogin(account.login);
                      setPassword(account.demoPassword);
                      setError(null);
                    }}
                  >
                    Подставить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
