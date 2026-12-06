"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Status =
  | { state: "idle" }
  | { state: "submitting" }
  | { state: "success"; url: string }
  | { state: "error"; message: string };

const ISSUES_URL = "https://github.com/izxclyde/avixiatools/issues";

export function ReportForm() {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<string | null>("bug");
  const [details, setDetails] = useState("");
  const [contact, setContact] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<Status>({ state: "idle" });

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status.state === "submitting") return;

    if (!title.trim()) {
      setStatus({ state: "error", message: "Please enter a title." });
      return;
    }
    if (!details.trim()) {
      setStatus({ state: "error", message: "Please enter details about the issue." });
      return;
    }

    setStatus({ state: "submitting" });
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          details,
          contact,
          honeypot,
          origin: window.location.href,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({
          state: "error",
          message:
            typeof data.error === "string"
              ? data.error
              : "Something went wrong. Please try again.",
        });
        return;
      }
      setStatus({
        state: "success",
        url: typeof data.url === "string" ? data.url : ISSUES_URL,
      });
      setTitle("");
      setDetails("");
      setContact("");
    } catch {
      setStatus({
        state: "error",
        message: "Could not reach the server. Please try again.",
      });
    }
  };

  const titleInvalid = status.state === "error" && !title.trim();
  const detailsInvalid = status.state === "error" && !details.trim();

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="report-title">Title</Label>
        <Input
          id="report-title"
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={titleInvalid || undefined}
          placeholder="What went wrong?"
        />
      </div>
      <div className="grid gap-1.5">
        <Label id="report-type-label" htmlFor="report-type">
          Type
        </Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger id="report-type" aria-labelledby="report-type-label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="bug">Bug report</SelectItem>
            <SelectItem value="feature">Feature request</SelectItem>
            <SelectItem value="question">Question</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-details">Details</Label>
        <Textarea
          id="report-details"
          required
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          aria-invalid={detailsInvalid || undefined}
          className="min-h-[180px]"
          placeholder="Steps to reproduce, what you expected, what happened…"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="report-contact">Contact (optional)</Label>
        <Input
          id="report-contact"
          value={contact}
          onChange={(event) => setContact(event.target.value)}
          placeholder="Email, Discord, GitHub username…"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Submitting publishes a public GitHub issue with your title, details,
        the page you&apos;re on, and anything you enter in Contact. Leave
        Contact blank if you&apos;d rather not share it.
      </p>
      <div className="sr-only" aria-hidden="true">
        <Label htmlFor="report-website">Website</Label>
        <Input
          id="report-website"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
          tabIndex={-1}
          autoComplete="off"
        />
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={status.state === "submitting"}>
          {status.state === "submitting" ? "Submitting…" : "Submit issue"}
        </Button>
      </div>
      <div role="status" aria-live="polite" className={status.state === "idle" ? "sr-only" : ""}>
        {status.state === "submitting" && (
          <p className="text-sm text-muted-foreground">Submitting issue…</p>
        )}
        {status.state === "success" && (
          <p className="text-sm text-muted-foreground">
            Issue created:{" "}
            <a
              href={status.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              {status.url}
            </a>
          </p>
        )}
        {status.state === "error" && (
          <p className="text-sm text-destructive">{status.message}</p>
        )}
      </div>
    </form>
  );
}