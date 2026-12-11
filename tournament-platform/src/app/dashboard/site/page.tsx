import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm, Area, ImagePicker } from "@/components/manager-bits";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";
import { getCampaigns, getOrders, getPosts, getProducts, getSponsors, getTicketEvents, money, parseSocial } from "@/lib/site-data";
import { addCampaign, addPost, addProduct, addSponsor, addTicketEvent, removeItem, saveBranding, setOrderStatus } from "@/app/actions/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Club website manager" };
type Props = { searchParams: Promise<{ tab?: string }> };
const TABS = [["branding", "Branding"], ["news", "News"], ["shop", "Shop"], ["tickets", "Tickets"], ["giving", "Donations"], ["sponsors", "Sponsors"], ["orders", "Orders"]] as const;

export default function Page({ searchParams }: Props) {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-white/60">Loading...</p>}><Manager searchParams={searchParams} /></Suspense>
    </div>
  );
}

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="border border-white/10 bg-[#17101c] p-6"><h2 className="display text-3xl">{title}</h2><div className="mt-5">{children}</div></section>;
const Del = ({ kind, id }: { kind: Parameters<typeof removeItem>[0]; id: string }) => <form action={removeItem.bind(null, kind, id)}><button className="text-sm text-white/55 underline hover:text-[#ff2d78]">Remove</button></form>;

async function Manager({ searchParams }: Pick<Props, "searchParams">) {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  const tab = (await searchParams).tab ?? "branding";
  const soc = parseSocial(club.social);
  const cur = club.currency;

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="display text-lg text-[#00ff85]">Club website manager</p>
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="display text-5xl">{club.name}</h1>
        <div className="flex gap-3"><Link href="/dashboard" className="display border border-white/40 px-5 py-2.5 text-lg hover:border-[#00ff85]">Team HQ</Link><Link href={`/clubs/${club.slug}`} className="display bg-[#00ff85] px-5 py-2.5 text-lg text-[#2a0a33]">View site</Link></div></div>
      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Sections">
        {TABS.map(([id, l]) => <Link key={id} href={`/dashboard/site?tab=${id}`} className={cn("border px-4 py-2 text-sm font-semibold", tab === id ? "border-[#00ff85] bg-[#00ff85] text-[#2a0a33]" : "border-white/25 text-white/75 hover:border-white")}>{l}</Link>)}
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
          <Panel title="Published">{(await getPosts(club.id)).map((p) => <div key={p.id} className="flex items-center justify-between gap-3 border-b border-white/10 py-3"><span>{p.title}</span><Del kind="posts" id={p.id} /></div>)}</Panel></div>}

        {tab === "shop" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Add a product"><ActionForm action={addProduct} submit="Add to shop">
          <Field label="Product name" name="name" placeholder="2026/27 Home jersey" required /><div className="grid gap-4 md:grid-cols-2"><Field label={`Price (${cur})`} name="price" required placeholder="45" /><Field label="Sizes" name="sizes" placeholder="S,M,L,XL" hint="Leave empty for one size" /></div><ImagePicker name="imageKey" label="Product photo" /><Area name="description" label="Description" rows={3} /></ActionForm></Panel>
          <Panel title="Products">{(await getProducts(club.id, true)).map((p) => <div key={p.id} className="flex items-center justify-between gap-3 border-b border-white/10 py-3"><span>{p.name} <b className="text-[#00ff85]">{money(p.priceCents, cur)}</b></span><Del kind="products" id={p.id} /></div>)}</Panel></div>}

        {tab === "tickets" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Sell tickets for a match or event"><ActionForm action={addTicketEvent} submit="Open ticket sales">
          <Field label="Title" name="title" placeholder="Gamma City vs Delta Town" required /><Field label="Opponent (optional)" name="opponent" /><Field label="Date and time" name="startsAt" type="datetime-local" required /><Field label="Venue" name="venue" /><div className="grid gap-4 md:grid-cols-2"><Field label={`Ticket price (${cur})`} name="price" required placeholder="5" /><Field label="Capacity (optional)" name="capacity" hint="Sold out automatically when reached" /></div></ActionForm></Panel>
          <Panel title="Events">{(await getTicketEvents(club.id, true)).map((e) => <div key={e.id} className="flex items-center justify-between gap-3 border-b border-white/10 py-3"><span>{e.title} · {e.startsAt.toLocaleDateString("en-GB")} · {e.sold}{e.capacity ? `/${e.capacity}` : ""} sold</span><Del kind="events" id={e.id} /></div>)}</Panel></div>}

        {tab === "giving" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Start a donation campaign"><ActionForm action={addCampaign} submit="Start campaign">
          <Field label="Campaign" name="title" placeholder="New pitch fund" required /><Field label={`Goal (${cur}, optional)`} name="goal" /><ImagePicker name="imageKey" label="Photo" /><Area name="description" label="What the money is for" rows={5} /></ActionForm></Panel>
          <Panel title="Campaigns">{(await getCampaigns(club.id, true)).map((c) => <div key={c.id} className="flex items-center justify-between gap-3 border-b border-white/10 py-3"><span>{c.title} · raised {money(c.raisedCents, cur)}</span><Del kind="campaigns" id={c.id} /></div>)}</Panel></div>}

        {tab === "sponsors" && <div className="grid gap-8 lg:grid-cols-2"><Panel title="Add a sponsor"><ActionForm action={addSponsor} submit="Add sponsor"><Field label="Sponsor name" name="name" required /><Field label="Website" name="url" placeholder="https://" /><ImagePicker name="logoKey" label="Logo" /></ActionForm></Panel>
          <Panel title="Sponsors">{(await getSponsors(club.id)).map((s) => <div key={s.id} className="flex items-center justify-between gap-3 border-b border-white/10 py-3"><span>{s.name}</span><Del kind="sponsors" id={s.id} /></div>)}</Panel></div>}

        {tab === "orders" && <Panel title="Orders, tickets and donations">
          {(await getOrders(club.id)).length === 0 ? <p className="text-white/60">Nothing yet. Requests from your shop, ticket and donation pages appear here.</p> :
            <ul className="divide-y divide-white/10">{(await getOrders(club.id)).map((o) => (
              <li key={o.id} className="grid gap-2 py-4 md:grid-cols-[1fr_auto]"><div><b>{o.itemName}</b>{o.size ? ` · ${o.size}` : ""} × {o.quantity} · <span className="text-[#00ff85]">{money(o.amountCents, o.currency)}</span>
                <div className="text-sm text-white/65">{o.buyerName} · <a className="underline" href={`mailto:${o.buyerEmail}`}>{o.buyerEmail}</a>{o.buyerPhone ? ` · ${o.buyerPhone}` : ""} · ref {o.id.slice(0, 8).toUpperCase()}</div>{o.note && <div className="text-sm text-white/55">&ldquo;{o.note}&rdquo;</div>}</div>
                <div className="flex flex-wrap items-center gap-2"><span className="display border border-white/30 px-3 py-1 text-sm uppercase">{o.status}</span>
                  {(["paid", "fulfilled", "cancelled"] as const).filter((s) => s !== o.status).map((s) => <form key={s} action={setOrderStatus.bind(null, o.id, s)}><button className="text-sm text-white/70 underline hover:text-[#00ff85]">Mark {s}</button></form>)}</div></li>))}</ul>}
        </Panel>}
      </div>
    </main>
  );
}
