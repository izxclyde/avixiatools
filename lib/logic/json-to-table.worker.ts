import { createJsonTablePage, parseJsonTable, type ParsedJsonTable } from "./json-to-table";

let table: ParsedJsonTable | null = null;

self.onmessage = (event: MessageEvent) => {
  const { id, type, input, rowStart, columnStart } = event.data;
  try {
    if (type === "parse") {
      table = parseJsonTable(input);
      self.postMessage({ id, type, columns: table.columns, rowCount: table.records.length });
    } else if (type === "page" && table) {
      self.postMessage({
        id,
        type,
        page: createJsonTablePage(table, rowStart, columnStart),
      });
    }
  } catch (error) {
    self.postMessage({ id, type: "error", message: error instanceof SyntaxError ? "Enter valid JSON." : (error as Error).message });
  }
};
