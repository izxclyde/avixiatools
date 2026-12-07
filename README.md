This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Environment

The **Report an issue** page (`/report`) creates GitHub issues via the API. Set a token in `.env.local` to enable it:

```bash
# Fine-grained PAT with "Issues: write" on izxclyde/avixiatools (or a classic token with `repo` scope)
GITHUB_TOKEN=your_token_here
```

Without the token, the page renders but submissions return a "not configured" message.

### Report endpoint hardening

`/api/report` stays anonymous: it publishes only the submitted title, details,
page URL, and optional contact text to a public GitHub issue. Title and details
(prose) get a zero-width space after each `@` so `@name` cannot resolve as a
GitHub mention and notify anyone — this also applies inside code fences and in
the issue title. That prose neutralization can change copied text, so contact
and origin are handled differently: they are trimmed/truncated to their existing
limits and published verbatim inside a fenced code block (code is not parsed for
mentions). The fence is longer than any backtick run in the bounded value, so a
submission cannot close it and escape the code context. Upstream errors and
fetch failures return a generic message; raw GitHub API errors are not forwarded
to the browser.

This repository does **not** implement rate limiting; no enforcement is claimed
here. Rate limiting is the deployer's responsibility: configure a deployer-owned
edge/WAF rule scoped to `POST /api/report` only. As an example starting point,
5 requests per 10 minutes per client IP — tune it to real traffic and account
for shared IPs. The platform owner must create and verify the rule in the actual
deployment environment before treating it as active enforcement; this codebase
cannot verify it. Keep `GITHUB_TOKEN` least-privilege: a fine-grained PAT with
only "Issues: write" on this repository, scoped to the deployment and never
committed to source.

Canonical and social-sharing URLs default to the live site at `https://tools.hcnatividad.com`. Set `NEXT_PUBLIC_SITE_URL` to override the origin when deploying elsewhere.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
