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
