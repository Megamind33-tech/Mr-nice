import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ForgotForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Forgot password | ${BRAND.name}` };

export default function Forgot() {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white"><SiteHeader />
      <main className="mx-auto max-w-md px-5 py-16"><h1 className="display text-5xl">Reset your password</h1>
        <div className="mt-8 border border-white/10 bg-[#17101c] p-8"><ForgotForm /></div></main></div>
  );
}
