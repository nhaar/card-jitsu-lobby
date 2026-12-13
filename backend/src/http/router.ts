import type { IncomingMessage, ServerResponse } from "node:http";

export type HttpMethod = "POST";

const MAX_BODY_BYTES = 10_000;

/** HTTP error should be thrown inside handlers */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly reason: string,
  ) {
    super(reason);
  }
}

export interface RequestContext {
  req: IncomingMessage;
  res: ServerResponse;
  /** Reads and parses the JSON body. Throws HttpError 400/413 on bad input. */
  readJson<T = unknown>(): Promise<T>;
  /** Sends a JSON response. */
  json(status: number, body: unknown): void;
}

export type RouteHandler = (ctx: RequestContext) => void | Promise<void>;

interface Route {
  method: HttpMethod;
  pattern: string;
  handler: RouteHandler;
}

export class Router {
  private routes: Route[] = [];

  post(path: string, handler: RouteHandler): this {
    return this.add("POST", path, handler);
  }

  add(method: HttpMethod, path: string, handler: RouteHandler): this {
    const source = normalizePath(path);

    this.routes.push({ method, pattern: source, handler });
    return this;
  }

  /** Dispatches a request. Never rejects: all errors become HTTP responses. */
  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = normalizePath(url.pathname);
    const method = req.method;

    try {
      const allowedMethods = new Set<string>();

      for (const route of this.routes) {
        if (route.pattern != path) continue;

        if (route.method !== method) {
          allowedMethods.add(route.method);
          continue;
        }

        await route.handler(createContext(req, res));
        return;
      }

      if (allowedMethods.size > 0) {
        res.setHeader("Allow", [...allowedMethods].join(", "));
        throw new HttpError(405, "METHOD_NOT_ALLOWED");
      }
      throw new HttpError(404, "NOT_FOUND");
    } catch (err) {
      if (res.headersSent) {
        res.end();
        return;
      }
      if (err instanceof HttpError) {
        sendJson(res, err.status, { success: false, reason: err.reason });
      } else {
        console.error("Unhandled error in route handler:", err);
        sendJson(res, 500, { success: false, reason: "INTERNAL_ERROR" });
      }
    }
  }
}

function normalizePath(path: string): string {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function createContext(
  req: IncomingMessage,
  res: ServerResponse,
): RequestContext {
  return {
    req,
    res,
    json: (status, body) => sendJson(res, status, body),
    readJson: <T>() => readJsonBody<T>(req, res),
  };
}

function readJsonBody<T>(req: IncomingMessage, res: ServerResponse): Promise<T> {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks: Buffer[] = [];

    req.on("data", (chunk: Buffer) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        res.setHeader("Connection", "close");
        reject(new HttpError(413, "BODY_TOO_LARGE"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString() || "{}") as T);
      } catch {
        reject(new HttpError(400, "INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}