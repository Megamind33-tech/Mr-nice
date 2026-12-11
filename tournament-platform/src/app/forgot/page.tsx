import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { ForgotForm } from "@/components/auth-forms";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Forgot password | ${BRAND.name}` };

export default function Forgot() {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <main className="mx-auto max-w-md px-5 py-16"><h1 className="mk-h text-5xl">Reset your password</h1>
        <div className="mt-8 border border-black/10 bg-[#f4f5ef] p-8"><ForgotForm /></div></main></div>
  );
}
