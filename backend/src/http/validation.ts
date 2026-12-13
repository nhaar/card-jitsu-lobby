import { HttpError } from "./router.js";

/**
 * returns: body[key] if it is a non empty string
 * throws: 400 otherwise
 */
export function requireString(body: unknown, key: string): string {
  const value = (body as Record<string, unknown> | null)?.[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new HttpError(400, `${key} is required`);
  }
  return value;
}