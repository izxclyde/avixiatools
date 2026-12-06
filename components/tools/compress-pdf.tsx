"use client";

import { useRef, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dropzone } from "@/components/tools/dropzone";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePdfFile } from "@/hooks/use-pdf-file";
import { downloadBlob } from "@/lib/download";
import { canvasToBlob, createPdfDoc, pdfBlob, renderPageToCanvas } from "@/lib/pdf";
import { ShareButton } from "@/components/tools/share-button";
import { formatBytes, isSmallerPdf, outputName } from "@/lib/logic/pdf";

// ponytail: whole-page JPEG re-encode — text becomes an image (same tradeoff
// as most in-browser compressors). Real content-stream optimisation would need
// a much heavier pipeline.
const PRESETS = {
  low: { scale: 1.0, quality: 0.45 },
  medium: { scale: 1.5, quality: 0.65 },
  high: { scale: 2.0, quality: 0.8 },
} as const;

type Quality = keyof typeof PRESETS;

export default function CompressPdf() {
  const { state, error: openError, opening, open, clear } = usePdfFile();
  const [quality, setQuality] = useState<Quality>("medium");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ before: number; after: number } | null>(null);
  const [compressed, setCompressed] = useState<{ blob: Blob; name: string } | null>(null);

  const cancelRef = useRef(false);

  // Drop stale output and local error when a different document is opened or cleared (render-time reset).
  const [prevFile, setPrevFile] = useState<File | null>(null);
  const curFile = state?.file ?? null;
  if (curFile !== prevFile) {
    setPrevFile(curFile);
    setResult(null);
    setCompressed(null);
    setError(null);
  }

  const handleOpen = (files: FileList | File[]) => {
    setError(null);
    return open(files);
  };

  const compress = async () => {
    if (!state || busy) return;
    setBusy(true);
    cancelRef.current = false;
    setError(null);
    setResult(null);
    setProgress({ done: 0, total: state.pageCount });
    try {
      const preset = PRESETS[quality];
      const out = await createPdfDoc();

      for (let i = 1; i <= state.pageCount; i++) {
        if (cancelRef.current) {
          setError("Cancelled — no file was downloaded.");
          return;
        }
        const pageProxy = await state.pdf.getPage(i);
        const base = pageProxy.getViewport({ scale: 1 });
        // Cap render width so huge pages don't blow past canvas limits
        const targetWidth = Math.min(base.width * preset.scale, 3000);
        const canvas = await renderPageToCanvas(pageProxy, targetWidth);
        const blob = await canvasToBlob(canvas, "image/jpeg", preset.quality);
        const image = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        const page = out.addPage([base.width, base.height]);
        page.drawImage(image, {
          x: 0,
          y: 0,
          width: base.width,
          height: base.height,
        });
        setProgress({ done: i, total: state.pageCount });
      }

      const bytes = await out.save();
      setResult({ before: state.file.size, after: bytes.length });
      const smaller = isSmallerPdf(state.file.size, bytes.length);
      if (!smaller) {
        setCompressed(null);
        return;
      }
      const blob = pdfBlob(bytes);
      const name = outputName(state.file.name, "-compressed");
      setCompressed({ blob, name });
      downloadBlob(blob, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Compression failed.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const smaller = result ? isSmallerPdf(result.before, result.after) : false;
  const saved = smaller && result ? Math.round((1 - result.after / result.before) * 100) : 0;

  const activeError = openError ?? error;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card">
        {state ? (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b p-4">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {state.file.name}
                <span className="text-muted-foreground">
                  {" "}
                  ({state.pageCount} pages, {formatBytes(state.file.size)})
                </span>
              </span>
              <Button variant="ghost" size="sm" onClick={clear}>
                Clear
              </Button>
            </div>

            <div className="p-4">
              <div className="max-w-sm space-y-2">
                <Label id="compress-quality-label" htmlFor="compress-quality">
                  Quality
                </Label>
                <Select value={quality} onValueChange={(v) => setQuality(v as Quality)}>
                  <SelectTrigger
                    id="compress-quality"
                    aria-labelledby="compress-quality-label"
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low — smallest file</SelectItem>
                    <SelectItem value="medium">Medium — balanced</SelectItem>
                    <SelectItem value="high">High — best look</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Pages are re-encoded as images, so text stays readable but is no
                  longer selectable, and transparency flattens to black.
                </p>
              </div>
            </div>

            {progress && (
              <div className="border-t">
                <div className="flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Compressing page {progress.done} of {progress.total}…
                </div>
                <div
                  role="progressbar"
                  aria-label="Compression progress"
                  aria-valuemin={0}
                  aria-valuemax={progress.total}
                  aria-valuenow={progress.done}
                  aria-valuetext={`Compressing page ${progress.done} of ${progress.total}`}
                  className="h-2 w-full overflow-hidden bg-muted"
                >
                  <div
                    className="h-full bg-primary transition-all duration-200"
                    style={{ width: `${(progress.done / progress.total) * 100}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 border-t p-4">
              <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
                {busy && !result && (
                  <span className="sr-only">Compressing {state.file.name}…</span>
                )}
                {result && (
                  <>
                    <span className="sr-only">Compression result: </span>
                    {smaller ? (
                      <>
                        {formatBytes(result.before)} → {formatBytes(result.after)}
                        {saved > 0 && (
                          <span className="ml-2 font-medium text-green-600 dark:text-green-400">
                            −{saved}%
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {formatBytes(result.before)} → {formatBytes(result.after)} attempt —
                        no smaller file produced; original unchanged
                        {quality !== "low" && " — try Low — smallest file and run again"}
                      </>
                    )}
                  </>
                )}
              </p>
              <div className="flex items-center gap-2">
                {busy && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      cancelRef.current = true;
                    }}
                  >
                    Cancel
                  </Button>
                )}
                <ShareButton
                  blob={compressed?.blob}
                  filename={compressed?.name ?? "compressed.pdf"}
                  className="font-semibold"
                />
                <Button onClick={compress} disabled={busy} className="font-semibold">
                  {busy ? (
                    <>
                      <Loader2 className="mr-2 size-4 animate-spin" />
                      Working…
                    </>
                  ) : (
                    "Compress & download"
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <Dropzone
            accept="application/pdf,.pdf"
            onFiles={handleOpen}
            title={opening ? "Opening…" : "Drop a PDF here"}
            subtitle={opening ? undefined : "or click to select a file"}
            disabled={opening}
          />
        )}
      </div>

      <div
        role="status"
        aria-live="polite"
        className={
          activeError
            ? "flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4"
            : "sr-only"
        }
      >
        {activeError && (
          <>
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
            <p className="text-sm text-destructive">{activeError}</p>
          </>
        )}
      </div>
    </div>
  );
}
