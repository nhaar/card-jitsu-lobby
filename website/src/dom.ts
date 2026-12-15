import { env } from "./env.js";

export function selectElement<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

/** POSTs a JSON body to an endpoint of the API */
export function post(path: string, body: Record<string, unknown>): Promise<Response> {
  const base = env.webServerUrl.replace(/\/+$/, "");
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}