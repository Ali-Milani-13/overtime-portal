/**
 * Shared form-field classes. TextField, SelectField, SearchableSelect,
 * JalaliDatePicker and SearchableMultiSelect all use these so the controls look the same.
 */
export const labelClass = "mb-1.5 block text-sm font-semibold text-gray-700";
export const labelCompactClass = "mb-1 block text-xs font-semibold text-gray-600";
export const hintClass = "mt-1.5 text-xs leading-5 text-gray-500";
export const errorClass = "mt-1.5 text-xs font-medium leading-5 text-red-600";

const controlBase =
  "ui-control block w-full rounded-xl border bg-white text-sm text-gray-900 shadow-xs transition-[border-color,box-shadow,background-color] " +
  "placeholder:text-gray-400 focus:outline-none focus:ring-[3px] " +
  "disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400 disabled:shadow-none";

const controlNormal =
  "border-gray-300 hover:border-gray-400 focus:border-primary focus:ring-primary/20";
const controlInvalid =
  "border-red-400 hover:border-red-500 focus:border-red-500 focus:ring-red-500/20";

export function controlClass(options: { error?: boolean; compact?: boolean } = {}): string {
  const size = options.compact ? "h-10 px-3" : "h-11 px-3.5";
  return `${controlBase} ${size} ${options.error ? controlInvalid : controlNormal}`;
}
