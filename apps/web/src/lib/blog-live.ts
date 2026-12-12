// Whether the blog has a published post yet (owner, 2026-12-12; audit W-15): until it does, /blog is noindex and out of
// the sitemap, the footer and the head's feed link. Reads the collection, so it runs only inside Astro (lib/blog.ts
// stays pure for Vitest).
import { getCollection } from "astro:content";
import { published } from "./blog";

let cached: Promise<boolean> | undefined;

export function hasPublishedPosts(): Promise<boolean> {
  cached ??= getCollection("blog").then((posts) => published(posts).length > 0);
  return cached;
}
