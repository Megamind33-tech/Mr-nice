"use client";
import { PlayerProfileForm, type ProfileInitial } from "@/components/player-profile-form";
import { updateFootballProfile } from "@/app/actions/player-start";

export function ProfileEditForm({ initial }: { initial: ProfileInitial }) {
  return <PlayerProfileForm mode="edit" action={updateFootballProfile} initial={initial} submitLabel="Save my profile" pending="Saving..." />;
}
