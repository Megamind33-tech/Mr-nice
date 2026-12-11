import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm, Area, ImagePicker } from "@/components/manager-bits";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getSquad } from "@/lib/data";
import { Select } from "@/components/org-forms";
import { getCampaigns, getOrders, getPosts, getProducts, getSponsors, getTicketEvents, money, parseSocial } from "@/lib/site-data";
import { addCampaign, addPost, addProduct, addSponsor, addTicketEvent, removeItem, saveBranding, setOrderStatus } from "@/app/actions/site";
import { cn } from "@/lib/utils";
import { removeDomain, setDomain, verifyDomain } from "@/app/actions/domain";
import { BRAND as B2 } from "@/lib/brand";
import { sendNewsletter } from "@/app/actions/newsletter";
import { emailConfigured } from "@/lib/email";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { BRAND } from "@/lib/brand";
import { getClubLiveList } from "@/lib/site-data";
import { addLiveEvent, bumpScore, createLive, removeLive, setLiveStatus, updateStreams } from "@/app/actions/live";

export const metadata: Metadata = { title: "Club website manager" };
type Props = { searchParams: Promise<{ tab?: string }> };
const TABS = [["branding", "Branding"], ["news", "News"], ["shop", "Shop"], ["tickets", "Tickets"], ["giving", "Donations"], ["domain", "Domain"], ["live", "Live"], ["newsletter", "Newsletter"], ["sponsors", "Sponsors"], ["orders", "Orders"]] as const;

export default function Page({ searchParams }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading...</p>}><Manager searchParams={searchParams} /></Suspense>
    </div>
  );
}

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="border border-black/10 bg-[#f4f5ef] p-6"><h2 className="mk-h text-3xl">{title}</h2><div className="mt-5">{children}</div></section>;
const Del = ({ kind, id }: { kind: Parameters<typeof removeItem>[0]; id: string }) => <form action={removeItem.bind(null, kind, id)}><button className="text-sm text-black/55 underline hover:text-red-600">Remove</button></form>;

async function Manager({ searchParams }: Pick<Props, "searchParams">) {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  const tab = (await searchParams).tab ?? "branding";
  const soc = parseSocial(club.social);
  const cur = club.currency;
  const subs = tab === "newsletter" ? await (await getDb()).select().from(schema.subscribers).where(eq(schema.subscribers.clubId, club.id)) : [];

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="mk-h text-lg text-black">Club website manager</p>
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="mk-h text-5xl">{club.name}</h1>
        <div className="flex gap-3"><Link href="/dashboard" className="mk-h border border-black/40 px-5 py-2.5 text-lg hover:border-black">Team HQ</Link><Link href={`/clubs/${club.slug}`} className="mk-h bg-[#c9f53b] px-5 py-2.5 text-lg text-black">View site</Link></div></div>
      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Sections">
        {TABS.map(([id, l]) => <Link key={id} href={`/dashboard/site?tab=${id}`} className={cn("border px-4 py-2 text-sm font-semibold", tab === id ? "border-black bg-[#c9f53b] text-black" : "border-black/25 text-black/75 hover:border-white")}>{l}</Link>)}
      </nav>
      <div className="mt-8">
        {tab === "branding" && <Panel title="Branding, contact and payments">
          <ActionForm action={saveBranding} submit="Save branding">
            <div className="grid gap-5 md:grid-cols-2"><ImagePicker name="logoKey" label="Club crest / logo (square works best)" current={club.logoKey} /><ImagePicker name="heroKey" label="Home page hero photo (wide)" current={club.heroKey} /></div>
            <Field label="Tagline" name="tagline" defaultValue={club.tagline ?? ""} placeholder="More than just a football club" />
            <div className="grid gap-4 md:grid-cols-2"><Field label="Public email" name="email" defaultValue={club.email ?? ""} /><Field label="Phone / WhatsApp" name="phone" defaultValue={club.phone ?? ""} /></div>
            <Field label="Address / home ground" name="address" defaultValue={club.address ?? ""} />
            <div className="grid gap-4 md:grid-cols-3">{(["facebook", "instagram", "x", "youtube", "tiktok", "whatsapp"] as const).map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1) + " link"} name={k} defaultValue={soc[k] ?? ""} placeholder="https://" />)}</div>
            <div className="grid gap-4 md:grid-cols-[160px_1fr]"><Field label="Currency" name="currency" defaultValue={cur} hint="3-letter code, e.g. USD, ZAR, GBP" /><Area name="payInstructions" label="How buyers pay you" rows={3} defaultValue={club.payInstructions ?? ""} hint="Shown after someone places an order. Example: Send to mobile money 09xx xxx xxx, use your order number as reference." /></div>
          </ActionForm></Panel>}

        {tab === "news" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Publish a story"><ActionForm action={addPost} submit="Publish">
          <Field label="Headline" name="title" required /><Field label="Tag" name="category" defaultValue="News" hint="News, Match report, Club, Interview..." /><ImagePicker name="imageKey" label="Cover photo" /><Area name="body" label="Story" rows={8} /></ActionForm></Panel>
          <Panel title="Published">{(await getPosts(club.id)).map((p) => <div key={p.id} className="flex items-center justify-between gap-3 border-b border-black/10 py-3"><span>{p.title}</span><Del kind="posts" id={p.id} /></div>)}</Panel></div>}

        {tab === "shop" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Add a product"><ActionForm action={addProduct} submit="Add to shop">
          <Field label="Product name" name="name" placeholder="2026/27 Home jersey" required /><div className="grid gap-4 md:grid-cols-2"><Field label={`Price (${cur})`} name="price" required placeholder="45" /><Field label="Sizes" name="sizes" placeholder="S,M,L,XL" hint="Leave empty for one size" /></div><ImagePicker name="imageKey" label="Product photo" /><Area name="description" label="Description" rows={3} /><PlayerPick clubId={club.id} /></ActionForm></Panel>
          <Panel title="Products">{(await getProducts(club.id, true)).map((p) => <div key={p.id} className="flex items-center justify-between gap-3 border-b border-black/10 py-3"><span>{p.name} <b className="text-black">{money(p.priceCents, cur)}</b></span><Del kind="products" id={p.id} /></div>)}</Panel></div>}

        {tab === "tickets" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Sell tickets for a match or event"><ActionForm action={addTicketEvent} submit="Open ticket sales">
          <Field label="Title" name="title" placeholder="Gamma City vs Delta Town" required /><Field label="Opponent (optional)" name="opponent" /><Field label="Date and time" name="startsAt" type="datetime-local" required /><Field label="Venue" name="venue" /><div className="grid gap-4 md:grid-cols-2"><Field label={`Ticket price (${cur})`} name="price" required placeholder="5" /><Field label="Capacity (optional)" name="capacity" hint="Sold out automatically when reached" /></div></ActionForm></Panel>
          <Panel title="Events">{(await getTicketEvents(club.id, true)).map((e) => <div key={e.id} className="flex items-center justify-between gap-3 border-b border-black/10 py-3"><span>{e.title} · {e.startsAt.toLocaleDateString("en-GB")} · {e.sold}{e.capacity ? `/${e.capacity}` : ""} sold</span><Del kind="events" id={e.id} /></div>)}</Panel></div>}

        {tab === "giving" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Start a donation campaign"><ActionForm action={addCampaign} submit="Start campaign">
          <Field label="Campaign" name="title" placeholder="New pitch fund" required /><Field label={`Goal (${cur}, optional)`} name="goal" /><ImagePicker name="imageKey" label="Photo" /><Area name="description" label="What the money is for" rows={5} /></ActionForm></Panel>
          <Panel title="Campaigns">{(await getCampaigns(club.id, true)).map((c) => <div key={c.id} className="flex items-center justify-between gap-3 border-b border-black/10 py-3"><span>{c.title} · raised {money(c.raisedCents, cur)}</span><Del kind="campaigns" id={c.id} /></div>)}</Panel></div>}

        {tab === "live" && <div className="grid gap-8">
          <Panel title="Schedule a live match"><ActionForm action={createLive} submit="Schedule match">
            <div className="grid gap-4 md:grid-cols-2"><Field label="Title" name="title" placeholder="Kestrel vs Harbour FC" required /><Field label="Opponent" name="opponent" required /><Field label="Kick-off" name="startsAt" type="datetime-local" required /><Field label="Venue" name="venue" /></div>
            <div className="grid gap-4 md:grid-cols-2"><Field label="YouTube live link (optional)" name="youtubeUrl" placeholder="https://www.youtube.com/watch?v=..." hint="Paste it once your YouTube live is created. You can add it later." /><Field label="Facebook live link (optional)" name="facebookUrl" placeholder="https://www.facebook.com/..." /></div></ActionForm>
            <div className="mt-6 border-l-4 border-black bg-[#c9f53b]/30 p-4 text-sm text-black/80"><b className="block text-black">How to stream to YouTube and Facebook at the same time</b>Create a live event on each platform, then send one video feed to both using a multistreaming tool (for example OBS with a multi-RTMP plugin, or a restreaming service). Paste both links above: {BRAND.name} shows the streams, live score and timeline on one page you can share. Built-in broadcasting from this site needs a streaming provider account and is not connected yet.</div></Panel>
          {(await getClubLiveList(club.id)).map((m) => (
            <Panel key={m.id} title={`${m.title} · ${m.status}`}>
              <div className="flex flex-wrap items-center gap-6">
                <div className="mk-h text-6xl">{m.scoreFor} - {m.scoreAgainst}</div>
                <div className="flex flex-wrap gap-2">
                  <form action={bumpScore.bind(null, m.id, "for", 1)}><button className="mk-h bg-[#c9f53b] px-4 py-2 text-black">+ Our goal</button></form>
                  <form action={bumpScore.bind(null, m.id, "for", -1)}><button className="border border-black/30 px-3 py-2 text-sm">- ours</button></form>
                  <form action={bumpScore.bind(null, m.id, "against", 1)}><button className="mk-h bg-black text-white px-4 py-2">+ Their goal</button></form>
                  <form action={bumpScore.bind(null, m.id, "against", -1)}><button className="border border-black/30 px-3 py-2 text-sm">- theirs</button></form>
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                  {m.status !== "live" && <form action={setLiveStatus.bind(null, m.id, "live")}><button className="mk-h bg-black text-white px-5 py-2.5 text-lg">Go live</button></form>}
                  {m.status === "live" && <form action={setLiveStatus.bind(null, m.id, "ended")}><button className="mk-h border border-white px-5 py-2.5 text-lg">Full time</button></form>}
                  <Link href={`/live/${m.id}`} className="mk-h border border-black/40 px-5 py-2.5 text-lg">Public page</Link>
                  <form action={removeLive.bind(null, m.id)}><button className="px-3 py-2.5 text-sm text-black/55 underline hover:text-red-600">Delete</button></form>
                </div>
              </div>
              <div className="mt-6 grid gap-8 lg:grid-cols-2">
                <ActionForm action={addLiveEvent.bind(null, m.id)} submit="Add to timeline"><div className="grid grid-cols-[90px_1fr] gap-3"><Field label="Minute" name="minute" placeholder="34'" /><label className="grid gap-1.5 text-sm font-semibold text-black/80">Type<select name="kind" className="h-12 border border-black/20 bg-[#f4f5ef] px-3"><option value="note">Update</option><option value="goal">Goal</option><option value="card">Card</option><option value="sub">Substitution</option></select></label></div><Field label="What happened" name="text" required /></ActionForm>
                <ActionForm action={updateStreams.bind(null, m.id)} submit="Save stream links"><Field label="YouTube link" name="youtubeUrl" defaultValue={m.youtubeUrl ?? ""} /><Field label="Facebook link" name="facebookUrl" defaultValue={m.facebookUrl ?? ""} /></ActionForm>
              </div>
            </Panel>))}
        </div>}

        {tab === "newsletter" && (
          <div className="grid gap-8 lg:grid-cols-2"><Panel title={`Send a newsletter (${subs.length} subscribers)`}>
            {!emailConfigured() && <p className="mb-4 border-l-4 border-black bg-black/5 p-3 text-sm">Email delivery is not connected yet, so messages are saved but not delivered. The platform owner needs to add an email provider key.</p>}
            <ActionForm action={sendNewsletter} submit="Send to subscribers"><Field label="Subject" name="subject" required /><Area name="message" label="Message" rows={8} /></ActionForm></Panel>
            <Panel title="Subscribers">{subs.length === 0 ? <p className="text-black/60">Fans subscribe from the form in your website footer.</p> : <ul className="max-h-96 divide-y divide-black/10 overflow-auto">{subs.map((s) => <li key={s.id} className="py-2 text-sm">{s.email}</li>)}</ul>}</Panel></div>)}

        {tab === "domain" && <div className="grid gap-8 lg:grid-cols-2">
          <Panel title="Your free address"><p className="text-lg">{club.slug}.{process.env.ROOT_DOMAIN ?? B2.domain}</p><p className="mt-2 text-sm text-black/60">Included for every club. Your site also carries a small &ldquo;Powered by {B2.name}&rdquo; badge.</p></Panel>
          <Panel title="Premium: your own domain">
            {club.plan !== "premium" ? <p className="text-black/75">Your own domain (for example www.yourclub.com), no {B2.name} badge and priority placement are part of the Premium plan. Online upgrade is not connected yet. To switch to Premium now, contact the {B2.name} team.</p> : club.customDomain ? (
              <div className="grid gap-4"><p>Domain: <b>{club.customDomain}</b> · {club.domainVerified ? <span className="text-black">Verified and live</span> : <span className="text-red-600">Not verified yet</span>}</p>
                {!club.domainVerified && <div className="border-l-4 border-black/30 bg-black/5 p-4 text-sm text-black/80">At your domain provider add: <ol className="mt-2 list-decimal space-y-1 pl-5"><li>A <b>TXT</b> record on <code>_rondo-verify.{club.customDomain}</code> with the value <code className="break-all">{club.domainToken}</code></li><li>A <b>CNAME</b> record for <code>{club.customDomain}</code> pointing to <code>cname.{process.env.ROOT_DOMAIN ?? B2.domain}</code> (or an A record to the address we give you)</li></ol>DNS changes can take up to a few hours.</div>}
                <div className="flex gap-3"><form action={verifyDomain}><button className="mk-h bg-[#c9f53b] px-5 py-2.5 text-lg text-black">Check now</button></form><form action={removeDomain}><button className="px-3 py-2.5 text-sm text-black/60 underline">Remove domain</button></form></div></div>
            ) : <ActionForm action={setDomain} submit="Connect domain"><Field label="Your domain" name="domain" placeholder="www.yourclub.com" required /></ActionForm>}
          </Panel></div>}

        {tab === "sponsors" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Add a sponsor"><ActionForm action={addSponsor} submit="Add sponsor"><Field label="Sponsor name" name="name" required /><Field label="Website" name="url" placeholder="https://" /><ImagePicker name="logoKey" label="Logo" /></ActionForm></Panel>
          <Panel title="Sponsors">{(await getSponsors(club.id)).map((s) => <div key={s.id} className="flex items-center justify-between gap-3 border-b border-black/10 py-3"><span>{s.name}</span><Del kind="sponsors" id={s.id} /></div>)}</Panel></div>}

        {tab === "orders" && <Panel title="Orders, tickets and donations">
          {(await getOrders(club.id)).length === 0 ? <p className="text-black/60">Nothing yet. Requests from your shop, ticket and donation pages appear here.</p> :
            <ul className="divide-y divide-black/10">{(await getOrders(club.id)).map((o) => (
              <li key={o.id} className="grid gap-2 py-4 md:grid-cols-[1fr_auto]"><div><b>{o.itemName}</b>{o.size ? ` · ${o.size}` : ""} × {o.quantity} · <span className="text-black">{money(o.amountCents, o.currency)}</span>
                <div className="text-sm text-black/65">{o.buyerName} · <a className="underline" href={`mailto:${o.buyerEmail}`}>{o.buyerEmail}</a>{o.buyerPhone ? ` · ${o.buyerPhone}` : ""} · ref {o.id.slice(0, 8).toUpperCase()}</div>{o.note && <div className="text-sm text-black/55">&ldquo;{o.note}&rdquo;</div>}</div>
                <div className="flex flex-wrap items-center gap-2"><span className="mk-h border border-black/30 px-3 py-1 text-sm uppercase">{o.status}</span>
                  {(["paid", "fulfilled", "cancelled"] as const).filter((s) => s !== o.status).map((s) => <form key={s} action={setOrderStatus.bind(null, o.id, s)}><button className="text-sm text-black/70 underline hover:text-black">Mark {s}</button></form>)}</div></li>))}</ul>}
        </Panel>}
      </div>
    </main>
  );
}

/** Tag a product (a named shirt, signed boots) to a player so it shows on their channel. */
async function PlayerPick({ clubId }: { clubId: string }) {
  const squad = await getSquad(clubId);
  if (!squad.length) return null;
  return <Select label="Player (optional)" name="playerId" defaultValue="" options={[["", "Not about one player"], ...squad.map((p) => [p.id, p.name] as [string, string])]} />;
}
