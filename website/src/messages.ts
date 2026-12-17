export type RankKey =
  | "none" | "white" | "yellow" | "orange" | "green" | "blue"
  | "red" | "purple" | "brown" | "black" | "ninja";

export type ColorKey =
  | "blue" | "green" | "pink" | "black" | "yellow" | "darkpurple" | "brown"
  | "peach" | "red" | "orange" | "darkgreen" | "lightblue" | "limegreen"
  | "aqua" | "white" | "grey";

export interface LobbyMessages {
  /** Language code frmo <html lang> */
  readonly lang: string;

  /** Static text of index.html */
  readonly page: {
    readonly documentTitle: string;
    readonly heading: string;
    readonly penguinSection: string;
    readonly penguinName: string;
    readonly rankLabel: string;
    readonly rankPlaceholder: string;
    readonly colorLabel: string;
    readonly colorPlaceholder: string;
    readonly roomId: string;
    /** Accessible name of the "?" icon */
    readonly roomHelpLabel: string;
    /** Tooltip shown when hovering the "?" icon */
    readonly roomHelp: string;
    readonly joinButton: string;
  };

  readonly ranks: Readonly<Record<RankKey, string>>;

  readonly colors: Readonly<Record<ColorKey, string>>;

  /** Status messages */
  readonly status: {
    /** Validation: no room ID typed */
    readonly pickRoom: string;
    /** Validation: name, rank or color missing */
    readonly finishPenguin: string;
    /** Shown while the server is being asked about the room */
    readonly verifying: string;
    /** Shown right before going to the room page */
    readonly initiating: string;
    /** Server said 404 */
    readonly roomNotFound: string;
    /** Server said 409 */
    readonly battleInProgress: string;
    /** Server said 403 */
    readonly nameTaken: string;
    /** Any other unexpected server response */
    readonly serverError: string;
    /** The request itself failed (server down, network error, CORS) */
    readonly unreachable: string;
  };
}

const english: LobbyMessages = {
  lang: "en",

  page: {
    documentTitle: "Card-Jitsu",
    heading: "BATTLE OTHER NINJAS",
    penguinSection: "Make your Penguin",
    penguinName: "Penguin Name",
    rankLabel: "Ninja Status",
    rankPlaceholder: "Select ninja status",
    colorLabel: "Penguin Color",
    colorPlaceholder: "Select a color",
    roomId: "Room ID",
    roomHelpLabel: "What is a room ID?",
    roomHelp:
      'The ID is a "password" to enter a match. Only the admins can create rooms, ask them if you need to know the name.',
    joinButton: "JOIN",
  },

  ranks: {
    none: "No Belt",
    white: "White Belt",
    yellow: "Yellow Belt",
    orange: "Orange Belt",
    green: "Green Belt",
    blue: "Blue Belt",
    red: "Red Belt",
    purple: "Purple Belt",
    brown: "Brown Belt",
    black: "Black Belt",
    ninja: "Ninja",
  },

  colors: {
    blue: "Blue",
    green: "Green",
    pink: "Pink",
    black: "Black",
    yellow: "Yellow",
    darkpurple: "Dark Purple",
    brown: "Brown",
    peach: "Peach",
    red: "Red",
    orange: "Orange",
    darkgreen: "Dark Green",
    lightblue: "Light Blue",
    limegreen: "Lime Green",
    aqua: "Aqua",
    white: "Arctic White",
    grey: "Sensei Grey",
  },

  status: {
    pickRoom: "PICK A ROOM!",
    finishPenguin: "FINISH MAKING YOUR PENGUIN!",
    verifying: "VERIFYING BATTLE…",
    initiating: "INITIATING BATTLE…",
    roomNotFound: "ROOM DOESN'T EXIST!",
    battleInProgress: "A BATTLE IS ALREADY IN PROGRESS!",
    nameTaken: "A PENGUIN ALREADY HAS THAT NAME!",
    serverError: "SOMETHING WENT WRONG WITH THE SERVER…",
    unreachable: "ERROR. Server is not working?",
  },
};

export const lobbyMessages: LobbyMessages = english;

// entries depending on time and number are functions
export interface AdminMessages {
  readonly lang: string;

  readonly page: {
    readonly documentTitle: string;
    readonly heading: string;
    readonly passwordLabel: string;
    readonly createHeading: string;
    readonly roomNameLabel: string;
    readonly createButton: string;
    readonly roomsHeading: string;
    readonly refreshButton: string;
    /** Shown in the rooms area before anything has been loaded */
    readonly roomsPlaceholder: string;
  };

  /** Text on each room row of the list */
  readonly room: {
    readonly players: (count: number) => string;
    readonly spectators: (count: number) => string;
    readonly inProgress: string;
    readonly notStarted: string;
    readonly spectate: string;
    readonly remove: string;
    /** Accessible names of the row buttons */
    readonly spectateLabel: (name: string) => string;
    readonly removeLabel: (name: string) => string;
  };

  /** Status lines under the forms and the list */
  readonly status: {
    readonly typePassword: string;
    readonly serverDown: string;
    readonly wrongPassword: string;

    /* rooms list */
    readonly loading: string;
    readonly nothingHere: (time: string) => string;
    readonly roomsUpdated: (count: number, time: string) => string;

    /* removing a room */
    readonly confirmRemove: (name: string) => string;
    readonly removing: (name: string) => string;
    readonly alreadyGone: (name: string) => string;
    readonly erased: (name: string) => string;
    readonly removeFailed: (reason: string) => string;

    /* creating a room */
    readonly enterRoomName: string;
    readonly creating: string;
    readonly created: (name: string) => string;
    readonly alreadyExists: (name: string) => string;
  };

  /** Reasons that can be appended to a failure message */
  readonly errors: {
    readonly serverResponded: (status: number) => string;
    readonly unexpectedResponse: string;
    readonly unknown: string;
  };
}

const plural = (count: number, word: string): string =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

const adminEnglish: AdminMessages = {
  lang: "en",

  page: {
    documentTitle: "Admin",
    heading: "Admin",
    passwordLabel: "Admin password",
    createHeading: "Create room",
    roomNameLabel: "Room name",
    createButton: "Create",
    roomsHeading: "Rooms",
    refreshButton: "Refresh",
    roomsPlaceholder: "ROOMS WILL SHOW UP HERE",
  },

  room: {
    players: (count) => plural(count, "player"),
    spectators: (count) => plural(count, "spectator"),
    inProgress: "In progress",
    notStarted: "Not started",
    spectate: "Spectate",
    remove: "Remove",
    spectateLabel: (name) => `Spectate ${name}`,
    removeLabel: (name) => `Remove ${name}`,
  },

  status: {
    typePassword: "TYPE THE PASSWORD!",
    serverDown: "ERROR! SERVER IS DOWN?",
    wrongPassword: "WRONG PASSWORD!",

    loading: "LOADING…",
    nothingHere: (time) => `NOTHING TO SEE HERE (updated ${time}).`,
    roomsUpdated: (count, time) => `${plural(count, "room")}, updated ${time}.`,

    confirmRemove: (name) => `REMOVE "${name}"?`,
    removing: (name) => `REMOVING "${name}"…`,
    alreadyGone: (name) => `"${name}" IS LONG GONE!`,
    erased: (name) => `"${name}" HAS BEEN ERASED!`,
    removeFailed: (reason) => `Could not remove the room. ${reason}`,

    enterRoomName: "ENTER A ROOM NAME!",
    creating: "Creating…",
    created: (name) => `"${name}" CREATED!`,
    alreadyExists: (name) => `"${name}" ALREADY EXISTS!`,
  },

  errors: {
    serverResponded: (status) => `Server responded with ${status}`,
    unexpectedResponse: "Unexpected response from the server",
    unknown: "Unknown error",
  },
};

export const adminMessages: AdminMessages = adminEnglish;

export interface RoomMessages {
  /** Language code for <html lang> */
  readonly lang: string;

  /** Static text of room.html */
  readonly page: {
    readonly documentTitle: string;
    readonly backButton: string;
  };

  /** Line under the back button */
  readonly meta: {
    readonly spectating: string;
    readonly player: (name: string) => string;
  };

  /** Status messages */
  readonly status: {
    /** Address is missing parameters, receives the names of the missing ones */
    readonly missingParams: (fields: readonly string[]) => string;
    readonly connecting: string;
    readonly joiningRoom: string;
    readonly joiningAsSpectator: string;
    readonly waitingForOtherPlayer: string;
    readonly waitingForPlayersReady: string;

    readonly ruffleFailed: string;
    readonly loadingGame: string;
    readonly gameLoadFailed: string;

    readonly unreachable: string;
    readonly closedBeforeStart: string;
    readonly disconnected: string;

    /** Server terminated the room: game ended normally */
    readonly gameFinished: (winner: string) => string;
    /** Server terminated the room: an admin deleted it */
    readonly roomDeleted: string;
    /** Server terminated the room: the other player quit */
    readonly opponentQuit: string;
  };
}

const roomEnglish: RoomMessages = {
  lang: "en",

  page: {
    documentTitle: "Room",
    backButton: "Back",
  },

  meta: {
    spectating: "Spectating",
    player: (name) => `PENGUIN: ${name}`,
  },

  status: {
    missingParams: (fields) =>
      `Missing in the address: ${fields.join(", ")}. Go back and connect again.`,
    connecting: "Connecting to the server…",
    joiningRoom: "Joining the room…",
    joiningAsSpectator: "Joining as a spectator…",
    waitingForOtherPlayer: "Waiting for the other player…",
    waitingForPlayersReady: "Waiting for the players to be ready…",

    ruffleFailed: "Ruffle failed to load.",
    loadingGame: "Loading game…",
    gameLoadFailed: "Could not load the game file.",

    unreachable: "Could not reach the server.",
    closedBeforeStart: "The server closed the connection before the game started.",
    disconnected: "Disconnected from the server.",

    gameFinished: (s) => `${s} wins.`,
    roomDeleted: "This room was deleted.",
    opponentQuit: "The other player quit, so the game was canceled.",
  },
};

export const roomMessages: RoomMessages = roomEnglish;