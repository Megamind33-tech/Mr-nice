import { postApplicationMessage } from "@/app/actions/recruitment";
import { STATUS_LABEL, type AppStatus } from "@/lib/recruitment";

type Msg = { id: string; side: string; body: string; statusChange: string | null; createdAt: Date };
/** The conversation and every status change on one application, with a reply box. */
export function ApplicationThread({ appId, side, msgs, closed }: { appId: string; side: "player" | "team"; msgs: Msg[]; closed: boolean }) {
  return (
    <div className="grid min-w-0 gap-3">
      <ol className="grid gap-2">
        {msgs.map((m) => m.statusChange ? (
          <li key={m.id} className="text-center text-xs text-black/60">{m.side === "team" ? "Team" : "Player"}: {STATUS_LABEL[m.statusChange as AppStatus] ?? m.statusChange} · {m.createdAt.toISOString().slice(0, 10)}</li>
        ) : (
          <li key={m.id} className={`max-w-[85%] break-words rounded-lg px-3 py-2 text-sm ${m.side === side ? "ml-auto bg-[#c9f53b]/40" : "bg-black/5"}`}>{m.body}<span className="mt-1 block text-[11px] text-black/50">{m.side === "team" ? "Team" : "Player"} · {m.createdAt.toISOString().slice(0, 10)}</span></li>
        ))}
        {!msgs.length && <li className="text-sm text-black/60">No messages yet.</li>}
      </ol>
      {!closed && (
        <form action={postApplicationMessage.bind(null, appId, side)} className="grid gap-2">
          <label className="grid gap-1 text-sm">Message<textarea name="body" rows={3} maxLength={1500} required className="w-full min-w-0 rounded-md border border-black/15 p-3 text-sm" /></label>
          <button className="h-11 rounded-md bg-[#14160f] px-4 text-sm font-semibold text-white" type="submit">Send message</button>
        </form>
      )}
    </div>
  );
}
