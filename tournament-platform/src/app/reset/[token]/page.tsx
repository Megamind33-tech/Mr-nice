import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { ResetForm } from "@/components/auth-forms";

export default function Reset({ params }: PageProps<"/reset/[token]">) {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white"><SiteHeader />
      <main className="mx-auto max-w-md px-5 py-16"><h1 className="display text-5xl">Choose a new password</h1>
        <div className="mt-8 border border-white/10 bg-[#17101c] p-8"><Suspense fallback={null}><Form params={params} /></Suspense></div></main></div>
  );
}
async function Form({ params }: { params: Promise<{ token: string }> }) { return <ResetForm token={(await params).token} />; }
