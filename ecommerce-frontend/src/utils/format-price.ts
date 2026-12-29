const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string): Intl.NumberFormat {
  const normalized = currency.trim().toUpperCase() || "INR";
  const cached = formatterCache.get(normalized);
  if (cached) return cached;

  try {
    const formatter = new Intl.NumberFormat(
      normalized === "INR" ? "en-IN" : undefined,
      {
        style: "currency",
        currency: normalized,
      },
    );
    formatterCache.set(normalized, formatter);
    return formatter;
  } catch {
    const fallback = new Intl.NumberFormat("en-IN", {
      style: "decimal",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return fallback;
  }
}

export function formatPrice(price: string | number, currency = "INR") {
  const numeric = Number(price);
  if (!Number.isFinite(numeric)) return String(price);
  return getFormatter(currency).format(numeric);
}
