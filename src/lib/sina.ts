import { PRODUCTS, type Product } from "./products";

export interface Quote {
  code: string;
  price: number;
  open: number;
  high: number;
  low: number;
  /** Giá tham chiếu để tính +/- (hợp đồng TQ: giá thanh toán phiên trước; quốc tế: giá đóng cửa hôm trước) */
  prev: number;
  change: number;
  changePct: number;
  volume: number;
  /** Ngày giao dịch theo nguồn, YYYY-MM-DD */
  date: string;
  /** Giờ cập nhật theo nguồn, HHMMSS (giờ Bắc Kinh với hợp đồng TQ) */
  time: string;
}

const HEADERS = {
  Referer: "https://finance.sina.com.cn",
  "User-Agent": "Mozilla/5.0 (compatible; plastic-price/1.0)",
};

const num = (s: string | undefined) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

function parseLine(product: Product, raw: string): Quote | null {
  const f = raw.split(",");
  if (f.length < 13) return null;
  let q: Omit<Quote, "change" | "changePct">;
  if (product.sina.startsWith("nf_")) {
    q = {
      code: product.code,
      time: f[1].padStart(6, "0"),
      open: num(f[2]),
      high: num(f[3]),
      low: num(f[4]),
      price: num(f[8]),
      prev: num(f[10]),
      volume: num(f[14]),
      date: f[17] ?? "",
    };
  } else {
    q = {
      code: product.code,
      price: num(f[0]),
      high: num(f[4]),
      low: num(f[5]),
      time: (f[6] ?? "").replace(/:/g, "").padStart(6, "0"),
      prev: num(f[7]),
      open: num(f[8]),
      volume: num(f[9]),
      date: f[12] ?? "",
    };
  }
  if (!q.price) q.price = q.prev;
  if (!q.price) return null;
  const change = q.prev ? q.price - q.prev : 0;
  return { ...q, change, changePct: q.prev ? (change / q.prev) * 100 : 0 };
}

export async function fetchQuotes(products: Product[] = PRODUCTS): Promise<Quote[]> {
  const list = products.map((p) => p.sina).join(",");
  const res = await fetch(`https://hq.sinajs.cn/list=${list}`, {
    headers: HEADERS,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Sina HTTP ${res.status}`);
  // Tên tiếng Trung bị mã hoá GBK nhưng mình không dùng tới, chỉ đọc các trường số
  const text = await res.text();
  const out: Quote[] = [];
  for (const m of text.matchAll(/hq_str_(\w+)="([^"]*)"/g)) {
    const product = products.find((p) => p.sina === m[1]);
    if (!product || !m[2]) continue;
    const q = parseLine(product, m[2]);
    if (q) out.push(q);
  }
  if (out.length === 0) throw new Error("Sina trả về dữ liệu rỗng");
  return out;
}

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export async function fetchHistory(product: Product): Promise<Candle[]> {
  const sym = product.sina.slice(3);
  const isCn = product.sina.startsWith("nf_");
  const url = isCn
    ? `https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_x=/InnerFuturesNewService.getDailyKLine?symbol=${sym}`
    : `https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_x=/GlobalFuturesService.getGlobalFuturesDailyKLine?symbol=${sym}`;
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000), next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(`Sina HTTP ${res.status}`);
  const text = await res.text();
  const m = text.match(/=\((\[[\s\S]*\])\)/);
  if (!m) throw new Error("Không đọc được dữ liệu lịch sử");
  const rows = JSON.parse(m[1]) as Record<string, string>[];
  return rows
    .map((r) => ({
      time: r.d ?? r.date,
      open: num(r.o ?? r.open),
      high: num(r.h ?? r.high),
      low: num(r.l ?? r.low),
      close: num(r.c ?? r.close),
    }))
    .filter((c) => c.time && c.close > 0)
    .slice(-500);
}
