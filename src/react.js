"use client";

// React component. Works with React 18 and 19, including Next.js (client only).
//
//   import { DitherModel } from "dither-model/react";
//   <DitherModel src="/models/thing.json" width={240} height={120} label="A thing" />

import { createElement, useEffect, useInsertionEffect, useRef } from "react";
import { createModel } from "./model.js";

const KEYS = ["src", "model", "width", "height", "pixelSize", "spin", "yaw", "pitch", "orient", "zoom", "ambient", "edges", "outline", "dark", "light", "draggable", "sensitivity", "label", "triangles"];

export function DitherModel(props) {
  const { className, style } = props;
  const box = useRef(null);
  const inst = useRef(null);
  // the latest handlers, so a new function on each render doesn't need a new model;
  // kept once the render is committed, and before any other effect could need them
  const on = useRef({});
  useInsertionEffect(() => {
    on.current = { load: props.onLoad, error: props.onError };
  });
  const opts = {};
  for (const k of KEYS) if (props[k] !== undefined) opts[k] = props[k];
  const { model, ...plain } = opts;
  const key = JSON.stringify(plain);

  useEffect(() => {
    inst.current = createModel(box.current, { ...JSON.parse(key), model });
    // the model says when a file is on screen, or couldn't be loaded; each new src says it again
    const { canvas } = inst.current;
    const loaded = (e) => on.current.load?.(e.detail);
    const failed = (e) => on.current.error?.(e.detail);
    canvas.addEventListener("dither-model:load", loaded);
    canvas.addEventListener("dither-model:error", failed);
    return () => {
      canvas.removeEventListener("dither-model:load", loaded);
      canvas.removeEventListener("dither-model:error", failed);
      inst.current?.destroy();
      inst.current = null;
    };
    // created once; later changes go through update()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    inst.current?.update({ ...JSON.parse(key), model });
  }, [key, model]);

  return createElement("div", { ref: box, className, style: { display: "inline-block", lineHeight: 0, ...style } });
}
