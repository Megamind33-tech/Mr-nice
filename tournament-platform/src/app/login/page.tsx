import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { LoginForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sign in | ${BRAND.name}` };

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <main className="mx-auto max-w-md px-5 py-16">
        <h1 className="display text-6xl">Sign in</h1>
        <div className="mt-8 border border-white/10 bg-[#17101c] p-8">
          <LoginForm />
          <p className="mt-6 text-center text-sm text-white/60"><Link href="/forgot" className="underline hover:text-[#00ff85]">Forgot your password?</Link></p>
          <p className="mt-3 text-center text-sm text-white/60">New here? <Link href="/register" className="font-semibold text-[#00ff85] hover:underline">Register your club free</Link></p>
        </div>
      </main>
    </div>
  );
}
