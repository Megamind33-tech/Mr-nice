"use client";
import { PlayerProfileForm } from "@/components/player-profile-form";
import { registerIndependentPlayer } from "@/app/actions/player-start";
import type { FormState } from "@/app/actions/auth";

export function PlayerStartForm({ refCode }: { refCode?: string }) {
  const action = (p: FormState, fd: FormData) => { if (refCode) fd.set("ref", refCode); return registerIndependentPlayer(p, fd); };
  return <PlayerProfileForm mode="start" action={action} submitLabel="Create my player profile" pending="Creating your profile..." />;
}
