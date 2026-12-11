import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { unsubscribe } from "@/app/actions/newsletter";

export default function Unsub({ params }: PageProps<"/unsubscribe/[id]">) {
  return <div className="min-h-screen bg-[#0d0710] text-white"><SiteHeader /><Suspense fallback={null}><Body params={params} /></Suspense></div>;
}
async function Body({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-md px-5 py-16"><h1 className="display text-5xl">Unsubscribe</h1><p className="mt-3 text-white/70">Stop receiving this club&apos;s newsletter?</p>
      <form className="mt-6" action={unsubscribe.bind(null, id)}><button className="display h-12 bg-[#ff2d78] px-8 text-xl">Yes, unsubscribe</button></form></main>
  );
}
