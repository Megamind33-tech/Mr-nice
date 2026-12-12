import Link from "next/link";
import { Bell, BellRing, ThumbsUp } from "lucide-react";
import { deleteComment, toggleCommentLike, toggleLike, toggleSubscribe } from "@/app/actions/video";
import { CommentForm } from "@/components/watch-bits";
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

function CommentLike({ id, likes, liked, signedIn }: { id: string; likes: number; liked: boolean; signedIn: boolean }) {
  const inner = <><ThumbsUp className={`size-3.5 ${liked ? "fill-current" : ""}`} /> <span aria-label={`${likes} likes`}>{likes || ""}</span></>;
  const cls = `inline-flex items-center gap-1 rounded-full px-2 py-1 ${liked ? "bg-black text-white" : "hover:bg-black/10"}`;
  if (!signedIn) return <Link href="/login" className={cls} aria-label="Sign in to like this comment">{inner}</Link>;
  return <form action={toggleCommentLike.bind(null, id)}><button className={cls} aria-pressed={liked} aria-label={liked ? "Unlike comment" : "Like comment"}>{inner}</button></form>;
}

function Item({ c, videoId, viewerId, videoOwnerId, reply }: { c: LibComment; videoId: string; viewerId?: string; videoOwnerId?: string; reply?: boolean }) {
  const canDelete = !!viewerId && (viewerId === c.userId || videoOwnerId === viewerId);
  return (
    <li className="flex gap-3" id={`c-${c.id}`}>
      <Link href={`/channel/${c.clubSlug}`}><Avatar name={c.clubName} logo={c.clubLogo} accent={c.clubAccent} size={reply ? 28 : 36} /></Link>
      <div className="min-w-0 flex-1 text-sm">
        <p><Link href={`/channel/${c.clubSlug}`} className="font-semibold hover:underline">{c.clubName}</Link> <span className="text-black/50">{ago(c.createdAt)}</span></p>
        <p className="mt-0.5 whitespace-pre-line break-words">{c.body}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-black/55">
          <CommentLike id={c.id} likes={c.likes} liked={c.liked} signedIn={!!viewerId} />
          {viewerId && <details className="group"><summary className="cursor-pointer list-none font-semibold hover:text-black">Reply</summary><div className="w-[min(32rem,80vw)]"><CommentForm videoId={videoId} parent={c.id} compact /></div></details>}
          {canDelete && <form action={deleteComment.bind(null, c.id)}><button className="underline hover:text-red-600">Delete</button></form>}
          <ReportButton type="comment" id={c.id} className="text-xs" />
        </div>
        {c.replies.length > 0 && (
          <details className="mt-2" open={c.replies.length <= 3}>
            <summary className="cursor-pointer text-xs font-semibold text-blue-700">{c.replies.length} {c.replies.length === 1 ? "reply" : "replies"}</summary>
            <ul className="mt-3 grid gap-4">{c.replies.map((r) => <Item key={r.id} c={r} videoId={videoId} viewerId={viewerId} videoOwnerId={videoOwnerId} reply />)}</ul>
          </details>
        )}
      </div>
    </li>
  );
}

export function Comments({ comments, videoId, viewerId, videoOwnerId }: { comments: LibComment[]; videoId: string; viewerId?: string; videoOwnerId?: string }) {
  if (comments.length === 0) return <p className="text-sm text-black/55">No comments yet. Be the first.</p>;
  return <ul className="grid gap-6">{comments.map((c) => <Item key={c.id} c={c} videoId={videoId} viewerId={viewerId} videoOwnerId={videoOwnerId} />)}</ul>;
}

