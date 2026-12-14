export type ButtonVariant = "primary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

/** Shared base for every button and button link */
export const buttonBase =
  "ui-button inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors " +
  "focus-visible:outline-none focus-visible:ring-[3px] " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

export const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "ui-button-primary bg-primary text-white shadow-xs hover:bg-primary-700 active:bg-primary-800 focus-visible:ring-primary/35",
  outline:
    "ui-button-outline border border-gray-300 bg-white text-gray-700 shadow-xs hover:border-gray-400 hover:bg-gray-50 active:bg-gray-100 focus-visible:ring-primary/25",
  ghost:
    "text-gray-600 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200 focus-visible:ring-primary/25",
  danger:
    "bg-red-600 text-white shadow-xs hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-500/35",
};

export const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 py-1.5 text-sm",
  md: "min-h-10 px-4 py-2 text-sm",
  lg: "min-h-11 px-5 py-2.5 text-[15px]",
  xl: "min-h-12 px-6 py-3 text-base",
};
