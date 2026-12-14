export function normalizePersonnelSearch(value: string): string {
  const text = value.replace(/[0-9]/g, c => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[0-9]/g, c => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u064A\u0649]/g, "\u06CC").replace(/\u0643/g, "\u06A9")
    .replace(/[\u064b-\u065f\u0670\u200e\u200f]/g, "")
    .replace(/\u200c/g, " ").replace(/\s+/g, " ").trim();
  return /^[0-9 ,\u066C]+$/.test(text) ? text.replace(/[ ,\u066C]/g, "") : text;
}
