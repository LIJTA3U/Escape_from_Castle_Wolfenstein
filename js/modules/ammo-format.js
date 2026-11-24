/** Shared Russian rocket-count formatting for the Panzerfaust HUD and notices. */
export function formatRocketAmmo(value) {
  const count = Math.max(0, Math.floor(Number(value) || 0));
  if (count === 0) return 'НЕТ РАКЕТ';

  const lastTwoDigits = count % 100;
  const lastDigit = count % 10;
  const noun = lastTwoDigits >= 11 && lastTwoDigits <= 14
    ? 'РАКЕТ'
    : lastDigit === 1
      ? 'РАКЕТА'
      : lastDigit >= 2 && lastDigit <= 4
        ? 'РАКЕТЫ'
        : 'РАКЕТ';
  return `${count} ${noun}`;
}
