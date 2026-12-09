export const MAX_INPUT_BYTES = 5 * 1024 * 1024;
export const ROWS_PER_PAGE = 50;
export const COLUMNS_PER_PAGE = 20;
export const MAX_DISPLAY_CHARS = 500;

export type JsonTable = { columns: string[]; rowCount: number };
export type JsonTablePage = { columns: string[]; rows: string[][] };
export type ParsedJsonTable = { columns: string[]; records: Record<string, unknown>[] };

export function parseJsonTable(input: string): ParsedJsonTable {
  const value: unknown = JSON.parse(input);
  if (!Array.isArray(value) || value.length === 0)
    throw new Error("Enter a non-empty JSON array of objects.");
  if (value.some((row) => row === null || typeof row !== "object" || Array.isArray(row)))
    throw new Error("Every array item must be an object.");
  const records = value as Record<string, unknown>[];
  const columns = [...new Set(records.flatMap(Object.keys))];
  if (!columns.length) throw new Error("No columns found in these objects.");
  return { columns, records };
}

export function createJsonTablePage(
  table: ParsedJsonTable,
  rowStart: number,
  columnStart: number,
): JsonTablePage {
  const columns = table.columns.slice(columnStart, columnStart + COLUMNS_PER_PAGE);
  const rows = table.records.slice(rowStart, rowStart + ROWS_PER_PAGE).map((record) =>
    columns.map((column) => {
      if (!Object.hasOwn(record, column)) return "—";
      const value = record[column];
      const text = value === null ? "null" : typeof value === "object" ? JSON.stringify(value) : String(value);
      return text.length > MAX_DISPLAY_CHARS ? `${text.slice(0, MAX_DISPLAY_CHARS)}…` : text;
    }),
  );
  return { columns: columns.map((column) => clipDisplayText(column)), rows };
}

export function clipDisplayText(text: string): string {
  return text.length > MAX_DISPLAY_CHARS ? `${text.slice(0, MAX_DISPLAY_CHARS)}…` : text;
}

export function pageCount(count: number, pageSize: number): number {
  return Math.max(1, Math.ceil(count / pageSize));
}

export function inputByteLength(input: string): number {
  return new TextEncoder().encode(input).byteLength;
}
