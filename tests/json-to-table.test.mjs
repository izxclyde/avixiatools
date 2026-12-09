import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COLUMNS_PER_PAGE,
  MAX_DISPLAY_CHARS,
  MAX_INPUT_BYTES,
  ROWS_PER_PAGE,
  clipDisplayText,
  createJsonTablePage,
  inputByteLength,
  pageCount,
  parseJsonTable,
} from "../lib/logic/json-to-table.ts";

test("JSON table unions columns and preserves falsy, null, and missing values", () => {
  const parsed = parseJsonTable('[{"a":0,"b":false},{"b":null,"c":{"x":1}}]');
  assert.deepEqual(parsed.columns, ["a", "b", "c"]);
  assert.deepEqual(createJsonTablePage(parsed, 0, 0).rows, [
    ["0", "false", "—"],
    ["—", "null", '{"x":1}'],
  ]);
});

test("JSON table rejects invalid, unsupported, empty, and columnless input", () => {
  for (const input of ["{", "{}", "[]", "[1]", "[{},{}]"])
    assert.throws(() => parseJsonTable(input));
});

test("large tables return bounded row and column pages without dropping navigation ranges", () => {
  const records = Array.from({ length: 137 }, (_, row) =>
    Object.fromEntries(Array.from({ length: 47 }, (_, column) => [`c${column}`, `${row}:${column}`])),
  );
  const parsed = parseJsonTable(JSON.stringify(records));
  assert.equal(parsed.records.length, 137);
  assert.equal(parsed.columns.length, 47);
  assert.equal(createJsonTablePage(parsed, 0, 0).rows.length, ROWS_PER_PAGE);
  assert.equal(createJsonTablePage(parsed, 50, 0).rows[0][0], "50:0");
  assert.equal(createJsonTablePage(parsed, 100, 0).rows.length, 37);
  assert.equal(createJsonTablePage(parsed, 0, 20).columns[0], "c20");
  assert.equal(createJsonTablePage(parsed, 0, 40).columns.length, 7);
  assert.equal(createJsonTablePage(parsed, 0, 40).rows[0][6], "0:46");
  assert.equal(pageCount(parsed.records.length, ROWS_PER_PAGE), 3);
  assert.equal(pageCount(parsed.columns.length, COLUMNS_PER_PAGE), 3);
});

test("display text is clipped while source data and input limit remain explicit", () => {
  const long = "x".repeat(MAX_DISPLAY_CHARS + 10);
  const parsed = parseJsonTable(JSON.stringify([{ [long]: long }]));
  const page = createJsonTablePage(parsed, 0, 0);
  assert.equal(page.columns[0], `${"x".repeat(MAX_DISPLAY_CHARS)}…`);
  assert.equal(page.rows[0][0], `${"x".repeat(MAX_DISPLAY_CHARS)}…`);
  assert.equal(MAX_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(inputByteLength("é"), 2);
  assert.equal(inputByteLength("a".repeat(MAX_INPUT_BYTES + 1)), MAX_INPUT_BYTES + 1);
  assert.equal(clipDisplayText(long), `${"x".repeat(MAX_DISPLAY_CHARS)}…`);
});

test("prototype-like keys and markup remain ordinary text", () => {
  const parsed = parseJsonTable('[{"__proto__":"<img src=x>"}]');
  const page = createJsonTablePage(parsed, 0, 0);
  assert.equal(page.columns[0], "__proto__");
  assert.equal(page.rows[0][0], "<img src=x>");
});
