import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

interface OtpInputProps {
  id: string;
  label: string;
  value: string;
  length?: number;
  disabled?: boolean;
  error?: string | undefined;
  onChange: (value: string) => void;
}

export function OtpInput({
  id,
  label,
  value,
  length = 6,
  disabled = false,
  error,
  onChange,
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  function updateDigit(index: number, nextChar: string) {
    const clean = nextChar.replace(/\D/g, "").slice(-1);
    const chars = digits.slice();
    chars[index] = clean;
    onChange(chars.join(""));
    if (clean && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, length);
    if (!pasted) return;
    onChange(pasted);
    const focusIndex = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIndex]?.focus();
  }

  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium text-slate-800" htmlFor={`${id}-0`}>
        {label}
      </label>
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label={label}
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              inputRefs.current[index] = element;
            }}
            id={`${id}-${index}`}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            disabled={disabled}
            aria-label={`${label} digit ${index + 1}`}
            aria-invalid={Boolean(error)}
            value={digit}
            onChange={(event) => updateDigit(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            className={`size-11 rounded-xl border text-center text-lg font-semibold text-slate-900 transition focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:bg-slate-100 disabled:text-slate-400 ${
              error
                ? "border-rose-400 bg-rose-50/40"
                : "border-slate-300 bg-white focus:border-emerald-700"
            }`}
          />
        ))}
      </div>
      {error && (
        <p className="text-xs font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
