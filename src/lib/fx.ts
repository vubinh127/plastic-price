import { vnDateString } from "./time";

export interface FxRates {
  /** VND cho 1 đơn vị ngoại tệ */
  CNY: number;
  USD: number;
  source: string;
  fetchedAt: string;
}

let cache: { at: number; value: FxRates } | null = null;
const TTL = 10 * 60 * 1000;

const toNum = (s: unknown) => Number(String(s ?? "").replace(/,/g, ""));

/** Tỷ giá bán ra của Vietcombank (giá doanh nghiệp phải trả khi mua ngoại tệ để nhập hàng) */
async function fromVietcombank(): Promise<FxRates> {
  const res = await fetch(`https://www.vietcombank.com.vn/api/exchangerates?date=${vnDateString()}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`VCB HTTP ${res.status}`);
  const json = (await res.json()) as { Data?: { currencyCode: string; sell: string }[] };
  const get = (c: string) => toNum(json.Data?.find((d) => d.currencyCode === c)?.sell);
  const CNY = get("CNY");
  const USD = get("USD");
  if (!(CNY > 0 && USD > 0)) throw new Error("VCB thiếu tỷ giá CNY/USD");
  return { CNY, USD, source: "Vietcombank (bán ra)", fetchedAt: new Date().toISOString() };
}

async function fromOpenEr(): Promise<FxRates> {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`open.er-api HTTP ${res.status}`);
  const json = (await res.json()) as { rates?: Record<string, number> };
  const vnd = json.rates?.VND ?? 0;
  const cny = json.rates?.CNY ?? 0;
  if (!(vnd > 0 && cny > 0)) throw new Error("open.er-api thiếu tỷ giá");
  return { CNY: vnd / cny, USD: vnd, source: "open.er-api.com", fetchedAt: new Date().toISOString() };
}

export async function getRates(): Promise<FxRates> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  let value: FxRates;
  try {
    value = await fromVietcombank();
  } catch {
    try {
      value = await fromOpenEr();
    } catch (e) {
      if (cache) return cache.value; // dùng tạm tỷ giá cũ còn hơn không có
      throw e;
    }
  }
  cache = { at: Date.now(), value };
  return value;
}
