import { env } from "./env.js";
import { selectElement } from "./dom.js";

/* Minimal typing for the parts of Ruffle used */
interface RufflePlayerElement extends HTMLElement {
  load(options: {
    url: string;
    parameters?: Record<string, string>;
    socketProxy?: { host: string; port: number; proxyUrl: string }[];
  }): Promise<void>;
}
interface RuffleSource {
  createPlayer(): RufflePlayerElement;
}
declare global {
  interface Window {
    RufflePlayer?: { newest(): RuffleSource | null };
  }
}

/** Possible reason for terminating a socket: Adming closed the room, player quit, or the game ended normally */
type TerminationReason = "DELETED" | "CANCELED" | "FINISHED";
const TERMINATION_REASONS: readonly string[] = ["DELETED", "CANCELED", "FINISHED"];

/* Messages the server can send over the room WebSocket */
type ServerMessage =
  | { type: "joined"; sessionId: string; ready: boolean }
  | { type: "spectating"; ready: boolean }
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

/** Parse raw text as a server message */
function parseMessage(data: unknown): ServerMessage | null {
  if (typeof data !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  const msg = parsed as Record<string, unknown>;
  if (
    msg.type === "joined" &&
    (typeof msg.sessionId === "string" || typeof msg.sessionId === "number")
  ) {
    return { type: "joined", sessionId: String(msg.sessionId), ready: msg.ready === true };
  }
  if (msg.type === "spectating") {
    return { type: "spectating", ready: msg.ready === true };
  }
  if (msg.type === "ready") {
    return { type: "ready" };
  }
  if (
    msg.type === "terminated" &&
    typeof msg.reason === "string" &&
    TERMINATION_REASONS.includes(msg.reason)
  ) {
    return { type: "terminated", reason: msg.reason as TerminationReason };
  }
  return null;
}

/** Loads the SWF in Ruffle, passing the given SWF parameters to it */
function startGame(parameters: BootstrapParams): void {
  const ruffle = window.RufflePlayer?.newest();
  if (!ruffle) {
    setStatus("Ruffle failed to load.", "error");
    return;
  }
  setStatus("Loading game…");
  const player = ruffle.createPlayer();
  stage.replaceChildren(player);
  setState("playing");
  player
    .load({
      url: GAME_SWF,
      parameters,
      socketProxy: [
        { host: env.serverIp, port: env.serverPort, proxyUrl: `ws://${env.serverIp}:${env.serverPort}/` }
      ],
    })
    .then(() => setStatus(""))
    .catch(() => {
      setStatus("Could not load the game file.", "error");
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
  ).filter(Boolean);
  if (missing.length > 0) {
    setStatus(`Missing in the address: ${missing.join(", ")}. Go back and connect again.`, "error");
    stage.replaceChildren();
    return;
  }

  metaEl.textContent = spectating ? "Spectating" : `PENGUIN: ${name}`;

  const ip = env.serverIp;
  const port = String(env.serverPort);
  let gameStarted = false;
  let failed = false;
  let ended = false;

  /**
   * Properly update the page once the server terminates this socket
   */
  function handleTerminated(reason: TerminationReason): void {
    if (ended) return;
    ended = true;

    if (reason === "FINISHED") {
      setStatus("The game is finished.", "success");
      setState("over");
      return;
    }

    const text =
      reason === "DELETED"
        ? "This room was deleted."
        : "The other player quit, so the game was canceled.";
    socket.close();
    setStatus(text, "error");
    setState("over");
    window.alert(text);
    window.location.assign("index.html");
  }

  let gameParams: BootstrapParams | null = null;

  function beginGame(): void {
    if (gameStarted || !gameParams) return;
    gameStarted = true;
    startGame(gameParams);
  }

  const url = new URL(`ws://${env.serverIp}:${env.serverPort}/`);
  const socket = new WebSocket(url);

  setStatus("Connecting to the server…");

  socket.addEventListener("open", () => {
    socket.send('IDENTIFY:web');

    if (spectating) {
      const spectator: SpectatorMessage = { type: "spectate", roomId: room };
      socket.send(JSON.stringify(spectator));
      setStatus("Joining as a spectator…");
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
    setStatus("Joining the room…");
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
            room
          };
        if (message.ready) {
          beginGame();
        } else {
          setStatus("Waiting for the other player…");
        }
        break;
      case "spectating":
        if (!spectating) break;
        gameParams = { ip, port, room, spec: "1"};
        if (message.ready) {
          beginGame();
        } else {
          setStatus("Waiting for the players to be ready…");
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
    setStatus("Could not reach the server.", "error");
    if (gameStarted) setState("over");
  });

  socket.addEventListener("close", () => {
    if (failed || ended) return;
    setStatus(
      gameStarted
        ? "Disconnected from the server."
        : "The server closed the connection before the game started.",
      "error",
    );
    if (gameStarted) setState("over");
  });

  window.addEventListener("pagehide", () => socket.close());
}

run();