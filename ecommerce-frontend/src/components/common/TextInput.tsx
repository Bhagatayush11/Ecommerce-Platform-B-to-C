import { forwardRef, useId } from "react";
import type { InputHTMLAttributes } from "react";

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string | undefined;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(
  function TextInput(
    { className = "", error, hint, id, label, ...props },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const messageId = error
      ? `${inputId}-error`
      : hint
        ? `${inputId}-hint`
        : undefined;

    return (
      <div className="grid gap-1.5">
        <label
          className="text-sm font-medium text-slate-800"
          htmlFor={inputId}
        >
          {label}
        </label>
        <input
          {...props}
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={`min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-900/10 disabled:cursor-not-allowed disabled:bg-slate-100 ${error ? "border-rose-500 focus:border-rose-600 focus:ring-rose-600/10" : ""} ${className}`}
        />
        {error && (
          <p className="text-sm text-rose-700" id={`${inputId}-error`}>
            {error}
          </p>
        )}
        {!error && hint && (
          <p className="text-sm text-slate-500" id={`${inputId}-hint`}>
            {hint}
          </p>
        )}
      </div>
    );
  },
);
