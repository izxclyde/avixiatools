import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/report/route.ts";

const ZWSP = "\u200B";
const GENERIC_ERROR = "The issue could not be submitted. Please try again later.";
const FAKE_TOKEN = "test-token-not-a-real-pat";
const ISSUE_URL = "https://github.com/izxclyde/avixiatools/issues/7";

let fetchImpl;
let fetchMock;
let originalToken;

beforeEach(() => {
  originalToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = FAKE_TOKEN;
  // Default guard: a test that reaches fetch without installing a response fails
  // locally rather than escaping to the network.
  fetchImpl = () => {
    throw new Error("fetch must be mocked in this test");
  };
  fetchMock = mock.method(globalThis, "fetch", (...args) => fetchImpl(...args));
});

afterEach(() => {
  mock.restoreAll();
  if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
  else process.env.GITHUB_TOKEN = originalToken;
});

function request(payload) {
  return new Request("http://localhost/api/report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });
}

function validPayload(overrides = {}) {
  return {
    title: "Login button does nothing",
    type: "bug",
    details: "Clicking login has no effect.",
    contact: "",
    honeypot: "",
    origin: "https://tools.hcnatividad.com/tools/json-formatter",
    ...overrides,
  };
}

function githubResponse(body, status = 201) {
  return Response.json(body, { status });
}

function sentIssue(index = 0) {
  const call = fetchMock.mock.calls[index];
  assert.ok(call, "expected a fetch call");
  const [url, init] = call.arguments;
  assert.equal(url, "https://api.github.com/repos/izxclyde/avixiatools/issues");
  assert.equal(init.method, "POST");
  assert.equal(init.headers.Authorization, `Bearer ${FAKE_TOKEN}`);
  assert.equal(init.headers["X-GitHub-Api-Version"], "2022-11-28");
  return JSON.parse(init.body);
}

function longestBacktickRun(value) {
  return (value.match(/`+/g) ?? []).reduce(
    (max, run) => Math.max(max, run.length),
    0
  );
}

function fencedField(body, label) {
  const marker = `${label}\n`;
  const start = body.indexOf(marker);
  assert.ok(start >= 0, `missing ${label}`);
  const lines = body.slice(start + marker.length).split("\n");
  const fence = lines[0];
  assert.match(fence, /^`{3,}$/);
  const end = lines.indexOf(fence, 1);
  assert.ok(end > 0, `${label} fence was closed by its own value`);
  return { fence, value: lines.slice(1, end).join("\n") };
}

test("neutralizes @mentions in prose but publishes contact and origin literally", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));

  const contact = "reach @octocat here";
  const origin = "https://example.com/@octocat";
  // Untrusted details contain a closed and an unclosed Markdown construct.
  const details = "```\n@octocat\n```\n@acme/team saw @user\n```";
  const neutralizedDetails = details.replaceAll("@", `@${ZWSP}`);
  const res = await POST(
    request(
      validPayload({
        title: "Ping @octocat about @acme/team",
        details,
        contact,
        origin,
      })
    )
  );

  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { url: ISSUE_URL });

  const issue = sentIssue();
  assert.deepEqual(issue.labels, ["bug"]);
  assert.equal(issue.title, `Ping @${ZWSP}octocat about @${ZWSP}acme/team`);
  assert.ok(issue.body.includes(`@${ZWSP}user`));
  assert.ok(!issue.title.replaceAll(`@${ZWSP}`, "").includes("@"));

  // Trusted metadata fences first, separator, then untrusted details last.
  const separator = "\n---\n";
  assert.ok(issue.body.startsWith("**Contact:**\n"));
  assert.ok(
    issue.body.indexOf("**Contact:**") < issue.body.indexOf("**Reported from:**")
  );
  assert.ok(issue.body.indexOf("**Reported from:**") < issue.body.indexOf(separator));
  assert.ok(issue.body.indexOf(separator) < issue.body.indexOf(neutralizedDetails));
  assert.ok(issue.body.endsWith(neutralizedDetails));
  const prose = issue.body.slice(issue.body.indexOf(separator) + separator.length);
  assert.ok(!prose.replaceAll(`@${ZWSP}`, "").includes("@"));

  assert.deepEqual(fencedField(issue.body, "**Contact:**").value, contact);
  assert.deepEqual(fencedField(issue.body, "**Reported from:**").value, origin);
});

test("body is exactly the details when no metadata is supplied", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));

  const details = "Report body with an unclosed fence\n```\nstill prose";
  const res = await POST(request(validPayload({ details, contact: "", origin: "" })));
  assert.equal(res.status, 201);

  const body = sentIssue().body;
  assert.equal(body, details);
  assert.ok(!body.includes("---"));
  assert.ok(!body.includes("**Contact:**"));
  assert.ok(!body.includes("**Reported from:**"));
});

test("preserves literal email and URL text in contact and origin", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));

  const contactInput = "  alice+reports@example.com  ";
  const origin = "https://tools.hcnatividad.com/path?user=@octocat&x=1";
  const res = await POST(request(validPayload({ contact: contactInput, origin })));
  assert.equal(res.status, 201);

  const issue = sentIssue();
  const contactField = fencedField(issue.body, "**Contact:**");
  const originField = fencedField(issue.body, "**Reported from:**");
  assert.equal(contactField.value, "alice+reports@example.com");
  assert.equal(originField.value, origin);
  assert.ok(!contactField.value.includes(ZWSP));
  assert.ok(!originField.value.includes(ZWSP));
});

test("attempted backtick fences cannot break out of the metadata code block", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));

  const attempts = [
    "```\n@octocat\n```",
    "````\n@octocat\n````",
    "`````\n@octocat\n````` and `ticks`",
  ];
  for (const [index, value] of attempts.entries()) {
    const res = await POST(request(validPayload({ contact: value })));
    assert.equal(res.status, 201);
    const field = fencedField(sentIssue(index).body, "**Contact:**");
    assert.equal(field.value, value);
    assert.ok(field.fence.length >= 3);
    assert.ok(field.fence.length > longestBacktickRun(value));
    assert.ok(
      !field.value.split("\n").some((line) => line === field.fence),
      "bounded value must not contain its own closing fence"
    );
  }
  assert.equal(fetchMock.mock.calls.length, attempts.length);
});

test("bounds title and details after mention neutralization", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));

  // 151 @ characters become 302 characters once neutralized.
  const overTitle = await POST(request(validPayload({ title: "@".repeat(151) })));
  assert.equal(overTitle.status, 400);
  assert.deepEqual(await overTitle.json(), {
    error: "Title is required and must be 300 characters or fewer.",
  });

  // 2501 @ characters become 5002 characters once neutralized.
  const overDetails = await POST(
    request(validPayload({ details: "@".repeat(2501) }))
  );
  assert.equal(overDetails.status, 400);
  assert.deepEqual(await overDetails.json(), {
    error: "Details are required and must be 5000 characters or fewer.",
  });
  assert.equal(fetchMock.mock.calls.length, 0);

  // Exactly at the transformed bound is still accepted.
  const atBound = await POST(
    request(validPayload({ title: "@".repeat(150), details: "@".repeat(2500) }))
  );
  assert.equal(atBound.status, 201);
  const issue = sentIssue();
  assert.equal(issue.title.length, 300);
});

test("truncates contact and origin to their existing limits before fencing", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));
  const res = await POST(
    request(validPayload({ contact: "@".repeat(600), origin: "@".repeat(300) }))
  );
  assert.equal(res.status, 201);

  const issue = sentIssue();
  const contactField = fencedField(issue.body, "**Contact:**");
  const originField = fencedField(issue.body, "**Reported from:**");
  assert.equal(contactField.value, "@".repeat(500));
  assert.equal(originField.value, "@".repeat(200));
  assert.ok(!contactField.value.includes(ZWSP));
  assert.ok(!originField.value.includes(ZWSP));
  assert.ok(contactField.fence.length > longestBacktickRun(contactField.value));
  assert.ok(originField.fence.length > longestBacktickRun(originField.value));
});

test("rejects missing and overlong fields with the existing client-facing messages", async () => {
  const cases = [
    ["Title is required and must be 300 characters or fewer.", { title: "   " }],
    [
      "Details are required and must be 5000 characters or fewer.",
      { details: "" },
    ],
    ["Title is required and must be 300 characters or fewer.", { title: "a".repeat(301) }],
    [
      "Details are required and must be 5000 characters or fewer.",
      { details: "a".repeat(5001) },
    ],
  ];
  for (const [error, overrides] of cases) {
    const res = await POST(request(validPayload(overrides)));
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error });
  }
  assert.equal(fetchMock.mock.calls.length, 0);
});

test("honeypot submissions are acknowledged silently without publishing", async () => {
  const res = await POST(request(validPayload({ honeypot: "filled by bot" })));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });

  // Honeypot wins even when the remaining fields fail validation.
  const res2 = await POST(request({ honeypot: "x" }));
  assert.equal(res2.status, 200);
  assert.deepEqual(await res2.json(), { ok: true });
  assert.equal(fetchMock.mock.calls.length, 0);
});

test("invalid JSON and a missing token return their existing errors without publishing", async () => {
  const invalid = await POST(request("{not json"));
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: "Invalid JSON body." });

  delete process.env.GITHUB_TOKEN;
  const unconfigured = await POST(request(validPayload()));
  assert.equal(unconfigured.status, 503);
  assert.deepEqual(await unconfigured.json(), {
    error: "Issue reporting is not configured on this deployment.",
  });
  assert.equal(fetchMock.mock.calls.length, 0);
});

test("upstream failures return a generic error without forwarding GitHub's message", async () => {
  fetchImpl = () =>
    Promise.resolve(
      githubResponse({ message: "Bad credentials ghp_SECRET" }, 401)
    );
  const res = await POST(request(validPayload()));
  assert.equal(res.status, 502);
  const data = await res.json();
  assert.deepEqual(data, { error: GENERIC_ERROR });
  assert.ok(!JSON.stringify(data).includes("Bad credentials"));
  assert.ok(!JSON.stringify(data).includes("ghp_SECRET"));

  // A non-JSON upstream error body is handled the same way.
  fetchImpl = () => Promise.resolve(new Response("upstream exploded", { status: 502 }));
  const res2 = await POST(request(validPayload()));
  assert.equal(res2.status, 502);
  assert.deepEqual(await res2.json(), { error: GENERIC_ERROR });
});

test("fetch failures return a generic 502 without leaking internals", async () => {
  fetchImpl = () =>
    Promise.reject(new Error("connect ECONNREFUSED 10.0.0.1:443 ghp_SECRET"));
  const res = await POST(request(validPayload()));
  assert.equal(res.status, 502);
  const data = await res.json();
  assert.deepEqual(data, { error: GENERIC_ERROR });
  assert.ok(!JSON.stringify(data).includes("ECONNREFUSED"));
  assert.ok(!JSON.stringify(data).includes("ghp_SECRET"));
});

test("unknown report types still publish without labels", async () => {
  fetchImpl = () => Promise.resolve(githubResponse({ html_url: ISSUE_URL }));
  const res = await POST(request(validPayload({ type: "unknown" })));
  assert.equal(res.status, 201);
  assert.deepEqual(sentIssue().labels, []);
});
