export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function assertRecord(value: unknown, label = "Request body"): Record<string, unknown> {
  if (!isRecord(value)) throw new ApiError(`${label} must be a JSON object.`);
  return value;
}

export function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function rating(value: unknown, label: string): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
    throw new ApiError(`${label} must be a whole number from 1 to 5.`);
  }
  return value;
}

export function optionalText(value: unknown, max: number, label: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new ApiError(`${label} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new ApiError(`${label} is too long (maximum ${max} characters).`);
  return trimmed || null;
}

export const MAX_ENTRY_MS = 86_400_000;
