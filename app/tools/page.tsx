import { ToolsDirectory } from "@/components/tools-directory";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Tools",
  description:
    "Browse and search all browser-based tools by category — developer utilities, PDF tools, image converters, and more.",
  path: "/tools",
});

export default function ToolsPage() {
  return <ToolsDirectory />;
}
