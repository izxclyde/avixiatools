"use client";

import Link from "next/link";
import { LayoutGrid, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ToolError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-auto w-full max-w-5xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Tool error
      </p>
      <h1 className="display-tight mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
        This tool ran into a problem
      </h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Something unexpected happened while running this tool. Your files stay on
        your device — try loading it again or browse another tool.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button type="button" onClick={reset}>
          <RotateCcw className="h-4 w-4" />
          Try again
        </Button>
        <Button variant="outline" render={<Link href="/tools" />}>
          <LayoutGrid className="h-4 w-4" />
          Browse tools
        </Button>
      </div>
    </div>
  );
}
