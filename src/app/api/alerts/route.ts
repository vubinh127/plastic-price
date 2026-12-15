import { hasDb, recentAlerts } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!hasDb()) return Response.json({ alerts: [] });
  try {
    return Response.json({ alerts: await recentAlerts() }, { headers: { "Cache-Control": "public, s-maxage=30" } });
  } catch (e) {
    return Response.json({ alerts: [], error: (e as Error).message }, { status: 502 });
  }
}
