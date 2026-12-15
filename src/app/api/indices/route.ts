import { getIndices } from "@/lib/indices";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await getIndices();
    // Số liệu theo tháng: CDN giữ 12 giờ (thiếu nguồn thì 30 phút), nên các API chỉ bị gọi vài lần mỗi ngày
    const maxAge = result.partial ? 1800 : 43200;
    return Response.json(result, {
      headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` },
    });
  } catch (e) {
    return Response.json({ indices: [], error: (e as Error).message }, { status: 502 });
  }
}
