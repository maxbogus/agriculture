/**
 * Глобальная плавающая кнопка ассистента (UX-28).
 *
 * Была в шапке среди служебных элементов — вынесена в фиксированную кнопку
 * в правом нижнем углу: видна на всех экранах (CJM / Журнал / Доступы) и при
 * прокрутке, не перекрывает контент (у `.app` добавлен нижний отступ).
 */
export interface AssistantLauncherProps {
  /** Открыто ли окно ассистента (для `aria-expanded`). */
  open: boolean;
  onToggle: () => void;
}

export function AssistantLauncher({ open, onToggle }: AssistantLauncherProps) {
  return (
    <button
      type="button"
      className="assistant-fab"
      aria-label="Ассистент"
      aria-expanded={open}
      onClick={onToggle}
    >
      Ассистент
    </button>
  );
}