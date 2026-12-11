import type { CSSProperties, ReactElement } from "react";
import type { ModelOptions } from "./index.js";

export interface DitherModelProps extends ModelOptions {
  className?: string;
  style?: CSSProperties;
  /** a model is on screen: on the first load, and again each time a new src, model or triangles loads */
  onLoad?: (info: { credit?: string; license?: string }) => void;
  /** the model couldn't be loaded or read (a 404, not a dither-model file…) */
  onError?: (error: unknown) => void;
}

export declare function DitherModel(props: DitherModelProps): ReactElement;
