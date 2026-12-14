"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";

interface FileUploadProps {
  label?: string;
  accept?: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  /** Preview of the signature already stored on the server */
  existingUrl?: string | null;
  error?: string;
  hint?: string;
  disabled?: boolean;
  maxSizeMb?: number;
}

const DEFAULT_ACCEPT = "image/jpeg,image/png";
const DEFAULT_MAX_MB = 2;

export default function FileUpload({
  label,
  accept = DEFAULT_ACCEPT,
  file,
  onFileChange,
  existingUrl,
  error,
  hint,
  disabled,
  maxSizeMb = DEFAULT_MAX_MB,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [localError, setLocalError] = useState("");

  const acceptList = accept
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  const objectUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const validate = (candidate: File): string => {
    if (acceptList.length && !acceptList.includes(candidate.type.toLowerCase())) {
      return "This file type is not allowed. Use JPEG or PNG.";
    }
    if (candidate.size > maxSizeMb * 1024 * 1024) {
      return `File must be ${maxSizeMb} MB or smaller`;
    }
    return "";
  };

  const select = (candidate: File | null | undefined) => {
    if (!candidate || disabled) return;
    const message = validate(candidate);
    setLocalError(message);
    if (message) return;
    onFileChange(candidate);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    select(event.dataTransfer.files?.[0]);
  };

  const handleInput = (files: FileList | null) => {
    select(files?.[0]);
  };

  const shownError = error || localError;
  const previewUrl = objectUrl ?? existingUrl ?? null;
  const formatsLabel = acceptList
    .map((item) => item.split("/")[1]?.toUpperCase() ?? item)
    .join(" / ");

  return (
    <div className="w-full">
      {label && <p className="mb-2 block text-[15px] font-bold text-gray-800">{label}</p>}

      {previewUrl ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="File preview"
              className="h-28 w-40 rounded-xl border border-gray-100 bg-white object-contain p-2"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-gray-800">
                {file ? file.name : "Current signature"}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {file
                  ? `${(file.size / 1024).toFixed(0)} KB`
                  : "Stored on the server"}
              </p>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setLocalError("");
                  onFileChange(null);
                }}
                className="mt-3 rounded-xl border border-red-100 px-3 py-1.5 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                {file ? "Remove selected file" : "Remove current signature"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white px-6 py-10 text-center transition-colors ${
            dragOver ? "border-primary bg-primary/5" : "border-gray-300 hover:border-primary/50"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            />
          </svg>
          <p className="mt-3 text-sm font-bold text-gray-700">
            {file ? file.name : "Choose a file, or drag it here"}
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Allowed formats: {formatsLabel} — maximum {maxSizeMb} MB
          </p>
          <input
            type="file"
            hidden
            ref={inputRef}
            accept={accept}
            disabled={disabled}
            onChange={(event) => {
              handleInput(event.target.files);
              event.target.value = "";
            }}
          />
        </div>
      )}

      {shownError ? (
        <p className="mt-1.5 text-xs font-bold text-red-600">{shownError}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}
