import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Feed } from "@/components/feed-client";
import { getUser } from "@/lib/auth";
import { getFeed } from "@/lib/feed";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Clips | ${BRAND.name}`, description: "Goals, saves and skills from grassroots matches. Swipe for the next one." };

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return <Suspense fallback={<div className="fixed inset-0 bg-black" />}><Body searchParams={searchParams} /></Suspense>;
}

async function Body({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection(); // personal and live: render per request
  const { c } = await searchParams;
  const user = await getUser();
  const clips = await getFeed({ userId: user?.id ?? null, limit: 6, first: typeof c === "string" ? c : undefined });
  return <Feed initial={clips} signedIn={Boolean(user)} />;
}
