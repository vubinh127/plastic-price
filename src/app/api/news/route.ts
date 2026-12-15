import { fetchNews, moreLink, type NewsKind } from "@/lib/news";

export async function GET(req: Request) {
  const kind: NewsKind = new URL(req.url).searchParams.get("kind") === "vn" ? "vn" : "intl";
  try {
    const items = await fetchNews(3, kind);
    return Response.json(
      { kind, items, more: moreLink(kind) },
      { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } },
    );
  } catch (e) {
    return Response.json({ kind, items: [], more: moreLink(kind), error: (e as Error).message }, { status: 502 });
  }
}
