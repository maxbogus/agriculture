/** Склонение слова «год» по числу и подписи сроков (UX-14). */

/** 1 год, 2–4 года, 5+ лет (учёт 11–14). */
export function yearsWord(n: number): string {
  const mod100 = Math.abs(n) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'лет';
  if (mod10 === 1) return 'год';
  if (mod10 >= 2 && mod10 <= 4) return 'года';
  return 'лет';
}

/** Подпись «N год/года/лет». */
export function yearsLabel(n: number): string {
  return `${n} ${yearsWord(n)}`;
}

/** Диапазон «min–max год/года/лет» (склонение по верхней границе). */
export function yearsRangeLabel(min: number, max: number): string {
  return `${min}–${max} ${yearsWord(max)}`;
}


/** Локальное время «ДД.ММ.ГГГГ, ЧЧ:ММ» без ISO UTC (UX-21). */
export function formatLocalDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Относительное время: «только что», «5 мин назад», «2 ч назад», «3 дн назад» (UX-21). */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diffMs = now.getTime() - time;
  const future = diffMs < 0;
  const abs = Math.abs(diffMs);
  const minutes = Math.floor(abs / 60000);
  if (minutes < 1) return 'только что';
  const prefix = future ? 'через ' : '';
  const suffix = future ? '' : ' назад';
  if (minutes < 60) return `${prefix}${minutes} мин${suffix}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${prefix}${hours} ч${suffix}`;
  const days = Math.floor(hours / 24);
  return `${prefix}${days} дн${suffix}`;
}

/** «18.12.2026, 22:38 (5 мин назад)» — локальное время + relative (UX-21). */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const local = formatLocalDateTime(iso);
  const rel = relativeTime(iso, now);
  return rel.length > 0 ? `${local} (${rel})` : local;
}

/** Кратность «делянок / свободных» (×): 3 → «3,0×», 1.25 → «1,25×» (UX-20). */
export function multipleLabel(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
  return `${text.replace('.', ',')}×`;
}
