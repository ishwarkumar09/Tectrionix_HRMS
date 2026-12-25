import path from "node:path";
import { config } from "dotenv";

const projectRoot = path.resolve(__dirname, "..");

function envPath(fileName: string) {
  return path.join(projectRoot, fileName);
}

export function loadAppEnv() {
  if (process.env.NODE_ENV === "production") {
    config({ path: envPath(".env") });
    return;
  }

  config({ path: envPath(".env.local") });
  config({ path: envPath(".env") });
}
