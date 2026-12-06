import type { MetadataRoute } from "next";
import { ACTIVE_TOOLS } from "../lib/tools.ts";
import { absoluteUrl } from "../lib/site.ts";

// Only public, indexable pages: hidden tools and the issue-report API are
// deliberately left out.
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const pages = ["", "/about", "/report"].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: path === "" ? 1 : 0.5,
  }));
  const tools = ACTIVE_TOOLS.map((tool) => ({
    url: absoluteUrl(`/tools/${tool.slug}`),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));
  return [...pages, ...tools];
}
