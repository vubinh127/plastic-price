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
  // Sina chặn User-Agent lạ, phải dùng chuỗi giống trình duyệt
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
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
