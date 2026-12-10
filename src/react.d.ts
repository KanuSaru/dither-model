import type { CSSProperties, ReactElement } from "react";
import type { ModelOptions } from "./index.js";

export interface DitherModelProps extends ModelOptions {
  className?: string;
  style?: CSSProperties;
  onLoad?: () => void;
}

export declare function DitherModel(props: DitherModelProps): ReactElement;
