// Fetches member + online counts from a Discord invite and appends a row to data.csv
import { readFileSync, appendFileSync, existsSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));
export const CSV = join(dir, "data.csv");
export const config = JSON.parse(readFileSync(join(dir, "config.json"), "utf8"));

export async function collect() {
  const code = (process.env.DISCORD_INVITE || config.invite).trim().split("/").pop();
  const res = await fetch(`https://discord.com/api/v9/invites/${code}?with_counts=true`);
  if (!res.ok) throw new Error(`Discord returned ${res.status} for invite "${code}"`);
  const j = await res.json();
  const row = [new Date().toISOString(), j.approximate_member_count, j.approximate_presence_count];
  if (!existsSync(CSV)) writeFileSync(CSV, "timestamp,members,online\n");
  appendFileSync(CSV, row.join(",") + "\n");
  console.log(`[${row[0]}] ${j.guild?.name}: ${row[1]} members, ${row[2]} online`);
}

// Loop mode (used by GitHub Actions): node collect.mjs --loop <minutes>
// Polls every intervalSeconds for the given duration and commits data.csv every 2 minutes.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const li = process.argv.indexOf("--loop");
  if (li === -1) await collect();
  else {
    const { execSync } = await import("node:child_process");
    const end = Date.now() + Number(process.argv[li + 1]) * 60_000;
    const sh = (c) => { try { execSync(c, { cwd: dir, stdio: "inherit" }); } catch {} };
    const push = () => {
      sh("git add data.csv");
      sh('git commit -m "log counts"');
      sh("git pull --rebase -X theirs");
      sh("git push");
    };
    let lastPush = Date.now();
    while (Date.now() < end) {
      const t = Date.now();
      try { await collect(); } catch (e) { console.error(e.message); }
      if (Date.now() - lastPush > 120_000) { push(); lastPush = Date.now(); }
      await new Promise((r) => setTimeout(r, Math.max(1000, config.intervalSeconds * 1000 - (Date.now() - t))));
    }
    push();
  }
}
