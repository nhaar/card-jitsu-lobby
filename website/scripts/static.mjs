/** Script to clean and copy files over to the dit folder */
import { cpSync, existsSync, rmSync } from "node:fs";

const RUFFLE_SRC = "node_modules/@ruffle-rs/ruffle";

const action = process.argv[2];
if (action === "clean") {
  rmSync("dist", { recursive: true, force: true });
} else if (action === "copy") {
  cpSync("public", "dist", { recursive: true });
  if (existsSync(RUFFLE_SRC)) {
    cpSync(RUFFLE_SRC, "dist/ruffle", { recursive: true });
  } else {
    console.warn("Ruffle not found. Run `npm install` first.");
  }
} else {
  console.error("Usage: node scripts/static.mjs clean|copy");
  process.exit(1);
}
