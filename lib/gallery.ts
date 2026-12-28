import { Build } from "./board";
export const pageSize = 12;
export const dailyLimit = 10;
export const publicLimit = 50;
export const sorts = ["Newest", "Popular"] as const;
export const views = ["published", "reported", "hidden"] as const;
export type GalleryView = (typeof views)[number];
export const reasons = [
  "Offensive content",
  "Spam",
  "Copied design",
  "Personal information",
] as const;
export type Page = { items: Build[]; next: number | null };
