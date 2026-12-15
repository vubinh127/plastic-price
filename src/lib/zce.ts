import type { Quote } from "./sina";
import { cstNow } from "./time";

/**
 * Nguồn dự phòng chính thức: file "期货每日行情表" sàn Trịnh Châu (ZCE) công bố công khai sau mỗi phiên.
 * Chỉ có giá cuối ngày, và chỉ có các mã của ZCE (PET, PTA, PX, Propylene).
 * Sàn Đại Liên (DCE) có lớp chống bot nên không dùng.
 */

/** Mã sản phẩm trong file ZCE -> mã hiển thị */
const ZCE_CODES: Record<string, string> = { PR: "PET", TA: "PTA", PX: "PX", PL: "PL" };

export const ZCE_PRODUCT_CODES = Object.values(ZCE_CODES);

const num = (s: string) => Number(s.replace(/,/g, "").trim()) || 0;

function fileUrl(date: string) {
  const ymd = date.replace(/-/g, "");
  return `https://www.czce.com.cn/cn/DFSStaticFiles/Future/${ymd.slice(0, 4)}/${ymd}/FutureDataDaily.txt`;
}

export function parseZceDaily(text: string, date: string): Quote[] {
  // Gom theo sản phẩm, chọn hợp đồng chính = hợp đồng có nhiều vị thế mở (持仓量) nhất
  const best = new Map<string, { oi: number; q: Quote }>();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Z]{2})(\d{3})\s*\|/);
    if (!m || !ZCE_CODES[m[1]]) continue;
    const f = line.split("|").map((s) => s.trim());
    // 合约代码|昨结算|今开盘|最高价|最低价|今收盘|今结算|涨跌1|涨跌2|成交量|持仓量|...
    const prev = num(f[1]);
    const close = num(f[5]);
    const oi = num(f[10]);
    if (!close || !prev) continue;
    const q: Quote = {
      code: ZCE_CODES[m[1]],
      price: close,
      open: num(f[2]),
      high: num(f[3]),
      low: num(f[4]),
      prev,
      change: close - prev,
      changePct: ((close - prev) / prev) * 100,
      volume: num(f[9]),
      date,
      time: "150000",
    };
    const cur = best.get(q.code);
    if (!cur || oi > cur.oi) best.set(q.code, { oi, q });
  }
  return [...best.values()].map((b) => b.q);
}

const cache = new Map<string, { at: number; quotes: Quote[] }>();
const CACHE_MS = 10 * 60 * 1000;

/** Giá đóng cửa của một ngày (giờ Bắc Kinh). Trả về [] nếu sàn chưa công bố, ngày nghỉ hoặc lỗi mạng. */
export async function fetchZceDaily(date = cstNow().date): Promise<Quote[]> {
  const hit = cache.get(date);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.quotes;
  let quotes: Quote[] = [];
  try {
    // Website của sàn phản hồi khá chậm (có lúc hơn 10 giây)
    const res = await fetch(fileUrl(date), {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; plastic-price/1.0)" },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const text = res.ok ? await res.text() : "";
    // Ngày chưa có dữ liệu, sàn trả 404 hoặc trang HTML "当日无数据"
    if (text.includes("|")) quotes = parseZceDaily(text, date);
  } catch {
    return [];
  }
  cache.set(date, { at: Date.now(), quotes });
  return quotes;
}

/** Ngày giao dịch gần nhất có dữ liệu: thử song song 4 ngày làm việc gần nhất */
export async function fetchZceLatest(): Promise<Quote[]> {
  const dates: string[] = [];
  for (let i = 0; dates.length < 4 && i < 10; i++) {
    const c = cstNow(new Date(Date.now() - i * 86400_000));
    if (c.weekday !== 0 && c.weekday !== 6) dates.push(c.date);
  }
  const results = await Promise.all(dates.map((d) => fetchZceDaily(d)));
  return results.find((q) => q.length) ?? [];
}
