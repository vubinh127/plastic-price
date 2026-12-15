import { findProduct } from "@/lib/products";
import { fetchHistory } from "@/lib/sina";

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code") ?? "";
  const product = findProduct(code);
  if (!product) return Response.json({ error: "Mã không hợp lệ" }, { status: 400 });
  try {
    const candles = await fetchHistory(product);
    return Response.json({ code: product.code, candles }, { headers: { "Cache-Control": "public, s-maxage=1800" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 502 });
  }
}
