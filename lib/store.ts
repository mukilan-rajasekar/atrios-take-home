// Saves answers to data/answers.json, so they survive a refresh or a restart
// and every screen reads the same thing. Enough for a demo on one computer.

import fs from "node:fs";
import path from "node:path";
import type { Saved } from "./rules.ts";
import { swapId } from "./swap.ts";

const file = path.join(process.cwd(), "data", "answers.json");

export function loadAll(): Record<string, Saved> {
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeAll(all: Record<string, Saved>) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // Write a copy, then swap it in, so a crash can't leave half a file.
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(all, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

export function load(introId: string): Saved {
  return loadAll()[introId] ?? {};
}

export function save(introId: string, saved: Saved) {
  writeAll({ ...loadAll(), [introId]: saved });
}

/** Clearing an intro clears its swap too. */
export function clear(introId: string) {
  const { [introId]: _, [swapId(introId)]: __, ...rest } = loadAll();
  writeAll(rest);
}

export function clearAll() {
  writeAll({});
}
