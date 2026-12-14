"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  timerSeconds?: number;
  disabled?: boolean;
  onResend?: () => void;
}

const LENGTH = 6;

export default function OtpInput({
  value,
  onChange,
  onComplete,
  timerSeconds = 0,
  disabled = false,
  onResend,
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const [secondsLeft, setSecondsLeft] = useState(timerSeconds);

  const chars = useMemo(
    () => Array.from({ length: LENGTH }, (_, index) => value[index] ?? ""),
    [value]
  );

  useEffect(() => {
    if (timerSeconds <= 0) return;
    setSecondsLeft(timerSeconds);
    const interval = window.setInterval(() => {
      setSecondsLeft((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerSeconds]);

  useEffect(() => {
    if (!disabled) inputsRef.current[0]?.focus();
  }, [disabled]);

  const commit = (next: string[]): void => {
    const joined = next.join("");
    onChange(joined);
    if (next.every((char) => char !== "") && onComplete) {
      onComplete(joined);
    }
  };

  const handleChange = (index: number, raw: string): void => {
    // Convert Persian numbers to standard English digits
    const englishRaw = raw.replace(/[0-9]/g, d => '0123456789'.indexOf(d).toString());
    const digit = englishRaw.replace(/\D/g, "").slice(-1);

    if (!digit) {
      if (chars[index]) {
        const next = [...chars];
        next[index] = "";
        commit(next);
      }
      return;
    }
    const next = [...chars];
    next[index] = digit;
    commit(next);
    if (index < LENGTH - 1) inputsRef.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, key: string): void => {
    if (key !== "Backspace") return;
    const next = [...chars];
    if (next[index]) {
      next[index] = "";
      commit(next);
      return;
    }
    if (index > 0) {
      next[index - 1] = "";
      commit(next);
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>): void => {
    event.preventDefault();
    const pastedText = event.clipboardData.getData("text");
    const englishText = pastedText.replace(/[0-9]/g, d => '0123456789'.indexOf(d).toString());
    const digits = englishText
      .replace(/\D/g, "")
      .slice(0, LENGTH)
      .split("");
    if (digits.length === 0) return;
    const next = Array.from({ length: LENGTH }, (_, index) => digits[index] ?? "");
    commit(next);
    inputsRef.current[Math.min(digits.length, LENGTH - 1)]?.focus();
  };

  const handleKeyEvent = (index: number) =>
    function handler(event: KeyboardEvent<HTMLInputElement>) {
      handleKeyDown(index, event.key);
    };

  const timerLabel = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60
  ).padStart(2, "0")}`;

  return (
    <div className="flex flex-col items-center gap-5">
      <div dir="ltr" role="group" aria-label="Six-digit one-time code" className="flex justify-center gap-2.5 sm:gap-3" onPaste={handlePaste}>
        {chars.map((char, index) => (
          <input
            key={index}
            ref={(element) => {
              inputsRef.current[index] = element;
            }}
            value={char}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={handleKeyEvent(index)}
            onFocus={(event) => event.target.select()}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={1}
            disabled={disabled}
            aria-label={`Digit ${(index + 1).toLocaleString("en-GB")}`}
            className={`h-14 w-11 rounded-lg border bg-white text-center text-2xl font-bold tabular-nums text-gray-900 shadow-xs transition-[border-color,box-shadow] focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/20 disabled:bg-gray-50 disabled:text-gray-400 sm:w-12 ${
              char ? "border-primary-300 bg-primary-50/50" : "border-gray-300"
            }`}
          />
        ))}
      </div>
      {timerSeconds > 0 && (
        <p className="text-sm text-gray-500" aria-live="off">
          {secondsLeft > 0 ? (
            <>
              Code valid for <span dir="ltr" className="font-semibold tabular-nums text-gray-700">{timerLabel}</span>
            </>
          ) : (
            "The time allowed to enter the code has ended."
          )}
          {secondsLeft === 0 && onResend && (
            <button
              type="button"
              onClick={onResend}
              className="ms-2 font-semibold text-primary hover:underline"
            >
              Resend
            </button>
          )}
        </p>
      )}
    </div>
  );
}
