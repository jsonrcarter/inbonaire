/**
 * Formats a numeric or string price value as a USD currency string.
 * @param amount Number or string amount to format
 * @returns Formatted price string e.g. "$12.50"
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || amount === '') return '';
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(num)) return String(amount);
  return '$' + num.toFixed(2).replace(/\.00$/, '');
}
