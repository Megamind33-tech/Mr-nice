"use client";
import { useActionState } from "react";
import { Flag } from "lucide-react";
import { reportTarget } from "@/app/actions/report";

export function ReportButton({ type, id, className = "" }: { type: "club" | "player" | "match"; id: string; className?: string }) {
  const [state, action, pending] = useActionState(reportTarget.bind(null, type, id), undefined);
  return (
    <details className={`group text-sm ${className}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 underline-offset-2 hover:underline"><Flag className="size-3.5" /> {type === "match" ? "Report this footage" : "Report"}</summary>
      <div className="mt-2 w-72 border border-white/15 bg-[#17101c] p-4 text-white">
        {state?.values?.sent ? <p role="status">Thank you. Our team will review this report.</p> : (
          <form action={action} className="grid gap-3">
            <select name="reason" required defaultValue="" className="h-10 border border-white/20 bg-[#0d0710] px-2"><option value="" disabled>Choose a reason</option><option value="wrong-age">Age or identity is wrong</option><option value="fake-results">Results or footage look fake</option><option value="abuse">Abusive or inappropriate</option><option value="scam">Scam or misleading</option><option value="privacy">Privacy or child safety</option><option value="other">Something else</option></select>
            <textarea name="details" rows={3} placeholder="Tell us what is wrong" className="border border-white/20 bg-[#0d0710] p-2" />
            <input name="email" type="email" placeholder="Your email (optional)" className="h-10 border border-white/20 bg-[#0d0710] px-2" />
            {state?.error && <p role="alert" className="text-[#ff2d78]">{state.error}</p>}
            <button disabled={pending} className="display h-10 bg-[#ff2d78] text-lg disabled:opacity-60">{pending ? "Sending..." : "Send report"}</button>
          </form>)}
      </div>
    </details>
  );
}
