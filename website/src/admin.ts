import { post, selectElement } from "./dom.js";
import { adminMessages as text } from "./messages.js";
import { applyTranslations } from "./i18n.js";
import { createCustomSelect } from "./custom-select.js";
import { deckForPreset } from "./decks.js";

document.documentElement.lang = text.lang;
applyTranslations(text);

interface RoomInfo {
  name: string;
  players: number;
  inProgress: boolean;
  spectators: number;
}

const authForm = selectElement<HTMLFormElement>("#auth-form");
const passwordInput = selectElement<HTMLInputElement>("#admin-password");
const createForm = selectElement<HTMLFormElement>("#create-form");
const roomNameInput = selectElement<HTMLInputElement>("#room-name");
const createButton = selectElement<HTMLButtonElement>("#create-button");
const createStatus = selectElement<HTMLParagraphElement>("#create-status");
const refreshButton = selectElement<HTMLButtonElement>("#refresh-button");
const listStatus = selectElement<HTMLParagraphElement>("#list-status");
const roomList = selectElement<HTMLUListElement>("#room-list");
const deckForm = selectElement<HTMLFormElement>("#deck-form");
const deckInput = selectElement<HTMLTextAreaElement>("#deck-input");
const deckButton = selectElement<HTMLButtonElement>("#deck-button");
const deckStatus = selectElement<HTMLParagraphElement>("#deck-status");
const musicSelect = createCustomSelect("music", () => setStatus(createStatus, ""));
musicSelect.select("ninja");

const MIN_DECK_AMOUNT = 5;

createCustomSelect("deck-preset", (preset) => {
  const deck = deckForPreset(preset);
  if (deck === null) return;
  deckInput.value = deck;
  setStatus(deckStatus, "");
});

function setStatus(el: HTMLElement, message: string, kind: "error" | "success" | "" = ""): void {
  el.textContent = message;
  el.dataset.kind = kind;
}

/** Get the password or warn the user */
function requirePassword(statusEl: HTMLElement): string | null {
  const password = passwordInput.value;
  if (!password) {
    setStatus(statusEl, text.status.typePassword, "error");
    passwordInput.focus();
    return null;
  }
  return password;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : text.errors.unknown;
}

// expected shape of /info: { rooms: [{ name, players, inProgress, spectators }] }
function parseRooms(data: unknown): RoomInfo[] | null {
  if (!data || typeof data !== "object" || !("rooms" in data)) return null;
  const rooms = (data as { rooms: unknown }).rooms;
  if (!Array.isArray(rooms)) return null;

  const result: RoomInfo[] = [];
  for (const item of rooms) {
    if (!item || typeof item !== "object") return null;
    const r = item as Record<string, unknown>;
    if (typeof r.name !== "string") return null;
    result.push({
      name: r.name,
      players: Number(r.players) || 0,
      inProgress: r.inProgress === true,
      spectators: Number(r.spectators) || 0,
    });
  }
  return result;
}

function spectateUrl(roomName: string): string {
  const url = new URL("room", window.location.href);
  url.searchParams.set("spec", "1");
  url.searchParams.set("room", roomName);
  return url.toString();
}

/** Get "badge" element for room (small quality indicator eg "X players") */
function badge(label: string, extraClass = ""): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = `badge ${extraClass}`.trim();
  el.textContent = label;
  return el;
}

/** Generate element for a room */
function buildRow(room: RoomInfo): HTMLLIElement {
  const li = document.createElement("li");
  li.className = "room";

  const info = document.createElement("div");
  const name = document.createElement("span");
  name.className = "room-name";
  name.textContent = room.name;

  const meta = document.createElement("div");
  meta.className = "room-meta";
  meta.append(
    badge(text.room.players(room.players)),
    room.inProgress
      ? badge(text.room.inProgress, "badge-live")
      : badge(text.room.notStarted),
    badge(text.room.spectators(room.spectators)),
  );
  info.append(name, meta);

  const actions = document.createElement("div");
  actions.className = "room-actions";

  const spectate = document.createElement("a");
  spectate.className = "btn btn-secondary";
  spectate.href = spectateUrl(room.name);
  spectate.target = "_blank";
  spectate.rel = "noopener noreferrer";
  spectate.textContent = text.room.spectate;
  spectate.setAttribute("aria-label", text.room.spectateLabel(room.name));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn-danger";
  remove.textContent = text.room.remove;
  remove.setAttribute("aria-label", text.room.removeLabel(room.name));
  remove.addEventListener("click", () => void removeRoom(room.name, remove));

  actions.append(spectate, remove);
  li.append(info, actions);
  return li;
}

async function refreshRooms(): Promise<void> {
  const password = requirePassword(listStatus);
  if (password === null) return;

  refreshButton.disabled = true;
  setStatus(listStatus, text.status.loading);

  try {
    const response = await post("/info", { secret: password });
    if (response.status === 403) {
      roomList.replaceChildren();
      setStatus(listStatus, text.status.wrongPassword, "error");
      return;
    }
    if (!response.ok) {
      throw new Error(text.errors.serverResponded(response.status));
    }

    const rooms = parseRooms(await response.json());
    if (!rooms) throw new Error(text.errors.unexpectedResponse);

    roomList.replaceChildren(...rooms.map(buildRow));
    const time = new Date().toLocaleTimeString();
    setStatus(
      listStatus,
      rooms.length === 0
        ? text.status.nothingHere(time)
        : text.status.roomsUpdated(rooms.length, time),
    );
  } catch {
    setStatus(listStatus, text.status.serverDown, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

async function removeRoom(name: string, button: HTMLButtonElement): Promise<void> {
  const password = requirePassword(listStatus);
  if (password === null) return;
  if (!window.confirm(text.status.confirmRemove(name))) return;

  button.disabled = true;
  setStatus(listStatus, text.status.removing(name));

  try {
    const response = await post("/delete", { secret: password, name });
    if (response.status === 403) {
      setStatus(listStatus, text.status.wrongPassword, "error");
      return;
    }
    if (response.status === 404) {
      setStatus(listStatus, text.status.alreadyGone(name), "error");
    } else if (response.ok) {
      setStatus(listStatus, text.status.erased(name), "success");
    } else {
      throw new Error(text.errors.serverResponded(response.status));
    }
    await refreshRooms();
  } catch (error) {
    setStatus(listStatus, text.status.removeFailed(errorText(error)), "error");
  } finally {
    button.disabled = false;
  }
}

async function createRoom(): Promise<void> {
  const name = roomNameInput.value.trim();
  if (!name) {
    setStatus(createStatus, text.status.enterRoomName, "error");
    roomNameInput.focus();
    return;
  }
  const music = musicSelect.value;
  if (!music) {
    setStatus(createStatus, text.status.chooseMusic, "error");
    musicSelect.markInvalid();
    musicSelect.focus();
    return;
  }
  const password = requirePassword(createStatus);
  if (password === null) return;

  createButton.disabled = true;
  setStatus(createStatus, text.status.creating);

  try {
    const response = await post("/create", { secret: password, name, music: `music/${music}` });
    switch (response.status) {
      case 200:
        setStatus(createStatus, text.status.created(name), "success");
        roomNameInput.value = "";
        await refreshRooms();
        break;
      case 409:
        setStatus(createStatus, text.status.alreadyExists(name), "error");
        break;
      case 403:
        setStatus(createStatus, text.status.wrongPassword, "error");
        break;
      default:
        setStatus(createStatus, text.status.serverDown, "error");
    }
  } catch {
    setStatus(createStatus, text.status.serverDown, "error");
  } finally {
    createButton.disabled = false;
  }
}

/** A deck is a comma-separated list of whole numbers, like "1,2,3" */
const DECK_PATTERN = /^\d+(,\d+)*$/;

async function sendDeck(): Promise<void> {
  // clear whitespace
  const deck = deckInput.value.replace(/\s+/g, "");
  if (!deck) {
    setStatus(deckStatus, text.status.enterDeck, "error");
    deckInput.focus();
    return;
  }
  if (!DECK_PATTERN.test(deck)) {
    setStatus(deckStatus, text.status.deckInvalid, "error");
    deckInput.focus();
    return;
  }
  if (deck.split(',').length < MIN_DECK_AMOUNT) {
    setStatus(deckStatus, text.status.minimumDeckAmount(MIN_DECK_AMOUNT), "error")
    deckInput.focus();
    return;
  }
  const password = requirePassword(deckStatus);
  if (password === null) return;

  deckButton.disabled = true;
  setStatus(deckStatus, text.status.sendingDeck);

  try {
    const response = await post("/deck", { secret: password, deck });
    switch (response.status) {
      case 200:
        setStatus(deckStatus, text.status.deckSaved, "success");
        break;
      case 400:
        setStatus(deckStatus, text.status.invalidCards, "error");
        break;
      case 403:
        setStatus(deckStatus, text.status.wrongPassword, "error");
        break;
      default:
        setStatus(deckStatus, text.status.serverDown, "error");
    }
  } catch {
    setStatus(deckStatus, text.status.serverDown, "error");
  } finally {
    deckButton.disabled = false;
  }
}

authForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void refreshRooms();
});

createForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void createRoom();
});

refreshButton.addEventListener("click", () => void refreshRooms());

// prevent line breaks and flatten pasted ones
deckInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") event.preventDefault();
});
deckInput.addEventListener("input", () => {
  if (/[\r\n]/.test(deckInput.value)) {
    deckInput.value = deckInput.value.replace(/[\r\n]+/g, " ");
  }
});

deckForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void sendDeck();
});