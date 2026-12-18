import { post, selectElement } from "./dom.js";
import { lobbyMessages as text } from "./messages.js";
import { applyTranslations } from "./i18n.js";
import { createCustomSelect } from "./custom-select.js";

document.documentElement.lang = text.lang;
applyTranslations(text);

const form = selectElement<HTMLFormElement>("#connect-form");
const roomInput = selectElement<HTMLInputElement>("#room-id");
const nameInput = selectElement<HTMLInputElement>("#player-name");
const connectButton = selectElement<HTMLButtonElement>("#connect-button");
const statusEl = selectElement<HTMLParagraphElement>("#status");

const rankSelect = createCustomSelect("rank");
const colorSelect = createCustomSelect("color");

/** Updates element that notifies the user the result of their actions */
function setStatus(message: string, kind: "error" | "success" | "" = ""): void {
  statusEl.textContent = message;
  statusEl.dataset.kind = kind;
}

function failureMessageForJoining(status: number): string {
  switch (status) {
    case 404:
      return text.status.roomNotFound;
    case 409:
      return text.status.battleInProgress;
    case 403:
      return text.status.nameTaken;
    default:
      return text.status.serverError;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const roomId = roomInput.value.trim();
  const name = nameInput.value.trim();

  if (!roomId) {
    setStatus(text.status.pickRoom, "error");
    return;
  }
  if (!name || rankSelect.value === "" || colorSelect.value === "") {
    setStatus(text.status.finishPenguin, "error");
    return;
  }

  const rank = Number(rankSelect.value);
  const color = Number(colorSelect.value);

  connectButton.disabled = true;
  setStatus(text.status.verifying);

  try {
    const response = await post('/check', {
      name,
      roomId
    });

    if (!response.ok) {
      setStatus(failureMessageForJoining(response.status), "error");
      return;
    }

    const target = new URL("room", window.location.href);
    target.searchParams.set("name", name);
    target.searchParams.set("room", roomId);
    target.searchParams.set("rank", String(rank));
    target.searchParams.set("color", String(color));

    setStatus(text.status.initiating, "success");
    window.location.assign(target);
  } catch {
    setStatus(text.status.unreachable, "error");
  } finally {
    connectButton.disabled = false;
  }
});