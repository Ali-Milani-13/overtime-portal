"use client";

import { useEffect } from "react";
import MainButton from "@/components/button";
import Icon from "@/components/ui/icon";

export default function PanelError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => console.error(error), [error]);
  return (
    <div
      role="alert"
      className="mx-auto my-16 w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10"
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
        <Icon name="alert" className="h-6 w-6" />
      </span>
      <h2 className="mt-5 text-xl font-bold text-gray-900">This section could not be loaded</h2>
      <p className="mt-2 text-sm leading-7 text-gray-600">
        Check the connection to the server and your account permissions, then try again.
      </p>
      <MainButton onClick={reset} className="mt-6">
        <Icon name="refresh" className="h-4 w-4" />
        Try again
      </MainButton>
    </div>
  );
}
