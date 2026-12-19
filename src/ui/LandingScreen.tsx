/**
 * Лендинг с видео-заставкой (UX-27): показывается на старте приложения до входа.
 *
 * Видео — локальный ассет (`public/videos/agrotech-wow.mp4`), без внешних URL
 * (NFR-3/4 — офлайн). Autoplay `muted` из-за политики браузера; кнопка
 * «Пропустить» обязательна и служит офлайн-фолбэком, если видео не загрузилось.
 */
import { useState } from 'react';

export interface LandingScreenProps {
  onDone: () => void;
}

/** Показывать ли лендинг перед входом: пока пользователь его не пропустил. */
export function shouldShowLanding(landingDone: boolean): boolean {
  return !landingDone;
}

export function LandingScreen({ onDone }: LandingScreenProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const videoSrc = `${import.meta.env.BASE_URL}videos/agrotech-wow.mp4`;

  return (
    <div className="landing">
      <header className="landing__head">
        <h1>Приоритизация признаков · геномная селекция</h1>
        <p className="muted">
          Детерминированное ядро считает, ИИ-оболочка объясняет. Данные и модель остаются в
          браузере.
        </p>
      </header>

      {!videoFailed && (
        <video
          className="landing__video"
          src={videoSrc}
          autoPlay
          muted
          playsInline
          aria-label="Презентация решения Agrotech WOW Clip"
          onError={() => setVideoFailed(true)}
          onEnded={onDone}
        />
      )}

      {videoFailed && (
        <p className="landing__fallback muted">
          Видео недоступно офлайн — можно сразу перейти ко входу.
        </p>
      )}

      <div className="landing__actions">
        <button type="button" aria-label="Пропустить видео и перейти к входу" onClick={onDone}>
          Пропустить → Вход
        </button>
      </div>
    </div>
  );
}
