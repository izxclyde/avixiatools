const REPO = "izxclyde/avixiatools";
const MAX_TITLE = 300;
const MAX_DETAILS = 5000;
const MAX_CONTACT = 500;
const MAX_ORIGIN = 200;
const ISSUE_ERROR = "The issue could not be submitted. Please try again later.";

const TYPE_LABELS: Record<string, string> = {
  bug: "bug",
  feature: "enhancement",
  question: "question",
};

// Break every @ in prose so it cannot resolve as a GitHub mention and notify
// anyone. A zero-width space also works in titles, where backslash escapes are
// ignored. This changes the copied text of title/details, so it is not applied
// to contact/origin, where an address or URL must stay literal.
function neutralizeMentions(value: string): string {
  return value.replace(/@/g, "@\u200B");
}

// Render a bounded value as code, which GitHub does not parse for mentions.
// The fence is longer than any backtick run in the value (at least three), so
// the value cannot close its own fence and re-enable prose parsing.
function codeBlock(value: string): string {
  const runs = value.match(/`+/g);
  const longest = runs ? runs.reduce((max, run) => Math.max(max, run.length), 0) : 0;
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}\n${value}\n${fence}`;
}

type ReportPayload = {
  title?: unknown;
  details?: unknown;
  type?: unknown;
  contact?: unknown;
  honeypot?: unknown;
  origin?: unknown;
};

export async function POST(request: Request) {
  if (!process.env.GITHUB_TOKEN) {
    return Response.json(
      { error: "Issue reporting is not configured on this deployment." },
      { status: 503 }
    );
  }

  let payload: ReportPayload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Bots fill the hidden honeypot field; skip the request silently.
  if (payload.honeypot) {
    return Response.json({ ok: true }, { status: 200 });
  }

  const rawTitle = typeof payload.title === "string" ? payload.title.trim() : "";
  const rawDetails = typeof payload.details === "string" ? payload.details.trim() : "";
  const type = typeof payload.type === "string" ? payload.type : "";
  const rawContact = typeof payload.contact === "string" ? payload.contact.trim() : "";
  const rawOrigin = typeof payload.origin === "string" ? payload.origin.trim() : "";

  // Prose bounds are validated below, after neutralization can add length.
  const title = neutralizeMentions(rawTitle);
  const details = neutralizeMentions(rawDetails);
  // Contact/origin stay literal: trim and truncate as before, then fence them.
  const contact = rawContact ? codeBlock(rawContact.slice(0, MAX_CONTACT)) : "";
  const origin = rawOrigin ? codeBlock(rawOrigin.slice(0, MAX_ORIGIN)) : "";

  if (!title || title.length > MAX_TITLE) {
    return Response.json(
      { error: `Title is required and must be ${MAX_TITLE} characters or fewer.` },
      { status: 400 }
    );
  }
  if (!details || details.length > MAX_DETAILS) {
    return Response.json(
      { error: `Details are required and must be ${MAX_DETAILS} characters or fewer.` },
      { status: 400 }
    );
  }

  // Trusted, self-contained metadata fences first; untrusted details last so
  // an unclosed construct in details cannot affect their interpretation.
  const metadata = [
    contact ? `**Contact:**\n${contact}` : null,
    origin ? `**Reported from:**\n${origin}` : null,
  ].filter(Boolean);
  const body = metadata.length ? [...metadata, "---", details].join("\n") : details;

  const labels = TYPE_LABELS[type] ? [TYPE_LABELS[type]] : [];

  let res: Response;
  let data: { html_url?: unknown } = {};
  try {
    res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title, body, labels }),
    });
    data = await res.json().catch(() => ({}));
  } catch {
    return Response.json({ error: ISSUE_ERROR }, { status: 502 });
  }

  if (!res.ok) {
    return Response.json({ error: ISSUE_ERROR }, { status: 502 });
  }

  return Response.json({ url: data.html_url }, { status: 201 });
}