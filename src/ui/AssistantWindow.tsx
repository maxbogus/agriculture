import { useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { evaluateDirection } from '@/engine/ranking';
import type { DirectionEvaluation } from '@/engine/ranking';
import type { ClientProfile } from '@/engine/types';
import type { AssistantContext } from '@/ml/assistant';
import type { IntentionMatch } from '@/ml/rules';
import { AssistantChat } from './AssistantChat';
import { DirectionCard } from './DirectionCard';
import type { AssistantMode } from './assistantWindow';

interface AssistantWindowProps {
  profile: ClientProfile;
  mode: AssistantMode;
  context: AssistantContext;
  intro: string;
  contextLabel: string;
  generalHint: string;
  contextualHint: string;
  onClose: () => void;
}

interface Position {
  left: number;
  top: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/** Отступ окна от краёв вьюпорта при перетаскивании. */
const EDGE = 8;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Единое плавающее окно ассистента (UX-26, доработка «единый запуск»).
 *
 * Запускается из глобальной плавающей кнопки «Ассистент» (UX-28), привязывается
 * к текущему окну (режим + подпись + вопрос-подсказка) и перетаскивается за
 * шапку. В режиме `intent` показывает карточку направления при совпадении.
 */
export function AssistantWindow({
  profile,
  mode,
  context,
  intro,
  contextLabel,
  generalHint,
  contextualHint,
  onClose,
}: AssistantWindowProps) {
  const [matched, setMatched] = useState<DirectionEvaluation | null>(null);
  const [pos, setPos] = useState<Position | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  const handleMatch = (match: IntentionMatch) => {
    if (mode !== 'intent') return;
    if (!match.traitId || !match.regionCode) return;
    setMatched(evaluateDirection(match.traitId, match.regionCode, profile));
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const box = boxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      width: rect.width,
      height: rect.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const maxLeft = Math.max(EDGE, window.innerWidth - drag.width - EDGE);
    const maxTop = Math.max(EDGE, window.innerHeight - drag.height - EDGE);
    const left = clamp(drag.originX + (event.clientX - drag.startX), EDGE, maxLeft);
    const top = clamp(drag.originY + (event.clientY - drag.startY), EDGE, maxTop);
    setPos({ left, top });
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  // Пока окно не двигали — работает CSS-позиция (top/right); после первого
  // перетаскивания управляем координатами через inline left/top.
  const style: CSSProperties | undefined = pos
    ? { left: pos.left, top: pos.top, right: 'auto' }
    : undefined;

  return (
    <div
      className="assistant-overlay"
      role="dialog"
      aria-label="Ассистент"
      ref={boxRef}
      style={style}
    >
      <div className="assistant-overlay__bar">
        <div
          className="assistant-overlay__handle"
          title="Перетащить окно"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <strong>Ассистент</strong>
          <span className="assistant-overlay__context">{contextLabel}</span>
        </div>
        <button type="button" onClick={onClose}>
          Закрыть
        </button>
      </div>
      <AssistantChat
        context={context}
        intro={intro}
        generalSuggestion={generalHint}
        contextualSuggestion={contextualHint}
        onMatch={handleMatch}
      />
      {matched && (
        <div className="intent-result">
          <h4>Карточка направления по намерению</h4>
          <DirectionCard evaluation={matched} />
        </div>
      )}
    </div>
  );
}
