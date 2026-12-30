import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({});
export const cn = (...v: ClassValue[]) => merge(clsx(v));
