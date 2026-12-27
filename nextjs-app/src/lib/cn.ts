import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  // Our own text sizes, so they aren't mistaken for text colours
  extend: { classGroups: { "font-size": [{ text: ["title", "heading", "control"] }] } },
});

/** Joins class names. When two set the same property, the last one wins. */
export function cn(...classes: (string | false | null | undefined)[]) {
  return merge(classes);
}
