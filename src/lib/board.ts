import { getRates, type FxRates } from "./fx";
import { PRODUCTS, type Product } from "./products";
import { fetchQuotes, type Quote } from "./sina";

export interface BoardRow extends Quote {
  product: Product;
  /** Giá quy đổi VND theo đơn vị gốc (VND/tấn hoặc VND/thùng) */
  vnd: number;
  /** Giá VND/kg (chỉ có với hàng tính theo tấn) */
  vndPerKg: number | null;
}

export interface Board {
  rows: BoardRow[];
  fx: FxRates;
  updatedAt: string;
  /** true = nguồn đang lỗi, đây là bảng giá tốt gần nhất */
  stale?: boolean;
}

export function toRow(q: Quote, fx: FxRates): BoardRow | null {
  const product = PRODUCTS.find((p) => p.code === q.code);
  if (!product) return null;
  const vnd = q.price * fx[product.currency];
  return { ...q, product, vnd, vndPerKg: product.kgPerUnit ? vnd / product.kgPerUnit : null };
}

export async function getBoard(products: Product[] = PRODUCTS): Promise<Board> {
  const [quotes, fx] = await Promise.all([fetchQuotes(products), getRates()]);
  const rows = quotes.map((q) => toRow(q, fx)).filter((r): r is BoardRow => r !== null);
  rows.sort((a, b) => PRODUCTS.indexOf(a.product) - PRODUCTS.indexOf(b.product));
  return { rows, fx, updatedAt: new Date().toISOString() };
}

let lastGood: Board | null = null;

/** Dùng cho trang web: lỗi thì thử lại 1 lần, vẫn lỗi thì trả bảng giá tốt gần nhất */
export async function getBoardResilient(): Promise<Board> {
  try {
    lastGood = await getBoard();
  } catch (e) {
    await new Promise((r) => setTimeout(r, 1500));
    try {
      lastGood = await getBoard();
    } catch {
      if (lastGood) return { ...lastGood, stale: true };
      throw e;
    }
  }
  return lastGood;
}
