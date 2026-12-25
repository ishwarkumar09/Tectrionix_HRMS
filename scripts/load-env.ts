import { config } from "dotenv";

export function loadAppEnv() {
  if (process.env.NODE_ENV === "production") {
    config({ path: ".env" });
    return;
  }

  config({ path: ".env.local" });
  config({ path: ".env" });
}
