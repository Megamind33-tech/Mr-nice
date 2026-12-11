import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand";
import { getUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

const btn = "display px-5 py-2.5 text-lg";

function GuestLinks() {
  return (
    <>
      <Link href="/login" className="display hidden text-lg hover:text-[#c9f53b] sm:block">Sign in</Link>
      <Link href="/register" className={`${btn} bg-[#c9f53b] text-black hover:bg-white`}>Register free</Link>
    </>
  );
}

async function AuthLinks() {
  const user = await getUser();
  if (!user) return <GuestLinks />;
  return (
    <>
      <Link href="/dashboard" className={`${btn} bg-[#c9f53b] text-black hover:bg-white`}>Dashboard</Link>
      <form action={logout}><button className="display text-lg hover:text-[#c9f53b]">Sign out</button></form>
    </>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-white/10 bg-black">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5">
        <Link href="/" aria-label="Home"><Logo className="text-3xl" /></Link>
        <nav className="display hidden gap-6 text-lg tracking-wide md:flex" aria-label="Main">
          <Link href="/clubs" className="hover:text-[#c9f53b]">Clubs</Link>
          <Link href="/live" className="hover:text-[#c9f53b]">Live</Link>
          <Link href="/players" className="hover:text-[#c9f53b]">Player market</Link>
          <Link href="/tournaments" className="hover:text-[#c9f53b]">Tournaments</Link>
        </nav>
        <div className="flex items-center gap-4">
          <Suspense fallback={<GuestLinks />}><AuthLinks /></Suspense>
        </div>
      </div>
    </header>
  );
}
