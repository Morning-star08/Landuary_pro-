export const POSTGRES_INTEGER_MAX = 2147483647;
export const MAX_INTEGER_INPUT = String(POSTGRES_INTEGER_MAX);

type ParseIntegerOptions = {
  label: string;
  min?: number;
  max?: number;
  allowEmpty?: boolean;
  emptyValue?: number;
};

export function parseIntegerInput(
  value: string | number,
  {
    label,
    min = 1,
    max = POSTGRES_INTEGER_MAX,
    allowEmpty = false,
    emptyValue = 0,
  }: ParseIntegerOptions,
) {
  const raw = String(value).trim();

  if (!raw) {
    return allowEmpty
      ? { value: emptyValue, error: null }
      : { value: null, error: `${label} is required.` };
  }

  if (!/^\d+$/.test(raw)) {
    return { value: null, error: `${label} must be a whole number.` };
  }

  const parsed = Number(raw);

  if (!Number.isSafeInteger(parsed) || parsed > max) {
    return { value: null, error: `${label} must be ${max.toLocaleString()} or less.` };
  }

  if (parsed < min) {
    return { value: null, error: `${label} must be at least ${min.toLocaleString()}.` };
  }

  return { value: parsed, error: null };
}
