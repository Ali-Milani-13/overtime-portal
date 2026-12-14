export function normalizeDigits(value: string): string {
  return value.replace(/[0-9]/g, c => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[0-9]/g, c => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
}
