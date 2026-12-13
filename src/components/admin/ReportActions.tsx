"use client";
import { useId, useState } from "react";
import { ApiButton } from "@/components/ui/ApiButton";

export function ReportActions({ id }: { id: string }) {
  const uid = useId();
  const [notes, setNotes] = useState("");
  const extra = () => (notes.trim() ? { notes } : {});
  return (
    <div className="mt-2 space-y-2">
      <label htmlFor={uid} className="block text-sm">
        Resolution notes
      </label>
      <input
        id={uid}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="w-full rounded border border-white/20 bg-[var(--bg)] px-2 py-1 text-sm"
      />
      <div className="flex flex-wrap gap-3">
        <ApiButton
          url={`/api/reports/${id}`}
          label="Confirm and hide resource"
          body={{ status: "reviewed", flag_resource: true }}
          getBody={extra}
        />
        <ApiButton
          url={`/api/reports/${id}`}
          label="Reviewed, keep"
          body={{ status: "reviewed" }}
          getBody={extra}
        />
        <ApiButton
          url={`/api/reports/${id}`}
          label="Dismiss"
          body={{ status: "dismissed" }}
          getBody={extra}
        />
      </div>
    </div>
  );
}
