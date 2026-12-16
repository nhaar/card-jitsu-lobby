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