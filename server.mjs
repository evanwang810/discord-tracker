// Local mode: serves the dashboard and collects every N minutes while this is running.
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { collect, config, CSV } from "./collect.mjs";

const tick = () => collect().catch((e) => console.error("collect failed:", e.message));
const PORT = process.env.PORT || 3917;
await tick();
setInterval(tick, config.intervalMinutes * 60_000);

createServer((req, res) => {
  if (req.url.startsWith("/data.csv")) {
    res.writeHead(200, { "content-type": "text/csv", "cache-control": "no-store" });
    return res.end(existsSync(CSV) ? readFileSync(CSV) : "timestamp,members,online\n");
  }
  res.writeHead(200, { "content-type": "text/html" });
  res.end(readFileSync(new URL("./index.html", import.meta.url)));
}).listen(PORT, () => console.log(`Dashboard: http://localhost:${PORT}`));
