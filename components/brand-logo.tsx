"use client";

import { useId } from "react";

export default function BrandLogo({ size = 40 }: { size?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="ui-brand-mark shrink-0"
    >
      <defs>
        <linearGradient id={`${id}-face`} x1="6" y1="2" x2="42" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4d93c9" />
          <stop offset="0.55" stopColor="#1f4e79" />
          <stop offset="1" stopColor="#10283f" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d7e7f6" />
          <stop offset="1" stopColor="#7aa0c4" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${id}-edge)`} />
      <rect x="2.2" y="2.2" width="43.6" height="43.6" rx="11.2" fill={`url(#${id}-face)`} />
      <path
        d="M12.2 33.6V15.2h4.7l7.1 10.6 7.1-10.6h4.7v18.4h-3.8V22.2l-5.7 8.5h-4.6l-5.7-8.5v11.4h-3.8z"
        fill="#fff"
      />
      <path d="M14.5 36.4h19" stroke="#c5daf0" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
