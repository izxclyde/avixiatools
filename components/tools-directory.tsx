"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import {
  ACTIVE_TOOLS,
  activeCategories,
  CATEGORY_ICONS,
} from "@/lib/tools";
import { searchTools } from "@/lib/search";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function ToolsDirectory() {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const hasQuery = query.trim().length > 0;
  const hasFilters = hasQuery || selectedCategory !== "all";

  const searchedTools = useMemo(
    () => (hasQuery ? searchTools(query) : ACTIVE_TOOLS),
    [hasQuery, query]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tool of searchedTools) {
      counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
    }
    return counts;
  }, [searchedTools]);

  const filteredTools = useMemo(
    () =>
      selectedCategory === "all"
        ? searchedTools
        : searchedTools.filter((tool) => tool.category === selectedCategory),
    [searchedTools, selectedCategory]
  );

  const visibleSections = useMemo(
    () =>
      activeCategories
        .filter(
          (cat) => selectedCategory === "all" || cat.id === selectedCategory
        )
        .map((cat) => ({
          category: cat,
          tools: filteredTools.filter((t) => t.category === cat.id),
        }))
        .filter((section) => section.tools.length > 0),
    [filteredTools, selectedCategory]
  );

  const clearFilters = () => {
    setQuery("");
    setSelectedCategory("all");
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <header className="mb-8 lg:mt-6">
        <h1 className="display-tight text-3xl font-semibold tracking-tight sm:text-4xl">
          Tools
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Browse all {ACTIVE_TOOLS.length} browser-based tools by category or
          search by name, description, and category.
        </p>

        <div className="mt-6 flex flex-col gap-4">
          <div className="relative max-w-md">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools…"
              aria-label="Search tools"
              className="pl-9 pr-9"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter by category"
            className="flex flex-wrap items-center gap-2"
          >
            <Button
              type="button"
              size="sm"
              variant={selectedCategory === "all" ? "default" : "outline"}
              aria-pressed={selectedCategory === "all"}
              onClick={() => setSelectedCategory("all")}
            >
              All
              <span className="ml-1 text-xs opacity-75">
                {searchedTools.length}
              </span>
            </Button>
            {activeCategories.map((category) => {
              const Icon = CATEGORY_ICONS[category.id];
              const count = categoryCounts.get(category.id) ?? 0;
              const isSelected = selectedCategory === category.id;
              return (
                <Button
                  key={category.id}
                  type="button"
                  size="sm"
                  variant={isSelected ? "default" : "outline"}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {category.name}
                  <span className="ml-1 text-xs opacity-75">{count}</span>
                </Button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <p aria-live="polite">
              Showing {filteredTools.length} of {ACTIVE_TOOLS.length} tools
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="font-medium text-foreground underline underline-offset-2 transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </header>

      {visibleSections.length === 0 ? (
        <div
          role="status"
          className="rounded-lg border border-dashed bg-card/50 px-6 py-12 text-center"
        >
          <p className="text-base font-medium">No tools match your search</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different keyword or clear the active category filter.
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {visibleSections.map(({ category, tools }) => {
            const Icon = CATEGORY_ICONS[category.id];
            return (
              <section
                key={category.id}
                aria-labelledby={`dir-cat-${category.id}`}
              >
                <h2
                  id={`dir-cat-${category.id}`}
                  className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {category.name}
                  <span className="ml-1 font-normal">({tools.length})</span>
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <Link
                      key={tool.slug}
                      href={`/tools/${tool.slug}`}
                      className="focus-visible:outline-none"
                    >
                      <Card className="group press h-full transition-all hover:border-primary/50 hover:shadow-[0_12px_28px_-18px_var(--foreground)] focus-visible:ring-3 focus-visible:ring-ring/50">
                        <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                          <div>
                            <h3 className="font-medium">{tool.name}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {tool.description}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
