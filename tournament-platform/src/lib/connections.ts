/** Who may connect with whom. Under-18s only connect with other under-18s, never with adults they do not already share a team with. */
export function connectionProblem(a: { id: string; age: number; clubId: string | null; hidden: boolean }, b: { id: string; age: number; clubId: string | null; hidden: boolean }): string | null {
  if (a.id === b.id) return "You cannot connect with yourself.";
  if (b.hidden) return "We could not find that player.";
  const mixed = (a.age < 18) !== (b.age < 18);
  if (mixed && !(a.clubId && a.clubId === b.clubId)) return "Players under 18 can only connect with other players under 18, or with teammates.";
  return null;
}
export const CODE = /^GSN-[A-Z0-9]{6}$/;
