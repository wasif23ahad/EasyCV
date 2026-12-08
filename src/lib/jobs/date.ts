import { z } from "zod";
/** Empty/null explicitly clears a due date. Invalid dates must never silently clear it. */
export const optionalTaskDateSchema = z.string().trim().max(40).refine((value) => {
  if (value === "") return true;
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return false;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return false;
  const calendar = value.slice(0, 10);
  const day = new Date(`${calendar}T00:00:00Z`);
  return day.toISOString().slice(0, 10) === calendar;
}, "Provide a valid ISO date or date-time.").nullable().optional();
