"use client";
import Link from "next/link";
import { useEffect } from "react";
const beacon = (event: string) => { try { navigator.sendBeacon("/api/track", new Blob([JSON.stringify({ event })], { type: "application/json" })); } catch { /* tracking must never break the page */ } };
export function ViewBeacon() { useEffect(() => { beacon("landing_view"); }, []); return null; }
export function Cta({ className, children }: { className?: string; children: React.ReactNode }) {
  return <Link href="/signup?next=%2Fjoin%2Fplayer" prefetch={false} className={className} onClick={() => beacon("cta_click")}>{children}</Link>;
}
