const UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const UTC_DATETIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function toValidDate(input: Date | string | number | null | undefined): Date | null {
  if (input === null || input === undefined) return null;
  const parsed = input instanceof Date ? input : new Date(input);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Hydration-safe UTC date formatter (e.g. "Dec 7, 2026").
 * Guarantees identical output between SSR (UTC server) and client hydration.
 */
export function formatDisplayDate(
  input: Date | string | number | null | undefined,
  fallback = "—",
): string {
  const date = toValidDate(input);
  if (!date) return fallback;
  return UTC_DATE_FORMATTER.format(date);
}

/**
 * Hydration-safe UTC datetime formatter (e.g. "Dec 7, 2026, 08:15 UTC").
 * Guarantees identical output between SSR (UTC server) and client hydration.
 */
export function formatDisplayDateTime(
  input: Date | string | number | null | undefined,
  fallback = "—",
): string {
  const date = toValidDate(input);
  if (!date) return fallback;
  return `${UTC_DATETIME_FORMATTER.format(date)} UTC`;
}
