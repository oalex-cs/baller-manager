import { BottomNav } from "@/components/BottomNav";
import { LeagueHeader } from "@/components/LeagueHeader";

export default async function LigaLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const CODE = code.toUpperCase();
  return (
    <div className="mx-auto min-h-dvh max-w-md">
      <LeagueHeader code={CODE} />
      <div className="px-4 pb-28 pt-4">{children}</div>
      <BottomNav code={CODE} />
    </div>
  );
}
