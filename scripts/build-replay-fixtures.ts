// Captures 2026 OpenF1 data for the replay fixtures used by the 2027 demo
// and tests (brief §4.7.3). The output is committed; rerun only to refresh.
//
//   npm run fixtures:capture
//
// It uses the same fetchBundle() as the app's live fetch, so replayed and
// live results go through one parser.

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchBundle } from "../src/lib/openf1";

// 2026 meetings replayed onto 2027 rounds 1–6 (sprint weekends onto sprint weekends):
// China→Bahrain, Australia→Saudi Arabia, Miami→Australia, Canada→Japan,
// Japan→China, Monaco→Miami (left un-fetched in the demo for review).
const MEETINGS = [1280, 1279, 1284, 1285, 1281, 1286];
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "fixtures", "openf1-2026");

// Pace requests: OpenF1 rate-limits bursts.
const paced: typeof fetch = async (input, init) => {
  await new Promise(r => setTimeout(r, 700));
  return fetch(input, init);
};

await mkdir(OUT, { recursive: true });
for (const m of MEETINGS) {
  const file = path.join(OUT, `${m}.json`);
  if (existsSync(file) && !process.argv.includes("--force")) { console.log(`${m} already captured`); continue; }
  const b = await fetchBundle(m, paced);
  await writeFile(file, JSON.stringify(b) + "\n");
  console.log(`${m} ${b.meetingName}: ${b.result.length} results, ${b.grid.length} grid, ${b.laps.length} laps, sprint ${b.sprint.length}`);
}
