import { getBoardResilient } from "@/lib/board";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const board = await getBoardResilient();
    return Response.json(board, { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
