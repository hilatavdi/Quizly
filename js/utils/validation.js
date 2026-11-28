/**
 * Validates an Israeli ID number (9 digits with a check digit).
 * Each digit is multiplied by 1 or 2 alternately; two-digit products are
 * reduced by summing their digits. The total must be divisible by 10.
 */
export function isValidIsraeliId(id) {
  const value = String(id ?? '').trim();
  if (!/^\d{9}$/.test(value) || /^0+$/.test(value)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let product = Number(value[i]) * ((i % 2) + 1);
    if (product > 9) product -= 9;
    sum += product;
  }
  return sum % 10 === 0;
}
