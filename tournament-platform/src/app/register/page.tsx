import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { RegisterForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Register your club | ${BRAND.name}` };

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <main className="mx-auto grid max-w-5xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <h1 className="display text-6xl md:text-7xl">Put your club on the map</h1>
          <p className="mt-5 text-lg text-white/70">Create your account and your club website goes live straight away.</p>
          <ul className="mt-8 space-y-3">
            {["Free website on our domain", "Squad and player profiles", "Post results and get your players seen", "No contract. No card needed."].map((x) => (
              <li key={x} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-[#00ff85]" />{x}</li>
            ))}
          </ul>
        </div>
        <div className="border border-white/10 bg-[#17101c] p-8">
          <RegisterForm />
          <p className="mt-6 text-center text-sm text-white/60">Already registered? <Link href="/login" className="font-semibold text-[#00ff85] hover:underline">Sign in</Link></p>
        </div>
      </main>
    </div>
  );
}
