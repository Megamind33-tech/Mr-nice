import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { LoginForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sign in | ${BRAND.name}` };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <main className="mx-auto max-w-md px-5 py-16">
        <h1 className="mk-h text-6xl">Sign in</h1>
        <div className="mt-8 border border-black/10 bg-[#f4f5ef] p-8">
          <Suspense fallback={<LoginForm />}><WithNext searchParams={searchParams} /></Suspense>
          <p className="mt-6 text-center text-sm text-black/60"><Link href="/forgot" className="underline hover:text-black">Forgot your password?</Link></p>
          <p className="mt-3 text-center text-sm text-black/60">New here? <Link href="/signup" className="font-semibold text-black hover:underline">Create a free account</Link> or <Link href="/register" className="font-semibold text-black hover:underline">register your club</Link></p>
        </div>
      </main>
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, members } = await searchParams;
  const to = typeof next === "string" ? next : undefined;
  return <>
    {members === "1" && <div className="mb-6 rounded-lg bg-black p-4 text-sm text-white"><p className="font-semibold">The marketplace and transfer market are for members.</p>
      <p className="mt-1 text-white/70">Sign in, or <Link href={`/signup${to ? `?next=${encodeURIComponent(to)}` : ""}`} className="font-semibold text-[#c9f53b] underline">create a free account</Link> in a minute.</p></div>}
    <LoginForm next={to} />
  </>;
}
