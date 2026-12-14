"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishTicketEvent, unpublishTicketEvent } from "@/app/actions/ticket-studio";

/** Put an event's ticket on sale or take it off, from the ticket overview page. */
export function PublishControls({ id, published }: { id: string; published: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = () => start(async () => {
    setError("");
    const r = await (published ? unpublishTicketEvent(id) : publishTicketEvent(id));
    if ("error" in r && r.error) setError(r.error); else router.refresh();
  });
  return (
    <div className="grid gap-2">
      <button type="button" onClick={run} disabled={pending}
        className={`inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-semibold disabled:opacity-60 ${published ? "border border-black/15 bg-white text-black hover:border-black" : "bg-black text-white hover:bg-black/85"}`}>
        {pending ? (published ? "Taking off sale…" : "Publishing…") : published ? "Take off sale" : "Publish ticket"}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
