"use client";

import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  COLUMNS_PER_PAGE,
  MAX_INPUT_BYTES,
  ROWS_PER_PAGE,
  inputByteLength,
  pageCount,
  type JsonTable,
  type JsonTablePage,
} from "@/lib/logic/json-to-table";

const example = '[{"name":"Ada","active":true,"score":0},{"name":"Lin","active":false,"extra":null}]';
type WorkerReply = {
  id: number;
  type: "parse" | "page" | "error";
  columns?: string[];
  rowCount?: number;
  page?: JsonTablePage;
  message?: string;
};

export default function JsonToTable() {
  const [input, setInput] = useState(example);
  const [table, setTable] = useState<JsonTable | null>(null);
  const [page, setPage] = useState<JsonTablePage | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [rowPage, setRowPage] = useState(0);
  const [columnPage, setColumnPage] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);

  useEffect(() => () => workerRef.current?.terminate(), []);

  function stopWorker() {
    requestRef.current++;
    workerRef.current?.terminate();
    workerRef.current = null;
    setBusy(false);
  }

  function requestPage(worker: Worker, rows: number, columns: number) {
    setBusy(true);
    worker.postMessage({
      id: ++requestRef.current,
      type: "page",
      rowStart: rows * ROWS_PER_PAGE,
      columnStart: columns * COLUMNS_PER_PAGE,
    });
  }

  function convert() {
    stopWorker();
    setTable(null);
    setPage(null);
    setError("");
    setRowPage(0);
    setColumnPage(0);
    const bytes = inputByteLength(input);
    if (!input.trim()) {
      setError("Paste a JSON array of objects to convert.");
      return;
    }
    if (bytes > MAX_INPUT_BYTES) {
      setError("Input is over the 5 MiB limit. Shorten the JSON and try again; the source is unchanged.");
      return;
    }
    if (typeof Worker === "undefined") {
      setError("Background conversion is not available in this browser. Your source is unchanged.");
      return;
    }

    try {
      const worker = new Worker(new URL("../../lib/logic/json-to-table.worker.ts", import.meta.url), { type: "module" });
      workerRef.current = worker;
      const id = ++requestRef.current;
      setBusy(true);
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        const reply = event.data;
        if (reply.id !== requestRef.current || workerRef.current !== worker) return;
        if (reply.type === "error") {
          setBusy(false);
          setError(reply.message ?? "Could not convert this JSON.");
          worker.terminate();
          workerRef.current = null;
        } else if (reply.type === "parse") {
          const next = { columns: reply.columns ?? [], rowCount: reply.rowCount ?? 0 };
          setTable(next);
          requestPage(worker, 0, 0);
        } else if (reply.page) {
          setPage(reply.page);
          setBusy(false);
        }
      };
      worker.onerror = () => {
        if (workerRef.current !== worker) return;
        worker.terminate();
        workerRef.current = null;
        setBusy(false);
        setTable(null);
        setPage(null);
        setError("Background conversion failed. Your source is unchanged; please try again.");
      };
      worker.postMessage({ id, type: "parse", input });
    } catch {
      setBusy(false);
      setError("Could not start background conversion in this browser. Your source is unchanged.");
    }
  }

  function edit(value: string) {
    stopWorker();
    setInput(value);
    setTable(null);
    setPage(null);
    setError("");
  }

  const rowPages = table ? pageCount(table.rowCount, ROWS_PER_PAGE) : 1;
  const columnPages = table ? pageCount(table.columns.length, COLUMNS_PER_PAGE) : 1;

  return (
    <div className="grid gap-6">
      <div className="grid gap-1.5">
        <Label htmlFor="json-table-input">JSON array</Label>
        <Textarea
          id="json-table-input"
          value={input}
          onChange={(event) => edit(event.target.value)}
          placeholder='[{"name":"Ada","active":true}]'
          className="min-h-[220px] font-mono text-sm"
          aria-describedby={error ? "json-table-error" : "json-table-help"}
        />
        <p id="json-table-help" className="text-sm text-muted-foreground">
          Paste an array of objects (up to 5 MiB / 5,242,880 UTF-8 bytes). Conversion runs in the background; nested values stay in one cell.
        </p>
        <button type="button" onClick={convert} disabled={busy} className="w-fit rounded-md bg-primary px-4 py-2 text-primary-foreground disabled:opacity-50">
          {busy ? "Converting…" : "Convert"}
        </button>
        {error && <p id="json-table-error" role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      {table && page && (
        <>
          <p className="text-sm text-muted-foreground">
            Showing at most 500 characters per cell or column name; ellipses mark shortened display text. The original JSON is unchanged.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button type="button" disabled={rowPage === 0 || busy} onClick={() => { const next = rowPage - 1; setRowPage(next); requestPage(workerRef.current!, next, columnPage); }} className="rounded border px-3 py-1 disabled:opacity-50">Previous rows</button>
            <span>Rows {rowPage + 1} / {rowPages}</span>
            <button type="button" disabled={rowPage + 1 >= rowPages || busy} onClick={() => { const next = rowPage + 1; setRowPage(next); requestPage(workerRef.current!, next, columnPage); }} className="rounded border px-3 py-1 disabled:opacity-50">Next rows</button>
            <button type="button" disabled={columnPage === 0 || busy} onClick={() => { const next = columnPage - 1; setColumnPage(next); requestPage(workerRef.current!, rowPage, next); }} className="rounded border px-3 py-1 disabled:opacity-50">Previous columns</button>
            <span>Columns {columnPage + 1} / {columnPages}</span>
            <button type="button" disabled={columnPage + 1 >= columnPages || busy} onClick={() => { const next = columnPage + 1; setColumnPage(next); requestPage(workerRef.current!, rowPage, next); }} className="rounded border px-3 py-1 disabled:opacity-50">Next columns</button>
          </div>
          <div role="region" aria-label="JSON table preview" tabIndex={0} className="max-h-[420px] overflow-auto rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr>{page.columns.map((column, index) => <th key={index} scope="col" className="border-b px-4 py-3 font-semibold">{column}</th>)}</tr>
              </thead>
              <tbody>
                {page.rows.map((row, index) => (
                  <tr key={rowPage * ROWS_PER_PAGE + index} className="border-b last:border-0">
                    {row.map((cell, column) => <td key={column} className="max-w-[320px] break-words px-4 py-3">{cell}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
