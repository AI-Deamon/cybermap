"use client";
import { useId, useRef, useState } from "react";
import { REPORT_REASONS } from "@/types/database";

const LABEL: Record<(typeof REPORT_REASONS)[number], string> = {
  broken: "Link is broken",
  paywalled: "Now requires payment",
  misleading: "Misleading or outdated",
  unsafe: "Unsafe or malicious",
  other: "Something else",
};

/** Report a problem with a resource; no sign-in needed (FR-011). */
export function ReportDialog({ resourceId, title }: { resourceId: string; title: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"form" | "sending" | "done" | "error" | "limited">("form");
  const [reason, setReason] = useState<string>("broken");
  const [details, setDetails] = useState("");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const res = await fetch(`/api/resources/${resourceId}/reports`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason, details: details || undefined }),
    }).catch(() => null);
    setState(res?.ok ? "done" : res?.status === 429 ? "limited" : "error");
  };

  return (
    <>
      <button
        type="button"
        className="underline"
        onClick={() => {
          setState("form");
          dialog.current?.showModal();
        }}
      >
        Report a problem
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-t`}
        className="m-auto w-[26rem] max-w-[calc(100vw-2rem)] rounded-lg bg-[var(--panel)] p-5 text-[var(--text)] backdrop:bg-black/60"
      >
        <h2 id={`${id}-t`} className="text-lg font-semibold">
          Report a problem
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{title}</p>
        {state === "done" ? (
          <p role="status" className="mt-4">
            Thanks. A reviewer will look at it.
          </p>
        ) : (
          <form onSubmit={send} className="mt-4 space-y-3">
            <fieldset>
              <legend className="text-sm font-semibold">What&apos;s wrong?</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="mt-1 flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                  />
                  {LABEL[r]}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm">
              Details (optional)
              <textarea
                maxLength={1000}
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="mt-1 w-full rounded border border-white/20 bg-[var(--bg)] p-2"
              />
            </label>
            {state === "limited" && (
              <p role="alert" className="text-sm text-[var(--warn)]">
                Too many reports from you this hour. Please try later.
              </p>
            )}
            {state === "error" && (
              <p role="alert" className="text-sm text-[var(--warn)]">
                Couldn&apos;t send the report. Please try again.
              </p>
            )}
            <button
              type="submit"
              disabled={state === "sending"}
              className="rounded bg-[var(--accent)] px-3 py-1 font-semibold text-black"
            >
              Send report
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="mt-4 text-sm underline"
        >
          Close
        </button>
      </dialog>
    </>
  );
}
