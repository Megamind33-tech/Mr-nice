import Link from "next/link";
import { Bell, BellRing, ThumbsUp } from "lucide-react";
import { deleteComment, toggleLike, toggleSubscribe } from "@/app/actions/video";
import { Avatar, ago } from "@/components/video-bits";
import { ReportButton } from "@/components/report-button";
import type { LibComment } from "@/lib/library";

export function LikeButton({ videoId, count, liked, signedIn }: { videoId: string; count: number; liked: boolean; signedIn: boolean }) {
  const cls = `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${liked ? "bg-black text-white" : "bg-[#f4f5ef] hover:bg-black/10"}`;
  const inner = <><ThumbsUp className={`size-4 ${liked ? "fill-current" : ""}`} /> {count}<span className="sr-only"> likes</span></>;
  if (!signedIn) return <Link href="/login" className={cls} aria-label="Sign in to like this video">{inner}</Link>;
  return <form action={toggleLike.bind(null, videoId)}><button className={cls} aria-pressed={liked} aria-label={liked ? "Unlike" : "Like"}>{inner}</button></form>;
}

export function SubscribeButton({ clubId, videoId, count, subscribed, signedIn, own }: { clubId: string; videoId?: string; count: number; subscribed: boolean; signedIn: boolean; own: boolean }) {
  const label = <>{subscribed ? <BellRing className="size-4" /> : <Bell className="size-4" />} {subscribed ? "Subscribed" : "Subscribe"}<span className="ml-1 text-xs opacity-60">{count}</span></>;
  const cls = `inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold ${subscribed ? "bg-[#f4f5ef] hover:bg-black/10" : "bg-black text-white hover:bg-[#c9f53b] hover:text-black"}`;
  if (own) return <span className="rounded-full bg-[#f4f5ef] px-5 py-2 text-sm text-black/60">{count} subscriber{count === 1 ? "" : "s"}</span>;
  if (!signedIn) return <Link href="/login" className={cls}>{label}</Link>;
  return <form action={toggleSubscribe.bind(null, clubId, videoId)}><button className={cls} aria-pressed={subscribed}>{label}</button></form>;
}

export function Comments({ comments, viewerId, videoOwnerId }: { comments: LibComment[]; viewerId?: string; videoOwnerId?: string }) {
  if (comments.length === 0) return <p className="text-sm text-black/55">No comments yet. Be the first.</p>;
  return (
    <ul className="grid gap-5">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3">
          <Link href={`/channel/${c.clubSlug}`}><Avatar name={c.clubName} logo={c.clubLogo} accent={c.clubAccent} size={36} /></Link>
          <div className="min-w-0 flex-1 text-sm">
            <p><Link href={`/channel/${c.clubSlug}`} className="font-semibold hover:underline">{c.clubName}</Link> <span className="text-black/50">{ago(c.createdAt)}</span></p>
            <p className="mt-0.5 whitespace-pre-line break-words">{c.body}</p>
            <div className="mt-1 flex items-center gap-4 text-xs text-black/50">
              {(viewerId === c.userId || videoOwnerId === viewerId && viewerId) && <form action={deleteComment.bind(null, c.id)}><button className="underline hover:text-red-600">Delete</button></form>}
              <ReportButton type="comment" id={c.id} className="text-xs" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
