import React from "react";

// Extra fields on the Column type
export interface Column<T> {
  key: keyof T | string;
  label: string;
  align?: "right" | "center" | "left";
  isFormattedNumber?: boolean; // Group digits in thousands
  render?: (value: any, row: T) => React.ReactNode; // Custom cell renderer
}

interface MainTableProps<T> {
  columns: Column<T>[];
  data: T[];
  showRowNumber?: boolean;
}

export default function MainTable<T extends { id?: string | number }>({
  columns,
  data,
  showRowNumber = true,
}: MainTableProps<T>) {
  // Format numbers with thousands separators
  const formatNumber = (val: any) => {
    if (val === null || val === undefined || val === "") return "-";
    const num = Number(val);
    if (isNaN(num)) return val;
    return num.toLocaleString("en-GB");
  };

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-gray-300 shadow-sm mt-6">
      <table className="w-full min-w-125 border-collapse bg-white text-right text-sm text-gray-700">
        <thead className="bg-gray-100 font-semibold text-gray-800">
          <tr>
            {showRowNumber && (
              <th className="border border-gray-300 px-4 py-2.5 w-20 text-center bg-gray-200">
                No.
              </th>
            )}
            {columns.map((col, index) => (
              <th
                key={String(col.key) || index}
                className={`border border-gray-300 px-4 py-2.5 ${
                  col.align === "center"
                    ? "text-center"
                    : col.align === "left"
                    ? "text-left"
                    : "text-right"
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (showRowNumber ? 1 : 0)}
                className="border border-gray-300 p-8 text-center text-gray-400"
              >
                Nothing to show.
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr
                key={row.id ?? rowIndex}
                className="hover:bg-blue-50/50 transition-colors duration-150 odd:bg-white even:bg-gray-50/50"
              >
                {showRowNumber && (
                  <td className="border border-gray-300 px-4 py-2 text-center text-gray-500 bg-gray-50 font-medium">
                    {rowIndex + 1}
                  </td>
                )}

                {columns.map((col, colIndex) => {
                  const rawValue = row[col.key as keyof T];

                  // Choose what to display:
                  let displayValue: React.ReactNode;

                  if (col.render) {
                    displayValue = col.render(rawValue, row);
                  } else if (col.isFormattedNumber) {
                    displayValue = formatNumber(rawValue);
                  } else {
                    displayValue = String(rawValue ?? "-");
                  }

                  return (
                    <td
                      key={String(col.key) || colIndex}
                      className={`border border-gray-300 px-4 py-2 ${
                        col.align === "center"
                          ? "text-center"
                          : col.align === "left"
                          ? "text-left"
                          : "text-right"
                      }`}
                    >
                      {displayValue}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
