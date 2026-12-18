import { env } from "./env.js";
import { selectElement } from "./dom.js";
import { roomMessages as text } from "./messages.js";
import { applyTranslations } from "./i18n.js";

document.documentElement.lang = text.lang;
applyTranslations(text);

/* Minimal typing for the parts of Ruffle used */
interface RufflePlayerElement extends HTMLElement {
  load(options: {
    url: string;
    parameters?: Record<string, string>;
    socketProxy?: { host: string; port: number; proxyUrl: string }[];
    allowScriptAccess?: boolean;
    autoplay?: "auto" | "on" | "off";
    unmuteOverlay?: "visible" | "hidden";
    splashScreen?: boolean;
  }): Promise<void>;
}
interface RuffleSource {
  createPlayer(): RufflePlayerElement;
}
declare global {
  interface Window {
    RufflePlayer?: { newest(): RuffleSource | null };
    /** Function given to the SWF that loads the victory message */
    onGameFinished?: (message: string) => void;
  }
}

/** Possible reason for terminating a socket: Adming closed the room, player quit, or the game ended normally */
type TerminationReason = "DELETED" | "CANCELED" | "FINISHED";
const TERMINATION_ABRUPT_REASONS: readonly TerminationReason[] = ["DELETED", "CANCELED", "FINISHED"];

type RoomEnterInfo = { music: string; ready: boolean; };

/* Messages the server can send over the room WebSocket */
type ServerMessage =
  | ({ type: "joined"; sessionId: string; } & RoomEnterInfo)
  | ({ type: "spectating"; ready: boolean } & RoomEnterInfo)
  | { type: "ready" }
  | { type: "terminated"; reason: TerminationReason };

/** Message sent when joining as a player */
type PlayerMessage = {
  type: "join";
  roomId: string;
  name: string;
  rank: number;
  color: number;
};

/* Message sent to the server when watching instead of playing */
type SpectatorMessage = { type: "spectate"; roomId: string };


/** Path to the game entry point SWF */
const GAME_SWF = 'bootstrap.swf';
/** Parameters the bootstrap expects */
type BootstrapParams = {
  ip: string;
  port: string;
  room: string;
  music: string;
} & ({
  spec: "1";
} | {
  session: string;
});

/**
 * State reflects what the room shows
 * - waiting: no game
 * - playing: only the game
 * - over:    game and info
 */
type RoomState = "waiting" | "playing" | "over";

const roomEl = selectElement<HTMLElement>(".room");
const metaEl = selectElement<HTMLParagraphElement>("#room-meta");
const statusEl = selectElement<HTMLParagraphElement>("#status");
const stage = selectElement<HTMLDivElement>("#stage");

function setState(state: RoomState): void {
  roomEl.dataset.state = state;
}

function setStatus(message: string, kind: "error" | "success" | "" = ""): void {
  statusEl.textContent = message;
  statusEl.dataset.kind = kind;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isTerminationReason(value: unknown): value is TerminationReason {
  return (
    typeof value === "string" &&
    TERMINATION_ABRUPT_REASONS.includes(value as TerminationReason)
  );
}

function parseJson(data: unknown): unknown {
  if (typeof data !== "string") return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function parseRoomEnterInfo(msg: Record<string, unknown>): RoomEnterInfo | null {
  if (typeof msg.music !== "string") return null;
  return { music: msg.music, ready: msg.ready === true };
}

function parseMessage(data: unknown): ServerMessage | null {
  const msg = parseJson(data);
  if (!isRecord(msg)) return null;

  switch (msg.type) {
    case "joined": {
      const { sessionId } = msg;
      if (typeof sessionId !== "string" && typeof sessionId !== "number") {
        return null;
      }
      const info = parseRoomEnterInfo(msg);
      return info && { type: "joined", sessionId: String(sessionId), ...info };
    }

    case "spectating": {
      const info = parseRoomEnterInfo(msg);
      return info && { type: "spectating", ...info };
    }

    case "ready":
      return { type: "ready" };

    case "terminated":
      return isTerminationReason(msg.reason)
        ? { type: "terminated", reason: msg.reason }
        : null;

    default:
      return null;
  }
}

/** Loads the SWF in Ruffle, passing the given SWF parameters to it */
function startGame(parameters: BootstrapParams): void {
  const ruffle = window.RufflePlayer?.newest();
  if (!ruffle) {
    setStatus(text.status.ruffleFailed, "error");
    return;
  }
  setStatus(text.status.loadingGame);
  const player = ruffle.createPlayer();
  stage.replaceChildren(player);
  setState("playing");
  player
    .load({
      url: GAME_SWF,
      parameters,
      socketProxy: [
        { host: '127.0.0.1', port: 8080, proxyUrl: env.webSocketUrl }
      ],
      autoplay: "on",
      unmuteOverlay: "hidden",
      splashScreen: false,
      allowScriptAccess: true,
    })
    .then(() => setStatus(""))
    .catch(() => {
      setStatus(text.status.gameLoadFailed, "error");
      setState("over");
    });
}

function run(): void {
  const params = new URLSearchParams(window.location.search);
  const name = params.get("name")?.trim() ?? "";
  const room = params.get("room")?.trim() ?? "";
  const rank = params.get("rank")?.trim() ?? "";
  const color = params.get("color")?.trim() ?? "";
  const spectating = params.get("spec")?.trim() === "1";

  // Both need a room, but a player needs name, color and rank
  const missing = (
    spectating
      ? [!room && "room"]
      : [!name && "name", !room && "room", !rank && "rank", !color && "color"]
  ).filter((field): field is string => Boolean(field));
  if (missing.length > 0) {
    setStatus(text.status.missingParams, "error");
    stage.replaceChildren();
    return;
  }

  metaEl.textContent = spectating ? text.meta.spectating : text.meta.player(name);

  // This data is referent to the SWF: Ruffle will proxy this connection
  const ip = '127.0.0.1';
  const port = '8080';

  let gameStarted = false;
  let failed = false;
  let ended = false;

  /**
   * Properly update the page once the server terminates this socket
   */
  function handleTerminated(reason: TerminationReason): void {
    if (ended) return;
    ended = true;

    socket.close();

    if (reason === "FINISHED") {
      return;
    }

    const alertText =
      reason === "DELETED"
        ? text.status.roomDeleted
        : text.status.opponentQuit;
    setStatus(alertText, "error");
    setState("over");
    window.alert(alertText);
    window.location.assign("index.html");
  }

  let gameParams: BootstrapParams | null = null;

  function beginGame(): void {
    if (gameStarted || !gameParams) return;
    gameStarted = true;
    startGame(gameParams);
  }

  const url = new URL(env.webSocketUrl);
  const socket = new WebSocket(url);

  setStatus(text.status.connecting);

  socket.addEventListener("open", () => {
    socket.send('IDENTIFY:web');

    if (spectating) {
      const spectator: SpectatorMessage = { type: "spectate", roomId: room };
      socket.send(JSON.stringify(spectator));
      setStatus(text.status.joiningAsSpectator);
      return;
    }

    const join: PlayerMessage = {
      type: "join",
      roomId: room,
      name: name,
      rank: Number(rank),
      color: Number(color)
    };
    socket.send(JSON.stringify(join));
    setStatus(text.status.joiningRoom);
  });

  socket.addEventListener("message", (event: MessageEvent) => {
    const message = parseMessage(event.data);
    if (!message) return;
    if (message.type === "terminated") {
      handleTerminated(message.reason);
      return;
    }
    if (gameStarted) return;

    switch (message.type) {
      case "joined":
        if (spectating) break;
        gameParams = {
            ip,
            port,
            session: message.sessionId,
            room,
            music: message.music
          };
        if (message.ready) {
          beginGame();
        } else {
          setStatus(text.status.waitingForOtherPlayer);
        }
        break;
      case "spectating":
        if (!spectating) break;
        gameParams = { ip, port, room, spec: "1", music: message.music };
        if (message.ready) {
          beginGame();
        } else {
          setStatus(text.status.waitingForPlayersReady);
        }
        break;
      case "ready":
        // Ignored unless the server already confirmed our join/spectate.
        beginGame();
        break;
    }
  });

  socket.addEventListener("error", () => {
    failed = true;
    setStatus(text.status.unreachable, "error");
    if (gameStarted) setState("over");
  });

  socket.addEventListener("close", () => {
    if (failed || ended) return;
    setStatus(
      gameStarted ? text.status.disconnected : text.status.closedBeforeStart,
      "error",
    );
    if (gameStarted) setState("over");
  });

  window.addEventListener("pagehide", () => socket.close());
  window.onGameFinished = (message) => {
    setStatus(message, "success");
    setState("over");
  }
}

run();