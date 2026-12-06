import type { Metadata } from "next";

// Absolute public base for canonical and social URLs. Set NEXT_PUBLIC_SITE_URL
// when deploying under a custom domain.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://tools.hcnatividad.com"
).replace(/\/$/, "");

export const SITE_NAME = "avixiatools";

export const SITE_DESCRIPTION =
  "A collection of small, free tools that run entirely in your browser. No logins, no file uploads, and only anonymous performance metrics.";

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

// One shared shape for every indexable page: absolute canonical plus
// tool-specific title/description and the one branded preview image.
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url,
      images: [
        {
          url: "/avixia-og.png",
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — free browser tools`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/avixia-og.png"],
    },
  };
}
