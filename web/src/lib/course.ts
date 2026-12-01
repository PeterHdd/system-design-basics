import manifest from "@content/manifest.json";

export type ChapterMeta = {
  num: number;
  slug: string;
  file: string;
  title: string;
  part: string;
  summary: string;
  sims: string[];
};

export const chapters = manifest as ChapterMeta[];

export const parts = Array.from(new Set(chapters.map((c) => c.part)));

export function chapterBySlug(slug: string) {
  return chapters.find((c) => c.slug === slug);
}

export function neighbours(slug: string) {
  const i = chapters.findIndex((c) => c.slug === slug);
  return { prev: chapters[i - 1], next: chapters[i + 1] };
}

export const pad = (n: number) => String(n).padStart(2, "0");
