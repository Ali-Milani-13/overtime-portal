"use client";

export type ChartPoint = {
  label: string;
  count: number;
};

const PALETTE = ["#1f4e79", "#3a6fa0", "#5e8bb8", "#98b4d1", "#1a4268", "#163754", "#7aa0c4", "#c5d4e6"];

function percent(count: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((count / total) * 100);
}

export function DonutChart({
  title,
  points,
  onSelect,
}: {
  title: string;
  points: ChartPoint[];
  onSelect?: (point: ChartPoint) => void;
}) {
  const total = points.reduce((sum, point) => sum + point.count, 0);
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-black text-gray-800">{title}</h2>
      <p className="mt-1 text-xs text-gray-500">{total.toLocaleString("en-GB")} people</p>
      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
        <svg viewBox="0 0 180 180" className="h-40 w-40 shrink-0" role="img" aria-label={title}>
          <circle cx="90" cy="90" r={radius} fill="none" stroke="#e4ebf3" strokeWidth="22" />
          {total > 0 &&
            points.map((point, index) => {
              const length = (point.count / total) * circumference;
              const dash = `${length} ${circumference - length}`;
              const rotation = (offset / circumference) * 360 - 90;
              offset += length;
              return (
                <circle
                  key={point.label}
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={PALETTE[index % PALETTE.length]}
                  strokeWidth="22"
                  strokeDasharray={dash}
                  strokeLinecap="butt"
                  transform={`rotate(${rotation} 90 90)`}
                  className={onSelect ? "cursor-pointer" : undefined}
                  onClick={() => onSelect?.(point)}
                >
                  <title>{`${point.label}: ${point.count} (${percent(point.count, total)}%)`}</title>
                </circle>
              );
            })}
          <circle cx="90" cy="90" r="42" className="fill-white" />
          <text x="90" y="86" textAnchor="middle" className="fill-gray-900 text-[22px] font-bold">
            {total.toLocaleString("en-GB")}
          </text>
          <text x="90" y="104" textAnchor="middle" className="fill-gray-500 text-[10px]">
            total
          </text>
        </svg>
        <ul className="w-full space-y-2">
          {points.map((point, index) => (
            <li key={point.label}>
              <button
                type="button"
                onClick={() => onSelect?.(point)}
                className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left text-sm hover:bg-gray-50"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ background: PALETTE[index % PALETTE.length] }}
                />
                <span className="min-w-0 flex-1 truncate text-gray-700">{point.label}</span>
                <span className="tabular-nums text-gray-900">{point.count.toLocaleString("en-GB")}</span>
                <span className="w-10 text-right tabular-nums text-xs text-gray-500">
                  {percent(point.count, total)}%
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ColumnChart({
  title,
  points,
  onSelect,
}: {
  title: string;
  points: ChartPoint[];
  onSelect?: (point: ChartPoint) => void;
}) {
  const total = points.reduce((sum, point) => sum + point.count, 0);
  const max = Math.max(1, ...points.map((point) => point.count));

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-sm font-black text-gray-800">{title}</h2>
      <p className="mt-1 text-xs text-gray-500">{total.toLocaleString("en-GB")} with a known value</p>
      <div className="mt-6 flex h-48 items-end gap-3">
        {points.map((point, index) => {
          const height = Math.max(4, Math.round((point.count / max) * 100));
          return (
            <button
              key={point.label}
              type="button"
              onClick={() => onSelect?.(point)}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
            >
              <span className="text-xs font-semibold tabular-nums text-gray-700">
                {point.count.toLocaleString("en-GB")}
              </span>
              <span
                className="w-full max-w-14 rounded-t-md transition-opacity group-hover:opacity-80"
                style={{
                  height: `${height}%`,
                  background: PALETTE[index % PALETTE.length],
                }}
                title={`${point.label}: ${point.count} (${percent(point.count, total)}%)`}
              />
              <span className="w-full truncate text-center text-[11px] text-gray-500">{point.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function RankChart({
  title,
  points,
  onSelect,
}: {
  title: string;
  points: ChartPoint[];
  onSelect?: (point: ChartPoint) => void;
}) {
  const total = points.reduce((sum, point) => sum + point.count, 0);
  const max = Math.max(1, ...points.map((point) => point.count));

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-black text-gray-800">{title}</h2>
        <span className="text-xs text-gray-500">{total.toLocaleString("en-GB")} people</span>
      </div>
      {points.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">Nothing to show.</p>
      ) : (
        <ol className="space-y-3">
          {points.map((point, index) => (
            <li key={point.label}>
              <button
                type="button"
                onClick={() => onSelect?.(point)}
                className="block w-full text-left"
              >
                <span className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span className="truncate text-gray-700">
                    <span className="mr-2 tabular-nums text-xs text-gray-400">{index + 1}</span>
                    {point.label}
                  </span>
                  <span className="shrink-0 tabular-nums text-gray-900">
                    {point.count.toLocaleString("en-GB")}
                    <span className="ml-2 text-xs text-gray-500">{percent(point.count, total)}%</span>
                  </span>
                </span>
                <span className="block h-2 overflow-hidden rounded-full bg-gray-100">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${Math.max(2, (point.count / max) * 100)}%`,
                      background: PALETTE[index % PALETTE.length],
                    }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
