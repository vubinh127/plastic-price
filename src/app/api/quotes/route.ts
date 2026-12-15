import { getBoard, getBoardResilient, zceBoard } from "@/lib/board";

export const dynamic = "force-dynamic";

/**
 * ?source=auto (mặc định): Sina, lỗi thì dùng giá tốt gần nhất hoặc file chính thức ZCE
 * ?source=sina: chỉ Sina (thời gian thực)
 * ?source=zce:  chỉ file chính thức của sàn Trịnh Châu (giá cuối ngày)
 */
export async function GET(req: Request) {
  const source = new URL(req.url).searchParams.get("source") ?? "auto";
  try {
    const board =
      source === "zce"
        ? await zceBoard()
        : source === "sina"
          ? { ...(await getBoard()), source: "sina" as const }
          : await getBoardResilient();
    if (!board) throw new Error("Sàn ZCE chưa có dữ liệu");
    // Dữ liệu ZCE là giá theo ngày: lưu đệm lâu hơn để người xem sau không phải chờ website chậm của sàn
    const maxAge = board.source === "zce" ? 600 : 20;
    return Response.json(board, {
      headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 2}` },
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
