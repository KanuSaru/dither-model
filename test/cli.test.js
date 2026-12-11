// The command line: it turns an STL into a model, and says plainly what's wrong with its input.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { decodeModel } from "../src/index.js";

const BIN = new URL("../bin/dither-model.js", import.meta.url).pathname;
const run = (args, cwd) =>
  new Promise((resolve) => execFile(process.execPath, [BIN, ...args], { cwd }, (err, stdout, stderr) => resolve({ code: err?.code ?? 0, stdout, stderr })));

const STL = `solid t
facet normal 0 0 1
 outer loop
  vertex 0 0 0
  vertex 1 0 0
  vertex 0 1 0
 endloop
endfacet
facet normal 0 0 1
 outer loop
  vertex 0 0 0
  vertex 0 1 0
  vertex 0 0 1
 endloop
endfacet
endsolid t
`;

test("converts an STL, with credit and license", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dm-cli-"));
  fs.writeFileSync(path.join(dir, "thing.stl"), STL);
  const r = await run(["thing.stl", "-o", "out/thing.json", "--triangles", "100", "--credit", "Thing by Someone", "--license", "CC0"], dir);
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /thing\.stl: 2 triangles → 2 in out\/thing\.json/);
  const model = decodeModel(JSON.parse(fs.readFileSync(path.join(dir, "out/thing.json"), "utf8")));
  assert.equal(model.credit, "Thing by Someone");
  assert.equal(model.license, "CC0");
  assert.equal((await run(["thing.stl"], dir)).code, 0);
  assert.ok(fs.existsSync(path.join(dir, "thing.json")), "next to the STL by default");
  fs.rmSync(dir, { recursive: true });
});

test("says what's wrong instead of a stack trace", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dm-cli-"));
  fs.writeFileSync(path.join(dir, "thing.stl"), STL);
  fs.writeFileSync(path.join(dir, "empty.stl"), "");
  fs.mkdirSync(path.join(dir, "folder"));
  // a photo: 84 bytes or more, no "solid", and a header count that doesn't fit
  fs.writeFileSync(path.join(dir, "photo.png"), Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n"), Buffer.alloc(300, 0xab)]));
  // a binary STL whose corners aren't numbers
  const nan = Buffer.alloc(84 + 50);
  nan.writeUInt32LE(1, 80);
  for (let k = 0; k < 9; k++) nan.writeFloatLE(NaN, 84 + 12 + k * 4);
  fs.writeFileSync(path.join(dir, "nan.stl"), nan);
  const cases = [
    [["photo.png"], /photo\.png: this isn't an STL file/],
    [["nan.stl"], /nan\.stl: this STL has corners that aren't numbers/],
    [["thing.stl", "-o", "-"], /-o needs a file name/],
    [["constructor"], /can't find constructor/],
    [["missing.stl"], /can't find missing\.stl/],
    [["folder"], /folder is a folder, not an STL/],
    [["empty.stl"], /empty\.stl: no triangles found in this STL/],
    [["thing.stl", "--triangels", "500"], /unknown option --triangels/],
    [["--triangles", "500"], /which STL file\?/],
    [["thing.stl", "--triangles", "abc"], /--triangles needs a whole number above zero, not "abc"/],
    [["thing.stl", "--triangles", "-5"], /--triangles needs a whole number above zero, not "-5"/],
    [["thing.stl", "--triangles", "1.5"], /--triangles needs a whole number/],
    [["thing.stl", "--cell", "0"], /--cell needs a number above zero/],
    [["thing.stl", "--triangles", "100", "--cell", "0.5"], /--triangles or --cell, not both/],
    [["thing.stl", "-o"], /-o needs a value/],
    [["thing.stl", "--credit", "--license", "CC0"], /--credit needs a value/],
    [["thing.stl", "other.stl"], /one STL at a time/],
    [["thing.stl", "-o", "thing.stl"], /would overwrite the STL/],
  ];
  for (const [args, message] of cases) {
    const r = await run(args, dir);
    assert.equal(r.code, 1, args.join(" "));
    assert.match(r.stderr, message, args.join(" "));
    assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
  }
  const anon = await run(["thing.stl", "-o", "anon.json", "--credit", "-Anon"], dir);
  assert.equal(anon.code, 0, "a value can start with a dash");
  assert.equal(decodeModel(JSON.parse(fs.readFileSync(path.join(dir, "anon.json"), "utf8"))).credit, "-Anon");
  const help = await run(["--help"], dir);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /^Usage: dither-model/);
  fs.rmSync(dir, { recursive: true });
});
