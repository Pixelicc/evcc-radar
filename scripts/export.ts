import { writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Sample } from "../src/shared/types";

const fields: (keyof Sample)[] = [
  "timestamp",
  "totalClients",
  "activeClients",
  "totalInstances",
  "activeInstances",
  "chargePower",
  "greenPower",
  "maxChargePower",
  "maxGreenPower",
  "chargeEnergy",
  "greenEnergy",
];
const inputPath = resolve(process.argv[2] ?? "samples.json");
const outputDirectory = dirname(inputPath);
const samples = JSON.parse(await Bun.file(inputPath).text()) as Sample[];

const csv = [fields.join(","), ...samples.map((sample) => fields.map((field) => sample[field]).join(","))].join("\n");
const jsonl = samples.map((sample) => JSON.stringify(sample)).join("\n");

await Promise.all([
  writeFile(join(outputDirectory, "samples.csv"), `${csv}\n`),
  writeFile(join(outputDirectory, "samples.jsonl"), jsonl ? `${jsonl}\n` : ""),
]);

const formatDate = (timestamp?: number) =>
  timestamp == null ? "N/A" : new Date(timestamp * 1000).toISOString().slice(0, 10);

console.log(`start_date=${formatDate(samples[0]?.timestamp)}`);
console.log(`end_date=${formatDate(samples.at(-1)?.timestamp)}`);
console.log(`sample_count=${samples.length}`);
