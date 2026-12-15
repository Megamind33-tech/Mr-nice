"use client";
import { PlayerProfileForm } from "@/components/player-profile-form";
import { registerIndependentPlayer } from "@/app/actions/player-start";

export function PlayerStartForm() {
  return <PlayerProfileForm mode="start" action={registerIndependentPlayer} submitLabel="Create my player profile" pending="Creating your profile..." />;
}
