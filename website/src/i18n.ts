/**
 * Look up a dot seperated key inside a nested object
 */
function lookup(dict: object, path: string): string | undefined {
  let current: unknown = dict;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === "string" ? current : undefined;
}

export function applyTranslations(dict: object): void {
  const root = document;
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const path = el.dataset.i18n ?? "";
    const value = lookup(dict, path);
    if (value === undefined) {
      console.warn(`Missing message: ${path}`);
      return;
    }
    el.textContent = value;
  });

  root.querySelectorAll<HTMLElement>("[data-i18n-attr]").forEach((el) => {
    for (const pair of (el.dataset.i18nAttr ?? "").split(";")) {
      const [attr, path] = pair.split(":").map((part) => part.trim());
      if (!attr || !path) continue;
      const value = lookup(dict, path);
      if (value === undefined) {
        console.warn(`Missing message: ${path}`);
        continue;
      }
      el.setAttribute(attr, value);
    }
  });
}