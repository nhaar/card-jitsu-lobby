import { env } from "./env.js";
import { selectElement } from "./dom.js";

const form = selectElement<HTMLFormElement>("#connect-form");
const roomInput = selectElement<HTMLInputElement>("#room-id");
const nameInput = selectElement<HTMLInputElement>("#player-name");
const connectButton = selectElement<HTMLButtonElement>("#connect-button");
const statusEl = selectElement<HTMLParagraphElement>("#status");

/** Abstraction of the custom select box */
interface CustomSelect {
  /** The chosen option's data-value, or "" when nothing is chosen */
  readonly value: string;
  /** Set the selected option as invalid */
  markInvalid(): void;
  /** Focuses the element */
  focus(): void;
}

/**
 * Wires up a custom select whose markup uses these ids:
 * #<prefix>-trigger, #<prefix>-list and #<prefix>-value (hidden input)
 */
function createCustomSelect(prefix: string): CustomSelect {
  const trigger = selectElement<HTMLDivElement>(`#${prefix}-trigger`);
  const list = selectElement<HTMLUListElement>(`#${prefix}-list`);
  const input = selectElement<HTMLInputElement>(`#${prefix}-value`);
  const valueEl = selectElement<HTMLSpanElement>(`#${prefix}-trigger .select-value`);
  const wrapper = trigger.closest<HTMLElement>(".select");
  if (!wrapper) throw new Error(`#${prefix}-trigger is not inside a .select element`);

  const options = Array.from(list.querySelectorAll<HTMLLIElement>('[role="option"]'));
  let activeIndex = -1;
  let selectedIndex = -1;

  const isOpen = (): boolean => !list.hidden;

  function highlightActiveOption(index: number): void {
    const option = options[index];
    if (!option) return;
    activeIndex = index;
    options.forEach((o, i) => o.classList.toggle("is-active", i === index));
    trigger.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  }

  function openList(): void {
    list.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    highlightActiveOption(selectedIndex >= 0 ? selectedIndex : 0);
  }

  function closeList(): void {
    list.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-activedescendant");
  }

  function choose(index: number): void {
    const option = options[index];
    if (!option) return;
    selectedIndex = index;
    options.forEach((o, i) => o.setAttribute("aria-selected", String(i === index)));
    input.value = option.dataset.value ?? "";

    valueEl.replaceChildren(...Array.from(option.cloneNode(true).childNodes));
    valueEl.classList.remove("is-placeholder");
    trigger.removeAttribute("aria-invalid");
    closeList();
  }

  trigger.addEventListener("click", () => (isOpen() ? closeList() : openList()));

  trigger.addEventListener("keydown", (event) => {
    const last = options.length - 1;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (!isOpen()) openList();
        else highlightActiveOption(Math.min(activeIndex + 1, last));
        break;
      case "ArrowUp":
        event.preventDefault();
        if (!isOpen()) openList();
        else highlightActiveOption(Math.max(activeIndex - 1, 0));
        break;
      case "Home":
        if (isOpen()) { event.preventDefault(); highlightActiveOption(0); }
        break;
      case "End":
        if (isOpen()) { event.preventDefault(); highlightActiveOption(last); }
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (isOpen()) choose(activeIndex);
        else openList();
        break;
      case "Escape":
        if (isOpen()) { event.preventDefault(); closeList(); }
        break;
      case "Tab":
        if (isOpen()) closeList();
        break;
    }
  });

  options.forEach((option, index) => {
    option.addEventListener("click", () => {
      choose(index);
      trigger.focus();
    });
    option.addEventListener("mousemove", () => highlightActiveOption(index));
  });

  // Clicking anywhere outside this select closes it (this also closes it
  // when the other select is opened).
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (isOpen() && target instanceof Node && !wrapper.contains(target)) {
      closeList();
    }
  });

  return {
    get value() {
      return input.value;
    },
    markInvalid() {
      trigger.setAttribute("aria-invalid", "true");
    },
    focus() {
      trigger.focus();
    },
  };
}

const rankSelect = createCustomSelect("rank");
const colorSelect = createCustomSelect("color");

/** Updates element that notifies the user the result of their actions */
function setStatus(message: string, kind: "error" | "success" | "" = ""): void {
  statusEl.textContent = message;
  statusEl.dataset.kind = kind;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const roomId = roomInput.value.trim();
  const name = nameInput.value.trim();

  if (!roomId || !name) {
    setStatus("Enter a room ID and a name.", "error");
    return;
  }
  if (rankSelect.value === "") {
    rankSelect.markInvalid();
    setStatus("Pick a rank.", "error");
    rankSelect.focus();
    return;
  }
  if (colorSelect.value === "") {
    colorSelect.markInvalid();
    setStatus("Pick a color.", "error");
    colorSelect.focus();
    return;
  }

  const rank = Number(rankSelect.value);
  const color = Number(colorSelect.value);

  connectButton.disabled = true;
  setStatus("Attempting to connect…");

  try {
    const response = await fetch(env.webServerUrl + '/check', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        roomId
      }),
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Room doesn\'t exist');
      }
      if (response.status === 409) {
        throw new Error('Room full');
      }
      if (response.status === 403) {
        throw new Error('Name is already taken');
      }
      throw new Error(`Server responded with ${response.status}`);
    }

    const target = new URL("room", window.location.href);
    target.searchParams.set("name", name);
    target.searchParams.set("room", roomId);
    target.searchParams.set("rank", String(rank));
    target.searchParams.set("color", String(color));

    setStatus("All good. Joining the room…", "success");
    window.location.assign(target);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown error";
    setStatus(`Could not connect. ${reason}`, "error");
  } finally {
    connectButton.disabled = false;
  }
});