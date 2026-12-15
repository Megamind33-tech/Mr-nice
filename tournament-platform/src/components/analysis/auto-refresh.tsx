"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-reads the page while the worker is busy so progress and the finished state appear without a manual reload. */
export function AutoRefresh({ active, every = 5000 }: { active: boolean; every?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), every);
    return () => clearInterval(t);
  }, [active, every, router]);
  return null;
}
