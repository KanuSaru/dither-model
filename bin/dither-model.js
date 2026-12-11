#!/usr/bin/env node
// Turns an STL into a small dither-model file.
//
//   npx dither-model thing.stl                       → thing.json, about 9,000 triangles
//   npx dither-model thing.stl -o public/thing.json --triangles 6000 \
//       --credit "Thing by Someone" --license "CC BY 4.0"

import fs from "node:fs";
import path from "node:path";
import { parseSTL } from "../src/stl.js";
import { simplify } from "../src/simplify.js";
import { encodeModel } from "../src/format.js";

const USAGE = `Usage: dither-model <file.stl> [-o out.json] [--triangles 9000 | --cell <size>] [--credit "…"] [--license "…"]

  -o, --out <file>      where to write it (default: next to the STL, as .json)
  --triangles <n>       about how many triangles to keep (default 9000)
  --cell <size>         or: merge corners closer than this, in the model's units
  --credit "…"          who made it, shown under the model
  --license "…"         its license, shown with the credit
  -h, --help
`;

function fail(message) {
  process.stderr.write(`dither-model: ${message}\n\n${USAGE}`);
  process.exit(1);
}

const args = process.argv.slice(2);
if (!args.length) {
  process.stderr.write(USAGE);
  process.exit(1);
}
const o = {};
const inputs = [];
const names = { "-o": "out", "--out": "out", "--triangles": "triangles", "--cell": "cell", "--credit": "credit", "--license": "license" };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "-h" || a === "--help") {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  if (Object.hasOwn(names, a)) {
    const v = args[++i];
    // the next option isn't a value; anything else is, even "-Anon" or "-5" (checked below)
    if (v === undefined || Object.hasOwn(names, v) || v === "-h" || v === "--help") fail(`${a} needs a value`);
    o[names[a]] = v;
  } else if (a.startsWith("-") && a.length > 1) fail(`unknown option ${a}`);
  else inputs.push(a);
}

if (inputs.length !== 1) fail(inputs.length ? `one STL at a time (got ${inputs.join(", ")})` : "which STL file?");
if (o.triangles !== undefined && o.cell !== undefined) fail("--triangles or --cell, not both");
const number = (flag, v, whole) => {
  const n = Number(v);
  if (v.trim() === "" || !Number.isFinite(n) || n <= 0 || (whole && !Number.isInteger(n))) fail(`${flag} needs a ${whole ? "whole " : ""}number above zero, not "${v}"`);
  return n;
};
const triangles = o.triangles !== undefined ? number("--triangles", o.triangles, true) : 9000;
const cell = o.cell !== undefined ? number("--cell", o.cell, false) : undefined;
const input = inputs[0];

let bytes;
try {
  bytes = fs.readFileSync(input);
} catch (err) {
  fail(err.code === "ENOENT" ? `can't find ${input}` : err.code === "EISDIR" ? `${input} is a folder, not an STL` : err.message);
}
let corners;
try {
  corners = parseSTL(bytes);
} catch (err) {
  fail(`${input}: ${err.message.replace(/^dither-model: /, "")}`);
}
const before = corners.length / 9;
const mesh = simplify(corners, cell ? { cell } : { triangles });
const meta = {};
if (o.credit) meta.credit = o.credit;
if (o.license) meta.license = o.license;
const json = JSON.stringify(encodeModel(mesh, meta));
if (o.out === "-") fail("-o needs a file name (it can't write to the terminal)");
const file = o.out ?? input.replace(/\.stl$/i, "") + ".json";
if (path.resolve(file) === path.resolve(input)) fail(`${file} would overwrite the STL: give -o`);
try {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, json);
} catch (err) {
  fail(`can't write ${file}: ${err.code ?? err.message}`);
}
console.log(`${input}: ${before.toLocaleString("en")} triangles → ${(mesh.indices.length / 3).toLocaleString("en")} in ${file} (${Math.round(json.length / 1024)} KB)`);
