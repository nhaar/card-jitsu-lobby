/**
 * This module handles the identification formatting.
 * 
 * Every connection must send this as its
 * very first message:
 *
 *     IDENTIFY:<serverId>        e.g.  IDENTIFY:web    IDENTIFY:swf
 */
const IDENTIFY_PATTERN = /^IDENTIFY:([A-Za-z0-9_-]+)$/;

export interface IdentifyResult {
  /** The requested server id, or null if the frame isn't a valid identify */
  serverId: string | null;
  /** Anything that followed the identify message in the same frame */
  remainder: string;
}

export function parseIdentifyFrame(frame: string): IdentifyResult {
  // SWF XMLSocket ends messages with \0
  const end = frame.indexOf("\0");
  const first = end === -1 ? frame : frame.slice(0, end);
  const remainder = end === -1 ? "" : frame.slice(end + 1);
  return { serverId: IDENTIFY_PATTERN.exec(first.trim())?.[1] ?? null, remainder };
}