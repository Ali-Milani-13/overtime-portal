export function validateNationalId(value: string): boolean {
  if (!value || value.length !== 10 || isNaN(Number(value))) return false;
  const digits = value.split("").map(Number);
  if (digits.every((d) => d === digits[0])) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += digits[i] * (10 - i);
  const remainder = sum % 11;
  const check = remainder < 2 ? remainder : 11 - remainder;
  return digits[9] === check;
}

export function validatePhone(value: string): boolean {
  return value.length === 11 && value.startsWith("09") && !isNaN(Number(value));
}
