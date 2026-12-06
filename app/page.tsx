import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { activeCategories, toolsByCategory, CATEGORY_ICONS } from "@/lib/tools";
import { Card, CardContent } from "@/components/ui/card";
import { SearchTrigger } from "@/components/search-trigger";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Free browser tools",
  description:
    "A collection of small, focused tools for designers and developers. Everything runs in your browser — no logins, no file uploads, and only anonymous performance metrics.",
  path: "/",
});

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      <header className="mb-10 lg:mt-6">
        <h1 className="display-tight text-3xl font-semibold tracking-tight sm:text-4xl">
          avixiatools
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          A collection of small, focused tools for designers and developers.
          Everything runs in your browser — no logins, no file uploads, and
          only anonymous performance metrics.
        </p>
        {/* Frosted sticky search — translucent chrome, content scrolls under (§12) */}
        <div className="apple-chrome sticky top-0 z-20 -mx-4 mt-5 px-4 py-3 sm:-mx-6 sm:px-6">
          <SearchTrigger />
        </div>
      </header>

      <div className="flex flex-col gap-10">
        {activeCategories.map((category) => {
          const Icon = CATEGORY_ICONS[category.id];
          return (
            <section key={category.id} aria-labelledby={`cat-${category.id}`}>
              <h2
                id={`cat-${category.id}`}
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {category.name}
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {toolsByCategory(category.id).map((tool) => (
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
    </div>
  );
}