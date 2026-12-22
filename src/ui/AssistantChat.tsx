import { useState } from 'react';
import { respondWithModel } from '@/ml/assistant';
import type { AssistantContext } from '@/ml/assistant';
import { getZeroShotPipeline } from '@/ml/client';
import type { IntentionMatch } from '@/ml/rules';
import { uniqueButtons } from './assistantActions';

interface ChatLine {
  role: 'user' | 'bot';
  text: string;
}

interface AssistantChatProps {
  context?: AssistantContext;
  title?: string;
  intro?: string;
  /** Колбэк при распознанном намерении (trait × регион) — для карточки направления. */
  onMatch?: (match: IntentionMatch) => void;
  /** Общий вопрос-подсказка (одинаков для всех окон). */
  generalSuggestion?: string;
  /** Вопрос-подсказка, привязанный к окну, из которого запущен ассистент. */
  contextualSuggestion?: string;
}

const DEFAULT_INTRO =
  'Здравствуйте! Опишите намерение словами — например: «пшеница пораньше на Юге». Напишите «что умеешь?» для подсказки.';

/** Чат-эмуляция: детерминированный диалог поверх T0-правил (без сети и LLM). */
export function AssistantChat({
  context = {},
  title,
  intro = DEFAULT_INTRO,
  onMatch,
  generalSuggestion,
  contextualSuggestion,
}: AssistantChatProps) {
  const [messages, setMessages] = useState<ChatLine[]>([{ role: 'bot', text: intro }]);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  // UX-30: подсказки-кнопки — уникальные по тексту (без одинаковых кнопок).
  const hintButtons = uniqueButtons([generalSuggestion, contextualSuggestion]);
  const suggestionButtons = uniqueButtons(suggestions).filter(
    (label) => !hintButtons.includes(label),
  );

  const send = (raw: string) => {
    const text = raw.trim();
    if (text.length === 0) return;
    // ML-09: тип запроса — T0-эвристики, при fallback — загруженная zero-shot модель.
    void (async () => {
      const reply = await respondWithModel(text, context, getZeroShotPipeline());
      if (onMatch && reply.match) onMatch(reply.match);
      setMessages((prev) => [...prev, { role: 'user', text }, { role: 'bot', text: reply.text }]);
      setSuggestions(reply.suggestions);
      setInput('');
    })();
  };

  return (
    <section className="panel chat">
      {title && <h3>{title}</h3>}
      <ul className="chat__log">
        {messages.map((line, index) => (
          <li key={index} className={`chat__line chat__line--${line.role}`}>
            {line.text}
          </li>
        ))}
      </ul>
      {suggestionButtons.length > 0 && (
        <div className="row chat__suggestions">
          {suggestionButtons.map((label) => (
            <button key={label} type="button" onClick={() => send(label)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {hintButtons.length > 0 && (
        <div className="row chat__hints">
          {hintButtons.map((label) => (
            <button key={label} type="button" onClick={() => send(label)}>
              {label}
            </button>
          ))}
        </div>
      )}
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="например: пшеница пораньше на Юге"
        />
        <button type="submit" disabled={input.trim().length === 0}>
          Отправить
        </button>
      </form>
    </section>
  );
}
