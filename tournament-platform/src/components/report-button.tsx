"use client";
import { useActionState } from "react";
import { Flag } from "lucide-react";
import { reportTarget } from "@/app/actions/report";

export function ReportButton({ type, id, className = "" }: { type: "club" | "player" | "match" | "comment" | "listing" | "lounge" | "opportunity"; id: string; className?: string }) {
  const [state, action, pending] = useActionState(reportTarget.bind(null, type, id), undefined);
  return (
    <details className={`group text-sm ${className}`}>
      <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1.5 underline-offset-2 hover:underline"><Flag className="size-3.5" /> {type === "comment" ? "Report" : type === "match" ? "Report this footage" : "Report"}</summary>
      <div className="mt-2 w-72 border border-black/15 bg-[#f4f5ef] p-4 text-black">
        {state?.values?.sent ? <p role="status">Thank you. Our team will review this report.</p> : (
          <form action={action} className="grid gap-3">
            <select name="reason" required defaultValue="" className="h-10 border border-black/20 bg-white px-2"><option value="" disabled>Choose a reason</option><option value="wrong-age">Age or identity is wrong</option><option value="fake-results">Results or footage look fake</option><option value="abuse">Abusive or inappropriate</option><option value="scam">Scam or misleading</option><option value="privacy">Privacy or child safety</option><option value="other">Something else</option></select>
            <textarea name="details" rows={3} placeholder="Tell us what is wrong" className="border border-black/20 bg-white p-2" />
            <input name="email" type="email" placeholder="Your email (optional)" className="h-10 border border-black/20 bg-white px-2" />
            {state?.error && <p role="alert" className="text-red-600">{state.error}</p>}
            <button disabled={pending} className="mk-h h-10 bg-black text-white text-lg disabled:opacity-60">{pending ? "Sending..." : "Send report"}</button>
          </form>)}
      </div>
    </details>
  );
}
