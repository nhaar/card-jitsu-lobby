import { post, selectElement } from "./dom.js";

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

function setStatus(el: HTMLElement, message: string, kind: "error" | "success" | "" = ""): void {
  el.textContent = message;
  el.dataset.kind = kind;
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Get the password or warn the user */
function requirePassword(statusEl: HTMLElement): string | null {
  const password = passwordInput.value;
  if (!password) {
    setStatus(statusEl, "Enter the admin password first.", "error");
    passwordInput.focus();
    return null;
  }
  return password;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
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
function badge(text: string, extraClass = ""): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = `badge ${extraClass}`.trim();
  el.textContent = text;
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
    badge(plural(room.players, "player")),
    room.inProgress ? badge("In progress", "badge-live") : badge("Not started"),
    badge(plural(room.spectators, "spectator")),
  );
  info.append(name, meta);

  const actions = document.createElement("div");
  actions.className = "room-actions";

  const spectate = document.createElement("a");
  spectate.className = "btn btn-secondary";
  spectate.href = spectateUrl(room.name);
  spectate.target = "_blank";
  spectate.rel = "noopener noreferrer";
  spectate.textContent = "Spectate";
  spectate.setAttribute("aria-label", `Spectate ${room.name}`);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn btn-danger";
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", `Remove ${room.name}`);
  remove.addEventListener("click", () => void removeRoom(room.name, remove));

  actions.append(spectate, remove);
  li.append(info, actions);
  return li;
}

async function refreshRooms(): Promise<void> {
  const password = requirePassword(listStatus);
  if (password === null) return;

  refreshButton.disabled = true;
  setStatus(listStatus, "Loading…");

  try {
    const response = await post("/info", { secret: password });
    if (response.status === 403) {
      roomList.replaceChildren();
      setStatus(listStatus, "Incorrect password.", "error");
      return;
    }
    if (!response.ok) {
      throw new Error(`Server responded with ${response.status}`);
    }

    const rooms = parseRooms(await response.json());
    if (!rooms) throw new Error("Unexpected response from the server");

    roomList.replaceChildren(...rooms.map(buildRow));
    const time = new Date().toLocaleTimeString();
    setStatus(
      listStatus,
      rooms.length === 0
        ? `No rooms yet (updated ${time}).`
        : `${plural(rooms.length, "room")}, updated ${time}.`,
    );
  } catch (error) {
    setStatus(listStatus, `Could not load the rooms. ${errorText(error)}`, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

async function removeRoom(name: string, button: HTMLButtonElement): Promise<void> {
  const password = requirePassword(listStatus);
  if (password === null) return;
  if (!window.confirm(`Remove the room "${name}"?`)) return;

  button.disabled = true;
  setStatus(listStatus, `Removing "${name}"…`);

  try {
    const response = await post("/delete", { secret: password, name });
    if (response.status === 403) {
      setStatus(listStatus, "Incorrect password.", "error");
      return;
    }
    if (response.status === 404) {
      setStatus(listStatus, `The room "${name}" no longer exists.`, "error");
    } else if (response.ok) {
      setStatus(listStatus, `Room "${name}" removed.`, "success");
    } else {
      throw new Error(`Server responded with ${response.status}`);
    }
    await refreshRooms();
  } catch (error) {
    setStatus(listStatus, `Could not remove the room. ${errorText(error)}`, "error");
  } finally {
    button.disabled = false;
  }
}

async function createRoom(): Promise<void> {
  const name = roomNameInput.value.trim();
  if (!name) {
    setStatus(createStatus, "Enter a room name.", "error");
    roomNameInput.focus();
    return;
  }
  const password = requirePassword(createStatus);
  if (password === null) return;

  createButton.disabled = true;
  setStatus(createStatus, "Creating…");

  try {
    const response = await post("/create", { secret: password, name });
    switch (response.status) {
      case 200:
        setStatus(createStatus, `Room "${name}" created.`, "success");
        roomNameInput.value = "";
        await refreshRooms();
        break;
      case 409:
        setStatus(createStatus, `A room named "${name}" already exists.`, "error");
        break;
      case 403:
        setStatus(createStatus, "Incorrect password.", "error");
        break;
      default:
        setStatus(createStatus, `Unexpected response from the server (${response.status}).`, "error");
    }
  } catch (error) {
    setStatus(createStatus, `Could not reach the server. ${errorText(error)}`, "error");
  } finally {
    createButton.disabled = false;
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