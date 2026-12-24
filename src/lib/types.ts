import type { Doc } from "../../convex/_generated/dataModel";

export type OrderWithUrl = Doc<"orders"> & {
  directUrl: string | null;
};

export const FRAME_LABELS: Record<NonNullable<Doc<"orders">["frameType"]>, string> = {
  full_rim: "Full Rim",
  half_rim: "Half Rim",
  rimless: "Rimless",
  own_frame: "Customer Own Frame",
};

export const LENS_LABELS: Record<NonNullable<Doc<"orders">["lensType"]>, string> = {
  single_vision: "Single Vision",
  bifocal: "Bifocal",
  progressive: "Progressive",
  reading: "Reading",
  sunglass_rx: "Rx Sunglass",
};
