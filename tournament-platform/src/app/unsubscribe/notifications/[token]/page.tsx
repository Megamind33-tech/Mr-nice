import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { unsubscribeNotifications } from "@/app/actions/notifications";

export default function Page({ params }: PageProps<"/unsubscribe/notifications/[token]">) {
  return <div className="min-h-screen bg-white text-black"><SiteHeader /><Suspense fallback={null}><Body params={params} /></Suspense></div>;
}
async function Body({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="mx-auto max-w-md px-5 py-16"><h1 className="mk-h text-5xl">Stop these emails</h1><p className="mt-3 text-black/70">Stop emails when clubs you follow post? You will still see them under Notifications on the site.</p>
      <form className="mt-6" action={unsubscribeNotifications.bind(null, token)}><button className="mk-h h-12 bg-black px-8 text-xl text-white">Yes, stop the emails</button></form></main>
  );
}
