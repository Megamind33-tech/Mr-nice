import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { unsubscribe } from "@/app/actions/newsletter";

export default function Unsub({ params }: PageProps<"/unsubscribe/[id]">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={null}><Body params={params} /></Suspense></div>;
}
async function Body({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-md px-5 py-16"><h1 className="mk-h text-5xl">Unsubscribe</h1><p className="mt-3 text-black/70">Stop receiving this club&apos;s newsletter?</p>
      <form className="mt-6" action={unsubscribe.bind(null, id)}><button className="mk-h h-12 bg-black text-white px-8 text-xl">Yes, unsubscribe</button></form></main>
  );
}
