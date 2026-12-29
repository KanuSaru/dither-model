// The tag and the React component on a stand-in page: they load a model, follow changes and clean up.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { fakeCanvas, tick } from "./dom.js";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { defineDitherModel, createModel, encodeModel } from "../src/index.js";
import { DitherModel } from "../src/react.js";

fakeCanvas();
defineDitherModel();

// a tetrahedron, served as a converted model; anything else is a 404
const TETRA = encodeModel(
  {
    positions: new Float32Array([0, 1, 0, -1, -1, 1, 1, -1, 1, 0, -1, -1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2]),
  },
  { credit: "Test shape", license: "CC0" },
);
let requests = [];
beforeEach(() => {
  requests = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    return new URL(String(url), location.href).pathname.endsWith("/tetra.json")
      ? new Response(JSON.stringify(TETRA), { headers: { "content-type": "application/json" } })
      : new Response("not found", { status: 404 });
  };
});

test("<dither-model> loads its file, describes itself, follows changes and cleans up", async () => {
  document.body.innerHTML = `<dither-model src="/models/tetra.json" width="120" height="60" label="A shape"></dither-model>`;
  const el = document.querySelector("dither-model");
  const loaded = new Promise((r) => el.addEventListener("dither-model:load", (e) => r(e.detail)));
  await el.model.ready;
  assert.deepEqual(await loaded, { credit: "Test shape", license: "CC0" }, "the credit travels with the model");
  assert.equal(el.model.state.loaded, true);
  const canvas = el.querySelector("canvas");
  assert.equal(canvas.getAttribute("role"), "img");
  assert.equal(canvas.getAttribute("aria-label"), "A shape");
  assert.equal(canvas.style.width, "120px");

  el.setAttribute("width", "200");
  el.setAttribute("yaw", "90");
  assert.equal(canvas.style.width, "200px");
  assert.equal(Math.round(el.model.state.yaw), 90);

  el.remove();
  assert.equal(el.model, null);
  assert.equal(el.querySelector("canvas"), null, "removing it takes the canvas away");
});

test("a file that can't be loaded fires dither-model:error", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const warn = console.warn;
  console.warn = () => {}; // the warning is expected here
  try {
    const m = createModel(box, { src: "/models/missing.json" });
    const failed = new Promise((r) => box.addEventListener("dither-model:error", (e) => r(e.detail)));
    await m.ready;
    assert.match(String((await failed).message), /answered 404/);
    assert.equal(m.state.loaded, false);
    m.destroy();
  } finally {
    console.warn = warn;
  }
});

test("<DitherModel> loads once per file, calls onLoad, updates and unmounts cleanly", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  let loads = 0;
  let loaded;
  const first = new Promise((r) => (loaded = r));
  let info;
  const onLoad = (i) => (loads++, (info = i), loaded());
  await act(() => root.render(createElement(DitherModel, { src: "/models/tetra.json?react", width: 100, height: 50, onLoad })));
  await act(() => first);
  assert.equal(loads, 1);
  assert.deepEqual(info, { credit: "Test shape", license: "CC0" });
  assert.equal(box.querySelector("canvas").style.width, "100px");

  await act(() => root.render(createElement(DitherModel, { src: "/models/tetra.json?react", width: 160, height: 50, onLoad })));
  assert.equal(box.querySelector("canvas").style.width, "160px");
  assert.equal(requests.filter((u) => u.includes("?react")).length, 1, "the same file isn't fetched again");

  // a new src loads and says so again, to the newest handler
  let again;
  const second = new Promise((r) => (again = r));
  await act(() => root.render(createElement(DitherModel, { src: "/models/tetra.json?react2", width: 160, height: 50, onLoad: () => again() })));
  await act(() => second);
  assert.equal(loads, 1, "the old handler isn't called");

  await act(() => root.unmount());
  assert.equal(box.innerHTML, "");
});

test("<DitherModel> doesn't call onLoad when the file can't be loaded", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  const warn = console.warn;
  console.warn = () => {}; // the warning is expected here
  let loads = 0;
  let failed;
  const error = new Promise((r) => (failed = r));
  box.addEventListener("dither-model:error", () => failed());
  try {
    await act(() => root.render(createElement(DitherModel, { src: "/models/missing.json", onLoad: () => loads++ })));
    await act(() => error);
    await act(() => tick(0)); // ready's own callbacks run just after the error
    assert.equal(loads, 0);
    await act(() => root.unmount());
  } finally {
    console.warn = warn;
  }
});

test("<DitherModel> calls onError with the reason when the file can't be loaded", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const root = createRoot(box);
  const warn = console.warn;
  console.warn = () => {};
  try {
    let reported;
    const got = new Promise((r) => (reported = r));
    await act(() => root.render(createElement(DitherModel, { src: "/models/missing.json", onError: (err) => reported(err) })));
    const err = await act(() => got);
    assert.match(String(err.message), /answered 404/);
    await act(() => root.unmount());
  } finally {
    console.warn = warn;
  }
});

test("snapshot waits for the model and refuses when there's none", async () => {
  const box = document.createElement("div");
  document.body.append(box);
  const m = createModel(box, { src: "https://site.example/missing.json" });
  await assert.rejects(m.snapshot(), /no model to save|answered 404|fetch/i);
  m.destroy();
  const el = document.createElement("dither-model");
  await assert.rejects(el.snapshot(), /not on the page/);
  box.remove();
});

test("snapshot waits for a new src, and refuses one that failed instead of saving the old model", async () => {
  const realFetch = globalThis.fetch;
  const model = encodeModel({ positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), indices: [0, 1, 2] });
  globalThis.fetch = async (url) =>
    String(url).includes("good") ? new Response(JSON.stringify(model), { headers: { "content-type": "application/json" } }) : new Response("no", { status: 404 });
  const box = document.createElement("div");
  document.body.append(box);
  const m = createModel(box, { src: "https://site.example/good-1.json" });
  await m.ready;
  assert.equal(m.state.loaded, true);
  m.update({ src: "https://site.example/missing-2.json" });
  await assert.rejects(m.snapshot(), /answered 404/, "the new file failed: no PNG of the old one");
  m.destroy();
  box.remove();
  globalThis.fetch = realFetch;
});

test('<dither-model draggable="true"> turns instead of starting the browser\'s own drag', async () => {
  document.body.innerHTML = `<dither-model src="/models/tetra.json" draggable="true"></dither-model>`;
  const el = document.querySelector("dither-model");
  await el.model.ready;
  const drag = new Event("dragstart", { bubbles: true, cancelable: true });
  el.querySelector("canvas").dispatchEvent(drag);
  assert.equal(drag.defaultPrevented, true);
  document.body.innerHTML = "";
});

test("sensitivity sets how far a drag turns the model", async () => {
  document.body.innerHTML = `<dither-model src="/models/tetra.json" spin="0"></dither-model>
    <dither-model src="/models/tetra.json" spin="0" sensitivity="2"></dither-model>`;
  const turned = [];
  for (const el of document.querySelectorAll("dither-model")) {
    await el.model.ready;
    const canvas = el.querySelector("canvas");
    const at = (type, x) => canvas.dispatchEvent(Object.assign(new Event(type), { clientX: x, clientY: 0, pointerId: 1, button: 0 }));
    const before = el.model.state.yaw;
    at("pointerdown", 0);
    at("pointermove", 30);
    at("pointerup", 30);
    turned.push(el.model.state.yaw - before);
  }
  assert.ok(turned[0] > 0, "a drag to the right turns it");
  assert.ok(Math.abs(turned[1] - 2 * turned[0]) < 1e-9, "sensitivity 2 turns twice as far");
  document.body.innerHTML = "";
});
