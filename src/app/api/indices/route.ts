import { getIndices } from "@/lib/indices";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const indices = await getIndices();
    // Số liệu theo tháng: CDN giữ 12 giờ, nên BLS chỉ bị gọi vài lần mỗi ngày
    return Response.json(
      { indices },
      { headers: { "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=86400" } },
    );
  } catch (e) {
    return Response.json({ indices: [], error: (e as Error).message }, { status: 502 });
  }
}
