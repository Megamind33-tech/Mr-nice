import { FanLayout } from "@/components/workspace/fan-shell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <FanLayout next="/lounge">{children}</FanLayout>;
}
